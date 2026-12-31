// The 'paper' look: a pop-up book in daylight. Everything is cut from coloured card: flat fills, a white cut edge
// and a soft shadow under each layer. Nothing glows, so the light layer is left alone.
import { E, FONT, FRAME, H, W, at, box, carve, clamp, ctxOf, make, once, poly, pop, poseWall, ramp, rand, rgba, say, shapeOf, soft, tinted, tone, view, wallName } from '../kit.js';
import { POSES, drawFigure, figure, fit } from '../poses.js';
import { BEAT } from '../model.js';

const INK = '#2b2a4c', PAPER = '#fffdf6', CREAM = '#fff4da', TOMATO = '#e9573f', TEAL = '#2a9d8f', MUSTARD = '#f6c12e', LEAF = '#7cb342', WOOD = '#c9a06a';
const CARD = { lemon: '#f6c12e', aqua: '#58c7e0', lime: '#8cc152', orange: '#f59a2f', rose: '#e9573f', sky: '#2a9d8f' };
const SCRAPS = [TOMATO, TEAL, MUSTARD, LEAF, PAPER, '#f59a2f'];

// Four times of day. `hills` run from far to near, `ground` and `path` are two shades that alternate towards the viewer.
const THEMES = {
  violet: { sky: ['#fff6dc', '#ffe2bd'], ray: 'rgba(255,255,255,.42)', sun: '#ffcb47', hills: ['#d3e6a8', '#a9d077', '#7db84b'], ground: ['#97cb5e', '#8ac250'], path: ['#ffeec6', '#fbdc9c'], dash: TOMATO, arch: [TOMATO, '#f2806a'], trees: ['#5a9e3c', '#f59a2f', '#3f8f6b'], flags: [MUSTARD, TEAL, TOMATO, LEAF], accent: TOMATO, accent2: TEAL },
  ice: { sky: ['#eefaf6', '#c4e9ef'], ray: 'rgba(255,255,255,.5)', sun: '#fff0a8', hills: ['#d5ecf1', '#a6d5e1', '#74bbcf'], ground: ['#f1f8fa', '#deeef3'], path: ['#9fd9e4', '#84cbd9'], dash: PAPER, arch: [TEAL, '#48b3a6'], trees: ['#3d8f8a', '#74bbcf', '#2f7f9c'], flags: [TOMATO, PAPER, MUSTARD, '#58c7e0'], accent: TEAL, accent2: '#3d6fb6' },
  pink: { sky: ['#fff0d2', '#ffc2a4'], ray: 'rgba(255,255,255,.36)', sun: '#fff3c4', hills: ['#f9b9a0', '#f09179', '#dd6a53'], ground: ['#f8bd72', '#f3ac5c'], path: ['#fff3da', '#ffe1b6'], dash: TOMATO, arch: [MUSTARD, '#fad566'], trees: ['#c9472f', '#f6c12e', '#a8503a'], flags: [TOMATO, PAPER, '#f59a2f', MUSTARD], accent: TOMATO, accent2: '#b0456f' },
  blue: { sky: ['#e4f5ee', '#a9dcd6'], ray: 'rgba(255,255,255,.36)', sun: '#fdf6cf', hills: ['#98d3ca', '#5fb8ad', '#2f968b'], ground: ['#86ccc1', '#74c1b5'], path: ['#f4fbf8', '#d5efe9'], dash: TEAL, arch: ['#3d6fb6', '#5a88c9'], trees: ['#1f7f76', '#3d6fb6', '#58c7e0'], flags: [TEAL, PAPER, '#3d6fb6', MUSTARD], accent: TEAL, accent2: '#3d6fb6' },
};

const disc = (x, X, Y, r) => { x.beginPath(); x.arc(X, Y, Math.max(.1, r), 0, 7); x.fill(); };
/** A sticker edge: a circle of `n` round bumps, as one path so its shadow stays even. */
const scallop = (x, X, Y, r, n) => { const rb = r * Math.sin(Math.PI / n); x.beginPath(); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; x.arc(X + r * Math.cos(a), Y + r * Math.sin(a), rb, a - Math.PI / 2, a + Math.PI / 2); } x.closePath(); };
/** A piece of card: its shadow, its white cut edge and its colour. `path` lays the outline down each time. */
function card(x, path, fill, { edge = 6, drop = 7, shade = .2 } = {}) {
  x.save(); x.translate(drop * .8, drop); path(); x.fillStyle = rgba(INK, shade); x.fill(); x.restore();
  path(); x.lineJoin = 'round'; if (edge) { x.strokeStyle = PAPER; x.lineWidth = edge * 2; x.stroke(); } x.fillStyle = fill; x.fill();
}
/** Words as a sticker: a white rim, flat colour, and a hard ink shadow. */
function label(x, s, X, Y, size, fill, o = {}) {
  const d = size * .055; say(x, s, X + d, Y + d, size, { ...o, lean: 0, fill: INK, line: INK, lw: size * .2 }); say(x, s, X, Y, size, { ...o, lean: 0, fill, line: PAPER, lw: size * .2 });
}
/** A shape drawn once, kept with its soft shadow. Not scaled: the picture's own scale shrinks it. */
const sprite = (key, w, h, draw) => once(E.kept, key, 40, () => {
  const a = ctxOf(w, h); draw(a); const b = ctxOf(w + 24, h + 24); b.shadowColor = rgba(INK, .24); b.shadowOffsetX = 6; b.shadowOffsetY = 9; b.shadowBlur = 6; b.drawImage(a.canvas, 4, 4); return b.canvas;
});

// ---------- the place ----------
function backdrop(v, th) {
  return once(E.kept, `paper sky ${v.w} ${th.sky[1]}`, 40, () => {
    const c = make(v.w, H), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); x.fillStyle = g; x.fillRect(0, 0, v.w, H);
    for (let i = 0; i < 1500; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(43,42,76,.04)'; x.fillRect(rand(i) * v.w, rand(i + 3000) * 600, 3 + 5 * rand(i + 7), 2); } // paper grain
    return c;
  });
}
const cloud = () => sprite('paper cloud', 300, 150, x => { x.fillStyle = PAPER; for (const [X, Y, r] of [[72, 96, 44], [132, 70, 60], [204, 86, 50], [246, 106, 34]]) disc(x, X, Y, r); box(x, 34, 96, 236, 44, 22); x.fill(); });

/** The theatre arch the walls come out of, drawn once. */
function arch(v, th) {
  const k = v.f / FRAME, t = .3 * k, w = (v.ww + .08) * k, h = (v.wh + .05) * k, top = .4 * k, pad = 34, full = w + 2 * t, n = Math.round(full / 44), d = full / n;
  const c = sprite(`paper arch ${v.ww} ${th.arch[0]}`, full + 2 * pad, h + top + d + 2 * pad, x => {
    x.translate(pad, pad + d / 2);
    const shape = () => { x.beginPath(); x.moveTo(0, h + top); x.lineTo(0, 0); for (let i = 0; i < n; i++) x.arc(d * (i + .5), 0, d / 2, Math.PI, 0); x.lineTo(full, h + top); x.lineTo(w + t, h + top); x.lineTo(w + t, top); x.lineTo(t, top); x.lineTo(t, h + top); x.closePath(); };
    shape(); x.fillStyle = th.arch[0]; x.fill(); x.save(); x.clip(); x.fillStyle = th.arch[1]; for (let X = 0; X < full; X += d * 2) x.fillRect(X, -d, d, h + top + d); // candy stripes
    x.fillStyle = rgba(INK, .1); x.fillRect(0, top - 12, full, 12); x.restore(); shape(); x.lineJoin = 'round'; x.strokeStyle = PAPER; x.lineWidth = 7; x.stroke();
    x.translate(full / 2, top * .42); scallop(x, 0, 0, top * .36, 12); x.fillStyle = PAPER; x.fill(); x.fillStyle = MUSTARD; disc(x, 0, 0, top * .3); // a rosette on top
  });
  return { c, dx: pad + 4 + t + w / 2, dy: pad + 4 + d / 2 + top + h, t, w, h, top };
}

/** A string of flags from one point to another; it sways on the beat. */
function bunting(A, th, x0, y0, x1, y1, b) {
  const mx = (x0 + x1) / 2 + Math.sin(b * Math.PI / 2) * 30, my = (y0 + y1) / 2 + 150 + 16 * Math.cos(b * Math.PI), n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 92));
  const pt = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1];
  A.strokeStyle = INK; A.lineWidth = 3; A.beginPath(); A.moveTo(x0, y0); A.quadraticCurveTo(mx, my, x1, y1); A.stroke(); A.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const p = pt((i + .18) / n), q = pt((i + .82) / n), w = Math.hypot(q[0] - p[0], q[1] - p[1]), tip = [w / 2 + Math.sin(b * Math.PI + i * 1.3) * w * .16, w * 1.12];
    A.save(); A.translate(p[0], p[1]); A.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); poly(A, [[0, 0], [w, 0], tip]); A.strokeStyle = PAPER; A.lineWidth = 6; A.stroke(); A.fillStyle = th.flags[i % th.flags.length]; A.fill(); A.restore();
  }
}

/** A tree, flower or pine on a stick. `q` is pixels per unit at its distance. */
function plant(A, th, id, px, py, q, sway, bob, alpha) {
  const kind = Math.floor(rand(id * 3.1 + 5) * 4), tall = (.8 + .55 * rand(id + 9)) * q, r = (.3 + .12 * rand(id + 2)) * q * (1 + .08 * bob), col = th.trees[id % th.trees.length], e = Math.max(1.5, .03 * q);
  A.save(); A.globalAlpha = alpha; A.translate(px, py); A.fillStyle = rgba(INK, .14); A.beginPath(); A.ellipse(r * .35, 0, r * .95, r * .2, 0, 0, 7); A.fill();
  A.rotate(sway); A.fillStyle = WOOD; A.fillRect(-.028 * q, -tall, .056 * q, tall); A.translate(0, -tall);
  if (kind === 1) { // flower
    A.fillStyle = PAPER; for (let i = 0; i < 6; i++) disc(A, Math.cos(i * 1.047) * r * .62, Math.sin(i * 1.047) * r * .62, r * .44 + e);
    A.fillStyle = col; for (let i = 0; i < 6; i++) disc(A, Math.cos(i * 1.047) * r * .62, Math.sin(i * 1.047) * r * .62, r * .44); A.fillStyle = PAPER; disc(A, 0, 0, r * .4); A.fillStyle = MUSTARD; disc(A, 0, 0, r * .32);
  } else if (kind === 2) { // pine
    A.lineJoin = 'round'; A.strokeStyle = PAPER; A.lineWidth = e * 2; A.fillStyle = col; for (const [y, s] of [[.5, 1], [-.35, .74]]) { poly(A, [[0, (y - 1.5) * r * s - r * .1], [r * s, y * r], [-r * s, y * r]]); A.stroke(); A.fill(); }
  } else { A.fillStyle = PAPER; disc(A, 0, 0, r + e); A.fillStyle = col; disc(A, 0, 0, r); A.fillStyle = 'rgba(255,255,255,.22)'; disc(A, -r * .28, -r * .28, r * .34); }
  A.restore();
}

function stage(A, G, v, th, b) {
  const P = (X, Y, Z) => at(v, X, Y, Z), beat = Math.exp(-(b - Math.floor(b)) * 5), x0 = v.x, x1 = v.x + v.w;
  A.drawImage(backdrop(v, th), v.x, 0);

  // sun whose rays turn slowly, and clouds that drift
  const sx = v.cx + v.w * .29, sy = 200; A.fillStyle = th.ray; A.beginPath();
  for (let i = 0; i < 12; i++) { const a = b * .035 + i * Math.PI / 6; A.moveTo(sx, sy); A.lineTo(sx + Math.cos(a - .1) * 1800, sy + Math.sin(a - .1) * 1800); A.lineTo(sx + Math.cos(a + .1) * 1800, sy + Math.sin(a + .1) * 1800); }
  A.fill(); A.fillStyle = rgba(INK, .12); disc(A, sx + 6, sy + 9, 92 + 5 * beat); A.fillStyle = PAPER; disc(A, sx, sy, 92 + 5 * beat); A.fillStyle = th.sun; disc(A, sx, sy, 82 + 5 * beat);
  const cl = cloud(), span = v.w + 440;
  for (let i = 0; i < 4; i++) { const s = .7 + .55 * rand(i + 11); A.drawImage(cl, v.x - 380 + ((rand(i + 3) * span + b * (5 + 3 * i)) % span), 36 + i * 62 + 30 * rand(i + 20), cl.width * s, cl.height * s); }

  // ground in two shades that slide towards the viewer, one stripe a beat
  A.fillStyle = th.ground[0]; A.fillRect(x0, v.cy, v.w, H - v.cy); A.fillStyle = th.ground[1];
  const step = 1.02, run = b * step, slide = run % (2 * step);
  for (let i = 0; i < 12; i++) { const Z = 1.2 + (i + 1) * 2 * step - slide, y1 = P(0, 0, Math.max(1.2, Z))[1], y0 = P(0, 0, Z + step)[1]; A.fillRect(x0, y0, v.w, y1 - y0); }

  // the path with its white kerb and dashes
  const road = [P(-v.lane, 0, 900), P(v.lane, 0, 900), P(v.lane, 0, 1.2), P(-v.lane, 0, 1.2)]; poly(A, road); A.fillStyle = th.path[0]; A.fill();
  A.save(); A.clip(); A.fillStyle = th.path[1]; for (let i = 0; i < 12; i++) { const Z = 1.2 + (i + 1) * 2 * step - slide, y1 = P(0, 0, Math.max(1.2, Z))[1], y0 = P(0, 0, Z + step)[1]; A.fillRect(x0, y0, v.w, y1 - y0); } A.restore();
  for (const s of [-1, 1]) { poly(A, [P(s * v.lane, 0, 900), P(s * (v.lane + .1), 0, 900), P(s * (v.lane + .1), 0, 1.2), P(s * v.lane, 0, 1.2)]); A.fillStyle = rgba(INK, .13); A.fill(); poly(A, [P(s * (v.lane - .09), 0, 900), P(s * v.lane, 0, 900), P(s * v.lane, 0, 1.2), P(s * (v.lane - .09), 0, 1.2)]); A.fillStyle = PAPER; A.fill(); }
  for (let i = 13; i >= 0; i--) { const Z = 1.3 + (i + 1) * step - (run % step), f = 1 - soft(ramp(Z, 9, 15)); if (f <= 0) continue; poly(A, [P(-.1, 0, Z + .46), P(.1, 0, Z + .46), P(.1, 0, Z), P(-.1, 0, Z)]); A.fillStyle = rgba(th.dash, f); A.fill(); }

  // three rows of hills, each a little darker where the next one lies on it
  [[505, 118, .0021, .011, 0], [528, 84, .0034, .019, 2.1], [548, 50, .0052, .03, 4.4]].forEach(([base, amp, f, drift, ph], i) => {
    const line = () => { A.beginPath(); for (let X = x0 - 30; X <= x1 + 30; X += 30) { const a = (X - v.cx) * f + ph + b * drift; A.lineTo(X, base - amp * (.55 + .45 * Math.sin(a)) - amp * .22 * Math.sin(a * 2.7 + ph)); } };
    line(); A.strokeStyle = rgba(INK, .09); A.lineWidth = 20; A.stroke(); line(); A.lineTo(x1 + 30, 566); A.lineTo(x0 - 30, 566); A.closePath(); A.fillStyle = th.hills[i]; A.fill(); line(); A.strokeStyle = PAPER; A.lineWidth = 4; A.stroke();
  });
  A.fillStyle = th.ground[0]; A.fillRect(x0, 560, v.w, 8);
  poly(A, [P(-v.lane, 0, 60), P(v.lane, 0, 60), P(v.lane, 0, 40), P(-v.lane, 0, 40)]); A.fillStyle = th.path[0]; A.fill();

  // plants on sticks stream past on both sides and bob on the beat
  const gap = 1.7, base = Math.floor(run / gap), off = run - base * gap, plants = [];
  for (let i = 12; i >= 0; i--) for (const s of [-1, 1]) { const id = (i + base) * 2 + (s > 0), Z = 2.2 + (i + 1) * gap - off, a = 1 - soft(ramp(Z, 15, 23)); if (a > 0) plants.push([Z, id, s * (v.lane + .78 + .55 * rand(id * 7 + 1)), a]); }
  const grow = ([Z, id, X, a]) => { const [px, py] = P(X, 0, Z); plant(A, th, id, px, py, v.f / Z, Math.sin(b * Math.PI + id) * .05, beat, a); };
  plants.filter(q => q[0] > FRAME).forEach(grow);

  // the arch, with bunting out to both sides
  const p = arch(v, th), [fx, fy] = P(0, 0, FRAME), ty = fy - p.h - p.top * .55;
  A.fillStyle = rgba(INK, .16); A.beginPath(); A.ellipse(fx, fy + 6, p.w / 2 + p.t * 1.3, 16, 0, 0, 7); A.fill();
  bunting(A, th, fx - p.w / 2 - p.t + 6, ty, x0 - 40, ty - 150, b); bunting(A, th, fx + p.w / 2 + p.t - 6, ty, x1 + 40, ty - 150, b + .6);
  A.drawImage(p.c, fx - p.dx, fy - p.dy);
  plants.filter(q => q[0] <= FRAME).forEach(grow);
}

/** Paper petals that drift past the camera. */
function sparks(A, G, v, th, b) {
  for (let i = 0; i < 22; i++) {
    const Z = 12 - ((b * .7 + rand(i) * 12) % 11.2), a = rand(i + 40) * Math.PI * 2, r = 1.7 + 2.2 * rand(i + 80), [x, y] = at(v, Math.cos(a) * r + .3 * Math.sin(b * .9 + i), Math.abs(Math.sin(a)) * r + .5, Z), f = (1 - ramp(Z, 8, 12)) * ramp(Z, .8, 1.6), s = clamp(60 / Z, 4, 46);
    if (f <= 0 || x < v.x - 40 || x > v.x + v.w + 40) continue;
    A.save(); A.globalAlpha = f; A.translate(x, y); A.rotate(b * (1 + rand(i + 5)) + i); A.scale(1, Math.cos(b * (1.6 + rand(i + 9)) + i)); A.fillStyle = i % 3 ? th.flags[i % th.flags.length] : PAPER; A.beginPath(); A.ellipse(0, 0, s, s * .5, 0, 0, 7); A.fill(); A.restore();
  }
}

/** The board with "GET READY" that hangs in the arch; `y` 0 is in place, 1 is lifted out of sight. */
function sign(A, G, v, th, y, b, t) {
  if (y >= 1) return;
  const p = arch(v, th), [fx, fy] = at(v, 0, 0, FRAME), X = fx - p.w / 2, Y = fy - p.h, k = Math.min(1, v.ww / 2.4), bump = 1 + .04 * Math.exp(-(b - Math.floor(b)) * 5);
  A.save(); A.beginPath(); A.rect(X, Y, p.w, p.h); A.clip(); A.translate(0, -y * p.h);
  A.fillStyle = CREAM; A.fillRect(X, Y, p.w, p.h); A.fillStyle = rgba(INK, .2); A.fillRect(X, Y + p.h, p.w, 12);
  A.strokeStyle = rgba(INK, .32); A.lineWidth = 4; A.setLineDash([16, 12]); box(A, X + 16, Y + 16, p.w - 32, p.h - 32, 14); A.stroke(); A.setLineDash([]);
  [[t.ready1, -28, th.accent], [t.ready2, 92, th.accent2]].forEach(([s, oy, c]) => { const yy = Y + p.h / 2 + oy * k * 1.05, o = { lean: 0, max: p.w * .82, scale: bump }; say(A, s, fx + 6 * k, yy + 7 * k, 116 * k, { ...o, fill: rgba(INK, .9) }); say(A, s, fx, yy, 116 * k, { ...o, fill: c }); });
  A.restore();
}

// ---------- walls ----------
/** A sheet of thick card with the shape cut out: flat colour, a few fibres and dots, and the white core showing at every cut. */
function buildWall(v, colour, paint) {
  const U = v.ww > 2 ? 800 : 1000, w = Math.round(v.ww * U), h = Math.round(v.wh * U), S = E.S, { mask, rim } = carve(x => paint(x, w, h), w, h, 15), x = ctxOf(w * S, h * S), c = CARD[colour]; x.scale(S, S);
  box(x, 0, 0, w, h, 30); x.fillStyle = c; x.fill(); x.save(); x.clip();
  x.fillStyle = tone(c, .9); for (let r = 0; r * 150 < h + 150; r++) for (let q = -1; q * 150 < w + 150; q++) disc(x, q * 150 + (r % 2) * 75, r * 150, 11); // doodle dots
  x.lineWidth = 3; for (let i = 0; i < 240; i++) { const X = rand(i) * w, Y = rand(i + 900) * h, l = 50 + 130 * rand(i + 50), a = (rand(i + 70) - .5) * .5; x.strokeStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(43,42,76,.05)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } // fibres
  x.restore(); box(x, 9, 9, w - 18, h - 18, 22); x.strokeStyle = PAPER; x.lineWidth = 18; x.stroke();
  x.setLineDash([36, 26]); box(x, 46, 46, w - 92, h - 92, 12); x.strokeStyle = tone(c, .78); x.lineWidth = 6; x.stroke(); x.setLineDash([]); // a stitched seam
  for (let i = 0; i < 8; i++) x.drawImage(rim, Math.cos(i * .785) * 6, Math.sin(i * .785) * 6, w, h); // the cut shows a wide white core
  x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0, w, h);
  return { mask, face: x.canvas, side: tinted(mask, tone(c, .62)), dark: tinted(mask, INK), colour: c };
}

/** The sheet `Z` away. The hole lies in the sheet's own shadow, which is what makes the shape easy to read in daylight. */
function drawWall(A, G, T, v, wall, Z, { alpha = 1, shade = .5 } = {}) {
  const place = z => { const s = v.f / z, w = v.ww * s, h = v.wh * s; return [v.cx - w / 2, v.cy + v.cam * s - h, w, h]; }, front = place(Z), back = place(Z + .09), y = front[1] + front[3];
  if (y < H) { const z = Z * .8, q = at(v, 0, 0, z)[1], g = A.createLinearGradient(0, y, 0, q); g.addColorStop(0, rgba(INK, .3 * alpha)); g.addColorStop(1, rgba(INK, 0)); A.fillStyle = g; poly(A, [at(v, -v.ww / 2, 0, Z), at(v, v.ww / 2, 0, Z), at(v, v.ww / 2 * 1.04, 0, z), at(v, -v.ww / 2 * .96, 0, z)]); A.fill(); }
  A.globalAlpha = alpha * (.36 + shade * .3); A.drawImage(wall.dark, ...front);
  T.clearRect(0, 0, W, H); T.drawImage(wall.side, ...front); T.globalCompositeOperation = 'destination-out'; T.drawImage(wall.mask, ...back); T.globalCompositeOperation = 'source-over';
  A.globalAlpha = alpha; A.drawImage(T.canvas, 0, 0, W, H); A.drawImage(wall.face, ...front); A.globalAlpha = 1;
}

// ---------- people ----------
/** A paper doll: shadow, white edge, flat colour. The shadow goes through a spare sheet so overlapping limbs do not add up. */
function doll(A, f, X, Y, k, fill) {
  const S = E.S, g = k * .014, b = f.box, pad = 2 * g + 6, w = Math.ceil(((b.x1 - b.x0) * k + 2 * pad) / 256) * 256, h = Math.ceil((b.y1 * k + 2 * pad) / 256) * 256, ox = -b.x0 * k + pad, oy = h - pad;
  const L = once(E.kept, `paper doll ${w}x${h}`, 40, () => ctxOf(w * S, h * S)); L.setTransform(S, 0, 0, S, 0, 0); L.clearRect(0, 0, w, h); L.fillStyle = INK; drawFigure(L, f, ox, oy, k, g);
  A.save(); A.globalAlpha *= .2; A.drawImage(L.canvas, X - ox + k * .022, Y - oy + k * .028, w, h); A.restore();
  A.fillStyle = PAPER; drawFigure(A, f, X, Y, k, g); A.fillStyle = fill; drawFigure(A, f, X, Y, k, 0);
}
const person = (A, pose, X, Y, k, { fill } = {}) => doll(A, figure(pose), X, Y, k, typeof fill === 'string' ? fill : X > W / 2 ? TEAL : TOMATO);

// ---------- overlays ----------
/** A road sign pops up on a stick, and two scalloped banners carry the words. */
function warning({ A, after }, b, versus, text) {
  const k = b < 4 || b > 8 ? 0 : Math.sin(Math.PI * ramp(b % 2, 0, 1.6)) ** .8, slide = Math.min(pop(ramp(b, 3.8, 4.5)), 1 - soft(ramp(b, 7.5, 8))); if (slide <= 0) return;
  after.push(() => {
    const s = (.92 + .14 * k) * Math.min(1.15, slide), X = W / 2, Y = H / 2 + 6 + (1 - Math.min(1, slide)) * 760;
    A.save(); A.translate(X, Y); A.rotate(Math.sin(b * Math.PI) * .05); card(A, () => box(A, -15, 0, 30, H, 6), WOOD, { edge: 4 });
    A.scale(s, s); card(A, () => { A.save(); A.rotate(Math.PI / 4); box(A, -140, -140, 280, 280, 30); A.restore(); }, MUSTARD, { edge: 9, drop: 9 });
    A.save(); A.rotate(Math.PI / 4); box(A, -116, -116, 232, 232, 18); A.strokeStyle = INK; A.lineWidth = 9; A.stroke(); A.restore(); say(A, '!', 0, 82, 226, { fill: INK, lean: 0 }); A.restore();
    for (const e of [-1, 1]) {
      const h = 84, y = e < 0 ? -h + h * slide : H - h * slide, edge = e < 0 ? y + h : y;
      A.fillStyle = rgba(INK, .18); A.fillRect(0, e < 0 ? y + 10 : y - 10, W, h); A.fillStyle = TOMATO; A.fillRect(0, y, W, h);
      for (let i = -1; i < 50; i++) { const X = i * 42 + ((e * b * 42) % 42); A.fillStyle = rgba(INK, .18); disc(A, X, edge + e * -10, 21); } // shadow of the scallops
      A.fillStyle = TOMATO; for (let i = -1; i < 50; i++) disc(A, i * 42 + ((e * b * 42) % 42), edge, 21);
      A.strokeStyle = 'rgba(255,255,255,.7)'; A.lineWidth = 4; A.setLineDash([18, 14]); A.beginPath(); A.moveTo(0, edge + e * 10); A.lineTo(W, edge + e * 10); A.stroke(); A.setLineDash([]);
      for (const X of versus ? [W * .16, W * .84] : [W / 2]) { A.save(); A.translate(X, y + h / 2 + e * 4); A.rotate(e * .012); card(A, () => box(A, -270, -33, 540, 66, 12), k > .3 ? PAPER : CREAM, { edge: 0, drop: 5 }); say(A, text, 0, 17, 46, { fill: INK, lean: 0, max: 480 }); A.restore(); }
    }
  });
}

function bigText({ A, after }, s, X, Y, size, colour, u, { life = 2.4, max = 1600 } = {}) { // pops in, stays, leaves; `u` in beats
  if (u <= 0 || u >= life) return; const o = { alpha: 1 - soft(ramp(u, life - .5, life)), scale: pop(ramp(u, 0, .55)), max };
  after.push(() => { A.save(); A.translate(X, Y); A.rotate(-.035 + .012 * Math.sin(u * 1.6)); label(A, s, 0, 0, size, colour, o); A.restore(); });
}

/** 3, 2, 1 on round stickers and the last word on a wide one. */
function count({ A, after }, b, X, Y, th, go) {
  const i = Math.floor(b), u = b - i, s = { 9: '3', 10: '2', 11: '1', 12: go }[i]; if (!s) return;
  const c = { 9: LEAF, 10: '#f59a2f', 11: TOMATO, 12: th.accent2 }[i], k = pop(ramp(u, 0, .34)), a = 1 - soft(ramp(u, .74, 1)), r = 150;
  after.push(() => {
    A.font = `200px ${FONT}`; const wide = i === 12 ? Math.max(1, Math.min(4.6, (A.measureText(s).width + 150) / (2 * r))) : 1;
    A.save(); A.globalAlpha = a; A.translate(X, Y - 82); A.rotate((1 - ramp(u, 0, .4)) * -.32 + (i % 2 ? .05 : -.05)); A.scale(k, k);
    card(A, () => { A.save(); A.scale(wide, 1); scallop(A, 0, 0, r, 18); A.restore(); }, c, { edge: 8, drop: 10 });
    A.save(); A.scale(wide, 1); A.beginPath(); A.arc(0, 0, r * .86, 0, 7); A.restore(); A.strokeStyle = 'rgba(255,255,255,.6)'; A.lineWidth = 4; A.setLineDash([14, 12]); A.stroke(); A.setLineDash([]);
    say(A, s, 7, 78, 200, { fill: rgba(INK, .85), lean: 0, max: 2 * r * wide * .8 }); say(A, s, 0, 70, 200, { fill: PAPER, lean: 0, max: 2 * r * wide * .8 }); A.restore();
  });
}

function confetti(A, u, seed) { // paper scraps; u in beats since the wall went by
  if (u <= 0 || u > 5) return; const t = u * BEAT;
  for (let i = 0; i < 90; i++) {
    const s = i % 2 ? 1 : -1, n = seed * 200 + i, vx = -s * (380 + 900 * rand(n)), vy = -(760 + 900 * rand(n + 7)), X = W / 2 + s * 1000 + vx * t * (1 - .12 * t), Y = 1000 + vy * t + 640 * t * t; if (Y > H + 40) continue;
    A.save(); A.globalAlpha = 1 - ramp(u, 3.6, 5); A.translate(X, Y); A.rotate(t * (3 + 6 * rand(n + 3)) + i); A.scale(1, Math.cos(t * (7 + 5 * rand(n + 5)) + i)); A.fillStyle = SCRAPS[i % 6];
    if (i % 3 === 0) disc(A, 0, 0, 11); else if (i % 3 === 1) { poly(A, [[0, -14], [13, 10], [-13, 10]]); A.fill(); } else A.fillRect(-16, -5, 32, 10);
    A.restore();
  }
}

/** A player's name tag hanging on a string. */
function badge(A, G, X, Y, s, c) {
  A.strokeStyle = INK; A.lineWidth = 3; A.beginPath(); A.moveTo(X, -10); A.lineTo(X, Y - 40); A.stroke();
  A.save(); A.translate(X, Y); A.rotate(X < W / 2 ? -.06 : .06); card(A, () => { A.beginPath(); A.moveTo(-92, -14); A.lineTo(-62, -50); A.lineTo(62, -50); A.lineTo(92, -14); A.lineTo(92, 50); A.lineTo(-92, 50); A.closePath(); }, c, { edge: 5 });
  A.fillStyle = PAPER; disc(A, 0, -30, 9); say(A, s, 0, 36, 60, { fill: PAPER, lean: 0 }); A.restore();
}

function hud(A, G, part, total, th, b, t) {
  const s = `${t.level} ${part.i + 1}/${total}`; A.font = `50px ${FONT}`; const w = Math.min(700, A.measureText(s).width) + 60;
  A.save(); A.translate(46, H - 40); A.rotate(-.02); card(A, () => box(A, 0, -74, w, 80, 14), PAPER, { edge: 0, drop: 6 }); say(A, s, 30, -16, 50, { align: 'left', fill: INK, lean: 0, max: 700 }); A.restore();
  const next = part.next; if (!next) return;
  const X = W - 116, Y = H - 104, who = next.mode === 'versus' ? [{ pose: next.poses[0], x: -.62 }, { pose: next.poses[1], x: .62 }] : shapeOf(next), f = figure(who), q = fit(f, X - 58, Y - 50, 116, 92, 88);
  A.font = `42px ${FONT}`; const nw = Math.min(380, A.measureText(t.next).width) + 44;
  A.save(); A.translate(X - 92, H - 62); A.rotate(.02); card(A, () => box(A, -nw, -52, nw, 68, 12), PAPER, { edge: 0, drop: 6 }); say(A, t.next, -22, 0, 42, { align: 'right', fill: INK, lean: 0, max: 380 }); A.restore();
  card(A, () => scallop(A, X, Y, 80, 16), CARD[next.mode === 'versus' ? 'rose' : next.wall], { edge: 6 }); A.fillStyle = INK; drawFigure(A, f, q.ox, q.oy, q.k);
}

/** Two players: a torn strip down the middle, a tag each, and a sticker between them. */
function versusBar(A, G, b, plates) {
  const tear = () => { A.beginPath(); for (let y = -20; y <= H + 20; y += 34) A.lineTo(W / 2 - 15 + ((y / 34) % 2 ? -7 : 7), y); for (let y = H + 20; y >= -20; y -= 34) A.lineTo(W / 2 + 15 + ((y / 34) % 2 ? 7 : -7), y); A.closePath(); };
  card(A, tear, PAPER, { edge: 0, drop: 6, shade: .22 });
  for (const [s, c, l] of [[-1, TOMATO, 'P1'], [1, TEAL, 'P2']]) { A.save(); A.globalAlpha = plates; A.translate(W / 2 + s * 215, 82); A.rotate(s * .03); card(A, () => box(A, -140, -48, 280, 92, 16), c, { edge: 5 }); say(A, l, 0, 22, 62, { fill: PAPER, lean: 0 }); A.restore(); }
  const k = 1 + .08 * Math.exp(-(b % 1) * 5); A.save(); A.translate(W / 2, 82); A.scale(k, k); A.rotate(-.08); card(A, () => scallop(A, 0, 0, 62, 14), MUSTARD, { edge: 6 }); say(A, 'VS', 0, 22, 62, { fill: INK, lean: 0 }); A.restore();
}

/** Thumbnail as a collage: the card wall, the paper doll that has to fit it, and the name on a ribbon. */
function thumb({ A }, show, r) {
  const S = E.S, v = view('solo'), versus = r?.mode === 'versus', th = THEMES[r && !versus ? r.theme : show.theme], K = E.look, name = show.title.join(' ').trim();
  const g = A.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); A.fillStyle = g; A.fillRect(0, 0, W, H);
  A.fillStyle = th.ray; A.beginPath(); for (let i = 0; i < 14; i++) { const a = .1 + i * Math.PI / 7; A.moveTo(1240, 640); A.lineTo(1240 + Math.cos(a - .11) * 2200, 640 + Math.sin(a - .11) * 2200); A.lineTo(1240 + Math.cos(a + .11) * 2200, 640 + Math.sin(a + .11) * 2200); } A.fill();
  [[900, 150, .0028, 0], [985, 110, .0041, 2.4]].forEach(([base, amp, f, ph], i) => { const line = () => { A.beginPath(); for (let X = -30; X <= W + 30; X += 30) A.lineTo(X, base - amp * (.55 + .45 * Math.sin(X * f + ph))); }; line(); A.strokeStyle = rgba(INK, .1); A.lineWidth = 24; A.stroke(); line(); A.lineTo(W + 30, H); A.lineTo(-30, H); A.closePath(); A.fillStyle = th.hills[i + 1]; A.fill(); line(); A.strokeStyle = PAPER; A.lineWidth = 6; A.stroke(); });
  const shadow = on => { A.shadowColor = on ? rgba(INK, .3) : 'transparent'; A.shadowOffsetX = 12 * S * on; A.shadowOffsetY = 18 * S * on; A.shadowBlur = 14 * S * on; };
  if (r) {
    const wall = poseWall(v, versus ? K.versus.walls[0] : r.wall, versus ? 'one ' + r.poses[0] : wallName(r), versus ? POSES[r.poses[0]] : shapeOf(r)), w = versus ? 900 : 1130, h = w * v.wh / v.ww;
    A.save(); A.translate(versus ? 965 : 1265, versus ? 640 : 650); A.rotate(versus ? .02 : .045); A.globalAlpha = .5; A.drawImage(wall.dark, -w / 2, -h / 2, w, h); A.globalAlpha = 1; shadow(1); A.drawImage(wall.face, -w / 2, -h / 2, w, h); shadow(0); A.restore();
  }
  const stand = (who, x, y, w, h, tall, fill, tilt) => { const f = figure(who), q = fit(f, -w / 2, -h, w, h, tall); A.save(); A.translate(x, y); A.rotate(tilt); doll(A, f, q.ox, q.oy, q.k, fill); A.restore(); };
  if (!r) { stand(POSES.star, 560, 1040, 800, 720, 620, TOMATO, -.06); stand(POSES.kick, 1360, 1040, 800, 720, 620, TEAL, .06); }
  else if (versus) { stand(POSES[r.poses[0]], 300, 1050, 560, 700, 590, TOMATO, -.06); stand(POSES[r.poses[1]], 1630, 1050, 540, 700, 590, TEAL, .06); }
  else stand(shapeOf(r), 430, 1050, 800, 720, 620, th.accent, -.06);

  // the name on a ribbon with swallow tails
  A.font = `200px ${FONT}`; const tw = Math.min(1500, A.measureText(name).width), bw = tw + 190;
  A.save(); A.translate(W / 2 - 40, 178); A.rotate(-.035);
  card(A, () => poly(A, [[-bw / 2 - 70, -112], [bw / 2 + 70, -112], [bw / 2 + 14, 0], [bw / 2 + 70, 112], [-bw / 2 - 70, 112], [-bw / 2 - 14, 0]]), th.accent2, { edge: 9, drop: 14, shade: .26 });
  say(A, name, 9, 80, 200, { fill: INK, lean: 0, max: 1500 }); say(A, name, 0, 70, 200, { fill: PAPER, lean: 0, max: 1500 }); A.restore();
  if (r) { A.save(); A.translate(versus ? 965 : 1500, versus ? 975 : 968); A.rotate(-.05); card(A, () => box(A, -270, -72, 540, 144, 26), MUSTARD, { edge: 9, drop: 12, shade: .26 }); say(A, show.text[r.mode + '1'], 0, 32, 92, { fill: INK, lean: 0, max: 470 }); A.restore(); }
}

export default {
  paint: { wall: k => [CARD[k], CARD[k]], theme: k => [THEMES[k].sun, THEMES[k].hills[1], THEMES[k].sky[1]] },
  glow: false, themes: THEMES, stage, sparks, sign, buildWall, drawWall, person, warning, bigText, count, confetti, badge, hud, versusBar, thumb,
  ui: {
    hit: .16, lean: 0, players: [TOMATO, TEAL], pill: [TEAL, PAPER], plate: [INK, PAPER], praise: [TOMATO, TEAL, '#e08a1e', '#5f9e33'],
    intro: th => [th.accent, th.accent2], thanks: TOMATO, button: [TOMATO, '#8d8fa6'],
    veil: 'rgba(255,246,222,.78)', head: [TOMATO, PAPER], steps: [MUSTARD, TEAL, LEAF], card: PAPER, cardBg: ['#cdeaf0', '#f3f8e4', '#8cc152'], cardText: [INK, INK], slab: ['#f6c12e', '#f3b51b'],
  },
};
