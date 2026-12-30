// ffmpeg helpers, voice clean-up, and preparation of uploaded backgrounds and transitions.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { FPS, W, H } from '../shared/scenes.js';

export const RATE = 48000;

export function run(bin, args, { signal, input, onStdout } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args.map(String), { signal, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    const chunks = []; let err = '';
    p.stdout.on('data', onStdout ?? (d => chunks.push(d)));
    p.stderr.on('data', d => { err = (err + d).slice(-4000); });
    p.on('error', e => reject(e.code === 'ENOENT' ? new Error(`Không tìm thấy chương trình "${bin}". Hãy cài đặt rồi thử lại.`) : e));
    p.on('close', code => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`${bin} lỗi: ${err.trim().split('\n').slice(-3).join(' ') || 'mã ' + code}`))));
    if (input !== undefined) { p.stdin.on('error', () => {}); p.stdin.end(input); }
  });
}
export const ffmpeg = (args, opts) => run('ffmpeg', ['-hide_banner', '-v', 'error', '-nostdin', '-y', ...args], opts);

export async function probe(file) {
  const j = JSON.parse(await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,nb_frames,color_space', '-of', 'json', file]));
  const v = j.streams?.find(s => s.codec_type === 'video');
  return { duration: +j.format?.duration || 0, video: v ?? null, audio: !!j.streams?.some(s => s.codec_type === 'audio'), still: !!v && ['png', 'mjpeg', 'webp'].includes(v.codec_name) && !(+j.format?.duration > 0.5) };
}

let encoder;
/** Apple's hardware encoder when present, otherwise x264. */
export function videoEncoder() {
  encoder ??= ffmpeg(['-f', 'lavfi', '-i', 'color=c=blue:s=320x180:r=30:d=0.2', '-c:v', 'h264_videotoolbox', '-q:v', 65, '-f', 'null', '-'])
    .then(() => ['-c:v', 'h264_videotoolbox', '-q:v', '65'], () => ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18']);
  return encoder;
}

// ---------- audio ----------
const toInt16 = b => new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)));

export async function readWav(file) {
  const b = await fs.readFile(file);
  for (let i = 12; i + 8 <= b.length;) { const n = b.readUInt32LE(i + 4); if (b.toString('latin1', i, i + 4) === 'data') return toInt16(b.subarray(i + 8, Math.min(b.length, i + 8 + n))); i += 8 + n + (n & 1); }
  throw new Error('File WAV không hợp lệ: ' + path.basename(file));
}

export function wavBuffer(pcm) {
  const h = Buffer.alloc(44), n = pcm.length * 2;
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, Buffer.from(pcm.buffer, pcm.byteOffset, n)]);
}

export const decodeAudio = async (file, speed = 1) => toInt16(await ffmpeg(['-i', file, ...(speed === 1 ? [] : ['-af', `atempo=${speed}`]), '-ac', 1, '-ar', RATE, '-f', 's16le', '-']));

/** Trims silence around speech and brings every voice to the same loudness. */
export function cleanSpeech(pcm) {
  const win = RATE / 100, levels = [];
  for (let i = 0; i < pcm.length; i += win) { let e = 0; const n = Math.min(win, pcm.length - i); for (let j = 0; j < n; j++) e += pcm[i + j] ** 2; levels.push(Math.sqrt(e / n) / 32768); }
  const loud = l => l > .006, first = levels.findIndex(loud); let last = levels.findLastIndex(loud);
  if (first < 0) return new Int16Array(0);
  // About 1 in 50 Modal readings starts on one more word and is cut off: a blip at the very end, after 0.1 s of silence or more.
  if (last > levels.length - 3) { let blip = last; while (blip && loud(levels[blip - 1])) blip--; const word = levels.slice(0, blip).findLastIndex(loud); if (word >= 0 && blip - word > 10 && last - blip < 10) last = word; }
  const cut = pcm.slice(Math.max(0, first - 3) * win, Math.min(levels.length, last + 9) * win), active = levels.filter(l => l > .02);
  let peak = 1; for (const v of cut) peak = Math.max(peak, Math.abs(v));
  const rms = active.length ? Math.sqrt(active.reduce((a, l) => a + l * l, 0) / active.length) : 0, gain = Math.min(rms ? .13 / rms : 1, .89 * 32768 / peak);
  return cut.map(v => Math.round(v * gain));
}

/** Mixes clips at exact sample positions into 16-bit mono. */
export function mix(clips, samples) {
  const f = new Float32Array(samples);
  for (const { pcm, at } of clips) { const o = Math.round(at * RATE); for (let i = Math.max(0, -o); i < pcm.length && o + i < samples; i++) f[o + i] += pcm[i] / 32768; }
  const o = new Int16Array(samples);
  for (let i = 0; i < samples; i++) { const a = Math.abs(f[i]), v = a > .8 ? Math.sign(f[i]) * (.8 + .18 * Math.tanh((a - .8) / .18)) : f[i]; o[i] = Math.round(v * 32767); }
  return Buffer.from(o.buffer);
}

// ---------- uploaded backgrounds and transitions ----------
const TW = 96, TH = 54, SIZE = TW * TH * 3;
/** Bump when the prepared files change so that cached defaults are rebuilt. */
export const PREP_VERSION = 3;
const TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
/** Colour matrix of a file; untagged ones follow the usual convention: HD is BT.709, SD and pictures BT.601. */
const matrixOf = info => ({ bt709: 'bt709', smpte170m: 'bt601', bt470bg: 'bt601', bt2020nc: 'bt2020' })[info.video.color_space] ?? (info.still || info.video.height < 720 ? 'bt601' : 'bt709');
const fitFrame = m => `scale=w=${W}:h=${H}:force_original_aspect_ratio=increase:in_color_matrix=${m}:out_color_matrix=bt709:out_range=tv,crop=${W}:${H},setsar=1`;
const tinyFrames = (file, seconds, m) => ffmpeg(['-t', seconds, '-i', file, '-an', '-vf', `fps=${FPS},scale=${TW}:${TH}:in_color_matrix=${m}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);

/** Writes bg.mp4 (1080p, seamless loop) and still.jpg into `dir`. */
export async function prepareBackground(src, dir) {
  const info = await probe(src);
  if (!info.video) throw new Error('File nền không có hình.');
  const enc = [...await videoEncoder(), ...TAGS], out = path.join(dir, 'bg.mp4'), warnings = [], MAX = 60, matrix = matrixOf(info), COVER = fitFrame(matrix);
  if (info.still) await ffmpeg(['-loop', 1, '-t', 2, '-i', src, '-vf', `fps=${FPS},${COVER}`, ...enc, '-pix_fmt', 'yuv420p', out]);
  else {
    const raw = await tinyFrames(src, MAX, matrix), n = Math.floor(raw.length / SIZE), dur = n / FPS;
    if (n < 2) throw new Error('Không đọc được video nền.');
    const diff = (a, b) => { let d = 0; for (let i = 0; i < SIZE; i++) d += Math.abs(raw[a * SIZE + i] - raw[b * SIZE + i]); return d / SIZE; };
    let step = 0; const probes = Math.min(20, n - 1); for (let i = 0; i < probes; i++) step += diff(i, i + 1) / probes;
    const loops = diff(n - 1, 0) <= Math.max(3, step * 3);
    if (loops || dur < 3) {
      await ffmpeg(['-t', MAX, '-i', src, '-an', '-vf', `fps=${FPS},${COVER}`, ...enc, '-pix_fmt', 'yuv420p', out]);
      if (!loops) warnings.push('Video nền ngắn và không lặp khớp, có thể thấy giật mỗi lần lặp.');
    } else { // dissolve the ending into the opening second so the loop has no visible seam
      await ffmpeg(['-t', MAX, '-i', src, '-an', '-filter_complex', `[0:v]fps=${FPS},${COVER},format=yuv420p,split[a][b];[a]trim=start=1,setpts=PTS-STARTPTS[m];[b]trim=end=1,setpts=PTS-STARTPTS[h];[m][h]xfade=duration=1:offset=${(dur - 2).toFixed(4)}[v]`, '-map', '[v]', ...enc, '-pix_fmt', 'yuv420p', out]);
      warnings.push('Video gốc không lặp khớp nên đã được hòa mờ ở chỗ nối.');
    }
  }
  await ffmpeg(['-i', out, '-frames:v', 1, '-vf', 'scale=in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc', '-q:v', 2, path.join(dir, 'still.jpg')]);
  return finish(dir, { warnings });
}

const isKey = { green: (r, g, b) => g > 80 && g > r * 1.25 && g > b * 1.25, blue: (r, g, b) => b > 80 && b > r * 1.25 && b > g * 1.25 };

/** Keys a green/blue-screen clip and splits it where the screen is fully covered: in.mov and out.mov. */
export async function prepareTransition(src, dir) {
  const matrix = matrixOf(await probe(src)), raw = await tinyFrames(src, 30, matrix), n = Math.floor(raw.length / SIZE);
  if (n < 4) throw new Error('Video chuyển cảnh quá ngắn hoặc không đọc được.');
  let best = { share: 0 };
  for (const [name, test] of Object.entries(isKey)) for (let f = 0; f < n; f += Math.max(1, Math.floor(n / 60))) {
    let c = 0, r = 0, g = 0, b = 0;
    for (let i = f * SIZE; i < (f + 1) * SIZE; i += 3) if (test(raw[i], raw[i + 1], raw[i + 2])) { c++; r += raw[i]; g += raw[i + 1]; b += raw[i + 2]; }
    if (c / (SIZE / 3) > best.share + .01) best = { share: c / (SIZE / 3), name, rgb: [r, g, b].map(v => Math.round(v / c)) };
  }
  if (best.share < .5) throw new Error('Không thấy phông xanh trong video chuyển cảnh. Hãy dùng video có nền xanh lá hoặc xanh dương.');
  const test = isKey[best.name], cover = [];
  for (let f = 0; f < n; f++) { let c = 0; for (let i = f * SIZE; i < (f + 1) * SIZE; i += 3) if (!test(raw[i], raw[i + 1], raw[i + 2])) c++; cover.push(c / (SIZE / 3)); }
  const max = Math.max(...cover);
  if (max < .5) throw new Error('Hiệu ứng không che được màn hình nên không dùng để chuyển cảnh được.');
  const a = cover.findIndex(c => c >= max - .002); let e = a; while (cover[e + 1] >= max - .002) e++; // first full run: packs with several effects still work
  const cut = Math.floor((a + e) / 2); let s = a, z = e;
  while (s > 0 && cover[s - 1] > .002) s--; while (z < n - 1 && cover[z + 1] > .002) z++;
  const fills = cover[s] < .5, clears = cover[z] < .5; // some clips only fill the screen or only clear it; that half then plays backwards for the other
  if (!fills && !clears) throw new Error('Hiệu ứng che màn hình suốt video nên không dùng để chuyển cảnh được.');
  const first = [s, Math.min(a + 2, cut)], second = [Math.max(e - 2, cut), z], parts = [fills ? first : second, clears ? second : first];
  const speed = Math.max(1, parts.reduce((t, [from, to]) => t + to - from + 1, 0) / FPS / 2.4);
  const [R, G, B] = best.rgb, luma = .2126 * R + .7152 * G + .0722 * B; // the key is handed over as BT.709 YUV, the space the frames are in
  const key = '0x' + [16 + luma * 219 / 255, 128 + (B - luma) / 1.8556 * 224 / 255, 128 + (R - luma) / 1.5748 * 224 / 255].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const half = async ([from, to], name, backwards) => {
    const file = path.join(dir, name);
    await ffmpeg(['-i', src, '-an', '-vf', `fps=${FPS},trim=start_frame=${from}:end_frame=${to + 1},setpts=(PTS-STARTPTS)/${speed.toFixed(4)},fps=${FPS},${fitFrame(matrix)}${backwards ? ',reverse' : ''},chromakey=${key}:0.16:0.06:1,despill=type=${best.name},split[c][m];[m]alphaextract,erosion,erosion,fillborders=4:4:4:4:smear[e];[c][e]alphamerge`, '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', ...TAGS, file]);
    return +(await probe(file)).video.nb_frames / FPS;
  };
  const [inSec, outSec] = await Promise.all([half(parts[0], 'in.mov', !fills), half(parts[1], 'out.mov', !clears)]);
  const warnings = [];
  if (!fills || !clears) warnings.push('Hiệu ứng chỉ có một nửa nên nửa còn lại được phát ngược.');
  if (max < .985) warnings.push(`Hiệu ứng chỉ che ${Math.round(max * 100)}% màn hình, có thể thấy câu hỏi nhảy khi chuyển cảnh.`);
  if (speed > 1) warnings.push(`Hiệu ứng dài nên đã được tăng tốc ${speed.toFixed(1)} lần.`);
  return finish(dir, { inSec, outSec, warnings });
}

async function finish(dir, data) { const info = { ...data, v: PREP_VERSION }; await fs.writeFile(path.join(dir, 'info.json'), JSON.stringify(info)); return info; }
