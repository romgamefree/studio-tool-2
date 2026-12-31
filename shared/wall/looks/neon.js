// The "neon" look: a dark hall drawn in thin light. The wall is a curtain of laser bars, the gate is two light
// pillars, and a row of equaliser bars on the horizon jumps with the music. Nothing here is solid.
import { E, FONT, FRAME, H, W, at, box, clamp, ctxOf, make, once, out, poly, pop, poseWall, ramp, rand, rgba, say, shapeOf, shine, soft, tinted, view, wallName } from '../kit.js';
import { POSES, drawFigure, figure, fit } from '../poses.js';
import { BEAT } from '../model.js';

const INK = '#03060f', ICE = '#e9fbff', CYAN = '#22e6ff', LIME = '#b8ff2e', AMBER = '#ffb81f', CORAL = '#ff5d4a';
const themes = { // two colours of light each
  violet: { a: CYAN, b: LIME }, ice: { a: CYAN, b: '#8fb4ff' }, pink: { a: AMBER, b: CORAL }, blue: { a: '#4d8dff', b: LIME },
};
const WALLS = {
  lemon: ['#fff04a', '#ffb800'], aqua: ['#6ff6ff', '#0fb4ff'], lime: ['#d2ff4a', '#4be03a'],
  orange: ['#ffc24a', '#ff6f1a'], rose: ['#ff9d8c', '#ff4458'], sky: ['#a8d4ff', '#3f7dff'],
};
const versus = { themes: ['ice', 'pink'], walls: ['aqua', 'orange'] };
let lit = themes.violet; // the colours of the place drawn last: people are lit by them

const mod = (a, n) => ((a % n) + n) % n;
const hexagon = (x, X, Y, r, turn = -Math.PI / 2) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = turn + i * Math.PI / 3; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r); } x.closePath(); };
const line = (x, p, q) => { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); };

/** Hollow letters like a bent tube of light: colour outside, a white core on the edge, dark inside. With `glow` only the colour, for the light layer. */
function tube(x, s, X, Y, size, { colour = CYAN, lw = size * .12, align = 'center', lean = -.06, alpha = 1, scale = 1, max = Infinity, glow = false } = {}) {
  if (alpha <= 0 || scale <= 0) return;
  x.save(); x.translate(X, Y); x.scale(scale, scale); x.transform(1, 0, lean, 1, 0, 0); x.globalAlpha *= alpha;
  x.font = `${size}px ${FONT}`; const w = x.measureText(s).width; if (w > max) x.scale(max / w, max / w);
  x.textAlign = align; x.lineJoin = 'round'; x.strokeStyle = colour; x.lineWidth = glow ? lw * 1.6 : lw; x.strokeText(s, 0, 0);
  if (!glow) { x.fillStyle = INK; x.fillText(s, 0, 0); x.strokeStyle = '#fff'; x.lineWidth = lw * .28; x.strokeText(s, 0, 0); }
  x.restore();
}

// ---------- the place ----------
function backdrop(v, th) {
  return once(E.kept, `neon bg ${v.x} ${v.w} ${th.a} ${th.b}`, 40, () => {
    const c = make(v.w, H), x = c.getContext('2d'), cx = v.cx - v.x, sky = x.createLinearGradient(0, 0, 0, v.cy), floor = x.createLinearGradient(0, v.cy, 0, H);
    sky.addColorStop(0, '#01020a'); sky.addColorStop(1, '#071230'); x.fillStyle = sky; x.fillRect(0, 0, v.w, v.cy);
    floor.addColorStop(0, '#081634'); floor.addColorStop(.35, '#030817'); floor.addColorStop(1, '#01030a'); x.fillStyle = floor; x.fillRect(0, v.cy, v.w, H - v.cy);
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${.12 + .4 * rand(i)})`; const s = 1 + 2 * rand(i + 500); x.fillRect(rand(i + 100) * v.w, rand(i + 200) * v.cy * .8, s, s); }
    x.save(); x.beginPath(); x.rect(0, v.cy, v.w, H - v.cy); x.clip(); x.lineWidth = 2; // lines of the floor that run to the horizon
    for (let k = -22; k <= 22; k++) { const p = at(v, k * .6, 0, 1); x.strokeStyle = rgba(th.a, Math.abs(k * .6) < v.lane ? .1 : .24); line(x, [p[0] - v.x, p[1]], [cx, v.cy]); }
    x.restore();
    return c;
  });
}

function stage(A, G, v, th, b) {
  lit = th; const P = (X, Y, Z) => at(v, X, Y, Z), beat = Math.exp(-(b - Math.floor(b)) * 5), x0 = v.x, x1 = v.x + v.w;
  A.drawImage(backdrop(v, th), v.x, 0);
  const halo = G.createRadialGradient(v.cx, v.cy, 0, v.cx, v.cy, 520); halo.addColorStop(0, rgba(th.a, .22 + .16 * beat)); halo.addColorStop(1, rgba(th.a, 0)); G.fillStyle = halo; G.fillRect(x0, 0, v.w, H);

  // equaliser on the horizon: a new picture every half beat, falling in between; low in the middle so the wall stays clear
  const n = v.w > 1000 ? 46 : 24, bw = v.w / n, half = Math.floor(b * 2), fall = .4 + .6 * Math.exp(-(b * 2 - half) * 2.4), step = 15;
  for (let i = 0; i < n; i++) {
    const edge = Math.abs(i - (n - 1) / 2) / (n / 2), segs = Math.max(1, Math.round(15 * (.3 + .7 * rand(i * 7 + half * 13 + v.x)) * fall * (.22 + .78 * edge))), X = x0 + i * bw + 3;
    for (let j = 0; j < segs; j++) { A.fillStyle = j === segs - 1 ? '#fff' : rgba(j < 5 ? th.a : th.b, .5 + .04 * j); A.fillRect(X, v.cy - 8 - (j + 1) * step, bw - 6, 10); }
    G.fillStyle = rgba(th.a, .34); G.fillRect(X, v.cy - 8 - segs * step, bw - 6, segs * step);
  }
  A.fillStyle = '#fff'; A.fillRect(x0, v.cy - 2, v.w, 3); G.fillStyle = rgba(th.a, .9); G.fillRect(x0, v.cy - 7, v.w, 12);

  // lines across the floor run towards you, one per beat
  const gap = 1.2, run = (b - Math.floor(b)) * gap, l0 = P(-v.lane, 0, 1)[0], l1 = P(v.lane, 0, 1)[0];
  for (let i = 17; i >= 0; i--) {
    const Z = 1.08 + i * gap + gap - run, y = P(0, 0, Z)[1], fade = 1 - soft(ramp(Z, 9, 21)), k = 1 / Z, a = v.cx + (l0 - v.cx) * k, c = v.cx + (l1 - v.cx) * k; if (fade <= .01) continue;
    A.fillStyle = rgba(th.a, .42 * fade); A.fillRect(x0, y, v.w, clamp(4 / Z, 1, 3));
    A.fillStyle = rgba(ICE, .75 * fade); A.fillRect(a, y - 1, c - a, clamp(8 / Z, 1.5, 6)); G.fillStyle = rgba(th.b, .55 * fade); G.fillRect(a, y - 3, c - a, clamp(22 / Z, 3, 14));
  }
  // edges of the lane, with a light running along each
  for (const s of [-1, 1]) {
    const p = P(s * v.lane, 0, 1.15), q = P(s * v.lane, 0, 60);
    G.strokeStyle = rgba(th.a, .85); G.lineWidth = 12; line(G, p, q); A.strokeStyle = th.a; A.lineWidth = 6; line(A, p, q); A.strokeStyle = '#fff'; A.lineWidth = 2; line(A, p, q);
    for (let i = 0; i < 5; i++) { const Z = 1.3 + mod(i * 2.4 - b * 2.4 + (s > 0 ? 1.2 : 0), 12), f = 1 - ramp(Z, 8, 13); A.strokeStyle = rgba('#ffffff', f); A.lineWidth = clamp(16 / Z, 2, 9); line(A, P(s * v.lane, 0, Z), P(s * v.lane, 0, Z + .3)); G.strokeStyle = rgba(th.b, f); G.lineWidth = clamp(34 / Z, 4, 20); line(G, P(s * v.lane, 0, Z), P(s * v.lane, 0, Z + .3)); }
  }
  // light posts go by on both sides
  for (let i = 9; i >= 0; i--) {
    const Z = 1.45 + mod(i * 1.8 - b * .9, 18), fade = ramp(Z, 1.45, 2) * (1 - soft(ramp(Z, 11, 19))), c = i % 2 ? th.b : th.a, w = clamp(14 / Z, 1.5, 8); if (fade <= .01) continue;
    for (const s of [-1, 1]) {
      const X = s * (v.lane + .55), p = P(X, 0, Z), q = P(X, .62, Z), r = clamp(24 / Z, 2.5, 13); if (p[0] < x0 - 40 || p[0] > x1 + 40) continue;
      G.strokeStyle = rgba(c, .8 * fade); G.lineWidth = w * 2.2; line(G, p, q); A.strokeStyle = rgba(c, fade); A.lineWidth = w; line(A, p, q); A.strokeStyle = rgba('#ffffff', .8 * fade); A.lineWidth = w * .3; line(A, p, q);
      A.fillStyle = rgba('#ffffff', fade); A.beginPath(); A.arc(q[0], q[1], r, 0, 7); A.fill(); G.fillStyle = rgba(c, fade); G.beginPath(); G.arc(q[0], q[1], r * 2, 0, 7); G.fill();
    }
  }

  // the gate: two pillars and a beam of light, a lamp on every corner, two searchlights
  const [fx, fy] = P(0, 0, FRAME), k = v.f / FRAME, gw = (v.ww + .12) * k, gh = (v.wh + .07) * k, L = fx - gw / 2, R = fx + gw / 2, top = fy - gh;
  const frame = x => { x.beginPath(); x.moveTo(L, fy); x.lineTo(L, top); x.lineTo(R, top); x.lineTo(R, fy); x.stroke(); };
  for (const s of [-1, 1]) {
    const X = s < 0 ? L : R, a = -Math.PI / 2 + s * .42 + Math.sin(b * Math.PI / 4 + s) * .26, far = 720, sp = .06, g = G.createLinearGradient(X, top, X + Math.cos(a) * far, top + Math.sin(a) * far);
    g.addColorStop(0, rgba(th.b, .5)); g.addColorStop(1, rgba(th.b, 0)); G.fillStyle = g; poly(G, [[X, top], [X + Math.cos(a - sp) * far, top + Math.sin(a - sp) * far], [X + Math.cos(a + sp) * far, top + Math.sin(a + sp) * far]]); G.fill();
  }
  G.lineJoin = A.lineJoin = 'miter'; G.strokeStyle = rgba(th.a, .75 + .25 * beat); G.lineWidth = 18; frame(G); A.strokeStyle = th.a; A.lineWidth = 9; frame(A); A.strokeStyle = '#fff'; A.lineWidth = 3; frame(A);
  for (const [X, Y] of [[L, top], [R, top], [L, fy], [R, fy]]) { A.fillStyle = INK; A.strokeStyle = th.b; A.lineWidth = 4; poly(A, [[X, Y - 15], [X + 15, Y], [X, Y + 15], [X - 15, Y]]); A.fill(); A.stroke(); A.fillStyle = '#fff'; A.beginPath(); A.arc(X, Y, 5, 0, 7); A.fill(); G.fillStyle = th.b; G.beginPath(); G.arc(X, Y, 20, 0, 7); G.fill(); }
}

/** Streaks of light that fly past the camera, left and right of the lane. */
function sparks(A, G, v, th, b) {
  A.lineCap = G.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const Z = 12 - ((b * 1.1 + rand(i) * 12) % 11.2), X = (i % 2 ? 1 : -1) * (v.lane + .3 + 2.6 * rand(i + 40)), Y = .15 + 2.6 * rand(i + 80), p = at(v, X, Y, Z), q = at(v, X, Y, Z + .5), f = (1 - ramp(Z, 8, 12)) * ramp(Z, .8, 1.6);
    if (f <= 0 || p[0] < v.x || p[0] > v.x + v.w) continue;
    G.strokeStyle = rgba(i % 3 ? th.a : th.b, .8 * f); G.lineWidth = clamp(14 / Z, 1, 9); line(G, p, q); A.strokeStyle = `rgba(255,255,255,${.6 * f})`; A.lineWidth = clamp(5 / Z, 1, 6); line(A, p, q);
  }
  A.lineCap = G.lineCap = 'butt';
}

/** The words inside the gate; `y` 0 is in place, 1 is lifted out of sight. */
function sign(A, G, v, th, y, b, t) {
  if (y >= 1) return;
  const [fx, fy] = at(v, 0, 0, FRAME), s = v.f / FRAME, w = v.ww * s, h = v.wh * s, X = fx - w / 2, Y = fy - h, on = .8 + .2 * Math.cos(b * Math.PI * 2), k = Math.min(1, v.ww / 2.4);
  for (const x of [A, G]) { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(0, -y * h); }
  A.fillStyle = 'rgba(3,7,18,.9)'; A.fillRect(X, Y, w, h); G.save(); G.globalCompositeOperation = 'destination-out'; G.fillRect(X, Y, w, h); G.restore();
  A.fillStyle = rgba(th.a, .08); for (let r = 0; r < h; r += 12) A.fillRect(X, Y + r, w, 3);
  A.fillStyle = rgba(th.a, .14); A.fillRect(X, Y + mod(b / 2, 1) * h - 20, w, 40); // a band of light scans down
  [[t.ready1, -28, th.a], [t.ready2, 92, th.b]].forEach(([word, oy, c]) => {
    const o = { colour: c, lean: 0, max: w * .84, lw: 12 * k }; tube(A, word, fx, Y + h / 2 + oy * k * 1.05, 112 * k, o); tube(G, word, fx, Y + h / 2 + oy * k * 1.05, 112 * k, { ...o, glow: true, alpha: on });
  });
  for (const x of [A, G]) { x.strokeStyle = rgba(th.a, x === A ? .7 : .5 * on); x.lineWidth = 3; box(x, X + 12, Y + 12, w - 24, h - 24, 10); x.stroke(); x.restore(); }
}

// ---------- the wall ----------
/** A curtain of laser bars with the shape cut out and a white-hot line around the cut. */
function buildWall(v, colour, paint) {
  const S = E.S, U = v.ww > 2 ? 800 : 1000, w = Math.round(v.ww * U), h = Math.round(v.wh * U), u = U / 800, [c1, c2] = WALLS[colour];
  const grown = r => { // the shape, `r` wider all round: every fill is also stroked
    const a = ctxOf(w * S, h * S), fill = a.fill.bind(a), text = a.fillText.bind(a); a.scale(S, S); a.fillStyle = a.strokeStyle = '#fff'; a.lineWidth = 2 * r; a.lineJoin = a.lineCap = 'round';
    if (r) { a.fill = (...q) => { fill(...q); a.stroke(); }; a.fillText = (...q) => { text(...q); a.strokeText(...q); }; } paint(a, w, h); return a.canvas;
  };
  const mask = grown(0);
  const x = ctxOf(w * S, h * S), n = 15, pitch = (h - 60) / n, bh = pitch * .58; x.scale(S, S);
  for (let i = 0; i < n; i++) {
    const y = 30 + i * pitch + (pitch - bh) / 2, g = x.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, c2); g.addColorStop(.36, c1); g.addColorStop(.5, '#fff'); g.addColorStop(.64, c1); g.addColorStop(1, c2);
    x.fillStyle = g; box(x, 44, y, w - 88, bh, bh / 2); x.fill();
  }
  x.globalCompositeOperation = 'destination-out'; x.drawImage(grown(46 * u), 0, 0, w, h); // the bars stop short of the cut
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = rgba(c2, .13); box(x, 0, 0, w, h, 40); x.fill(); x.fillStyle = 'rgba(2,5,14,.66)'; x.fill(); // dark glass behind the bars
  x.globalCompositeOperation = 'source-over'; x.drawImage(tinted(grown(30 * u), c1), 0, 0, w, h); x.drawImage(tinted(grown(18 * u), '#fff'), 0, 0, w, h);
  box(x, 10, 10, w - 20, h - 20, 32); x.strokeStyle = c1; x.lineWidth = 20; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
  x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0, w, h);
  return { face: x.canvas, smoke: tinted(mask, '#02050e'), colour: c1 };
}

/** The curtain `Z` away. It is light: no thickness, and it adds to the glow instead of blocking it. */
function drawWall(A, G, T, v, wall, Z, { alpha = 1 } = {}) {
  const s = v.f / Z, w = v.ww * s, h = v.wh * s, X = v.cx - w / 2, Y = v.cy + v.cam * s - h, y = Y + h;
  if (y < H) { const z = Z * .72, q = at(v, 0, 0, z)[1], g = A.createLinearGradient(0, y, 0, q); g.addColorStop(0, rgba(wall.colour, .5 * alpha)); g.addColorStop(1, rgba(wall.colour, 0)); A.fillStyle = g; poly(A, [at(v, -v.ww / 2, 0, Z), at(v, v.ww / 2, 0, Z), at(v, v.ww / 2, 0, z), at(v, -v.ww / 2, 0, z)]); A.fill(); }
  const smoke = alpha * .6 * ramp(Z, 1.5, 3.2); // from far away the cut is darker than what lies behind it, so the shape reads at once
  if (smoke > .01) { A.globalAlpha = smoke; A.drawImage(wall.smoke, X, Y, w, h); G.save(); G.globalCompositeOperation = 'destination-out'; G.globalAlpha = smoke; G.drawImage(wall.smoke, X, Y, w, h); G.restore(); }
  A.globalAlpha = alpha; A.drawImage(wall.face, X, Y, w, h); A.globalAlpha = 1;
  G.globalAlpha = alpha * .3; G.drawImage(wall.face, X, Y, w, h); G.globalAlpha = 1;
}

// ---------- people ----------
/** A figure bent from a tube of light. */
function person(A, pose, X, Y, k, { colour = X > W / 2 ? lit.b : lit.a } = {}) {
  const f = figure(pose);
  A.save(); A.shadowColor = colour; A.shadowBlur = k * .045 * E.S; A.fillStyle = colour; drawFigure(A, f, X, Y, k, k * .03);
  A.shadowColor = 'transparent'; A.shadowBlur = 0; A.fillStyle = '#fff'; drawFigure(A, f, X, Y, k, k * .016); A.fillStyle = '#071226'; drawFigure(A, f, X, Y, k); A.restore();
}

// ---------- signs and words ----------
function warning({ A, G, light, after }, b, versus, text) { // two pulses with the siren
  const k = b < 4 || b > 8 ? 0 : Math.sin(Math.PI * ramp(b % 2, 0, 1.6)) ** .8, slide = Math.min(out(ramp(b, 3.8, 4.4)), 1 - soft(ramp(b, 7.5, 8))); if (slide <= 0) return;
  const s = .92 + .14 * k, X = W / 2, Y = H / 2 + 6, scan = [0, .5].map(d => H * ((ramp(b % 2, 0, 1.6) * .9 + d) % 1));
  light.push(() => {
    const red = once(E.kept, 'neon warn', 40, () => { const c = make(480, 270), x = c.getContext('2d'), g = x.createRadialGradient(240, 135, 70, 240, 135, 300); g.addColorStop(0, 'rgba(255,70,40,0)'); g.addColorStop(1, 'rgba(255,70,40,.85)'); x.fillStyle = g; x.fillRect(0, 0, 480, 270); return c; });
    A.globalAlpha = k * .6; A.drawImage(red, 0, 0, W, H); A.globalAlpha = 1;
    G.globalAlpha = k; G.lineJoin = 'round'; hexagon(G, X, Y, 178 * s); G.strokeStyle = CORAL; G.lineWidth = 30; G.stroke(); G.fillStyle = rgba(CORAL, .9); for (const y of scan) G.fillRect(0, y - 6, W, 12); G.globalAlpha = 1;
  });
  after.push(() => {
    if (k > .02) {
      A.globalAlpha = Math.min(1, k * 1.5); A.fillStyle = '#ffe1da'; for (const y of scan) A.fillRect(0, y - 1.5, W, 3);
      A.lineJoin = 'round'; hexagon(A, X, Y, 178 * s); A.fillStyle = 'rgba(16,3,6,.9)'; A.fill(); A.strokeStyle = CORAL; A.lineWidth = 16; A.stroke(); A.strokeStyle = '#fff'; A.lineWidth = 5; A.stroke();
      hexagon(A, X, Y, 140 * s); A.strokeStyle = rgba(CORAL, .55); A.lineWidth = 3; A.stroke(); tube(A, '!', X, Y + 82 * s, 230 * s, { colour: AMBER, lean: 0 }); A.globalAlpha = 1;
    }
    for (const e of [-1, 1]) { // the words run along the top and the bottom
      const h = 70, y = e < 0 ? -h + h * slide : H - h * slide, step = 600, off = mod(e * b * 110, step); A.save(); A.beginPath(); A.rect(0, y, W, h); A.clip();
      A.fillStyle = 'rgba(3,6,15,.93)'; A.fillRect(0, y, W, h); A.fillStyle = CORAL; A.fillRect(0, e < 0 ? y + h - 4 : y, W, 4);
      for (let x0 = off - step; x0 < W + step; x0 += step) {
        say(A, text, x0, y + h / 2 + 15, 42, { fill: k > .3 ? AMBER : '#9a7a22', lean: 0, max: 400 });
        for (let j = 0; j < 3; j++) { const c = x0 + step / 2 + e * (j - 1) * 26; A.fillStyle = rgba(CORAL, k > .3 ? 1 - .28 * (2 - j) : .4); poly(A, [[c - e * 9, y + 20], [c + e * 9, y + h / 2], [c - e * 9, y + h - 20], [c - e * 17, y + h - 20], [c + e, y + h / 2], [c - e * 17, y + 20]]); A.fill(); }
      }
      A.restore();
    }
  });
}

function bigText({ A, G, light, after }, s, X, Y, size, colour, u, { life = 2.4, max = 1600 } = {}) { // flickers on like a tube, stays, leaves; `u` in beats
  if (u <= 0 || u >= life) return;
  const o = { colour, max, alpha: (1 - soft(ramp(u, life - .5, life))) * (u < .42 && Math.sin(u * 75) < -.25 ? .3 : 1), scale: pop(ramp(u, 0, .55)) * (1 + .03 * Math.min(u, 2.5)) };
  light.push(() => tube(G, s, X, Y, size, { ...o, glow: true })); after.push(() => tube(A, s, X, Y, size, o));
}

function count({ A, G, light, after }, b, X, Y, th, go) {
  const i = Math.floor(b), u = b - i, s = { 9: '3', 10: '2', 11: '1', 12: go }[i]; if (!s) return;
  const c = { 9: LIME, 10: AMBER, 11: CORAL, 12: th.a }[i], o = { colour: c, lean: 0, max: 1500, alpha: ramp(u, 0, .12) * (1 - soft(ramp(u, .72, 1))), scale: 1 + 1.5 * (1 - out(ramp(u, 0, .3))) }, r = 110 + 210 * out(u);
  const ring = (x, lw, a) => { x.lineJoin = 'round'; hexagon(x, X, Y - 86, r); x.strokeStyle = rgba(c, a * (1 - u)); x.lineWidth = lw * (1 - u) + 1; x.stroke(); };
  light.push(() => { tube(G, s, X, Y, 240, { ...o, glow: true }); ring(G, 16, .8); }); after.push(() => { ring(A, 6, 1); tube(A, s, X, Y, 240, o); });
}

function confetti(A, u, seed) { // streaks of light burst from both corners; `u` in beats since the wall went by
  if (u <= 0 || u > 4) return; const t = u * BEAT, cs = [CYAN, LIME, AMBER, CORAL, '#ffffff'], a = 1 - ramp(u, 2.4, 4), len = 26 + 70 * (1 - u / 4);
  A.save(); A.globalCompositeOperation = 'lighter'; A.lineCap = 'round';
  for (let i = 0; i < 84; i++) {
    const s = i % 2 ? 1 : -1, n = seed * 200 + i, vx = -s * (300 + 1100 * rand(n)), vy = -(700 + 1000 * rand(n + 7)), X = W / 2 + s * 1000 + vx * t * (1 - .12 * t), Y = 1040 + vy * t + 700 * t * t, dx = vx * (1 - .24 * t), dy = vy + 1400 * t, d = Math.hypot(dx, dy) || 1; if (Y > H + 80) continue;
    const q = [X - dx / d * len, Y - dy / d * len]; A.strokeStyle = rgba(cs[i % 5], a); A.lineWidth = 7; line(A, [X, Y], q); A.strokeStyle = `rgba(255,255,255,${.8 * a})`; A.lineWidth = 2; line(A, [X, Y], q);
  }
  A.restore();
}

function badge(A, G, X, Y, s, c) { // player marker above the wall
  for (const x of [G, A]) { x.lineJoin = 'round'; hexagon(x, X, Y, 60); if (x === A) { x.fillStyle = 'rgba(3,7,18,.85)'; x.fill(); } x.strokeStyle = c; x.lineWidth = x === A ? 5 : 12; x.stroke(); x.beginPath(); x.moveTo(X - 22, Y + 76); x.lineTo(X, Y + 94); x.lineTo(X + 22, Y + 76); x.stroke(); }
  say(A, s, X, Y + 19, 52, { fill: '#fff', lean: 0 });
}

function hud(A, G, part, total, th, b, t) {
  say(A, `${t.level} ${part.i + 1}/${total}`, 58, H - 76, 56, { align: 'left', fill: ICE, line: INK, lw: 12, lean: 0, max: 700 });
  const pw = clamp(600 / total, 9, 46); // one pip per wall
  for (let i = 0; i < total; i++) { A.fillStyle = i < part.i ? th.a : i === part.i ? '#fff' : rgba(th.a, .26); A.fillRect(60 + i * pw, H - 54, pw - 5, 12); }
  G.fillStyle = th.a; G.fillRect(60 + part.i * pw - 3, H - 60, pw + 1, 24);
  const next = part.next; if (!next) return;
  const X = W - 118, Y = H - 108, c = WALLS[next.mode === 'versus' ? versus.walls[0] : next.wall][0], who = next.mode === 'versus' ? [{ pose: next.poses[0], x: -.62 }, { pose: next.poses[1], x: .62 }] : shapeOf(next), f = figure(who), q = fit(f, X - 56, Y - 50, 112, 92, 88);
  say(A, t.next, X - 100, H - 90, 46, { align: 'right', fill: ICE, line: INK, lw: 10, lean: 0, max: 400 });
  A.lineJoin = 'round'; hexagon(A, X, Y, 86); A.fillStyle = 'rgba(3,7,18,.88)'; A.fill(); A.strokeStyle = c; A.lineWidth = 5; A.stroke(); hexagon(G, X, Y, 86); G.strokeStyle = rgba(c, .8); G.lineWidth = 10; G.stroke();
  A.fillStyle = c; drawFigure(A, f, q.ox, q.oy, q.k);
}

function versusBar(A, G, b, plates) {
  G.fillStyle = 'rgba(255,255,255,.75)'; G.fillRect(W / 2 - 10, 0, 20, H); A.fillStyle = '#fff'; A.fillRect(W / 2 - 3, 0, 6, H);
  for (let i = 0; i < 4; i++) { const y = mod(i / 4 + b / 8, 1) * (H + 120) - 60; A.fillStyle = i % 2 ? AMBER : CYAN; A.fillRect(W / 2 - 7, y, 14, 60); G.fillStyle = i % 2 ? AMBER : CYAN; G.fillRect(W / 2 - 16, y - 6, 32, 72); } // lights run down the line
  for (const [s, c, l] of [[-1, CYAN, 'P1'], [1, AMBER, 'P2']]) {
    const X = W / 2 + s * 232, pts = [[X - 132, 122], [X - 108, 42], [X + 132, 42], [X + 108, 122]];
    A.globalAlpha = plates; A.lineJoin = 'round'; poly(A, pts); A.fillStyle = 'rgba(3,7,18,.88)'; A.fill(); A.strokeStyle = c; A.lineWidth = 5; A.stroke(); say(A, l, X, 104, 60, { fill: c, lean: 0 }); A.globalAlpha = 1;
    G.globalAlpha = plates * .8; poly(G, pts); G.strokeStyle = c; G.lineWidth = 10; G.stroke(); G.globalAlpha = 1;
  }
  const k = 1 + .07 * Math.exp(-(b % 1) * 5); A.lineJoin = 'round'; hexagon(A, W / 2, 82, 66 * k); A.fillStyle = INK; A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 5; A.stroke(); tube(A, 'VS', W / 2, 106, 62, { colour: LIME, lean: 0, lw: 9, scale: k });
}

/** Thumbnail: the curtain large and tilted, the name along its lower edge, one figure of light beside it. */
function thumb(c, show, r) {
  const { A, G, T } = c, v = view('solo'), duel = r?.mode === 'versus', th = themes[r && !duel ? r.theme : show.theme], name = show.title.join(' ').trim();
  stage(A, G, v, th, 6.3); A.fillStyle = 'rgba(1,3,10,.5)'; A.fillRect(0, 0, W, H); G.save(); G.globalCompositeOperation = 'destination-out'; G.globalAlpha = .55; G.fillRect(0, 0, W, H); G.restore();
  if (r) { const wall = duel ? poseWall(v, versus.walls[0], 'one ' + r.poses[0], POSES[r.poses[0]]) : poseWall(v, r.wall, wallName(r), shapeOf(r)); for (const [x, a] of [[A, 1], [G, .45]]) { x.save(); x.translate(640, 470); x.rotate(-.1); x.globalAlpha = a; x.drawImage(wall.face, -575, -323, 1150, 646); x.restore(); } }
  G.save(); G.translate(700, 965); G.rotate(-.1); tube(G, name, 0, 0, 236, { colour: th.a, lw: 30, max: 1260, glow: true }); G.restore();
  shine(c);
  person(A, !r ? 'star' : duel ? r.poses[1] : r.mode === 'coop' ? [{ pose: r.shape, x: 0, flip: true }] : [{ pose: r.pose, x: 0, flip: r.flip }], 1535, 1046, 690, { colour: th.b });
  A.save(); A.translate(700, 965); A.rotate(-.1); say(A, name, 0, 0, 236, { fill: '#fff', line: INK, lw: 58, max: 1260, lean: -.06 }); say(A, name, 0, 0, 236, { fill: '#fff', line: th.a, lw: 30, max: 1260, lean: -.06 }); A.restore();
  if (r) { const X = 1500, pts = [[X - 300, 196], [X - 268, 76], [X + 300, 76], [X + 268, 196]]; A.lineJoin = 'round'; poly(A, pts); A.fillStyle = th.b; A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 8; A.stroke(); say(A, show.text[r.mode + '1'], X, 168, 88, { fill: INK, lean: -.08, max: 480 }); }
}

export default {
  paint: { wall: k => WALLS[k], theme: k => [themes[k].a, themes[k].b, '#040915'] },
  glow: true, themes, versus, stage, sparks, sign, buildWall, drawWall, person, warning, bigText, count, confetti, badge, hud, versusBar, thumb,
  ui: {
    hit: .7, lean: 0, players: [CYAN, AMBER], pill: ['rgba(3,7,18,.9)', LIME], plate: ['#040915', ICE], praise: [LIME, CYAN, AMBER, CORAL],
    intro: th => [th.a, th.b], thanks: CYAN, button: ['#f0432f', '#3a4256'],
    veil: 'rgba(2,5,14,.7)', head: [INK, CYAN], steps: [LIME, CYAN, AMBER], card: 'rgba(4,9,22,.95)', cardBg: ['#12607f', '#08283f', '#2596b4'], cardText: ['#03101c', ICE], slab: ['#fff04a', '#ffb800'], // the three pictures are lit screens
  },
};
