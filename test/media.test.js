import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { cleanSpeech, ffmpeg, mix, prepareBackground, prepareTransition, probe, RATE, readWav, wavBuffer } from '../server/media.js';

let dir; before(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-test-')); }); after(() => fs.rm(dir, { recursive: true, force: true }));
const lavfi = async (name, src, ...rest) => { const f = path.join(dir, name); await ffmpeg(['-f', 'lavfi', '-i', src, ...rest, '-pix_fmt', 'yuv420p', f]); return f; };
const sub = async n => { const d = path.join(dir, n); await fs.mkdir(d); return d; };
// a bar sweeping over a key-coloured screen: fully covers it in the middle third
const wipe = (key, bar, d) => `color=c=${key}:s=640x360:r=30:d=${d}[a];color=c=${bar}:s=1920x360:r=30:d=${d}[b];[a][b]overlay=x='-1920+t/${d}*2560':y=0`;

test('green and blue screens split where the screen is covered', async () => {
  await Promise.all([['0x00ff00', 'orange', 'g'], ['0x0000ff', 'yellow', 'b']].map(async ([key, bar, n]) => {
    const info = await prepareTransition(await lavfi(n + '.mp4', wipe(key, bar, 1.5)), await sub('tr' + n)); assert.deepEqual(info.warnings, []); assert.ok(info.inSec > .2 && info.inSec < .8 && info.outSec > .2 && info.outSec < .8, JSON.stringify(info));
    const alpha = async (file, sel) => { const b = await ffmpeg(['-i', path.join(dir, 'tr' + n, file), '-vf', `${sel},alphaextract,scale=32:18`, '-frames:v', 1, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']); return b.reduce((a, v) => a + v, 0) / b.length; };
    const holes = async (file, sel) => (await ffmpeg(['-i', path.join(dir, 'tr' + n, file), '-vf', `${sel},alphaextract`, '-frames:v', 1, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])).filter(v => v < 250).length;
    const last = Math.round(info.inSec * 30) - 1; assert.deepEqual([await holes('in.mov', `select=eq(n\\,${last})`), await holes('out.mov', 'select=eq(n\\,0)')], [0, 0], 'not one pixel shows through at the cut'); assert.ok(await alpha('in.mov', `select=eq(n\\,${last})`) > 250, 'covered at the cut'); assert.ok(await alpha('out.mov', 'select=eq(n\\,0)') > 250); assert.ok(await alpha('in.mov', 'select=eq(n\\,0)') < 60, 'mostly clear at the start');
  }));
});

test('a slow transition is sped up; clips without a key colour are refused', async () => {
  const [slow, plain] = await Promise.all([lavfi('slow.mp4', wipe('0x00ff00', 'red', 6)), lavfi('plain.mp4', 'color=c=red:s=320x180:r=30:d=1')]);
  const info = await prepareTransition(slow, await sub('slow')); assert.ok(info.inSec + info.outSec < 2.7); assert.match(info.warnings[0], /tăng tốc/);
  await assert.rejects(prepareTransition(plain, await sub('plain')), /phông xanh/);
});

test('a clip that only fills or only clears the screen is completed by playing it backwards', async () => {
  const cover = async f => { const b = await ffmpeg(['-i', f, '-vf', 'alphaextract,scale=16:9', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']), n = b.length / 144; return Array.from({ length: n }, (_, i) => b.subarray(i * 144, (i + 1) * 144).reduce((a, v) => a + v, 0) / 144 / 255); };
  const half = x => `color=c=0x00ff00:s=640x360:r=30:d=1[a];color=c=orange:s=640x360:r=30:d=1[b];[a][b]overlay=x='${x}':y=0`;
  await Promise.all([['fill', "-640+min(t/0.7\\,1)*640"], ['clear', "max(t-0.3\\,0)/0.7*640"]].map(async ([n, x]) => {
    const info = await prepareTransition(await lavfi(n + '.mp4', half(x)), await sub('half-' + n)), [i, o] = await Promise.all(['in.mov', 'out.mov'].map(f => cover(path.join(dir, 'half-' + n, f)))); assert.match(info.warnings[0], /phát ngược/);
    assert.ok(i[0] < .3 && i.at(-1) > .99 && o[0] > .99 && o.at(-1) < .3, `${n}: in ${i[0].toFixed(2)}..${i.at(-1).toFixed(2)} out ${o[0].toFixed(2)}..${o.at(-1).toFixed(2)}`);
  }));
  await assert.rejects(prepareTransition(await lavfi('burst.mp4', "color=c=orange:s=640x360:r=30:d=1[a];color=c=0x00ff00:s=640x360:r=30:d=0.2[b];[a][b]overlay=enable='between(t,0.4,0.6)'"), await sub('burst')), /che màn hình suốt/);
});

test('backgrounds that do not loop get a dissolved seam; stills work too', async () => {
  const frames = async f => ffmpeg(['-i', f, '-vf', 'scale=48:27', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']), n = 48 * 27, diff = (b, i, j) => { let d = 0; for (let k = 0; k < n; k++) d += Math.abs(b[i * n + k] - b[j * n + k]); return d / n; };
  const [ramp, still] = await Promise.all([lavfi('ramp.mp4', "color=c=black:s=640x360:r=25:d=5,geq=lum='60+30*T':cb=128:cr=128"), lavfi('still.png', 'color=c=teal:s=300x500', '-frames:v', 1)]);
  const [info] = await Promise.all([prepareBackground(ramp, await sub('bg')), prepareBackground(still, await sub('bg2'))]); assert.match(info.warnings[0], /hòa mờ/);
  const b = await frames(path.join(dir, 'bg/bg.mp4')), last = b.length / n - 1; assert.ok(diff(b, last, 0) < 12, `seam ${diff(b, last, 0)}`);
  const v = (await probe(path.join(dir, 'bg2/bg.mp4'))).video; assert.deepEqual([v.width, v.height], [1920, 1080]);
});

test('speech is trimmed and levelled, and clips mix at exact samples', async () => {
  const tone = (sec, a, pad = 0) => Int16Array.from({ length: (sec + 2 * pad) * RATE }, (_, i) => (i < pad * RATE || i >= (pad + sec) * RATE ? 0 : a * 32767 * Math.sin(i / 20)));
  const quiet = cleanSpeech(tone(1, .05, .5)), loud = cleanSpeech(tone(1, .9, .5)), peak = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  for (const c of [quiet, loud]) assert.ok(c.length > RATE && c.length < 1.2 * RATE); assert.ok(Math.abs(peak(quiet) - peak(loud)) < 400); assert.equal(cleanSpeech(new Int16Array(RATE)).length, 0);
  const pieces = (...p) => Int16Array.from(p.flatMap(([sec, a]) => [...tone(sec, a)])), word = [.5, .3], pause = [.2, 0], alone = cleanSpeech(pieces(word, pause)).length;
  assert.equal(cleanSpeech(pieces(word, pause, [.03, .3])).length, alone, 'a cut-off sound at the very end is dropped'); assert.ok(cleanSpeech(pieces(word, pause, [.08, .3], [.1, 0])).length > alone + .2 * RATE, 'a short last word stays');
  const f = path.join(dir, 'a.wav'); await fs.writeFile(f, wavBuffer(quiet)); assert.deepEqual(await readWav(f), quiet);
  const one = Int16Array.of(16384), out = mix([{ pcm: one, at: .5 }, { pcm: Int16Array.of(32767), at: .25 }, { pcm: Int16Array.of(32767), at: .25 }], RATE), pcm = new Int16Array(out.buffer, out.byteOffset, RATE);
  assert.ok(Math.abs(pcm[RATE / 2] - 16384) < 3); assert.ok(pcm[RATE / 4] < 32767 && pcm[RATE / 4] > 30000, 'loud peaks are limited, not clipped');
});

test('the preview recolours backgrounds exactly like the renderer', async () => {
  const { hueMatrix } = await import('../shared/scenes.js'), colours = [[200, 120, 60], [90, 140, 180], [150, 150, 150], [170, 110, 140]], raw = Buffer.concat(colours.map(c => Buffer.concat(Array(64 * 16).fill(Buffer.from(c)))));
  await Promise.all([0, 50, 130, 190, 235, 290].map(async h => {
    const o = await ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '64x64', '-i', '-', '-vf', `scale=out_color_matrix=bt709:out_range=tv,format=yuv444p,hue=h=${h},scale=in_color_matrix=bt709:in_range=tv,format=rgb24`, '-f', 'rawvideo', '-'].filter(a => a !== '-nostdin'), { input: raw });
    colours.forEach((c, i) => { const p = (i * 16 + 8) * 64 * 3 + 96; hueMatrix(h).forEach((row, k) => { const v = Math.max(0, Math.min(255, row.reduce((a, m, j) => a + m * c[j], 0))); assert.ok(Math.abs(v - o[p + k]) <= 4, `hue ${h} colour ${c} channel ${k}: ${v.toFixed(0)} vs ${o[p + k]}`); }); });
  }));
});
