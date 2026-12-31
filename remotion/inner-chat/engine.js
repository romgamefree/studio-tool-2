const cast={
 Me:['Tôi','#d9fc79'],Brain:['Lý Trí','#96caff'],Heart:['Trái Tim','#ff91ad'],
 Anxiety:['Lo Âu','#c4abff'],FutureMe:['Tôi +30','#ffc37b'],Duy:['Duy','#76e4d2'],
 Ego:['Cái Tôi','#ffa78c'],Lazy:['Lười','#c6cfff'],Time:['Thời Gian','#8be3ff'],PastMe:['Tôi ngày ấy','#fff593']
}
function compile(raw,id){
 const actors={}
 let style='classic',card=''
 let title='',time='',room='Trong đầu tôi',search=false,items=[],events=[],length=0
 let cue='',mood='',sound='',key=''
 function push(sec,fx='',who=''){
  const previous=events.at(-1)
  const focus=fx&&fx!=='heart' ? cue || (search&&items.length?'slow':'') : previous?.focus
  const at=fx&&fx!=='heart'?length:previous?.at
  const span=Math.round(sec*24)
  events.push({card,t:length,at,span,focus,fx,who,time,room,search,items:items.slice(-6)})
  const event=events.at(-1)
  event.sound=sound||soundFor(event,key)
  sound=mood=cue=''
  length+=Math.round(sec*24)
 }
 for(const [i,line] of raw.split(/\r?\n/).entries()){
  const l=line.trim();if(!l)continue
  const fail=()=>{throw Error(id+' dòng '+(i+1)+': '+l)}
  const [command,...rest]=l.split(/\s+/),v=rest.join(' ');key=command
  const valid=x=>Object.hasOwn(cast,x)
  const prev=items.at(-1)
  if(key==='@title'&&!title&&!length&&v&&v.length<=90)title=v
  else if(key==='@template'&&v==='rush'&&!length)style=v
  else if(key==='@actor'&&style==='rush'&&!length&&valid(rest[0])&&['fox','bot','raccoon'].includes(rest[1])&&/^#[a-f0-9]{6}$/i.test(rest[2])&&rest.length>=4&&rest.slice(3).join(' ').length<=16){
   actors[rest[0]]={skin:rest[1],color:rest[2],name:rest.slice(3).join(' ')}
  }
  else if(key==='@time'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v))time=v
  else if(!title||!time)fail()
  else if(key==='@cut'&&style==='rush'&&v&&v.length<=32){
   card=v;items=[];push(1.18,'switch');card=''
  }
  else if(key==='@face'&&moods.includes(v))mood=v
  else if(key==='@sfx'&&Object.hasOwn(sounds,v))sound=v
  else if(mood&&!key.endsWith(':')&&key!=='@zoom')fail()
  else if(key==='@zoom'&&['snap','slow','hold'].includes(v))cue=v
  else if(['@chat','@search'].includes(key)&&v&&v.length<=32){
   room=v;search=key==='@search';items=[];push(.52,'switch')
  }else if(key==='@pause'&&+v>=.2&&+v<=6&&events.length)push(+v)
  else if(key==='@typing'&&valid(rest[0])&&rest.length===2&&+rest[1]>=.3&&+rest[1]<=4){
   items.push({by:rest[0],typing:true});push(+rest[1],'typing');items.pop()
  }else if(['@join','@leave'].includes(key)&&valid(v)){
   items.push({notice:(actors[v]?.name||cast[v][0])+(key==='@join'?' đã vào nhóm':' đã rời nhóm')});push(1.12,'switch')
  }else if(key==='@delete'&&!v&&prev?.text){
   items[items.length-1]={notice:'Tin nhắn đã được thu hồi'};push(.83,'switch')
  }else if(key==='@react'&&valid(v)&&prev?.text){
   items[items.length-1]={...prev,react:v};push(1.25,'heart')
  }else if(key.endsWith(':')&&valid(key.slice(0,-1))&&v&&v.length<=98&&!v.split(' ').some(w=>w.length>25)){
   const by=key.slice(0,-1)
   items.push({by,time,text:v,mood:mood||inferMood(by,v),born:length})
   const words=v.split(' ').length
   const sec=.32+words*.187+v.length*.009+(cue==='slow'||search ? .38 : 0)
   push(Math.max(cue?1.05:.65,style==='rush'?sec*.86:sec),by==='Me'?'out':'in')
  }else fail()
 }
 if(mood||sound||cue)throw Error(id+": thiếu sự kiện sau lệnh")
 if(!events.some(e=>e.items.some(i=>i.text)))throw Error('Thiếu thoại: '+id)
 return {id,title,events,length,actors,style,raw}
}
function paint(c,d,n){
 if(d.style==='rush')return rushPaint(c,d,n)
 const e=d.events.findLast(x=>x.t<=n),age=n-e.t,ink='#151524',pale='#f3f2ff',mint=cast.Me[1]
 function box(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function text(s,x,y,z,color=pale,b=700,align='left'){
  c.font=b+' '+z+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)
 }
 function circle(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
 box(0,0,1280,720,0,ink)
 for(let x=25;x<1280;x+=38)for(let y=118;y<680;y+=38)circle(x,y,1.35,'#282839')
 box(0,0,1280,90,0,'#202032')
 box(47,23,49,39,13,mint);box(53,52,10,16,3,mint)
 circle(64,42,3,ink);circle(79,42,3,ink)
 text('INNER CHAT',113,55,27)
 text((e.search?'⌕  ':'#  ')+e.room,650,55,26,'#d3d0ec',700,'center')
 circle(1125,45,6,mint);text(e.time,1145,54,26)
 const motion=e.fx&&e.fx!=='heart'&&e.t?Math.pow(Math.max(0,1-age/5),3):0
 const zAge=n-e.at
 const punch=e.focus==='snap'
 const zoom=!e.focus?0:!e.at?1:e.focus==='slow'?1-Math.pow(Math.max(0,1-zAge/15),3):Math.min(1,zAge/4)
 c.save();c.beginPath();c.rect(0,90,1280,620);c.clip()
 function layout(m){
  if(m.notice)return {m,h:70}
  const lines=[''];c.font='600 34px Arial'
  for(const w of (m.text||'').split(' ')){
   const s=(lines.at(-1)+' '+w).trim()
   if(c.measureText(s).width>800)lines.push(w);else lines[lines.length-1]=s
  }
  return {m,lines,w:m.typing?125:Math.max(m.react?215:95,Math.max(...lines.map(s=>c.measureText(s).width))+58),h:91+lines.length*43+(m.react?32:0)}
 }
 const rows=e.items.map(layout)
 if(!rows.length)text(e.room,640,390,40,mint,700,'center')
 let y=674+motion*(rows.at(-1)?.h||0)-rows.reduce((sum,r)=>sum+r.h,0)
 
 for(let i=0;i<rows.length;i++){
  const {m,h,w,lines}=rows[i]
  if(i)y+=rows[i-1].h
  if(y<0)continue
  const last=i===rows.length-1
  c.save()
  c.globalAlpha=last?1-motion*.75:Math.max(.4,1-(rows.length-i-1)*.18)*(1-zoom)
  if(last&&!m.notice){
   const right=m.by==='Me'
   const cx=right?1145-w/2:135+w/2,cy=y+h/2-10
   const target=Math.min(1160/(w+110),490/h,punch?2.05:1.55)
   const k=1+(target-1)*zoom+(punch ? .08*Math.sin(Math.PI*Math.min(1,zAge/9)):0)
   const mix=zoom
   c.translate(cx+(640-cx)*mix,cy+(396-cy)*mix)
   c.scale(k,k);c.translate(-cx,-cy)
  }
  if(m.notice)text(m.notice,640,y+42,26,'#d5c6ff',600,'center')
  else{
   const me=m.by==='Me',x=me?1100-w:180,col=cast[m.by][1]
   avatar(c,m,me?1152:128,y+71,last?n-(m.born??e.t):-1)
   text(cast[m.by][0],me?1097:183,y+24,23,col,700,me?'right':'left')
   box(x,y+36,w,lines.length*43+28,22,me?mint:'#343451')
   if(m.typing)for(let k=0;k<3;k++)circle(x+40+k*22,y+72+5*Math.sin(age*.45-k),6,me?ink:pale)
   else lines.forEach((s,j)=>text(s,x+29,y+83+j*43,34,me?ink:pale,600))
   if(m.react){
    box(x+12,y+h-58,188,43,20,'#532c47')
    text('♥  '+cast[m.react][0],x+31,y+h-28,23,'#ffadbf')
   }
  }
  c.restore()
 }
 c.restore()
 box(0,714,1280*n/d.length,6,0,mint)
}
