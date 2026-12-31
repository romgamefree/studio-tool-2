// Timeline and drawing of every scene. The browser preview and the renderer both run this
// file, so what you see in the editor is what ends up in the MP4. Canvas 2D only.
import { drawFact } from './fact.js';
import { drawGallery, galleryInput, layouts } from './thumbnail.js';
import { drawProgress } from './progress.js';
import { avoidScene } from './templates/avoid.js';
import { emojiRef, guessScene, clueSlots } from './templates/guess.js';
import { popularInput, popularScene } from './templates/popular.js';
import { LETTERS, sceneList } from './model.js';

export const W = 1920, H = 1080, FPS = 30;
const INK = '#1b1464', YELLOW = '#ffe81f', RED = '#e3063f', GREEN = '#22d765', DARK = '#14122b', VIOLET = '#6d28d9';

const FONT = 'BV, "Arial Black", "Arial", sans-serif'; // the others only fill in for signs and scripts Be Vietnam Pro lacks

const clamp = v => Math.max(0, Math.min(1, v));
const out = v => 1 - Math.pow(1 - clamp(v), 3);
const lerp = (a, b, k) => a + (b - a) * k;
const back = v => { v = clamp(v); const c = 1.9; return v <= 0 ? 0 : 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };
const flat = s => (s || '').replace(/\s+/g, ' ').trim();

/**
 * Recolours the background: rotates hue by `h` degrees and scales saturation, as rows of an RGB matrix.
 * Same maths as ffmpeg's `hue` filter on BT.709 video, so the preview matches the export.
 */
export function hueMatrix(h, sat = 1) {
  const kr = .2126, kb = .0722, kg = 1 - kr - kb, c = Math.cos(h * Math.PI / 180) * sat, s = Math.sin(h * Math.PI / 180) * sat;
  const columns = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([r, g, b]) => {
    const y = kr * r + kg * g + kb * b, u = (b - y) / (2 - 2 * kb), v = (r - y) / (2 - 2 * kr), R = y + (2 - 2 * kr) * (s * u + c * v), B = y + (2 - 2 * kb) * (c * u - s * v);
    return [R, (y - kr * R - kb * B) / kg, B];
  });
  return [0, 1, 2].map(i => columns.map(col => +col[i].toFixed(5)));
}

// ---------- drawing kit ----------
const kits = new WeakMap();
function kit(x) {
  if (kits.has(x)) return kits.get(x);
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
  const disc = (X, Y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
  const width = (s, size) => { x.font = `${size}px ${FONT}`; return x.measureText(s).width; };
  /** Outlined text that shrinks to fit `max`. */
  const txt = (s, X, Y, size, { fill = '#fff', stroke = INK, lw = size * .2, align = 'center', max = Infinity } = {}) => {
    if (!s) return;
    const w = width(s, size);
    if (w > max) { size *= max / w; lw *= max / w; x.font = `${size}px ${FONT}`; }
    x.textAlign = align; x.lineJoin = 'round';
    if (lw) { x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(s, X, Y); }
    x.fillStyle = fill; x.fillText(s, X, Y);
  };
  const at = (X, Y, s, r, f) => { if (s <= 0) return; x.save(); x.translate(X, Y); x.rotate(r); x.scale(s, s); f(); x.restore(); };
  const pill = (X, Y, w, h, fill, s, size) => {
    x.fillStyle = 'rgba(0,0,0,.22)'; rr(X - w / 2, Y - h / 2 + 10, w, h, h / 2); x.fill();
    x.fillStyle = fill; rr(X - w / 2, Y - h / 2, w, h, h / 2); x.fill();
    txt(s, X, Y + size * .36, size, { lw: 0, max: w - h * .7 });
  };
  const option = (X, Y, w, h, letter, s, good) => {
    x.fillStyle = 'rgba(0,0,0,.18)'; rr(X, Y + 9, w, h, 34); x.fill();
    x.fillStyle = '#fff'; rr(X, Y, w, h, 34); x.fill();
    disc(X + h / 2, Y + h / 2, h * .41, good ? GREEN : RED);
    txt(letter, X + h / 2, Y + h * .665, h * .46, { lw: 0 });
    txt(s, X + h * 1.14, Y + h * .665, h * .47, { lw: 0, fill: DARK, align: 'left', max: w - h * 1.4 });
  };
  /** Image centred on (0,0): photos fill a white frame, cut-outs with transparency float freely. */
  const picture = (im, cutout, w, h) => {
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    if (cutout) { const s = Math.min(w / iw, h / ih); x.drawImage(im, -iw * s / 2, -ih * s / 2, iw * s, ih * s); return; }
    frame(w, h); x.save(); rr(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 30); x.clip();
    const s = Math.max((w - 28) / iw, (h - 28) / ih); x.drawImage(im, -iw * s / 2, -ih * s / 2, iw * s, ih * s); x.restore();
  };
  const frame = (w, h) => { x.fillStyle = 'rgba(0,0,0,.2)'; rr(-w / 2, -h / 2 + 12, w, h, 40); x.fill(); x.fillStyle = '#fff'; rr(-w / 2, -h / 2, w, h, 40); x.fill(); };
  const gradient = (w, h, a, b) => { const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; rr(-w / 2, -h / 2, w, h, 30); x.fill(); };
  const badge = (im, r) => {
    disc(0, 0, r, '#fff'); disc(0, 0, r - 12, INK);
    if (!im) return txt('LOGO', 0, 16, 46, { lw: 0, fill: 'rgba(255,255,255,.5)' });
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(2 * (r - 12) / iw, 2 * (r - 12) / ih);
    x.save(); x.beginPath(); x.arc(0, 0, r - 12, 0, 7); x.clip(); x.drawImage(im, -iw * s / 2, -ih * s / 2, iw * s, ih * s); x.restore();
  };
  /** The light-bulb mascot. */
  const bulb = (X, Y, s, t = 0, thinking = false) => at(X, Y, s, Math.sin(t * 2) * .05, () => {
    x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = '#fff36b'; x.lineWidth = 16;
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .5, p = 1 + Math.sin(t * 5 + i) * .03; x.beginPath(); x.moveTo(Math.cos(a) * 205 * p, Math.sin(a) * 205 * p - 20); x.lineTo(Math.cos(a) * 250 * p, Math.sin(a) * 250 * p - 20); x.stroke(); }
    x.strokeStyle = INK; x.lineWidth = 13; x.fillStyle = '#c9d3ea'; rr(-62, 130, 124, 92, 20); x.fill(); x.stroke();
    x.lineWidth = 9; for (const y of [160, 190]) { x.beginPath(); x.moveTo(-58, y); x.lineTo(58, y); x.stroke(); }
    const g = x.createRadialGradient(-50, -80, 20, 0, -20, 190); g.addColorStop(0, '#fff9b0'); g.addColorStop(.6, '#ffd61f'); g.addColorStop(1, '#ffae00');
    x.fillStyle = g; x.lineWidth = 14; x.beginPath(); x.arc(0, -20, 165, Math.PI * .72, Math.PI * .28); x.quadraticCurveTo(66, 125, 66, 140); x.lineTo(-66, 140); x.quadraticCurveTo(-66, 125, -97, 114); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(-85, -105, 20, 38, .7, 0, 7); x.fill();
    const blink = (t % 3) > 2.85 ? .1 : 1;
    for (const e of [-55, 55]) {
      x.fillStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.ellipse(e, -30, 34, 42 * blink, 0, 0, 7); x.fill(); x.stroke();
      x.fillStyle = INK; x.beginPath(); x.ellipse(e + (thinking ? 10 : 0), -26 - (thinking ? 12 : 0), 17, 22 * blink, 0, 0, 7); x.fill();
    }
    for (const e of [-105, 105]) disc(e, 28, 20, 'rgba(255,90,90,.45)');
    x.lineWidth = 9; x.beginPath();
    if (thinking) { x.moveTo(-26, 55); x.quadraticCurveTo(0, 42, 28, 58); x.stroke(); }
    else { x.fillStyle = '#b3123f'; x.moveTo(-48, 34); x.quadraticCurveTo(0, 48, 48, 34); x.quadraticCurveTo(38, 92, 0, 92); x.quadraticCurveTo(-38, 92, -48, 34); x.closePath(); x.fill(); x.stroke(); }
  });
  /** One line when it stays readable, otherwise the best balanced two-line split. */
  const headline = (s, X, max, dy) => {
    const one = Math.min(88, 88 * max / Math.max(1, width(s, 88)));
    const words = s.split(' ');
    if (one >= 72 || words.length < 2) return txt(s, X, 150 + dy, one, { lw: one * .18 });
    let best = null;
    for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')], w = Math.max(width(l[0], 100), width(l[1], 100)); if (!best || w < best.w) best = { l, w }; }
    const size = Math.min(74, 100 * max / best.w);
    best.l.forEach((l, i) => txt(l, X, 108 + size * 1.22 * i + dy, size, { lw: size * .18 }));
  };
  const k = { rr, disc, txt, width, at, pill, option, picture, frame, gradient, badge, bulb, headline };
  kits.set(x, k);
  return k;
}

// ---------- what a scene needs ----------
const fill = (s, p) => flat(s).replaceAll('{n}', p.questions.length).replaceAll('{s}', p.timing.think);

/** Everything that affects one scene, and nothing else: it doubles as the render cache key. */
export function sceneInput(p,id){
  const input=baseSceneInput(p,id);
  const f=p.questions.find(q=>q.id===id)?.fact;
  if(!input || !f || f.mode==='off') return input;
  const text=flat(f.text);
  input.fact={mode:f.mode,text,seconds:f.seconds,en:p.voice.lang.startsWith('en')};
  if(f.mode==='video') input.fact.video=f.video?.file??null;
  else {
    input.fact.count=f.count;
    f.slides.slice(0,f.count).forEach((ref,i)=>{input.images['slide'+i]=ref;});
  }
  if(f.read) input.say.fact=text;
  return input;
}

function baseSceneInput(p, id) {
  const list = sceneList(p), i = list.findIndex(s => s.id === id);
  if (i < 0) return null;
  const pal = p.palette, base = { kind: list[i].kind, first: i === 0, last: i === list.length - 1 };
  if (base.kind === 'intro') return { ...base, hue: pal[0], channel: flat(p.channel.name), line1: flat(p.intro.line1), line2: flat(p.intro.line2), pills: p.intro.pills.map(s => fill(s, p)).filter(Boolean), say: { a: fill(p.intro.say1, p), b: fill(p.intro.say2, p) }, images: {} };
  if (base.kind === 'rank') return { ...base, hue: pal[3 % pal.length], total: p.questions.length * (p.board ? 100 : 1), title: fill(p.rank.title, p), tiers: p.rank.tiers.map(flat), footer: fill(p.rank.footer, p), say: { a: fill(p.rank.say, p) }, images: {} };
  if (base.kind === 'outro') return { ...base, hue: pal[0], title: fill(p.outro.title, p), button: flat(p.outro.button), seconds: p.outro.seconds, say: { a: fill(p.outro.say, p) }, images: { logo: p.channel.logo } };
  base.progress=p.progress;
  const marker=p.progress?.marker==='image' ? p.progress.image : null;
  const no = p.questions.findIndex(q => q.id === id), q = p.questions[no], options = q.options.map(flat);
  if (p.avoid) return {
    ...base,...p.avoid,kind:'avoid',no:no+1,hue:pal[no%pal.length],customBg:!!p.media.background,
    channel:p.channel.name==='TÊN KÊNH'?'':flat(p.channel.name),text:flat(q.text),answer:flat(q.avoid),
    think:p.timing.think,hold:p.timing.hold,images:{marker,answer:q.answerImage},
    say:{ask:flat(q.ask)||flat(q.text),answer:flat(q.say)||flat(q.avoid)}
  };
  if (p.guess) return {
    ...base, ...p.guess, ...(p.template==='word'?{positions:q.positions??[]}:{}), kind:'guess', no:no+1, level:q.level, hue:pal[no % pal.length],
    channel:p.channel.name==='TÊN KÊNH'?'':flat(p.channel.name), customBg:!!p.media.background,
    answer:flat(q.text), think:p.timing.think, hold:p.timing.hold,
    ...(p.template==='video'?{clip:q.clip?.file??null}:{}),
    count:q.count, images:{marker,answer:q.answerImage,...Object.fromEntries(clueSlots.slice(0,p.template==='video'?0:q.count).map((key,i)=>[key,q[key]??(p.template==='emoji'?emojiRef(q.keywords[i]):null)]))}, say:{ask:flat(q.ask),answer:flat(q.say)||flat(q.text)}
  };
  if (p.board) return { ...base, hue: pal[no % pal.length], no:no+1, text:flat(q.text), think:p.timing.think, hold:p.timing.hold, ...popularInput(p,q,options), images:{marker} };
  const or = p.voice.lang.startsWith('vi') ? 'hay' : 'or', named = options.filter(Boolean);
  return {
    ...base, hue: pal[no % pal.length], no: no + 1, text: flat(q.text), options, answer: q.answer, think: p.timing.think, hold: p.timing.hold,
    say: {
      ask: flat(q.ask) || flat(q.text),
      options: p.timing.readOptions && named.length > 1 ? `${named.slice(0, -1).join(', ')}, ${or} ${named.at(-1)}?` : '',
      answer: flat(q.say) || (options[q.answer] ? options[q.answer].replace(/[.!?]*$/, '.') : ''),
    },
    images: { marker, question: q.image, answer: q.answerImage },
  };
}

/** Rough speech length used until the real voice clip is ready. */
export const estimateSpeech = s => (s ? .4 + s.length / 14 : 0);

/**
 * @param input  result of sceneInput
 * @param dur    seconds per spoken line, same keys as input.say
 * @param tr     { inSec, outSec }: transition length before and after it covers the screen
 * @returns { end, hue, cues: [{ src: 'tts:key' | 'sfx:name', at }], marks, draw(ctx, t, images) }
 */
export function buildScene(input, dur, tr) {
  const lead = input.first ? .6 : tr.outSec * .75, tail = input.last ? .5 : tr.inSec;
  const cues = [], d = k => (input.say[k] ? dur[k] ?? estimateSpeech(input.say[k]) : 0);
  const speak = (k, at) => input.say[k] && cues.push({ src: 'tts:' + k, at });
  const sfx = (name, at) => cues.push({ src: 'sfx:' + name, at });
  const s = { intro, question, rank, outro, popular: popularScene, guess: guessScene, avoid: avoidScene }[input.kind](input, { lead, tail, d, speak, sfx }, kit);
  if(input.fact){
    // Keep the complete reveal, moving the transition to the end of the extra material.
    const start=Math.ceil(Math.max(s.end-tail,s.marks.reveal+input.hold)*FPS)/FPS;
    s.marks.fact=start;
    s.marks.factDuration=Math.max(input.fact.seconds,d('fact')+.55);
    speak('fact',start+.15);
    s.end=start+s.marks.factDuration+tail;
  }
  const end = Math.round(s.end * FPS) / FPS;
  if (!input.last) sfx('whoosh', end - .8);
  const draw=(x,t,images={})=>{
    if(input.fact && t>=s.marks.fact) return drawFact(x,input.fact,t-s.marks.fact,s.marks.factDuration,images,kit(x));
    s.draw(x,t,images);
    const m=s.marks;
    if (m?.start != null && t<m.reveal && (input.kind!=='question' || t>=m.start)) {
      drawProgress(x,input.progress,input.kind,m.reveal-Math.max(t,m.start),m.reveal-m.start,t,images.marker,kit(x));
    }
  };
  return { hue: input.hue, cues, marks: s.marks ?? {}, end, draw };
}

function intro(p, { lead, tail, d, speak, sfx }) {
  const A = lead + .1, B = A + (d('a') ? d('a') + .25 : 1.6), n = p.pills.length;
  const body = Math.max(d('b'), n ? (n - 1) * .9 + 1.2 : 0);
  sfx('fanfare', .1); speak('a', A); speak('b', B); p.pills.forEach((_, i) => sfx('pop', B + i * .9));
  return {
    end: B + body + .35 + tail, marks: { poster: B + n * .9 },
    draw: (x, t) => {
      const { at, bulb, txt, pill } = kit(x), up = out((t - B + .35) / .45);
      bulb(W / 2, lerp(225, 170, up), back((t - .1) / .5) * lerp(.8, .58, up), t);
      at(W / 2, lerp(645, 495, up), back((t - .35) / .5) * lerp(1, .82, up), 0, () => txt(p.line1, 0, 0, 180, { max: 1700 }));
      at(W / 2, lerp(925, 725, up), back((t - .6) / .5) * lerp(1, .82, up) * (1 + Math.sin(t * 4) * .008), 0, () => txt(p.line2, 0, 0, 210, { fill: YELLOW, max: 1750 }));
      p.pills.forEach((s, i) => at(W / 2 + (i - (n - 1) / 2) * 600, 930, back((t - B - i * .9) / .45), 0, () => pill(0, 0, 570, 118, [RED, '#12a150', VIOLET][i], s, 46)));
      if (p.channel) at(200, 85, back((t - .8) / .4), 0, () => pill(0, 0, 300, 76, 'rgba(27,20,100,.85)', p.channel, 34));
    },
  };
}

function question(p, { lead, tail, d, speak, sfx }) {
  const A = lead, B = A + d('ask') + .15, think = Math.max(p.think, d('options') + 1), R = B + think, C = R + .25;
  speak('ask', A); speak('options', B); speak('answer', C); sfx('ding', R);
  for (let s = 1; s <= Math.floor(think + 1e-6); s++) sfx('tick', R - s);
  const n = p.options.length, h = { 2: 150, 3: 140, 4: 122 }[n], step = { 2: 200, 3: 180, 4: 152 }[n], top = 550 - (step * (n - 1) + h) / 2;
  return {
    end: Math.max(R + p.hold, C + d('answer') + .6 + tail), marks: { start:B, poster: B + 1.2, reveal: R },
    draw: (x, t, im = {}) => {
      const { rr, disc, txt, at, option, picture, frame, gradient, bulb, headline } = kit(x), rev = t >= R, k = out((t - R) / .35);
      headline(p.text, W / 2 + 45, 1560, Math.sin(t * 2) * 4);
      disc(100, 115, 66, '#fff'); disc(100, 115, 56, VIOLET); txt(String(p.no), 100, 138, 64, { lw: 0, max: 88 });
      at(530, 540 + Math.sin(t * 1.5) * 6, lerp(.9, 1, k) * out((t - .2) / .5), Math.sin(t) * .01, () => {
        const key = rev && im.answer ? 'answer' : 'question', pic = im[key];
        if (pic) return picture(pic, p.images[key]?.cutout, 840, 580);
        frame(840, 580); gradient(812, 552, rev ? '#ffe27a' : '#9fd8ff', rev ? '#ff9d5c' : '#4a7dff'); bulb(0, 20, .95, t, !rev);
      });
      p.options.forEach((o, i) => {
        const e = out((t - A - .2 - i * .15) / .4); if (e <= 0) return;
        const ok = i === p.answer, g = rev && ok ? 60 * k : 0;
        x.globalAlpha = rev && !ok ? lerp(1, .4, k) : 1; option(lerp(W + 50, 1060, e) - g, top + i * step, 760 + g, h, LETTERS[i], o, rev && ok); x.globalAlpha = 1;
      });
    },
  };
}

/** Score bands for n questions, e.g. 100 -> 0–39, 40–79, 80–100. */
export function scoreBands(n) {
  const m = Math.max(1, Math.floor(n * .4)), h = Math.max(m + 1, Math.floor(n * .8));
  return [[0, m - 1], [m, h - 1], [h, n]].map(([a, b], i) => ({ a, b: Math.min(b, n), i })).filter(r => r.a <= r.b).map(r => ({ i: r.i, label: r.a === r.b ? `${r.a}` : `${r.a} – ${r.b}` }));
}

function rank(p, { lead, tail, d, speak, sfx }) {
  const rows = scoreBands(p.total), S = lead + .55;
  sfx('fanfare', lead); speak('a', lead + .1); rows.forEach((_, i) => sfx('pop', S + i * .6));
  return {
    end: Math.max(6.2, lead + .1 + d('a') + 1) + tail, marks: { poster: S + 2.6 },
    draw: (x, t) => {
      const { rr, txt, at, bulb } = kit(x);
      at(W / 2, 190, back((t - .4) / .5), 0, () => txt(p.title, 0, 0, 130, { fill: YELLOW, max: 1700 }));
      rows.forEach((r, i) => at(1130, 390 + i * 200, back((t - S - i * .6) / .45), 0, () => {
        x.fillStyle = 'rgba(0,0,0,.2)'; rr(-650, -70, 1300, 160, 46); x.fill(); x.fillStyle = '#fff'; rr(-650, -80, 1300, 160, 46); x.fill();
        x.fillStyle = ['#ff8a00', '#0284c7', VIOLET][r.i]; rr(-636, -66, 330, 132, 36); x.fill();
        txt(r.label, -471, 27, 76, { lw: 0, max: 290 }); txt(p.tiers[r.i], -260, 25, 70, { lw: 0, fill: DARK, align: 'left', max: 870 });
      }));
      bulb(225, 600, .8 * back((t - .6) / .5), t);
      at(W / 2, 1010, back((t - S - 1.9) / .4), 0, () => txt(p.footer, 0, 0, 62, { lw: 14, max: 1700 }));
    },
  };
}

function outro(p, { lead, tail, d, speak, sfx }) { // YouTube puts its own end-screen cards over the two frames
  sfx('pop', lead + .2); sfx('pop', lead + .4); sfx('fanfare', lead + .7); speak('a', lead + .1);
  return {
    end: Math.max(p.seconds, lead + d('a') + .6 + tail), marks: { poster: 3 },
    draw: (x, t, im = {}) => {
      const { rr, txt, at, bulb, pill, badge } = kit(x);
      at(W / 2, 165, back((t - .4) / .5), 0, () => txt(p.title, 0, 0, 130, { fill: YELLOW, max: 1700 }));
      [500, 1420].forEach((X, i) => at(X, 500, back((t - .8 - i * .2) / .5), 0, () => {
        x.fillStyle = 'rgba(0,0,0,.2)'; rr(-392, -212, 784, 452, 36); x.fill(); x.fillStyle = '#fff'; rr(-392, -224, 784, 448, 36); x.fill(); x.fillStyle = INK; rr(-376, -208, 752, 416, 24); x.fill();
        txt(`VIDEO ${i + 1}`, 0, 20, 64, { lw: 0, fill: 'rgba(255,255,255,.35)' });
      }));
      bulb(330, 890, .62 * back((t - 1) / .5), t);
      if (p.button) at(W / 2, 890, back((t - 1.4) / .5) * (1 + Math.max(0, Math.sin(t * 3)) * .04), 0, () => pill(0, 0, 640, 150, RED, p.button, 84));
      at(1560, 890, back((t - 1.6) / .5), 0, () => badge(im.logo, 112));
    },
  };
}

// ---------- thumbnail (1280×720 coordinates) ----------
export const TW = 1280, TH = 720;

export function thumbInput(p) {
  const t = p.thumb;
  if(layouts[t.template]) return {
    template:t.template,line1:fill(t.line1,p),line2:fill(t.line2,p),hue:t.hue,...galleryInput(p,clueSlots)
  };
  return { template: t.template, line1: fill(t.line1, p), line2: fill(t.line2, p), badge: fill(t.badge, p), hue: t.hue, popular: !!p.board, options: p.questions[t.question]?.options.map(flat).filter(Boolean).slice(0,4) ?? [], images: { main: t.image ?? (p.avoid ? p.questions[t.question]?.answerImage ?? null : p.guess ? p.questions[t.question]?.image ?? null : null) } };
}

export function drawThumb(x, p, im = {}) {
  if(layouts[p.template]) return drawGallery(x,p,im,kit(x));
  const { txt, at, disc, pill, option, picture, bulb } = kit(x), pic = im.main;
  const g = x.createRadialGradient(640, 360, 250, 640, 360, 800); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,0,50,.45)'); x.fillStyle = g; x.fillRect(0, 0, TW, TH);
  const hero = (X, Y, w, h, scale, thinking) => (pic ? at(X, Y, 1, .03, () => picture(pic, p.images.main?.cutout, w, h)) : bulb(X, Y, scale, .6, thinking));
  if (p.template === 1) {
    txt(p.line1, 640, 125, 108, { max: 1180 }); txt(p.line2, 640, 305, 150, { fill: YELLOW, max: 1180 });
    const n = p.options.length, h = n > 3 ? 78 : 100, step = n > 3 ? 86 : 114;
    p.options.forEach((s, i) => option(70, 372 + i * step, 640, h, p.popular ? String(i+1) : LETTERS[i], s.toLocaleUpperCase('vi'), false)); hero(985, 535, 440, 310, .66, true);
  } else if (p.template === 2) {
    if (pic) hero(1010, 370, 460, 460); else at(1070, 400, .95, .12, () => txt('?', 0, 220, 680, { fill: '#ff2f5f', stroke: '#fff', lw: 60 }));
    txt(p.line1, 70, 220, 165, { align: 'left', max: 740 }); txt(p.line2, 70, 410, 185, { align: 'left', fill: YELLOW, max: 690 });
    if (p.badge) pill(330, 560, 520, 120, INK, p.badge, 58); if (!pic) bulb(745, 570, .5, .6);
  } else {
    txt(p.line1, 60, 215, 190, { align: 'left', max: 720 }); txt(p.line2, 60, 440, 215, { align: 'left', fill: YELLOW, max: 740 });
    (p.popular ? ['1','2','3'] : ['A', 'B', 'C']).forEach((l, i) => { disc(165 + i * 185, 600, 82, '#fff'); disc(165 + i * 185, 600, 68, [RED, '#22c55e', '#ff8a00'][i]); txt(l, 165 + i * 185, 633, 92, { lw: 0 }); });
    hero(1035, 365, 430, 520, .9);
  }
}
