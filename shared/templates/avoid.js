export const avoidHeader = 'cau_hoi;dap_an;loi_doc_cau_hoi;loi_doc_dap_an';
export const avoidSamples = [
  ['Burger, taco hay pizza?', 'Pizza', 'Bánh bơ gơ, ta cô hay pi da?', 'Mình chọn pi da!'],
  ['Kể tên một loại trái cây màu đỏ.', 'Táo', '', 'Mình chọn táo. Bạn có trùng không?'],
  ['Bạn thích đi biển hay leo núi?', 'Leo núi', '', 'Mình chọn leo núi!'],
  ['Chọn một số từ một đến ba.', 'Số 2', '', 'Mình chọn số hai!'],
];
export const avoidCsv = '\ufeff'+[avoidHeader,...avoidSamples.map(row=>row.join(';'))].join('\n');

export function parseAvoid([header,...rows], make) {
  const cols=header?.map(s=>s.toLowerCase()) ?? [], questions=[], errors=[];
  if (!cols.includes('cau_hoi') || !cols.includes('dap_an') || new Set(cols).size!==cols.length ||
      cols.some(c=>!avoidHeader.split(';').includes(c)))
    return {questions,errors:['Dùng mẫu Đừng nói trùng tôi với hai cột bắt buộc: cau_hoi và dap_an.']};
  rows.forEach((row,i)=>{
    const get=key=>row[cols.indexOf(key)] || '';
    const text=get('cau_hoi'), avoid=get('dap_an'), ask=get('loi_doc_cau_hoi'), say=get('loi_doc_dap_an');
    const error=row.length>cols.length?'Thừa cột.':!text?'Thiếu câu hỏi.':!avoid?'Thiếu lựa chọn của người dẫn.':
      text.length>200 || avoid.length>100 || ask.length>400 || say.length>400?'Nội dung quá dài.':'';
    if(error) errors.push('Dòng '+(i+2)+': '+error);
    else questions.push(make({text,avoid,ask,say,options:[]},i));
  });
  return {questions,errors};
}

export function avoidScene(p,{lead,tail,d,speak,sfx},kit) {
  const start=lead+d('ask')+.15, reveal=start+p.think;
  speak('ask',lead);
  for(let i=1;i<=p.think;i++) sfx('tick',reveal-i);
  sfx('ding',reveal);
  speak('answer',reveal+.22);
  return {
    marks:{start,reveal,poster:start+.45},
    end:reveal+Math.max(p.hold,d('answer')+.85)+tail,
    draw(x,t,images={}){
      const {rr,txt,at,headline}=kit(x), done=t>=reveal, navy='#120f38', gold='#ffed35';
      const phase=Math.min(1,Math.max(0,(t-reveal)/.42));
      const box=(a,b,w,h,r,color)=>{rr(a,b,w,h,r);x.fillStyle=color;x.fill();};
      if(!p.customBg){
        x.save();
        x.translate(960,500);
        x.rotate(.05*t);
        x.fillStyle='hsl('+((p.hue+331)%360)+',100%,35%)'; x.fillRect(-1300,-1300,2600,2600);
        x.fillStyle='#00163019';
        for(let i=0;i<14;i++){
          x.rotate(Math.PI/7);
          x.beginPath(); x.moveTo(0,0); x.arc(0,0,1250,0,Math.PI/14); x.fill();
        }
        x.restore();
      }
      at(109,100,1,.05*Math.sin(t*3),()=>{
        x.beginPath();
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5,r=i%2?56:92;
          x.lineTo(r*Math.sin(a),-r*Math.cos(a));
        }
        x.closePath(); x.lineJoin='round'; x.lineWidth=10;x.strokeStyle='white';x.stroke();
        x.fillStyle='#7324c5'; x.fill(); txt(String(p.no),0,17,50,{max:91,lw:8});
      });
      txt(p.title,960,127,86,{max:1420,lw:11,stroke:'#064835'});
      if(p.channel) for(const side of [-1,1]) at(960+side*869,533,1,side*Math.PI/2,()=>{
        txt(p.channel,0,0,35,{max:550,fill:'#ffffffae',lw:0});
      });

      const gradient=x.createLinearGradient(350,200,1570,780);
      gradient.addColorStop(0,'#0789ee'); gradient.addColorStop(.48,'#8433da'); gradient.addColorStop(1,'#ef4423');
      box(335,204,1250,606,84,'#00224555');
      box(335,186,1250,606,84,'#fff');
      x.save();
      box(349,200,1222,578,70,gradient); x.clip();
      if(!done){
        at(960,459,1-.14*Math.pow(1-Math.min(1,t/.4),3),0,()=>{
          x.scale(1.25,1.25);
          headline(p.text,0,868,-120);
        });
      } else if(images.answer){
        const im=images.answer,w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
        const fit=p.images.answer.cutout || p.fit==='contain';
        const scale=fit?Math.min(1160/w,490/h):Math.max(1222/w,578/h);
        at(960,fit?458:489,1+.1*(1-phase)**2,0,()=>x.drawImage(im,-w*scale/2,-h*scale/2,w*scale,h*scale));
      } else {
        at(960,458,.88+.12*phase,0,()=>txt(p.answer,0,48,144,{max:1080,lw:15}));
      }
      x.restore();


      at(960,786,1+.075*Math.sin(phase*Math.PI),0,()=>{
        box(-438,-65,876,145,73,'#00183f66');
        box(-438,-72,876,144,72,done?gold:'#fff');
        box(-429,-63,858,126,63,done?navy:gold);
        txt(done?(images.answer?p.answer:p.caption):'?',0,27,78,{max:755,fill:done?gold:navy,lw:0});
      });
    }
  };
}
