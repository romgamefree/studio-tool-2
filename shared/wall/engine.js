// Draws any frame of a "fit the wall" video. Every picture depends only on the beat, so frames can be made in any
// order and by several processes at once. Canvas 2D only: the same file runs in a browser.
import { POSES, STAND, between, drawFigure, figure, fit } from './poses.js';
import { BEAT, FPS } from './model.js';
import { E, FONT, FRAME, H, Q, W, at, box, carve, clamp, ctxOf, curve, lerp, make, once, out, poly, pop, poseWall, ramp, rand, rgba, say, setEngine, shapeOf, shine, soft, tinted, titleWall, tone, view, wallName } from './kit.js';
import neon from './looks/neon.js';
import paper from './looks/paper.js';
import ocean from './looks/ocean.js';

export { W, H };


export const THEMES = {
  violet: { deep: '#4a0a7a', dark: '#07010f', shape: 'hex', rings: ['#ff2bd6', '#8f3dff', '#ff2bd6', '#4f5bff'], rail: '#ff3ea5', edge: '#ff4fd8', chevron: '#ff9ff0', arrow: '#ffd60a', floor: ['#160226', '#3a0761'], sign: ['#ff5ad1', '#6f7bff'] },
  ice: { deep: '#0a3f7a', dark: '#01060f', shape: 'tri', rings: ['#19d3ff', '#ff3df0', '#19d3ff', '#7a5cff'], rail: '#ff4d9d', edge: '#19c8ff', chevron: '#c9f6ff', arrow: '#6dffb0', floor: ['#020d24', '#07346b'], sign: ['#35e0ff', '#ff66e0'] },
  pink: { deep: '#7a0a4c', dark: '#0f0109', shape: 'square', rings: ['#ff2e93', '#ff7a3d', '#ff2e93', '#c93dff'], rail: '#ffb400', edge: '#ff4fa8', chevron: '#ffd0e8', arrow: '#fff36b', floor: ['#2a0218', '#8a0f55'], sign: ['#ff5aa8', '#ffc83d'] },
  blue: { deep: '#0a3a8a', dark: '#01040f', shape: 'square', rings: ['#2d8bff', '#22e0ff', '#2d8bff', '#6a5cff'], rail: '#00e0c6', edge: '#35b4ff', chevron: '#d3ecff', arrow: '#7dfbff', floor: ['#020b2a', '#0c4aa8'], sign: ['#3fb4ff', '#3dffd0'] },
};
export const WALLS = {
  lemon: ['#fff31f', '#ffc800'], aqua: ['#5ff3ff', '#0db6ff'], lime: ['#c8ff3d', '#3fdf6b'],
  orange: ['#ffc23d', '#ff6a1a'], rose: ['#ff9ae2', '#ff3d9a'], sky: ['#8fd0ff', '#4a7bff'],
};

// One engine per canvas size. `scale` 1 draws 1920x1080; a smaller value draws the same picture smaller and faster.
export function createEngine(createCanvas, scale = 1) {
  const env = { make: createCanvas, S: scale, layers: null, kept: new Map(), walls: new Map() }, use = f => (...a) => { setEngine(env); return f(...a); };
  return { scale, frame: use(drawFrame), thumb: use(drawThumb), forget: () => { env.kept.clear(); env.walls.clear(); } };
}
// ---------- stage ----------
const RINGS = {
  hex: [[-2.7, 0], [-3.3, 1.5], [-1.9, 3.1], [1.9, 3.1], [3.3, 1.5], [2.7, 0]],
  tri: [[-3.9, 0], [0, 4.1], [3.9, 0]],
  square: [[-2.5, 0], [-2.5, 2.9], [2.5, 2.9], [2.5, 0]],
};

function backdrop(v, th) {
  return once(E.kept, `bg ${v.x} ${v.w} ${th.deep}`, 40, () => {
    const c = make(v.w, H), x = c.getContext('2d'), cx = v.cx - v.x, g = x.createRadialGradient(cx, v.cy, 20, cx, v.cy, W * .62);
    g.addColorStop(0, tone(th.deep, 1.25)); g.addColorStop(.28, th.deep); g.addColorStop(.62, tone(th.deep, .32)); g.addColorStop(1, th.dark);
    x.fillStyle = g; x.fillRect(0, 0, v.w, H);
    x.lineWidth = 2; // faint panel seams that run to the vanishing point
    for (let i = 0; i < 26; i++) { const a = Math.PI * (1.02 + .96 * i / 25), r = 1400; x.strokeStyle = rgba(th.rings[i % 2], .1); x.beginPath(); x.moveTo(cx + Math.cos(a) * 60, v.cy + Math.sin(a) * 60); x.lineTo(cx + Math.cos(a) * r, v.cy + Math.sin(a) * r); x.stroke(); }
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${.15 + .5 * rand(i)})`; const s = 1 + 2 * rand(i + 500); x.fillRect(rand(i + 100) * v.w, rand(i + 200) * H * .55, s, s); }
    return c;
  });
}

/** The metal portal, drawn once. */
function portal(v, th) {
  return once(E.kept, `portal ${v.ww} ${th.rail}`, 40, () => {
    const k = v.f / FRAME, t = .23 * k, w = (v.ww + .08) * k, h = (v.wh + .05) * k, c = make(Math.ceil(w + 2 * t + 60), Math.ceil(h + t + 60)), x = c.getContext('2d');
    x.translate(30, 40);
    const tube = (X, Y, w, h, up) => { const g = up ? x.createLinearGradient(X, 0, X + w, 0) : x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#5b6072'); g.addColorStop(.35, '#f3f5ff'); g.addColorStop(.6, '#a3a9bd'); g.addColorStop(1, '#3a3e4e'); x.fillStyle = g; x.fillRect(X, Y, w, h); };
    const lattice = (X, Y, len, up) => {
      const n = Math.max(3, Math.round(len / (t * .95))), d = len / n;
      for (const [c, lw] of [['#2a2d3b', 8], ['#c3c8da', 4]]) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (let i = 0; i < n; i++) { const a = i * d, b = a + d; for (const [p, q] of [[[4, a], [t - 4, b]], [[t - 4, a], [4, b]]]) { x.moveTo(X + (up ? p[0] : p[1]), Y + (up ? p[1] : p[0])); x.lineTo(X + (up ? q[0] : q[1]), Y + (up ? q[1] : q[0])); } } x.stroke(); }
    };
    x.fillStyle = 'rgba(6,4,16,.82)'; x.fillRect(0, 0, w + 2 * t, t); x.fillRect(0, 0, t, h + t); x.fillRect(w + t, 0, t, h + t);
    lattice(0, t, h, true); lattice(w + t, t, h, true); lattice(0, 0, w + 2 * t, false);
    for (const X of [0, t - 7, w + t, w + 2 * t - 7]) tube(X, 0, 7, h + t, true);
    for (const Y of [0, t - 7]) tube(0, Y, w + 2 * t, 7, false);
    for (const X of [0, w + t]) { x.fillStyle = '#20222e'; box(x, X - 5, -5, t + 10, t + 10, 8); x.fill(); x.strokeStyle = '#d5d9ea'; x.lineWidth = 3; x.stroke(); }
    for (let i = 0; i < 4; i++) { const X = t + w * (.14 + .24 * i); x.fillStyle = '#12131c'; box(x, X - 15, -24, 30, 26, 7); x.fill(); x.strokeStyle = '#8d93a8'; x.lineWidth = 2; x.stroke(); } // lamps
    return { c, dx: 30 + t + w / 2, dy: 40 + t + h, t, w, h };
  });
}

/** Tunnel, runway, rails and portal at beat `b`. `A` is the picture, `G` the layer of light. */
function stage(A, G, v, th, b) {
  const beat = 1 + .35 * Math.exp(-(b - Math.floor(b)) * 5), P = (X, Y, Z) => at(v, X, Y, Z);
  A.drawImage(backdrop(v, th), v.x, 0);

  const [hx, hy] = [v.cx, v.cy], halo = G.createRadialGradient(hx, hy, 0, hx, hy, 420);
  halo.addColorStop(0, rgba(th.rings[0], .5 * beat / 1.35)); halo.addColorStop(1, rgba(th.rings[0], 0)); G.fillStyle = halo; G.fillRect(v.x, 0, v.w, H);

  // neon arches rush towards the viewer
  const gap = 2.4, n = 15, run = b * gap / 2, base = Math.floor(run / gap), off = run - base * gap, arches = [];
  for (let i = n - 1; i >= 0; i--) { const Z = 1.1 + (i + 1) * gap - off, fade = soft(ramp(Z, 1.5, 4.2)) * (1 - soft(ramp(Z, 22, 36))); if (fade > .01) arches.push([Z, th.rings[(i + base) % th.rings.length], fade]); }
  const arch = (x, Z, flip) => { x.beginPath(); RINGS[th.shape].forEach(([X, Y], i) => { const p = P(X, flip ? -Y : Y, Z); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); };
  A.lineJoin = G.lineJoin = 'round';
  for (const [Z, c, fade] of arches) {
    const w = clamp(.07 * v.f / Z, 1.5, 30);
    arch(A, Z); A.strokeStyle = rgba(c, fade); A.lineWidth = w; A.stroke(); A.strokeStyle = `rgba(255,255,255,${.75 * fade})`; A.lineWidth = w * .34; A.stroke();
    arch(G, Z); G.strokeStyle = rgba(c, fade * .8 * beat / 1.1); G.lineWidth = w * 1.7; G.stroke();
  }

  // runway with reflections
  const floor = [P(-v.lane, 0, 900), P(v.lane, 0, 900), P(v.lane, 0, 1.9), P(-v.lane, 0, 1.9)], g = A.createLinearGradient(0, v.cy, 0, H);
  g.addColorStop(0, th.floor[0]); g.addColorStop(1, th.floor[1]); poly(A, floor); A.fillStyle = g; A.fill();
  poly(G, floor); G.save(); G.globalCompositeOperation = 'destination-out'; G.globalAlpha = .85; G.fill(); G.restore();
  A.save(); poly(A, floor); A.clip();
  for (const [Z, c, fade] of arches) { arch(A, Z, true); A.strokeStyle = rgba(c, fade * .3); A.lineWidth = clamp(.12 * v.f / Z, 2, 60); A.stroke(); }
  for (let i = 0; i < 9; i++) { const Z = 2 + i * 1.2 - (run % 1.2), [, y] = P(0, 0, Math.max(1.9, Z)); A.fillStyle = 'rgba(0,0,0,.28)'; A.fillRect(v.x, y, v.w, clamp(9 / Z, 1, 5)); } // tile joints
  A.restore();

  // chevrons that run with the beat
  const wide = v.lane * .46, cg = 1.02, cr = (b * cg) % cg;
  for (let i = 11; i >= 0; i--) {
    const Z = 1.55 + (i + 1) * cg - cr, fade = 1 - soft(ramp(Z, 7, 12)), lit = .62 + .38 * Math.cos((i - b * 1.5) * 2.1), t = .27; if (fade <= 0) continue;
    const pts = [P(-wide, 0, Z + .52), P(0, 0, Z), P(wide, 0, Z + .52), P(wide, 0, Z + .52 + t), P(0, 0, Z + t), P(-wide, 0, Z + .52 + t)];
    poly(A, pts); A.fillStyle = rgba(th.chevron, fade * (.55 + .45 * lit)); A.fill(); poly(G, pts); G.fillStyle = rgba(th.edge, fade * .5 * lit); G.fill();
  }

  // rails, posts and arrow lights on both sides
  for (const s of [-1, 1]) {
    const X = s * (v.lane + .07), strip = (y0, y1, z0, z1, x0 = X, x1 = X) => [P(x0, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y0, z1)];
    const skirt = strip(-.16, 0, 1.5, FRAME); poly(A, skirt); A.fillStyle = tone(th.floor[1], .55); A.fill();
    for (let z = 2; z < FRAME; z += .8) { const p = strip(0, .56, z, z + .07); poly(A, p); A.fillStyle = tone(th.rail, .38); A.fill(); }
    for (let i = 0; i < 3; i++) { // three groups of three arrows
      const z0 = 2.35 + i * 1.15;
      for (let k = 0; k < 3; k++) {
        const z = z0 + k * .24, on = .35 + .65 * clamp(Math.cos((k + i * 3 + b * 2) * 2.094)), y = .29, hh = .15, d = .17, t = .1;
        const pts = [P(X, y, z), P(X, y + hh, z + d), P(X, y + hh, z + d + t), P(X, y, z + t), P(X, y - hh, z + d + t), P(X, y - hh, z + d)];
        poly(A, pts); A.fillStyle = rgba(th.arrow, .45 + .55 * on); A.fill(); poly(G, pts); G.fillStyle = rgba(th.arrow, on * .75); G.fill();
      }
    }
    for (const [y, r] of [[.1, .018], [.5, .026], [.6, .034]]) {
      const p = strip(y - r, y + r, 1.4, FRAME); poly(A, p); A.fillStyle = th.rail; A.fill(); poly(G, p); G.fillStyle = rgba(th.rail, .8); G.fill();
      const q = strip(y - r * .1, y + r * .5, 1.4, FRAME); poly(A, q); A.fillStyle = 'rgba(255,255,255,.75)'; A.fill();
    }
    const e = [P(s * (v.lane - .05), 0, 1.5), P(s * v.lane, 0, 1.5), P(s * v.lane, 0, 30), P(s * (v.lane - .05), 0, 30)];
    poly(A, e); A.fillStyle = tone(th.edge, 1.55); A.fill(); poly(G, e); G.fillStyle = th.edge; G.fill();
  }

  // portal with swinging lamps
  const p = portal(v, th), [fx, fy] = P(0, 0, FRAME);
  G.save(); G.globalCompositeOperation = 'destination-out'; G.fillRect(fx - p.w / 2 - p.t, fy - p.h - p.t, p.w + 2 * p.t, p.t); for (const s of [-1, 1]) G.fillRect(fx + s * (p.w / 2 + p.t / 2) - p.t / 2, fy - p.h, p.t, p.h); G.restore();
  A.drawImage(p.c, fx - p.dx, fy - p.dy);
  for (const [x, a, c] of [[A, .95, tone(th.edge, 1.4)], [G, .9, th.edge]]) { x.strokeStyle = c; x.globalAlpha = a; x.lineWidth = 5; x.beginPath(); x.moveTo(fx - p.w / 2 - 1, fy); x.lineTo(fx - p.w / 2 - 1, fy - p.h - 1); x.lineTo(fx + p.w / 2 + 1, fy - p.h - 1); x.lineTo(fx + p.w / 2 + 1, fy); x.stroke(); x.globalAlpha = 1; }
  for (let i = 0; i < 4; i++) {
    const X = fx - p.w / 2 + p.w * (.14 + .24 * i), Y = fy - p.h - p.t - 14, a = -Math.PI / 2 + (i - 1.5) * .34 + Math.sin(b * Math.PI / 4 + i * 1.7) * .32, L = 760, sp = .075, gr = G.createLinearGradient(X, Y, X + Math.cos(a) * L, Y + Math.sin(a) * L);
    gr.addColorStop(0, rgba(tone(th.rings[i % 2], 1.5), .5)); gr.addColorStop(1, rgba(th.rings[i % 2], 0)); G.fillStyle = gr; poly(G, [[X, Y], [X + Math.cos(a - sp) * L, Y + Math.sin(a - sp) * L], [X + Math.cos(a + sp) * L, Y + Math.sin(a + sp) * L]]); G.fill();
    A.fillStyle = '#fff'; A.beginPath(); A.arc(X, Y + 2, 7, 0, 7); A.fill();
  }
}

/** Sparks that fly past the camera. */
function sparks(A, G, v, th, b) {
  for (let i = 0; i < 46; i++) {
    const Z = 12 - ((b * .9 + rand(i) * 12) % 11.2), a = rand(i + 40) * Math.PI * 2, r = 1.5 + 2.2 * rand(i + 80), X = Math.cos(a) * r, Y = Math.abs(Math.sin(a)) * r + .1, p = at(v, X, Y, Z), q = at(v, X, Y, Z + .22), f = (1 - ramp(Z, 8, 12)) * ramp(Z, .8, 1.6);
    if (f <= 0 || p[0] < v.x || p[0] > v.x + v.w) continue;
    for (const [x, c, w] of [[A, `rgba(255,255,255,${.7 * f})`, 7 / Z], [G, rgba(th.rings[i % 3], .8 * f), 16 / Z]]) { x.strokeStyle = c; x.lineWidth = clamp(w, 1, 9); x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); x.lineCap = 'butt'; }
  }
}

/** The "GET READY" sign inside the portal; `y` 0 is in place, 1 is lifted out of sight. */
function sign(A, G, v, th, y, b, t) {
  if (y >= 1) return;
  const p = portal(v, th), [fx, fy] = at(v, 0, 0, FRAME), X = fx - p.w / 2, Y = fy - p.h, dy = -y * p.h, on = .8 + .2 * Math.cos(b * Math.PI * 2), k = Math.min(1, v.ww / 2.4);
  for (const x of [A, G]) { x.save(); x.beginPath(); x.rect(X, Y, p.w, p.h); x.clip(); x.translate(0, dy); }
  const g = A.createLinearGradient(0, Y, 0, fy); g.addColorStop(0, '#0c0620'); g.addColorStop(1, '#1d0d42'); A.fillStyle = g; A.fillRect(X, Y, p.w, p.h);
  A.strokeStyle = 'rgba(255,255,255,.05)'; A.lineWidth = 2; for (let r = 0; r < 12; r++) for (let c = -1; c < 14; c++) A.strokeRect(X + c * 60 + (r % 2) * 30, Y + r * 32, 60, 32);
  G.save(); G.globalCompositeOperation = 'destination-out'; G.fillRect(X, Y, p.w, p.h); G.restore();
  [[t.ready1, -28, th.sign[0]], [t.ready2, 92, th.sign[1]]].forEach(([s, oy, c]) => {
    say(A, s, fx, Y + p.h / 2 + oy * k * 1.05, 116 * k, { fill: tone(c, 1.75), line: c, lw: 9, lean: 0, max: p.w * .86 });
    say(G, s, fx, Y + p.h / 2 + oy * k * 1.05, 116 * k, { fill: rgba(c, .5 * on), line: rgba(c, .9 * on), lw: 14, lean: 0, max: p.w * .86 });
  });
  for (const x of [A, G]) { x.strokeStyle = rgba(th.sign[0], x === A ? .9 : .7 * on); x.lineWidth = 6; box(x, X + 14, Y + 14, p.w - 28, p.h - 28, 18); x.stroke(); x.restore(); }
}

// ---------- walls ----------

function buildWall(v, colour, paint) {
  const U = v.ww > 2 ? 800 : 1000, w = Math.round(v.ww * U), h = Math.round(v.wh * U), { mask, rim } = carve(x => paint(x, w, h), w, h, 15), x = ctxOf(w * E.S, h * E.S), [c1, c2] = WALLS[colour]; x.scale(E.S, E.S);
  const g = x.createLinearGradient(0, 0, w * .35, h); g.addColorStop(0, c1); g.addColorStop(1, c2);
  box(x, 0, 0, w, h, 34); x.fillStyle = g; x.fill(); x.save(); x.clip();
  x.strokeStyle = tone(c2, .82); x.globalAlpha = .28; x.lineWidth = 5; for (let r = 0; r <= 6; r++) for (let c = -1; c <= Math.ceil(v.ww * 2.5); c++) x.strokeRect(c * 320 + (r % 2) * 160, r * h / 6, 320, h / 6); // foam blocks
  x.globalAlpha = 1; const shine = x.createLinearGradient(0, 0, w, h); shine.addColorStop(.1, 'rgba(255,255,255,.0)'); shine.addColorStop(.24, 'rgba(255,255,255,.34)'); shine.addColorStop(.38, 'rgba(255,255,255,0)'); x.fillStyle = shine; x.fillRect(0, 0, w, h); x.restore();
  box(x, 11, 11, w - 22, h - 22, 26); x.strokeStyle = tone(c1, 1.6); x.lineWidth = 12; x.stroke(); box(x, 3, 3, w - 6, h - 6, 32); x.strokeStyle = tone(c2, .5); x.lineWidth = 7; x.stroke();
  x.drawImage(rim, 0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0, w, h);
  const side = tinted(mask, x => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, tone(c2, .34)); g.addColorStop(1, tone(c1, .66)); return g; });
  return { mask, face: x.canvas, side, dark: tinted(mask, '#06000f'), colour: c1 };
}

/** A slab with a hole, `Z` away. You look through the hole at the stage behind, and see the slab's thickness. */
function drawWall(A, G, T, v, wall, Z, { alpha = 1, shade = .5 } = {}) {
  const place = z => { const s = v.f / z, w = v.ww * s, h = v.wh * s; return [v.cx - w / 2, v.cy + v.cam * s - h, w, h]; }, front = place(Z), back = place(Z + .2), y = front[1] + front[3];
  if (y < H) { const z = Z * .74, q = at(v, 0, 0, z)[1], g = A.createLinearGradient(0, y, 0, q); g.addColorStop(0, rgba(wall.colour, .46 * alpha)); g.addColorStop(1, rgba(wall.colour, 0)); A.fillStyle = g; poly(A, [at(v, -v.ww / 2, 0, Z), at(v, v.ww / 2, 0, Z), at(v, v.ww / 2, 0, z), at(v, -v.ww / 2, 0, z)]); A.fill(); } // light on the floor
  A.globalAlpha = alpha * shade; A.drawImage(wall.dark, ...front);
  T.clearRect(0, 0, W, H); T.drawImage(wall.side, ...front); T.globalCompositeOperation = 'destination-out'; T.drawImage(wall.mask, ...back); T.globalCompositeOperation = 'source-over';
  A.globalAlpha = alpha; A.drawImage(T.canvas, 0, 0, W, H); A.drawImage(wall.face, ...front); A.globalAlpha = 1;
  G.save(); G.globalCompositeOperation = 'destination-out'; G.globalAlpha = alpha; G.drawImage(wall.face, ...front); G.globalAlpha = alpha * .45; G.drawImage(wall.dark, ...front); G.restore();
}

// Distance of the wall over the 20 beats: waits, flies in, slows down while you hold the pose, bursts past.
const flight = curve([[12, FRAME, 0], [18.2, 2.12, -.34], [19.55, 1.7, -.4], [20, .92, -3.4]]);

// ---------- people ----------
function person(A, pose, X, Y, k, { fill = ['#ffffff', '#cfd6ff'], line = '#1a0840' } = {}) {
  const w = Math.ceil(k * 1.5), h = Math.ceil(k * 1.35), f = figure(pose), c = carve(x => drawFigure(x, f, w / 2, h - k * .06, k), w, h, k * .013), g = x => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]); return g; };
  if (line) A.drawImage(tinted(c.rim, line), X - w / 2, Y - h + k * .06, w, h);
  A.drawImage(tinted(c.mask, g), X - w / 2, Y - h + k * .06, w, h);
}

// ---------- overlays ----------
function warning({ A, G, light, after }, b, versus, text) { // two pulses with the siren
  const k = b < 4 || b > 8 ? 0 : Math.sin(Math.PI * ramp(b % 2, 0, 1.6)) ** .8, slide = Math.min(out(ramp(b, 3.8, 4.4)), 1 - soft(ramp(b, 7.5, 8))); if (slide <= 0) return;
  const s = .9 + .16 * k, tri = r => [[0, -r], [r * .98, r * .72], [-r * .98, r * .72]].map(([x, y]) => [W / 2 + x * s, H / 2 + 14 + y * s]), sign = (x, fill) => { x.lineJoin = 'round'; poly(x, tri(178)); x.fillStyle = fill; x.fill(); x.strokeStyle = '#ff2742'; x.lineWidth = 26; x.stroke(); };
  light.push(() => {
    const red = once(E.kept, 'red', 40, () => { const c = make(480, 270), x = c.getContext('2d'), g = x.createRadialGradient(240, 135, 60, 240, 135, 290); g.addColorStop(0, 'rgba(255,0,40,.12)'); g.addColorStop(1, 'rgba(255,0,40,.95)'); x.fillStyle = g; x.fillRect(0, 0, 480, 270); return c; });
    A.globalAlpha = k * .7; A.drawImage(red, 0, 0, W, H); A.globalAlpha = 1; G.globalAlpha = k; sign(G, 'rgba(90,0,14,.5)'); G.globalAlpha = 1;
  });
  after.push(() => {
    if (k > .02) { A.globalAlpha = Math.min(1, k * 1.5); sign(A, 'rgba(52,0,12,.94)'); say(A, '!', W / 2, H / 2 + 98 * s, 226 * s, { fill: '#ffe14d', lean: 0 }); A.globalAlpha = 1; }
    for (const e of [-1, 1]) { // hazard tapes
      const h = 78, y = e < 0 ? -h + h * slide : H - h * slide; A.save(); A.beginPath(); A.rect(0, y, W, h); A.clip(); A.fillStyle = '#ffd60a'; A.fillRect(0, y, W, h); A.fillStyle = '#14060a';
      for (let i = -2; i < 26; i++) { const x0 = i * 84 + ((e * b * 42) % 84); poly(A, [[x0, y + h], [x0 + 42, y + h], [x0 + 42 + h * .8, y], [x0 + h * .8, y]]); A.fill(); }
      for (const X of versus ? [W * .16, W * .84] : [W / 2]) { A.fillStyle = '#14060a'; box(A, X - 270, y + 8, 540, h - 16, 12); A.fill(); say(A, text, X, y + h / 2 + 17, 47, { fill: k > .3 ? '#ffd60a' : '#a88f1c', max: 480 }); }
      A.restore();
    }
  });
}

function bigText({ A, G, light, after }, s, X, Y, size, colour, u, { life = 2.4, max = 1600 } = {}) { // pops in, stays, leaves; `u` in beats
  if (u <= 0 || u >= life) return; const o = { alpha: 1 - soft(ramp(u, life - .5, life)), scale: pop(ramp(u, 0, .55)) * (1 + .03 * Math.min(u, 2.5)), max };
  light.push(() => say(G, s, X, Y, size, { ...o, fill: rgba(colour, .8), line: colour, lw: size * .24 }));
  after.push(() => { say(A, s, X, Y + size * .05, size, { ...o, fill: '#12022a', line: '#12022a', lw: size * .27 }); say(A, s, X, Y, size, { ...o, fill: '#fff', line: colour, lw: size * .15 }); });
}

function count({ A, G, light, after }, b, X, Y, th, go) {
  const i = Math.floor(b), u = b - i, s = { 9: '3', 10: '2', 11: '1', 12: go }[i]; if (!s) return;
  const c = { 9: '#1fd368', 10: '#ffb300', 11: '#ff2f55', 12: th.edge }[i], o = { alpha: ramp(u, 0, .12) * (1 - soft(ramp(u, .72, 1))), scale: 1 + 1.5 * (1 - out(ramp(u, 0, .3))) }, r = 90 + 190 * out(u), ring = x => { x.strokeStyle = rgba(c, .8 * (1 - u)); x.lineWidth = 10 * (1 - u) + 1; x.beginPath(); x.arc(X, Y - 82, r, 0, 7); x.stroke(); };
  light.push(() => { say(G, s, X, Y, 230, { ...o, fill: c, line: c, lw: 46, max: 1500 }); ring(G); });
  after.push(() => { ring(A); say(A, s, X, Y + 9, 230, { ...o, fill: '#12022a', line: '#12022a', lw: 46, max: 1500 }); say(A, s, X, Y, 230, { ...o, fill: '#fff', line: c, lw: 28, max: 1500 }); });
}

function confetti(A, u, seed) { // u in beats since the wall went by
  if (u <= 0 || u > 5) return; const t = u * BEAT, cs = ['#ffd60a', '#ff3ea5', '#22e0ff', '#7dff5a', '#ffffff', '#a86bff'];
  for (let i = 0; i < 110; i++) {
    const s = i % 2 ? 1 : -1, n = seed * 200 + i, vx = -s * (380 + 900 * rand(n)), vy = -(760 + 900 * rand(n + 7)), X = W / 2 + s * 1000 + vx * t * (1 - .12 * t), Y = 1000 + vy * t + 640 * t * t, a = 1 - ramp(u, 3.6, 5); if (Y > H + 40) continue;
    A.save(); A.globalAlpha = a; A.translate(X, Y); A.rotate(t * (4 + 8 * rand(n + 3)) + i); A.scale(1, Math.cos(t * (9 + 6 * rand(n + 5)) + i)); A.fillStyle = cs[i % 6]; A.fillRect(-11, -7, 22, 14); A.restore();
  }
}

function badge(A, G, X, Y, s, c) { // player marker: visor head and label
  for (const x of [G, A]) {
    x.save(); x.translate(X, Y); x.strokeStyle = x === A ? tone(c, 1.5) : c; x.lineWidth = x === A ? 5 : 10; x.lineCap = 'round';
    x.beginPath(); x.arc(0, -30, 27, Math.PI, 0); x.lineTo(27, -14); x.arc(0, -14, 27, 0, Math.PI); x.closePath(); x.stroke(); box(x, -33, -36, 66, 24, 11); x.stroke(); x.beginPath(); x.arc(0, 62, 46, Math.PI * 1.16, Math.PI * 1.84); x.stroke(); x.restore();
  }
  say(A, s, X, Y + 74, 46, { fill: '#fff', line: c, lw: 9 });
}

function hud(A, G, part, total, th, b, t) {
  say(A, `${t.level} ${part.i + 1}/${total}`, 56, H - 42, 58, { align: 'left', fill: '#fff', line: '#12022a', lw: 14, max: 760 });
  const next = part.next; if (!next) return;
  const X = W - 112, Y = H - 96, who = next.mode === 'versus' ? [{ pose: next.poses[0], x: -.62 }, { pose: next.poses[1], x: .62 }] : shapeOf(next), f = figure(who), q = fit(f, X - 58, Y - 50, 116, 92, 88);
  say(A, t.next, X - 96, H - 78, 46, { align: 'right', fill: '#fff', line: '#12022a', lw: 12, max: 420 });
  A.fillStyle = WALLS[next.mode === 'versus' ? 'rose' : next.wall][0]; A.beginPath(); A.arc(X, Y, 80, 0, 7); A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 6; A.stroke(); A.fillStyle = '#16042c'; drawFigure(A, f, q.ox, q.oy, q.k);
}

function versusBar(A, G, b, plates) {
  for (const x of [G, A]) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff'); g.addColorStop(1, '#ffe14d'); x.fillStyle = g; x.globalAlpha = x === A ? 1 : .8; x.fillRect(W / 2 - (x === A ? 5 : 12), 0, x === A ? 10 : 24, H); x.globalAlpha = 1; }
  for (const [s, c, d, l] of [[-1, '#ff2e93', '#a80a58', 'P1'], [1, '#2d8bff', '#0a3fa8', 'P2']]) { const X = W / 2 + (s < 0 ? -330 : 0); A.globalAlpha = plates; A.fillStyle = d; box(A, X, 34, 330, 92, 46); A.fill(); A.fillStyle = c; box(A, X + 7, 41, 316, 70, 35); A.fill(); say(A, l, W / 2 + s * 205, 103, 62, { fill: '#fff', line: d, lw: 10 }); A.globalAlpha = 1; }
  const k = 1 + .07 * Math.exp(-(b % 1) * 5); A.save(); A.translate(W / 2, 82); A.scale(k, k); A.rotate(Math.PI / 4); A.fillStyle = '#fff'; box(A, -58, -58, 116, 116, 20); A.fill(); A.fillStyle = '#1a0538'; box(A, -48, -48, 96, 96, 14); A.fill(); A.restore(); say(A, 'VS', W / 2 - 4, 106, 66, { fill: '#ffe14d', scale: k });
}

// ---------- looks ----------
// A look is everything that is painted: the place, the wall, the people, the signs and the words. What happens on
// which beat is the same for all of them. A look only has to give what it wants different from the first one.
// `paint` is for the page's colour buttons: [from, to] of a wall, [centre, middle, edge] of a place.
const classic = {
  name: 'classic', glow: true, paint: { wall: k => WALLS[k], theme: k => [THEMES[k].rings[0], THEMES[k].deep, THEMES[k].dark] }, themes: THEMES, versus: { themes: ['pink', 'blue'], walls: ['rose', 'sky'] },
  stage, sparks, sign, buildWall, drawWall, person, warning, bigText, count, confetti, badge, hud, versusBar,
  ui: {
    hit: 1, lean: -.2, players: ['#ff3ea5', '#19c8ff'], pill: ['#ff2e93', '#fff'], plate: ['#1a0538', '#fff'], praise: ['#ff2e93', '#0aa8e6', '#ff8a00', '#16b84e'],
    intro: th => [tone(th.rings[0], .92), th.shape === 'tri' ? '#e62fd6' : '#5a4dff'], thanks: '#ff2bd6', button: ['#ff0f2f', '#5b5f73'],
    veil: 'rgba(8,2,26,.62)', head: ['#fff', '#ff2bd6'], steps: ['#ffd60a', '#22e0ff', '#7dff5a'], card: 'rgba(18,8,48,.92)', cardBg: ['#2a0f66', '#120630', '#3b1a86'], cardText: ['#160434', '#fff'], slab: ['#fff31f', '#ffc800'],
  },
};
const own = (name, look) => ({ ...classic, ...look, name, ui: { ...classic.ui, ...look.ui }, versus: { ...classic.versus, ...look.versus } });
export const LOOKS = { ocean: own('ocean', ocean), paper: own('paper', paper), neon: own('neon', neon), classic };

// ---------- parts of the video ----------
function drawTitle(c, show, b) {
  const { A, G, T } = c, K = E.look, v = view('solo'), th = K.themes[show.theme]; K.stage(A, G, v, th, b); K.sparks(A, G, v, th, b);
  const Z = curve([[0, 15, -9], [2.4, 2.66, -.12], [6.9, 2.3, -.12], [8, .7, -2.6]])(b); K.drawWall(A, G, T, v, titleWall(v, show), Z, { alpha: 1 - soft(ramp(b, 7.6, 8)), shade: .62 });
  c.after.push(() => { const u = ramp(b, 2.6, 3.2) * (1 - ramp(b, 6.7, 7)); if (u > 0) { const y = H - 92; A.globalAlpha = u; A.fillStyle = K.ui.pill[0]; box(A, W / 2 - 430, y - 58, 860, 84, 42); A.fill(); say(A, show.sub, W / 2, y + 6, 56, { max: 780, fill: K.ui.pill[1], lean: K.ui.lean }); A.globalAlpha = 1; } });
}

function drawHowto(c, show, b) {
  const { A, G } = c, K = E.look, ui = K.ui, v = view('solo'), th = K.themes[show.theme], t = show.text, pose = POSES[show.rounds.find(r => r.mode === 'solo')?.pose ?? 'goalpost']; K.stage(A, G, v, th, b + 8); K.sparks(A, G, v, th, b + 8);
  A.fillStyle = ui.veil; A.fillRect(0, 0, W, H); G.fillStyle = 'rgba(0,0,0,.6)'; G.save(); G.globalCompositeOperation = 'destination-out'; G.fillRect(0, 0, W, H); G.restore();
  c.after.push(() => {
    say(A, t.howto, W / 2, 176, 118, { max: 1700, fill: ui.head[0], line: ui.head[1], lw: 20, lean: ui.lean, scale: pop(ramp(b, 0, .6)) });
    [[t.step1, ui.steps[0]], [t.step2, ui.steps[1]], [t.step3, ui.steps[2]]].forEach(([s, col], i) => {
      const u = b - .4 - i * 1.6, k = pop(ramp(u, 0, .7)); if (k <= 0) return; const cw = 540, ch = 660, X = W / 2 + (i - 1) * 590, Y = 640;
      A.save(); A.translate(X, Y); A.scale(k, k); A.fillStyle = ui.card; box(A, -cw / 2, -ch / 2, cw, ch, 44); A.fill(); A.strokeStyle = col; A.lineWidth = 9; A.stroke();
      A.save(); box(A, -cw / 2 + 24, -ch / 2 + 24, cw - 48, 440, 28); A.clip(); const g = A.createLinearGradient(0, -ch / 2, 0, 140); g.addColorStop(0, ui.cardBg[0]); g.addColorStop(1, ui.cardBg[1]); A.fillStyle = g; A.fillRect(-cw / 2, -ch / 2, cw, ch); A.fillStyle = ui.cardBg[2]; A.fillRect(-cw / 2, 88, cw, 60);
      const fy = 104, tall = 330, w = 470, h = 380, slab = (x, q) => { x.save(); x.translate(0, fy - tall * .5); x.scale(q, q); x.translate(0, tall * .5); const g = x.createLinearGradient(-w / 2, -h, w / 2, 0); g.addColorStop(0, ui.slab[0]); g.addColorStop(1, ui.slab[1]); x.fillStyle = g; box(x, -w / 2, -h + 14, w, h, 18); x.fill(); x.globalCompositeOperation = 'destination-out'; drawFigure(x, figure(pose), 0, 0, tall, 5); x.restore(); };
      const layer = (q, a) => { const L = c.card; L.clearRect(0, 0, 540, 660); L.save(); L.translate(270, 330); slab(L, q); L.restore(); A.globalAlpha = a; A.drawImage(L.canvas, -270, -330, 540, 660); A.globalAlpha = 1; };
      if (i === 0) layer(.88 + .05 * Math.exp(-(b % 1) * 4), 1);
      if (i === 1) { const m = Math.max(0, u - .5) % 4, q = m < 2.6 ? soft(ramp(m, .3, 1.1)) : 1 - soft(ramp(m, 3.3, 4)); K.person(A, between(STAND, pose, u > 5 ? 1 : q), 0, fy, tall, { line: null }); }
      if (i === 2) { const m = (Math.max(0, u - .99) % 4) / 4, z = lerp(3.2, .62, m), q = 1 / z, a = ramp(m, 0, .08) * (1 - ramp(q, 1.25, 1.55)), me = () => K.person(A, pose, 0, fy, tall, { line: null }); if (q < 1) { layer(q, a); me(); } else { me(); layer(q, a); } }
      A.restore();
      A.fillStyle = col; A.beginPath(); A.arc(-cw / 2 + 62, ch / 2 - 96, 40, 0, 7); A.fill(); say(A, String(i + 1), -cw / 2 + 62, ch / 2 - 75, 58, { fill: ui.cardText[0], lean: 0 }); say(A, s, -cw / 2 + 120, ch / 2 - 78, 50, { align: 'left', lean: 0, max: 385, fill: ui.cardText[1] }); A.restore();
    });
  });
}

function drawRound(c, show, part, b, total) {
  const { A, G, T } = c, K = E.look, ui = K.ui, r = part.round, t = show.text, praise = t.praise.filter(s => s.trim()), versus = r.mode === 'versus', sides = versus ? [0, 1] : [0], run = part.at + b, Z = flight(b), gone = 1 - soft(ramp(b, 19.7, 20));
  const lift = b < 4 ? 1 - out(ramp(b, 2.2, 3.4)) : soft(ramp(b, 7.6, 8.3));
  for (const s of sides) {
    const v = view(r.mode, s), th = K.themes[versus ? K.versus.themes[s] : r.theme]; for (const x of [A, G]) { x.save(); x.beginPath(); x.rect(v.x, 0, v.w, H); x.clip(); }
    K.stage(A, G, v, th, run); K.sparks(A, G, v, th, run + s * 3);
    if (!versus) K.hud(A, G, part, total, th, b, t);
    if (r.mode === 'coop') { K.badge(A, G, W / 2 - 330, 150, 'P1', ui.players[0]); K.badge(A, G, W / 2 + 330, 150, 'P2', ui.players[1]); }
    if (b > 7.5) K.drawWall(A, G, T, v, versus ? poseWall(v, K.versus.walls[s], 'one ' + r.poses[s], POSES[r.poses[s]]) : poseWall(v, r.wall, wallName(r), shapeOf(r)), Z, { alpha: gone, shade: lerp(.62, .34, ramp(b, 12, 18)) });
    K.sign(A, G, v, th, lift, b, t); for (const x of [A, G]) x.restore();
  }
  const th = K.themes[versus ? K.versus.themes[0] : r.theme];
  if (versus) c.after.push(() => { const seen = 1 - soft(ramp(b, 15.6, 16.8)); K.versusBar(A, G, b, seen); const s = `${t.level} ${part.i + 1}/${total}`; A.globalAlpha = Math.min(seen, Math.max(1 - ramp(b, 3.4, 3.8), ramp(b, 7.8, 8.2))); A.fillStyle = ui.plate[0]; box(A, W / 2 - 190, H - 92, 380, 74, 37); A.fill(); A.strokeStyle = ui.plate[1]; A.lineWidth = 5; A.stroke(); say(A, s, W / 2, H - 38, 48, { max: 330, fill: ui.plate[1], lean: ui.lean }); A.globalAlpha = 1; });
  K.warning(c, b, versus, t.incoming); K.count(c, b, W / 2, versus ? 640 : 262, th, t.go);
  if (part.first) { const m = t[r.mode + '1'], s = t[r.mode + '2'], [c1, c2] = ui.intro(th); K.bigText(c, m, W / 2, 500, 190, c1, b - .5, { life: 2.9 }); K.bigText(c, s, W / 2, 668, 120, c2, b - .8, { life: 2.6 }); }
  else if (praise.length) K.bigText(c, praise[part.i % praise.length], W / 2, 580, 200, ui.praise[part.i % 4], b - .3, { life: 2.6 });
  if (part.i) c.after.push(() => K.confetti(A, b, part.i));
}

function drawOutro(c, show, part, b) {
  const { A, G } = c, K = E.look, ui = K.ui, v = view('solo'), th = K.themes[show.theme], t = show.text, run = part.at + b; K.stage(A, G, v, th, run); K.sparks(A, G, v, th, run);
  const names = ['star', 'goalpost', 'tree', 'lunge', 'kick', 'warrior', 'tee', 'archer'], i = Math.floor(b), k = soft(ramp(b - i, 0, .35)), pose = n => between(POSES[names[(n + 7) % 8]], POSES[names[n % 8]], k);
  K.bigText(c, t.thanks, W / 2, 236, 150, ui.thanks, b - .4, { life: 20, max: 1480 });
  c.after.push(() => {
    K.person(A, pose(i), 330, 960, 560); K.person(A, pose(i + 3), W - 330, 960, 560); K.confetti(A, b, 9);
    const q = pop(ramp(b, 1.6, 2.3)), hit = b > 5, press = 1 - .08 * Math.exp(-((b - 5) ** 2) * 30), X = W / 2, Y = 620; if (q > 0) {
      A.save(); A.translate(X, Y); A.scale(q * press, q * press); A.fillStyle = 'rgba(0,0,0,.35)'; box(A, -300, -64, 600, 150, 75); A.fill(); A.fillStyle = ui.button[hit ? 1 : 0]; box(A, -300, -75, 600, 150, 75); A.fill(); say(A, hit ? t.subscribed : t.subscribe, 0, 25, 74, { lean: 0, max: 520 }); A.restore();
      const m = out(ramp(b, 3, 4.8)), px = lerp(W * .72, X + 150, m), py = lerp(H + 80, Y + 40, m); A.save(); A.globalAlpha = 1 - ramp(b, 7, 7.6); A.translate(px, py); A.scale(press * 1.5, press * 1.5); A.fillStyle = '#fff'; A.strokeStyle = '#12042c'; A.lineWidth = 5; A.lineJoin = 'round'; poly(A, [[0, 0], [0, 62], [15, 48], [26, 74], [40, 68], [29, 43], [49, 42]]); A.fill(); A.stroke(); A.restore();
    }
    A.fillStyle = `rgba(0,0,0,${soft(ramp(b, 11.6, 13.6))})`; A.fillRect(0, 0, W, H);
  });
}

// ---------- one frame ----------
function prepare(A) {
  const S = E.S, q = S / Q, L = (E.layers ??= { G: ctxOf(W * q, H * q), B: ctxOf(W * q, H * q), T: ctxOf(W * S, H * S), card: ctxOf(540 * S, 660 * S) });
  L.G.setTransform(q, 0, 0, q, 0, 0); L.G.clearRect(0, 0, W, H); L.T.setTransform(S, 0, 0, S, 0, 0); L.card.setTransform(S, 0, 0, S, 0, 0); return { A, ...L, light: [], after: [] };
}

/** Frame number `frame` of the video `show`, laid out by `p = plan(show)`. */
function drawFrame(A, frame, show, p) {
  const K = E.look = LOOKS[show.look] ?? LOOKS.classic, S = E.S, beat = frame / FPS / BEAT, part = p.parts.findLast(q => q.at <= beat + 1e-9), b = beat - part.at, c = prepare(A), hit = (part.kind === 'round' || part.kind === 'outro' ? Math.exp(-b * 3.2) : 0) * K.ui.hit;
  A.setTransform(S, 0, 0, S, 0, 0); A.globalAlpha = 1; A.globalCompositeOperation = 'source-over'; A.fillStyle = '#000'; A.fillRect(0, 0, W, H);
  if (hit > .02) { const k = 1 + .06 * hit, dx = Math.sin(b * 31) * 20 * hit, dy = Math.cos(b * 37) * 16 * hit; for (const [x, q] of [[A, S], [c.G, S / Q]]) x.setTransform(k * q, 0, 0, k * q, (W / 2 * (1 - k) + dx) * q, (H / 2 * (1 - k) + dy) * q); }
  if (part.kind === 'title') drawTitle(c, show, b); else if (part.kind === 'howto') drawHowto(c, show, b); else if (part.kind === 'round') drawRound(c, show, part, b, show.rounds.length); else drawOutro(c, show, part, b);
  for (const f of c.light) f(); if (K.glow) shine(c); for (const f of c.after) f();
  A.setTransform(S, 0, 0, S, 0, 0); if (hit > .02) { A.fillStyle = `rgba(255,255,255,${.85 * Math.exp(-b * 4.5) * K.ui.hit})`; A.fillRect(0, 0, W, H); }
}

/** Thumbnail in the same style, built around wall number `index`. */
function drawThumb(A, show, index = 0) {
  const K = E.look = LOOKS[show.look] ?? LOOKS.classic, c = prepare(A), v = view('solo'), r = show.rounds[index] ?? show.rounds[0], versus = r?.mode === 'versus', th = K.themes[r && !versus ? r.theme : show.theme], solo = Object.keys(POSES);
  A.setTransform(E.S, 0, 0, E.S, 0, 0); A.globalAlpha = 1; A.globalCompositeOperation = 'source-over'; if (K.thumb) return K.thumb(c, show, r);
  stage(A, c.G, v, th, 6.3); sparks(A, c.G, v, th, 5);
  if (r) drawWall(A, c.G, c.T, v, versus ? poseWall(v, 'rose', 'one ' + r.poses[0], POSES[r.poses[0]]) : poseWall(v, r.wall, wallName(r), shapeOf(r)), FRAME);
  shine(c);
  const cut = (who, X, Y, k) => { const w = Math.ceil(k * 2.4), h = Math.ceil(k * 1.35), f = figure(who), s = carve(x => drawFigure(x, f, w / 2, h - k * .08, k), w, h, k * .013), big = carve(x => drawFigure(x, f, w / 2, h - k * .08, k, k * .018), w, h, k * .013); A.drawImage(big.mask, X - w / 2, Y - h + k * .08, w, h); A.drawImage(tinted(s.mask, '#0a0216'), X - w / 2, Y - h + k * .08, w, h); };
  // the two people in front: both players of the wall, or for one player the pose and the one after it
  const other = show.rounds.find(q => q.mode === 'solo' && q.pose !== r?.pose)?.pose ?? solo.find(n => n !== r?.pose);
  const [left, right] = !r ? [{ pose: 'star' }, { pose: 'kick' }] : versus ? r.poses.map(pose => ({ pose })) : r.mode === 'coop' ? [{ pose: r.shape }, { pose: r.shape, flip: true }] : [{ pose: r.pose, flip: r.flip }, { pose: other }];
  cut([{ ...left, x: 0 }], 440, 1052, 760); cut([{ ...right, x: 0 }], 1480, 1052, 715);
  const g = A.createLinearGradient(-880, 0, 880, 0), name = show.title.join(' ').trim(); ['#ffe81f', '#ff7a1a', '#ff2e93', '#a14bff', '#22d3ff'].forEach((q, i) => g.addColorStop(i / 4, q));
  say(A, name, W / 2, 230, 250, { fill: g, line: '#fff', lw: 34, max: 1720, lean: -.12 }); say(A, name, W / 2, 230, 250, { fill: g, line: '#1a0538', lw: 12, max: 1720, lean: -.12 });
  if (r) { A.fillStyle = '#ff0f4f'; box(A, W / 2 - 250, 880, 500, 130, 65); A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 10; A.stroke(); say(A, show.text[r.mode + '1'], W / 2, 973, 84, { max: 440 }); }
}
