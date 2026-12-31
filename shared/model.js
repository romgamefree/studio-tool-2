import { layouts, gridDefaults, gridIcons, gridLimits } from './thumbnail.js';
import { progressDefaults, progressStyles, markers } from './progress.js';
import { parseAvoid, avoidSamples } from './templates/avoid.js';
import { emojiRef, emojiSamples, parseGuess, guessDefaults, guessFields, clueSlots, validPositions } from './templates/guess.js';
import { samples, sampleScores, parsePopular, scoreError, promptErrors, factColumns } from './templates/registry.js';
// Project model shared by the browser, the server and the tests. No DOM or Node APIs here.

/** Hue offsets applied to the background video; question i uses PALETTE[i % length]. */
export const PALETTE = [190, 0, 130, 290, 235, 50];
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;
export const MAX_QUESTIONS = 500;
export const LETTERS = 'ABCD';
export const THUMB_TEMPLATES = ['Thử thách', 'Câu hỏi mẫu', 'Dấu hỏi lớn', ...Array.from({length:6},(_,i)=>layouts[i+3]?.name??null)];

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export const factDefaults = () => ({mode:'off',text:'',seconds:6,read:false,count:3,videoQuery:'',imageQueries:Array(5).fill(''),slides:Array(5).fill(null),video:null});
export const newQuestion = (q = {}) => ({ id: uid(), fact:factDefaults(), text: '', options: ['', '', ''], answer: 0, image: null, answerImage: null, ask: '', say: '', ...q });

const SAMPLES = [
  ['Thủ đô của Việt Nam là thành phố nào?', ['Huế', 'Hà Nội', 'Đà Nẵng'], 1, ''],
  ['Hành tinh nào gần Mặt Trời nhất?', ['Sao Kim', 'Sao Hỏa', 'Sao Thủy'], 2, ''],
  ['Con vật nào không đẻ trứng?', ['Gà mái', 'Cá heo', 'Rùa biển'], 1, ''],
  ['Một năm có bao nhiêu tháng?', ['Mười', 'Mười một', 'Mười hai'], 2, 'Có mười hai tháng.'],
];

const CHANNEL = 'TÊN KÊNH';

const classicProject = (name = 'Video đố vui') => ({
  template: 'classic',
  name,
  rev: 0,
  channel: { name: CHANNEL, logo: null },
  voice: { id: '', lang: 'vi-VN', rate: 1 },
  timing: { think: 10, hold: 4.5, readOptions: true },
  media: { background: null, transition: null, music: null, musicVolume: 0.25 },
  palette: [...PALETTE],
  intro: {
    on: true, line1: 'ĐỐ VUI', line2: 'KIẾN THỨC',
    pills: ['{s} GIÂY MỖI CÂU', '+1 ĐIỂM MỖI CÂU ĐÚNG', '{n} CÂU HỎI'],
    say1: 'Chào mừng bạn đến với chương trình đố vui kiến thức!',
    say2: 'Mỗi câu có {s} giây suy nghĩ. Trả lời đúng, bạn được một điểm. Bắt đầu nào!',
  },
  rank: {
    on: true, title: 'BẠN ĐẠT BẬC NÀO?', tiers: ['MẦM NON KIẾN THỨC', 'HỌC TRÒ CHĂM CHỈ', 'BẬC THẦY ĐỐ VUI'],
    footer: 'Bình luận số câu đúng của bạn!', say: 'Bạn trả lời đúng được mấy câu? Hãy bình luận điểm số của bạn nhé!',
  },
  outro: { on: true, title: 'XEM TIẾP NHÉ!', button: 'ĐĂNG KÝ', say: 'Đừng quên đăng ký kênh, và xem tiếp video khác nhé. Hẹn gặp lại bạn!', seconds: 12 },
  thumb: { template: 0, line1: 'BẠN ĐÚNG', line2: 'MẤY CÂU?', badge: '{s} GIÂY / CÂU', hue: 190, question: 0, image: null, grid:{...gridDefaults}, slots:Array(28).fill(null), labels:['',''], join:'HOẶC', odd:13 },
  questions: SAMPLES.map(([text, options, answer, say]) => newQuestion({ text, options, answer, say })),
});

export function defaultProject(name, template) {
  const p = classicProject(name);
  p.progress=progressDefaults(template ?? 'classic');
  if (template === 'avoid') {
    p.template='avoid';
    p.avoid={title:'ĐỪNG NÓI TRÙNG TÔI',caption:'BẠN CÓ TRÙNG KHÔNG?',fit:'cover'};
    p.questions=avoidSamples.map(([text,avoid,ask,say])=>newQuestion({text,avoid,ask,say,options:[]}));
    p.timing.think=5;
    Object.assign(p.progress,{marker:'star',style:'stripes',color:'#41d6fa',seconds:false});
    p.intro={on:true,line1:'ĐỪNG NÓI',line2:'TRÙNG TÔI',pills:['{s} GIÂY MỖI CÂU','KHÁC TÔI +1 ĐIỂM','{n} CÂU HỎI'],
      say1:'Bạn có thể tránh nói trùng với mình không?',say2:'Bạn có {s} giây để trả lời. Mỗi lần chọn khác mình, bạn được một điểm!'};
    Object.assign(p.rank,{tiers:['HỢP GU','CÓ CHÍNH KIẾN','KHÔNG ĐỤNG HÀNG'],footer:'Bình luận số lần bạn chọn khác mình!',say:'Bạn chọn khác mình được mấy lần? Bình luận điểm của bạn nhé!'});
    Object.assign(p.thumb,{template:2,line1:'ĐỪNG NÓI',line2:'TRÙNG TÔI'});
    return p;
  }
  if (template === 'guess' || template === 'word' || template==='video' || template==='emoji') {
    p.template=template;
    p.guess={...guessDefaults};
    p.questions=[1,2,3,4].map(level=>newQuestion({...guessFields(),level,options:[]}));
    p.timing.think=6;
    p.intro.line1='NHÌN HÌNH'; p.intro.line2='ĐOÁN TÊN';
    if(template==='emoji'){
      p.guess.title='Nhìn emoji đoán đáp án';
      emojiSamples.forEach(([text,...icons],i)=>Object.assign(p.questions[i],{text,count:icons.length,keywords:[...icons,...Array(4-icons.length).fill('')]}));
      Object.assign(p.intro,{line1:'NHÌN EMOJI',line2:'ĐOÁN ĐÁP ÁN',say1:'Ghép các biểu tượng và đoán đáp án trước khi hết giờ nhé!'});
      Object.assign(p.thumb,{line1:'NHÌN EMOJI',line2:'ĐOÁN ĐÁP ÁN',template:3});
      return p;
    }
    if(template==='video'){
      p.guess.title='Nhìn video đoán đáp án';
      p.questions.forEach(q=>{q.clip=null;});
      Object.assign(p.intro,{line1:'NHÌN VIDEO',line2:'ĐOÁN ĐÁP ÁN',say1:'Quan sát từng đoạn video và đoán đáp án trước khi hết giờ nhé!'});
      Object.assign(p.thumb,{line1:'NHÌN VIDEO',line2:'ĐOÁN ĐÁP ÁN',template:2});
      return p;
    }
    if(template==='word'){
      Object.assign(p.guess,{title:'Đoán ô chữ',tiles:'on'});
      p.questions.forEach(q=>{q.positions=[];});
      p.intro.line2='ĐOÁN Ô CHỮ';
      p.intro.say1='Nhìn hình và đoán từ còn thiếu. Bạn có thể đoán ra trước khi hết giờ không?';
      Object.assign(p.thumb,{line1:'NHÌN HÌNH',line2:'ĐOÁN Ô CHỮ',template:2});
      return p;
    }
    p.intro.say1='Bạn có nhận ra những hình ảnh sau đây không?';
    Object.assign(p.thumb,{line1:'NHÌN HÌNH',line2:'ĐOÁN TÊN',template:2});
    return p;
  }
  if (template !== 'popular') return p;
  p.template = template;
  p.board = { title: 'ĐOÁN ĐÁP ÁN PHỔ BIẾN NHẤT', gap: 1.5, flip: .4, reverse: false, readScores: false, simulated: true, slots: 8, sound: true };
  p.questions = samples.map(([text,...options])=>newQuestion({text,options,scores:[...sampleScores]}));
  p.intro = { on:true, line1:'ĐOÁN ĐÁP ÁN', line2:'PHỔ BIẾN NHẤT', pills:['{s} GIÂY MỖI CÂU','100 ĐIỂM MỖI CÂU','{n} CÂU HỎI'], say1:'Bạn có đoán được những đáp án phổ biến nhất không?', say2:'Bạn có {s} giây. Hãy cộng điểm của các đáp án bạn đoán trúng!' };
  p.rank.footer='Bình luận tổng điểm của bạn!';
  p.rank.say='Bạn được bao nhiêu điểm? Bình luận bên dưới nhé!';
  Object.assign(p.thumb,{line1:'ĐOÁN ĐÁP ÁN',line2:'PHỔ BIẾN NHẤT',template:2});
  return p;
}

// ---------- normalising untrusted input ----------
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = (v, max, d = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d).normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max);
const num = (v, lo, hi, d) => (v === null || v === '' || !Number.isFinite(+v) ? d : Math.min(hi, Math.max(lo, +v)));
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const image = v => (/^(img|logo)-[a-f0-9]{12}\.(png|jpg|webp)$/.test(obj(v).file) ? { file: v.file, cutout: !!v.cutout } : null);
const warnings = v => (Array.isArray(v) ? v.slice(0, 5).map(w => str(w, 300)) : []);

export function normalizeProject(raw) {
  const r = obj(raw), popular = r.template === 'popular', d = defaultProject(undefined,r.template), board = obj(r.board), guess = obj(r.guess), avoid = obj(r.avoid);
  const bar=obj(r.progress), defaults=d.progress;
  const color=(key)=>typeof bar[key]==='string' && /^#[0-9a-f]{6}$/i.test(bar[key]) ? bar[key] : defaults[key];
  const ch = obj(r.channel), vo = obj(r.voice), ti = obj(r.timing), me = obj(r.media), i = obj(r.intro), k = obj(r.rank), o = obj(r.outro), th = obj(r.thumb);
  // Merge old odd-one-out and speaker thumbnails without changing saved IDs 7 and 8.
  const oldTemplate=Math.round(num(th.template,0,THUMB_TEMPLATES.length-1,0));
  const g=obj(th.grid), legacyOdd=oldTemplate===4, legacySound=oldTemplate===6;
  const cols=Math.round(num(g.cols,1,gridLimits.cols,legacyOdd?8:legacySound?4:7));
  const rows=Math.round(num(g.rows,1,gridLimits.rows,legacyOdd?3:legacySound?2:4));
  const grid={cols,rows,findOdd:legacyOdd||bool(g.findOdd,false),cover:legacySound||bool(g.cover,false),
    icon:legacySound?'speaker':typeof g.icon==='string'&&Object.hasOwn(gridIcons,g.icon)?g.icon:'none',
    symbol:str(g.symbol,8,gridDefaults.symbol),iconImage:image(g.iconImage)};
  const list = (v, def, n, max) => Array.from({ length: n }, (_, j) => str(Array.isArray(v) ? v[j] : undefined, max, Array.isArray(v) ? '' : def[j]));
  const bg = obj(me.background), tr = obj(me.transition), mu = obj(me.music);
  const questions = (Array.isArray(r.questions) ? r.questions : []).slice(0, MAX_QUESTIONS).map(q0 => {
    const q = obj(q0), options = (Array.isArray(q.options) ? q.options : []).slice(0, popular ? 8 : MAX_OPTIONS).map(s => str(s, 80));
    const f=obj(q.fact), video=obj(f.video);
    const fact={
      mode:['video','slides'].includes(f.mode)?f.mode:'off', text:str(f.text,160),
      seconds:num(f.seconds,4,7,6),read:bool(f.read,false),count:Math.round(num(f.count,3,5,3)),
      videoQuery:str(f.videoQuery,120),imageQueries:list(f.imageQueries,Array(5).fill(''),5,120),
      slides:Array.from({length:5},(_,i)=>image(f.slides?.[i])),
      video:/^fact-[a-f0-9]{12}\.mp4$/.test(video.file)?{file:video.file,name:str(video.name,160)}:null
    };
    if (d.avoid) return newQuestion({fact,
      id: typeof q.id==='string' && /^[a-z0-9]{4,40}$/.test(q.id) ? q.id : uid(),
      text:str(q.text,200),avoid:str(q.avoid,100),options:[],ask:str(q.ask,400),say:str(q.say,400),answerImage:image(q.answerImage)
    });
    if (d.guess) return newQuestion({fact,
      id: typeof q.id==='string' && /^[a-z0-9]{4,40}$/.test(q.id) ? q.id : uid(),
      ...(d.template==='word'?{positions:validPositions(str(q.text,100),q.positions)}:{}),
      ...(d.template==='video'?{clip:/^clue-[a-f0-9]{12}\.mp4$/.test(q.clip?.file)?{file:q.clip.file,name:str(q.clip.name,160)}:null}:{}),
      count:d.template==='video'?1:Math.round(num(q.count,1,4,1)), keywords:list(q.keywords,guessFields().keywords,4,120),
      image2:image(q.image2),image3:image(q.image3),image4:image(q.image4),
      text:str(q.text,100), level:Math.round(num(q.level,1,4,1)), options:[],
      image:image(q.image), answerImage:image(q.answerImage), ask:str(q.ask,400), say:str(q.say,400)
    });
    while (options.length < (popular ? 3 : MIN_OPTIONS)) options.push('');
    return {
      fact, ...(popular ? { scores: options.map((_,j)=>num(q.scores?.[j],0,100,0)) } : {}),
      id: typeof q.id === 'string' && /^[a-z0-9]{4,40}$/.test(q.id) ? q.id : uid(), text: str(q.text, 200), options, answer: Math.round(num(q.answer, 0, options.length - 1, 0)),
      image: image(q.image), answerImage: image(q.answerImage), ask: str(q.ask, 400), say: str(q.say, 400),
    };
  });
  const seen = new Set();
  for (const q of questions) { if (seen.has(q.id)) q.id = uid(); seen.add(q.id); }
  const palette = (Array.isArray(r.palette) ? r.palette : d.palette).slice(0, 12).map(h => Math.round(num(h, 0, 359, 0)));
  return {
    template: d.template,
    progress:{
      style:typeof bar.style==='string' && Object.hasOwn(progressStyles,bar.style)?bar.style:defaults.style,
      marker:typeof bar.marker==='string' && Object.hasOwn(markers,bar.marker)?bar.marker:defaults.marker,
      size:num(bar.size,28,70,defaults.size), seconds:bool(bar.seconds,defaults.seconds),
      color:color('color'), warning:color('warning'), image:image(bar.image),
    },
    ...(d.avoid ? {avoid:{title:str(avoid.title,100,d.avoid.title),caption:str(avoid.caption,100,d.avoid.caption),
      fit:avoid.fit==='contain'?'contain':'cover'}} : {}),
    ...(d.guess ? {guess:{title:str(guess.title,100,d.guess.title),showLevels:bool(guess.showLevels,true),english:bool(guess.english,false),
      separator:['→','&'].includes(guess.separator)?guess.separator:'',
      tiles:d.template==='video'?'off':d.template==='word'?'on':['auto','on','off'].includes(guess.tiles)?guess.tiles:d.guess.tiles,
      hint:d.template==='word'?'none':['first','random'].includes(guess.hint)?guess.hint:'none',
      spaces:bool(guess.spaces,true),stagger:bool(guess.stagger,true),flip:bool(guess.flip,true)
    }} : {}),
    ...(popular ? { board: {
      title: str(board.title,70,d.board.title), gap:num(board.gap,.5,5,1.5), flip:num(board.flip,.2,.8,.4),
      slots:Math.round(num(board.slots,3,8,8)), reverse:bool(board.reverse,false), readScores:bool(board.readScores,false),
      simulated:bool(board.simulated,true), sound:bool(board.sound,true)
    } } : {}),
    name: str(r.name, 120, d.name).trim() || d.name,
    rev: Math.round(num(r.rev, 0, 1e9, 0)),
    channel: { name: str(ch.name, 40, d.channel.name), logo: image(ch.logo) },
    voice: { id: str(vo.id, 120), lang: str(vo.lang, 12, 'vi-VN'), rate: num(vo.rate, 0.6, 1.6, 1) },
    timing: { think: Math.round(num(ti.think, 3, 60, d.timing.think)), hold: num(ti.hold, 1.5, 15, d.timing.hold), readOptions: bool(ti.readOptions, true) },
    media: {
      background: /^bg-[a-f0-9]{12}$/.test(bg.dir) ? { dir: bg.dir, name: str(bg.name, 160), warnings: warnings(bg.warnings) } : null,
      transition: /^tr-[a-f0-9]{12}$/.test(tr.dir) ? { dir: tr.dir, name: str(tr.name, 160), warnings: warnings(tr.warnings), inSec: num(tr.inSec, 0.05, 5, 0.8), outSec: num(tr.outSec, 0.05, 5, 0.8) } : null,
      music: /^music-[a-f0-9]{12}\.(mp3|wav|m4a|aac|ogg|flac)$/.test(mu.file) ? { file: mu.file, name: str(mu.name, 160) } : null,
      musicVolume: num(me.musicVolume, 0, 1, d.media.musicVolume),
    },
    palette: palette.length ? palette : d.palette,
    intro: { on: bool(i.on, true), line1: str(i.line1, 40, d.intro.line1), line2: str(i.line2, 40, d.intro.line2), pills: list(i.pills, d.intro.pills, 3, 40), say1: str(i.say1, 400, d.intro.say1), say2: str(i.say2, 400, d.intro.say2) },
    rank: { on: bool(k.on, true), title: str(k.title, 60, d.rank.title), tiers: list(k.tiers, d.rank.tiers, 3, 40), footer: str(k.footer, 80, d.rank.footer), say: str(k.say, 400, d.rank.say) },
    outro: { on: bool(o.on, true), title: str(o.title, 60, d.outro.title), button: str(o.button, 24, d.outro.button), say: str(o.say, 400, d.outro.say), seconds: num(o.seconds, 5, 20, d.outro.seconds) },
    thumb: {
      template: legacyOdd||legacySound?5:oldTemplate, grid, line1: str(th.line1, 40, d.thumb.line1), line2: str(th.line2, 40, d.thumb.line2), badge: str(th.badge, 40, d.thumb.badge),
      slots:Array.from({length:Math.max(28,Math.min(gridLimits.cols*gridLimits.rows,Array.isArray(th.slots)?th.slots.length:0))},(_,j)=>image(th.slots?.[j])), labels:list(th.labels,d.thumb.labels,2,40),
      join:str(th.join,10,'HOẶC'), odd:Math.round(num(th.odd,1,cols*rows,Math.min(13,cols*rows))),
      hue: Math.round(num(th.hue, 0, 359, d.thumb.hue)), question: Math.round(num(th.question, 0, 499, 0)), image: image(th.image),
    },
    questions,
  };
}

/** The chosen voice, or the first one of the project's language when none was chosen yet. A chosen voice that is not in the list is marked as missing. */
export const pickVoice = ({ id, lang }, voices) => (id
  ? voices.find(v => v.id === id) ?? { id, lang, source: id.split(':')[0], label: id.slice(id.indexOf(':') + 1), missing: true }
  : voices.find(v => v.lang.slice(0, 2) === lang.slice(0, 2)) ?? voices[0]);

// ---------- scenes ----------
export function sceneList(p) {
  return [
    ...(p.intro.on ? [{ id: 'intro', kind: 'intro', label: 'Intro' }] : []),
    ...p.questions.map((q, i) => ({ id: q.id, kind: 'question', label: `Câu ${i + 1}` })),
    ...(p.rank.on ? [{ id: 'rank', kind: 'rank', label: 'Màn chấm điểm' }] : []),
    ...(p.outro.on ? [{ id: 'outro', kind: 'outro', label: 'Outro' }] : []),
  ];
}

/** Problems that block export (error) or deserve a look (warn). */
export function validateProject(p) {
  const out = [], add = (level, scene, message) => out.push({ level, scene, message });
  if (!p.questions.length) add('error', null, 'Chưa có câu hỏi nào.');
  if (p.intro.on && p.channel.name.trim() === CHANNEL) add('warn', 'settings', `Intro còn chữ mẫu "${CHANNEL}". Hãy điền tên kênh của bạn, hoặc để trống để ẩn.`);
  if (p.outro.on && !p.channel.logo) add('warn', 'settings', 'Chưa có logo nên outro đang hiện chữ "LOGO".');
  p.questions.forEach((q, i) => {
    const at = `Câu ${i + 1}: `;
    const f=q.fact;
    if(f && f.mode!=='off'){
      if(!f.text.trim()) add('error',q.id,at+'chưa nhập thông tin đáng nhớ.');
      if(f.mode==='video' && !f.video) add('error',q.id,at+'chưa gắn video kiến thức.');
      if(f.mode==='slides' && f.slides.slice(0,f.count).some(v=>!v)) add('error',q.id,at+'cần đủ '+f.count+' ảnh cho phần kiến thức.');
    }
    if (p.guess) {
      if (!q.text.trim()) add('error',q.id,at+'chưa nhập đáp án.');
      if(p.template==='video'){
        if(!q.clip) add('error',q.id,at+'chưa gắn video gợi ý.');
        return;
      }
      const missing=clueSlots.slice(0,q.count).flatMap((key,j)=>q[key] || (p.template==='emoji' && emojiRef(q.keywords[j]))?[]:[j+1]);
      if(missing.length && p.template==='emoji') return add('error',q.id,at+'cần một emoji hợp lệ hoặc icon ở ô '+missing.join(', ')+'.');
      if (missing.length) add('error',q.id,at+'chưa gắn ảnh gợi ý số '+missing.join(', ')+'.');
      return;
    }
    if (!q.text.trim()) add('error', q.id, at + 'chưa nhập câu hỏi.');
    if (p.avoid) {
      if (!q.avoid.trim()) add('error',q.id,at+'chưa nhập lựa chọn của người dẫn.');
      return;
    }
    if (p.template === 'popular') {
      const error = scoreError(q.options,q.scores);
      if (error) add('error',q.id,at+error);
      return;
    }
    const blank = q.options.map((o, j) => (o.trim() ? '' : LETTERS[j])).filter(Boolean);
    if (blank.length) add('error', q.id, at + `đáp án ${blank.join(', ')} đang trống.`);
    const keys = q.options.map(o => o.trim().toLocaleLowerCase('vi')).filter(Boolean);
    if (new Set(keys).size < keys.length) add('error', q.id, at + 'có hai đáp án giống nhau.');
    if (q.text.length > 110) add('warn', q.id, at + 'câu hỏi dài, chữ trên video sẽ nhỏ.');
  });
  return out;
}

// ---------- CSV ----------
export const CSV_TEMPLATE = '\ufeffcau_hoi,a,b,c,d,dap_an,loi_doc_dap_an\r\n'
  + 'Thủ đô của Nhật Bản là gì?,Kyoto,Tokyo,Osaka,,B,Đó là Tokyo.\r\n'
  + '"Biển, hồ hay sông: đâu là nước mặn?",Biển,Hồ,Sông,,A,\r\n';

const COLUMNS = {
  text: ['cauhoi', 'question', 'noidung'], a: ['a', 'dapana', 'optiona'], b: ['b', 'dapanb', 'optionb'], c: ['c', 'dapanc', 'optionc'], d: ['d', 'dapand', 'optiond'],
  answer: ['dapan', 'dapandung', 'dung', 'answer', 'correct'], say: ['loidocdapan', 'loidoc', 'giaithich', 'explanation'], ask: ['loidoccauhoi'],
};
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseCsv(text) {
  const raw = text.replace(/^\ufeff/, '');
  const s = raw.match(/^\s*```(?:csv|text)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```\s*$/i)?.[1] ?? raw;
  const head = s.slice(0, (s.search(/\r?\n/) + 1 || s.length + 1) - 1).replace(/"[^"]*"/g, '');
  const sep = ['\t', ';', ','].map(c => [c, head.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}

/** Turns CSV or cells pasted from a spreadsheet into questions, plus a message per rejected row. */
export function questionsFromCsv(text, template = 'classic', prompt = null) {
  const data=parseCsv(text);
  if(prompt){
    const errors=promptErrors(data,template,prompt);
    if(errors.length) return {questions:[],errors};
  }
  // Remove optional research columns before passing rows to the template parsers.
  const header=data[0]?.map(k=>k.toLowerCase())??[];
  const extra=header.flatMap((key,i)=>factColumns.includes(key)?[i]:[]);
  const facts=[];
  if(extra.length){
    if(!header.includes('kien_thuc') || new Set(extra.map(i=>header[i])).size!==extra.length)
      return {questions:[],errors:['Kiểm tra cột kien_thuc và tên cột từ khóa bị trùng.']};
    const indexes=factColumns.map(k=>header.indexOf(k));
    for(const [i,row] of data.entries()){
      if(i){
        const [text,videoQuery,...imageQueries]=indexes.map(j=>row[j]??'');
        if(text.length>160 || [videoQuery,...imageQueries].some(v=>v.length>120))
          return {questions:[],errors:['Dòng '+(i+1)+': Kiến thức tối đa 160 ký tự, mỗi từ khóa tối đa 120 ký tự.']};
        const count=Math.max(3,imageQueries.findLastIndex(Boolean)+1);
        facts.push({text,videoQuery,imageQueries,count,mode:text?'slides':'off'});
      }
      data[i]=row.filter((_,j)=>!extra.includes(j));
    }
  }
  const make=(fields,index)=>{
    const question=newQuestion(fields);
    if(facts[index]) Object.assign(question.fact,facts[index]);
    return question;
  };
  if (template === 'avoid') return parseAvoid(data,make);
  if (['guess','word','video','emoji'].includes(template)) return parseGuess(data,make,template==='word',template==='video',template==='emoji');
  if (template === 'popular') return parsePopular(data,make);
  const [head, ...rows] = data;
  if (!head) return { questions: [], errors: ['Chưa có dữ liệu.'] };
  const col = {};
  head.forEach((h, i) => { for (const [k, names] of Object.entries(COLUMNS)) if (names.includes(slug(h)) && col[k] === undefined) col[k] = i; });
  const missing = [['text', 'cau_hoi'], ['a', 'a'], ['b', 'b'], ['answer', 'dap_an']].filter(([k]) => col[k] === undefined).map(m => m[1]);
  if (missing.length) return { questions: [], errors: [`Dòng đầu thiếu cột: ${missing.join(', ')}. Hãy dùng file mẫu.`] };
  const questions = [], errors = [];
  rows.forEach((r, i) => {
    const at = `Dòng ${i + 2}: `, get = k => (col[k] === undefined ? '' : r[col[k]] ?? '');
    const all = ['a', 'b', 'c', 'd'].map(get), options = all.filter(Boolean), key = get('answer');
    if (!get('text')) return errors.push(at + 'thiếu câu hỏi.');
    if (options.length < MIN_OPTIONS) return errors.push(at + 'cần ít nhất 2 đáp án.');
    // the key may be a letter, a number or the option text; letters refer to the original column
    const same = all.findIndex(o => o && o.toLocaleLowerCase('vi') === key.toLocaleLowerCase('vi'));
    const byLetter = /^[a-d]$/i.test(key) ? LETTERS.indexOf(key.toUpperCase()) : /^[1-4]$/.test(key) && same < 0 ? +key - 1 : same;
    if (byLetter < 0 || !all[byLetter]) return errors.push(at + `đáp án đúng "${key}" không khớp với đáp án nào.`);
    questions.push(make({ text: get('text'), options, answer: all.slice(0, byLetter).filter(Boolean).length, say: get('say'), ask: get('ask') },i));
  });
  return { questions, errors };
}

/** "12.jpg" is the picture of question 12, "12-dap-an.jpg" the one shown with its answer. */
export function matchImageName(name, template = 'classic') {
  const m = /^\s*(?:cau|câu|q)?[\s_-]*0*(\d{1,3})\s*(?:[\s_-]+(.+?))?\.[a-z0-9]+$/i.exec(name.normalize('NFC'));
  if (!m || +m[1] < 1) return null;
  const rest = m[2] ? slug(m[2]) : '';
  if ((template==='guess'||template==='word'||template==='emoji') && /^[1-4]$/.test(m[2])) return {index:+m[1]-1,slot:clueSlots[+rest-1],count:+rest};
  if (rest && !['a', 'da', 'dapan', 'answer', 'tl'].includes(rest)) return null;
  return { index: +m[1] - 1, slot: rest || template==='avoid' || template==='video' ? 'answerImage' : 'image' };
}

/** Spreadsheet exports come as UTF-8, UTF-16 or, from older Excel, Windows-1258. */
export function decodeText(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1258').decode(b).normalize('NFC'); }
}
