// Turns a wall project into an MP4: music (kept per length) -> parts in parallel (cached) -> join -> thumbnail.
import { fork, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { uid } from '../shared/model.js';
import { createEngine, H, W } from '../shared/wall/engine.js';
import { plan, soundKey, thumbIndex } from '../shared/wall/model.js';
import { ffmpeg, probe, videoEncoder } from './media.js';
import { DATA, projectDir, ROOT, slugify } from './store.js';

const WORKERS = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 2)));
export const SOUND_DIR = path.join(DATA, 'cache', 'wall-sound');
const exists = f => fs.access(f).then(() => true, () => false);
const hashOf = files => { let h; return () => (h ??= (async () => { const s = createHash('sha1'); for (const f of files) s.update(await fs.readFile(path.join(ROOT, f))); return s.digest('hex'); })()); };
/** Change whenever the drawing or the music code changes, which invalidates what was cached. */
const pictureHash = hashOf(['shared/wall/engine.js', 'shared/wall/kit.js', 'shared/wall/looks/neon.js', 'shared/wall/looks/paper.js', 'shared/wall/looks/ocean.js', 'shared/wall/poses.js', 'shared/wall/model.js', 'server/wall-worker.js']), soundHash = hashOf(['shared/wall/sound.js', 'shared/wall/model.js', 'server/wall-worker.js', 'server/wall-render.js']);

/** One child process that takes a task at a time. */
function worker() {
  const child = fork(new URL('./wall-worker.js', import.meta.url), { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const ask = (task, onFrame) => new Promise((resolve, reject) => {
    const done = f => { child.off('message', heard); child.off('exit', gone); child.off('error', gone); f(); };
    const heard = m => (m.frame ? onFrame?.(m.frame) : done(() => (m.error ? reject(new Error(m.error)) : resolve())));
    const gone = () => done(() => reject(new Error('Tiến trình dựng hình dừng đột ngột.')));
    child.on('message', heard); child.on('exit', gone); child.on('error', gone); child.send(task, e => e && gone());
  });
  return { ask, stop: () => child.kill('SIGKILL') };
}

// ---------- music ----------
const loudness = file => new Promise((resolve, reject) => { // integrated loudness in LUFS
  const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = '';
  p.stderr.on('data', d => { err = (err + d).slice(-3000); }); p.on('error', reject);
  p.on('close', code => { const m = [...err.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1); return code || !m ? reject(new Error('Không đo được độ to của nhạc.')) : resolve(+m[1]); });
});

const making = new Map();
/**
 * The music of a video as a WAV file at the loudness YouTube plays (-14 LUFS, peaks below -1 dB).
 * It depends only on how many walls there are, so the preview and every export of that length share one file.
 */
export async function wallSound(show) {
  const p = plan(show), key = `${soundKey(show)}-${(await soundHash()).slice(0, 10)}`, file = path.join(SOUND_DIR, key + '.wav'), found = { file, name: key + '.wav', seconds: p.seconds };
  if (await exists(file)) { const now = new Date(); await fs.utimes(file, now, now).catch(() => {}); return found; }
  if (!making.has(key)) making.set(key, (async () => {
    await fs.mkdir(SOUND_DIR, { recursive: true }); const raw = path.join(SOUND_DIR, `.${key}.${uid()}.raw.wav`), tmp = path.join(SOUND_DIR, `.${key}.${uid()}.wav`), w = worker();
    try {
      await w.ask({ sound: { show: { howto: show.howto, rounds: show.rounds.map(() => ({})) }, out: raw } });
      await ffmpeg(['-i', raw, '-af', `volume=${(-14 - await loudness(raw)).toFixed(2)}dB,alimiter=limit=0.84:level=0:attack=2:release=60`, '-ar', 48000, '-c:a', 'pcm_s16le', tmp]); await fs.rename(tmp, file);
    } finally { w.stop(); await Promise.all([raw, tmp].map(f => fs.rm(f, { force: true }))); }
    const old = await Promise.all((await fs.readdir(SOUND_DIR)).filter(f => !f.startsWith('.')).map(async f => [f, (await fs.stat(path.join(SOUND_DIR, f)).catch(() => ({ mtimeMs: 0 }))).mtimeMs])); // keep the eight used last
    for (const [f] of old.sort((a, b) => b[1] - a[1]).slice(8)) await fs.rm(path.join(SOUND_DIR, f), { force: true });
  })().finally(() => making.delete(key)));
  await making.get(key); return found;
}

// ---------- video ----------
const look = r => r && [r.mode, r.theme, r.wall, r.pose, r.flip, r.shape, r.poses];

export async function renderWall(job, project, height) {
  const { signal } = job.abort, dir = projectDir(project.id), cache = path.join(dir, 'cache'), encoder = await videoEncoder(), base = await pictureHash(), p = plan(project);
  await fs.mkdir(cache, { recursive: true });
  job.phase = 'sound'; const sound = await wallSound(project); signal.throwIfAborted();

  const common = [base, project.look, project.title, project.sub, project.theme, project.text, project.rounds.length, project.rounds.find(r => r.mode === 'solo')?.pose, height, encoder];
  const parts = p.parts.map(q => { const key = createHash('sha1').update(JSON.stringify([common, q.kind, q.at, q.from, q.to, q.i, q.first, look(q.round), look(q.next)])).digest('hex').slice(0, 20); return { key, from: q.from, to: q.to, frames: q.to - q.from, out: path.join(cache, key) }; });
  job.total = parts.length; job.totalFrames = p.frames; job.phase = 'scenes'; job.scenesAt = Date.now(); const fresh = [];
  for (const q of parts) if (await exists(q.out + '.mp4')) { job.cached++; job.done++; job.reused += q.frames; job.frames[q.key] = q.frames; } else fresh.push(q);

  const crew = Array.from({ length: Math.min(WORKERS, fresh.length) }, worker), stop = () => crew.forEach(w => w.stop()); signal.addEventListener('abort', stop, { once: true });
  try { await Promise.all(crew.map(async w => { for (let q; (q = fresh.shift());) { signal.throwIfAborted(); await w.ask({ part: { show: project, from: q.from, to: q.to, height, encoder, out: q.out } }, f => { job.frames[q.key] = f; }); job.frames[q.key] = q.frames; job.done++; } })); }
  catch (e) { throw signal.aborted ? new Error('Đã hủy.') : e; }
  finally { signal.removeEventListener('abort', stop); stop(); }

  signal.throwIfAborted(); job.phase = 'join';
  const out = path.join(dir, 'output'), d = new Date(), two = v => String(v).padStart(2, '0'); await fs.mkdir(out, { recursive: true });
  const stem = `${slugify(project.name)}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`, tmp = path.join(out, `.${stem}.mp4`), list = path.join(cache, `.${stem}.txt`);
  try {
    await fs.writeFile(list, parts.map(q => `file '${(q.out + '.mp4').replaceAll("'", "'\\''")}'`).join('\n'));
    await ffmpeg(['-f', 'concat', '-safe', 0, '-i', list, '-i', sound.file, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', p.seconds, '-movflags', '+faststart', '-f', 'mp4', tmp], { signal });
    const info = await probe(tmp); if (Math.abs(info.duration - p.seconds) > .15) throw new Error(`Video ghép ra dài ${info.duration.toFixed(2)}s thay vì ${p.seconds.toFixed(2)}s.`);
    await fs.rename(tmp, path.join(out, stem + '.mp4'));
  } finally { await Promise.all([tmp, list].map(f => fs.rm(f, { force: true }))); }
  await wallThumb(project, path.join(out, stem + '.jpg'));
  const keep = new Set(parts.map(q => q.key)); for (const f of await fs.readdir(cache)) if (!keep.has(f.split('.')[0])) await fs.rm(path.join(cache, f), { force: true });
  return { video: stem + '.mp4', thumbnail: stem + '.jpg', seconds: p.seconds, size: (await fs.stat(path.join(out, stem + '.mp4'))).size };
}

let engine;
/** 1920x1080 thumbnail built around the wall chosen in the project. */
export async function wallThumb(project, file) {
  GlobalFonts.registerFromPath(path.join(ROOT, 'assets/fonts/BeVietnamPro-Black.ttf'), 'BV'); engine ??= createEngine(createCanvas, 1);
  const c = createCanvas(W, H); engine.thumb(c.getContext('2d'), project, thumbIndex(project)); engine.forget();
  await fs.writeFile(file, await c.encode('jpeg', 92));
}
