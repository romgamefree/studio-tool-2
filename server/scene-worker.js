// Child process that renders one scene to a silent MP4 plus a PCM track of exactly the same length.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadArtwork } from './artwork.js';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { buildScene, FPS, H, W } from '../shared/scenes.js';
import { mix, RATE, readWav } from './media.js';

const asset = f => fileURLToPath(new URL('../assets/' + f, import.meta.url));

async function render(job) {
  GlobalFonts.registerFromPath(asset('fonts/BeVietnamPro-Black.ttf'), 'BV');
  const scene = buildScene(job.input, job.dur, job.transition), N = Math.round(scene.end * FPS), w = Math.round(job.height * W / H), h = job.height;
  const images = Object.fromEntries(await Promise.all(Object.entries(job.images).map(async ([k, f]) => [k, await loadArtwork(f)])));

  const clips = await Promise.all(scene.cues.map(async c => { const [kind, name] = c.src.split(':'); return { at: c.at, pcm: await readWav(kind === 'sfx' ? asset(`sfx/${name}.wav`) : job.voices[name]) }; }));
  await fs.writeFile(job.out + '.pcm.tmp', mix(clips, N * RATE / FPS));

  const size = `scale=${w}:${h}`, inputs = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', FPS, '-i', '-', '-stream_loop', -1, '-i', job.background + '/bg.mp4'];
  let graph = `[1:v]${size}${scene.hue ? `,hue=h=${scene.hue}` : ''},setsar=1[b];[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva420p[g];`, n = 2;
  let base='b';
  if(job.clueVideo){
    inputs.push('-stream_loop',-1,'-i',job.clueVideo);
    const stop=job.input.images.answer?scene.marks.reveal:scene.marks.fact??scene.end;
    graph += `[${n++}:v]scale=${w*.6}:${h*.6},setsar=1,fps=${FPS},setpts=PTS-STARTPTS[clue];`;
    graph += `[b][clue]overlay=x=${w*.2}:y=${h*210/H}:shortest=1:enable='lt(n,${Math.ceil(stop*FPS)})'[quiz];`;
    base='quiz';
  }
  if(job.factVideo){
    const start=Math.round(scene.marks.fact*FPS);
    inputs.push('-stream_loop',-1,'-i',job.factVideo);
    const clipHeight=Math.round(h*780/1080);
    graph += `[${n++}:v]scale=${w}:${clipHeight},setsar=1,fps=${FPS},setpts=PTS-STARTPTS+${start}/${FPS}/TB[clip];`;
    graph += `[${base}][clip]overlay=shortest=1:enable='gte(n,${start})'[media];`;
  }
  graph += `[${job.factVideo?'media':base}][g]overlay=shortest=1[v0];`;
  if (job.input.first) graph += '[v0]null[v1];';
  else { inputs.push('-i', job.transition.dir + '/out.mov'); graph += `[${n++}:v]${size}[to];[v0][to]overlay=eof_action=pass[v1];`; }
  if (job.input.last) graph += `[v1]fade=t=out:st=${scene.end - .4}:d=0.4[vo]`;
  else { inputs.push('-i', job.transition.dir + '/in.mov'); graph += `[${n++}:v]${size},setpts=PTS+${N - Math.round(job.transition.inSec * FPS)}/${FPS}/TB[ti];[v1][ti]overlay=eof_action=repeat[vo]`; }

  const ff = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[vo]', '-frames:v', N, ...job.encoder, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', 30000, '-f', 'mp4', job.out + '.mp4.tmp'].map(String), { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => { err = (err + d).slice(-2000); }); ff.stdin.on('error', () => {});
  const closed = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', res); });

  const canvas = createCanvas(w, h), x = canvas.getContext('2d'); let sent = 0;
  x.scale(h / H, h / H);
  for (let i = 0; i < N && ff.exitCode === null; i++) {
    x.clearRect(0, 0, W, H); x.save(); scene.draw(x, i / FPS, images); x.restore();
    if (!ff.stdin.write(Buffer.from(x.getImageData(0, 0, w, h).data.buffer))) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed]);
    if (i - sent >= 15) { sent = i; process.send({ frame: i }); }
  }
  ff.stdin.end();
  if (await closed) throw new Error('ffmpeg: ' + err.trim().split('\n').slice(-2).join(' '));
  await fs.rename(job.out + '.pcm.tmp', job.out + '.pcm'); await fs.rename(job.out + '.mp4.tmp', job.out + '.mp4');
}

process.on('disconnect', () => process.exit(1)); // the server went away
process.once('message', job => render(job).then(() => process.send({ done: true }, () => process.exit(0)), e => process.send({ error: e.message }, () => process.exit(1))));
