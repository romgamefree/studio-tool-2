import { emojiRef } from './templates/guess.js';
// Thumbnail layout coordinates use a 1280 × 720 design surface.
export const layouts = {
  3:{name:'Ba hình', slots:3},
  5:{name:'Lưới ảnh'},
  7:{name:'Hai lựa chọn',slots:2},
  8:{name:'Ghép hai hình',slots:2}
};

export const gridDefaults={cols:7,rows:4,findOdd:false,cover:false,icon:'none',symbol:'★',iconImage:null};
export const gridIcons={none:'Không dùng',speaker:'Loa',question:'Dấu hỏi',number:'Số thứ tự',text:'Ký tự tùy chọn',image:'Ảnh riêng'};
export const gridLimits={cols:10,rows:8};
export const slotCount=t=>t.template===5?(t.grid.findOdd?2:t.grid.cols*t.grid.rows):layouts[t.template].slots;

export function galleryInput(project,clueSlots) {
  const {thumb:t,questions}=project;
  const start=questions[t.question]?t.question:0;
  const pool=[...questions.slice(start),...questions.slice(0,start)].flatMap(q=>{
    const refs=project.guess?clueSlots.slice(0,q.count).map((k,i)=>q[k]??(project.template==='emoji'?emojiRef(q.keywords[i]):null)):[q.image??q.answerImage];
    return refs.filter(Boolean).map(image=>({image,label:project.avoid?q.avoid:project.guess?q.text:''}));
  });
  const images={}, labels=[];
  for(let i=0;i<slotCount(t);i++){
    const item=t.template===5 && t.grid.findOdd && i===1 ? pool.find(v=>v.image.file!==images[0]?.file) :
      pool.length?pool[i%pool.length]:null;
    images[i]=t.slots[i]??item?.image??null;
    if(t.template===5 && t.grid.findOdd && i===1 && images[0]?.file===images[1]?.file) images[i]=null;
    if(i<2) labels.push(t.labels[i]||(!t.slots[i]&&item?.label)||'AB'[i]);
  }
  const grid=t.template===5?t.grid:null;
  if(grid?.icon==='image' && grid.iconImage) images.icon=grid.iconImage;
  return {images,labels,join:t.join,odd:t.odd,grid};
}

export function drawGallery(x,p,im,{rr,txt,width,disc,at}) {
  const mode=p.template, red='#ff0925', ink='#120e31', yellow='#fff229';
  function box(a,b,w,h,r,color){
    rr(a,b,w,h,r); x.fillStyle=color; x.fill();
  }
  function card(i,cx,cy,w,h,{radius=24,border=8,cover=false,float=false}={}){
    const image=im[i], bare=float && p.images[i]?.cutout;
    x.save();
    x.translate(cx,cy);
    if(!bare){
      box(-w/2,-h/2+7,w,h,radius,'#04104965');
      box(-w/2,-h/2,w,h,radius,'white');
    }
    if(image){
      const pad=bare?0:border;
      const iw=image.naturalWidth||image.width, ih=image.naturalHeight||image.height;
      const scale=(cover&&!p.images[i]?.cutout?Math.max:Math.min)((w-pad*2)/iw,(h-pad*2)/ih);
      rr(-w/2+pad,-h/2+pad,w-2*pad,h-2*pad,Math.max(0,radius-pad)); x.clip();
      x.drawImage(image,-iw*scale/2,-ih*scale/2,iw*scale,ih*scale);
    }else txt('?',0,h*.25,h*.74,{fill:'#4231a7',lw:0,max:w*.8});
    x.restore();
  }
  x.save();
  if(p.grid?.findOdd){
    box(0,0,1280,720,0,'#8533ef');
    box(16,146,1248,558,34,'white');
  }else{
    const g=x.createRadialGradient(640,428,20,640,428,750);
    g.addColorStop(0,'#008bff55');g.addColorStop(1,'#1400bf99');
    x.fillStyle=g;x.fillRect(0,0,1280,720);
    box(0,0,1280,159,0,'#62082e'); box(0,0,1280,150,0,red);
  }
  // Fit the two colours as one centred headline, including Vietnamese accents.
  const words=[p.line1,p.line2], gap=words.every(Boolean)?24:0;
  const full=width(words[0],110)+width(words[1],110)+gap;
  // Centre the visible ink, including tone marks, outline and dropped shadow.
  const metrics=x.measureText(words.join(' '));
  const above=metrics.actualBoundingBoxAscent+3;
  const below=metrics.actualBoundingBoxDescent+8+4.5;
  const baseline=(above-below)/2;
  const scale=Math.min(1,1220/Math.max(1,full),116/(above+below));
  at(640,74,scale,0,()=>{
    let left=-full/2;
    words.forEach((word,i)=>{
      const w=width(word,110);
      txt(word,left+w/2,baseline+8,110,{stroke:'#280629',fill:'#280629',lw:9});
      txt(word,left+w/2,baseline,110,{stroke:p.grid?.findOdd?ink:'#930222',fill:i?yellow:'white',lw:6});
      left+=w+gap;
    });
  });
  if(mode===3 || mode===8){
    const triple=mode===3;
    (triple?[221,640,1059]:[306,974]).forEach((cx,i)=>{
      const w=triple?390:534,h=496;
      const image=im[i], ratio=image?image.width/image.height:1;
      const floating=p.images[i]?.cutout;
      at(cx,435,1,triple?(i-1)*.043:(i?1:-1)*.035,()=>{
        card(i,0,0,floating?w:Math.min(w,h*ratio),floating?h:Math.min(h,w/ratio),{float:true,radius:30});
      });
    });
    if(!triple) txt('+',640,489,170,{stroke:'#13228b',lw:12});
  }else if(mode===5){
    const {cols,rows,findOdd,icon,symbol,cover}=p.grid;
    const dx=1248/cols,dy=536/rows;
    const unit=Math.min(dx,dy), gap=Math.min(18,unit*.08);
    for(let i=0;i<cols*rows;i++){
      const cx=16+(i%cols+.5)*dx, cy=170+(Math.floor(i/cols)+.5)*dy;
      if(findOdd){
        const odd=i===p.odd-1, image=im[odd?1:0];
        if(image){
          const s=Math.min((dx-gap)/image.width,(dy-gap)/image.height);
          x.drawImage(image,cx-image.width*s/2,cy-image.height*s/2,image.width*s,image.height*s);
        }else at(cx,cy,unit/156,0,()=>{
          disc(0,0,62,odd?'#ff9440':'#ffe451');
          for(const sign of [-1,1]) disc(sign*22,-13,7,ink);
          x.beginPath(); x.arc(0,3,30,.25,Math.PI-.25); x.strokeStyle=ink; x.lineWidth=7; x.stroke();
        });
      }else card(i,cx,cy,dx-gap,dy-gap,{border:Math.min(8,unit*.04),radius:Math.min(32,unit*.14),cover});
      if(icon==='none'||(icon==='image'&&!im.icon)) continue;
      const r=Math.min(55,unit*.145);
      at(cx+(dx-gap)/2-r,cy+(dy-gap)/2-r,r/36,0,()=>{
        if(icon==='image'){
          const ratio=72/Math.max(im.icon.width,im.icon.height);
          x.drawImage(im.icon,-im.icon.width*ratio/2,-im.icon.height*ratio/2,im.icon.width*ratio,im.icon.height*ratio);
          return;
        }
        disc(0,2,36,'#10104055');disc(0,0,36,'white');
        if(icon!=='speaker'){
          const label=icon==='number'?String(i+1):icon==='question'?'?':symbol;
          txt(label,0,16,46,{fill:ink,lw:0,max:56});
          return;
        }
        x.fillStyle=ink;
        x.beginPath();x.moveTo(-24,-8);x.lineTo(-15,-8);x.lineTo(-4,-19);x.lineTo(-4,19);x.lineTo(-15,8);x.lineTo(-24,8);x.fill();
        for(const r of [13,23]){
          x.beginPath();x.arc(-5,0,r,-.85,.85);x.strokeStyle=ink;x.lineWidth=5;x.lineCap='round';x.stroke();
        }
      });
    }
  }else if(mode===7){
    [326,954].forEach((cx,i)=>{
      box(cx-304,177,608,526,32,'white');
      card(i,cx,377,592,384,{cover:false,radius:24});
      const size=Math.min(66,66*550/Math.max(1,width(p.labels[i],66)));
      const bounds=x.measureText(p.labels[i]);
      const baseline=638+(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)*size/132;
      txt(p.labels[i],cx,baseline,size,{fill:ink,lw:0});
    });
    disc(640,377,82,'white');disc(640,377,72,red);
    txt(p.join,640,396,54,{lw:0,max:128});
  }
  x.restore();
}
