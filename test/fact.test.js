import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {defaultProject,normalizeProject,validateProject,questionsFromCsv} from '../shared/model.js';
import {sceneInput,buildScene} from '../shared/scenes.js';
import {templates,makePrompt} from '../shared/templates/registry.js';

const tr={inSec:.7,outSec:.5};
const image=i=>({file:'img-'+String(i).padStart(12,'0')+'.png',cutout:false});
for(const type of Object.keys(templates)){
  test('knowledge segment: '+type+' prompt, timeline and opt-out',()=>{
    const settings={count:1,hints:'auto',amount:type==='popular'?5:2,facts:true};
    const lines=makePrompt(type,'Test',1,'Tiếng Việt','Mọi người',settings.amount,settings.hints,true).split('\n');
    const parsed=questionsFromCsv(lines.at(-1)+'\n'+lines.at(-4),type,settings);
    assert.deepEqual(parsed.errors,[]);
    const q=parsed.questions[0],p=defaultProject('Demo',type);
    p.questions=[q];
    assert.equal(q.fact.mode,'slides');
    assert.ok(q.fact.text);
    assert.ok(validateProject(p).some(v=>v.message.includes('ảnh cho phần kiến thức')));
    q.fact.slides=[image(1),image(2),image(3),null,null];
    q.fact.read=true;
    const saved=normalizeProject(p);
    assert.deepEqual(saved.questions[0].fact,q.fact);
    const input=sceneInput(saved,q.id);
    const scene=buildScene(input,{fact:8},tr);
    assert.ok(scene.marks.fact>=scene.marks.reveal+p.timing.hold);
    assert.ok(scene.cues.find(c=>c.src==='tts:fact').at+8<scene.end);
    assert.ok(scene.cues.find(c=>c.src==='sfx:whoosh').at>scene.marks.fact);
    q.fact.mode='off';
    const off=sceneInput(p,q.id);
    assert.equal(off.fact,undefined);
    assert.equal(off.images.slide0,undefined);
    assert.equal(off.say.fact,undefined);
    assert.ok(buildScene(off,{},tr).end<scene.end);
  });
}
test('five slides in order, no early caption, unsafe file names rejected',()=>{
  const p=defaultProject(), q=p.questions[0], f=q.fact;
  Object.assign(f,{mode:'slides',text:'Một điều thú vị.',seconds:5,count:5,slides:[1,2,3,4,5].map(image)});
  const scene=buildScene(sceneInput(p,q.id),{},tr);
  const x=createCanvas(1920,1080).getContext('2d'),drawn=[],words=[];
  x.drawImage=im=>drawn.push(im.id);x.fillText=s=>words.push(s);
  const images=Object.fromEntries(f.slides.map((_,id)=>['slide'+id,{width:100,height:100,id}]));
  scene.draw(x,scene.marks.fact-.01,images);
  assert.ok(!words.includes(f.text));
  for(let i=0;i<5;i++)scene.draw(x,scene.marks.fact+i+.5,images);
  assert.deepEqual(drawn,[0,1,2,3,4]);
  assert.ok(words.includes(f.text));
  f.mode='video';f.video={file:'../secret.mp4'};
  assert.equal(normalizeProject(p).questions[0].fact.video,null);
});

test('research keywords: every template, language, slide count and image count',()=>{
  for(const type of Object.keys(templates)) for(const language of ['Tiếng Việt','Tiếng Anh'])
    for(const slideCount of [3,4,5]) for(const amount of ['guess','word','emoji'].includes(type)?[0,1,2,3,4]:[5]){
      const settings={count:1,hints:'auto',amount,facts:true,slideCount};
      const lines=makePrompt(type,'Test',1,language,'Mọi người',amount,'auto',true,slideCount).split('\n');
      const header=lines.at(-1),row=lines.at(-4);
      const parsed=questionsFromCsv(header+'\n'+row,type,settings);
      assert.deepEqual(parsed.errors,[],type+': '+row);
      const q=parsed.questions[0],p=defaultProject('Demo',type);
      assert.equal(q.fact.count,slideCount);
      assert.equal(q.fact.imageQueries.filter(Boolean).length,slideCount);
      assert.ok(q.fact.videoQuery);
      p.questions=[q];
      assert.deepEqual(normalizeProject(p).questions[0].fact,q.fact);
      const before=sceneInput(p,q.id);
      q.fact.videoQuery='different video';
      q.fact.imageQueries[0]='different picture';
      assert.deepEqual(sceneInput(p,q.id),before);
      const cells=row.split(';');
      cells[cells.length-1]=cells.at(-2);
      assert.match(questionsFromCsv(header+'\n'+cells.join(';'),type,settings).errors[0],/trùng/);
    }
});

test('plain knowledge CSV and older projects still load without keywords',()=>{
  const {questions,errors}=questionsFromCsv('dap_an;kien_thuc\nVoi;Voi dùng vòi để ngửi.','guess');
  assert.deepEqual(errors,[]);
  assert.equal(questions[0].fact.count,3);
  const p=normalizeProject({template:'guess',questions:[{text:'Voi',fact:{mode:'video',text:'Vòi voi'}}]});
  assert.equal(p.questions[0].fact.videoQuery,'');
  assert.deepEqual(p.questions[0].fact.imageQueries,Array(5).fill(''));
});
