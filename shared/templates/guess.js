import codes from '../emoji-codes.json' with {type:'json'};

// File names from @twemoji/svg. Preserve variation selectors in joined sequences.
const icons=new Set(codes);
export function emojiRef(value=''){
  const glyph=value.trim();
  const code=Array.from(glyph.includes('‍')?glyph:glyph.replaceAll('️',''),c=>c.codePointAt(0).toString(16)).join('-');
  return icons.has(code)?{file:code+'.svg',emoji:true,cutout:true}:null;
}
export const emojiSamples=[['Voi','🐘'],['Cá ngựa','🐟','🐴'],['Xe đạp điện','🚲','🔋','⚡'],['Đầu voi đuôi chuột','👤','🐘','🔚','🐭']];
export const levels = ['Dễ', 'Trung bình', 'Khó', 'Cực khó'];
export const englishLevels = ['Easy', 'Medium', 'Hard', 'Impossible'];
export const clueSlots = ['image','image2','image3','image4'];
export const guessDefaults = {title:'Đoán quốc kỳ',showLevels:true,english:false,separator:'',tiles:'off',spaces:true,stagger:true,flip:true,hint:'none'};
export const guessFields = () => ({count:1,keywords:['','','',''],image2:null,image3:null,image4:null});
export const videoHeader='dap_an;do_kho;video_goi_y;loi_doc_cau_hoi;loi_doc_dap_an';
export const videoCsv='\ufeff'+videoHeader+'\nVoi;1;elephant drinking water with trunk;Đây là con vật nào?;Đó là con voi!\nCá ngựa;3;seahorse swimming underwater;Bạn nhận ra sinh vật này không?;Đây là cá ngựa!';
export const guessHeader = 'dap_an;do_kho;hinh_1;hinh_2;hinh_3;hinh_4;loi_doc_cau_hoi;loi_doc_dap_an';
export const emojiHeader=guessHeader.replaceAll('hinh_','emoji_');
export const emojiCsv='\ufeff'+emojiHeader+'\n'+emojiSamples.map(([answer,...icons],i)=>[answer,i+1,...icons,...Array(4-icons.length).fill(''),'Bạn đoán ra chưa?',answer+'!'].join(';')).join('\n');
export const guessCsv = '\ufeff' + guessHeader + '\nQuả táo;1;Quả táo;;;;;Đó là quả táo!\nCá ngựa;2;Con cá;Con ngựa;;;;\nXe đạp điện;3;Chiếc xe;Bàn chân đạp;Tia điện;;;\nĐầu voi đuôi chuột;4;Cái đầu;Con voi;Cái đuôi;Con chuột;;';

export const wordHeader=guessHeader.replace('do_kho;', 'do_kho;vi_tri_goi_y;');
export const wordCsv='\ufeff'+wordHeader+'\nQuả táo;1;1 4 6;Quả táo;;;;;Đó là quả táo!\nCá ngựa;2;1 3;Con cá;Con ngựa;;;;\nXe đạp điện;3;4;Chiếc xe;Bàn chân đạp;Tia điện;;;\nĐầu voi đuôi chuột;4;0;Cái đầu;Con voi;Cái đuôi;Con chuột;;';

// Positions count tiles, not word gaps, even if the display hides spaces.
export const tileLetters=text=>Array.from(text.normalize('NFC').toUpperCase().replace(/\s+/g,''));
export function validPositions(text,positions) {
  const n=tileLetters(text).length;
  return [...new Set(Array.isArray(positions)?positions:[])].filter(i=>Number.isInteger(i)&&i>0&&i<=n)
    .sort((a,b)=>a-b).slice(0,Math.max(0,n-1));
}

export function parseGuess([header,...rows], make, word=false, video=false, emoji=false) {
  const cols = header?.map(s=>s.toLowerCase()) ?? [];
  const questions = [], errors = [];
  if(emoji){
    if(!cols.includes('emoji_1') || cols.some(c=>!emojiHeader.split(';').includes(c))) return {questions,errors:['Hãy dùng mẫu emoji_1 đến emoji_4.']};
    cols.forEach((c,i)=>{cols[i]=c.replace('emoji_','hinh_');});
  }
  if(video && (!cols.includes('dap_an') || cols.some(c=>!videoHeader.split(';').includes(c)) || new Set(cols).size!==cols.length))
    return {questions,errors:['Hãy dùng mẫu Nhìn video đoán đáp án, bắt buộc có cột dap_an.']};
  if (word && !cols.includes('vi_tri_goi_y'))
    return {questions,errors:['Mẫu Đoán ô chữ cần cột vi_tri_goi_y. Ghi 0 để ẩn hết.']};
  if (!cols.includes('dap_an') || new Set(cols).size!==cols.length || cols.some(c=>!(video?videoHeader:word?wordHeader:guessHeader).split(';').includes(c)))
    return {questions, errors:[word?'Kiểm tra tên cột theo mẫu Đoán ô chữ, bắt buộc có dap_an và vi_tri_goi_y.':'Hãy dùng mẫu Đoán qua hình ảnh, bắt buộc có cột dap_an.']};
  rows.forEach((row,i)=>{
    const get = key=>row[cols.indexOf(key)] || '';
    const text=get('dap_an'), ask=get('loi_doc_cau_hoi'), say=get('loi_doc_dap_an');
    const raw=get('vi_tri_goi_y');
    const positions=!raw || raw==='0'?[]:raw.split(/[,\s]+/).map(Number);
    if(word && positions.length!==validPositions(text,positions).length){
      errors.push('Dòng '+(i+2)+': Vị trí gợi ý phải từ 1, không tính khoảng trắng, không trùng và phải để ít nhất một ô trống. Ghi 0 để ẩn hết.');
      return;
    }
    const keywords=clueSlots.map((_,j)=>get('hinh_'+(j+1)));
    if(video) keywords[0]=get('video_goi_y');
    const count=Math.max(1,keywords.findLastIndex(Boolean)+1);
    if(emoji && keywords.slice(0,count).some(v=>!emojiRef(v))){
      errors.push('Dòng '+(i+2)+': Điền liên tiếp từ emoji_1, mỗi ô đúng một emoji được hỗ trợ.');
      return;
    }
    if (keywords.some(v=>v.length>120) || (count>1 && keywords.slice(0,count).some(v=>!v))) {
      errors.push('Dòng '+(i+2)+': Điền hình liên tiếp từ hinh_1, tối đa 120 ký tự mỗi hình.');
      return;
    }
    const value=get('do_kho') || '1';
    const level=Number(value) || [...levels,...englishLevels].findIndex(v=>v.toLowerCase()===value.toLowerCase())%4+1;
    const error = row.length>cols.length ? 'Thừa cột.' : !text || text.length>100 ? 'Đáp án cần 1–100 ký tự.' :
      ![1,2,3,4].includes(level) ? 'Độ khó phải từ 1 đến 4.' :
      Math.max(ask.length,say.length)>400 ? 'Lời đọc quá dài.' : '';
    if (error) errors.push('Dòng '+(i+2)+': '+error);
    else questions.push(make({...guessFields(),...(video?{clip:null}:{}),...(word?{positions:validPositions(text,positions)}:{}),text,level,ask,say,options:[],count,keywords},i));
  });
  return {questions,errors};
}

// Choose once from the answer, never from the frame clock: preview and export agree.
export function letterPlan(p) {
  const letters=Array.from(p.answer.normalize('NFC').toUpperCase()).filter(c=>p.spaces || c!==' ');
  const indexes=letters.flatMap((c,i)=>c===' '?[]:[i]);
  const seed=letters.reduce((v,c)=>(v*31+c.codePointAt(0))>>>0,p.no);
  const hint=indexes.length<2 || p.hint==='none' ? -1 : indexes[p.hint==='first'?0:seed%indexes.length];
  const given=Array.isArray(p.positions)?validPositions(p.answer,p.positions).map(n=>indexes[n-1]):[hint];
  return {letters,hint,given};
}

export function guessScene(p,{lead,tail,d,speak,sfx},kit) {
  const tiles=p.tiles==='on' || (p.tiles==='auto' && p.count>1);
  const {letters,given:shown}=letterPlan(p);
  const delay=p.stagger && p.count>1 ? .24 : 0;
  const start=Math.max(lead+d('ask')+.1,delay*(p.count-1)+.4), reveal=start+p.think;
  const flip=tiles && p.flip ? Math.min(1.4,.22+letters.length*.075) : 0;
  speak('ask',lead);
  for(let i=1;i<=p.think;i++) sfx('tick',reveal-i);
  sfx('ding',reveal);
  speak('answer',reveal+.2);
  return {
    marks:{start,poster:start+.5,reveal,complete:reveal+flip+.4},
    end:reveal+Math.max(p.hold+flip,d('answer')+.7)+tail,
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
      // A transparent window exposes the synchronized video underneath the canvas.
      const showClip=p.clip && !(done && images.answer);
      if(showClip){
        rect(374,200,1172,668,34,'white');
        x.save(); rr(384,210,1152,648,24); x.clip(); x.clearRect(384,210,1152,648); x.restore();
      }
      const keys=showClip?[]:done && images.answer ? ['answer'] : clueSlots.slice(0,p.count);
      const separator=p.separator==='+'?'':p.separator;
      const count=keys.length, gap=separator?108:48;
      const total=count===1?1080:p.showLevels?1370:1660;
      const width=count?(total-gap*(count-1))/count:0;
      const height=tiles?408:535, center=tiles?451:532;
      // Keep portrait and square clues close together when height limits their width.
      const widths=keys.map(key=>{
        const im=images[key];
        return !im || separator ? width : Math.min(width,height*(im.naturalWidth||im.width)/(im.naturalHeight||im.height));
      });
      let left=960-(widths.reduce((sum,w)=>sum+w,0)+gap*(count-1))/2;
      keys.forEach((key,i)=>{
        const cx=left+widths[i]/2;
        left+=widths[i]+gap;
        const phase=Math.min(1,Math.max(0,(t-delay*i)/.38));
        const enter=1-(1-phase)**3;
        if(i && separator) at(cx-(width+gap)/2,center,enter,0,()=>{
          disc(0,0,34,'#172758'); txt(separator,0,17,50,{fill:cyan,lw:0,max:53});
        });
        const angle=t*1.45+i*1.7;
        at(cx,center+6*Math.sin(angle),count===1?.86+.14*enter:enter,.026*Math.sin(angle),()=>{
          const im=images[key];
          if(!im){
            rect(-width/2,-height*.38,width,height*.76,28,'#162f60');
            txt('?',0,52,156,{fill:cyan});
            return;
          }
          const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,k=Math.min(width/w,height/h);
          const a=w*k,b=h*k;
          if(!p.images[key]?.cutout){
            rect(-a/2-12,-b/2+4,a+24,b+24,14,'#00052b80');
            rect(-a/2-12,-b/2-12,a+24,b+24,14,'#fff');
          }
          x.drawImage(im,-a/2,-b/2,a,b);
        });
      });
      if(tiles && letters.length){
        const step=Math.min(89,1560/letters.length);
        letters.forEach((c,i)=>{
          if(c===' ') return;
          const phase=flip ? Math.max(0,Math.min(1,(t-reveal-(flip-.22)*i/Math.max(1,letters.length-1))/.22)) : Number(done);
          const given=shown.includes(i), visible=given || phase>=.5;
          x.save();
          x.translate(960+(i-(letters.length-1)/2)*step,794);
          x.scale(step/90,step/90*(given?1:Math.max(.01,Math.abs(Math.cos(phase*Math.PI)))));
          rect(-40,-47,80,104,15,'#03133888');
          rect(-40,-52,80,104,15,visible?(given?cyan:'#ffe85c'):'#f5f9ff');
          if(visible) txt(c,0,21,58,{fill:navy,lw:0,max:70});
          else rect(-19,24,38,6,3,'#9aafd1');
          x.restore();
        });
      }
      if(done && !tiles){
        const phase=Math.min(1,(t-reveal)/.35);
        at(960,976,.8+.2*phase+.14*Math.sin(phase*Math.PI),0,()=>{
          txt(p.answer,0,0,118,{fill:'#fff131',stroke:navy,lw:14,max:1490});
        });
      }
      if(p.channel) at(1846,540,1,-Math.PI/2,()=>txt(p.channel,0,0,34,{fill:'#ffffffbb',max:580,lw:0}));
    }
  };
}
