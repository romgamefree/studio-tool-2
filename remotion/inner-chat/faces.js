const moods='smile sleepy worried sad shocked angry laugh deadpan curious warm'.split(' ')
function inferMood(by,v){
 if(/vô dụng|nhục|cô đơn|chẳng biết|tệ thật|nghỉ việc/.test(v))return 'sad'
 if(/ngủ|buồn ngủ/i.test(v))return 'sleepy'
 if(/ủa|chú ơi|!$/i.test(v))return 'shocked'
 if(/chúc mừng|cười|mời cưới|được việc/i.test(v))return 'laugh'
 if(by==='Anxiety'||/…|không trả lời/.test(v))return 'worried'
 if(v.endsWith('?'))return 'curious'
 return {Me:'smile',FutureMe:'warm',Heart:'warm',Brain:'deadpan'}[by]||'smile'
}
function avatar(c,m,x,y,frame){
 const {by,mood='curious'}=m,col=cast[by][1],dark='#201a36'
 const is=s=>s===mood,t=Math.max(0,frame)/24,active=frame>=0
 const blink=active&&frame>0&&(frame+9)%53<3
 const bounce=active?Math.sin(t*19)*Math.exp(-t*6):0
 const laugh=is('laugh'),shock=is('shocked'),sad=is('sad'),worry=is('worried'),angry=is('angry'),warm=is('warm')
 const glasses=by==='Brain'||by==='FutureMe'
 function oval(x,y,w,h,fill){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
 }
 function stroke(x,y,a,b,u,v,col=dark,size=3){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.lineCap='round';c.strokeStyle=col;c.lineWidth=size;c.stroke()
 }
 c.save()
 c.translate(x+(active&&worry?Math.sin(t*40)*1.3:0),y-(active&&laugh?Math.abs(Math.sin(t*15))*5:0)-bounce*4)
 c.rotate((is('curious')?-.17:sad?.09:0)+bounce*.11)
 const k=1.13+bounce*(shock?.25:.12)
 c.scale(k,k)
 oval(0,2,34,34,dark);oval(0,0,33,33,col);oval(0,2,31,30,'#251b4515')
 oval(0,-2,31,30,col)
 if(glasses)stroke(-4,-5,0,-8,4,-5)
 for(const j of [-1,1]){
  const a=j*12
  if(warm||laugh)oval(j*21,7,6,3.5,'#ff786199')
  if(glasses){oval(a,-4,11,10,dark);oval(a,-4,8.7,7.7,'#fffdf2')}
  if(laugh||warm||blink||is('sleepy')||is('deadpan')){
   stroke(a-5,-3,a,laugh||warm?-11:is('sleepy')?2:-3,a+5,-3)
  }else{
   if(!glasses)oval(a,-4,shock?10:8,shock?11:9,'#fffdf9')
   const px=a+(by==='Me'?-1.5:1.5),py=sad?0:is('curious')?-6:-4
   oval(px,py,shock?3.1:4.8,shock?4:5.2,dark);oval(px+1,py-2,1.45,1.45,'white')
  }
  const tilt=angry?-5:sad||worry?5:is('curious')?j*3:0
  const brow=shock?-21:is('curious')&&j===1?-21:-16
  if(!warm&&!laugh)stroke(a-5*j,brow+2-tilt,a,brow-2,a+5*j,brow+tilt,dark,2.7)
 }
 if(laugh){oval(0,13,12,9,dark);oval(0,17,7,3.6,'#ff797e')}
 else if(shock||is('sleepy'))oval(0,14,shock?6:4,shock?8:4,dark)
 else if(worry)stroke(-9,15,-5,7,0,14),stroke(0,14,5,8,9,15)
 else stroke(-9,13,0,sad||angry?3:is('deadpan')?13:is('curious')?16:24,9,13)
 if(by==='FutureMe'){
  for(const j of [-1,1])stroke(0,8,5*j,12,14*j,8,'#fffbea',5)
 }
 if(sad||worry){
  const a=sad?-19:24,b=sad?6+(active?Math.min(12,t*10):8):-19
  oval(a,b,4,6,'#59b9ff');oval(a-1,b-2,1.5,2,'white')
 }
 if(angry||shock||is('sleepy')||warm&&by==='Heart'){
  c.font='900 23px Arial';c.fillStyle=angry?'#ff655e':warm?'#ff7fa9':'#fff4bc';c.textAlign='center'
  c.fillText(angry?'!!':shock?'!':warm?'♥':'z',by==='Me'?33:-33,-21)
 }
 c.restore()
}
