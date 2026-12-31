// One resident Python process, no HTTP service or cloud credentials.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { changeSettings, needsSetup, readSettings } from './settings.js';
import { ROOT, httpError } from './store.js';

const python = path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const maxThreads = Math.min(16, availableParallelism());
const missing = 'Chưa có VieNeu Local. Cài VieNeu vào .venv và tải model theo README.';
let worker, starting, failure, stats, catalog;
const threads = async () => Math.min(maxThreads, (await readSettings()).local?.threads ?? 4);

// The speech lane serializes requests. Configuration changes wait for the current line.
let queue = Promise.resolve();
function serialize(fn) {
  const result = queue.then(fn);
  queue = result.catch(() => {});
  return result;
}

function start(n) {
  const child = spawn(python, ['-u', path.join(ROOT,'server/vieneu_worker.py'), String(n)], {
    cwd: ROOT, env: { ...process.env, HF_HUB_OFFLINE:'1', HF_HUB_DISABLE_TELEMETRY:'1', PYTHONUTF8:'1' },
  });
  const state = worker = { child, threads:n };
  let pending, diagnostic = '';
  function stop(message) {
    if (worker === state) { worker = null; starting = null; failure = message; }
    pending?.reject(needsSetup(message));
    child.kill();
  }
  child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-400); });
  child.on('error', e => stop('Không chạy được Python: ' + e.message));
  child.stdin.on('error', e => stop('VieNeu Local: ' + e.message));
  child.on('close', () => {
    if (worker === state) stop('VieNeu Local đã dừng. ' + diagnostic.trim());
  });
  createInterface({input:child.stdout}).on('line', line => {
    try {
      const data = JSON.parse(line);
      if (data.error) pending?.reject(new Error('VieNeu Local: ' + data.error));
      else pending?.resolve(data);
    } catch { stop('Phản hồi không hợp lệ từ VieNeu Local.'); }
  });
  state.request = payload => new Promise((resolve,reject) => {
    const timer = setTimeout(() => stop('VieNeu Local quá thời gian chờ. Hãy thử lại.'), 180000);
    const finish = fn => value => { clearTimeout(timer); pending = null; fn(value); };
    pending = {resolve:finish(resolve),reject:finish(reject)};
    if (payload) child.stdin.write(JSON.stringify(payload)+'\n');
  });
  return state.request().then(({names}) => {
    state.names = new Set(names);
    return state;
  }).catch(e => { stop(e.message); throw needsSetup(e.message); });
}

async function load() {
  if (starting) return starting;
  if (failure) throw needsSetup(failure);
  starting = threads().then(start);
  return starting;
}
async function ready() {
  try { await fs.access(python); } catch { return false; }
  await load();
  return true;
}
async function voices() {
  const state = await load();
  catalog ??= JSON.parse(await fs.readFile(path.join(ROOT,'modal/voices.json'),'utf8'));
  return catalog.filter(v=>state.names.has(v.name)).map(v=>({
    id:'local:'+v.name, source:'local', lang:'vi-VN', group:'Miền '+v.region,
    label:v.name+' ('+v.sex+', '+v.style+')',
  }));
}
export const localVoice = {
  id:'local', name:'VieNeu Local', parallel:1, ready, voices, missing,
  async status() {
    const info={ threads:await threads(), maxThreads, stats };
    try {
      if (!await ready()) return {...info,state:'setup',message:missing};
      return {...info,state:'ready',count:(await voices()).length};
    } catch(e) { return {...info,state:'error',message:e.message}; }
  },
  async connect({threads:n}) {
    if (!Number.isInteger(n) || n<1 || n>maxThreads) throw httpError(400,'Số luồng không hợp lệ.');
    return serialize(async ()=>{
      await changeSettings(s=>{ s.local={threads:n}; });
      if (starting) await starting.catch(()=>{});
      const old=worker;
      worker=null; starting=null; failure=null; stats=null;
      old?.child.stdin.end();
      await ready();
    });
  },
  speak(name,text) {
    return serialize(async ()=>{
      const state=await load();
      const seed=createHash('sha1').update(JSON.stringify([3,name,text])).digest().readUInt32BE(0);
      const {audio,elapsed,seconds}=await state.request({voice:name,text,seed});
      stats={elapsed,seconds};
      return Buffer.from(audio,'base64');
    });
  },
};
