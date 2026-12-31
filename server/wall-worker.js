// Child process for wall videos: draws the frames of one part into a silent MP4, or computes the music.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { createEngine, H, W } from '../shared/wall/engine.js';
import { FPS, plan } from '../shared/wall/model.js';
import { soundtrack } from '../shared/wall/sound.js';

GlobalFonts.registerFromPath(fileURLToPath(new URL('../assets/fonts/BeVietnamPro-Black.ttf', import.meta.url)), 'BV');
const engines = new Map(); // one per size; they keep the walls they have built

async function part({ show, from, to, height, encoder, out }) {
  const w = Math.round(height * W / H), h = height, p = plan(show);
  if (!engines.has(h)) engines.set(h, { engine: createEngine(createCanvas, h / H), x: createCanvas(w, h).getContext('2d') });
  const { engine, x } = engines.get(h);
  const ff = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', FPS, '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', ...encoder, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', 30000, '-f', 'mp4', out + '.mp4.tmp'].map(String), { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => { err = (err + d).slice(-2000); }); ff.stdin.on('error', () => {});
  const closed = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', res); });
  for (let f = from; f < to && ff.exitCode === null; f++) {
    engine.frame(x, f, show, p);
    if (!ff.stdin.write(Buffer.from(x.getImageData(0, 0, w, h).data.buffer))) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed]);
    if ((f - from) % 15 === 14) process.send({ frame: f - from + 1 });
  }
  ff.stdin.end();
  if (await closed) throw new Error('ffmpeg: ' + err.trim().split('\n').slice(-2).join(' '));
  await fs.rename(out + '.mp4.tmp', out + '.mp4');
}

/** 32-bit float WAV, so nothing is clipped before the loudness is set. */
async function sound({ show, out }) {
  const { rate, mix } = soundtrack(plan(show), show.look), n = mix[0].length, b = Buffer.alloc(44 + n * 8);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40);
  const f = new Float32Array(b.buffer, b.byteOffset + 44, n * 2); for (let i = 0; i < n; i++) { f[2 * i] = mix[0][i]; f[2 * i + 1] = mix[1][i]; }
  await fs.writeFile(out, b);
}

process.on('disconnect', () => process.exit(1)); // the server went away
process.on('message', m => (m.part ? part(m.part) : sound(m.sound)).then(() => process.send({ ok: true }), e => process.send({ error: e.message })));
