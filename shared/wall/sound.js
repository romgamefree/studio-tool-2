// Makes the whole soundtrack from numbers: music and effects on the same beat grid as the picture.
// No samples and no recordings, so nothing in it belongs to anybody else. Plain arithmetic: runs in Node and in a browser.
import { BEAT } from './model.js';

export const SR = 48000;
const TAU = Math.PI * 2;

// Each look has its own tune on the same beat grid: another key, other chords and patterns, another lead voice and
// another warning sound. The five chord names are places in the score: home, lift, side step, lead-in and tension.
const MINOR = { Am: [45, [57, 60, 64, 69]], F: [41, [57, 60, 65, 69]], C: [48, [55, 60, 64, 67]], G: [43, [55, 59, 62, 67]], E: [40, [56, 59, 64, 68]] };
const MAJOR = { Am: [48, [60, 64, 67, 72]], F: [41, [60, 65, 69, 72]], C: [45, [57, 60, 64, 69]], G: [43, [59, 62, 67, 71]], E: [43, [59, 62, 65, 67]] };
export const TUNES = {
  ocean: { shift: -4, chords: MINOR, hook: [0, 6, 8, 14], run: [0, 2, 3, 2, 1, 2, 3, 2, 0, 2, 3, 2, 1, 3, 2, 3], lead: 'steel', clap: 'clap', warn: 'ping', fan: [81, 84, 88, 93], ding: [76, 81, 84], beep: 880, kick: .85, bass: .9, hat: .6, stab: .75, bright: .42, bubbles: true },
  paper: { shift: 0, chords: MAJOR, hook: [0, 4, 6, 10, 12, 14], run: [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 2, 3, 1], lead: 'mallet', clap: 'block', warn: 'ring', fan: [84, 88, 91, 96], ding: [76, 79, 84], beep: 1046.5, kick: .8, bass: .8, hat: .7, stab: .7, bright: .5 },
  neon: { shift: -2, chords: MINOR, hook: [0, 3, 6, 10, 12, 14], run: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 3, 1, 2, 3, 2], lead: 'pluck', clap: 'snare', warn: 'zap', fan: [81, 84, 88, 93], ding: [76, 81, 84], beep: 880, kick: 1, bass: 1.1, hat: 1.2, stab: .9, bright: 1.35 },
  classic: { shift: 0, chords: MINOR, hook: [0, 3, 6, 8, 11, 14], run: [0, 2, 3, 1, 2, 3, 0, 2, 3, 1, 3, 2, 0, 3, 2, 3], lead: 'pluck', clap: 'clap', warn: 'siren', fan: [81, 84, 88, 93], ding: [76, 81, 84], beep: 880, kick: 1, bass: 1, hat: 1, stab: 1, bright: 1 },
};

/** Stereo sound for `p = plan(show)` in the tune of a look: two Float32Arrays at 48 kHz, not yet brought to a set loudness. */
export function soundtrack(p, tune = 'classic') {
  const V = TUNES[tune] ?? TUNES.classic, NOTE = n => 440 * 2 ** ((n - 69 + V.shift) / 12), HZ = hz => hz * 2 ** (V.shift / 12);
  const N = Math.round(p.seconds * SR), bus = () => [new Float32Array(N), new Float32Array(N)], drums = bus(), music = bus(), fx = bus(), wet = bus(), kicks = [];
  let seed = 7; const noise = () => { seed = (seed * 1664525 + 1013904223) | 0; return seed / 2147483648; };
  const T = b => Math.round(b * BEAT * SR);

  /** Runs `f(t, i)` for `sec` seconds from beat `b` and adds the value to a bus; `send` goes to the reverb. */
  const put = (to, b, sec, f, { gain = 1, pan = 0, send = 0 } = {}) => {
    const s = T(b), n = Math.min(Math.round(sec * SR), N - s), l = gain * Math.cos((pan + 1) * Math.PI / 4) * 1.414, r = gain * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
    for (let i = Math.max(0, -s); i < n; i++) { const v = f(i / SR, i); to[0][s + i] += v * l; to[1][s + i] += v * r; if (send) { wet[0][s + i] += v * l * send; wet[1][s + i] += v * r * send; } }
  };
  /** State-variable filter; returns [low, band, high]. */
  const filter = (q = .7) => { let a = 0, b = 0; return (x, hz) => { const g = Math.tan(Math.PI * Math.min(hz, 20000) / SR), k = 1 / q, h = (x - (g + k) * a - b) / (1 + g * (g + k)), m = g * h + a, l = g * m + b; a = g * h + m; b = g * m + l; return [l, m, h]; }; };
  const saw = (f, ph = 0) => { let p = ph; const d = f / SR; return () => { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= 2 * t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + 2 * t + 1; } p += d; if (p >= 1) p -= 1; return v; }; };

  // ---------- drums ----------
  const kick = (b, gain = .95) => { kicks.push(T(b)); let ph = 0; put(drums, b, .42, t => { ph += (47 + 170 * Math.exp(-t * 34)) / SR; return Math.tanh(1.7 * Math.sin(TAU * ph) * Math.exp(-t * 7)) * Math.min(1, t * 900) + noise() * .22 * Math.exp(-t * 420); }, { gain }); };
  const clap = (b, gain = .5) => { const f = filter(1.1); put(drums, b, .26, t => { const e = (t < .012 ? 1 - t * 60 : t < .024 ? 1 - (t - .012) * 60 : Math.exp(-(t - .024) * 19)); return f(noise(), 1750)[1] * e * 1.5; }, { gain, send: .28 }); };
  const hat = (b, gain = .16, open = false) => { const f = filter(.8); put(drums, b, open ? .24 : .06, t => f(noise(), 8600)[2] * Math.exp(-t * (open ? 15 : 75)), { gain, pan: open ? .15 : -.2 }); };
  const snare = (b, gain) => { const f = filter(.9); let ph = 0; put(drums, b, .13, t => { ph += 205 / SR; return (f(noise(), 2600)[1] * 1.3 + Math.sin(TAU * ph) * .5) * Math.exp(-t * 26); }, { gain, send: .15 }); };

  // ---------- instruments ----------
  const bass = (b, n, beats, gain = .42) => { const o = saw(NOTE(n)), q = saw(NOTE(n) * 1.004, .3), f = filter(1.3), len = beats * BEAT; let ph = 0; put(music, b, len, t => { ph += NOTE(n) / SR; return (f((o() + q()) * .5, 160 + 1500 * Math.exp(-t * 11))[0] * .85 + Math.sin(TAU * ph) * .5) * Math.min(1, t * 300) * Math.min(1, (len - t) * 90); }, { gain }); };
  const stab = (b, notes, beats, gain, bright = 5200) => {
    const len = beats * BEAT + .06; for (const side of [-1, 1]) { const os = notes.flatMap((n, i) => [-.13, -.05, .04, .12].map((c, j) => saw(NOTE(n + c * (side > 0 ? 1 : -.93)), (i * .37 + j * .23 + (side > 0 ? .1 : 0)) % 1))), f = filter(.75); put(music, b, len, t => { let v = 0; for (const o of os) v += o(); return f(v / os.length * 2.6, 500 + bright * Math.exp(-t * 6))[0] * Math.min(1, t * 400) * Math.exp(-t * 2.2) * Math.min(1, (len - t) * 40); }, { gain, pan: side * .75, send: .22 }); }
  };
  const pluck = (b, n, gain = .15, pan = 0, bright = 3600) => { const o = saw(NOTE(n)), q = saw(NOTE(n + .09), .5), f = filter(1.6); const g = t => f((o() + q()) * .5, 380 + bright * Math.exp(-t * 17))[0] * Math.min(1, t * 700) * Math.exp(-t * 9); put(music, b, .42, g, { gain, pan, send: .35 }); };
  const bell = (b, n, gain = .12, pan = 0) => { const f = NOTE(n); put(fx, b, 1.1, t => Math.sin(TAU * f * t + 2.2 * Math.exp(-t * 9) * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 5) * Math.min(1, t * 900), { gain, pan, send: .5 }); };
  const mallet = (b, n, gain = .15, pan = 0) => { const f = NOTE(n); put(music, b, .5, t => (Math.sin(TAU * f * t) + .42 * Math.sin(TAU * 4 * f * t) * Math.exp(-t * 38) + .2 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 14)) * Math.exp(-t * 8) * Math.min(1, t * 1200), { gain: gain * 1.5, pan, send: .3 }); }; // wooden bars
  const steel = (b, n, gain = .15, pan = 0) => { const f = NOTE(n); put(music, b, .8, t => Math.sin(TAU * f * t + 1.4 * Math.exp(-t * 6) * Math.sin(TAU * 2 * f * t)) * Math.exp(-t * 4.5) * Math.min(1, t * 900) * Math.min(1, (.8 - t) * 30), { gain: gain * 1.4, pan, send: .5 }); }; // steel pan
  const block = (b, gain = .4) => put(drums, b, .09, t => (Math.sin(TAU * 1180 * t) + .5 * Math.sin(TAU * 1770 * t)) * Math.exp(-t * 55) * Math.min(1, t * 2000), { gain, send: .2 });
  const pad = (b, notes, beats, gain, from = 500, to = 2600) => { const len = beats * BEAT; for (const side of [-1, 1]) { const os = notes.flatMap((n, i) => [-.09, .08].map((c, j) => saw(NOTE(n + c * side), (i * .31 + j * .47 + (side > 0 ? .2 : 0)) % 1))), f = filter(.7); put(music, b, len, t => { let v = 0; for (const o of os) v += o(); return f(v / os.length * 2, from * (to / from) ** (t / len))[0] * Math.min(1, t * 6) * Math.min(1, (len - t) * 8); }, { gain, pan: side * .8, send: .3 }); } };

  // ---------- effects ----------
  const impact = (b, gain = .95) => { let ph = 0; const f = filter(.7), g = filter(.7); put(fx, b, 1.7, t => { ph += (31 + 75 * Math.exp(-t * 6)) / SR; return Math.tanh(1.8 * Math.sin(TAU * ph)) * Math.exp(-t * 2.6) * .8 + f(noise(), 420)[0] * 1.6 * Math.exp(-t * 14); }, { gain }); for (const side of [-1, 1]) put(fx, b, 2, t => g(noise(), 3600)[2] * Math.exp(-t * 3.1) * .3, { gain, pan: side * .7, send: .3 }); };
  const riser = (b, beats, gain = .3) => { const len = beats * BEAT, tone = [0, .07, 7].map(c => { let p = 0; return (t, u) => { p += NOTE(57 + c + 19 * u * u) / SR; return 2 * (p % 1) - 1; }; }); for (const side of [-1, 1]) { const f = filter(2.2), g = filter(.7); put(fx, b, len, t => { const u = t / len, gate = .55 + .45 * Math.cos(TAU * t / BEAT * (u < .5 ? 2 : 4)); return (f(noise(), 300 * 30 ** u)[1] * 1.1 + (side < 0 ? g(tone.reduce((a, o) => a + o(t, u), 0) * .22, 700 + 5200 * u)[0] * gate : 0)) * u ** 1.6 * Math.min(1, (len - t) * 60); }, { gain, pan: side * .5, send: .2 }); } };
  const whoosh = (b, beats, lo, hi, gain) => { const len = beats * BEAT, f = filter(1.5); put(fx, b, len, t => { const u = t / len, e = Math.sin(Math.PI * u) ** 1.5; return f(noise(), lo * (hi / lo) ** e)[1] * e * 1.6; }, { gain, send: .25 }); };
  const siren = (b, gain = .2) => { let ph = 0; const len = 1.55 * BEAT, f = filter(1.2); put(fx, b, len, t => { const hz = 610 + 260 * Math.sin(TAU * t / (len / 2) - Math.PI / 2); ph += hz / SR; const v = Math.sin(TAU * ph) + .4 * Math.sin(TAU * 2 * ph) + .25 * Math.sin(TAU * 3 * ph); return f(v, 2400)[0] * Math.min(1, t * 50) * Math.min(1, (len - t) * 18); }, { gain, send: .25 }); };
  const zap = (b, gain = .2) => { let ph = 0; const len = 1.55 * BEAT, f = filter(1.4); put(fx, b, len, t => { const u = (t % (len / 2)) / (len / 2); ph += (1900 * Math.exp(-u * 3.4) + 190) / SR; return f(2 * (ph % 1) - 1, 3200)[0] * Math.min(1, u * 40) * (1 - u) ** .6 * Math.min(1, (len - t) * 18); }, { gain, send: .3 }); }; // two falling laser shots
  const ping = (b, gain = .32) => put(fx, b, 1.5 * BEAT + .5, t => (Math.sin(TAU * 1245 * t) + .18 * Math.sin(TAU * 2490 * t)) * Math.exp(-t * 3.4) * Math.min(1, t * 600), { gain, send: .7 }); // sonar
  const ring = (b, gain = .17) => { for (const [d, hz] of [[0, 2090], [.2, 2090], [.72, 2640], [.92, 2640]]) put(fx, b + d, .5, t => Math.sin(TAU * hz * t + 1.8 * Math.exp(-t * 20) * Math.sin(TAU * hz * 2.76 * t)) * Math.exp(-t * 9) * Math.min(1, t * 1500), { gain, send: .35 }); }; // bicycle bell
  const warn = { siren, zap, ping, ring }[V.warn], lead = { mallet, steel }[V.lead];
  const beep = (b, hz, sec, gain = .34) => put(fx, b, sec, t => (Math.sin(TAU * hz * t) + .35 * Math.sin(TAU * 2 * hz * t) + .14 * Math.sin(TAU * 3 * hz * t)) * Math.min(1, t * 500) * Math.exp(-t * 3 / sec) * Math.min(1, (sec - t) * 100), { gain, send: .2 });
  const blip = (b, gain = .3) => { let ph = 0; put(fx, b, .12, t => { ph += (420 + 900 * Math.min(1, t * 14)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 30); }, { gain, send: .2 }); };

  // ---------- score ----------
  const CH = V.chords, HOOK = V.hook, RUN = V.run;
  /** One bar of the groove; choose which layers play. */
  const bar = (b, name, { drum = 1, low = 1, chords = 1, run = 1, up = 0, bright = 5200, last = 4 } = {}) => {
    const [root, notes] = CH[name];
    for (let i = 0; i < 4; i++) if (i < last) { if (drum) { kick(b + i, .95 * V.kick); if (i + .5 < last) hat(b + i + .5, .2 * V.hat, true); if (i % 2) (V.clap === 'block' ? block(b + i) : V.clap === 'snare' ? (snare(b + i, .36), clap(b + i, .22)) : clap(b + i)); } if (low && i + .5 < last) { bass(b + i + .5, root, .45, .42 * V.bass); bass(b + i + .75, root + (i === 3 ? 12 : 0), .2, .34 * V.bass); } }
    if (chords) for (const s of HOOK) if (s / 4 < last) stab(b + s / 4, notes, .3, .2 * chords * V.stab, bright * V.bright);
    if (run) for (let s = 0; s < 16; s++) if (s / 4 < last) { if (lead) lead(b + s / 4, notes[RUN[s]] + 12 + up, .15 * run, s % 2 ? .45 : -.45); else pluck(b + s / 4, notes[RUN[s]] + 12 + up, .15 * run, s % 2 ? .45 : -.45, bright * V.bright * .7); if (drum) hat(b + s / 4, (s % 2 ? .05 : .08) * V.hat); }
  };
  const roll = (from, to) => { for (let b = from; b < to - .01;) { const u = (b - from) / (to - from); snare(b, .12 + .3 * u); b += u < .45 ? .5 : .25; } };

  for (const q of p.parts) {
    const a = q.at;
    if (q.kind === 'title') { impact(a, .7); pad(a, CH.Am[1], 4, .26, 400, 1800); pad(a + 4, CH.F[1], 4, .3, 900, 5200); for (let s = 0; s < 32; s++) pluck(a + s / 4, CH[s < 16 ? 'Am' : 'F'][1][RUN[s % 16]] + 12, .05 + .1 * s / 32, s % 2 ? .5 : -.5, 900 + 80 * s); whoosh(a, 2.6, 200, 2600, .6); blip(a + 2.7, .35); riser(a + 3, 5, .34); roll(a + 5, a + 7.5); }
    if (q.kind === 'howto') { impact(a, .8); bar(a, 'Am', { chords: 0, low: 0 }); bar(a + 4, 'F', { chords: .6, bright: 2600 }); bar(a + 8, 'E', { chords: .8, bright: 3800, last: 3.5 }); [.4, 2, 3.6].forEach((b, i) => { blip(a + b, .4); bell(a + b + .1, V.ding[i], .1); }); riser(a + 6, 6, .3); roll(a + 9, a + 11.5); }
    if (q.kind === 'round') {
      const odd = q.i % 2;
      impact(a); bar(a, 'Am', { up: odd ? 12 : 0 }); if (q.i) V.fan.forEach((n, i) => bell(a + .5 + i * .25, n, .11, i % 2 ? .4 : -.4));
      whoosh(a + 2, 1.5, 300, 1500, .3); pad(a + 4, CH[odd ? 'C' : 'F'][1], 4, .2, 1400, 500); kick(a + 4, .7); kick(a + 6, .7); for (let i = 0; i < 8; i++) hat(a + 4 + i / 2, .1); warn(a + 4); warn(a + 6); if (V.bubbles) for (let i = 0; i < 7; i++) blip(a + 8.3 + i * .5 + .13 * (i % 3), .05 + .02 * (i % 2)); for (const s of HOOK) bass(a + 4 + s / 4, CH[odd ? 'C' : 'F'][0], .2, .26);
      whoosh(a + 7.4, 1.1, 350, 5200, .75); pad(a + 8, CH.G[1], 4, .2, 500, 1500); for (let i = 0; i < 16; i++) hat(a + 8 + i / 4, i % 4 ? .045 : .09); bass(a + 8, CH.G[0], .9, .3); for (const i of [9, 10, 11]) { beep(a + i, HZ(V.beep), .2); kick(a + i, .5); } beep(a + 12, HZ(V.beep * 2), .42, .3);
      bar(a + 12, 'Am', { up: odd ? 12 : 0, chords: .7, bright: 3400 }); bar(a + 16, 'E', { chords: .95, bright: 6400, last: 3.5 }); riser(a + 12, 8, .4); roll(a + 16, a + 19.5); whoosh(a + 19, 1, 500, 7000, .8);
    }
    if (q.kind === 'outro') { impact(a); ['Am', 'F', 'G'].forEach((c, i) => bar(a + i * 4, c, { up: i === 1 ? 12 : 0 })); V.fan.forEach((n, i) => bell(a + .5 + i * .25, n, .12, i % 2 ? .4 : -.4)); blip(a + 1.7, .4); blip(a + 5, .5); V.fan.slice(2).forEach((n, i) => bell(a + 5.1 + i * .2, n, .16)); impact(a + 12, .7); stab(a + 12, CH.Am[1], 2, .3, 3000); }
  }

  // ---------- mix ----------
  const duck = new Float32Array(N).fill(1); for (const s of kicks) for (let i = 0; i < .26 * SR && s + i < N; i++) { const u = i / (.26 * SR); duck[s + i] = Math.min(duck[s + i], 1 - .78 * (1 - u) ** 2); }
  const echo = Math.round(.75 * BEAT * SR); // ping-pong repeats of what goes to the reverb
  for (let i = echo; i < N; i++) { const l = wet[0][i - echo], r = wet[1][i - echo]; wet[0][i] += r * .32; wet[1][i] += l * .32; }
  const room = [0, 1].map(c => { // four combs and two all-passes per side
    const x = wet[c], y = new Float32Array(N); for (const d of [1687, 1931, 2053, 2251]) { const L = d + c * 23, z = new Float32Array(L); let lp = 0; for (let i = 0; i < N; i++) { const v = z[i % L]; lp += (v - lp) * .62; z[i % L] = x[i] + lp * .77; y[i] += v * .25; } }
    for (const d of [241, 83]) { const L = d + c * 7, z = new Float32Array(L); for (let i = 0; i < N; i++) { const v = z[i % L], w = y[i] + v * .6; z[i % L] = w; y[i] = v - w * .6; } } return y;
  });
  const mix = [0, 1].map(c => { const o = new Float32Array(N); let lo = 0; for (let i = 0; i < N; i++) { const v = drums[c][i] * .8 + music[c][i] * duck[i] + fx[c][i] * .8 + room[c][i] * .55 * (.4 + .6 * duck[i]); lo += (v - lo) * .0032; o[i] = Math.tanh((v - lo) * .92); } return o; });
  const end = p.seconds - 1.6; for (const o of mix) for (let i = Math.round(end * SR); i < N; i++) o[i] *= Math.max(0, 1 - (i / SR - end) / 1.55);
  return { rate: SR, mix, seconds: p.seconds };
}
