import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { defaultProject, newQuestion, sceneList } from '../shared/model.js';
import { buildScene, drawThumb, FPS, sceneInput, scoreBands, thumbInput, W, H } from '../shared/scenes.js';

GlobalFonts.registerFromPath(new URL('../assets/fonts/BeVietnamPro-Black.ttf', import.meta.url).pathname, 'BV');
const tr = { inSec: .9, outSec: .9 };

test('timer, reveal and answer follow the measured voice', () => {
  const p = defaultProject(), i = sceneInput(p, p.questions[0].id), s = buildScene(i, { ask: 3, options: 2, answer: 1 }, tr), at = n => s.cues.find(c => c.src === n).at;
  assert.equal(i.say.options, 'Huế, Hà Nội, hay Đà Nẵng?'); assert.equal(i.say.answer, 'Hà Nội.');
  assert.ok(Math.abs(s.marks.reveal - (at('tts:options') + 10)) < 1e-9); assert.equal(at('sfx:ding'), s.marks.reveal); assert.ok(at('tts:answer') > s.marks.reveal);
  assert.equal(s.cues.filter(c => c.src === 'sfx:tick').length, 10); assert.ok(Number.isInteger(+(s.end * FPS).toFixed(6)));
});

test('long options never talk over the answer', () => {
  const p = defaultProject(); p.timing.think = 3; const s = buildScene(sceneInput(p, p.questions[0].id), { ask: 2, options: 7, answer: 1 }, tr), o = s.cues.find(c => c.src === 'tts:options').at;
  assert.ok(s.marks.reveal >= o + 8 - 1e-9);
});

test('the first scene has no lead-in transition, the last none out', () => {
  const p = defaultProject(), l = sceneList(p), all = l.map(s => buildScene(sceneInput(p, s.id), {}, tr));
  assert.deepEqual(all.map(s => s.cues.some(c => c.src === 'sfx:whoosh')), [true, true, true, true, true, true, false]); assert.equal(all.at(-1).end, 12);
  p.voice.lang = 'en-US'; assert.match(sceneInput(p, p.questions[0].id).say.options, /, or /);
  assert.equal(sceneInput(p, 'intro').pills[2], '4 CÂU HỎI'); assert.equal(sceneInput(p, 'nope'), null);
});

test('score bands cover every score once', () => {
  for (const n of [1, 2, 3, 4, 5, 10, 37, 100]) { const r = scoreBands(n).flatMap(b => { const [a, z = a] = b.label.split(' – ').map(Number); return Array.from({ length: z - a + 1 }, (_, i) => a + i); }); assert.deepEqual(r, Array.from({ length: n + 1 }, (_, i) => i), `n=${n}`); }
  assert.deepEqual(scoreBands(100).map(b => b.label), ['0 – 39', '40 – 79', '80 – 100']);
});

test('text stays inside the frame for short, long and unusual questions', () => {
  const p = defaultProject(), long = 'Trong tiểu thuyết nổi tiếng của nhà văn Victor Hugo xuất bản năm 1831, nhân vật thằng gù kéo chuông nhà thờ Đức Bà Paris tên là gì vậy các bạn?';
  p.questions = [['Ai?', ['A', 'B']], [long, ['Antoine de Saint-Exupéry và những người bạn thân thiết', 'Hai', 'Ba', 'Bốn']], ['Từnàyrấtdàivàkhôngcódấucáchnàocảđểxuốngdòngđâunhé'.repeat(2), ['1', '2', '3']]].map(([text, options]) => newQuestion({ text, options }));
  const c = createCanvas(W + 400, H + 400), x = c.getContext('2d');
  for (const s of sceneList(p)) { const scene = buildScene(sceneInput(p, s.id), {}, tr); for (const t of [0, .5, scene.marks.poster, scene.marks.reveal + 1 || 3, scene.end]) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W + 400, H + 400); x.translate(200, 200); x.save(); scene.draw(x, t, {}); x.restore();
    if (t !== scene.marks.poster) continue; // settled frame: nothing may touch the outer margin
    const edge = (X, Y, w, h) => x.getImageData(X, Y, w, h).data.some((v, i) => i % 4 === 3 && v > 40);
    assert.ok(!edge(0, 0, W + 400, 198) && !edge(0, 200 + H + 2, W + 400, 198) && !edge(0, 0, 198, H + 400) && !edge(202 + W, 0, 198, H + 400), `${s.label} overflows at ${t}`);
  } }
  for (const template of [0, 1, 2]) { p.thumb.template = template; p.thumb.question = 1; drawThumb(x, thumbInput(p), {}); }
});
