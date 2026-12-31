import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { defaultProject, normalizeProject, questionsFromCsv, validateProject, matchImageName } from '../shared/model.js';
import { avoidCsv, avoidHeader } from '../shared/templates/avoid.js';
import { makePrompt } from '../shared/templates/registry.js';
import { buildScene, sceneInput } from '../shared/scenes.js';

test('avoid: CSV, prompt, image mapping and validation',()=>{
  const p=defaultProject('Thử thách','avoid');
  const parsed=questionsFromCsv(avoidCsv,'avoid');
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.questions[0].avoid,'Pizza');
  assert.ok(makePrompt('avoid','Đồ ăn',4,'Tiếng Việt','Trẻ em').endsWith(avoidHeader));
  assert.equal(questionsFromCsv('cau_hoi;dap_an\nChọn số nào?;','avoid').errors.length,1);
  assert.equal(matchImageName('1.jpg','avoid').slot,'answerImage');
  assert.equal(matchImageName('1.jpg','classic').slot,'image');
  p.questions=parsed.questions;
  assert.deepEqual(normalizeProject(p).questions,p.questions);
  assert.ok(!validateProject(p).some(e=>e.level==='error'));
  p.questions[0].avoid=' ';
  assert.ok(validateProject(p).some(e=>e.level==='error'));
});

test('avoid: no early reveal, with or without a picture',()=>{
  const p=defaultProject('Thử thách','avoid'), q=p.questions[1];
  const ctx=createCanvas(1920,1080).getContext('2d'), words=[];
  let pictures=0;
  ctx.fillText=s=>words.push(s);
  ctx.drawImage=()=>pictures++;
  for(const withImage of [false,true]){
    q.answerImage=withImage?{file:'img-123456789abc.png',cutout:false}:null;
    const images=withImage?{answer:createCanvas(100,100)}:{};
    const scene=buildScene(sceneInput(p,q.id),{ask:2,answer:3},{inSec:.5,outSec:.5});
    const {start,reveal}=scene.marks;
    assert.equal(reveal-start,p.timing.think);
    assert.ok(scene.cues.find(c=>c.src==='tts:answer').at>=reveal);
    words.length=0;
    scene.draw(ctx,reveal-.01,images);
    assert.ok(words.includes('?')&&!words.includes(q.avoid));
    assert.equal(pictures,0);
    words.length=0;
    scene.draw(ctx,reveal,images);
    assert.ok(words.includes(q.avoid)&&!words.includes('?'));
    assert.equal(pictures,Number(withImage));
  }
});
