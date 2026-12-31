// Tools shared by every look of a "fit the wall" video: sizes, easing, colours, the camera, cut-outs and the
// engine that is drawing right now. Canvas 2D only: the same file runs in a browser.
import { POSES, SHAPES, drawFigure, figure, fit, flip } from './poses.js';

export const W = 1920, H = 1080;
export const FONT = 'BV, "Arial Black", sans-serif', Q = 4; // the light layer is a quarter of the size

// ---------- small helpers ----------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ramp = (v, a, b) => clamp((v - a) / (b - a));
export const soft = v => v * v * (3 - 2 * v);
export const out = v => 1 - (1 - v) ** 3;
export const pop = v => (v <= 0 ? 0 : 1 + 2.9 * (v - 1) ** 3 + 1.9 * (v - 1) ** 2);
export const lerp = (a, b, k) => a + (b - a) * k;
export const rand = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
export const tone = (c, k) => '#' + hex(c).map(v => Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)).toString(16).padStart(2, '0')).join('');
/** Smooth curve through (x, y, slope) points. */
export const curve = pts => x => {
  let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0, m0] = pts[i], [x1, y1, m1] = pts[i + 1], d = x1 - x0, u = clamp((x - x0) / d), a = u * u * (3 - 2 * u), b = u * (1 - u) ** 2, c = -u * u * (1 - u);
  return y0 + (y1 - y0) * a + d * (m0 * b + m1 * c);
};

// One engine per canvas size; `E.S` is its scale (1 draws 1920x1080) and `E.look` the look of the video being drawn.
export let E;
export const setEngine = e => { E = e; };
export const make = (w, h) => E.make(Math.max(1, Math.ceil(w - 1e-6)), Math.max(1, Math.ceil(h - 1e-6)));
export const ctxOf = (w, h) => make(w, h).getContext('2d');
export function once(store, key, most, draw) {
  if (!store.has(key)) { store.set(key, draw()); if (store.size > most) store.delete(store.keys().next().value); }
  return store.get(key);
}

export function say(x, s, X, Y, size, { fill = '#fff', line = null, lw = size * .16, align = 'center', lean = -.2, alpha = 1, scale = 1, max = Infinity } = {}) {
  if (alpha <= 0 || scale <= 0) return;
  x.save(); x.translate(X, Y); x.scale(scale, scale); x.transform(1, 0, lean, 1, 0, 0); x.globalAlpha *= alpha;
  x.font = `${size}px ${FONT}`; const w = x.measureText(s).width; if (w > max) x.scale(max / w, max / w);
  x.textAlign = align; x.lineJoin = 'round';
  if (line) { x.strokeStyle = line; x.lineWidth = lw; x.strokeText(s, 0, 0); }
  x.fillStyle = fill; x.fillText(s, 0, 0); x.restore();
}
export const poly = (x, pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); };
export const box = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

// ---------- camera ----------
// One unit is about the height of a door frame's half; the wall is 1.8 high and stands on the floor.
export const FRAME = 6; // distance of the frame the walls come out of
export function view(mode, side = 0) {
  const v = { f: 1200, cy: H / 2, cam: .9, wh: 1.8, x: 0, w: W, cx: W / 2, lane: 1.8, ww: 3.2 };
  return mode === 'versus' ? { ...v, x: side * W / 2, w: W / 2, cx: W / 4 + side * W / 2, lane: 1.14, ww: 1.8, side } : v;
}
export const at = (v, X, Y, Z) => [v.cx + v.f * X / Z, v.cy + v.f * (v.cam - Y) / Z];

// ---------- cut-outs ----------
/** Turns a painted shape into a clean cut-out: joints and armpits become round, plus a rim around it. */
export function carve(paint, w, h, r) {
  const S = E.S, a = ctxOf(w * S, h * S); a.scale(S, S); a.fillStyle = '#fff'; paint(a);
  const m = make(w * S, h * S).getContext('2d', { willReadFrequently: true }); m.filter = `blur(${r * S}px)`; m.drawImage(a.canvas, 0, 0); m.filter = 'none';
  const pw = m.canvas.width, ph = m.canvas.height, img = m.getImageData(0, 0, pw, ph), rim = ctxOf(pw, ph), edge = rim.createImageData(pw, ph), p = img.data, q = edge.data;
  for (let i = 0; i < p.length; i += 4) { const v = p[i + 3]; p[i] = p[i + 1] = p[i + 2] = q[i] = q[i + 1] = q[i + 2] = 255; p[i + 3] = (v - 118) * 13; q[i + 3] = (v - 34) * 11; }
  m.putImageData(img, 0, 0); rim.putImageData(edge, 0, 0);
  return { mask: m.canvas, rim: rim.canvas };
}
/** The shape `c` in one colour or gradient; a gradient is given in the units the shape was painted in. */
export const tinted = (c, fill) => { const x = ctxOf(c.width, c.height); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.scale(E.S, E.S); x.fillStyle = typeof fill === 'function' ? fill(x) : fill; x.fillRect(0, 0, c.width / E.S + 1, c.height / E.S + 1); return x.canvas; };

// ---------- the walls of a video, built once and kept ----------
export const shapeOf = r => (r.mode === 'coop' ? SHAPES[r.shape] : r.flip ? flip(POSES[r.pose]) : POSES[r.pose]);
export const wallName = r => (r.mode === 'coop' ? 'two ' + r.shape : 'one ' + r.pose + (r.flip ? ' flipped' : ''));
export const poseWall = (v, colour, name, who) => once(E.walls, `${E.look.name} ${v.ww} ${colour} ${name}`, 4, () => E.look.buildWall(v, colour, (x, w, h) => { const f = figure(who), t = fit(f, w * .06, h * .1, w * .88, h * .84, h * .8); drawFigure(x, f, t.ox, t.oy, t.k); }));
export const titleWall = (v, show) => once(E.walls, `${E.look.name} title ` + show.title.join('\n'), 4, () => E.look.buildWall(v, 'lemon', (x, w, h) => {
  const line = (s, size, y) => { x.font = `${size}px ${FONT}`; const k = Math.min(1, w * .95 / x.measureText(s).width); x.font = `${size * k}px ${FONT}`; x.fillText(s, w / 2, y); }; // long names shrink to fit
  x.textAlign = 'center'; line(show.title[0], h * .27, h * .34); line(show.title[1], h * .54, h * .8);
}));

/** Adds the light layer to the picture, once tight and once wide. */
export function shine({ A, G, B }) {
  A.save(); A.globalCompositeOperation = 'lighter'; A.imageSmoothingEnabled = true;
  for (const [r, a] of [[2.2, .75], [9, .62]]) { B.clearRect(0, 0, B.canvas.width, B.canvas.height); B.filter = `blur(${r * E.S}px)`; B.drawImage(G.canvas, 0, 0); B.filter = 'none'; A.globalAlpha = a; A.drawImage(B.canvas, 0, 0, W, H); }
  A.restore();
}
