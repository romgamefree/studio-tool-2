import { loadArtwork } from './artwork.js';
// Turns a quiz project into an MP4: voices -> scenes in parallel (cached) -> join with music -> thumbnail.
// Wall projects share the queue and the job reports; their pipeline is in wall-render.js.
import { fork, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { sceneList, uid, validateProject } from '../shared/model.js';
import { buildScene, drawThumb, FPS, hueMatrix, sceneInput, TH, thumbInput, TW } from '../shared/scenes.js';
import { ffmpeg, probe, RATE, videoEncoder } from './media.js';
import { httpError, projectDir, projectMedia, ROOT, slugify } from './store.js';
import { resolveVoice, speak } from './tts.js';
import { validateWall } from '../shared/wall/model.js';
import { renderWall, wallThumb } from './wall-render.js';

const WORKERS = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2)));
const jobs = new Map(); let active = null;
const exists = f => fs.access(f).then(() => true, () => false);

async function pool(items, n, fn) {
  const queue = [...items.entries()], results = [];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => { for (let e; (e = queue.shift());) results[e[0]] = await fn(e[1]); }));
  return results;
}

let engine;
/** Changes whenever the drawing or mixing code changes, which invalidates cached scenes. */
const imagePath=(dir,ref)=>ref.emoji?path.join(ROOT,'node_modules/@twemoji/svg',ref.file):path.join(dir,'assets',ref.file);
const engineHash = () => (engine ??= (async () => { const h = createHash('sha1'); for (const f of ['shared/scenes.js', 'shared/fact.js', 'shared/progress.js', 'shared/templates/popular.js', 'shared/templates/guess.js', 'shared/templates/avoid.js', 'server/scene-worker.js', 'server/artwork.js', 'server/media.js']) h.update(await fs.readFile(path.join(ROOT, f))); return h.digest('hex'); })());

export function getJob(id) {
  const j = jobs.get(id); if (!j) throw httpError(404, 'Không tìm thấy lượt xuất.'); const { abort, scenesAt, reused, ...view } = j;
  const frames = Object.values(j.frames).reduce((a, b) => a + b, 0), made = frames - reused, left = j.phase === 'scenes' && made > 150 ? (Date.now() - scenesAt) / 1000 * (j.totalFrames - frames) / made : null;
  return { ...view, frames, left, elapsed: (j.endedAt ?? Date.now()) - j.startedAt };
}
export const activeJob = () => (active ? getJob(active.id) : null);
export function cancelJob(id) { getJob(id); const j = jobs.get(id); if (j.state === 'running') { j.cancelRequested = true; j.abort.abort(); } }

/** Starts one job; `scene` renders a single scene for checking. */
export function startRender(project, { height = 1080, scene = null } = {}) {
  if (active) throw httpError(409, 'Đang xuất một video khác. Hãy đợi hoặc hủy lượt đó.');
  if (![720, 1080].includes(height)) throw httpError(400, 'Độ phân giải không hỗ trợ.');
  const wall = project.type === 'wall', problems = (wall ? validateWall(project) : validateProject(project)).filter(p => p.level === 'error' && (!scene || p.scene === scene));
  if (problems.length) throw httpError(400, problems.slice(0, 3).map(p => p.message).join(' '));
  if (scene && (wall || !sceneList(project).some(s => s.id === scene))) throw httpError(404, 'Không tìm thấy cảnh này.');
  const job = { id: uid(), projectId: project.id, scene, state: 'running', phase: 'voice', done: 0, total: 0, cached: 0, frames: {}, reused: 0, totalFrames: 0, scenesAt: 0, startedAt: Date.now(), abort: new AbortController() };
  const awake = process.platform === 'darwin' ? spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}) : null; // no idle sleep during a long export
  jobs.set(job.id, job); active = job; for (const k of [...jobs.keys()].slice(0, -20)) jobs.delete(k);
  (wall ? renderWall(job, project, height) : render(job, project, height)).then(result => Object.assign(job, { state: 'done', result }), e => { job.abort.abort(); /* stop the scenes still rendering */ Object.assign(job, job.cancelRequested ? { state: 'cancelled' } : { state: 'error', error: e.message, setup: e.setup }); })
    .finally(() => { awake?.kill(); job.endedAt = Date.now(); active = null; });
  return job.id;
}

async function render(job, project, height) {
  const { signal } = job.abort, dir = projectDir(project.id), cache = path.join(dir, 'cache'), media = await projectMedia(project), encoder = await videoEncoder(), base = await engineHash();
  await fs.mkdir(cache, { recursive: true });
  const scenes = sceneList(project).filter(s => !job.scene || s.id === job.scene), voice = { ...project.voice, id: (await resolveVoice(project.voice)).id };
  job.total = scenes.length;

  const plans = await pool(scenes, 6, async s => {
    signal.throwIfAborted();
    const input = sceneInput(project, s.id), spoken = await Promise.all(Object.entries(input.say).filter(e => e[1]).map(async ([k, text]) => [k, await speak(voice, text)]));
    const dur = Object.fromEntries(spoken.map(([k, v]) => [k, v.duration])), frames = Math.round(buildScene(input, dur, media.transition).end * FPS);
    const { say, ...look } = input, key = createHash('sha1').update(JSON.stringify([base, look, spoken.map(([k, v]) => [k, v.hash]), media.background, input.first && input.last ? 0 : media.transition, height, encoder])).digest('hex').slice(0, 20);
    job.totalFrames += frames; job.done++;
    return { key, input, dur, frames, out: path.join(cache, key), voices: Object.fromEntries(spoken.map(([k, v]) => [k, v.file])), images: Object.fromEntries(Object.entries(input.images).filter(e => e[1]).map(([k, im]) => [k, imagePath(dir,im)])) };
  });

  job.phase = 'scenes'; job.done = 0; job.scenesAt = Date.now(); const fresh = [];
  for (const p of plans) if (await exists(p.out + '.mp4')) { job.cached++; job.done++; job.reused += p.frames; job.frames[p.key] = p.frames; } else fresh.push(p);
  await pool(fresh, WORKERS, async p => {
    signal.throwIfAborted();
    await renderScene({ clueVideo:p.input.clip?path.join(dir,'assets',p.input.clip):null, factVideo:p.input.fact?.video?path.join(dir,'assets',p.input.fact.video):null, input: p.input, dur: p.dur, voices: p.voices, images: p.images, out: p.out, background: media.background, transition: media.transition, height, encoder }, signal, f => { job.frames[p.key] = f; });
    job.frames[p.key] = p.frames; job.done++;
  });

  signal.throwIfAborted(); job.phase = 'join';
  const seconds = plans.reduce((a, p) => a + p.frames, 0) / FPS;
  if (job.scene) { const name = `preview-${plans[0].key}.mp4`; await join(plans, path.join(cache, name), seconds, null, 0, signal); return { url: `/files/p/${project.id}/cache/${name}`, seconds }; }

  const out = path.join(dir, 'output'), d = new Date(), two = v => String(v).padStart(2, '0'); await fs.mkdir(out, { recursive: true });
  const stem = `${slugify(project.name)}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`, tmp = path.join(out, `.${stem}.mp4`);
  try { await join(plans, tmp, seconds, media.music, project.media.musicVolume, signal); await fs.rename(tmp, path.join(out, stem + '.mp4')); } finally { await fs.rm(tmp, { force: true }); }
  await renderThumb(project, path.join(out, stem + '.jpg'));
  await prune(cache, new Set(plans.map(p => p.key)));
  return { video: stem + '.mp4', thumbnail: stem + '.jpg', seconds, size: (await fs.stat(path.join(out, stem + '.mp4'))).size };
}

function renderScene(job, signal, onFrame) {
  return new Promise((resolve, reject) => {
    const child = fork(new URL('./scene-worker.js', import.meta.url), { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }); let failure = 'Tiến trình dựng cảnh dừng đột ngột.';
    const stop = () => child.kill('SIGKILL'); signal.addEventListener('abort', stop, { once: true });
    child.on('message', m => { if (m.frame) onFrame(m.frame); if (m.error) failure = m.error; });
    child.on('error', reject);
    child.on('exit', async code => {
      signal.removeEventListener('abort', stop); if (code === 0) return resolve();
      await Promise.all(['.mp4.tmp', '.pcm.tmp'].map(e => fs.rm(job.out + e, { force: true }))); reject(new Error(signal.aborted ? 'Đã hủy.' : failure));
    });
    child.send(job);
  });
}

/** Video is copied; the PCM tracks are joined sample-exact and encoded once, so sound never drifts. */
async function join(plans, out, seconds, music, volume, signal) {
  const list = `${out}.txt`; await fs.writeFile(list, plans.map(p => `file '${(p.out + '.mp4').replaceAll("'", "'\\''")}'`).join('\n'));
  const args = ['-hide_banner', '-v', 'error', '-y', '-f', 'concat', '-safe', 0, '-i', list, '-f', 's16le', '-ar', RATE, '-ac', 1, '-i', 'pipe:0'];
  const stereo = 'pan=stereo|c0=c0|c1=c0'; // plain conversion to stereo would make everything 3 dB quieter than the preview
  let graph = `[1:a]${stereo}[a]`;
  if (music) { // music ducks under the voice and fades out with the video
    args.push('-stream_loop', -1, '-i', music);
    graph = `[1:a]${stereo},asplit[v][k];[2:a]aresample=${RATE},aformat=channel_layouts=stereo,volume=${volume}[m];[m][k]sidechaincompress=threshold=0.02:ratio=5:attack=30:release=600[d];[v][d]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95:level=0,afade=t=out:st=${Math.max(0, seconds - 1.5)}:d=1.5[a]`;
  }
  args.push('-filter_complex', graph, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', seconds, '-movflags', '+faststart', out);
  try {
    const ff = spawn('ffmpeg', args.map(String), { signal, stdio: ['pipe', 'ignore', 'pipe'] }); let err = ''; ff.stderr.on('data', d => { err = (err + d).slice(-2000); }); ff.stdin.on('error', () => {});
    const closed = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', res); });
    const feed = pipeline(async function* () { for (const p of plans) yield* createReadStream(p.out + '.pcm'); }, ff.stdin).catch(() => {}); // ffmpeg's exit code tells whether it worked
    const code = await closed; if (code) throw new Error('Ghép video lỗi: ' + err.trim().split('\n').slice(-2).join(' ')); await feed;
  } finally { await fs.rm(list, { force: true }); }
  const info = await probe(out); if (Math.abs(info.duration - seconds) > .15) throw new Error(`Video ghép ra dài ${info.duration.toFixed(2)}s thay vì ${seconds.toFixed(2)}s.`);
}

async function prune(cache, keep) { for (const f of await fs.readdir(cache)) if (!keep.has(f.split('.')[0])) await fs.rm(path.join(cache, f), { force: true }); }

/** 4K thumbnail under 2 MB, YouTube's strictest upload limit. */
export async function renderThumb(project, file) {
  if (project.type === 'wall') return wallThumb(project, file);
  GlobalFonts.registerFromPath(path.join(ROOT, 'assets/fonts/BeVietnamPro-Black.ttf'), 'BV');
  const p = thumbInput(project), { background } = await projectMedia(project), images = {};
  const loaded=new Map();
  for(const [key,ref] of Object.entries(p.images)){
    if(!ref) continue;
    if(!loaded.has(ref.file)) loaded.set(ref.file,await loadArtwork(imagePath(projectDir(project.id),ref)));
    images[key]=loaded.get(ref.file);
  }
  const mixer = hueMatrix(p.hue, 1.2).flatMap((row, i) => row.map((v, j) => `${'rgb'[i]}${'rgb'[j]}=${v}`)).join(':');
  const bg = await loadImage(await ffmpeg(['-i', path.join(background, 'still.jpg'), '-vf', `format=gbrp,colorchannelmixer=${mixer}`, '-frames:v', 1, '-c:v', 'png', '-f', 'image2pipe', '-']));
  const c = createCanvas(TW * 3, TH * 3), x = c.getContext('2d'); x.scale(3, 3); x.drawImage(bg, 0, 0, TW, TH); drawThumb(x, p, images);
  let q = 92, jpg; do { jpg = await c.encode('jpeg', q); q -= 8; } while (jpg.length > 1.95e6 && q > 30);
  await fs.writeFile(file, jpg);
}
