// Model of a "fit the wall" video, shared by the browser, the server and the tests. No DOM or Node APIs here.
// The whole video is a list of walls. Every wall takes the same 20 beats, so the list alone fixes the length.
import { uid } from '../model.js';

export const BPM = 128, BEAT = 60 / BPM, FPS = 30, ROUND = 20; // beats per wall: 5 bars, 9.4 s
export const MAX_ROUNDS = 40;

// Names shown on the page. The keys are what the drawing code knows: see THEMES and WALLS in engine.js, POSES and SHAPES in poses.js.
export const MODES = { solo: '1 người', coop: '2 người phối hợp', versus: '2 người đối kháng' };
export const LOOK_NAMES = { ocean: 'Đáy biển', paper: 'Giấy cắt', neon: 'Rèm tia sáng', classic: 'Sân khấu neon (bản đầu)' }; // see LOOKS in engine.js; the first one is what a new video gets
export const THEME_NAMES = { violet: 'Tím', ice: 'Băng', pink: 'Hồng', blue: 'Xanh dương' };
export const WALL_NAMES = { lemon: 'Vàng chanh', aqua: 'Xanh nước', lime: 'Xanh lá', orange: 'Cam', rose: 'Hồng', sky: 'Xanh trời' };
// The same keys mean other colours and places in the other looks, so the page shows these names instead.
const LOOK_THEMES = {
  neon: { violet: 'Xanh lơ và chanh', ice: 'Xanh lơ và lam nhạt', pink: 'Hổ phách và san hô', blue: 'Lam và chanh' },
  paper: { violet: 'Đồng cỏ', ice: 'Mùa đông', pink: 'Hoàng hôn', blue: 'Sáng sớm' },
  ocean: { violet: 'Chạng vạng', ice: 'Đầm phá', pink: 'Vườn san hô', blue: 'Biển sâu' },
}, LOOK_WALLS = { neon: { rose: 'San hô' }, paper: { rose: 'Đỏ cà chua', sky: 'Xanh cổ vịt' }, ocean: { rose: 'San hô' } };
export const themeNames = look => LOOK_THEMES[look] ?? THEME_NAMES, wallNames = look => ({ ...WALL_NAMES, ...LOOK_WALLS[look] });
export const SOLO = {
  star: 'Ngôi sao', tee: 'Chữ T', goalpost: 'Khung thành', hips: 'Chống hông', lunge: 'Chùng chân', archer: 'Bắn cung', warrior: 'Chiến binh',
  prayer: 'Chắp tay', tree: 'Cái cây', bend: 'Nghiêng người', march: 'Diễu hành', plane: 'Máy bay', kick: 'Đá chân', plank: 'Sao nghiêng',
};
export const DUO = { holdHigh: 'Nắm tay giơ cao', leanOut: 'Ngả ra ngoài', highTen: 'Đập tay', lungeOut: 'Chùng chân ra ngoài' };

/** Every word that appears in the picture, so a channel in another language only has to change this list. */
export const TEXT = {
  ready1: 'GET', ready2: 'READY', incoming: 'WALL INCOMING', go: 'GO!', level: 'LEVEL', next: 'NEXT',
  howto: 'HOW TO PLAY', step1: 'SEE THE SHAPE', step2: 'COPY THE POSE', step3: 'GO THROUGH!',
  solo1: '1 PLAYER', solo2: 'SOLO RUN', coop1: '2 PLAYERS', coop2: 'CO-OP', versus1: '2 PLAYERS', versus2: 'VERSUS',
  thanks: 'THANKS FOR PLAYING!', subscribe: 'SUBSCRIBE', subscribed: 'SUBSCRIBED',
  praise: ['PERFECT!', 'SO CLEAN!', 'NICE FIT!', 'AWESOME!', 'GREAT TIMING!'],
};
export const TEXT_LABELS = {
  ready1: 'Bảng chờ, dòng trên', ready2: 'Bảng chờ, dòng dưới', incoming: 'Băng cảnh báo', go: 'Sau khi đếm 3-2-1', level: 'Số thứ tự tường', next: 'Tường kế tiếp',
  howto: 'Tiêu đề hướng dẫn', step1: 'Bước 1', step2: 'Bước 2', step3: 'Bước 3',
  solo1: '1 người, dòng lớn', solo2: '1 người, dòng nhỏ', coop1: 'Phối hợp, dòng lớn', coop2: 'Phối hợp, dòng nhỏ', versus1: 'Đối kháng, dòng lớn', versus2: 'Đối kháng, dòng nhỏ',
  thanks: 'Lời cảm ơn cuối video', subscribe: 'Nút đăng ký', subscribed: 'Nút sau khi bấm',
};

export const newRound = (r = {}) => ({ id: uid(), mode: 'solo', theme: 'blue', wall: 'lemon', pose: 'star', flip: false, shape: 'holdHigh', poses: ['lunge', 'tree'], ...r });

const SAMPLE = [
  { mode: 'solo', theme: 'blue', wall: 'lemon', pose: 'goalpost' }, { mode: 'solo', theme: 'blue', wall: 'orange', pose: 'warrior' },
  { mode: 'coop', theme: 'ice', wall: 'rose', shape: 'leanOut' }, { mode: 'coop', theme: 'ice', wall: 'lime', shape: 'highTen' },
  { mode: 'versus', poses: ['lunge', 'tree'] }, { mode: 'versus', poses: ['kick', 'hips'] },
];

export const defaultWall = (name = 'Video vượt tường') => ({
  type: 'wall', name, rev: 0,
  title: ['FIT THE', 'WALL'], sub: 'INTERACTIVE WARM-UP', look: 'ocean', theme: 'blue', howto: true,
  text: { ...TEXT, praise: [...TEXT.praise] },
  thumb: { round: 2 },
  rounds: SAMPLE.map(newRound),
});

// ---------- normalising untrusted input ----------
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = (v, max, d = '') => (typeof v === 'string' ? v : d).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max);
const key = (v, table, d) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : d);
const whole = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);

export function normalizeWall(raw) {
  const r = obj(raw), d = defaultWall(), t = obj(r.text), seen = new Set();
  const rounds = (Array.isArray(r.rounds) ? r.rounds : d.rounds).slice(0, MAX_ROUNDS).map(q0 => {
    const q = obj(q0), poses = Array.isArray(q.poses) ? q.poses : [], n = newRound();
    let id = typeof q.id === 'string' && /^[a-z0-9]{4,40}$/.test(q.id) ? q.id : n.id; if (seen.has(id)) id = uid(); seen.add(id);
    return { id, mode: key(q.mode, MODES, n.mode), theme: key(q.theme, THEME_NAMES, n.theme), wall: key(q.wall, WALL_NAMES, n.wall), pose: key(q.pose, SOLO, n.pose), flip: q.flip === true, shape: key(q.shape, DUO, n.shape), poses: [key(poses[0], SOLO, n.poses[0]), key(poses[1], SOLO, n.poses[1])] };
  });
  const praise = (Array.isArray(t.praise) ? t.praise : d.text.praise).slice(0, 8).map(s => str(s, 24).trim()).filter(Boolean); // an empty list means no praise
  return {
    type: 'wall',
    name: str(r.name, 120, d.name).trim() || d.name,
    rev: whole(r.rev, 0, 1e9, 0),
    title: [0, 1].map(i => str(Array.isArray(r.title) ? r.title[i] : d.title[i], 16)),
    sub: str(r.sub, 40, d.sub), look: key(r.look, LOOK_NAMES, d.look), theme: key(r.theme, THEME_NAMES, d.theme), howto: r.howto !== false,
    text: { ...Object.fromEntries(Object.keys(TEXT_LABELS).map(k => [k, str(t[k], 28, TEXT[k])])), praise },
    thumb: { round: whole(obj(r.thumb).round, 0, MAX_ROUNDS - 1, d.thumb.round) },
    rounds,
  };
}

/** Problems that block export (error) or deserve a look (warn); `scene` is the wall to open. */
export function validateWall(p) {
  const out = [];
  if (!p.rounds.length) out.push({ level: 'error', scene: null, message: 'Chưa có bức tường nào.' });
  if (!p.title.some(s => s.trim())) out.push({ level: 'warn', scene: 'settings', message: 'Tên chương trình đang trống nên bức tường mở đầu không có chữ.' });
  return out;
}

// ---------- timing ----------
/** Lays the parts out on the beat grid. Every wall arrives exactly on the first beat of the next part. */
export function plan(show) {
  const parts = []; let at = 0;
  const add = (kind, beats, more) => { parts.push({ kind, at, beats, from: Math.max(0, Math.ceil(at * BEAT * FPS - 1e-8)), ...more }); at += beats; };
  add('title', 8); if (show.howto) add('howto', 12);
  show.rounds.forEach((r, i) => add('round', ROUND, { i, round: r, first: i === 0 || show.rounds[i - 1].mode !== r.mode, next: show.rounds[i + 1] }));
  add('outro', 14);
  const frames = Math.round(at * BEAT * FPS); parts.forEach((p, i) => { p.to = parts[i + 1]?.from ?? frames; });
  return { parts, beats: at, frames, seconds: frames / FPS };
}
/** The wall the thumbnail is built around. */
export const thumbIndex = p => Math.max(0, Math.min(p.thumb.round, p.rounds.length - 1));
/** The music only follows the order of the parts, never what a wall looks like. */
export const soundKey = show => `${show.howto ? 'h' : 'n'}${show.rounds.length}-${show.look ?? 'classic'}`; // every look has its own tune
/** The moment that shows a part best, in seconds: the wall half way down the runway. */
export const posterOf = part => (part.at + { title: 4.5, howto: 9, round: 16.4, outro: 6 }[part.kind]) * BEAT;

// ---------- a quick list ----------
const pickOther = (list, not, rnd) => { const rest = list.filter(v => v !== not); return rest[Math.floor(rnd() * rest.length)]; };
/** `count` walls of one mode, or of all three in blocks ("mix"); neighbours never repeat a pose or a colour. */
export function randomRounds(count, mode = 'mix', rnd = Math.random) {
  const n = Math.max(1, Math.min(MAX_ROUNDS, Math.round(count))), modes = mode === 'mix' ? ['solo', 'coop', 'versus'] : [mode], themes = ['blue', 'ice', 'pink', 'violet'], walls = Object.keys(WALL_NAMES).filter(w => w !== 'rose' && w !== 'sky'), out = [];
  let last = {};
  for (let i = 0; i < n; i++) {
    const m = modes[Math.min(modes.length - 1, Math.floor(i * modes.length / n))], block = Math.floor(i / 4);
    const r = newRound({ mode: m, theme: themes[(block + (m === 'coop' ? 1 : 0)) % 4], wall: pickOther(walls, last.wall, rnd), pose: pickOther(Object.keys(SOLO), last.pose, rnd), shape: pickOther(Object.keys(DUO), last.shape, rnd), flip: rnd() < .5 });
    const a = pickOther(Object.keys(SOLO), last.poses?.[0], rnd); r.poses = [a, pickOther(Object.keys(SOLO), a, rnd)];
    out.push(last = r);
  }
  return out;
}
