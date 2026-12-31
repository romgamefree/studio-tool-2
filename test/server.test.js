// End to end: a real server and real rendering at 720p, with a stand-in for the voices.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { ffmpeg, probe, RATE } from '../server/media.js';
import { sceneList } from '../shared/model.js';
import { buildScene, sceneInput } from '../shared/scenes.js';
import { startServer, V } from './stand-ins.js';

const PORT = 5391; let app, dir, call, id;
before(async () => { app = await startServer(PORT); ({ dir, call } = app); });
after(() => app?.stop());
const finish = async job => { for (;;) { const j = (await call('GET', `/api/jobs/${job}`)).body; if (j.state !== 'running') return j; await new Promise(r => setTimeout(r, 60)); } };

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
  const p = (await call('GET', `/api/projects/${id}`)).body, start = async o => (await call('POST', `/api/projects/${id}/render`, o)).body.job, job = await start({ height: 720 });
  assert.equal((await call('POST', `/api/projects/${id}/render`, { height: 720 })).status, 409);
  const j = await finish(job); assert.equal(j.state, 'done', j.error); const file = path.join(dir, 'projects', id, 'output', j.result.video), info = await probe(file);
  assert.deepEqual([info.video.width, info.video.height, info.audio], [1280, 720, true]);

  // rebuild the timeline from the known voice length and compare it with the file
  const tr = (await call('GET', '/api/meta')).body.transition, spoken = (await call('POST', '/api/tts', { voice: p.voice, lines: { a: 'Hà Nội.' } })).body.lines.a.duration; assert.ok(spoken > .8 && spoken < .95, `trimmed to ${spoken}`);
  let t = 0; const scenes = sceneList(p).map(s => { const b = buildScene(sceneInput(p, s.id), { a: spoken, b: spoken, ask: spoken, options: spoken, answer: spoken }, tr), r = { ...b, start: t }; t += b.end; return r; });
  assert.equal(+info.video.nb_frames, Math.round(t * 30)); assert.ok(Math.abs(info.duration - t) < .05, `${info.duration} vs ${t}`);

  const pcm = new Int16Array((await ffmpeg(['-i', file, '-ac', 1, '-ar', RATE, '-f', 's16le', '-'])).buffer.slice(0)), level = (a, b) => { let e = 0; const i0 = Math.round(a * RATE), i1 = Math.round(b * RATE); for (let i = i0; i < i1; i++) e += pcm[i] ** 2; return Math.sqrt(e / (i1 - i0)) / 32768; };
  const px = await ffmpeg(['-i', file, '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), at = (f, X, Y) => [...px.subarray((f * 14400 + Y * 160 + X) * 3, (f * 14400 + Y * 160 + X) * 3 + 3)];
  const q = scenes[1], ask = q.start + q.cues.find(c => c.src === 'tts:ask').at, heard = level(ask + .2, ask + .6); assert.ok(Math.abs(heard - .13) < .01, `speech is as loud as in the preview: ${heard.toFixed(3)}`);
  for (const s of scenes.filter(s => s.marks.reveal)) { // the ding must start on the frame where the wrong options begin to fade
    const r = s.start + s.marks.reveal; let on = r - .15; while (level(on, on + .005) < .08 && on < r + .2) on += .001; assert.ok(Math.abs(on - r) < .02, `ding ${on.toFixed(3)} reveal ${r.toFixed(3)}`);
    const wrong = [0, 1, 2].find(i => i !== (s === scenes[1] ? p.questions[0] : p.questions[1]).answer), Y = Math.round((300 + wrong * 180 + 70) / 12), white = f => Math.min(...at(f, 148, Y)); const f = Math.round(r * 30); assert.ok(white(f - 2) > 235 && white(f + 8) < 235, `fade at ${f}: ${white(f - 2)} ${white(f + 8)}`);
  }
  const covered = f => { let c = 0; for (let i = 0; i < 14400; i += 7) { const o = (f * 14400 + i) * 3; if (px[o] > 225 && px[o + 1] > 95 && px[o + 1] < 145 && px[o + 2] < 40) c++; } return c / Math.ceil(14400 / 7); };
  for (const s of scenes.slice(1)) for (const d of [-1, 0]) assert.ok(covered(Math.round(s.start * 30) + d) > .98, `join at ${s.start.toFixed(2)} (${d}): ${covered(Math.round(s.start * 30) + d)}`);

  p.questions[1].text = 'Hành tinh nào nóng nhất?'; await call('PUT', `/api/projects/${id}`, p); const again = await finish(await start({ height: 720 })); assert.equal(again.state, 'done', again.error); assert.equal(again.cached, 4); // five scenes, one edited
  const jpg = path.join(dir, 'projects', id, 'output', again.result.thumbnail), thumb = await probe(jpg); assert.deepEqual([thumb.video.width, thumb.video.height], [3840, 2160]); assert.ok((await fs.stat(jpg)).size < 2e6);
  assert.equal((await call('GET', `/api/projects/${id}/outputs`)).body.length, 4);
  const most = Math.max(...(await app.calls()).map(c => c.busy)); assert.ok(most > 1 && most <= 8, `${most} lines at once`);
});

test('a voice failure or a cancel ends the job and frees the queue', async () => {
  const p = (await call('GET', `/api/projects/${id}`)).body; p.questions[0].ask = 'LỖI'; p.rev = (await call('PUT', `/api/projects/${id}`, p)).body.rev;
  const bad = await finish((await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job); assert.equal(bad.state, 'error'); assert.match(bad.error, /bad text/);
  p.questions[0].ask = 'Câu mới'; p.timing.think = 30; p.rev = (await call('PUT', `/api/projects/${id}`, p)).body.rev; const job = (await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job;
  await new Promise(r => setTimeout(r, 700)); await call('POST', `/api/jobs/${job}/cancel`, {}); assert.equal((await finish(job)).state, 'cancelled'); assert.equal((await call('GET', '/api/jobs/active')).body, null);
  p.questions[0].text = ''; await call('PUT', `/api/projects/${id}`, p); assert.equal((await call('POST', `/api/projects/${id}/render`, { height: 720 })).status, 400);
  assert.equal((await call('DELETE', `/api/projects/${id}`)).status, 200); assert.equal((await call('GET', `/api/projects/${id}`)).status, 404); assert.equal((await fs.readdir(path.join(dir, 'trash'))).length, 1);
});

test('Popular Answers: persist eight answers, preview all nine lines and export MP4', async () => {
  const p = (await call('POST','/api/projects',{name:'Bảng điểm',template:'popular'})).body;
  assert.equal(p.template,'popular');
  p.intro.on=p.rank.on=p.outro.on=false;
  p.voice.id=V;
  p.questions.length=1;
  const q=p.questions[0];
  q.options.push('Mít','Lê','Ổi');
  q.scores=[25,20,15,12,10,8,6,4];
  Object.assign(p.timing,{think:3,hold:1.5});
  p.board.gap=.5;
  const url='/api/projects/'+p.id;
  assert.equal((await call('PUT',url,p)).status,200);
  const input=sceneInput((await call('GET',url)).body,q.id);
  const {lines}=(await call('POST','/api/tts',{voice:p.voice,lines:input.say})).body;
  assert.equal(Object.keys(lines).length,9);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const info=await probe(path.join(dir,'projects',p.id,'output',job.result.video));
  assert.ok(info.video.height===720 && info.audio);
});

test('image quiz: default pictures, saved settings and real MP4 export', async ()=>{
  const p=(await call('POST','/api/projects',{name:'Nhìn hình',template:'guess'})).body;
  assert.equal(p.template,'guess');
  assert.ok(p.questions.every(q=>q.image && q.text));
  const [a,b,c,last]=p.questions;
  p.questions=[{...last,count:4,image2:a.image,image3:b.image,image4:c.image,answerImage:b.image}];
  p.intro.on=p.rank.on=p.outro.on=false;
  p.voice.id=V;
  p.timing.think=3;
  p.guess.title='Guess The Flag';
  Object.assign(p.progress,{style:'cells',marker:'image',image:p.questions[0].image,size:70});
  const url='/api/projects/'+p.id;
  assert.equal((await call('PUT',url,p)).status,200);
  const saved=(await call('GET',url)).body;
  assert.equal(saved.guess.title,p.guess.title);
  assert.deepEqual(saved.progress,p.progress);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const info=await probe(path.join(dir,'projects',p.id,'output',job.result.video));
  assert.ok(info.video.height===720 && info.audio);
});

test('avoid: starter illustration, save and real MP4 export',async()=>{
  const p=(await call('POST','/api/projects',{name:'Đừng nói trùng tôi',template:'avoid'})).body;
  assert.equal(p.template,'avoid');
  assert.ok(p.questions[0].answerImage);
  p.voice.id=V;
  p.intro.on=p.rank.on=p.outro.on=false;
  p.questions.length=1;
  p.timing.think=3;
  const url='/api/projects/'+p.id;
  assert.equal((await call('PUT',url,p)).status,200);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const info=await probe(path.join(dir,'projects',p.id,'output',job.result.video));
  assert.ok(info.video.height===720 && info.audio);
});

test('word: persist chosen tiles and export a round',async()=>{
  const p=(await call('POST','/api/projects',{template:'word'})).body;
  assert.deepEqual(p.questions.map(q=>q.positions.length),[3,2,1,0]);
  p.voice.id=V;
  p.intro.on=p.rank.on=p.outro.on=false;
  p.questions.length=1;
  p.questions[0].positions=[2,5];
  p.timing.think=3;
  const url='/api/projects/'+p.id;
  assert.equal((await call('PUT',url,p)).status,200);
  const saved=(await call('GET',url)).body;
  assert.deepEqual(saved.questions[0].positions,[2,5]);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const info=await probe(path.join(dir,'projects',p.id,'output',job.result.video));
  assert.ok(info.video.height===720 && info.audio);
});

test('gallery grid exports a 4K JPEG from question images',async()=>{
  const p=(await call('POST','/api/projects',{template:'guess'})).body;
  p.thumb.template=5;
  p.thumb.slots[1]=p.questions[2].image;
  const url='/api/projects/'+p.id;
  assert.equal((await call('PUT',url,p)).status,200);
  const response=await call('POST',url+'/thumbnail',{});
  assert.equal(response.status,200);
  const jpg=path.join(dir,'projects',p.id,'output',response.body.name);
  const {video}=await probe(jpg);
  assert.deepEqual([video.width,video.height],[3840,2160]);
  assert.ok((await fs.stat(jpg)).size<2e6);
});

test('knowledge segments: upload silent looping clip and render both media types',async()=>{
  const p=(await call('POST','/api/projects',{template:'guess'})).body;
  const url='/api/projects/'+p.id;
  const video=await ffmpeg(['-f','lavfi','-i','color=red:s=320x180:r=30:d=0.7','-c:v','libx264','-movflags','frag_keyframe+empty_moov','-f','mp4','-']);
  const result=await call('POST',url+'/assets?kind=fact&name=test.mp4',video);
  assert.equal(result.status,200,JSON.stringify(result.body));
  const [a,b,c]=p.questions;
  Object.assign(a.fact,{mode:'video',seconds:4,video:result.body,text:'Tokyo từng có tên là Edo.'});
  Object.assign(b.fact,{mode:'slides',seconds:4,read:true,text:'Paris nằm bên sông Seine.',slides:[a.image,b.image,c.image,null,null]});
  p.questions=[a,b]; p.voice.id=V;
  p.intro.on=p.rank.on=p.outro.on=false;
  Object.assign(p.timing,{think:3,hold:1.5});
  assert.equal((await call('PUT',url,p)).status,200);
  const saved=(await call('GET',url)).body;
  assert.deepEqual(saved.questions.map(q=>q.fact),p.questions.map(q=>q.fact));
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const file=path.join(dir,'projects',p.id,'output',job.result.video);
  const [r,g,blue]=await ffmpeg(['-ss',7.8,'-i',file,'-frames:v',1,'-vf','crop=40:40:620:240,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-']);
  assert.ok(r>200 && g<50 && blue<50,'expected looping red video, got '+[r,g,blue]);
});

test('video quiz: upload, loop video clue, then play a separate knowledge clip',async()=>{
  const p=(await call('POST','/api/projects',{template:'video'})).body;
  assert.ok(p.questions.every(q=>q.clip?.file && q.image));
  const url='/api/projects/'+p.id;
  async function upload(kind,color){
    const bytes=await ffmpeg(['-f','lavfi','-i','color='+color+':s=320x180:r=30:d=0.6','-c:v','libx264','-movflags','frag_keyframe+empty_moov','-f','mp4','-']);
    const res=await call('POST',url+'/assets?kind='+kind+'&name=demo.mp4',bytes);
    assert.equal(res.status,200);
    return res.body;
  }
  const q=p.questions[0];
  const {poster,...clip}=await upload('clue','lime');
  q.clip=clip;q.image=poster;
  Object.assign(q.fact,{mode:'video',text:'Màu đỏ.',seconds:4,video:await upload('fact','red')});
  p.questions=[q];p.intro.on=p.rank.on=p.outro.on=false;
  p.voice.id=V;Object.assign(p.timing,{think:3,hold:1.5});
  assert.equal((await call('PUT',url,p)).status,200);
  const saved=(await call('GET',url)).body;
  assert.deepEqual(saved.questions[0].clip,clip);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  const file=path.join(dir,'projects',p.id,'output',job.result.video);
  const rgb=t=>ffmpeg(['-ss',t,'-i',file,'-frames:v',1,'-vf','crop=40:40:620:240,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-']);
  const first=await rgb(2.5),second=await rgb(7.8);
  assert.ok(first[1]>200 && first[0]<50 && second[0]>200 && second[1]<50);
});

test('emoji quiz renders Twemoji clues and thumbnail without uploads',async()=>{
  const p=(await call('POST','/api/projects',{template:'emoji'})).body;
  const url='/api/projects/'+p.id;
  p.questions=[p.questions[1]];
  assert.deepEqual(p.questions[0].keywords.slice(0,2),['🐟','🐴']);
  p.intro.on=p.rank.on=p.outro.on=false;
  p.voice.id=V; Object.assign(p.timing,{think:3,hold:1.5});
  assert.equal((await call('PUT',url,p)).status,200);
  const job=await finish((await call('POST',url+'/render',{height:720})).body.job);
  assert.equal(job.state,'done',job.error);
  assert.ok(job.result.thumbnail);
});
