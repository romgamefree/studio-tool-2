// Wall videos: the model, the drawing code in Node, and a real export through the server at 720p.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { probe } from '../server/media.js';
import { createEngine, H, LOOKS, THEMES, W, WALLS } from '../shared/wall/engine.js';
import { BEAT, defaultWall, DUO, FPS, MAX_ROUNDS, LOOK_NAMES, normalizeWall, plan, posterOf, randomRounds, SOLO, soundKey, TEXT, TEXT_LABELS, THEME_NAMES, validateWall, WALL_NAMES } from '../shared/wall/model.js';
import { POSES, SHAPES } from '../shared/wall/poses.js';
import { soundtrack, SR, TUNES } from '../shared/wall/sound.js';
import { startServer } from './stand-ins.js';

test('model: every name on the page is one the drawing code knows', () => {
  assert.deepEqual(Object.keys(THEME_NAMES), Object.keys(THEMES)); assert.deepEqual(Object.keys(LOOK_NAMES), Object.keys(LOOKS)); for (const l of Object.values(LOOKS)) assert.deepEqual(Object.keys(l.themes), Object.keys(THEMES)); assert.deepEqual(Object.keys(WALL_NAMES), Object.keys(WALLS));
  for (const k of Object.keys(SOLO)) assert.ok(POSES[k], k); assert.deepEqual(Object.keys(DUO), Object.keys(SHAPES));
  assert.deepEqual([...Object.keys(TEXT_LABELS), 'praise'], Object.keys(TEXT));
});

test('model: untrusted input becomes a valid video', () => {
  const p = normalizeWall({ type: 'wall', name: '  ', rev: '3', title: ['A'.repeat(40)], theme: 'constructor', howto: 0, text: { go: 7, praise: ['', ' OK ', 5], evil: 'x' }, thumb: { round: 99 }, rounds: [{ id: '../x', mode: 'toString', pose: 'holdHigh', shape: 'star', poses: ['nope'], flip: 'yes' }, { id: 'same1', mode: 'coop', shape: 'highTen' }, { id: 'same1', mode: 'versus', poses: ['kick', 'hips'] }, null] });
  assert.equal(p.name, 'Video vượt tường'); assert.equal(p.rev, 3); assert.deepEqual(p.title, ['A'.repeat(16), '']); assert.equal(p.theme, 'blue'); assert.equal(p.look, 'ocean'); assert.equal(p.howto, true);
  assert.equal(p.text.go, 'GO!'); assert.deepEqual(p.text.praise, ['OK']); assert.equal(p.text.evil, undefined); assert.equal(p.thumb.round, MAX_ROUNDS - 1);
  assert.deepEqual({ ...p.rounds[0], id: 0 }, { id: 0, mode: 'solo', theme: 'blue', wall: 'lemon', pose: 'star', flip: false, shape: 'holdHigh', poses: ['lunge', 'tree'] });
  assert.equal(new Set(p.rounds.map(r => r.id)).size, 4); assert.equal(p.rounds[1].id, 'same1'); assert.deepEqual(p.rounds[2].poses, ['kick', 'hips']);
  assert.equal(normalizeWall({ rounds: Array(99).fill({}) }).rounds.length, MAX_ROUNDS); assert.equal(normalizeWall({ howto: false }).howto, false);
  const once = normalizeWall(defaultWall()); assert.deepEqual(normalizeWall(once), once); // saving again changes nothing
  assert.deepEqual(validateWall({ ...p, rounds: [] }).filter(x => x.level === 'error').length, 1); assert.deepEqual(validateWall(normalizeWall(defaultWall())), []);
});

test('timing: parts follow each other without a gap, and a quick list never repeats a pose', () => {
  const show = normalizeWall(defaultWall()), p = plan(show);
  assert.equal(p.frames, 2166); assert.equal(p.parts[0].from, 0); assert.equal(p.parts.at(-1).to, p.frames); p.parts.slice(1).forEach((q, i) => assert.equal(q.from, p.parts[i].to));
  assert.deepEqual(p.parts.map(q => q.kind), ['title', 'howto', ...Array(6).fill('round'), 'outro']); assert.deepEqual(p.parts.filter(q => q.first).map(q => q.i), [0, 2, 4]);
  for (const q of p.parts) { const f = Math.floor(posterOf(q) * FPS); assert.ok(f >= q.from && f < q.to, q.kind); }
  const short = plan({ ...show, howto: false, rounds: [] }); assert.equal(short.beats, 22); assert.equal(soundKey(show), 'h6-ocean'); assert.equal(soundKey({ ...show, howto: false }), 'n6-ocean');
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, list = randomRounds(19, 'mix', rnd);
  assert.equal(list.length, 19); assert.deepEqual(normalizeWall({ rounds: list }).rounds, list); assert.deepEqual([...new Set(list.map(r => r.mode))], ['solo', 'coop', 'versus']);
  list.slice(1).forEach((r, i) => { assert.notEqual(r.pose, list[i].pose); assert.notEqual(r.shape, list[i].shape); assert.notEqual(r.wall, list[i].wall); assert.notEqual(r.poses[0], r.poses[1]); });
  assert.equal(randomRounds(999, 'coop').length, MAX_ROUNDS); assert.ok(randomRounds(5, 'coop').every(r => r.mode === 'coop'));
});

test('looks: each one draws every part and the thumbnail its own way, and has its own tune', () => {
  GlobalFonts.registerFromPath(path.resolve(import.meta.dirname, '../assets/fonts/BeVietnamPro-Black.ttf'), 'BV');
  const scale = 1 / 3, engine = createEngine(createCanvas, scale), size = [Math.round(W * scale), Math.round(H * scale)], base = { ...defaultWall(), look: 'classic' }, p = plan(base), frames = [...p.parts.map(q => Math.floor(posterOf(q) * FPS)), p.parts[2].from + 150, p.parts[6].from + 150];
  const shot = (show, f) => { const x = createCanvas(...size).getContext('2d'); if (f < 0) engine.thumb(x, show, -f); else engine.frame(x, f, show, p); return x.getImageData(0, 0, ...size).data; };
  const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90) n++; return n / (a.length / 4); };
  const first = [...frames, -2, -4].map(f => shot(base, f)), short = plan({ howto: false, rounds: [{}] }), tune = soundtrack(short).mix[0];
  assert.equal(normalizeWall({ ...base, look: 'no such look' }).look, 'ocean'); assert.equal(Object.keys(LOOK_NAMES)[0], defaultWall().look); assert.deepEqual(Object.keys(TUNES), Object.keys(LOOKS));
  for (const look of Object.keys(LOOKS).filter(l => l !== 'classic')) {
    const show = normalizeWall({ ...base, look }); assert.equal(show.look, look); assert.equal(soundKey(show), 'h6-' + look);
    [...frames, -2, -4].forEach((f, i) => { const d = shot(show, f); let lit = 0; for (let j = 0; j < d.length; j += 4) if (d[j] + d[j + 1] + d[j + 2] > 60) lit++; assert.ok(lit / (d.length / 4) > .08, `${look} frame ${f} is not empty`); assert.ok(apart(d, first[i]) > .35, `${look} frame ${f} is its own picture`); });
    assert.ok(apart(shot(show, frames[2]), shot(show, frames[2])) === 0, `${look} draws the same frame the same way twice`);
    engine.thumb(createCanvas(...size).getContext('2d'), { ...show, rounds: [] }, 0);
    const own = soundtrack(short, look).mix[0]; let peak = 0, diff = 0; for (let i = 0; i < own.length; i++) { peak = Math.max(peak, Math.abs(own[i])); diff += Math.abs(own[i] - tune[i]); }
    assert.equal(own.length, tune.length); assert.ok(peak <= 1 && peak > .5, look + ' tune level'); assert.ok(diff / own.length > .02, look + ' tune is its own');
  }
});

test('drawing: every part and the thumbnail come out at any size, and the music fills the video', async () => {
  GlobalFonts.registerFromPath(path.resolve(import.meta.dirname, '../assets/fonts/BeVietnamPro-Black.ttf'), 'BV');
  const show = normalizeWall({ ...defaultWall(), look: 'classic', title: ['TÊN RẤT DÀI ĐỂ THỬ', 'VƯỢT TƯỜNG'] }), p = plan(show), lit = x => { const d = x.getImageData(0, 0, x.canvas.width, x.canvas.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n / (d.length / 4); };
  for (const scale of [1 / 3, .5]) {
    const engine = createEngine(createCanvas, scale), x = createCanvas(Math.round(W * scale), Math.round(H * scale)).getContext('2d');
    for (const q of p.parts) { engine.frame(x, Math.floor(posterOf(q) * FPS), show, p); assert.ok(lit(x) > .3, `${q.kind} ${q.i ?? ''} at ${scale}`); }
    engine.frame(x, p.parts[2].from + 2, show, p); assert.ok(lit(x) > .9, 'the flash when a wall goes by');
    for (const i of [0, 2, 4, 99]) { engine.thumb(x, show, i); assert.ok(lit(x) > .3, 'thumbnail ' + i); }
    engine.thumb(x, { ...show, rounds: [] }, 0); assert.ok(lit(x) > .3, 'thumbnail without walls');
  }
  const short = plan({ howto: false, rounds: [{}] }), s = soundtrack(short); let peak = 0, energy = 0; for (const v of s.mix[0]) { peak = Math.max(peak, Math.abs(v)); energy += v * v; }
  assert.equal(s.mix[0].length, Math.round(short.seconds * SR)); assert.equal(s.mix[1].length, s.mix[0].length); assert.ok(peak <= 1 && peak > .5); assert.ok(Math.sqrt(energy / s.mix[0].length) > .05); assert.equal(short.seconds, Math.round(42 * BEAT * FPS) / FPS);
});

// ---------- through the server ----------
const PORT = 5394; let app, call, dir, id;
before(async () => { app = await startServer(PORT); ({ call, dir } = app); });
after(() => app?.stop());
const finish = async job => { for (;;) { const j = (await call('GET', `/api/jobs/${job}`)).body; if (j.state !== 'running') return j; await new Promise(r => setTimeout(r, 60)); } };

test('server: a wall project is created, saved and listed beside the quiz ones', async () => {
  const quiz = (await call('POST', '/api/projects', { name: 'Đố vui' })).body, p = (await call('POST', '/api/projects', { name: 'Tường số 1', type: 'wall' })).body; id = p.id;
  assert.equal(p.type, 'wall'); assert.equal(p.rounds.length, 6); assert.equal(quiz.type, undefined);
  Object.assign(p, { howto: false, rounds: p.rounds.slice(2, 3), thumb: { round: 0 }, type: 'quiz' });
  assert.deepEqual((await call('PUT', `/api/projects/${id}`, p)).body, { rev: 1 }); assert.equal((await call('PUT', `/api/projects/${id}`, p)).status, 409);
  const saved = (await call('GET', `/api/projects/${id}`)).body; assert.equal(saved.type, 'wall'); assert.equal(saved.rounds[0].shape, 'leanOut'); assert.equal(saved.questions, undefined);
  assert.equal((await call('PUT', `/api/projects/${quiz.id}`, { ...quiz, type: 'wall' })).status, 200); assert.equal((await call('GET', `/api/projects/${quiz.id}`)).body.questions.length, 4);
  const list = (await call('GET', '/api/projects')).body; assert.deepEqual(list.map(x => [x.type, x.questions, x.walls]).sort(), [['quiz', 4, 0], ['wall', 0, 1]]);
  const copy = (await call('POST', `/api/projects/${id}/duplicate`)).body; assert.equal(copy.type, 'wall'); assert.equal(copy.rounds.length, 1); await call('DELETE', `/api/projects/${copy.id}`);
});

test('server: the music is made once per length and has the loudness of the export', async () => {
  for (const body of [{ rounds: -1 }, { rounds: 41 }, { rounds: 1.5 }, {}]) assert.equal((await call('POST', '/api/wall/sound', body)).status, 400);
  const a = (await call('POST', '/api/wall/sound', { howto: false, rounds: 1 })).body, b = (await call('POST', '/api/wall/sound', { howto: false, rounds: 1 })).body; assert.deepEqual(a, b);
  const file = path.join(dir, 'cache', 'wall-sound', path.basename(a.url)), info = await probe(file); assert.ok(Math.abs(info.duration - a.seconds) < .01); assert.ok(info.audio); assert.equal((await fs.readdir(path.dirname(file))).length, 1);
  const r = await fetch(`http://127.0.0.1:${PORT}${a.url}`, { headers: { Range: 'bytes=0-99' } }); assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100);
});

test('server: a wall video is exported with its thumbnail, and unchanged parts are reused', async () => {
  const first = await finish((await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job); assert.equal(first.state, 'done', first.error);
  const out = path.join(dir, 'projects', id, 'output'), info = await probe(path.join(out, first.result.video)), seconds = plan({ howto: false, rounds: [{}] }).seconds;
  assert.equal(first.result.seconds, seconds); assert.ok(Math.abs(info.duration - seconds) < .1); assert.equal(info.video.width, 1280); assert.equal(+info.video.nb_frames, Math.round(seconds * FPS)); assert.ok(info.audio); assert.equal(first.cached, 0); assert.equal(first.total, 3);
  assert.equal((await fs.readFile(path.join(out, first.result.thumbnail))).readUInt16BE(0), 0xffd8);
  assert.equal((await call('POST', `/api/projects/${id}/render`, { height: 720, scene: 'x' })).status, 404);
  const p = (await call('GET', `/api/projects/${id}`)).body; p.rounds[0].wall = 'orange'; await call('PUT', `/api/projects/${id}`, p);
  const again = await finish((await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job); assert.equal(again.state, 'done', again.error); assert.equal(again.cached, 2);
  const thumb = (await call('POST', `/api/projects/${id}/thumbnail`)).body; assert.match(thumb.name, /^thumbnail-\d{14}\.jpg$/); assert.equal((await call('GET', `/api/projects/${id}/outputs`)).body.length, 5);
  p.rev++; p.rounds = []; await call('PUT', `/api/projects/${id}`, p); const none = await call('POST', `/api/projects/${id}/render`, { height: 720 }); assert.equal(none.status, 400); assert.match(none.body.error, /Chưa có bức tường/);
});
