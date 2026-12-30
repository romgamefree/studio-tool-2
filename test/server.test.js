// End to end: a real server, a stand-in for Google's API, real rendering at 720p.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { ffmpeg, probe, RATE, wavBuffer } from '../server/media.js';
import { sceneList } from '../shared/model.js';
import { buildScene, sceneInput } from '../shared/scenes.js';

const PORT = 5391, base = `http://127.0.0.1:${PORT}`, V = 'google:vi-VN-Chirp3-HD-Test', seen = []; let dir, mock, server, id, busy = 0;
const call = async (method, url, body, headers = {}) => { const raw = body instanceof Uint8Array, r = await fetch(base + url, { method, body: raw ? body : body && JSON.stringify(body), headers: { ...(body && !raw && { 'Content-Type': 'application/json' }), ...headers } }), t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j }; };
const finish = async job => { for (;;) { const j = (await call('GET', `/api/jobs/${job}`)).body; if (j.state !== 'running') return j; await new Promise(r => setTimeout(r, 60)); } };
// each spoken line is 0.2 s silence + a tone of 0.8 s
const voice = wavBuffer(Int16Array.from({ length: RATE }, (_, i) => (i < .2 * RATE ? 0 : 9000 * Math.sin(i * 2 * Math.PI * 300 / RATE))));

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-e2e-'));
  mock = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; seen.push({ url: q.url, key: q.headers['x-goog-api-key'], body: b && JSON.parse(b) }); r.setHeader('Content-Type', 'application/json');
    if (q.url === '/v1/voices') return r.end(JSON.stringify({ voices: [{ name: V.slice(7), languageCodes: ['vi-VN'], ssmlGender: 'FEMALE' }] })); if (b.includes('LỖI')) { r.statusCode = 400; return r.end('{"error":{"message":"bad text"}}'); } if (busy > 0) { busy--; r.statusCode = 429; return r.end('{"error":{"message":"quota"}}'); } r.end(JSON.stringify({ audioContent: voice.toString('base64') })); });
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  server = spawn(process.execPath, ['server/index.js'], { cwd: path.resolve(import.meta.dirname, '..'), env: { ...process.env, PORT, QA_DATA_DIR: dir, GOOGLE_TTS_API_KEY: 'test', GOOGLE_TTS_BASE: `http://127.0.0.1:${mock.address().port}` }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { server.stdout.once('data', r); server.once('exit', () => j(new Error('server did not start'))); });
});
after(async () => { server?.kill(); mock?.close(); await fs.rm(dir, { recursive: true, force: true }); });

test('projects: create, save, stale save, other websites', async () => {
  id = (await call('POST', '/api/projects', { name: 'Đố vui số 1' })).body.id; const p = (await call('GET', `/api/projects/${id}`)).body;
  Object.assign(p, { voice: { id: V, lang: 'vi-VN', rate: 1 } }); Object.assign(p.timing, { think: 3, hold: 1.5 }); p.outro.seconds = 5; p.questions = p.questions.slice(0, 2);
  assert.deepEqual((await call('PUT', `/api/projects/${id}`, p)).body, { rev: 1 }); assert.equal((await call('PUT', `/api/projects/${id}`, p)).status, 409);
  assert.equal((await call('GET', '/api/projects', null, { Origin: 'https://evil.example' })).status, 403); assert.equal((await call('GET', '/api/projects', null, { Origin: 'http://localhost:5391' })).status, 200);
  const rebinding = await new Promise(r => http.get({ host: '127.0.0.1', port: PORT, path: '/api/projects', headers: { Host: 'evil.example' } }, x => r(x.statusCode))); assert.equal(rebinding, 403);
  for (const u of ['/api/projects/..%2f..', `/files/p/${id}/assets/..%2fproject.json`, `/files/p/${id}/x/project.json`, '/files/defaults/constructor/x']) assert.equal((await call('GET', u)).status, 404, u);
});

test('uploads: pictures are checked, videos are prepared', async () => {
  const png = await ffmpeg(['-f', 'lavfi', '-i', 'color=c=purple:s=400x300', '-frames:v', 1, '-c:v', 'png', '-f', 'image2pipe', '-']), up = (kind, body, extra = '') => call('POST', `/api/projects/${id}/assets?kind=${kind}${extra}`, body);
  const im = await up('image', png); assert.match(im.body.file, /^img-[a-f0-9]{12}\.png$/);
  assert.equal((await up('image', Buffer.from('<svg onload=alert(1)>'))).status, 400); assert.equal((await up('constructor', png)).status, 400); assert.equal((await up('transition', png)).status, 400); assert.equal((await up('music', png, '&name=a.exe')).status, 400);
  const p = (await call('GET', `/api/projects/${id}`)).body; p.questions[0].image = im.body; assert.equal((await call('PUT', `/api/projects/${id}`, p)).status, 200);
});

test('export: exact length, sound on the picture, clean joins, cached second run', async () => {
  busy = 3; // the first requests are told to slow down, which must not fail the export
  const p = (await call('GET', `/api/projects/${id}`)).body, start = async o => (await call('POST', `/api/projects/${id}/render`, o)).body.job, job = await start({ height: 720 });
  assert.equal((await call('POST', `/api/projects/${id}/render`, { height: 720 })).status, 409);
  const j = await finish(job); assert.equal(j.state, 'done', j.error); assert.equal(busy, 0); const file = path.join(dir, 'projects', id, 'output', j.result.video), info = await probe(file);
  assert.deepEqual([info.video.width, info.video.height, info.audio], [1280, 720, true]);

  // rebuild the timeline from the known voice length and compare it with the file
  const tr = (await call('GET', '/api/meta')).body.transition, spoken = (await call('POST', '/api/tts', { voice: p.voice, lines: { a: 'Hà Nội.' } })).body.lines.a.duration; assert.ok(spoken > .8 && spoken < .95, `trimmed to ${spoken}`);
  let t = 0; const scenes = sceneList(p).map(s => { const b = buildScene(sceneInput(p, s.id), { a: spoken, b: spoken, ask: spoken, options: spoken, answer: spoken }, tr), r = { ...b, start: t }; t += b.end; return r; });
  assert.equal(+info.video.nb_frames, Math.round(t * 30)); assert.ok(Math.abs(info.duration - t) < .05, `${info.duration} vs ${t}`);

  const pcm = new Int16Array((await ffmpeg(['-i', file, '-ac', 1, '-ar', RATE, '-f', 's16le', '-'])).buffer.slice(0)), level = (a, b) => { let e = 0; const i0 = Math.round(a * RATE), i1 = Math.round(b * RATE); for (let i = i0; i < i1; i++) e += pcm[i] ** 2; return Math.sqrt(e / (i1 - i0)) / 32768; };
  const px = await ffmpeg(['-i', file, '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), at = (f, X, Y) => [...px.subarray((f * 14400 + Y * 160 + X) * 3, (f * 14400 + Y * 160 + X) * 3 + 3)];
  for (const s of scenes.filter(s => s.marks.reveal)) { // the ding must start on the frame where the wrong options begin to fade
    const r = s.start + s.marks.reveal; let on = r - .15; while (level(on, on + .005) < .08 && on < r + .2) on += .001; assert.ok(Math.abs(on - r) < .02, `ding ${on.toFixed(3)} reveal ${r.toFixed(3)}`);
    const wrong = [0, 1, 2].find(i => i !== (s === scenes[1] ? p.questions[0] : p.questions[1]).answer), Y = Math.round((300 + wrong * 180 + 70) / 12), white = f => Math.min(...at(f, 148, Y)); const f = Math.round(r * 30); assert.ok(white(f - 2) > 235 && white(f + 8) < 235, `fade at ${f}: ${white(f - 2)} ${white(f + 8)}`);
  }
  const covered = f => { let c = 0; for (let i = 0; i < 14400; i += 7) { const o = (f * 14400 + i) * 3; if (px[o] > 225 && px[o + 1] > 95 && px[o + 1] < 145 && px[o + 2] < 40) c++; } return c / Math.ceil(14400 / 7); };
  for (const s of scenes.slice(1)) for (const d of [-1, 0]) assert.ok(covered(Math.round(s.start * 30) + d) > .98, `join at ${s.start.toFixed(2)} (${d}): ${covered(Math.round(s.start * 30) + d)}`);

  p.questions[1].text = 'Hành tinh nào nóng nhất?'; await call('PUT', `/api/projects/${id}`, p); const again = await finish(await start({ height: 720 })); assert.equal(again.state, 'done', again.error); assert.equal(again.cached, 4); // five scenes, one edited
  const jpg = path.join(dir, 'projects', id, 'output', again.result.thumbnail), thumb = await probe(jpg); assert.deepEqual([thumb.video.width, thumb.video.height], [3840, 2160]); assert.ok((await fs.stat(jpg)).size < 2e6);
  assert.equal((await call('GET', `/api/projects/${id}/outputs`)).body.length, 4);
  const sent = seen.find(s => s.url === '/v1/text:synthesize'); assert.equal(sent.key, 'test'); assert.deepEqual(sent.body.voice, { languageCode: 'vi-VN', name: V.slice(7) }); assert.equal(sent.body.audioConfig.audioEncoding, 'LINEAR16');
});

test('a voice failure or a cancel ends the job and frees the queue', async () => {
  const p = (await call('GET', `/api/projects/${id}`)).body; p.questions[0].ask = 'LỖI'; p.rev = (await call('PUT', `/api/projects/${id}`, p)).body.rev;
  const bad = await finish((await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job); assert.equal(bad.state, 'error'); assert.match(bad.error, /bad text/);
  p.questions[0].ask = 'Câu mới'; p.timing.think = 30; p.rev = (await call('PUT', `/api/projects/${id}`, p)).body.rev; const job = (await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job;
  await new Promise(r => setTimeout(r, 700)); await call('POST', `/api/jobs/${job}/cancel`, {}); assert.equal((await finish(job)).state, 'cancelled'); assert.equal((await call('GET', '/api/jobs/active')).body, null);
  p.questions[0].text = ''; await call('PUT', `/api/projects/${id}`, p); assert.equal((await call('POST', `/api/projects/${id}/render`, { height: 720 })).status, 400);
  assert.equal((await call('DELETE', `/api/projects/${id}`)).status, 200); assert.equal((await call('GET', `/api/projects/${id}`)).status, 404); assert.equal((await fs.readdir(path.join(dir, 'trash'))).length, 1);
});
