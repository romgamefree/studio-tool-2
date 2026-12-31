import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProject, normalizeProject, questionsFromCsv, validateProject } from '../shared/model.js';
import { guessCsv, guessHeader } from '../shared/templates/guess.js';
import { makePrompt } from '../shared/templates/registry.js';
import { buildScene, sceneInput } from '../shared/scenes.js';

test('image quiz: import, validate, preserve optional narration and hide answer until reveal',()=>{
  const p=defaultProject('Trái cây','guess');
  const parsed=questionsFromCsv(guessCsv,'guess');
  assert.deepEqual(parsed.errors,[]);
  assert.deepEqual(parsed.questions.map(q=>q.level),[1,2,3,4]);
  assert.ok(makePrompt('guess','Quả',4,'Tiếng Việt','Trẻ em').endsWith(guessHeader));
  assert.equal(questionsFromCsv('dap_an;do_kho\nTáo;5','guess').errors.length,1);
  p.questions=parsed.questions.slice(0,1);
  assert.ok(validateProject(p).some(e=>e.level==='error'));
  const q=p.questions[0];
  q.image={file:'img-123456789abc.png',cutout:true};
  q.ask='Đây là quả gì?';
  p.guess.title='Đoán tên trái cây';
  const saved=normalizeProject(p);
  assert.deepEqual(saved,p);
  assert.ok(!validateProject(saved).some(e=>e.level==='error'));
  const input=sceneInput(saved,q.id);
  assert.equal(input.say.answer,q.say);
  const scene=buildScene(input,{ask:2,answer:6},{inSec:1,outSec:1});
  const cue=scene.cues.find(c=>c.src==='tts:answer');
  assert.ok(cue.at>scene.marks.reveal && scene.end>cue.at+6);
  assert.ok(scene.marks.reveal>=2+p.timing.think);
});

test('mixed picture counts, legacy files, validation and missing positions',async()=>{
  const {matchImageName}=await import('../shared/model.js');
  const {questions,errors}=questionsFromCsv(guessCsv,'guess');
  assert.deepEqual(errors,[]);
  assert.deepEqual(questions.map(q=>q.count),[1,2,3,4]);
  assert.deepEqual(matchImageName('02-3.png','guess'),{index:1,slot:'image3',count:3});
  assert.equal(matchImageName('2-3.png'),null);
  assert.equal(matchImageName('2-5.png','guess'),null);
  assert.equal(matchImageName('2.jpg','guess').slot,'image');
  assert.equal(matchImageName('2-dap-an.jpg','guess').slot,'answerImage');
  assert.equal(questionsFromCsv('dap_an;hinh_1;hinh_3\nCá ngựa;Cá;Ngựa','guess').errors.length,1);
  const old=normalizeProject({template:'guess',questions:[{text:'Hổ'}]});
  assert.equal(old.questions[0].count,1);
  const p=defaultProject('Ghép hình','guess');
  p.questions=[questions[2]];
  const q=p.questions[0];
  q.image=q.image3={file:'img-123456789abc.png',cutout:false};
  assert.match(validateProject(p).find(e=>e.level==='error').message,/số 2/);
  q.image2=q.image;
  assert.deepEqual(normalizeProject(p),p);
  assert.equal(validateProject(p).filter(e=>e.level==='error').length,0);
});

test('picture clues, stable hints, letter flips and optional replacement',async()=>{
  const {letterPlan}=await import('../shared/templates/guess.js');
  const {createCanvas}=await import('@napi-rs/canvas');
  const p=defaultProject('Ghép hình','guess');
  p.questions=questionsFromCsv(guessCsv,'guess').questions;
  const q=p.questions[3];
  p.guess.tiles='auto'; // existing projects with legacy tiles
  p.guess.hint='random';
  const input=sceneInput(p,q.id);
  const plan=letterPlan(input);
  assert.deepEqual(plan,letterPlan(JSON.parse(JSON.stringify(input))));
  assert.notEqual(plan.letters[plan.hint],' ');
  assert.equal(letterPlan({...input,spaces:false}).letters.join(''),'ĐẦUVOIĐUÔICHUỘT');
  const scene=buildScene(input,{}, {inSec:1,outSec:1});
  assert.ok(scene.marks.start>=1.12 && scene.marks.complete<scene.end);
  const x=createCanvas(1920,1080).getContext('2d'), drawn=[], words=[];
  const images=Object.fromEntries(['image','image2','image3','image4','answer'].map(key=>[key,{width:500,height:400,key}]));
  x.drawImage=im=>drawn.push(im.key);
  x.fillText=s=>words.push(s);
  scene.draw(x,scene.marks.poster,images);
  assert.deepEqual(drawn,['image','image2','image3','image4']);
  assert.ok(!words.includes(q.text));
  drawn.length=0;
  scene.draw(x,scene.marks.complete,images);
  assert.deepEqual(drawn,['answer']);
  assert.ok(!words.includes(q.text));
  const plain=buildScene({...input,tiles:'off'}, {}, {inSec:1,outSec:1});
  plain.draw(x,plain.marks.complete,images);
  assert.ok(words.includes(q.text));
});

test('word template: per-question hints, spaces, accents and prompt rules',async()=>{
  const {letterPlan,wordCsv,wordHeader}=await import('../shared/templates/guess.js');
  const {matchImageName}=await import('../shared/model.js');
  const p=defaultProject('Ô chữ','word');
  const result=questionsFromCsv(wordCsv,'word');
  assert.deepEqual(result.errors,[]);
  p.questions=result.questions;
  assert.deepEqual(p.questions.map(q=>q.positions.length),[3,2,1,0]);
  assert.deepEqual(normalizeProject(p),p);
  assert.equal(defaultProject('Ảnh','guess').guess.tiles,'off');
  assert.equal(matchImageName('4-2.jpg','word').slot,'image2');
  assert.ok(makePrompt('word','Cá',4,'Tiếng Việt','Trẻ em',2,'0').endsWith(wordHeader));
  assert.match(makePrompt('word','Cá',4,'Tiếng Việt','Trẻ em',2,'0'),/luôn ghi 0/);
  for(const value of ['1 1','3','1 2','-1']){
    assert.equal(questionsFromCsv('dap_an;vi_tri_goi_y\nCá;'+value,'word').errors.length,1);
  }
  for(const spaces of [true,false]){
    p.guess.spaces=spaces;
    const input=sceneInput(p,p.questions[1].id);
    const plan=letterPlan(input);
    assert.deepEqual(plan.given.map(i=>plan.letters[i]),['C','N']);
    const {createCanvas}=await import('@napi-rs/canvas');
    const ctx=createCanvas(1920,1080).getContext('2d'), words=[];
    ctx.fillText=s=>words.push(s);
    const scene=buildScene(input,{}, {inSec:1,outSec:1});
    scene.draw(ctx,scene.marks.poster);
    assert.ok(words.includes('C') && words.includes('N') && !words.includes('Ự'));
    scene.draw(ctx,scene.marks.complete);
    assert.ok(words.includes('Ự'));
    assert.ok(!words.includes(input.answer));
  }
  assert.deepEqual(letterPlan(sceneInput(p,p.questions[3].id)).given,[]);
});

test('picture and word rounds drop legacy plus signs and pack square clues closely',async()=>{
  const {createCanvas}=await import('@napi-rs/canvas');
  for(const type of ['guess','word']){
    const p=defaultProject('Hai hình',type);
    assert.equal(p.guess.separator,'');
    p.guess.separator='+';
    assert.equal(normalizeProject(p).guess.separator,'');
    const q=p.questions[0];
    q.count=2;
    const scene=buildScene(sceneInput(p,q.id),{},{inSec:1,outSec:1});
    const ctx=createCanvas(1920,1080).getContext('2d'), centers=[];
    ctx.fillText=s=>assert.notEqual(s,'+');
    ctx.drawImage=()=>centers.push(ctx.getTransform().e);
    const image={width:500,height:500};
    scene.draw(ctx,scene.marks.poster,{image,image2:image});
    assert.equal(centers[1]-centers[0],(type==='word'?408:535)+48);
  }
});

test('emoji clues preserve multi-codepoint icons, reject text and support uploaded overrides',async()=>{
  const {emojiRef,emojiCsv}=await import('../shared/templates/guess.js');
  for(const glyph of ['❤️','🇻🇳','👩‍💻']) assert.ok(emojiRef(glyph),glyph);
  assert.equal(emojiRef('🐟🐴'),null);
  assert.ok(questionsFromCsv(emojiCsv.replace('🐟','fish'),'emoji').errors.length);
  const p=normalizeProject(defaultProject('Demo','emoji'));
  const q=p.questions[1];
  assert.equal(sceneInput(p,q.id).images.image.file,'1f41f.svg');
  q.image={file:'img-123456789012.png',cutout:true};
  assert.deepEqual(sceneInput(p,q.id).images.image,q.image);
  assert.equal(sceneInput(p,q.id).images.image2.file,'1f434.svg');
});
