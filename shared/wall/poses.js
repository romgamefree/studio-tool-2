// Front-view human figures built from joint angles and drawn as filled silhouettes. Canvas 2D only,
// so the same code runs in a browser and in Node.
//
// A pose lists the direction of each limb segment in degrees: 0 points down, 90 is level and away
// from the body, 180 points up, negative values cross the body. `lean` tilts the torso (positive to
// the right of the picture). "L" and "R" are the left and right of the picture, not of the person.

const D = Math.PI / 180;
export const BODY = { torso: .29, neck: .05, head: .07, shoulder: .105, hip: .058, upperArm: .155, foreArm: .15, hand: .039, thigh: .245, shin: .245, foot: .085 };
const THICK = { shoulder: .05, hip: .056, neck: .034, upperArm: .044, elbow: .037, wrist: .031, thigh: .063, knee: .049, ankle: .036, toe: .029 };

const sym = (arm, leg, more = {}) => ({ armL: arm, armR: arm, legL: leg, legR: leg, ...more });
/** A straight leg that reaches the floor beside a bent one. */
const straight = (thigh, shin) => { const a = Math.acos((Math.cos(thigh * D) + Math.cos(shin * D)) / 2) / D; return [a, a]; };

export const POSES = {
  star: sym([132, 132], [26, 26]),
  tee: sym([90, 90], [6, 6]),
  goalpost: sym([90, 180], [62, -4]),
  hips: sym([66, -34], [58, -2]),
  lunge: { armL: [90, 90], armR: [90, 90], legR: [62, 2], legL: straight(62, 2) },
  archer: { armL: [90, 90], armR: [88, -88], legR: [58, 4], legL: straight(58, 4) },
  warrior: { armL: [160, 197], armR: [160, 197], legR: [60, 2], legL: straight(60, 2) },
  prayer: { armL: [35, -110], armR: [35, -110], legL: [60, 2], legR: straight(60, 2) },
  tree: { armL: [152, 205], armR: [152, 205], legL: [2, 2], legR: [50, -74], footR: 0 },
  bend: { lean: 20, head: -4, armL: [202, 202], armR: [160, 160], legL: [16, 16], legR: [16, 16] },
  march: { armL: [172, 172], armR: [66, -34], legL: [3, 3], legR: [84, 4] },
  plane: { lean: 28, armL: [118, 118], armR: [62, 62], legR: [-4, -4], legL: [64, 64], footL: 110 },
  kick: { armL: [140, 140], armR: [140, 140], legL: [2, 2], legR: [50, 50], footR: 62 },
  plank: { lean: 58, armR: [0, 0], armL: [180, 180], legL: [58, 58], legR: [-58, -58], footL: 90, footR: -90 },
  // halves of two-player shapes: the inner side is the right of the picture
  holdHigh: { armL: [140, 140], armR: [96, 96], legL: [24, 24], legR: [24, 24] },
  leanOut: { lean: -20, armL: [118, 118], armR: [84, 84], legL: [0, 0], legR: [13, 13] },
  highTen: { armL: [66, -34], armR: [150, 150], legR: [2, 2], legL: [80, 6] },
  lungeOut: { armL: [165, 165], armR: [72, 72], legR: [58, 2], legL: straight(58, 2) },
};

/** Relaxed, arms down. */
export const STAND = { armL: [16, 10], armR: [16, 10], legL: [6, 4], legR: [6, 4] };
const whole = p => ({ lean: 0, head: 0, armL: [12, 8], armR: [12, 8], legL: [4, 4], legR: [4, 4], footL: 90, footR: 90, ...p });
/** The pose a fraction `k` of the way from `a` to `b`, for figures that move. */
export function between(a, b, k) {
  a = whole(a); b = whole(b); const l = (x, y) => (Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * k) : x + (y - x) * k);
  return Object.fromEntries(Object.keys(a).map(n => [n, l(a[n], b[n])]));
}

/** The same pose seen in a mirror. */
export const flip = p => ({ ...p, lean: -(p.lean ?? 0), head: -(p.head ?? 0), armL: p.armR, armR: p.armL, legL: p.legR, legR: p.legL, footL: p.footR, footR: p.footL });

/** Shapes two people make together: who stands where, in body heights between hip centres. */
export const SHAPES = {
  holdHigh: [{ pose: 'holdHigh', x: -.45 }, { pose: 'holdHigh', x: .45, flip: true }],
  leanOut: [{ pose: 'leanOut', x: -.345 }, { pose: 'leanOut', x: .345, flip: true }],
  highTen: [{ pose: 'highTen', x: -.285 }, { pose: 'highTen', x: .285, flip: true }],
  lungeOut: [{ pose: 'lungeOut', x: -.425 }, { pose: 'lungeOut', x: .425, flip: true }],
};

function joints(p) {
  const lean = (p.lean ?? 0) * D, up = [Math.sin(lean), Math.cos(lean)], across = [Math.cos(lean), -Math.sin(lean)];
  const hl = lean * (Math.abs(p.lean ?? 0) > 50 ? 1 : .3), hipAcross = [Math.cos(hl), -Math.sin(hl)];
  const at = (o, d, k) => [o[0] + d[0] * k, o[1] + d[1] * k];
  const seg = (o, deg, len, side) => [o[0] + side * Math.sin(deg * D) * len, o[1] - Math.cos(deg * D) * len];
  const pelvis = [0, 0], chest = at(pelvis, up, BODY.torso), hd = ((p.lean ?? 0) + (p.head ?? 0)) * D;
  const J = { pelvis, chest, head: at(chest, [Math.sin(hd), Math.cos(hd)], BODY.neck + BODY.head) };
  for (const [s, side] of [['L', -1], ['R', 1]]) {
    const arm = p['arm' + s] ?? [12, 8], leg = p['leg' + s] ?? [4, 4];
    const sh = at(chest, across, side * BODY.shoulder), el = seg(sh, arm[0], BODY.upperArm, side), wr = seg(el, arm[1], BODY.foreArm, side);
    const hip = at(pelvis, hipAcross, side * BODY.hip), kn = seg(hip, leg[0], BODY.thigh, side), an = seg(kn, leg[1], BODY.shin, side);
    Object.assign(J, { ['sh' + s]: sh, ['el' + s]: el, ['wr' + s]: wr, ['hand' + s]: seg(wr, arm[1], BODY.hand * .7, side), ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an, ['toe' + s]: seg(an, p['foot' + s] ?? 90, BODY.foot, side) });
  }
  return J;
}

function shapes(J) {
  const T = THICK, out = [['disc', J.head, BODY.head], ['cap', J.chest, T.neck, J.head, T.neck], ['quad', [J.shL, J.shR, J.hipR, J.hipL]],
    ['cap', J.shL, T.shoulder, J.shR, T.shoulder], ['cap', J.hipL, T.hip, J.hipR, T.hip], ['cap', J.shL, T.shoulder, J.hipL, T.hip], ['cap', J.shR, T.shoulder, J.hipR, T.hip]];
  for (const s of 'LR') out.push(
    ['cap', J['sh' + s], T.upperArm, J['el' + s], T.elbow], ['cap', J['el' + s], T.elbow, J['wr' + s], T.wrist], ['disc', J['hand' + s], BODY.hand],
    ['cap', J['hip' + s], T.thigh, J['kn' + s], T.knee], ['cap', J['kn' + s], T.knee, J['an' + s], T.ankle], ['cap', J['an' + s], T.ankle, J['toe' + s], T.toe]);
  return out;
}

const points = s => (s[0] === 'disc' ? [[s[1], s[2]]] : s[0] === 'cap' ? [[s[1], s[2]], [s[3], s[4]]] : s[1].map(p => [p, 0]));

/**
 * Lays out one or more people standing on the same floor.
 * `who` is a pose name, a pose, or a list of { pose, x, flip }. Returns shapes in body heights with
 * the floor at y = 0 (y grows upwards) and the bounding box.
 */
export function figure(who) {
  const list = Array.isArray(who) ? who : [{ pose: who, x: 0 }], all = [];
  for (const f of list) {
    let p = typeof f.pose === 'string' ? POSES[f.pose] : f.pose; if (!p) throw new Error('Unknown pose: ' + f.pose);
    if (f.flip) p = flip(p);
    const sh = shapes(joints(p)), low = Math.min(...sh.flatMap(points).map(([q, r]) => q[1] - r));
    const move = q => [q[0] + (f.x ?? 0), q[1] - low];
    for (const s of sh) all.push(s[0] === 'disc' ? ['disc', move(s[1]), s[2]] : s[0] === 'cap' ? ['cap', move(s[1]), s[2], move(s[3]), s[4]] : ['quad', s[1].map(move)]);
  }
  const pts = all.flatMap(points), box = { x0: Math.min(...pts.map(([q, r]) => q[0] - r)), x1: Math.max(...pts.map(([q, r]) => q[0] + r)), y0: 0, y1: Math.max(...pts.map(([q, r]) => q[1] + r)) };
  return { shapes: all, box };
}

/** Fills the figure. (ox, oy) is where the figure's x = 0 meets the floor, `k` pixels per body height, `grow` extra pixels all round. */
export function drawFigure(ctx, fig, ox, oy, k, grow = 0) {
  const P = q => [ox + q[0] * k, oy - q[1] * k];
  const disc = (c, r) => { ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(.1, r), 0, 7); ctx.fill(); };
  for (const s of fig.shapes) {
    if (s[0] === 'disc') disc(P(s[1]), s[2] * k + grow);
    else if (s[0] === 'quad') { ctx.beginPath(); s[1].forEach((q, i) => { const p = P(q); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); }
    else {
      const a = P(s[1]), b = P(s[3]), ra = s[2] * k + grow, rb = s[4] * k + grow, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1e-6, nx = -dy / len, ny = dx / len;
      ctx.beginPath(); ctx.moveTo(a[0] + nx * ra, a[1] + ny * ra); ctx.lineTo(b[0] + nx * rb, b[1] + ny * rb); ctx.lineTo(b[0] - nx * rb, b[1] - ny * rb); ctx.lineTo(a[0] - nx * ra, a[1] - ny * ra); ctx.closePath(); ctx.fill();
      disc(a, ra); disc(b, rb);
    }
  }
}

/** Scale and position that fit a figure into a box whose bottom edge is the floor: standing height `tall` at most. */
export function fit(fig, x, y, w, h, tall = h * .86) {
  const b = fig.box, k = Math.min(tall, h / (b.y1 - b.y0), w / (b.x1 - b.x0));
  return { k, ox: x + w / 2 - (b.x0 + b.x1) / 2 * k, oy: y + h };
}
