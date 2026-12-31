import { ffmpeg } from './media.js';
import { createCanvas } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// The starter cards are ordinary project images: replace or remove them like uploads.
export async function seedPictures(project, dir) {
  const canvas=createCanvas(900,600), x=canvas.getContext('2d');
  const fill=(color,left=0,top=0,w=900,h=600)=>{x.fillStyle=color; x.fillRect(left,top,w,h);};
  const cards=[
    ['Nhật Bản',()=>{fill('white'); x.fillStyle='#bc002d'; x.beginPath(); x.arc(450,300,180,0,Math.PI*2); x.fill();}],
    ['Pháp',()=>{fill('white'); fill('#000091',0,0,300); fill('#e1000f',600,0,300);}],
    ['Bangladesh',()=>{canvas.height=540; fill('#006a4e'); x.fillStyle='#f42a41'; x.beginPath(); x.arc(405,270,180,0,Math.PI*2); x.fill();}],
    ['Djibouti',()=>{
      canvas.height=600; fill('#6ab2e7'); fill('#12ad2b',0,300,900,300);
      x.fillStyle='white'; x.beginPath(); x.moveTo(0,0); x.lineTo(520,300); x.lineTo(0,600); x.fill();
      x.fillStyle='#d7141a'; x.beginPath();
      for(let j=0;j<10;j++){
        const angle=j*Math.PI/5-Math.PI/2, r=j%2?31:81;
        x.lineTo(173+r*Math.cos(angle),300+r*Math.sin(angle));
      }
      x.fill();
    }]
  ];
  for(const [i,[text,draw]] of cards.entries()){
    draw();
    const bytes=canvas.toBuffer('image/png'), file='img-'+createHash('sha1').update(bytes).digest('hex').slice(0,12)+'.png';
    await fs.writeFile(path.join(dir,'assets',file),bytes);
    if(project.template==='word') project.questions[i].positions=[[1,4,5],[1,3],[6],[]][i];
    Object.assign(project.questions[i],{text,image:{file,cutout:false}});
    if(project.template==='video'){
      const q=project.questions[i];
      q.keywords[0]=['Japan','France','Bangladesh','Djibouti'][i]+' flag waving in wind';
      q.clip=await wavingFlag(canvas,dir,bytes,text);
    }
  }
}

// Offline illustration for the first reveal, stored like a normal upload.
export async function seedPizza(project,dir) {
  const canvas=createCanvas(1222,578), x=canvas.getContext('2d');
  x.fillStyle='#fff3dc'; x.fillRect(0,0,1222,578);
  x.fillStyle='#e132425c';
  for(let i=0;i<1300;i+=96){
    x.fillRect(i,0,48,578);
    x.fillRect(0,i,1222,48);
  }
  x.translate(611,264);
  function disc(r,color,a=0,b=0){
    x.fillStyle=color; x.beginPath(); x.arc(a,b,r,0,2*Math.PI); x.fill();
  }
  disc(310,'#50171642',6,13); disc(306,'#fff'); disc(283,'#e7e1dc');
  disc(263,'#a9420d',0,8); disc(263,'#ee8c31'); disc(250,'#ffb34a');
  disc(235,'#cd3e17'); disc(224,'#ffd25c');
  for(let i=0;i<8;i++){
    x.rotate(Math.PI/4);
    x.fillStyle='#bf581b'; x.fillRect(-2,0,4,262);
    x.save(); x.rotate(Math.PI/8);
    disc(42,'#a72c1d',0,165); disc(38,'#e44124',0,162);
    disc(6,'#ff9059',-14,150); disc(4,'#ff9059',12,174);
    disc(16,'#472520',39,112); disc(8,'#ffd25c',39,112);
    x.fillStyle='#248f42'; x.beginPath(); x.ellipse(-38,103,13,31,.72,0,Math.PI*2); x.fill();
    x.restore();
  }
  disc(45,'#b72d19'); disc(40,'#ee4727');
  const bytes=canvas.toBuffer('image/png'), file='img-'+createHash('sha1').update(bytes).digest('hex').slice(0,12)+'.png';
  await fs.writeFile(path.join(dir,'assets',file),bytes);
  project.questions[0].answerImage={file,cutout:false};
}

// Self-contained silent starter clips. Animate the cloth in vertical strips for a seamless loop.
async function wavingFlag(flag,dir,bytes,text){
  const file='clue-'+createHash('sha1').update('wave1').update(bytes).digest('hex').slice(0,12)+'.mp4';
  const canvas=createCanvas(480,270),x=canvas.getContext('2d'),frames=[];
  const sky=x.createLinearGradient(0,0,0,270);
  sky.addColorStop(0,'#247ad2'); sky.addColorStop(1,'#bceaff');
  const w=330,h=w*flag.height/flag.width;
  for(let frame=0;frame<48;frame++){
    x.fillStyle=sky; x.fillRect(0,0,480,270);
    x.fillStyle='#e5ebf5'; x.fillRect(68,15,7,255);
    for(let j=0;j<w;j+=3){
      const u=j/w, angle=2*Math.PI*(u*1.3-frame/48), y=(270-h)/2+16*u*Math.sin(angle);
      x.drawImage(flag,u*flag.width,0,3*flag.width/w,flag.height,75+j,y,3,h);
      x.fillStyle='rgba(0,18,55,'+(.12+.11*Math.cos(angle))+')';x.fillRect(75+j,y,3,h);
    }
    frames.push(Buffer.from(x.getImageData(0,0,480,270).data.buffer));
  }
  await ffmpeg(['-f','rawvideo','-pix_fmt','rgba','-s','480x270','-r',24,'-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p',path.join(dir,'assets',file)],{input:Buffer.concat(frames)});
  return {file,name:text+'.mp4'};
}
