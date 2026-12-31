import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import express from 'express';
import { run } from './media.js';
import { ROOT, addAsset, createProject, defaultMedia, duplicateProject, httpError, listProjects, projectDir, readProject, saveProject, trashProject } from './store.js';
import { activeJob, cancelJob, getJob, renderThumb, startRender } from './render.js';
import { SOURCES, TTS_DIR, listSources, resolveVoice, speak } from './tts.js';
import { LOOK_NAMES, MAX_ROUNDS } from '../shared/wall/model.js';
import { SOUND_DIR, wallSound } from './wall-render.js';

const PORT = +(process.env.PORT || 5178), HOST = '127.0.0.1', dev = process.argv.includes('--dev');
const app = express(); app.disable('x-powered-by');

// Only pages served from this machine may talk to the server; blocks other websites and DNS rebinding.
const local = h => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h ?? '');
app.use((req, res, next) => {
  const o = req.headers.origin, ok = local(req.headers.host) && (!o || local(o.replace(/^https?:\/\//, '')));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return ok ? next() : res.status(403).json({ error: 'Chỉ dùng được trên chính máy này.' });
});

const api = express.Router(); app.use('/api', api);
const json = express.json({ limit: '4mb' });

api.use('/emoji', express.static(path.join(ROOT,'node_modules/@twemoji/svg'),{index:false,fallthrough:false}));
api.get('/meta', async (_q, res) => {
  const [sources, d] = await Promise.all([listSources(), defaultMedia()]);
  res.json({ sources: sources.map(({ voices, ...s }) => s), voices: sources.flatMap(s => s.voices), mac: process.platform === 'darwin', transition: { inSec: d.transition.inSec, outSec: d.transition.outSec } });
});
api.get('/projects', async (_q, res) => res.json(await listProjects()));
api.post('/projects', json, async (q, res) => res.json(await createProject(String(q.body?.name ?? ''), q.body?.template, q.body?.type)));
api.get('/projects/:id', async (q, res) => res.json(await readProject(q.params.id)));
api.put('/projects/:id', json, async (q, res) => res.json({ rev: await saveProject(q.params.id, q.body) }));
api.delete('/projects/:id', async (q, res) => { if (activeJob()?.projectId === q.params.id) throw httpError(409, 'Dự án đang được xuất, chưa xóa được.'); await trashProject(q.params.id); res.json({ ok: true }); });
api.post('/projects/:id/duplicate', async (q, res) => res.json(await duplicateProject(q.params.id)));

const LIMITS = { clue: 500e6, fact: 500e6, image: 30e6, logo: 30e6, music: 200e6, background: 2e9, transition: 2e9 };
api.post('/projects/:id/assets', async (q, res) => {
  const { kind, name, cutout } = q.query, max = Object.hasOwn(LIMITS, kind ?? '') && LIMITS[kind]; if (!max) throw httpError(400, 'Loại file không hỗ trợ.');
  await readProject(q.params.id);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-up-')), tmp = path.join(dir, 'file'); let size = 0;
  try {
    await pipeline(q, new Transform({ transform(c, _e, cb) { size += c.length; cb(size > max ? httpError(413, `File quá lớn (tối đa ${max / 1e6} MB).`) : null, c); } }), createWriteStream(tmp));
    if (!size) throw httpError(400, 'File trống.');
    res.json(await addAsset(q.params.id, kind, tmp, { name: String(name ?? '').slice(0, 160), cutout: cutout === '1' }));
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

// Setting up the sources of voices. The answers say whether a key or account works, never what it is.
const source = q => SOURCES.find(s => s.id === q.params.source) ?? (() => { throw httpError(404, 'Không có nguồn giọng này.'); })();
api.get('/sources/:source', async (q, res) => res.json(await source(q).status()));
api.put('/sources/:source', json, async (q, res) => { await source(q).connect(q.body ?? {}); res.json(await source(q).status()); });
api.delete('/sources/:source', async (q, res) => { if (!source(q).disconnect) throw httpError(404, 'Không có tài khoản cần xóa.'); await source(q).disconnect(q.query); res.json(await source(q).status()); });
api.post('/sources/:source/deploy', async (q, res) => { if (!source(q).deploy) throw httpError(404, 'Nguồn giọng này không cần cài.'); await source(q).deploy(); res.json(await source(q).status()); });

api.post('/tts', json, async (q, res) => {
  const v = q.body?.voice ?? {}, voice = { id: String(v.id ?? ''), lang: String(v.lang ?? 'vi-VN'), rate: Math.min(1.6, Math.max(.6, +v.rate || 1)) }, lines = Object.entries(q.body?.lines ?? {}).filter(([, t]) => typeof t === 'string' && t.trim()).slice(0, 10);
  const found = await resolveVoice(voice), spoken = {};
  // one line after another: a preview then keeps a single Modal container busy instead of starting three
  for (const [k, t] of lines) { const s = await speak({ ...voice, id: found.id }, t.slice(0, 600)); spoken[k] = { url: `/files/tts/${s.hash}.wav`, duration: s.duration }; }
  res.json({ voice: found, lines: spoken });
});

// The music of a wall video with this many walls, for the preview; made once, then served as a file.
api.post('/wall/sound', json, async (q, res) => {
  const n = +q.body?.rounds; if (!Number.isInteger(n) || n < 0 || n > MAX_ROUNDS) throw httpError(400, 'Số bức tường không hợp lệ.');
  const s = await wallSound({ howto: q.body?.howto !== false, look: Object.hasOwn(LOOK_NAMES, q.body?.look) ? q.body.look : 'classic', rounds: Array.from({ length: n }, () => ({})) }); res.json({ url: `/files/wall-sound/${s.name}`, seconds: s.seconds });
});

api.post('/projects/:id/render', json, async (q, res) => res.json({ job: startRender(await readProject(q.params.id), { height: q.body?.height, scene: q.body?.scene ?? null }) }));
api.get('/jobs/active', (_q, res) => res.json(activeJob()));
api.get('/jobs/:id', (q, res) => res.json(getJob(q.params.id)));
api.post('/jobs/:id/cancel', (q, res) => { cancelJob(q.params.id); res.json({ ok: true }); });

const outputDir = id => path.join(projectDir(id), 'output');
api.get('/projects/:id/outputs', async (q, res) => {
  const dir = outputDir(q.params.id), names = (await fs.readdir(dir).catch(() => [])).filter(f => /^[^.].*\.(mp4|jpg)$/.test(f));
  const all = await Promise.all(names.map(async name => { const s = await fs.stat(path.join(dir, name)); return { name, size: s.size, at: s.mtimeMs, url: `/files/p/${q.params.id}/output/${encodeURIComponent(name)}` }; }));
  res.json(all.sort((a, b) => b.at - a.at));
});
api.post('/projects/:id/thumbnail', async (q, res) => {
  const p = await readProject(q.params.id), dir = outputDir(p.id), name = `thumbnail-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.jpg`;
  await fs.mkdir(dir, { recursive: true }); await renderThumb(p, path.join(dir, name)); res.json({ name, url: `/files/p/${p.id}/output/${name}` });
});
api.post('/projects/:id/reveal', async (q, res) => {
  if (process.platform !== 'darwin') throw httpError(400, 'Chỉ mở được thư mục trên macOS.');
  await readProject(q.params.id); const dir = outputDir(q.params.id); await fs.mkdir(dir, { recursive: true }); spawn('open', [dir], { stdio: 'ignore' }); res.json({ ok: true });
});
api.use((_q, _s, next) => next(httpError(404, 'Không có chức năng này.')));

const AREAS = new Set(['assets', 'cache', 'output']);
app.get('/files/p/:id/:area/*rest', (q, res, next) => { if (!AREAS.has(q.params.area)) return next(httpError(404, 'Không tìm thấy file.')); res.sendFile(q.params.rest.join('/'), { root: path.join(projectDir(q.params.id), q.params.area), ...(q.query.download !== undefined && { headers: { 'Content-Disposition': 'attachment' } }) }, e => e && !res.headersSent && next(httpError(404, 'Không tìm thấy file.'))); });
app.use('/files/tts', express.static(TTS_DIR, { immutable: true, maxAge: '1y' }));
app.use('/files/wall-sound', express.static(SOUND_DIR, { maxAge: '1h' }));
app.get('/files/defaults/:kind/:file', async (q, res, next) => { const d = ['background', 'transition'].includes(q.params.kind) && (await defaultMedia())[q.params.kind]; if (!d) return next(httpError(404, 'Không tìm thấy file.')); res.sendFile(q.params.file, { root: d.dir }, e => e && !res.headersSent && next(httpError(404, 'Không tìm thấy file.'))); });
app.use('/assets', express.static(path.join(ROOT, 'assets'), { maxAge: '1h' }));

if (dev) { const { createServer } = await import('vite'); app.use((await createServer({ configFile: path.join(ROOT, 'vite.config.js'), server: { middlewareMode: true, host: HOST }, appType: 'spa' })).middlewares); }
else { app.use(express.static(path.join(ROOT, 'dist'))); app.get('/{*any}', (_q, res) => res.sendFile('index.html', { root: path.join(ROOT, 'dist') })); }

// The log gets a full trace only for programming and system errors, not for expected ones such as a missing login.
app.use((e, _q, res, _n) => { const status = e.status ?? e.statusCode ?? 500; if (status >= 500) console.error(e.name === 'Error' && !e.code ? e.message : e); if (!res.headersSent) res.status(status).json({ error: status >= 500 && !e.message ? 'Có lỗi xảy ra.' : e.message, setup: e.setup }); });

try { await Promise.all([run('ffmpeg', ['-version']), run('ffprobe', ['-version'])]); } catch (e) { console.error(`${e.message}\nCài bằng lệnh: brew install ffmpeg`); process.exit(1); }
const server = app.listen(PORT, HOST, () => console.log(`Mở trình duyệt tại http://localhost:${PORT}`));
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang được dùng. Thử: PORT=5179 npm start` : e.message); process.exit(1); });
SOURCES.find(s=>s.id==='local')?.ready().catch(e=>console.warn('VieNeu Local:',e.message));
defaultMedia().catch(e => console.error('Không chuẩn bị được nền mặc định:', e.message));
