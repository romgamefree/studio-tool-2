export function popularInput(p, q, options) {
  const rows = options.map((label,i)=>({label,score:q.scores[i]})).sort((a,b)=>b.score-a.score);
  const en = p.voice.lang.startsWith('en');
  const say = { ask: q.ask.trim() || q.text.trim() };
  if (p.timing.readOptions) rows.forEach(({label,score},i)=>{
    say['row'+i] = p.board.readScores ? label+', '+score+(en ? ' points.' : ' điểm.') : label;
  });
  return { kind:'popular', rows, en, board:p.board, say };
}

export function popularScene(p,{lead,tail,d,speak,sfx},kit) {
  const {rows,board:b,en} = p;
  const start = lead+d('ask')+.2, reveal=start+p.think;
  speak('ask',lead);
  for(let i=1;i<=p.think;i++) sfx('tick',reveal-i);
  const times=[];
  let next=reveal+.25;
  for(let j=0;j<rows.length;j++){
    const i=b.reverse ? rows.length-1-j : j, key='row'+i;
    times[i]=next;
    if(b.sound) sfx(i===0?'ding':'pop',next+b.flip/2);
    speak(key,next+b.flip/2);
    next+=Math.max(b.gap,b.flip+.1,b.flip/2+d(key)+.22);
  }
  const complete=Math.max(...times)+b.flip;
  return {
    end: Math.max(complete+p.hold,next)+tail,
    marks:{start,poster:start+.6,reveal,complete},
    draw(x,t){
      const {rr,txt,disc,pill,headline}=kit(x);
      const box=(cx,cy,w,h,r,top,bottom,edge)=>{
        const g=x.createLinearGradient(0,cy-h/2,0,cy+h/2);
        g.addColorStop(0,top); g.addColorStop(1,bottom);
        rr(cx-w/2,cy-h/2+10,w,h,r); x.fillStyle='#120d4966'; x.fill();
        rr(cx-w/2,cy-h/2,w,h,r); x.fillStyle=g; x.fill();
        x.lineWidth=7; x.strokeStyle=edge; x.stroke();
      };
      const gold='#ffdf62', navy='#12104e', mint='#50ffcd';
      const open=t>=reveal;
      box(960,107,1740,136,68,'#2b2584',navy,'#fff');
      disc(163,107,54,gold);
      txt(String(p.no),163,127,54,{lw:0,fill:navy,max:85});
      txt(b.title,985,132,72,{max:1440,lw:0,fill:gold});
      if(!open){

        x.save();
        x.translate(960,510);
        const scale=1-.14*Math.pow(Math.max(0,1-t/.45),3);
        x.scale(scale,scale); x.translate(-960,-510);
        box(960,500,1490,492,80,'#181465','#1849c6',gold);
        headline(p.text,960,1340,390);
        pill(960,745,520,106,'#7b32d9',rows.length+(en?' ANSWERS':' ĐÁP ÁN'),54);
        x.restore();

      } else {
        const slots=Math.max(b.slots,rows.length), n=Math.ceil(slots/2);
        for(let i=0;i<slots;i++){
          const row=rows[i], phase=row?Math.min(1,Math.max(0,(t-times[i])/b.flip)):0;
          const face=phase>=.5, winner=face && i===0;
          x.save();
          x.translate(i<n?520:1400,575+(i%n-(n-1)/2)*190);
          x.scale(1,Math.max(.01,Math.abs(Math.cos(Math.PI*phase))));
          box(0,0,830,156,36,face?'#2246bc':'#393e98',navy,winner?gold:'#c0e4ff');
          if(face){
            disc(-345,0,43,winner?gold:'#c0e4ff');
            txt(String(i+1),-345,16,43,{lw:0,fill:navy});
            txt(row.label.toUpperCase(),-26,21,58,{max:520,lw:0});
            box(330,0,130,116,24,winner?'#fff395':mint,winner?'#ffc136':'#24cec5',navy);
            txt(String(row.score),330,22,62,{max:110,lw:0,fill:navy});
          } else txt(row?'?':'•',0,25,76,{lw:0,fill:'#92aeff'});
          x.restore();
        }
      }
      if(b.simulated) txt(en?'SIMULATED SCORES':'ĐIỂM MÔ PHỎNG',960,1033,30,{lw:8});
    }
  };
}
