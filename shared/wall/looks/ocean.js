// The "ocean" look: the walls are slabs of reef rock that come along a sandy path on the sea floor.
// It is the first of the worlds an episode can be set in. Everything is painted here; the beats come from engine.js.
import { E, FRAME, H, W, at, box, carve, clamp, ctxOf, hex, lerp, make, once, out, poly, pop, poseWall, ramp, rand, rgba, say, shapeOf, shine, soft, tinted, tone, view, wallName } from '../kit.js';
import { POSES, drawFigure, figure, fit } from '../poses.js';
import { BEAT } from '../model.js';

const INK = '#0a2a66', SAND = ['#f9e9bd', '#dcb872'], WOOD = ['#c8935a', '#9a6a3a'], LEAN = -.06;
const mix = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], k)).toString(16).padStart(2, '0')).join(''); };

// Four waters. `top` is the light near the surface, `deep` the far water; `kelp` and `lamp` are the plants and the jellyfish.
const themes = {
  violet: { top: '#b3a8ff', mid: '#4340c2', deep: '#150d5a', sand: ['#d6caec', '#9783c2'], kelp: '#231a78', kelp2: '#3a3aa8', lamp: '#ff9be6', accent: '#ffd24d', accent2: '#ff8fd0' }, // twilight
  ice: { top: '#b4fbea', mid: '#16a3be', deep: '#065580', sand: ['#fbefc6', '#d9bb7c'], kelp: '#0b6a58', kelp2: '#17917a', lamp: '#ffe27a', accent: '#ffd24d', accent2: '#7dffd8' }, // lagoon
  pink: { top: '#ffd9a0', mid: '#de5a76', deep: '#681858', sand: ['#ffe9c8', '#e2a583'], kelp: '#7d1650', kelp2: '#b02a62', lamp: '#fff1a0', accent: '#ffe27a', accent2: '#ffb38a' }, // coral garden
  blue: { top: '#7fcdff', mid: '#1a5cc6', deep: '#051a62', sand: ['#e3e6e2', '#93aac4'], kelp: '#0a2f7a', kelp2: '#1450a8', lamp: '#8dfff0', accent: '#7dfff0', accent2: '#8fc4ff' }, // deep blue
};
const ROCK = { lemon: ['#ffeb8a', '#f0b22e'], aqua: ['#9df5e6', '#22b3ad'], lime: ['#d2f786', '#5cba48'], orange: ['#ffbd8a', '#f06f3c'], rose: ['#ffb0a8', '#ec5c70'], sky: ['#b4dcff', '#4d8ce6'] };
const PLAYERS = ['#ff7d5c', '#25c4b8'];

// ---------- small things that live in the sea ----------
const star = (x, X, Y, r, rot = 0) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .46 : r; x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.closePath(); };
const shell = (x, X, Y, r) => { x.beginPath(); x.moveTo(X - r * .22, Y + r * .62); x.lineTo(X - r, Y - r * .1); x.arc(X, Y - r * .1, r, Math.PI, 0); x.lineTo(X + r * .22, Y + r * .62); x.closePath(); };
const fish = (x, X, Y, s, dir, wag = 0) => { x.beginPath(); x.ellipse(X, Y, s, s * .46, 0, 0, 7); x.moveTo(X - dir * s * .75, Y); x.lineTo(X - dir * s * 1.75, Y - s * .6 + wag); x.lineTo(X - dir * s * 1.75, Y + s * .6 + wag); x.closePath(); x.fill(); };
function bubble(x, X, Y, r, a = 1) {
  const keep = x.globalAlpha; x.globalAlpha = keep * a; x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = Math.max(1, r * .13); x.stroke();
  if (r > 4) { x.lineCap = 'round'; x.lineWidth = Math.max(1, r * .16); x.beginPath(); x.arc(X, Y, r * .6, Math.PI * 1.1, Math.PI * 1.45); x.stroke(); x.lineCap = 'butt'; }
  x.globalAlpha = keep;
}

// ---------- the sea floor ----------
/** Water, far rocks, sand, the path and what lies along it: everything that does not move. */
function backdrop(v, th) {
  return once(E.kept, `ocean bg ${v.x} ${v.w} ${v.cx} ${v.cy} ${th.mid}`, 40, () => {
    const c = make(v.w, H), x = c.getContext('2d'), cx = v.cx - v.x, hy = v.cy, P = (X, Y, Z) => { const p = at(v, X, Y, Z); return [p[0] - v.x, p[1]]; };
    let g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, th.top); g.addColorStop(.4, mix(th.top, th.mid, .72)); g.addColorStop(1, mix(th.mid, th.deep, .5)); x.fillStyle = g; x.fillRect(0, 0, v.w, hy + 2);
    g = x.createRadialGradient(cx, -120, 30, cx, -120, 820); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, v.w, hy);
    g = x.createRadialGradient(cx, hy - 40, 60, cx, hy - 40, 620); g.addColorStop(0, rgba(th.deep, .62)); g.addColorStop(1, rgba(th.deep, 0)); x.fillStyle = g; x.fillRect(0, 0, v.w, hy); // the deep, straight ahead
    for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(255,255,255,${.07 + .11 * rand(i)})`; x.beginPath(); x.ellipse(rand(i + 20) * v.w, 10 + rand(i + 40) * 96, 80 + 230 * rand(i + 60), 4 + 9 * rand(i + 80), 0, 0, 7); x.fill(); } // the surface from below
    // far rocks: a hazy ridge, then darker cliffs that leave the middle open
    for (const [k, tall, open] of [[.28, 64, 0], [.6, 230, 1]]) {
      x.fillStyle = mix(th.mid, th.deep, k); x.beginPath(); x.moveTo(0, hy + 2);
      for (let px = 0; px <= v.w; px += 16) { const d = Math.abs(px - cx) / (W / 2), n = .55 + .25 * Math.sin(px * .011 + k * 30) + .2 * Math.sin(px * .037 + k * 7), rise = open ? clamp((d - .3) * 1.7) ** .8 : .45 + .55 * clamp(d * 1.4); x.lineTo(px, hy - tall * rise * n); }
      x.lineTo(v.w, hy + 2); x.closePath(); x.fill();
    }
    // sand
    g = x.createLinearGradient(0, hy, 0, H); g.addColorStop(0, mix(th.sand[1], th.deep, .62)); g.addColorStop(.2, mix(th.sand[1], th.mid, .56)); g.addColorStop(1, mix(th.sand[1], th.mid, .34)); x.fillStyle = g; x.fillRect(0, hy, v.w, H - hy);
    for (let i = 0; i < 260; i++) { const d = rand(i + 900) ** 1.8, y = hy + 6 + d * (H - hy), s = 1 + 5 * d; x.fillStyle = i % 2 ? `rgba(255,255,255,${.1 + .16 * d})` : rgba(th.deep, .08 + .12 * d); x.beginPath(); x.ellipse(rand(i + 300) * v.w, y, s * 2.4, s, 0, 0, 7); x.fill(); }
    // corals beside the path, hazier the farther they are
    const reef = ['#ff7d5c', '#ff9ec0', '#ffd24d', '#b78cff', '#52d6b4'];
    for (let i = 19; i >= 0; i--) {
      const s = i % 2 ? 1 : -1, Z = 2.7 + (i >> 1) * 1.05 + .5 * rand(i + 11), X = s * (v.lane + .75 + 1.9 * rand(i + 70)), k = v.f / Z, [px, py] = P(X, 0, Z), r = (.16 + .2 * rand(i + 5)) * k, col = mix(reef[i % 5], th.mid, ramp(Z, 3, 13) * .78);
      if (px < -r * 2 || px > v.w + r * 2) continue;
      if (i % 3 === 0) { x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = r * .22; for (let j = -2; j <= 2; j++) { x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + j * r * .25, py - r * .9, px + j * r * .62, py - r * (1.7 - .22 * Math.abs(j))); x.stroke(); } x.lineCap = 'butt'; } // branches
      else { x.fillStyle = tone(col, .72); x.beginPath(); x.ellipse(px, py, r * 1.06, r * .9, 0, Math.PI, 0); x.fill(); x.fillStyle = col; x.beginPath(); x.ellipse(px - r * .05, py, r, r * .82, 0, Math.PI, 0); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; for (let j = 0; j < 5; j++) { x.beginPath(); x.arc(px + (rand(i * 9 + j) - .5) * r * 1.3, py - r * (.2 + .45 * rand(i * 5 + j)), r * .08, 0, 7); x.fill(); } } // domes
    }
    // the path
    const lane = [P(-v.lane, 0, 400), P(v.lane, 0, 400), P(v.lane, 0, 1.85), P(-v.lane, 0, 1.85)]; g = x.createLinearGradient(0, hy, 0, H); g.addColorStop(0, mix(th.sand[0], th.mid, .66)); g.addColorStop(.25, mix(th.sand[0], th.mid, .3)); g.addColorStop(1, mix(th.sand[0], th.mid, .06)); poly(x, lane); x.fillStyle = g; x.fill();
    for (const s of [-1, 1]) { poly(x, [P(s * v.lane, 0, 400), P(s * (v.lane + .1), 0, 400), P(s * (v.lane + .1), 0, 1.85), P(s * v.lane, 0, 1.85)]); x.fillStyle = rgba(mix(th.sand[1], th.deep, .45), .75); x.fill(); }
    for (let i = 0; i < 40; i++) { // pebbles, starfish and shells along both edges
      const s = i % 2 ? 1 : -1, Z = 2.1 + (i >> 1) * .56 + .3 * rand(i + 3), [px, py] = P(s * (v.lane + .1 + .13 * rand(i + 40)), 0, Z), r = (.05 + .045 * rand(i + 8)) * v.f / Z, haze = ramp(Z, 4, 13) * .7, kind = (i >> 1) % 3;
      x.lineJoin = 'round'; x.lineWidth = Math.max(1, r * .16); x.strokeStyle = mix(INK, th.mid, haze);
      if (kind === 0) { x.fillStyle = mix(i % 4 ? '#9fb4c0' : '#e8eef2', th.mid, haze); x.beginPath(); x.ellipse(px, py - r * .35, r, r * .6, 0, 0, 7); x.fill(); }
      else if (kind === 1) { star(x, px, py - r * .3, r * 1.25, i); x.fillStyle = mix(i % 4 ? '#ff7d5c' : '#ffc94d', th.mid, haze); x.fill(); x.stroke(); }
      else { shell(x, px, py - r * .7, r * 1.1); x.fillStyle = mix('#fff3dc', th.mid, haze); x.fill(); x.stroke(); }
    }
    return c;
  });
}

/** The sunken stone arch the walls come through, drawn once. */
function gate(v, th) {
  return once(E.kept, `ocean gate ${v.ww} ${th.mid}`, 40, () => {
    const k = v.f / FRAME, t = .26 * k, w = (v.ww + .08) * k, h = (v.wh + .05) * k, c = make(Math.ceil(w + 2 * t + 100), Math.ceil(h + t + 120)), x = c.getContext('2d'), stone = ['#a7bab4', '#84999c', '#c0cdc0'].map(s => mix(s, th.mid, .28));
    x.translate(50, 80);
    const block = (X, Y, bw, bh, n) => {
      const col = stone[n % 3], g = x.createLinearGradient(0, Y, 0, Y + bh); g.addColorStop(0, tone(col, 1.3)); g.addColorStop(.3, col); g.addColorStop(1, tone(col, .66));
      x.fillStyle = mix(INK, th.deep, .4); box(x, X - 3, Y - 3, bw + 6, bh + 7, 13); x.fill(); x.fillStyle = g; box(x, X, Y, bw, bh, 11); x.fill();
      x.fillStyle = rgba(tone(col, .45), .4); for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(X + bw * (.15 + .7 * rand(n * 7 + j)), Y + bh * (.25 + .55 * rand(n * 11 + j)), 2 + 3 * rand(n + j), 0, 7); x.fill(); }
    };
    for (const [X, side] of [[0, 0], [w + t, 1]]) { let Y = h + t, n = side * 20; while (Y > t + 4) { const bh = Math.min(Y - t + 6, 40 + 24 * rand(n + 3)); block(X - 5 + 6 * (rand(n + 9) - .5), Y - bh, t + 10, bh - 4, n); Y -= bh; n++; } }
    for (let X = -16, n = 50; X < w + 2 * t + 16; n++) { const bw = Math.min(w + 2 * t + 16 - X, 62 + 56 * rand(n)), lift = Math.sin(Math.PI * clamp((X + bw / 2) / (w + 2 * t))) * 18; block(X, -lift - 8, bw - 4, t + 9 + lift * .45, n); X += bw; } // lintel, a low arch
    // what has grown on it
    for (let i = 0; i < 11; i++) { const u = rand(i + 4), X = u * (w + 2 * t), Y = -10 - Math.sin(Math.PI * u) * 18; x.fillStyle = i % 2 ? '#3fae7a' : '#2b8f74'; x.beginPath(); x.ellipse(X, Y, 16 + 22 * rand(i + 30), 6 + 5 * rand(i + 50), 0, 0, 7); x.fill(); }
    for (const [X, Y, col, s] of [[t * .5, -22, '#ff7d5c', 1], [w + t * 1.6, -24, '#ff9ec0', 1.1], [w * .5 + t, -34, '#ffd24d', .8], [-4, h * .45, '#b78cff', .8], [w + 2 * t + 4, h * .62, '#ff7d5c', .9]]) {
      x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = 7 * s; for (let j = -2; j <= 2; j++) { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + j * 6 * s, Y - 16 * s, X + j * 15 * s, Y - (40 - 5 * Math.abs(j)) * s); x.stroke(); } x.lineCap = 'butt';
    }
    star(x, t * .5, h * .72 + t, 17, .4); x.fillStyle = '#ffc94d'; x.fill(); x.strokeStyle = INK; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
    return { c, dx: 50 + t + w / 2, dy: 80 + t + h, t, w, h };
  });
}

const SCHOOLS = [[150, 1.3, 8, 11, 0], [292, -.9, 6, 15, 1], [446, 1.9, 9, 8, 2], [236, -1.5, 5, 9, 0]];

/** Sea floor, path and arch at beat `b`. `A` is the picture, `G` the layer of light. */
function stage(A, G, v, th, b) {
  const beat = Math.exp(-(b - Math.floor(b)) * 5), P = (X, Y, Z) => at(v, X, Y, Z);
  A.drawImage(backdrop(v, th), v.x, 0);

  // rays of sun that sway slowly
  const g = G.createLinearGradient(0, 0, 0, 820); g.addColorStop(0, rgba(th.top, .2)); g.addColorStop(1, rgba(th.top, 0)); G.fillStyle = g;
  for (let i = 0; i < 6; i++) { const x0 = v.cx + (i - 2.5) * v.w * .2 + Math.sin(b * .21 + i * 2.1) * 50, lean = 150 + 70 * Math.sin(b * .13 + i), w0 = 30 + 28 * rand(i + 3), w1 = 110 + 90 * rand(i + 9); G.globalAlpha = .5 + .4 * Math.sin(b * .31 + i * 1.9); poly(G, [[x0 - w0, -10], [x0 + w0, -10], [x0 + lean + w1, 820], [x0 + lean - w1, 820]]); G.fill(); }
  G.globalAlpha = 1;

  // schools of fish cross the water behind the arch
  SCHOOLS.forEach(([y, speed, n, s, kind], i) => {
    const dir = Math.sign(speed), span = v.w + 520, x0 = v.x - 260 + ((b * speed * 26 + rand(i + 5) * span) % span + span) % span;
    A.fillStyle = kind === 0 ? 'rgba(255,255,255,.8)' : kind === 1 ? rgba(th.accent, .9) : rgba(mix(th.deep, th.mid, .3), .75);
    for (let j = 0; j < n; j++) fish(A, x0 + (rand(i * 31 + j) - .5) * 200, y + (rand(i * 17 + j) - .5) * 76 + Math.sin(b * .9 + j * 1.3) * 5, s * (.75 + .5 * rand(i + j * 3)), dir, Math.sin(b * 4 + j) * s * .22);
  });

  // kelp on both sides
  A.lineCap = A.lineJoin = 'round';
  for (let i = 17; i >= 0; i--) {
    const s = i % 2 ? 1 : -1, Z = 3 + (i >> 1) * 1.15 + rand(i + 2) * .6, k = v.f / Z, tall = 1.2 + 1.5 * rand(i + 60), [x0, y0] = P(s * (v.lane + .5 + 1.5 * rand(i + 30)), 0, Z); if (x0 < v.x - 90 || x0 > v.x + v.w + 90) continue;
    const haze = ramp(Z, 3, 13) * .72, pts = []; for (let j = 0; j <= 6; j++) pts.push([x0 + Math.sin(b * .55 + i * 1.7 + j * .75) * .14 * k * (j / 6) ** 1.3, y0 - tall * k * j / 6]);
    A.strokeStyle = mix(th.kelp, th.mid, haze); A.lineWidth = Math.max(2, .075 * k); A.beginPath(); pts.forEach((p, j) => (j ? A.lineTo(p[0], p[1]) : A.moveTo(p[0], p[1]))); A.stroke();
    A.fillStyle = mix(th.kelp2, th.mid, haze); for (let j = 1; j <= 6; j++) { const side = j % 2 ? 1 : -1, [px, py] = pts[j]; A.beginPath(); A.ellipse(px + side * .12 * k, py + .03 * k, .16 * k, .055 * k, -side * (.5 + .2 * Math.sin(b * .55 + i + j)), 0, 7); A.fill(); }
  }

  // ripples in the sand that run towards you with the beat
  const gap = 1.1, run = (b * gap / 2) % gap;
  for (let i = 10; i >= 0; i--) {
    const Z = 1.75 + (i + 1) * gap - run, fade = (1 - soft(ramp(Z, 7, 12.5))) * ramp(Z, 1.75, 2.5); if (fade <= 0) continue;
    for (const [c, dz, lw] of [[rgba(mix(th.sand[1], th.deep, .3), .3 * fade), .07, 1.3], [`rgba(255,255,255,${(.3 + .3 * beat) * fade})`, 0, 1]]) { A.strokeStyle = c; A.lineWidth = clamp(15 / Z, 1.5, 8) * lw; A.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 4 - 1, p = P(u * v.lane * .84, 0, Z + dz + .3 * u * u + Math.sin(j * 1.9 + i * 2.3) * .06); j ? A.lineTo(p[0], p[1]) : A.moveTo(p[0], p[1]); } A.stroke(); }
  }
  A.lineCap = 'butt'; A.lineJoin = 'miter';

  // the arch, with jellyfish that glow on the beat
  const p = gate(v, th), [fx, fy] = P(0, 0, FRAME); A.drawImage(p.c, fx - p.dx, fy - p.dy);
  for (let i = 0; i < 4; i++) {
    const X = fx - p.w / 2 + p.w * (.14 + .24 * i), Y = fy - p.h - p.t - 62 - 9 * Math.sin(b * Math.PI / 2 + i * 1.7), on = .5 + .5 * (i % 2 ? beat : Math.exp(-((b + .5) % 1) * 5)), gl = G.createRadialGradient(X, Y, 0, X, Y, 90);
    gl.addColorStop(0, rgba(th.lamp, .8 * on)); gl.addColorStop(1, rgba(th.lamp, 0)); G.fillStyle = gl; G.fillRect(X - 90, Y - 90, 180, 180);
    A.strokeStyle = rgba(th.lamp, .85); A.lineWidth = 2.5; for (let j = -1; j <= 1; j++) { A.beginPath(); A.moveTo(X + j * 9, Y + 2); A.quadraticCurveTo(X + j * 9 + Math.sin(b * 2 + i + j) * 7, Y + 17, X + j * 10, Y + 30); A.stroke(); }
    A.fillStyle = tone(th.lamp, 1.25); A.beginPath(); A.ellipse(X, Y + 3, 19, 18, 0, Math.PI, 0); A.closePath(); A.fill(); A.fillStyle = 'rgba(255,255,255,.75)'; A.beginPath(); A.ellipse(X - 6, Y - 7, 6, 3.5, -.5, 0, 7); A.fill();
  }
}

/** Bubbles that rise past the camera. */
function bubbles(A, G, v, th, b) {
  for (let i = 0; i < 38; i++) {
    const Z = 1.5 + rand(i + 40) * 9.5, Y = ((b * .3 * (.6 + .8 * rand(i + 80)) + rand(i + 120) * 4.2) % 4.2) - .1, X = (rand(i) - .5) * 7.6 + Math.sin(b * 1.1 + i) * .07, p = at(v, X, Y, Z), r = clamp((.03 + .05 * rand(i + 7)) * v.f / Z, 1.5, 24), f = (1 - ramp(Y, 3.2, 4.1)) * (1 - ramp(Z, 8, 11) * .6);
    if (f > 0 && p[0] > v.x - r && p[0] < v.x + v.w + r) bubble(A, p[0], p[1], r, .8 * f);
  }
}

/** The "GET READY" board that hangs in the arch; `y` 0 is in place, 1 is pulled up out of sight. */
function sign(A, G, v, th, y, b, t) {
  if (y >= 1) return;
  const p = gate(v, th), [fx, fy] = at(v, 0, 0, FRAME), X = fx - p.w / 2, Y = fy - p.h, k = Math.min(1, v.ww / 2.4), beat = Math.exp(-(b - Math.floor(b)) * 5);
  for (const x of [A, G]) { x.save(); x.beginPath(); x.rect(X, Y - 2, p.w, p.h + 2); x.clip(); x.translate(0, -y * (p.h + 6)); }
  G.globalCompositeOperation = 'destination-out'; G.fillRect(X, Y, p.w, p.h);
  const g = A.createLinearGradient(0, Y, 0, fy); g.addColorStop(0, WOOD[0]); g.addColorStop(1, WOOD[1]); A.fillStyle = g; A.fillRect(X, Y - 2, p.w, p.h + 2);
  A.strokeStyle = 'rgba(70,40,14,.4)'; A.lineWidth = 3; for (let r = 1; r < 5; r++) { A.beginPath(); A.moveTo(X, Y + r * p.h / 5); A.lineTo(X + p.w, Y + r * p.h / 5); A.stroke(); }
  A.fillStyle = 'rgba(70,40,14,.25)'; for (let i = 0; i < 9; i++) { A.beginPath(); A.ellipse(X + p.w * rand(i + 61), Y + p.h * rand(i + 71), 16 + 22 * rand(i), 3.5, 0, 0, 7); A.fill(); }
  A.strokeStyle = '#f0dba6'; A.lineWidth = 7; box(A, X + 13, Y + 13, p.w - 26, p.h - 26, 18); A.stroke();
  [[t.ready1, -28, '#fff'], [t.ready2, 92, th.accent]].forEach(([s, oy, c]) => say(A, s, fx, Y + p.h / 2 + oy * k * 1.05, 112 * k, { fill: c, line: INK, lw: 26 * k, lean: 0, max: p.w * .78, scale: 1 + .03 * beat }));
  A.lineJoin = 'round'; for (const [sx, sy, col, rot] of [[38, 38, '#ff7d5c', .3], [p.w - 38, p.h - 38, '#ffc94d', 1]]) { star(A, X + sx, Y + sy, 19 * k + 4, rot); A.fillStyle = col; A.fill(); A.strokeStyle = INK; A.lineWidth = 3.5; A.stroke(); }
  for (const x of [A, G]) x.restore();
}

// ---------- walls ----------
/** A slab of reef rock in one colour with the shape `paint` cut out of it. */
function buildWall(v, colour, paint) {
  const U = v.ww > 2 ? 800 : 1000, w = Math.round(v.ww * U), h = Math.round(v.wh * U), { mask, rim } = carve(x => paint(x, w, h), w, h, 15), x = ctxOf(w * E.S, h * E.S), [c1, c2] = ROCK[colour], n = v.ww > 2 ? 0 : 500; x.scale(E.S, E.S);
  const edge = [], lump = i => 8 + 26 * rand(i + n + 13); // a lumpy outline; the foot is nearly flat because it stands in the sand
  for (let i = 0; i < 12; i++) edge.push([70 + (w - 140) * i / 11, lump(i)]);
  for (let i = 0; i < 7; i++) edge.push([w - lump(i + 20), 80 + (h - 150) * i / 6]);
  for (let i = 0; i < 12; i++) edge.push([w - 60 - (w - 120) * i / 11, h - 3 - 7 * rand(i + n + 40)]);
  for (let i = 0; i < 7; i++) edge.push([lump(i + 60), h - 70 - (h - 150) * i / 6]);
  const outline = () => { x.beginPath(); edge.forEach((p, i) => { const q = edge[(i + 1) % edge.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? x.quadraticCurveTo(p[0], p[1], m[0], m[1]) : x.moveTo(m[0], m[1]); }); x.quadraticCurveTo(edge[0][0], edge[0][1], (edge[0][0] + edge[1][0]) / 2, (edge[0][1] + edge[1][1]) / 2); x.closePath(); };
  const g = x.createLinearGradient(0, 0, w * .3, h); g.addColorStop(0, c1); g.addColorStop(1, c2); outline(); x.fillStyle = g; x.fill(); x.save(); x.clip();
  for (let i = 0; i < 70; i++) { x.fillStyle = i % 2 ? rgba(tone(c2, .72), .2) : rgba(tone(c1, 1.5), .26); x.beginPath(); x.ellipse(rand(i + n) * w, rand(i + n + 100) * h, 50 + 120 * rand(i + n + 200), 30 + 70 * rand(i + n + 300), rand(i) * 3, 0, 7); x.fill(); } // mottled
  x.fillStyle = rgba(tone(c2, .5), .34); for (let i = 0; i < 170; i++) { x.beginPath(); x.arc(rand(i + n + 400) * w, rand(i + n + 500) * h, 3 + 7 * rand(i + n + 600), 0, 7); x.fill(); } // pores
  for (let i = 0; i < 30; i++) { const X = rand(i + n + 700) * w, Y = rand(i + n + 800) * h, r = 12 + 13 * rand(i + n + 900); x.fillStyle = tone(c1, 1.6); x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.fillStyle = tone(c2, .5); x.beginPath(); x.arc(X, Y, r * .42, 0, 7); x.fill(); } // barnacles
  const sun = x.createLinearGradient(0, 0, 0, h); sun.addColorStop(0, 'rgba(255,255,255,.3)'); sun.addColorStop(.3, 'rgba(255,255,255,0)'); sun.addColorStop(.75, 'rgba(0,20,60,0)'); sun.addColorStop(1, 'rgba(0,20,60,.2)'); x.fillStyle = sun; x.fillRect(0, 0, w, h); x.restore();
  outline(); x.lineJoin = 'round'; x.strokeStyle = tone(c2, .42); x.lineWidth = 12; x.stroke();
  x.drawImage(tinted(rim, tone(c1, 1.75)), 0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0, w, h);
  const side = tinted(mask, x => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, tone(c2, .3)); g.addColorStop(1, tone(c2, .62)); return g; });
  return { mask, face: x.canvas, side, dark: tinted(mask, '#041a4c'), colour: c1 };
}

/** The slab `Z` away. You look through the hole at the water behind, and see how thick the rock is. */
function drawWall(A, G, T, v, wall, Z, { alpha = 1, shade = .5 } = {}) {
  const place = z => { const s = v.f / z, w = v.ww * s, h = v.wh * s; return [v.cx - w / 2, v.cy + v.cam * s - h, w, h]; }, front = place(Z), back = place(Z + .2), y = front[1] + front[3];
  if (y < H) { const z = Z * .8, q = at(v, 0, 0, z)[1], g = A.createLinearGradient(0, y, 0, q); g.addColorStop(0, `rgba(4,26,70,${.42 * alpha})`); g.addColorStop(1, 'rgba(4,26,70,0)'); A.fillStyle = g; poly(A, [at(v, -v.ww / 2, 0, Z), at(v, v.ww / 2, 0, Z), at(v, v.ww / 2 + .12, 0, z), at(v, -v.ww / 2 - .12, 0, z)]); A.fill(); } // shadow on the sand
  A.globalAlpha = alpha * shade; A.drawImage(wall.dark, ...front);
  T.clearRect(0, 0, W, H); T.drawImage(wall.side, ...front); T.globalCompositeOperation = 'destination-out'; T.drawImage(wall.mask, ...back); T.globalCompositeOperation = 'source-over';
  A.globalAlpha = alpha; A.drawImage(T.canvas, 0, 0, W, H); A.drawImage(wall.face, ...front); A.globalAlpha = 1;
  G.save(); G.globalCompositeOperation = 'destination-out'; G.globalAlpha = alpha; G.drawImage(wall.face, ...front); G.globalAlpha = alpha * .45; G.drawImage(wall.dark, ...front); G.restore();
}

// ---------- people ----------
/** A diver: a pale figure with a dark blue line around it. `grow` makes the line thicker, `wide` leaves room for two. */
function person(A, pose, X, Y, k, { fill = ['#ffffff', '#bfe9ff'], line = INK, grow = 0, wide = 1.5 } = {}) {
  const w = Math.ceil(k * wide), h = Math.ceil(k * 1.35), f = figure(pose), c = carve(x => drawFigure(x, f, w / 2, h - k * .06, k), w, h, k * .013), g = x => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]); return g; };
  if (line) A.drawImage(tinted(grow ? carve(x => drawFigure(x, f, w / 2, h - k * .06, k, grow), w, h, k * .013).mask : c.rim, line), X - w / 2, Y - h + k * .06, w, h);
  A.drawImage(tinted(c.mask, g), X - w / 2, Y - h + k * .06, w, h);
}

// ---------- overlays ----------
function warning({ A, G, light, after }, b, versus, text) { // a sonar ping, twice
  const k = b < 4 || b > 8 ? 0 : Math.sin(Math.PI * ramp(b % 2, 0, 1.6)) ** .8, slide = Math.min(out(ramp(b, 3.8, 4.4)), 1 - soft(ramp(b, 7.5, 8))); if (slide <= 0) return;
  const rings = (x, c, lw) => { for (let j = 0; j < 3; j++) { const u = (((b - 4) / 2 + j / 3) % 1 + 1) % 1; x.strokeStyle = rgba(c, (1 - u) * slide * (x === A ? .75 : .9)); x.lineWidth = lw * (1 - .5 * u); x.beginPath(); x.arc(W / 2, H / 2 + 14, 120 + 980 * u, 0, 7); x.stroke(); } };
  light.push(() => { A.fillStyle = `rgba(3,20,70,${.3 * k})`; A.fillRect(0, 0, W, H); rings(G, '#7df3ff', 26); });
  after.push(() => {
    rings(A, '#e6fdff', 6);
    if (k > .02) { // a buoy with the mark on it
      const s = .9 + .16 * k, X = W / 2, Y = H / 2 + 14; A.save(); A.globalAlpha = Math.min(1, k * 1.5); A.translate(X, Y); A.scale(s, s);
      A.fillStyle = INK; A.beginPath(); A.arc(0, 8, 168, 0, 7); A.fill(); A.fillStyle = '#ff6a3d'; A.beginPath(); A.arc(0, 0, 160, 0, 7); A.fill();
      A.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { A.beginPath(); A.moveTo(0, 0); A.arc(0, 0, 160, i * Math.PI / 2 - .32, i * Math.PI / 2 + .32); A.closePath(); A.fill(); }
      A.fillStyle = '#fff8e6'; A.beginPath(); A.arc(0, 0, 104, 0, 7); A.fill(); A.strokeStyle = INK; A.lineWidth = 9; A.stroke(); A.beginPath(); A.arc(0, 0, 160, 0, 7); A.stroke();
      say(A, '!', 0, 66, 190, { fill: '#ff4a3d', line: INK, lw: 20, lean: 0 }); A.restore();
    }
    for (const e of [-1, 1]) { // bands of kelp green with a wave along the inner edge
      const h = 84, y = e < 0 ? -h + h * slide : H - h * slide, g = A.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, e < 0 ? '#0f6b58' : '#1e9273'); g.addColorStop(1, e < 0 ? '#1e9273' : '#0f6b58');
      A.fillStyle = g; A.beginPath(); const inner = e < 0 ? y + h : y; A.moveTo(0, e < 0 ? y : y + h); A.lineTo(W, e < 0 ? y : y + h); for (let px = W + 60; px >= -60; px -= 30) A.lineTo(px, inner + Math.sin((px + e * b * 60) / 60 * Math.PI) * 9 - e * 4); A.closePath(); A.fill();
      for (let i = -1; i < 18; i++) bubble(A, i * 120 + (((e * b * 44) % 120) + 120) % 120, y + h / 2 + Math.sin(i * 2.1) * 16, 7 + 5 * rand(i + 3), .5);
      for (const X of versus ? [W * .16, W * .84] : [W / 2]) { A.fillStyle = INK; box(A, X - 274, y + 9, 548, h - 18, 33); A.fill(); A.fillStyle = k > .3 ? SAND[0] : mix(SAND[1], '#8a7a55', .5); box(A, X - 268, y + 14, 536, h - 28, 28); A.fill(); say(A, text, X, y + h / 2 + 17, 46, { fill: INK, max: 480, lean: LEAN }); }
    }
  });
}

function bigText({ A, G, light, after }, s, X, Y, size, colour, u, { life = 2.4, max = 1600 } = {}) { // floats up, stays, leaves; `u` in beats
  if (u <= 0 || u >= life) return; const o = { alpha: 1 - soft(ramp(u, life - .5, life)), scale: pop(ramp(u, 0, .55)) * (1 + .02 * Math.min(u, 2.5)), max, lean: LEAN }, y = Y + Math.sin(u * 1.5) * 7;
  light.push(() => say(G, s, X, y, size, { ...o, fill: rgba(colour, .3), line: rgba(colour, .45), lw: size * .22 }));
  after.push(() => {
    say(A, s, X, y + size * .07, size, { ...o, fill: INK, line: INK, lw: size * .3 }); say(A, s, X, y, size, { ...o, fill: colour, line: colour, lw: size * .17 }); say(A, s, X, y, size, { ...o, fill: '#fff' });
    const half = Math.min(max, s.length * size * .56) / 2; for (let i = 0; i < 9; i++) { const n = i + s.length * 7, rise = (u * (50 + 60 * rand(n)) + rand(n + 3) * size) % (size * 1.5); bubble(A, X + (rand(n + 9) - .5) * 2.1 * half, y + size * .1 - rise, 6 + size * .06 * rand(n + 5), o.alpha * ramp(u, .2, .7) * (1 - rise / (size * 1.5))); }
  });
}

function count({ A, G, light, after }, b, X, Y, th, go) { // every number sits in a bubble that pops on the next beat
  const i = Math.floor(b), u = b - i, s = { 9: '3', 10: '2', 11: '1', 12: go }[i]; if (!s) return;
  const c = { 9: '#3ecf8e', 10: '#ffb224', 11: '#ff6a4a', 12: th.accent }[i], gone = ramp(u, .7, 1), a = ramp(u, 0, .1) * (1 - soft(gone)), R = (i === 12 ? 215 : 165) * (.55 + .45 * pop(ramp(u, 0, .32))) * (1 + .3 * gone), cy = Y - 82;
  light.push(() => { const g = G.createRadialGradient(X, cy, R * .5, X, cy, R * 1.5); g.addColorStop(0, rgba(c, .55 * a)); g.addColorStop(1, rgba(c, 0)); G.fillStyle = g; G.fillRect(X - R * 1.5, cy - R * 1.5, R * 3, R * 3); });
  after.push(() => {
    const g = A.createRadialGradient(X - R * .2, cy - R * .25, R * .1, X, cy, R); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(.75, rgba(c, .3)); g.addColorStop(1, rgba(c, .62));
    A.save(); A.globalAlpha = a; A.fillStyle = g; A.beginPath(); A.arc(X, cy, R, 0, 7); A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 9; A.stroke(); A.lineCap = 'round'; A.lineWidth = 13; A.beginPath(); A.arc(X, cy, R * .78, Math.PI * 1.12, Math.PI * 1.42); A.stroke(); A.beginPath(); A.arc(X, cy, R * .78, Math.PI * 1.48, Math.PI * 1.52); A.stroke(); A.restore();
    if (gone > 0) for (let j = 0; j < 12; j++) { const an = j * Math.PI / 6 + i, d = R + 150 * out(gone); bubble(A, X + Math.cos(an) * d, cy + Math.sin(an) * d, 13 * (1 - gone) + 3, 1 - gone); }
    const o = { alpha: a, scale: 1 + .9 * (1 - out(ramp(u, 0, .3))), max: R * 1.5, lean: LEAN }; say(A, s, X, Y + 10, 220, { ...o, fill: INK, line: INK, lw: 44 }); say(A, s, X, Y, 220, { ...o, fill: '#fff', line: c, lw: 24 });
  });
}

function confetti(A, u, seed) { // bubbles burst up from both corners, with a few starfish and shells; `u` in beats since the wall went by
  if (u <= 0 || u > 5) return; const t = u * BEAT, a = 1 - ramp(u, 3.6, 5), cs = ['#ff7d5c', '#ffc94d', '#ff9ec0', '#fff3dc'];
  for (let i = 0; i < 84; i++) {
    const s = i % 2 ? 1 : -1, n = seed * 200 + i, X = W / 2 + s * 1010 - s * (260 + 900 * rand(n)) * (1 - Math.exp(-t * 1.3)) + Math.sin(t * 3 + i) * 14, Y = 1060 - (420 + 760 * rand(n + 7)) * (t * .55 + .22 * t * t); if (Y < -40) continue;
    bubble(A, X, Y, 6 + 24 * rand(n + 3) ** 2, a);
  }
  A.lineJoin = 'round'; A.strokeStyle = INK; A.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, n = seed * 300 + i, vx = -s * (340 + 760 * rand(n)), vy = -(700 + 700 * rand(n + 7)), X = W / 2 + s * 1000 + vx * t * (1 - .16 * t), Y = 1010 + vy * t + 470 * t * t; if (Y > H + 40) continue;
    A.save(); A.globalAlpha = a; A.translate(X, Y); A.rotate(t * (1.5 + 3 * rand(n + 3)) * s + i); i % 4 === 3 ? shell(A, 0, 0, 20) : star(A, 0, 0, 24); A.fillStyle = cs[i % 4]; A.fill(); A.stroke(); A.restore();
  }
}

function badge(A, G, X, Y, s, c) { // player marker: a shell with the label on it, small enough to stay above the wall
  A.save(); A.translate(X, Y - 26); A.lineJoin = 'round'; shell(A, 0, 0, 54); A.fillStyle = c; A.fill(); A.strokeStyle = INK; A.lineWidth = 7; A.stroke();
  A.strokeStyle = tone(c, .62); A.lineWidth = 4; A.lineCap = 'round'; for (let i = -2; i <= 2; i++) { A.beginPath(); A.moveTo(i * 3, 20); A.lineTo(i * 17, -40 + Math.abs(i) * 7); A.stroke(); } A.restore();
  say(A, s, X, Y + 2, 42, { fill: '#fff', line: INK, lw: 11, lean: LEAN });
}

function hud(A, G, part, total, th, b, t) {
  say(A, `${t.level} ${part.i + 1}/${total}`, 56, H - 42, 58, { align: 'left', fill: '#fff', line: INK, lw: 15, max: 760, lean: LEAN });
  const next = part.next; if (!next) return;
  const X = W - 112, Y = H - 100 + Math.sin(b * Math.PI / 2) * 4, who = next.mode === 'versus' ? [{ pose: next.poses[0], x: -.62 }, { pose: next.poses[1], x: .62 }] : shapeOf(next), f = figure(who), q = fit(f, X - 58, Y - 50, 116, 92, 88), c = ROCK[next.mode === 'versus' ? 'lemon' : next.wall];
  say(A, t.next, X - 98, H - 80, 46, { align: 'right', fill: '#fff', line: INK, lw: 13, max: 420, lean: LEAN });
  const g = A.createRadialGradient(X - 20, Y - 26, 8, X, Y, 82); g.addColorStop(0, tone(c[0], 1.5)); g.addColorStop(1, c[1]); A.fillStyle = g; A.beginPath(); A.arc(X, Y, 80, 0, 7); A.fill(); A.strokeStyle = '#fff'; A.lineWidth = 7; A.stroke();
  A.fillStyle = INK; drawFigure(A, f, q.ox, q.oy, q.k); A.strokeStyle = 'rgba(255,255,255,.85)'; A.lineCap = 'round'; A.lineWidth = 7; A.beginPath(); A.arc(X, Y, 64, Math.PI * 1.12, Math.PI * 1.36); A.stroke(); A.lineCap = 'butt';
}

function versusBar(A, G, b, plates) { // a rope with floats between the two sides
  G.save(); G.globalCompositeOperation = 'destination-out'; G.fillRect(W / 2 - 16, 0, 32, H); G.restore();
  A.fillStyle = INK; A.fillRect(W / 2 - 11, 0, 22, H); A.fillStyle = '#f0dba6'; A.fillRect(W / 2 - 7, 0, 14, H); A.strokeStyle = '#b3823f'; A.lineWidth = 3; A.beginPath(); for (let y = -20; y < H; y += 20) { A.moveTo(W / 2 - 7, y + 13); A.lineTo(W / 2 + 7, y); } A.stroke();
  for (let i = 0; i < 6; i++) { const Y = 258 + i * 152 + Math.sin(b * Math.PI / 2 + i * 1.3) * 7; A.fillStyle = INK; A.beginPath(); A.ellipse(W / 2, Y, 30, 37, 0, 0, 7); A.fill(); A.fillStyle = PLAYERS[i % 2]; A.beginPath(); A.ellipse(W / 2, Y, 24, 31, 0, 0, 7); A.fill(); A.fillStyle = '#fff'; A.fillRect(W / 2 - 23, Y - 6, 46, 12); A.fillStyle = 'rgba(255,255,255,.55)'; A.beginPath(); A.ellipse(W / 2 - 9, Y - 17, 6, 4, -.5, 0, 7); A.fill(); }
  for (const [s, c, l] of [[-1, PLAYERS[0], 'P1'], [1, PLAYERS[1], 'P2']]) { const X = W / 2 + (s < 0 ? -330 : 0); A.globalAlpha = plates; A.fillStyle = INK; box(A, X, 34, 330, 96, 48); A.fill(); A.fillStyle = c; box(A, X + 7, 41, 316, 76, 38); A.fill(); A.fillStyle = 'rgba(255,255,255,.28)'; box(A, X + 22, 47, 286, 22, 11); A.fill(); say(A, l, W / 2 + s * 205, 104, 62, { fill: '#fff', line: INK, lw: 12, lean: LEAN }); A.globalAlpha = 1; }
  const k = 1 + .07 * Math.exp(-(b % 1) * 5); A.save(); A.translate(W / 2, 84); A.scale(k, k); A.fillStyle = INK; A.beginPath(); A.arc(0, 3, 74, 0, 7); A.fill(); A.fillStyle = '#fff'; A.beginPath(); A.arc(0, 0, 68, 0, 7); A.fill();
  A.fillStyle = '#ff6a3d'; for (let i = 0; i < 4; i++) { A.beginPath(); A.moveTo(0, 0); A.arc(0, 0, 68, i * Math.PI / 2 + .45, i * Math.PI / 2 + 1.12); A.closePath(); A.fill(); } A.fillStyle = INK; A.beginPath(); A.arc(0, 0, 46, 0, 7); A.fill(); A.restore();
  say(A, 'VS', W / 2 - 2, 106, 60, { fill: '#ffe27a', scale: k, lean: LEAN });
}

// ---------- thumbnail ----------
/** A scene, not a poster: the reef wall with light in the hole, a diver swimming up to it, the name on a driftwood board. */
function thumb(c, show, r) {
  const { A, G, T } = c, versus = r?.mode === 'versus', th = themes[r && !versus ? r.theme : show.theme], v = { ...view('solo'), cx: 1335, cy: 630 }, Z = 3.9, s = v.f / Z, mid = v.cy + v.cam * s - v.wh * s * .5, lines = show.title.map(q => q.trim()).filter(Boolean);
  stage(A, G, v, th, 6.3); bubbles(A, G, v, th, 5);
  const g = G.createRadialGradient(v.cx, mid, 20, v.cx, mid, 520); g.addColorStop(0, rgba(th.top, .85)); g.addColorStop(1, rgba(th.top, 0)); G.fillStyle = g; G.fillRect(0, 0, W, H); // light that falls through the hole
  if (r) drawWall(A, G, T, v, versus ? poseWall(v, 'lemon', 'one ' + r.poses[0], POSES[r.poses[0]]) : poseWall(v, r.wall, wallName(r), shapeOf(r)), Z, { shade: .2 });
  shine(c);
  A.fillStyle = 'rgba(255,255,255,.95)'; for (let i = 0; i < 7; i++) fish(A, 700 + rand(i + 3) * 300, 500 + rand(i + 9) * 150, 20 + 12 * rand(i), 1, 3); // a school on its way to the wall
  // the board with the name, hung on two ropes
  const bw = 1000, bh = lines.length > 1 ? 400 : 250, bx = 250, by = 34, room = bw - 130; A.save(); A.translate(bx + bw / 2, by + bh / 2); A.rotate(-.03);
  for (const [c, lw] of [[INK, 18], ['#f0dba6', 9]]) { A.strokeStyle = c; A.lineWidth = lw; for (const X of [-bw * .36, bw * .36]) { A.beginPath(); A.moveTo(X, -bh / 2 + 10); A.lineTo(X - 14, -bh / 2 - 140); A.stroke(); } }
  A.fillStyle = INK; box(A, -bw / 2 - 11, -bh / 2 - 9, bw + 22, bh + 30, 50); A.fill(); const wood = A.createLinearGradient(0, -bh / 2, 0, bh / 2); wood.addColorStop(0, SAND[0]); wood.addColorStop(1, SAND[1]); A.fillStyle = wood; box(A, -bw / 2, -bh / 2, bw, bh, 40); A.fill();
  A.strokeStyle = 'rgba(132,92,40,.3)'; A.lineWidth = 4; for (const Y of [-bh / 6, bh / 6]) { A.beginPath(); A.moveTo(-bw / 2 + 24, Y); A.lineTo(bw / 2 - 24, Y); A.stroke(); }
  const word = (q, y, size, ring) => { say(A, q, 0, y + size * .06, size, { fill: INK, line: INK, lw: size * .3, max: room, lean: LEAN }); say(A, q, 0, y, size, { fill: ring, line: ring, lw: size * .15, max: room, lean: LEAN }); say(A, q, 0, y, size, { fill: '#fff', max: room, lean: LEAN }); };
  if (lines.length > 1) { word(lines[0], -bh / 2 + 150, 138, '#19b8c9'); word(lines[1], bh / 2 - 44, 216, '#ff6a3d'); } else if (lines.length) word(lines[0], 70, 190, '#ff6a3d');
  A.lineJoin = 'round'; A.lineWidth = 6; A.strokeStyle = INK; star(A, bw / 2 - 22, bh / 2 - 12, 50, .5); A.fillStyle = '#ffc94d'; A.fill(); A.stroke(); A.restore();
  // the diver, tilted as if swimming up to the wall
  const who = !r ? 'star' : versus ? r.poses[1] : r.mode === 'coop' ? shapeOf(r) : [{ pose: r.pose, flip: r.flip, x: 0 }], two = r?.mode === 'coop';
  A.save(); A.translate(two ? 500 : 330, 1072); A.rotate(two ? -.07 : -.12); person(A, who, 0, 0, two ? 450 : 610, { grow: 15, wide: two ? 2.6 : 1.6 }); A.restore();
  for (let i = 0; i < 6; i++) bubble(A, 90 + 60 * rand(i + 2) + i * 14, 560 - i * 70 - 30 * rand(i + 8), 12 + 22 * rand(i + 5), .95);
  if (r) { const X = 1500, Y = 968; A.fillStyle = INK; box(A, X - 262, Y - 66, 524, 148, 74); A.fill(); A.fillStyle = '#ff6a3d'; box(A, X - 250, Y - 58, 500, 124, 62); A.fill(); A.fillStyle = 'rgba(255,255,255,.3)'; box(A, X - 222, Y - 48, 444, 30, 15); A.fill(); say(A, show.text[r.mode + '1'], X, Y + 34, 84, { fill: '#fff', line: INK, lw: 16, max: 430, lean: LEAN }); }
}

export default {
  paint: { wall: k => ROCK[k], theme: k => [themes[k].top, themes[k].mid, themes[k].deep] },
  glow: true, themes, versus: { themes: ['pink', 'blue'], walls: ['lemon', 'aqua'] },
  stage, sparks: bubbles, sign, buildWall, drawWall, person, warning, bigText, count, confetti, badge, hud, versusBar, thumb,
  ui: {
    hit: .5, lean: LEAN, players: PLAYERS, pill: [SAND[0], INK], plate: [INK, '#fff'], praise: ['#ff7d5c', '#19b8c9', '#ffb224', '#3ecf8e'],
    intro: th => [th.accent === '#7dfff0' ? '#19b8c9' : '#ff8a3d', '#2f7fe0'], thanks: '#ff7d5c', button: ['#ff5a4a', '#5b7a94'],
    veil: 'rgba(3,22,66,.62)', head: ['#fff', INK], steps: ['#ffc94d', '#5fe3d6', '#ff8f6b'], card: 'rgba(6,34,90,.94)', cardBg: ['#35b4d2', '#0b4f95', '#e6cf9a'], cardText: [INK, '#fff'], slab: ['#ffbd8a', '#f06f3c'],
  },
};
