// Original one-shot effects, 48 kHz mono. Each hit is delayed independently.
const sounds={
 send:h=>h(0,390,1700,33,.19)+h(.012,186,550,43,.13),
 reply:h=>h(0,698,-1250,28,.18)+h(.017,354,-700,39,.11),
 nervous:h=>h(0,855,-1440,33,.15)+h(.08,980,-1600,38,.12),
 knock:h=>h(0,221,-410,37,.23,.42)+h(.108,276,-530,46,.17,.42),
 keys:h=>[0,.062,.17,.249,.39,.46].reduce((s,d)=>s+h(d,800+d*980,-4300,115,.14,1.2)+h(d+.014,220,0,60,.09,.4),0),
 erase:h=>h(0,930,-2600,19,.19,.12)+h(.115,370,-980,34,.17,.5),
 swipe:h=>h(0,190,1050,15,.105,.7,.07),
 enter:h=>h(0,152,1480,10,.19,.06)+h(.16,1010,-300,17,.09),
 exit:h=>h(0,630,-1270,9,.2,.06)+h(.245,106,-120,20,.17),
 scan:h=>h(0,900,2700,43,.12)+h(.083,905,2900,47,.11)+h(.166,1230,150,21,.11),
 love:h=>h(0,320,955,17,.16)+h(.124,618,530,10,.14)+h(.126,1244,100,14,.04),
 thud:h=>h(0,147,-510,19,.34,.13)+h(.024,68,-41,7,.24)+h(.008,741,-2300,66,.12,.6),
 spring:h=>h(0,410,-1810,11,.19)+h(.13,235,750,12,.14)+h(.259,393,-780,17,.09),
 scratch:h=>h(0,1120,-4900,14,.16,.35)+h(.103,276,2020,20,.16,.36)+h(.188,596,-1770,20,.14,.26),
 hush:h=>h(0,94,-51,6,.105,.05,.045),
 tick:h=>h(0,1450,-1000,82,.12,.6)+h(.01,366,80,26,.08),
 chair:h=>h(0,205,-176,8,.14,.7,.044)+h(.067,769,-750,9,.052,.08,.06)+h(.34,129,-180,20,.22,.32),
 sparkle:h=>h(0,1054,42,8,.12)+h(.053,2188,-38,11,.055)+h(.135,1532,60,8,.08),
 quiet:()=>0
}
function soundFor(e,key){
 const m=e.items.at(-1)
 const action={'@join':'enter','@leave':'exit','@search':'scan','@delete':'erase','@chat':'swipe','@react':'love','@typing':'keys'}[key]
 if(action)return action
 if(!e.fx)return 'quiet'
 if(e.search||e.focus==='slow')return 'hush'
 if(e.focus==='snap')return 'thud'
 return {Anxiety:'nervous',FutureMe:'knock',Brain:'tick',Heart:'love',Me:'send'}[m?.by]||'reply'
}
function chime(e,i){
 const t=i/48000
 let seed=Math.imul(i+1,0x45d9f3b);seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
 const noise=seed/2147483648
 function hit(delay,hz,sweep,fade,gain,grit=0,attack=.001){
  const u=t-delay
  if(u<0)return 0
  return gain*Math.min(1,u/attack)*Math.exp(-u*fade)*(Math.sin(2*Math.PI*u*(hz+sweep*u))+grit*noise)
 }
 return sounds[e.sound](hit)*Math.min(1,(38400-i)/2400)
}
