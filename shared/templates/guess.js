export const levels = ['Dễ', 'Trung bình', 'Khó', 'Cực khó'];
export const englishLevels = ['Easy', 'Medium', 'Hard', 'Impossible'];
export const guessHeader = 'dap_an;do_kho;loi_doc_cau_hoi;loi_doc_dap_an';
export const guessCsv = '\ufeff' + guessHeader + '\nQuả táo;1;;Đó là quả táo!\nQuả lựu;2;;\nQuả măng cụt;3;;\nQuả chay;4;;';

export function parseGuess([header,...rows], make) {
  const cols = header?.map(s=>s.toLowerCase()) ?? [];
  const questions = [], errors = [];
  if (!cols.includes('dap_an') || new Set(cols).size!==cols.length || cols.some(c=>!guessHeader.split(';').includes(c)))
    return {questions, errors:['Hãy dùng mẫu Đoán qua hình ảnh, bắt buộc có cột dap_an.']};
  rows.forEach((row,i)=>{
    const get = key=>row[cols.indexOf(key)] || '';
    const text=get('dap_an'), ask=get('loi_doc_cau_hoi'), say=get('loi_doc_dap_an');
    const value=get('do_kho') || '1';
    const level=Number(value) || [...levels,...englishLevels].findIndex(v=>v.toLowerCase()===value.toLowerCase())%4+1;
    const error = row.length>cols.length ? 'Thừa cột.' : !text || text.length>100 ? 'Đáp án cần 1–100 ký tự.' :
      ![1,2,3,4].includes(level) ? 'Độ khó phải từ 1 đến 4.' :
      Math.max(ask.length,say.length)>400 ? 'Lời đọc quá dài.' : '';
    if (error) errors.push('Dòng '+(i+2)+': '+error);
    else questions.push(make({text,level,ask,say,options:[]}));
  });
  return {questions,errors};
}

export function guessScene(p,{lead,tail,d,speak,sfx},kit) {
  const start=lead+d('ask')+.1, reveal=start+p.think;
  speak('ask',lead);
  for(let i=1;i<=p.think;i++) sfx('tick',reveal-i);
  sfx('ding',reveal);
  speak('answer',reveal+.2);
  return {
    marks:{start,poster:start+.5,reveal},
    end:reveal+Math.max(p.hold,d('answer')+.7)+tail,
    draw(x,t,images={}){
      const {rr,disc,txt,at}=kit(x);
      const done=t>=reveal, navy='#071839', cyan='#6ffff2';
      const rect=(left,top,w,h,r,color)=>{rr(left,top,w,h,r); x.fillStyle=color; x.fill();};
      rect(0,0,1920,1080,0,p.customBg?'#00113638':'#001442bc');
      disc(101,105,69,'#640f48'); disc(101,98,69,'#ff2158');
      txt(String(p.no),101,121,66,{lw:0,max:116});
      txt(p.title,960,144,102,{max:1460,stroke:navy,lw:13});
      if(p.showLevels) (p.english?englishLevels:levels).forEach((label,i)=>{
        const y=240+62*i, active=p.level===i+1;
        if(active){
          rect(-40,y-43,339,59,30,cyan);
          rect(-40,y-39,335,51,26,'#074367');
        }
        txt(label.toUpperCase(),29,y,36,{align:'left',fill:active?cyan:'#e2eaff',lw:active?0:6,max:246});
      });
      const key=done && images.answer?'answer':'question', im=images[key];
      const enter=1-Math.pow(1-Math.min(1,t/.45),3);
      at(960,532+6*Math.sin(t*1.7),.86+.14*enter,.032*Math.sin(t*1.45),()=>{
        if(!im) return txt('?',0,100,320,{fill:cyan});
        const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,k=Math.min(1080/w,535/h);
        const a=w*k,b=h*k;
        if(!p.images[key]?.cutout){
          rect(-a/2-12,-b/2+4,a+24,b+24,14,'#00052b80');
          rect(-a/2-12,-b/2-12,a+24,b+24,14,'#fff');
        }
        x.drawImage(im,-a/2,-b/2,a,b);
      });
      if(done){
        const phase=Math.min(1,(t-reveal)/.35);
        at(960,976,.8+.2*phase+.14*Math.sin(phase*Math.PI),0,()=>{
          txt(p.answer,0,0,118,{fill:'#fff131',stroke:navy,lw:14,max:1490});
        });
      }
      if(p.channel) at(1846,540,1,-Math.PI/2,()=>txt(p.channel,0,0,34,{fill:'#ffffffbb',max:580,lw:0}));
    }
  };
}
