// Chat comedy: compose the latest exchange, then cut to a close-up on a cue.
function rushFace(c,actor,m,age){
 const {skin,color}=actor
 const dark='#182033',white='#fff9ed',shock=m.mood==='shocked',laugh=m.mood==='laugh'
 const oval=(x,y,w,h,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()}
 const rect=(x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 c.save()
 c.rotate((m.mood==='curious'?-.14:0)+Math.sin(age*.65)*.11*Math.exp(-age*.16))
 oval(0,0,61,61,color);c.clip()
 if(skin==='bot'){
  rect(-3,-44,6,24,2,dark);oval(0,-43,7,7,white)
  rect(-46,-27,92,68,21,white);rect(-39,-20,78,50,15,dark)
 }else{
  const fur=skin==='fox'?'#e86a32':'#65778b'
  for(const j of [-1,1]){
   c.beginPath();c.moveTo(j*46,-5);c.lineTo(j*40,-51);c.lineTo(j*7,-23);c.fillStyle=fur;c.fill()
   c.beginPath();c.moveTo(j*38,-18);c.lineTo(j*36,-40);c.lineTo(j*20,-22);c.fillStyle='#ffbca5';c.fill()
  }
  oval(0,13,53,46,fur)
  for(const j of [-1,1]){
   oval(j*29,33,33,26,white)
   if(skin==='raccoon')oval(j*25,7,24,16,dark)
  }
  oval(0,26,24,17,white);oval(0,19,8,5,dark)
 }
 for(const j of [-1,1]){
  const x=j*21
  if(laugh||m.mood==='deadpan'||age%67>63)rect(x-9,0,18,5,2,white)
  else{
   oval(x,2,shock?14:10,shock?16:12,white)
   oval(x+2,1,shock?3:6,shock?4:8,dark);oval(x+4,-2,2,2,white)
  }
 }
 if(shock||laugh)oval(0,skin==='bot'?21:34,shock?5:10,shock?7:5,skin==='bot'?color:dark)
 else if(m.mood==='worried')oval(32,-18,4,8,'#7cecff')
 c.restore()
}
function rushPaint(c,d,n){
 const e=d.events.findLast(v=>v.t<=n),age=n-e.t,elapsed=n-(e.at??e.t)
 const font=(size,bold=false)=>{c.font=(bold?'bold ':'')+size+'px Arial, sans-serif'}
 function label(s,x,y,size,color,bold=false,max=1120){
  font(size,bold);c.fillStyle=color;c.fillText(s,x,y,max)
 }
 c.save();c.textAlign='left';c.fillStyle=e.card?'#101116':'#303238';c.fillRect(0,0,1280,720)
 if(e.card||!e.items.length){
  c.textAlign='center'
  label(e.card||'# '+e.room,640,380,66,'#fff',true)
  c.restore();return
 }
 const rows=e.items.slice(-3).map(m=>{
  if(m.notice)return {m,h:102}
  const lines=[''];font(50)
  for(const word of (m.text||'').split(' ')){
   const next=(lines.at(-1)+' '+word).trim()
   if(c.measureText(next).width>940&&lines.at(-1))lines.push(word)
   else lines[lines.length-1]=next
  }
  return {m,lines,h:114+lines.length*63+(m.react?53:0)}
 })
 const last=rows.at(-1),focus=last.m.notice?null:e.focus
 while(rows.length>1&&(focus||rows.reduce((s,r)=>s+r.h,0)>598))rows.shift()
 const height=rows.reduce((s,r)=>s+r.h,0)
 const snap=focus==='snap'
 if(focus){
  const actor=d.actors[last.m.by]
  font(41,true)
  const header=154+Math.min(540,c.measureText(actor?.name||cast[last.m.by][0]).width)+(actor?.skin==="bot"?194:110)
  font(50)
  const w=Math.max(header,440,Math.min(940,Math.max(...last.lines.map(s=>c.measureText(s).width)))+165)
  const k=Math.min(1150/w,580/height,snap?1.87:1.46)
  const t=1-Math.max(0,1-elapsed/(focus==='slow'?24:snap?4:8))**3
  const scale=1+(k-1)*t+(snap?.055*Math.sin(Math.min(1,elapsed/9)*Math.PI):0)
  c.translate(640+(snap?Math.sin(elapsed*2)*12*Math.exp(-elapsed*.28):0),360)
  c.scale(scale,scale);c.translate(-640+(640-78-w/2)*t,-360)
 }else{
  label((e.search?'⌕  ':'#  ')+e.room,78,62,30,'#adb2bf',true)
  c.fillStyle='#26282e';c.fillRect(0,86,1280,3)
 }
 let y=(720-height)/2+(focus?0:47)
 for(const row of rows){
  const {m,lines,h}=row,active=row===last
  const a=n-(m.born??e.t)
  c.save();c.translate(78,y+(active?12*Math.max(0,1-a/4)**2:0))
  if(!active)c.globalAlpha=.66
  if(m.notice)label(m.notice,30,62,38,'#bac0cd',true)
  else{
   const actor=d.actors[m.by]
   c.save();c.translate(62,69)
   if(actor)rushFace(c,actor,m,a)
   else {c.scale(1.5,1.5);avatar(c,m,0,0,a)}
   c.restore()
   const name=actor?.name||cast[m.by][0]
   label(name,154,46,41,actor?.color||cast[m.by][1],true,540)
   let x=174+Math.min(540,c.measureText(name).width)
   if(actor?.skin==='bot'){
    c.fillStyle='#5965ed';c.beginPath();c.roundRect(x,15,68,34,7);c.fill()
    label('BOT',x+10,40,22,'white',true);x+=84
   }
   label(m.time||e.time,x,44,25,'#afb3be')
   if(m.typing)for(let j=0;j<3;j++){
    c.fillStyle='#ced2de';c.beginPath();c.arc(170+j*28,100+6*Math.sin(age*.48-j),8,0,Math.PI*2);c.fill()
   }
   else lines.forEach((s,i)=>label(s,154,113+i*63,50,'#f4f5f8',false,940))
   if(m.react)label('♥  '+(d.actors[m.react]?.name||cast[m.react][0]),154,h-38,30,'#ff98ad',true)
  }
  c.restore();y+=h
 }
 c.restore()
}
