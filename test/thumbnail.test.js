import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {defaultProject,normalizeProject} from '../shared/model.js';
import {thumbInput,drawThumb} from '../shared/scenes.js';
import {layouts,slotCount} from '../shared/thumbnail.js';

const img=i=>({file:'img-'+String(i).padStart(12,'0')+'.png',cutout:false});

test('thumbnail gallery: rotate, repeat, override and restore project pictures',()=>{
  const p=defaultProject('Ảnh','word');
  Object.assign(p.questions[0],{image:img(1),count:2,image2:img(2)});
  p.questions[1].image=img(3);
  Object.assign(p.thumb,{template:5,question:1});
  p.thumb.slots[2]=img(4);
  const saved=normalizeProject(p);
  assert.deepEqual(saved.thumb,p.thumb);
  const input=thumbInput(saved);
  assert.equal(Object.keys(input.images).length,28);
  assert.deepEqual(Object.values(input.images).slice(0,4),[img(3),img(1),img(4),img(3)]);
  assert.deepEqual(saved.questions[0].image2,img(2));
  saved.thumb.template=7;
  saved.thumb.labels=['A','B'];
  assert.deepEqual(thumbInput(saved).labels,['A','B']);
  delete p.thumb.slots;
  assert.equal(normalizeProject(p).thumb.slots.length,28);
});

test('gallery canvases: picture counts and odd tile position',()=>{
  const p=defaultProject('Ảnh','guess');
  p.questions[0].image=img(1);
  p.questions[1].image=img(2);
  p.thumb.odd=21;
  const a=createCanvas(50,30),b=createCanvas(40,40);
  for(const id of Object.keys(layouts)){
    p.thumb.template=Number(id);
    const input=thumbInput(p);
    const ctx=createCanvas(1280,720).getContext('2d'), calls=[];
    drawThumb(ctx,input,{});
    ctx.drawImage=image=>calls.push(image);
    drawThumb(ctx,input,Object.fromEntries(Object.entries(input.images).map(([key,v])=>[key,v.file===img(1).file?a:b])));
    assert.equal(calls.length,slotCount(p.thumb));
  }
});

test('old grids migrate and the odd image retains its position',()=>{
  const p=defaultProject('Ảnh','guess');
  p.questions[0].image=img(1);
  p.questions[1].image=img(2);
  delete p.thumb.grid;
  p.thumb.template=6;
  const speaker=normalizeProject(p).thumb;
  assert.equal(speaker.template,5);
  assert.equal(speaker.grid.icon,'speaker');
  assert.equal(slotCount(speaker),8);
  p.thumb.template=4;
  p.thumb.odd=21;
  const saved=normalizeProject(p);
  assert.equal(slotCount(saved.thumb),2);
  const a=createCanvas(40,40), b=createCanvas(40,40), calls=[];
  const ctx=createCanvas(1280,720).getContext('2d');
  ctx.drawImage=im=>calls.push(im);
  drawThumb(ctx,thumbInput(saved),{0:a,1:b});
  assert.equal(calls.length,24);
  assert.deepEqual(calls.map((v,i)=>v===b?i+1:0).filter(Boolean),[21]);
});

test('custom grid dimensions, extra slots and badges survive save and rendering',()=>{
  const p=defaultProject('Ảnh','word');
  p.thumb.template=5;
  Object.assign(p.thumb.grid,{cols:9,rows:5,icon:'image',iconImage:img(3)});
  p.thumb.slots[44]=img(1);
  const saved=normalizeProject(p);
  assert.deepEqual(saved.thumb.slots[44],img(1));
  const ctx=createCanvas(1280,720).getContext('2d'), icon=createCanvas(40,40);
  let draws=0;
  ctx.drawImage=()=>draws++;
  const input=thumbInput(saved);
  assert.deepEqual(input.images.icon,img(3));
  drawThumb(ctx,input,{icon});
  assert.equal(draws,45);
  for(const kind of ['number','question','text','none','speaker']){
    saved.thumb.grid.icon=kind;
    const next=thumbInput(saved);
    assert.equal(Object.keys(next.images).length,45);
    drawThumb(ctx,next,{});
  }
});
