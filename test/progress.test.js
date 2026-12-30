import assert from 'node:assert/strict';
import test from 'node:test';
import {createCanvas} from '@napi-rs/canvas';
import {defaultProject,normalizeProject} from '../shared/model.js';
import {buildScene,sceneInput} from '../shared/scenes.js';
import {progressStyles} from '../shared/progress.js';

test('legacy settings and invalid marker paths fall back safely',()=>{
  for(const type of ['classic','popular','guess']){
    const p=defaultProject('Test',type);
    const old={...p,progress:undefined};
    assert.deepEqual(normalizeProject(old).progress,p.progress);
    old.progress={style:'constructor',marker:'bad',color:'invalid',image:{file:'../test'}};
    assert.deepEqual(normalizeProject(old).progress,p.progress);
  }
});

test('marker travels inside the border through the last frame in each quiz and bar style',()=>{
  const marker=createCanvas(80,80), ink=marker.getContext('2d');
  ink.fillStyle='#ff00ff'; ink.fillRect(0,0,80,80);
  const x=createCanvas(1920,1080).getContext('2d');
  const pixel=(a,b)=>Array.from(x.getImageData(a,b,1,1).data);
  for(const type of ['classic','popular','guess']){
    const p=defaultProject('Test',type), y=type==='popular'?918:965;
    for(const style of Object.keys(progressStyles)){
      Object.assign(p.progress,{marker:'image',image:{file:'img-0123456789ab.png'},size:70,style});
      const input=sceneInput(p,p.questions[0].id);
      assert.equal(input.images.marker.file,p.progress.image.file);
      const scene=buildScene(input,{}, {inSec:1,outSec:1});
      for(const ratio of [1,.98,.85,.6,.25,.1,.02,.0001]){
        const t=scene.marks.reveal-ratio*(scene.marks.reveal-scene.marks.start);
        const cx=402+1116*ratio;
        x.clearRect(0,0,1920,1080); x.save(); scene.draw(x,t,{marker}); x.restore();
        if(ratio<1 && ratio>.001){
          const line=x.getImageData(402,y,1116,1).data;
          const hit=(_,i)=>i%4===0 && line[i]===255 && line[i+1]===0 && line[i+2]===255;
          const first=line.findIndex(hit), last=line.findLastIndex(hit);
          assert.ok(first>=0);
          assert.ok(Math.abs(402+(first+last)/8+.5-cx)<1,style+' at '+ratio);
        }
        for(const a of [397,1523]) assert.deepEqual(pixel(a,y),[255,255,255,255]);
      }
    }
  }
});
