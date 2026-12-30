// Voices of VieNeu-TTS, an open model that runs on the user's own Modal account. The program running there is modal/tts.py.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { ModalClient } from 'modal';
import { parse } from 'smol-toml';
import { changeSettings, needsSetup, readSettings } from './settings.js';
import { httpError, ROOT } from './store.js';

const NONE = 'Chưa có tài khoản Modal.';

/** Logins made on this computer with Modal's own command line; read every time, so a new one shows up at once. */
async function logins() {
  let all = {}; try { all = parse(await fs.readFile(process.env.MODAL_CONFIG_PATH || path.join(os.homedir(), '.modal.toml'), 'utf8')); } catch { /* nobody logged in here */ }
  return Object.entries(all).filter(([, p]) => p.token_id && p.token_secret).map(([name, p]) => ({ name, id: p.token_id, secret: p.token_secret, environment: p.environment, active: p.active }));
}

/** The accounts entered on the web page and the logins of this computer, plus the one in use. */
async function accounts() {
  const { use, accounts: own = {} } = (await readSettings()).modal ?? {}, added = Object.entries(own).map(([name, a]) => ({ name, ...a, added: true }));
  const all = [...added, ...(await logins()).filter(l => !added.some(a => a.name === l.name))];
  return { all, current: all.find(a => a.name === use) ?? all.find(a => a.active) ?? all[0] };
}

const open = ({ id, secret, environment }) => new ModalClient({ tokenId: id, tokenSecret: secret, environment });
let link = null; // the remote function, looked up once per account and again after a failure or a new deployment
function reader(account) {
  if (link?.id !== account.id) link = { id: account.id, speak: open(account).cls.fromName('qa-video-tts', 'Voice').then(c => c.instance()).then(v => v.method('speak')) };
  return link.speak;
}

/** Modal's error in words that say what to do. */
function explain(e, token = 'token của tài khoản đang chọn') {
  const m = String(e.message);
  if (e.name === 'NotFoundError' || /is stopped$/.test(m)) return Object.assign(needsSetup('Tài khoản Modal đang chọn chưa cài giọng đọc.'), { deploy: true });
  if (/UNAUTHENTICATED/.test(m)) return needsSetup(`Modal không nhận ${token}. Hãy tạo token mới.`);
  if (/UNAVAILABLE|DEADLINE_EXCEEDED/.test(m)) return new Error('Không kết nối được Modal. Kiểm tra mạng rồi thử lại.');
  return new Error('Modal báo lỗi: ' + m.slice(0, 300));
}

let install = null; // the latest deployment: { account, since, running, error }
function installError(log) {
  if (/uvx.*(not found|not recognized)/.test(log)) return 'Máy này chưa có uv, công cụ dùng để cài. Chạy "brew install uv" rồi bấm lại.';
  return 'Cài lên Modal không thành công: ' + (log.trim().split('\n').slice(-4).join(' ').replace(/\s+/g, ' ').slice(-400) || 'không rõ lý do');
}

let list;
export const modal = {
  id: 'modal', name: 'Model trên Modal', missing: NONE, parallel: 8, // like max_containers in modal/tts.py
  ready: async () => !!(await accounts()).current,

  voices: async () => (list ??= JSON.parse(await fs.readFile(path.join(ROOT, 'modal', 'voices.json'), 'utf8'))
    .map(v => ({ id: 'modal:' + v.name, lang: 'vi-VN', source: 'modal', group: `Miền ${v.region}`, label: `${v.name} (${v.sex}, ${v.style})` }))
    .sort((a, b) => ['Miền Bắc', 'Miền Trung', 'Miền Nam'].indexOf(a.group) - ['Miền Bắc', 'Miền Trung', 'Miền Nam'].indexOf(b.group))),

  async speak(name, text) {
    const { current } = await accounts(); if (!current) throw needsSetup(NONE);
    const seed = createHash('sha1').update(JSON.stringify([3, name, text])).digest().readUInt32BE(0); // the same line always gets the same reading
    try { return await (await reader(current)).remote([text, name, seed]); } catch (e) { link = null; throw explain(e); }
  },

  async status() {
    const { all, current } = await accounts(), info = { account: current?.name ?? null, accounts: all.map(a => ({ name: a.name, added: !!a.added })) };
    if (!current) return { ...info, state: 'setup' };
    const mine = install?.account === current.name ? install : null; if (mine?.running) return { ...info, state: 'busy', seconds: Math.round((Date.now() - mine.since) / 1000) };
    link = null; // look again: the voice may have been deployed from somewhere else
    const late = wait(10000, null, { ref: false }).then(() => { throw new Error('UNAVAILABLE'); });
    try { await Promise.race([reader(current), late]); return { ...info, state: 'ready', message: mine?.error || undefined }; }
    catch (e) { link = null; const x = explain(e); return { ...info, state: x.deploy ? 'deploy' : 'error', message: mine?.error || (x.deploy ? undefined : x.message) }; }
  },

  /** Switches to a known account, or adds the one that a pasted token belongs to. */
  async connect({ account, token }) {
    if (token === undefined) {
      if (!(await accounts()).all.some(a => a.name === account)) throw httpError(400, 'Không có tài khoản Modal này.');
      return changeSettings(s => { s.modal = { ...s.modal, use: account }; });
    }
    const [id, secret] = [/\bak-[A-Za-z0-9]+/, /\bas-[A-Za-z0-9]+/].map(p => p.exec(String(token))?.[0]); if (!id || !secret) throw httpError(400, 'Cần cả Token ID (bắt đầu bằng "ak-") và Token Secret (bắt đầu bằng "as-").');
    const name = await open({ id, secret }).cpClient.workspaceNameLookup({}).then(w => w.username, e => { throw explain(e, 'token này'); });
    return changeSettings(s => { s.modal = { use: name, accounts: { ...s.modal?.accounts, [name]: { id, secret } } }; });
  },
  async disconnect({ account }) { await changeSettings(s => { delete s.modal?.accounts?.[account]; if (s.modal?.use === account) delete s.modal.use; }); },

  /** Puts modal/tts.py on the account in use, exactly like `npm run voice:deploy`. Runs on after the page is closed. */
  async deploy() {
    const { current } = await accounts(); if (!current) throw needsSetup(NONE);
    if (install?.running) throw httpError(409, `Đang cài lên tài khoản ${install.account}. Hãy đợi xong rồi cài tiếp.`);
    const job = install = { account: current.name, since: Date.now(), running: true, error: '' }; let log = '';
    // the token alone decides the account: a login file could add settings of another one
    const env = { ...process.env, MODAL_TOKEN_ID: current.id, MODAL_TOKEN_SECRET: current.secret, MODAL_CONFIG_PATH: os.devNull, MODAL_PROFILE: '', MODAL_ENVIRONMENT: current.environment ?? '', NO_COLOR: '1' };
    const child = spawn('npm run --silent voice:deploy', { cwd: ROOT, env, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [child.stdout, child.stderr]) s.on('data', d => { log = (log + d).slice(-6000); });
    child.on('error', e => { log += e.message; }).on('close', code => { job.running = false; if (code !== 0) job.error = installError(log); link = null; });
  },
};
