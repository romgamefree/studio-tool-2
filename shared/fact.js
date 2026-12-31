// Video is composited underneath this transparent canvas by the preview and FFmpeg.
export function drawFact(x,f,elapsed,duration,images,{rr,txt,width,disc}){
  const navy='#091332',gold='#ffe43c';
  const fill=(a,b,w,h,c)=>{ x.fillStyle=c; x.fillRect(a,b,w,h); };
  const progress=Math.min(1,elapsed/duration);
  if(f.mode==='slides'){
    const pos=Math.min(f.count-.00001,progress*f.count), index=Math.floor(pos);
    fill(0,0,1920,780,navy);
    const draw=(i,alpha)=>{
      const im=images['slide'+i];
      x.save();
      x.globalAlpha=alpha;
      fill(0,0,1920,780,navy);
      if(im){
        const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
        const scale=Math.min(1920/w,780/h);
        x.drawImage(im,960-w*scale/2,390-h*scale/2,w*scale,h*scale);
      }else txt(String(i+1),960,445,154,{lw:0});
      x.restore();
    };
    const blend=Math.min(1,(pos-index)*duration/f.count/.2);
    if(index && blend<1) draw(index-1,1);
    draw(index,index?blend:1);
    for(let i=0;i<f.count;i++) disc(960+(i-(f.count-1)/2)*39,743,13,i===index?gold:'#ffffffad');
  }
  fill(0,780,1920,300,navy);
  fill(0,780,1920,7,'#34446a');
  fill(0,780,1920*progress,7,gold);
  rr(735,807,450,64,32);x.fillStyle=gold;x.fill();
  txt(f.en?'DID YOU KNOW?':'BẠN CÓ BIẾT?',960,853,41,{fill:navy,lw:0,max:408});
  const lines=[];
  let line='';
  for(const word of f.text.split(' ')){
    const next=line?line+' '+word:word;
    if(line && width(next,55)>1730){lines.push(line);line=word;}
    else line=next;
  }
  lines.push(line);
  // Balance adjacent lines instead of leaving a lone word at the bottom.
  for(let i=lines.length-1;i>0;i--){
    const previous=lines[i-1].split(' ');
    while(previous.length>1){
      const next=previous.at(-1)+' '+lines[i];
      if(width(next,55)>=width(lines[i-1],55)) break;
      previous.pop();
      lines[i-1]=previous.join(' ');
      lines[i]=next;
    }
  }
  const size=Math.min(55,165/lines.length/1.25);
  lines.forEach((s,i)=>txt(s,960,967+(i-(lines.length-1)/2)*size*1.25+size*.33,size,{max:1750,lw:0}));
}
