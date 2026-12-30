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
    Object.assign(project.questions[i],{text,image:{file,cutout:false}});
  }
}
