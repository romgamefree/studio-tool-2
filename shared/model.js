// Project model shared by the browser, the server and the tests. No DOM or Node APIs here.

/** Hue offsets applied to the background video; question i uses PALETTE[i % length]. */
export const PALETTE = [190, 0, 130, 290, 235, 50];
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;
export const MAX_QUESTIONS = 500;
export const LETTERS = 'ABCD';
export const THUMB_TEMPLATES = ['Thử thách', 'Câu hỏi mẫu', 'Dấu hỏi lớn'];

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export const newQuestion = (q = {}) => ({ id: uid(), text: '', options: ['', '', ''], answer: 0, image: null, answerImage: null, ask: '', say: '', ...q });

const SAMPLES = [
  ['Thủ đô của Việt Nam là thành phố nào?', ['Huế', 'Hà Nội', 'Đà Nẵng'], 1, ''],
  ['Hành tinh nào gần Mặt Trời nhất?', ['Sao Kim', 'Sao Hỏa', 'Sao Thủy'], 2, ''],
  ['Con vật nào không đẻ trứng?', ['Gà mái', 'Cá heo', 'Rùa biển'], 1, ''],
  ['Một năm có bao nhiêu tháng?', ['Mười', 'Mười một', 'Mười hai'], 2, 'Có mười hai tháng.'],
];

const CHANNEL = 'TÊN KÊNH';

export const defaultProject = (name = 'Video đố vui') => ({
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
  thumb: { template: 0, line1: 'BẠN ĐÚNG', line2: 'MẤY CÂU?', badge: '{s} GIÂY / CÂU', hue: 190, question: 0, image: null },
  questions: SAMPLES.map(([text, options, answer, say]) => newQuestion({ text, options, answer, say })),
});

// ---------- normalising untrusted input ----------
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = (v, max, d = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d).normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max);
const num = (v, lo, hi, d) => (v === null || v === '' || !Number.isFinite(+v) ? d : Math.min(hi, Math.max(lo, +v)));
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const image = v => (/^(img|logo)-[a-f0-9]{12}\.(png|jpg|webp)$/.test(obj(v).file) ? { file: v.file, cutout: !!v.cutout } : null);
const warnings = v => (Array.isArray(v) ? v.slice(0, 5).map(w => str(w, 300)) : []);

export function normalizeProject(raw) {
  const r = obj(raw), d = defaultProject();
  const ch = obj(r.channel), vo = obj(r.voice), ti = obj(r.timing), me = obj(r.media), i = obj(r.intro), k = obj(r.rank), o = obj(r.outro), th = obj(r.thumb);
  const list = (v, def, n, max) => Array.from({ length: n }, (_, j) => str(Array.isArray(v) ? v[j] : undefined, max, Array.isArray(v) ? '' : def[j]));
  const bg = obj(me.background), tr = obj(me.transition), mu = obj(me.music);
  const questions = (Array.isArray(r.questions) ? r.questions : []).slice(0, MAX_QUESTIONS).map(q0 => {
    const q = obj(q0), options = (Array.isArray(q.options) ? q.options : []).slice(0, MAX_OPTIONS).map(s => str(s, 80));
    while (options.length < MIN_OPTIONS) options.push('');
    return {
      id: typeof q.id === 'string' && /^[a-z0-9]{4,40}$/.test(q.id) ? q.id : uid(), text: str(q.text, 200), options, answer: Math.round(num(q.answer, 0, options.length - 1, 0)),
      image: image(q.image), answerImage: image(q.answerImage), ask: str(q.ask, 400), say: str(q.say, 400),
    };
  });
  const seen = new Set();
  for (const q of questions) { if (seen.has(q.id)) q.id = uid(); seen.add(q.id); }
  const palette = (Array.isArray(r.palette) ? r.palette : d.palette).slice(0, 12).map(h => Math.round(num(h, 0, 359, 0)));
  return {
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
      template: Math.round(num(th.template, 0, THUMB_TEMPLATES.length - 1, 0)), line1: str(th.line1, 40, d.thumb.line1), line2: str(th.line2, 40, d.thumb.line2), badge: str(th.badge, 40, d.thumb.badge),
      hue: Math.round(num(th.hue, 0, 359, d.thumb.hue)), question: Math.round(num(th.question, 0, 499, 0)), image: image(th.image),
    },
    questions,
  };
}

/** The voice a project uses: the chosen one, or the first of its language when none was chosen or it is not installed here. */
export const pickVoice = (voice, voices) => voices.find(v => v.id === voice.id)
  ?? (voice.id.startsWith('google:') ? { id: voice.id, lang: voice.lang, label: voice.id.slice(7), source: 'Google', missing: true } : voices.find(v => v.lang.slice(0, 2) === voice.lang.slice(0, 2)) ?? voices[0]);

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
    if (!q.text.trim()) add('error', q.id, at + 'chưa nhập câu hỏi.');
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
  const s = text.replace(/^\ufeff/, '');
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
export function questionsFromCsv(text) {
  const [head, ...rows] = parseCsv(text);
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
    questions.push(newQuestion({ text: get('text'), options, answer: all.slice(0, byLetter).filter(Boolean).length, say: get('say'), ask: get('ask') }));
  });
  return { questions, errors };
}

/** "12.jpg" is the picture of question 12, "12-dap-an.jpg" the one shown with its answer. */
export function matchImageName(name) {
  const m = /^\s*(?:cau|câu|q)?[\s_-]*0*(\d{1,3})\s*(?:[\s_-]+(.+?))?\.[a-z0-9]+$/i.exec(name.normalize('NFC'));
  if (!m || +m[1] < 1) return null;
  const rest = m[2] ? slug(m[2]) : '';
  if (rest && !['a', 'da', 'dapan', 'answer', 'tl'].includes(rest)) return null;
  return { index: +m[1] - 1, slot: rest ? 'answerImage' : 'image' };
}

/** Spreadsheet exports come as UTF-8, UTF-16 or, from older Excel, Windows-1258. */
export function decodeText(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1258').decode(b).normalize('NFC'); }
}
