export const progressStyles = {
  solid: 'Liền màu', stripes: 'Sọc chuyển động', cells: 'Pin phân đoạn', neon: 'Ánh sáng neon',
};
export const markers = { none:'Không dùng', bolt:'Tia chớp', star:'Ngôi sao', image:'Ảnh của bạn' };

export function progressDefaults(type) {
  return {
    style:(type==='guess'||type==='word'||type==='video')?'stripes':type==='popular'?'neon':'solid',
    color:type==='popular'?'#50ffcd':'#18cf59', warning:'#ff495e',
    seconds:type!=='guess'&&type!=='word'&&type!=='video', marker:type==='classic'?'bolt':'none', size:58, image:null,
  };
}

// Only the clip width shrinks. The track's radius and border never change.
export function drawProgress(x, config, kind, remaining, duration, t, image, {rr,txt}) {
  const p=config ?? progressDefaults(kind);
  const ratio=Math.min(1,Math.max(0,remaining/duration));
  const y=kind==='popular'?918:965, w=1116, h=76, left=960-w/2, top=y-h/2;
  const filled=w*ratio, edge=left+filled;
  const color=ratio<=.22?p.warning:p.color, navy='#0a163c';
  const pill=(pad,dy,fill)=>{
    rr(left-pad,top-pad+dy,w+2*pad,h+2*pad,h/2+pad);
    x.fillStyle=fill; x.fill();
  };
  x.save();
  pill(10,9,'#060c3266');
  pill(10,0,'#fff');
  pill(0,0,p.style==='neon'?navy:'#e3e7f0');
  x.clip();
  x.save();
  x.beginPath(); x.rect(left,top,filled,h); x.clip();
  x.fillStyle=color;
  if(p.style==='cells'){
    const step=w/20;
    for(let i=0;i<20;i++){
      rr(left+i*step+3,top,step-6,h,9); x.fill();
    }
  } else {
    if(p.style==='neon'){
      const g=x.createLinearGradient(0,top,0,top+h);
      g.addColorStop(0,navy); g.addColorStop(.35,color); g.addColorStop(.5,'#fff');
      g.addColorStop(.65,color); g.addColorStop(1,navy); x.fillStyle=g;
    }
    x.fillRect(left,top,w,h);
    if(p.style==='stripes'){
      x.fillStyle='#ffffff38';
      for(let i=left-100+(t*70)%100;i<left+w+100;i+=100){
        x.beginPath(); x.moveTo(i,top); x.lineTo(i+45,top);
        x.lineTo(i-10,top+h); x.lineTo(i-55,top+h); x.fill();
      }
    }
  }
  x.restore();

  // Keep the centre on the fill edge. Fit the outer corners inside the curved caps.
  const radius=h/2, offset=Math.max(-radius,radius-Math.min(filled,w-filled));
  const fit = Math.sqrt(2*radius*radius-offset*offset)-offset;
  const size=Math.min(p.size,fit);
  x.translate(edge,y);
  if(size>0 && p.marker==='image' && image){
    const iw=image.naturalWidth||image.width, ih=image.naturalHeight||image.height;
    const scale=size/Math.max(iw,ih);
    x.drawImage(image,-iw*scale/2,-ih*scale/2,iw*scale,ih*scale);
  } else if(size>0 && (p.marker==='bolt' || p.marker==='star')){
    x.scale(size/64,size/64);
    x.beginPath();
    if(p.marker==='bolt'){
      for(const [a,b] of [[-4,-29],[23,-29],[5,-6],[23,-6],[-15,29],[-6,5],[-24,5]]) x.lineTo(a,b);
    } else {
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5, r=i%2?14:29;
        x.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
      }
    }
    x.closePath(); x.lineJoin='round'; x.lineWidth=5; x.strokeStyle=navy; x.stroke(); x.fillStyle='#ffe531'; x.fill();
  }
  x.restore();
  if(p.seconds) txt(String(Math.max(1,Math.ceil(remaining-1e-8))),1620,y+24,68,{lw:12,stroke:navy,max:126});
}
