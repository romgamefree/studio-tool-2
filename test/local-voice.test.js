import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {probe} from '../server/media.js';

// Opt in on a computer with the model already downloaded; never contact cloud TTS.
test('real offline VieNeu: resident model, speech cache, speed, CPU settings and MP4', {skip:process.env.QA_TEST_LOCAL!=='1',timeout:180000}, async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'qa-local-'));
  const env={...process.env,PORT:'5394',QA_DATA_DIR:dir,QA_DISABLE_LOCAL:'0',MODAL_CONFIG_PATH:path.join(dir,'none')};
  const server=spawn(process.execPath,['server/index.js'],{env,stdio:['ignore','pipe','inherit']});
  t.after(async()=>{ server.kill(); await fs.rm(dir,{recursive:true,force:true}); });
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve); server.once('exit',()=>reject(Error('Server stopped')));});
  const call=async (url,method='GET',data)=>{
    const r=await fetch('http://127.0.0.1:5394/api/'+url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const j=await r.json(); assert.ok(r.ok,j.error); return j;
  };
  const meta=await call('meta');
  assert.equal(meta.sources[0].ready,true,meta.sources[0].error);
  assert.equal(meta.voices.filter(v=>v.source==='local').length,25);
  const voice={id:'local:Quỳnh Anh',lang:'vi-VN',rate:1};
  const say=rate=>call('tts','POST',{voice:{...voice,rate},lines:{a:'Chào mừng các bạn đến với thử thách đố vui.'}});
  const first=await say(1), info=await call('sources/local');
  t.diagnostic(JSON.stringify(info));
  assert.ok(info.stats.seconds>0 && info.stats.elapsed>0);
  assert.deepEqual(await say(1),first);
  assert.ok((await say(1.25)).lines.a.duration<first.lines.a.duration);
  assert.deepEqual((await call('sources/local')).stats,info.stats);
  assert.equal((await call('sources/local','PUT',{threads:2})).threads,2);
  const p=await call('projects','POST',{template:'guess'});
  p.voice=voice;
  p.intro.on=p.rank.on=p.outro.on=false;
  p.questions.length=1;
  p.timing.think=3;
  await call('projects/'+p.id,'PUT',p);
  const {job}=await call('projects/'+p.id+'/render','POST',{height:720});
  let result;
  do { await new Promise(resolve=>setTimeout(resolve,200)); result=await call('jobs/'+job); } while(result.state==='running');
  assert.equal(result.state,'done',result.error);
  const file=await probe(path.join(dir,'projects',p.id,'output',result.result.video));
  assert.ok(file.audio && file.video.height===720);
});
