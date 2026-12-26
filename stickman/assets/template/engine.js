/* STICKMAN ENGINE. You normally do not edit this for one film: the film is in scene.js.
   Everything is a pure function of time: render(ctx, t) draws any moment from nothing. Canvas 2D, no libraries.
   Extend from scene.js:  ACT.juggle = (o, t, d, me) => FRONT({...})   PROP.rocket = (c, o, t, L) => {...}   WEAR.scarf = {...}   LOOK.night = {...} */
const FPS = 30, D2R = Math.PI / 180, TAU = Math.PI * 2;

// ---------- maths ----------
const { sin, cos, abs, sign, hypot, max, min, floor, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const bump = (a, b, x) => sin(PI * clamp((x - a) / (b - a)));                                       // 0 -> 1 -> 0
const backOut = (u) => { u = clamp(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
const osc = (t, hz, ph = 0) => sin(t * hz * TAU + ph);
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const noise = (t, seed = 0) => { const i = floor(t), u = t - i, h = (n) => rng(n * 7919 + seed * 104729)() * 2 - 1; return lerp(h(i), h(i + 1), u * u * (3 - 2 * u)); };   // -1..1, smooth
const pol = (deg, len) => [sin(deg * D2R) * len, cos(deg * D2R) * len], add = (a, b) => [a[0] + b[0], a[1] + b[1]];   // pol(0) = straight down
function track(keys) {                                                                               // monotone cubic through [t, v]: glides, never overshoots
  const n = keys.length, m = [], d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (t) => {
    if (n === 1 || t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * keys[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * keys[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}
// any number in scene.js may also be keys '0:100 1.5:300' or a function of time
const val = (v, dflt = 0) => typeof v === 'function' ? v : typeof v === 'string' && /^\s*-?[\d.]+:/.test(v) ? track(v.trim().split(/\s+/).map((p) => p.split(':').map(Number))) : () => v ?? dflt;
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mul = (hex, k) => `rgb(${rgb(hex).map((v) => clamp(Math.round(v * k), 0, 255))})`;
const dark = (hex) => { const [r, g, b] = rgb(hex); return r * .3 + g * .59 + b * .11 < 110; };

// ---------- looks (all colours as #rrggbb) ----------
const LOOK = {
  studio: { bg: '#050505', glow: 1, floor: 'mirror', build: 'solid', body: '#f1f4f4', line: '#0b0b0b', ink: '#f4f6f6', accent: '#f13526', prop: '#24262c', edge: '#9aa0ae' },
  paper: { bg: '#f5f1e8', floor: 'line', build: 'line', body: '#181818', head: '#f5f1e8', ink: '#181818', accent: '#e2412b', prop: '#fffdf7', edge: '#181818', boil: 1 },
  chalk: { bg: '#20302b', floor: 'line', build: 'line', body: '#f2efe4', head: '#20302b', ink: '#f2efe4', accent: '#ffcf4a', prop: '#2b3f39', edge: '#f2efe4', boil: 1 },
  flat: { bg: '#f7c531', floor: 'shadow', build: 'solid', body: '#171717', line: '#f7c531', ink: '#171717', accent: '#e23a24', prop: '#ffffff', edge: '#171717' },
  clean: { bg: '#ffffff', floor: 'shadow', build: 'solid', body: '#1b1d22', line: '#ffffff', ink: '#1b1d22', accent: '#2563eb', prop: '#eef1f6', edge: '#1b1d22' },
};
// ---------- feelings: eye size, arc = happy closed eyes, brow -1 worried .. 1 angry, lid 0 open .. 1 shut, mo = mouth open, mc = mouth curve -1 .. 1 ----------
const FEEL = {
  neutral: {}, happy: { mc: .8 }, joy: { arc: 1, mc: 1, mo: .55 }, sad: { brow: -.9, mc: -.8, lid: .2 }, worried: { brow: -1, mc: -.45, eye: 1.08 }, scared: { brow: -1, eye: 1.3, mo: .55, mc: -.6 }, shocked: { eye: 1.4, mo: .95 },
  angry: { brow: 1, mc: -.7 }, tired: { lid: .5, mc: -.25, brow: -.4 }, bored: { lid: .45 }, smug: { lid: .3, mc: .6, brow: .35 }, asleep: { lid: 1 }, focus: { brow: .45, lid: .1 }, pain: { lid: 1, brow: -1, mo: .35, mc: -.8 }, proud: { mc: .7, lid: .12 }, confused: { brow: -.5, mc: -.2, eye: 1.1 },
};

// ---------- the figure ----------
// Pose space: a figure 180 tall standing at 0,0 (between the feet), y grows DOWN. Hands are measured from the neck, feet from 0,0.
// "a" is on the left of the screen when he faces us, and the near one when he faces right. "b" is the other.
// Always pose him facing us or facing RIGHT; dir 'left' mirrors the whole pose.
const B = { head: 24, neck: 27, torso: 64, thigh: 42, shin: 40, uarm: 31, farm: 31, ankle: 9, hip: 82 };
const REST = { yaw: 0, lean: 0, spin: 0, up: 0, drop: 0, hx: 0, nod: 0, hy: 0, sh: 0, ax: -37, ay: 68, bx: 37, by: 68, oa: .3, ob: .3, pa: 0, pb: 0, fax: -20, fay: 0, fap: 0, fbx: 20, fby: 0, fbp: 0, eye: 1, arc: 0, brow: 0, lid: 0, mo: 0, mc: 0, lx: 0, ly: 0 };
const FRONT = (p = {}) => ({ ...REST, ...p });
const HALF = (p = {}) => ({ ...REST, yaw: 32, ax: -31, bx: 36, ...p });
const SIDE = (p = {}) => ({ ...REST, yaw: 76, ax: 8, ay: 68, bx: 13, by: 67, fax: -9, fbx: 12, ...p });
const BACK = (p = {}) => ({ ...REST, yaw: 180, ax: 37, bx: -37, fax: 20, fbx: -20, ...p });
const mirror = (p) => ({ ...p, yaw: -p.yaw, lean: -p.lean, spin: -p.spin, hx: -p.hx, nod: -p.nod, hy: -p.hy, lx: -p.lx, ax: -p.bx, ay: p.by, bx: -p.ax, by: p.ay, oa: p.ob, ob: p.oa, pa: p.pb, pb: p.pa, fax: -p.fbx, fay: p.fby, fap: p.fbp, fbx: -p.fax, fby: p.fay, fbp: p.fap });
const mix = (p, q, w) => { if (w <= 0) return p; if (w >= 1) return q; const o = {}; for (const k in REST) o[k] = lerp(p[k], q[k], w); return o; };

function ik(a, target, l1, l2, bend) {
  let dx = target[0] - a[0], dy = target[1] - a[1], d = hypot(dx, dy) || 1e-3, e = target; const m = l1 + l2 - .4;
  if (d > m) { e = [a[0] + dx / d * m, a[1] + dy / d * m]; dx = e[0] - a[0]; dy = e[1] - a[1]; d = m; }
  const D = max(d, 9), k = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(max(0, l1 * l1 - k * k));
  return [[a[0] + dx / d * k + dy / d * h * bend, a[1] + dy / d * k - dx / d * h * bend], e];
}
function joints(p, thin) {
  const c = cos(p.yaw * D2R), sn = sin(p.yaw * D2R), f = abs(c), sc = c >= 0 ? 1 : -1, ss = sn >= 0 ? 1 : -1, hw = 11 * f * (thin ? .45 : 1), sw = (6 + 11.5 * f - 6 * sn * sn) * (thin ? .5 : 1);
  const feet = [[p.fax, p.fay, p.fap], [p.fbx, p.fby, p.fbp]], hipX = [p.hx - sc * hw, p.hx + sc * hw]; let hy = -B.hip - 6.5 + p.drop;
  if (abs(p.spin) < 20 && p.up < 2) feet.forEach((q, i) => { if (q[1] > -3) hy = max(hy, -Math.sqrt(max(300, 6561 - (q[0] - hipX[i]) ** 2)) - B.ankle + q[1]); });      // hips come down until the planted feet reach
  const hip = [p.hx, hy], kb = [lerp(ss, -.5 * sc, f), lerp(ss, .5 * sc, f)];
  const legs = feet.map((q, i) => { const h = [hipX[i], hy], r = ik(h, [q[0], q[1] - B.ankle], B.thigh, B.shin, kb[i]), g = q[2] * D2R; return { h, k: r[0], a: r[1], toe: [r[1][0] + 15 * sn * cos(g) + (i ? 7 : -7) * sc * f, r[1][1] + 15 * sin(g) * abs(sn) + 2 * f] }; });
  const neck = add(hip, pol(180 - p.lean, B.torso)); neck[1] -= p.sh; const hc = add(neck, pol(180 - p.lean * .8 - p.nod, B.neck)); hc[1] += p.sh * .4;
  const arms = [[-1, p.ax, p.ay], [1, p.bx, p.by]].map(([s, x, y]) => {
    const sh = [neck[0] + s * sc * sw, neck[1] + 10 + 4.5 * f], h = [neck[0] + x, neck[1] + y], out = s * sc * lerp(1, -1, smooth(-22, 22, sh[1] - h[1])), r = ik(sh, h, B.uarm, B.farm, lerp(-ss, out, f));   // elbows out, whether the hand is low or high
    return { sh, e: r[0], h: r[1], miss: hypot(h[0] - r[1][0], h[1] - r[1][1]) };
  });
  return { c, sn, f, sc, ss, hip, legs, neck, hc, arms, hw, sw, p };
}

// ---------- walking: feet are placed by distance travelled, so they never slide ----------
const GAIT = { walk: { L: 122, st: .56, lift: 15 }, run: { L: 212, st: .34, lift: 30 }, short: { L: 86, st: .62, lift: 9 } };
function gaitFoot(ph, g) {
  ph = ((ph % 1) + 1) % 1; const half = g.L * g.st / 2;
  if (ph < g.st) { const u = ph / g.st, l = smooth(.62, 1, u); return { x: lerp(half, -half, u), y: -9 * l, pitch: 38 * l - 12 * (1 - smooth(0, .14, u)), down: 1, u }; }
  const u = (ph - g.st) / (1 - g.st), e = u * u * (3 - 2 * u);
  return { x: lerp(-half, half, e), y: -9 * (1 - u) - g.lift * sin(PI * Math.pow(u, .75)), pitch: lerp(38, -12, smooth(.05, .9, u)) + 22 * sin(PI * u) * (1 - u), down: 0, u };
}
function stride(me, g, p, swing = 1) {
  const ph = me.trav / g.L + .1, fa = gaitFoot(ph, g), fb = gaitFoot(ph + .5, g), sw = cos(ph * TAU) * swing, half = g.L * g.st / 2;
  const h = (f) => { if (f.down) return me.gx(f.x); const back = -(f.u * (1 - g.st) * g.L) - half; return lerp(me.gx(back), me.gx(back + g.L), smooth(.05, .55, f.u)); };   // steps: a foot rises before it travels
  const q = { fax: fa.x, fay: fa.y - h(fa), fap: fa.pitch, fbx: fb.x, fby: fb.y - h(fb), fbp: fb.pitch };
  if (g === GAIT.run) Object.assign(q, { ax: 4 - 30 * sw, ay: 34 + 12 * sw, bx: 4 + 30 * sw, by: 34 - 12 * sw, up: 9 * abs(sin(ph * TAU)), drop: 7, oa: 0, ob: 0 });
  else { const arm = (s) => add([0, 11], add(pol(7 + 15 * s, 31), pol(20 + 14 * s, 31))), A = arm(-sw), C = arm(sw); Object.assign(q, { ax: A[0], ay: A[1], bx: C[0], by: C[1], drop: 6 + 2.6 * cos(ph * 2 * TAU) }); }
  return SIDE({ ...q, ...p });
}

/* ---------- ACTIONS ----------
   ACT.name = (o, t, d, me) => pose.   o = options written in scene.js, t = seconds since it began, d = seconds until his next action,
   me = { trav, moving, done, land, rise, aim, seed, flap(t) }.   Movement across the floor is in MOVE.name, sounds in SOUND.name. */
const W8 = (t, a = .4, b = 0) => smooth(b, b + a, t), cycle = (t, d) => (t % d) / d;
const ACT = {
  // --- getting around
  stand: () => FRONT(),
  walk: (o, t, d, me) => { const m = { sad: [{ lean: 17, nod: 20, ...FEEL.sad }, .4], proud: [{ lean: -3, nod: -6, ...FEEL.proud }, 1.35], happy: [{ lean: 4, ...FEEL.happy }, 1.3] }[o.how] || [{ lean: 7 }, 1]; return mix(stride(me, GAIT.walk, m[0], m[1]), SIDE({ ...m[0], lean: m[0].lean * .5 }), me.done); },
  run: (o, t, d, me) => mix(stride(me, GAIT.run, { lean: 17, ...FEEL.focus }), SIDE({ lean: 6 }), me.done),
  sneak: (o, t, d, me) => mix(stride(me, GAIT.short, { lean: 20, drop: 18, ax: 30, ay: 14, bx: 38, by: 8, oa: .6, ob: .6 }), SIDE({ lean: 14, drop: 12, ax: 30, ay: 14, bx: 38, by: 8, oa: .6, ob: .6 }), me.done),
  push: (o, t, d, me) => { const j = osc(t, 7) * .6, P = { lean: 30, drop: 16, oa: .9, ob: .9, ...FEEL.focus }; return mix(stride(me, GAIT.short, { ...P, ax: 42, ay: 10, bx: 44, by: 0 }), SIDE({ ...P, ax: 42 + j, ay: 10, bx: 44 + j, by: 0, fax: -46, fap: 18, fbx: 2 }), me.done); },
  pull: (o, t, d, me) => { const P = { lean: -20, drop: 18, ax: 48, ay: 22, bx: 50, by: 20, oa: 0, ob: 0, ...FEEL.focus }; return mix(stride(me, GAIT.short, P), SIDE({ ...P, fax: 18, fbx: 42 }), me.done); },
  carry: (o, t, d, me) => { const P = o.high ? { lean: 1, ax: 8, ay: -47, bx: 14, by: -47 } : { lean: -4, ax: 32, ay: 34, bx: 36, by: 34 }; return mix(stride(me, GAIT.walk, { ...P, oa: .1, ob: .1 }), SIDE({ ...P, oa: .1, ob: .1 }), me.done); },
  jump: (o, t, d, me) => {
    const c = t < .28 ? bump(0, .3, t) : bump(me.land - .02, me.land + .3, t), a = smooth(.2, .32, t) * (1 - smooth(me.land - .08, me.land + .04, t)), s = me.far ? 1 : 0;
    return (s ? SIDE : FRONT)({ drop: 30 * c, lean: s * 14 * c, up: a > .01 ? .01 : 0, ax: lerp(s ? -16 : -32, s ? 34 : -38, a), ay: lerp(56, -34, a), bx: lerp(s ? -10 : 32, s ? 42 : 38, a), by: lerp(56, -36, a), fax: s ? -8 - 22 * a : -20 + 4 * a, fay: -20 * a, fap: 26 * a, fbx: s ? 10 + 14 * a : 20 - 4 * a, fby: -12 * a, fbp: 16 * a, ...FEEL.happy });
  },
  fall: (o, t) => { const k = W8(t, .3), a = osc(t, 1.4), b = osc(t, 1.15, 2); return SIDE({ up: .01, spin: 80 * smooth(0, .9, t) + 45 * max(0, t - .6), ax: lerp(20, 34, k) + 14 * a, ay: lerp(30, -22, k) + 14 * b, bx: 40 - 14 * b, by: -18 * k + 12 * a, oa: 1, ob: 1, fax: -18 * k + 16 * b, fay: -22 * k, fap: 24, fbx: 14 + 18 * a, fby: -14 * k, fbp: 20, ...FEEL.shocked }); },
  trip: (o, t) => { const k = smooth(.05, .5, t); return SIDE({ lean: 30 * bump(0, .5, t) * (1 - k), spin: 86 * k, drop: 66 * k * k, up: .01, ax: lerp(20, 26, k), ay: lerp(40, -44, k), bx: lerp(40, 12, k), by: lerp(20, -46, k), fax: -8, fay: lerp(-3, 62, k), fap: 60 * k, fbx: 6, fby: lerp(-14 * bump(0, .5, t), 60, k), fbp: 60 * k, oa: 1, ob: 1, ...(t < .6 ? FEEL.shocked : FEEL.pain) }); },
  climb: (o, t, d, me) => { const h = (ph) => { ph = ((ph % 1) + 1) % 1; return ph < .62 ? ph / .62 : 1 - smooth(.62, 1, ph); }, A = h(me.rise / 56), C = h(me.rise / 56 + .5); return BACK({ up: .01, ax: 22, ay: -46 + 35 * A, bx: -22, by: -46 + 35 * C, oa: 0, ob: 0, fax: 15, fay: -36 + 35 * C, fbx: -15, fby: -36 + 35 * A }); },
  crawl: (o, t, d, me) => { const s = sin(me.trav / 60 * TAU); return SIDE({ drop: 44, lean: 76, nod: -46, ax: 6 + 14 * s, ay: 54 - 8 * max(0, -s), bx: 6 - 14 * s, by: 54 - 8 * max(0, s), fax: -44 - 10 * s, fap: 60, fbx: -44 + 10 * s, fbp: 60 }); },
  swim: (o, t) => SIDE({ spin: 80, up: 20 + 4 * osc(t, .8), ax: 34 * cos(t * 6), ay: -24 - 34 * sin(t * 6), bx: -34 * cos(t * 6), by: -24 + 34 * sin(t * 6), fax: 9 * osc(t, 2.4), fay: 2, fap: 50, fbx: -9 * osc(t, 2.4), fby: 2, fbp: 50, ...FEEL.focus }),
  fly: (o, t) => SIDE({ spin: 74, up: 50 + 5 * osc(t, .5), ax: 12, ay: -46, bx: 10, by: 62, oa: 0, fax: -4, fay: 5, fap: 60, fbx: 6, fby: 2, fbp: 60, nod: -22, ...FEEL.proud }),
  float: (o, t) => FRONT({ spin: 14 * osc(t, .13), up: 40 + 12 * osc(t, .22), ax: -50 + 5 * osc(t, .3), ay: 14 + 6 * osc(t, .24), bx: 50 + 5 * osc(t, .27), by: 6 + 6 * osc(t, .2, 1), oa: .8, ob: .8, fax: -24, fay: -10, fbx: 18, fby: -18 + 5 * osc(t, .3) }),
  hang: (o, t) => FRONT({ up: .01, spin: 5 * osc(t, .35), ax: -20, ay: -46, bx: 20, by: -46, oa: 0, ob: 0, fax: -10 + 5 * osc(t, .7), fay: 5, fbx: 10 + 5 * osc(t, .7, 1), fby: 5, ...FEEL.worried }),
  balance: (o, t) => FRONT({ lean: 6 * osc(t, .7), ax: -60, ay: 8 + 16 * osc(t, .7), bx: 60, by: 8 - 16 * osc(t, .7), oa: .9, ob: .9, fax: -5, fbx: 7, ...FEEL.worried }),
  // --- resting
  sit: (o) => SIDE({ drop: 88.5 - (o.seat ?? 54), lean: 2, ax: 28, ay: 50, bx: 32, by: 50, fax: 40, fbx: 47 }),
  sitfloor: () => SIDE({ drop: 73, lean: -8, ax: 34, ay: 30, bx: 40, by: 30, fax: 50, fbx: 58 }),
  meditate: (o, t) => FRONT({ drop: 72, up: o.float ? 26 + 5 * osc(t, .25) : 0, ax: -42, ay: 46, bx: 42, by: 46, fax: 24, fay: -4, fbx: -24, fby: -4, lid: 1, mc: .4, oa: .2, ob: .2 }),
  lie: () => SIDE({ spin: -90, drop: 74, up: .01, ax: 14, ay: 58, bx: 16, by: 56, fax: -2, fay: 74, fbx: 6, fby: 74, yaw: 60 }),
  sleep: (o, t) => ({ ...ACT.lie(), ...FEEL.asleep, sh: 1.6 * osc(t, .25), mo: .12 + .1 * osc(t, .25) }),
  crouch: () => SIDE({ drop: 40, lean: 24, ax: 26, ay: 34, bx: 34, by: 36, fax: -12, fbx: 16 }),
  kneel: () => SIDE({ drop: 38, lean: 4, ax: 18, ay: 50, bx: 26, by: 44, fax: -44, fap: 60, fbx: 26 }),
  // --- hands at work
  type: (o, t) => SIDE({ ...(o.stand ? {} : { drop: 88.5 - (o.seat ?? 54), fax: 38, fbx: 46 }), lean: 8, nod: 5, ax: 45 + 1.5 * osc(t, 1.1), ay: 34 + 3 * noise(t * 11, 1), bx: 50, by: 33 + 3 * noise(t * 11, 2), oa: .5, ob: .5, ...FEEL.focus }),
  phone: (o, t) => HALF({ nod: 14, ax: 2 + 2 * osc(t, .9), ay: 30 + 3 * max(0, osc(t, .9)), oa: .1, bx: 17, by: 22, ob: .1, ly: .8, lid: .25 }),
  read: (o, t) => HALF({ nod: 12, ax: -4, ay: 30, bx: 34, by: 28, oa: .1, ob: .1, ly: .8, lid: .2, lx: .5 * osc(t, .5) }),
  write: (o, t) => SIDE({ lean: 10, nod: 8, ax: 42 + 5 * osc(t, 1.6), ay: 24 + 3 * osc(t, 3.1), bx: 34, by: 34, oa: 0, ly: .6, ...FEEL.focus }),
  drink: (o, t) => { const u = t % 2.6, k = smooth(.1, .5, u) * (1 - smooth(1.4, 1.8, u)); return HALF({ nod: -12 * k, bx: lerp(34, 16, k), by: lerp(30, -8, k), ob: .1, lid: .7 * k }); },
  lift: (o, t) => { const a = smooth(.05, .5, t), b = smooth(.6, 1.05, t), k = smooth(1.1, 1.5, t), j = osc(t, 8) * 1.2 * smooth(1.4, 1.7, t), y = lerp(lerp(66, 62, a), lerp(20, -46, k), b); return FRONT({ drop: 46 * a * (1 - b), ax: -34, ay: y + j, bx: 34, by: y - j, oa: 0, ob: 0, fax: -28, fbx: 28, ...(k > .5 ? FEEL.pain : FEEL.focus) }); },
  hammer: (o, t) => { const c = cycle(t, .8), k = c < .6 ? smooth(0, .6, c) : 1 - smooth(.6, .74, c); return SIDE({ lean: 14 - 14 * k, ax: lerp(48, 2, k), ay: lerp(26, -44, k), bx: 34, by: 34, oa: 0, ...FEEL.focus }); },
  throw: (o, t) => { const w = smooth(0, .35, t) * (1 - smooth(.38, .52, t)), f = smooth(.38, .52, t) * (1 - smooth(.8, 1.2, t)); return SIDE({ lean: -14 * w + 20 * f, ax: lerp(lerp(10, -34, w), 48, f), ay: lerp(lerp(60, -26, w), 4, f), bx: 12 + 20 * w, by: lerp(66, 10, w), oa: f, fax: -18, fbx: 22 }); },
  punch: (o, t) => { const u = t % .8, a = bump(0, .3, u), b = bump(.4, .7, u); return SIDE({ lean: 8 + 10 * a, drop: 10, ax: 18 + 42 * a, ay: 6, bx: 26 + 34 * b, by: 2, oa: 0, ob: 0, fax: -24, fbx: 20, ...FEEL.angry }); },
  kick: (o, t) => { const k = bump(.15, .65, t); return SIDE({ lean: -16 * k, ax: -20 * k + 8, ay: 50 - 20 * k, bx: 34, by: 20, fax: -14 + 78 * k, fay: -52 * k, fap: -20 * k, fbx: 4 }); },
  hold: (o) => FRONT({ ax: o.high ? -30 : -19, ay: o.high ? -44 : 44, bx: o.high ? 30 : 19, by: o.high ? -44 : 44, oa: .1, ob: .1, mc: .3 }),
  give: () => SIDE({ lean: 8, ax: 14, ay: 62, bx: 52, by: 22, ob: .6, mc: .5 }),
  // --- talking and feeling
  talk: (o, t, d, me) => { const n = (k) => noise(t * 1.5, me.seed + k); return HALF({ yaw: 40, ax: -40 + 9 * n(1), ay: 26 + 20 * n(2), bx: 46 + 9 * n(3), by: 20 + 22 * n(4), oa: .7, ob: .8, nod: 4 * n(5), mo: me.flap(t), mc: .2 }); },
  shout: (o, t) => HALF({ yaw: 55, lean: 14, ax: 10, ay: -8, bx: 38, by: -6, oa: .7, ob: .7, mo: .75 + .25 * osc(t, 3), brow: .6 }),
  listen: (o, t) => HALF({ yaw: 50, nod: 4 * max(0, osc(t, .8)), lean: 3 }),
  whisper: (o, t) => SIDE({ lean: 14, ax: 27, ay: -8, oa: .8, mo: .18 + .12 * osc(t, 3), lid: .2 }),
  think: (o, t) => HALF({ yaw: 24, nod: -5 + 2 * osc(t, .3), bx: 14, by: 1, ob: .1, ax: 12, ay: 38, oa: 0, lx: .6, ly: -.8, mc: -.1 }),
  idea: (o, t) => FRONT({ up: 20 * bump(.05, .4, t), bx: 34, by: -45, ob: 0, pb: W8(t, .15, .1), ax: -34, ay: 54, ...FEEL.joy }),
  shrug: (o, t) => { const k = smooth(0, .3, t) * (1 - .6 * smooth(.9, 1.3, t)); return FRONT({ sh: 7 * k, nod: 8 * k, ax: -56, ay: 40 - 16 * k, bx: 56, by: 40 - 16 * k, oa: 1, ob: 1, ...FEEL.confused }); },
  point: (o, t, d, me) => { const a = me.aim ?? -8 * D2R; return HALF({ yaw: 38, bx: 12 + cos(a) * 59, by: 14 + sin(a) * 59, ob: 0, pb: 1 }); },
  wave: (o, t) => FRONT({ bx: 42 + 11 * osc(t, 1.9), by: -38 + 3 * abs(osc(t, 1.9)), ob: 1, ...FEEL.happy }),
  cheer: (o, t) => FRONT({ up: 24 * abs(osc(t, 1.1)), ax: -36, ay: -42 + 5 * osc(t, 2.2), bx: 36, by: -42 - 5 * osc(t, 2.2), oa: 0, ob: 0, ...FEEL.joy }),
  clap: (o, t) => { const k = abs(osc(t, 1.7)); return FRONT({ ax: -6 - 20 * k, ay: 38, bx: 6 + 20 * k, by: 38, oa: .8, ob: .8, ...FEEL.happy }); },
  dance: (o, t) => { const s = osc(t, 1), k = abs(s); return FRONT({ lean: 7 * s, drop: 12 * (1 - k), hx: 10 * s, ax: -40 + 16 * s, ay: -4 - 30 * s, bx: 40 + 16 * s, by: -4 + 30 * s, fax: -24, fay: -10 * max(0, s), fbx: 24, fby: -10 * max(0, -s), oa: .5, ob: .5, ...FEEL.joy }); },
  panic: (o, t) => FRONT({ lean: 4 * osc(t, 1.6), hx: 3 * osc(t, 1.6), ax: -23, ay: -36, bx: 23, by: -36, oa: .6, ob: .6, ...FEEL.scared }),
  facepalm: (o, t) => FRONT({ nod: 14 * W8(t), lean: 4, bx: 9, by: -22, ob: .5, lid: 1, mc: -.7 }),
  sad: () => FRONT({ sh: -5, nod: 12, lean: 2, ax: -28, ay: 70, bx: 28, by: 70, ly: .8, ...FEEL.sad }),
  cry: (o, t) => FRONT({ sh: 2.5 * osc(t, 3) - 3, nod: 8, ax: -10, ay: -22, bx: 10, by: -22, ...FEEL.sad, mo: .3 }),
  angry: (o, t) => FRONT({ sh: 3, ax: -36, ay: 58, bx: 36, by: 58, oa: 0, ob: 0, fby: -16 * max(0, osc(t, 1.4)), nod: 3 * osc(t, 2.8), ...FEEL.angry }),
  scared: (o, t) => FRONT({ lean: -4, drop: 14, hx: .8 * osc(t, 9), ax: -13, ay: -7, bx: 13, by: -7, oa: .5, ob: .5, fax: -10, fbx: 10, ...FEEL.scared }),
  tired: (o, t) => SIDE({ lean: 34, nod: 8, drop: 14, ax: 22, ay: 48, bx: 28, by: 48, fax: -14, fbx: 16, sh: 3 * osc(t, .8), ...FEEL.tired, mo: .3 + .2 * osc(t, .8) }),
  proud: () => FRONT({ nod: -4, sh: 3, ax: -21, ay: 46, bx: 21, by: 46, oa: 0, ob: 0, fax: -26, fbx: 26, ...FEEL.proud }),
  folded: () => FRONT({ ax: 23, ay: 25, bx: -23, by: 33, oa: 0, ob: 0, ...FEEL.bored }),
  search: (o, t) => FRONT({ hy: 48 * osc(t, .4), bx: 20, by: -29, ob: .5, lean: 3 * osc(t, .4), ...FEEL.focus }),
  look: (o) => FRONT({ hy: o.turn ?? 0, ly: o.up ? -1 : o.down ? 1 : 0, nod: o.down ? 12 : 0 }),
  stop: () => HALF({ yaw: 55, bx: 62, by: 6, ob: 1, lean: -4, ...FEEL.angry }),
  bow: (o, t) => SIDE({ lean: 58 * smooth(0, .5, t) * (1 - smooth(1.2, 1.7, t)), ax: 14, ay: 58, bx: 18, by: 56 }),
  salute: () => FRONT({ bx: 20, by: -30, ob: .5 }),
  shake: (o, t) => SIDE({ lean: 5, bx: 46, by: 28 + 4 * osc(t, 1.8), ax: 6, ob: .2, mc: .6 }),
  highfive: (o, t) => { const k = smooth(.1, .35, t) * (1 - smooth(.7, 1, t)); return SIDE({ lean: 8 * k, bx: lerp(14, 40, k), by: lerp(62, -34, k), ob: 1, ...FEEL.joy }); },
  hug: () => SIDE({ lean: 8, ax: 40, ay: 20, bx: 44, by: 12, lid: 1, mc: .8 }),
  back: () => BACK(),
};
// How an action moves him. s = { x, H, gap, size, dir, g(x) }, heights are px above the floor.  Returns { T, x(t), H(t) }.
const goTo = (v) => (o, s) => {
  const D = (o.to ?? s.x) - s.x, T = min(s.gap, o.in ?? abs(D) / (o.speed ?? v * s.size)) || 1e-3, r = min(.18, T / 3), V = D / (T - r);
  return { T, x: (t) => { t = clamp(t, 0, T); return s.x + (t < r ? V * t * t / 2 / r : t > T - r ? D - V * (T - t) ** 2 / 2 / r : V * (t - r / 2)); } };
};
const MOVE = {
  walk: goTo(125), run: goTo(330), sneak: goTo(70), push: goTo(55), pull: goTo(50), carry: goTo(95), crawl: goTo(50), swim: goTo(110), fly: goTo(320), float: goTo(40),
  jump: (o, s) => { const x1 = o.to ?? s.x, D = x1 - s.x, dH = (o.onto ?? s.g(x1)) - s.H, hi = max(0, dH) + (o.high ?? 60), T = o.air ?? .3 + hi / 420, k = (t) => clamp((t - .26) / T), b = 2 * (hi - dH / 2 + Math.sqrt(max(0, hi * hi - hi * dH))) ; return { T: T + .5, land: .26 + T, x: (t) => s.x + D * k(t), H: (t) => { const u = k(t); return s.H + b * u - (b - dH) * u * u; } }; },
  fall: (o, s) => { const x1 = o.to ?? s.x + 70 * s.dir, end = o.land ? s.g(x1) : s.H - (o.drop ?? 2600); return { T: s.gap, x: (t) => s.x + (x1 - s.x) * (1 - Math.exp(-2.2 * t)), H: (t) => max(end, s.H - 700 * t * t - 40 * t) }; },
  climb: (o, s) => { const D = o.up ?? 160, T = min(s.gap, abs(D) / (o.speed ?? 90)); return { T, H: (t) => s.H + D * clamp(t / T) }; },
};
const every = (gap, per, at, what) => Array.from({ length: max(0, floor((gap - at) / per) + 1) }, (_, i) => [i * per + at, what]);
const SOUND = { jump: (a) => [[.24, 'whoosh'], [a.land, 'land']], fall: () => [[.05, 'whoosh']], trip: () => [[.45, 'thud']], throw: () => [[.38, 'whoosh']], idea: () => [[.1, 'ding']], kick: () => [[.3, 'whoosh']], highfive: () => [[.36, 'clap']], hammer: (a) => every(a.gap, .8, .58, 'thud'), clap: (a) => every(a.gap, .294, .02, 'clap'), type: (a) => every(a.gap, .13, .1, 'tap'), punch: (a) => every(a.gap, .4, .12, 'whoosh') };

// ---------- a shot: people, props, ground ----------
function Shot(def, film) {
  const base = LOOK[def.look || film.look || 'studio']; if (!base) throw Error(`no look called "${def.look || film.look}". Known: ${Object.keys(LOOK)}`);
  const S = { def, len: def.len, L: { font: 'InterV', ...base, ...(film.colors || {}), ...(def.colors || {}) }, W: film.W, H: film.H };
  S.floor = def.floor ?? Math.round(S.H * (S.H > S.W ? .64 : .8)); S.steps = def.ground || [];
  S.g = (x) => { let h = 0; for (const [a, b] of S.steps) if (x >= a) h = b; return h; };                                          // ground: [[fromX, height], ...] left to right
  S.gs = (x, r = 26) => { if (!S.steps.length) return 0; let s = 0; for (let i = -4; i <= 4; i++) s += S.g(x + i / 4 * r); return s / 9; };
  S.defX = (id) => { const d = [...(def.people || []).flat(), ...(def.props || [])].find((q) => q.id === id); return typeof d?.x === 'number' ? d.x : undefined; };
  S.people = (def.people || []).flat().map((p, i) => person(S, p, i)); S.props = (def.props || []).map((o, i) => prop(S, o, i));
  S.find = (id) => { const q = S.people.find((p) => p.id === id) || S.props.find((p) => p.id === id); if (!q) throw Error(`nobody and nothing in this shot is called "${id}"`); return q; };
  S.where = (at, t) => { if (Array.isArray(at)) return at; const q = S.find(at); return q.head ? q.head(t) : q.mid(t); };
  const cam = def.camera || {}; S.zoom = val(cam.zoom, 1); S.cy = val(cam.y, S.H / 2);
  S.cx = cam.follow ? (t) => { let s = 0; for (let i = -6; i <= 6; i++) s += S.find(cam.follow).x(clamp(t + i * .06, 0, S.len)); return s / 13 + (cam.lead ?? 0); } : val(cam.x, S.W / 2);
  S.shake = (t) => (cam.shake || []).reduce((a, [t0, k]) => a + (t >= t0 ? k * Math.exp(-(t - t0) * 7) : 0), 0);
  return S;
}
let SEED = 1;
const FREE = /^(fall|trip|climb|hang|float|fly|swim|jump)$/, GOING = /^(walk|run|sneak|push|pull|carry)$/;
function person(S, p, n) {
  const size = p.size ?? 1, seed = p.seed ?? SEED++, y = val(p.y, S.floor), acts = []; let x = p.x ?? S.W / 2, H = p.up !== undefined ? S.g(x) + p.up : S.gs(x), dir = p.dir === 'left' ? -1 : 1;
  const list = [...(p.do || [[0, 'stand']])].sort((a, b) => a[0] - b[0]); if (list[0][0] > 0) list.unshift([0, 'stand', {}]);
  list.forEach(([t0, name, o = {}], i) => {
    if (!ACT[name]) throw Error(`"${name}" is not an action. Known: ${Object.keys(ACT).join(', ')}`);
    const gap = (list[i + 1]?.[0] ?? S.len + 1) - t0, tx = Array.isArray(o.at) ? o.at[0] : o.at ? S.defX(o.at) : undefined;
    if (o.dir === 'left') dir = -1; else if (o.dir === 'right') dir = 1; else if (o.to !== undefined && name !== 'pull' && o.to !== x) dir = o.to < x ? -1 : 1; else if (o.to === undefined && tx !== undefined && tx !== x) dir = tx < x ? -1 : 1;
    const m = MOVE[name]?.(o, { x, H, gap, size, dir, g: S.gs }) || {}, x0 = x, H0 = H, mx = m.x || (() => x0);
    const off = H0 - S.gs(x0), mh = m.H || (abs(off) < 3 ? (t) => S.gs(mx(t)) : off > 0 ? (t) => max(H0, S.gs(mx(t))) : () => H0);           // on the ground he follows it; on top of something he stays up there
    acts.push({ t0, name, o, gap, dir, x: mx, H: mh, x0, H0, ground: !m.H && abs(off) < 3, T: m.T ?? 0, land: m.land, blend: o.blend ?? (i === 0 ? 0 : name === 'jump' ? .1 : name === 'fall' || name === 'trip' ? .16 : .3) }); x = mx(gap); H = mh(gap);
  });
  const P = { id: p.id ?? 'p' + n, kind: 'person', def: p, size, y, seed, acts, thin: (p.build || S.L.build) === 'line' };
  const at = P.actAt = (t) => { let k = 0; while (k + 1 < acts.length && acts[k + 1].t0 <= t) k++; return k; };
  P.x = (t) => { const a = acts[at(t)]; return a.x(t - a.t0); }; P.e = (t) => { const a = acts[at(t)]; return a.H(t - a.t0); };
  P.head = (t) => [P.x(t), y(t) - P.e(t) - 172 * size]; P.flap = (t) => .12 + .75 * abs(sin(t * 10.7 + seed) * sin(t * 6.1 + seed * 2));
  const one = (k, t) => {
    const a = acts[k], u = t - a.t0, X = a.x(u), H = a.H(u), D = a.x(a.gap) - a.x0, place = a.o.place, F = a.o.dir;
    const me = { seed, trav: place ? u * (a.o.speed ?? (a.name === 'run' ? 260 : 110)) / size : (X - a.x0) * a.dir / size, far: abs(D) > 12, moving: place || (u < a.T && abs(D) > 1), done: place ? 0 : abs(D) < 1 ? 1 : smooth(a.T - .08, a.T + .22, u), land: a.land ?? 0, rise: (H - a.H0) / size, flap: P.flap, gx: (d) => a.ground ? (S.g(X + d * a.dir * size) - H) / size : 0 };
    if (a.name === 'point' && a.o.at !== undefined) { const w = S.where(a.o.at, t); me.aim = Math.atan2(w[1] - (y(t) - H - 133 * size), (w[0] - X) * a.dir); }
    let q = ACT[a.name](a.o, u, a.gap, me); if (!q || q.yaw === undefined) throw Error(`action "${a.name}" must return FRONT(), HALF(), SIDE() or BACK()`);
    if (S.steps.length && a.ground && !GOING.test(a.name) && !FREE.test(a.name)) q = { ...q, fay: q.fay - me.gx(q.fax), fby: q.fby - me.gx(q.fbx) };
    if ((F === 'left' || F === 'right') && abs(q.yaw) < 20) q = { ...q, yaw: 55, ax: q.ax * .8, bx: q.bx * .8, fax: q.fax * .7, fbx: q.fbx * .7 }; else if (F === 'front') q = { ...q, yaw: 0 }; else if (F === 'back') q = { ...q, yaw: 180, ax: -q.ax, bx: -q.bx, fax: -q.fax, fbx: -q.fbx };
    if (a.o.feel) { if (!FEEL[a.o.feel]) throw Error(`"${a.o.feel}" is not a feeling. Known: ${Object.keys(FEEL).join(', ')}`); q = { ...q, eye: 1, arc: 0, brow: 0, lid: 0, mo: a.name === 'talk' ? q.mo : 0, mc: 0, ...FEEL[a.o.feel] }; if (a.name === 'talk') q.mo = P.flap(t); }
    if (a.o.pose) for (const i in a.o.pose) { if (!(i in REST)) throw Error(`"${i}" is not a pose number. Known: ${Object.keys(REST)}`); q = { ...q, [i]: val(a.o.pose[i])(u) }; }     // any pose number by hand, fixed or keyed
    if (a.dir < 0) q = mirror(q);
    if (a.o.at !== undefined) { const w = S.where(a.o.at, t), h = P.head(t), dx = w[0] - h[0], dy = w[1] - h[1], l = hypot(dx, dy) || 1; q = { ...q, hy: clamp(dx / l * 66 - q.yaw * .7, -62, 62), lx: dx / l * .5, ly: dy / l }; }
    return q;
  };
  const go = (k, t) => {
    const a = acts[k], q = one(k, t); if (!k || !a.blend) return q; const w = smooth(0, a.blend, t - a.t0); if (w >= 1) return q;
    const p0 = go(k - 1, t), r = mix(p0, q, w), l = sin(PI * w); if (q.up < .001) { r.fay -= 8 * l * min(1, abs(p0.fax - q.fax) / 18); r.fby -= 8 * l * min(1, abs(p0.fbx - q.fbx) / 18); } return r;                          // feet lift when they change place
  };
  P.pose = (t) => {
    const q = { ...go(at(t), t) }; q.sh += .9 * sin(t * 2.5 + seed); q.ax += .8 * noise(t * .7, seed); q.by += .8 * noise(t * .7, seed + 9);        // he breathes
    if ((p.says || []).some(([a, b]) => t >= a && t <= b)) q.mo = P.flap(t);
    const c = t + seed * 1.37, i = floor(c / 2.9); if (abs(c - i * 2.9 - .2 - 2.4 * rng(i + seed * 31)()) < .06) q.lid = 1; return q;              // and blinks
  };
  P.j = (t) => joints(P.pose(t), P.thin);
  P.world = (t, pt, j = P.j(t)) => { const a = j.p.spin * D2R, dx = pt[0] - j.hip[0], dy = pt[1] - j.hip[1]; return [P.x(t) + (j.hip[0] + dx * cos(a) - dy * sin(a)) * size, y(t) - P.e(t) + (j.hip[1] + dx * sin(a) + dy * cos(a) - j.p.up) * size]; };
  P.hand = (t, h) => {
    const j = P.j(t), W = (i) => P.world(t, j.arms[i].h, j), mid = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; if (h === 'both') return mid(W(0), W(1), .5);
    const k = at(t), side = (d) => (h === 'a') === (d > 0) ? 0 : 1, i = side(acts[k].dir), prev = k ? side(acts[k - 1].dir) : i; return prev === i ? W(i) : mid(W(prev), W(i), smooth(0, acts[k].blend || .01, t - acts[k].t0));   // changes hands as he turns
  };
  return P;
}

// ---------- drawing the figure ----------
function hull(circles) {
  const p = []; for (const [c, r] of circles) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; p.push([c[0] + cos(a) * r, c[1] + sin(a) * r]); }
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const blob = (path, cs) => { hull(cs).forEach((q, i) => i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1])); path.closePath(); };
function hose(path, a, j, b, r0, r1, k = 1.45) {                                                     // a soft limb: a curve through the joint, not a hinge
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [m[0] + (j[0] - m[0]) * k, m[1] + (j[1] - m[1]) * k]; let p0 = a;
  for (let i = 1; i <= 9; i++) { const u = i / 9, v = 1 - u, p = [v * v * a[0] + 2 * u * v * q[0] + u * u * b[0], v * v * a[1] + 2 * u * v * q[1] + u * u * b[1]]; blob(path, [[p0, lerp(r0, r1, (i - 1) / 9)], [p, lerp(r0, r1, u)]]); p0 = p; }
}
function fingers(path, e, h, open, side, pt) {
  blob(path, [[h, 7.4], [add(h, [0, .1]), 7.4]]); const a = Math.atan2(h[1] - e[1], h[0] - e[0]), ray = (q, r0, l, w0, w1) => blob(path, [[[h[0] + cos(q) * r0, h[1] + sin(q) * r0], w0], [[h[0] + cos(q) * (r0 + l), h[1] + sin(q) * (r0 + l)], w1]]);
  if (pt > .1) return ray(a, 4, 15 * pt, 3.2, 2.6); if (open < .15) return;
  [-.62, -.2, .2, .6].forEach((o, i) => ray(a + o * (.55 + .5 * open), 4, (11 + (i === 1 || i === 2 ? 2.4 : 0)) * open, 2.9, 2.3)); ray(a - 1.45 * side, 0, 5 + 7 * open, 3.2, 2.4);
}
function layer(c, path, fill, line, lw) { if (line) { c.strokeStyle = line; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(path); } c.fillStyle = fill; c.fill(path); }

function drawFigure(c, P, t, L, j = P.j(t)) {
  const d = P.def, { p, f, sc, ss } = j, body = d.color || L.body, thin = P.thin, line = thin ? null : d.line ?? L.line, head = d.head || (thin ? L.head || L.bg : body), ink = d.ink || (thin ? body : dark(head) ? '#f4f6f6' : '#0c0c0c'), near = ss > 0 ? 0 : 1, side = f < .62;
  const wears = [].concat(d.wears || []).map((w) => { const [n, col] = w.split(':'); if (!WEAR[n]) throw Error(`"${n}" cannot be worn. Known: ${Object.keys(WEAR).join(', ')}`); return { ...WEAR[n], n, col }; });
  const kit = { c, j, t, sn: j.sn, cs: j.c, yaw: p.yaw + p.hy, hs: sin((p.yaw + p.hy) * D2R), ink, body, L, seed: P.seed, R: B.head }, dress = (part) => { for (const w of wears) if (w[part]) w[part]({ ...kit, col: w.col || (w.hair ? '#191919' : L.accent) }); };
  const onHead = (fn) => { c.save(); c.translate(...j.hc); c.rotate((p.lean * .6 + p.nod) * D2R); fn(); c.restore(); };
  c.save(); c.translate(...j.hip); c.rotate(p.spin * D2R); c.translate(-j.hip[0], -j.hip[1]); dress('behind'); onHead(() => dress('headBack'));
  const headOn = (k, room) => onHead(() => { if (d.face !== false && j.c > -.85) face(c, j, ink, head, k, room); dress('head'); });
  if (thin) {
    const lw = d.weight || 8, beat = L.boil ? floor(t * 8) : 0, jt = (k) => L.boil ? noise(beat + .5, P.seed * 13 + k) * 1.3 : 0, pen = () => { c.lineCap = c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = body; }; pen();
    const limb = (a, m, b, k, bend) => { const q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(q[0] + (m[0] - q[0]) * bend + jt(k), q[1] + (m[1] - q[1]) * bend + jt(k + 1), ...b); };
    const arm = (i) => { const a = j.arms[i], o = i ? p.ob : p.oa, pt = i ? p.pb : p.pa; limb(add(j.neck, pol(-p.lean, 13)), a.e, a.h, 5 + i * 2, 1.6); c.stroke(); if (pt > .1 || o > .55) { const an = Math.atan2(a.h[1] - a.e[1], a.h[0] - a.e[0]), l = pt > .1 ? 15 * pt : 11 * o; c.lineWidth = lw * .5; (pt > .1 ? [0] : [-.7, 0, .7]).forEach((q) => { c.beginPath(); c.moveTo(...a.h); c.lineTo(a.h[0] + cos(an + q) * l, a.h[1] + sin(an + q) * l); c.stroke(); }); c.lineWidth = lw; } };
    j.legs.forEach((l, i) => { limb(j.hip, l.k, l.a, 1 + i * 2, 1.7); c.lineTo(...l.toe); c.stroke(); });
    c.beginPath(); c.moveTo(...j.hip); c.quadraticCurveTo((j.neck[0] + j.hip[0]) / 2 + jt(20), (j.neck[1] + j.hip[1]) / 2, ...j.neck); c.stroke(); if (side) arm(1 - near); dress('body'); pen();
    const R = B.head - lw * .35; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = R + (L.boil ? noise(cos(a) * 2 + beat * 3.7 + 50, P.seed) * .9 : 0); c.lineTo(j.hc[0] + cos(a) * r, j.hc[1] + sin(a) * r); } c.closePath(); c.fillStyle = head; c.fill(); c.lineWidth = lw * .8; c.stroke();
    headOn(1.1, .8); pen(); if (!side) arm(1 - near); arm(near); c.restore(); return;
  }
  const dim = mul(body, dark(body) ? 1.5 : .925), lw = d.weight || 2.6;
  const leg = (path, l) => { hose(path, l.h, l.k, l.a, 12.5, 9.4, 1.15); blob(path, [[l.a, 9], [l.toe, 7.6]]); };
  const yoke = () => { const y = new Path2D(), [A, C] = j.arms; if (side) y.arc(j.arms[near].sh[0], j.arms[near].sh[1] + 1.2, 9.9, 0, 7); else blob(y, [[[j.neck[0], j.neck[1] + 6], 8.4], [[A.sh[0], A.sh[1] + 1], 8.8], [[C.sh[0], C.sh[1] + 1], 8.8]]); c.fillStyle = body; c.fill(y); };   // hides the seam where the arms join
  const arm = (i, col) => { const a = j.arms[i], q = new Path2D(); hose(q, a.sh, a.e, a.h, 8.6, 6.8); fingers(q, a.e, a.h, i ? p.ob : p.oa, (i ? 1 : -1) * sc, i ? p.pb : p.pa); layer(c, q, col, line, lw); };
  let q; if (side) { arm(1 - near, dim); q = new Path2D(); leg(q, j.legs[1 - near]); layer(c, q, dim, line, lw); }
  const cw = 8.5 * f, r0 = lerp(10.5, 13.5, f), mid = add(j.hip, pol(180 - p.lean, 20)), ch = add(j.neck, pol(-p.lean, 8 * f)); q = new Path2D();
  blob(q, [[[ch[0] - cw * 1.35, ch[1]], r0], [[ch[0] + cw * 1.35, ch[1]], r0], [[mid[0] - cw, mid[1]], 16.5], [[mid[0] + cw, mid[1]], 16.5], [[j.hip[0] - j.hw, j.hip[1]], 14.5], [[j.hip[0] + j.hw, j.hip[1]], 14.5]]);
  if (!side) { leg(q, j.legs[1 - near]); for (const a of j.arms) blob(q, [[[a.sh[0], a.sh[1] + 1], 8.8], [ch, r0]]); } leg(q, j.legs[near]); layer(c, q, body, line, lw); dress('body');
  q = new Path2D(); q.arc(...j.hc, B.head, 0, 7); const hg = c.createLinearGradient(0, j.hc[1] - 24, 0, j.hc[1] + 24); hg.addColorStop(0, head); hg.addColorStop(1, mul(head, dark(head) ? 1 : .95)); layer(c, q, hg, line, lw); headOn(1);
  if (!side) arm(1 - near, body); arm(near, body); yoke(); c.restore();
}
function face(c, j, ink, skin, k, room = 1) {
  const { p } = j, R = B.head, look = p.yaw + p.hy, at = (az) => { const a = (look + az) * D2R; return [sin(a) * R * .88 * room, cos(a)]; }, dy = p.ly * 3.2, dx = p.lx * 2.4;
  c.save(); c.beginPath(); c.arc(0, 0, room < 1 ? R - 6 : R - 1.5, 0, 7); c.clip(); c.lineCap = 'round'; c.strokeStyle = c.fillStyle = ink;
  for (const az of [-23, 23]) {
    const [x0, z] = at(az); if (z < .05) continue; const w = max(.32, z), x = x0 + dx, o = az < 0 ? -1 : 1, y = -3 + dy, ew = 3.9 * w * p.eye * k, eh = 4.8 * p.eye * k;
    if (p.arc > .5) { c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(x - 5 * w, y + 1.5); c.quadraticCurveTo(x, y - 6, x + 5 * w, y + 1.5); c.stroke(); continue; }
    if (p.lid > .85) { c.lineWidth = 2.2 * k; c.beginPath(); c.moveTo(x - 4.6 * w, y); c.quadraticCurveTo(x, y + 2.6, x + 4.6 * w, y); c.stroke(); }
    else {
      c.fillStyle = ink; c.beginPath(); c.ellipse(x, y, ew, eh, 0, 0, 7); c.fill();
      if (p.lid > .02 || abs(p.brow) > .02) { const top = y - eh - 1 + p.lid * eh * 1.7, inn = top + max(0, p.brow) * 5, out = top + max(0, -p.brow) * 4.2; c.fillStyle = skin; c.beginPath(); c.moveTo(x - o * 8 * w, y - 14); c.lineTo(x + o * 8 * w, y - 14); c.lineTo(x + o * 8 * w, out); c.lineTo(x - o * 8 * w, inn); c.fill(); }
    }
    if (abs(p.brow) > .3) { c.lineWidth = 2 * k; const by = y - eh - 3.4 + p.lid * 1.5; c.beginPath(); c.moveTo(x - o * 4.5 * w, by + p.brow * 2.2); c.lineTo(x + o * 5 * w, by - p.brow * 2.2); c.stroke(); }
  }
  const [mx, mz] = at(0); if (mz > .05) {
    const w = max(.3, mz), m = clamp(p.mo), x = mx + dx * .6, y = 10.2 + dy * .5;
    if (m > .08) {
      c.fillStyle = ink; c.beginPath(); if (p.mc > .4) { c.moveTo(x - 7.5 * w, y - 2); c.quadraticCurveTo(x, y - .5, x + 7.5 * w, y - 2); c.quadraticCurveTo(x + 5 * w, y + 5 + 5 * m, x, y + 5 + 5 * m); c.quadraticCurveTo(x - 5 * w, y + 5 + 5 * m, x - 7.5 * w, y - 2); } else c.ellipse(x, y + 1, (4.4 + 2 * m) * w, 1.4 + 5.6 * m, 0, 0, 7); c.fill();
      if (m > .35 && !dark(skin)) { c.save(); c.clip(); c.fillStyle = '#b3232a'; c.beginPath(); c.ellipse(x, y + 5 + 3 * m, 5 * w, 4 * m, 0, 0, 7); c.fill(); c.restore(); }
    } else { c.lineWidth = 2.1 * k; c.beginPath(); c.moveTo(x - 5.5 * w, y - p.mc * 1.6); c.quadraticCurveTo(x, y + p.mc * 5.4, x + 5.5 * w, y - p.mc * 1.6); c.stroke(); }
  }
  c.restore();
}

// ---------- things to wear: 'cap' or 'tie:#2563eb' ----------
// parts: behind / body are drawn in body space, headBack / head with 0,0 at the centre of the head. They get { c, j, t, col, yaw, sn, cs, hs, R, ink, body, L, seed }
const dome = (c, R, y) => { const a = Math.asin(-y / R); c.beginPath(); c.arc(0, 0, R + 1.2, PI + a, -a); c.closePath(); };
const ribbon = (c, pts, w0, w1, fill) => { const A = [], R = []; pts.forEach((p, i) => { const q = pts[min(i + 1, pts.length - 1)], o = pts[max(0, i - 1)], nx = -(q[1] - o[1]), ny = q[0] - o[0], l = hypot(nx, ny) || 1, w = lerp(w0, w1, i / (pts.length - 1)) / 2; A.push([p[0] + nx / l * w, p[1] + ny / l * w]); R.unshift([p[0] - nx / l * w, p[1] - ny / l * w]); }); c.beginPath(); A.concat(R).forEach((p) => c.lineTo(...p)); c.closePath(); c.fillStyle = fill; c.fill(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.closePath(); };
const lens = (yaw) => [-24, 24].map((a) => [sin((yaw + a) * D2R) * 21, cos((yaw + a) * D2R)]);
const WEAR = {
  glasses: { head: ({ c, yaw, ink }) => { c.strokeStyle = ink; c.lineWidth = 2; const X = lens(yaw); X.forEach(([x, z]) => { if (z > .1) { c.beginPath(); c.ellipse(x, -3, 7.6 * max(.4, z), 7.6, 0, 0, 7); c.stroke(); } }); if (X[0][1] > .1 && X[1][1] > .1) { c.beginPath(); c.moveTo(X[0][0] + 7.6 * X[0][1], -4); c.lineTo(X[1][0] - 7.6 * X[1][1], -4); c.stroke(); } if (abs(sin(yaw * D2R)) > .6) { const g = sin(yaw * D2R) > 0 ? 1 : -1; c.beginPath(); c.moveTo((g > 0 ? min(...X.filter((q) => q[1] > .1).map((q) => q[0])) - 4 : max(...X.filter((q) => q[1] > .1).map((q) => q[0])) + 4), -5); c.lineTo(-g * 3, -5); c.stroke(); } } },
  shades: { head: ({ c, yaw }) => { c.save(); c.beginPath(); c.arc(0, 0, 24, 0, 7); c.clip(); c.fillStyle = '#191919'; for (const [x, z] of lens(yaw)) if (z > .05) { c.beginPath(); c.roundRect(x - 8.5 * max(.4, z), -9, 17 * max(.4, z), 12, 4); c.fill(); } c.fillRect(-24, -8, 48, 2.6); c.restore(); } },
  cap: { head: ({ c, hs, R, col }) => { c.fillStyle = col; dome(c, R, -8); c.fill(); c.beginPath(); c.ellipse(hs * R * .95, -8, 8 + 12 * abs(hs), 3.4, 0, 0, 7); c.fill(); } },
  hardhat: { head: ({ c, R, col }) => { c.fillStyle = col; dome(c, R + 1, -8); c.fill(); c.beginPath(); c.roundRect(-R - 6, -11, 2 * R + 12, 5, 2.5); c.fill(); } },
  crown: { head: ({ c, col }) => { c.fillStyle = col; poly(c, [[-17, -15], [-19, -36], [-9, -27], [0, -40], [9, -27], [19, -36], [17, -15]]); c.fill(); } },
  gradcap: { head: ({ c, col, t }) => { c.fillStyle = '#191919'; c.strokeStyle = '#8a8a8a'; c.lineWidth = 1; c.beginPath(); c.roundRect(-16, -24, 32, 11, 3); c.fill(); poly(c, [[-31, -24], [0, -35], [31, -24], [0, -14]]); c.fill(); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -25); c.lineTo(24, -20); c.lineTo(24 + 2 * osc(t, .6), -4); c.stroke(); } },
  headphones: { head: ({ c, yaw, col, L }) => { c.strokeStyle = L.glow ? '#3f434d' : L.edge; c.lineWidth = 4; c.beginPath(); c.ellipse(0, -2, 26 * max(.25, abs(cos(yaw * D2R))), 27, 0, PI, 0); c.stroke(); [-90, 90].forEach((a) => { const z = cos((yaw + a) * D2R); if (z > -.25) { c.fillStyle = col; c.beginPath(); c.ellipse(sin((yaw + a) * D2R) * 25, 0, 5 + 5 * max(0, z), 10, 0, 0, 7); c.fill(); } }); } },
  short: { hair: 1, head: ({ c, hs, cs, R, col }) => { c.fillStyle = col; if (cs < -.5) { c.beginPath(); c.arc(0, 0, R + 1.6, PI * .9, PI * .1); c.closePath(); c.fill(); return; } c.beginPath(); c.arc(0, 0, R + 1.6, PI * 1.02 - hs * .25, -PI * .02 - hs * .25); c.quadraticCurveTo(8 + hs * 6, -15, -6 + hs * 10, -12); c.quadraticCurveTo(-18, -12, -R, 1); c.fill(); } },
  long: { hair: 1, headBack: ({ c, hs, R, col, t }) => { c.fillStyle = col; c.beginPath(); c.moveTo(-R - 3 - hs * 5, -4); c.quadraticCurveTo(-R - 6 - hs * 10, 26, -19 - hs * 13, 42 + osc(t, .4)); c.lineTo(19 - hs * 13, 42); c.quadraticCurveTo(R + 6 - hs * 10, 26, R + 3 - hs * 5, -4); c.closePath(); c.fill(); }, head: (h) => WEAR.short.head(h) },
  bun: { hair: 1, headBack: ({ c, hs, col }) => { c.fillStyle = col; c.beginPath(); c.arc(-hs * 17, -28 + 6 * abs(hs), 10, 0, 7); c.fill(); }, head: (h) => WEAR.short.head(h) },
  blindfold: { head: ({ c, yaw, hs: s, col, t, seed, R }) => { if (abs(s) > .8) for (let k = 0; k < 2; k++) { const pts = []; let p = [-R * .9 * s, 1], a = k ? 215 : 194; for (let i = 0; i < 6; i++) { pts.push(p); a += (k ? 5 : 9) + sin(t * 7 + seed + k * 1.7 - i * .9) * 8; p = [p[0] + cos(a * D2R) * (k ? 5 : 4.1) * sign(s), p[1] - sin(a * D2R) * (k ? 5 : 4.1)]; } ribbon(c, pts, 4.6, 8.6, col); }
    c.save(); c.beginPath(); c.arc(0, 0, R + .7, 0, 7); c.clip(); const q = 5 * cos(yaw * D2R) + 2.5; c.beginPath(); c.moveTo(-R - 2, -6); c.quadraticCurveTo(0, -4 + q, R + 2, -6); c.lineTo(R + 2, 10); c.quadraticCurveTo(0, 12 + q, -R - 2, 10); c.fillStyle = col; c.fill(); c.restore(); } },
  tie: { body: ({ c, j, col }) => { if (j.c < .15) return; const n = add(j.neck, [j.sn * 9, 4]), a = add(n, pol(-j.p.lean, 34)), f = j.f; c.fillStyle = col; poly(c, [[n[0] - 4 * f, n[1]], [n[0] + 4 * f, n[1]], [n[0] + 2, n[1] + 6], [a[0] + 5.5 * f, a[1] - 5], [a[0], a[1] + 3], [a[0] - 5.5 * f, a[1] - 5], [n[0] - 2, n[1] + 6]]); c.fill(); } },
  cape: { behind: ({ c, j, col, t }) => { const n = j.neck, h = j.hip, s = -j.sn * 26, w = lerp(10, 30, j.f), k = 5 * osc(t, .8); c.fillStyle = col; c.beginPath(); c.moveTo(n[0] - w * .55, n[1] + 4); c.quadraticCurveTo(n[0] - w + s * .5, (n[1] + h[1]) / 2, h[0] - w * 1.2 + s * (j.f < .5 ? 2 : 1.2) + k, h[1] + 34); c.quadraticCurveTo(h[0] + s + k, h[1] + 40 - k, h[0] + w * 1.2 + s * .8 - k, h[1] + 36); c.quadraticCurveTo(n[0] + w + s * .3, (n[1] + h[1]) / 2, n[0] + w * .55, n[1] + 4); c.fill(); } },
  backpack: { behind: ({ c, j, col }) => { const w = lerp(22, 38, j.f); c.save(); c.translate(j.neck[0] - j.sn * 23, j.neck[1] + 10); c.rotate(j.p.lean * D2R); c.fillStyle = col; c.beginPath(); c.roundRect(-w / 2, 0, w, 44, 9); c.fill(); c.restore(); } },
  dress: { body: ({ c, j, col }) => { const n = add(j.neck, pol(-j.p.lean, 7)), m = add(j.hip, pol(180 - j.p.lean, 26)), h = j.hip, w = lerp(10, 18, j.f); c.fillStyle = col; c.beginPath(); c.moveTo(n[0] - w, n[1]); c.lineTo(n[0] + w, n[1]); c.quadraticCurveTo(m[0] + w * .7, m[1], h[0] + w + 11, h[1] + 28); c.lineTo(h[0] - w - 11, h[1] + 28); c.quadraticCurveTo(m[0] - w * .7, m[1], n[0] - w, n[1]); c.fill(); } },
};

// ---------- props: 0,0 is the bottom centre; fill and stroke are already set ----------
// o = the prop's own fields, numbers already resolved for this moment.   o.value 0..1 is "how much" (door open, bars grown, bulb lit)
const box = (c, x, y, w, h, r = 4) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke(); }, seg = (c, ...q) => { c.beginPath(); q.forEach((p) => c.lineTo(...p)); c.stroke(); }, disc = (c, x, y, r, s = 1) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (s) c.stroke(); };
const words = (c, L, txt, x, y, size, col, wt = 700) => { c.font = `${wt} ${size}px ${L.font}, Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; const ls = String(txt).split('\n'); ls.forEach((s, i) => c.fillText(s, x, y + (i - (ls.length - 1) / 2) * size * 1.18)); };
const PROP = {
  box: (c, o, t, L) => { const w = o.w ?? 70, h = o.h ?? w * .8; box(c, -w / 2, -h, w, h); if (o.text) words(c, L, o.text, 0, -h / 2 + 1, o.fs ?? min(24, w / (String(o.text).length * .64)), L.on(o)); else { c.globalAlpha *= .5; seg(c, [-w / 2, -h * .72], [w / 2, -h * .72]); } },
  rock: (c, o) => { const r = o.r ?? 60; c.translate(0, -r * .96); c.rotate((o.roll ?? 0) * D2R); c.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, q = r * (.93 + .09 * noise(i + .5, 5)); c.lineTo(cos(a) * q, sin(a) * q); } c.closePath(); c.fill(); c.stroke(); c.globalAlpha *= .5; seg(c, [-r * .4, -r * .3], [-r * .05, -r * .05], [r * .1, r * .35]); },
  ball: (c, o) => disc(c, 0, -(o.r ?? 16), o.r ?? 16),
  desk: (c, o) => { const w = o.w ?? 150, h = o.h ?? 74; box(c, -w / 2 + 8, -h + 5, 7, h - 5, 1); box(c, w / 2 - 15, -h + 5, 7, h - 5, 1); box(c, -w / 2, -h, w, 9, 3); },
  chair: (c, o) => { const h = o.h ?? 42; box(c, -21, -h + 4, 5, h - 4, 1); box(c, 16, -h + 4, 5, h - 4, 1); box(c, -25, -h - 46, 6, 50, 3); box(c, -23, -h, 46, 7, 3); },
  bed: (c, o) => { const w = o.w ?? 230; box(c, -w / 2, -30, w, 20, 7); box(c, -w / 2, -56, 8, 56, 3); box(c, w / 2 - 8, -38, 8, 38, 3); box(c, -w / 2 + 12, -41, 44, 13, 6); },
  laptop: (c, o, t, L) => { if (L.glow) { const g = c.createRadialGradient(18, -18, 2, 10, -18, 60); g.addColorStop(0, 'rgba(190,215,255,.3)'); g.addColorStop(1, 'rgba(190,215,255,0)'); c.save(); c.fillStyle = g; poly(c, [[24, -34], [-44, -58], [-44, 6], [18, -4]]); c.fill(); c.restore(); } box(c, -21, -4, 42, 4, 2); c.transform(1, 0, -.28, 1, 0, 0); box(c, 15, -33, 4.5, 30, 2); },
  phone: (c) => { box(c, -7, -26, 14, 26, 3); c.globalAlpha *= .4; seg(c, [-3, -22], [3, -22]); },
  book: (c) => { poly(c, [[0, -4], [-22, -11], [-22, -33], [0, -26], [22, -33], [22, -11]]); c.fill(); c.stroke(); seg(c, [0, -4], [0, -26]); },
  paper: (c) => { box(c, -13, -36, 26, 36, 1); c.globalAlpha *= .6; for (let i = 0; i < 4; i++) seg(c, [-8, -29 + i * 7], [i === 3 ? 2 : 8, -29 + i * 7]); },
  mug: (c, o, t, L) => { c.beginPath(); c.arc(11, -11, 6, -1.4, 1.4); c.stroke(); box(c, -10, -21, 20, 21, 4); c.globalAlpha *= .35; c.strokeStyle = L.ink; [-4, 4].forEach((x) => { c.beginPath(); for (let i = 0; i < 9; i++) c.lineTo(x + 2.4 * sin(i * .8 - t * 4 + x), -27 - i * 2.4); c.stroke(); }); },
  bag: (c) => { c.beginPath(); c.arc(0, -34, 8, PI, 0); c.stroke(); box(c, -24, -34, 48, 34, 5); seg(c, [-24, -20], [24, -20]); },
  sign: (c, o, t, L) => { const w = o.w ?? 150, h = o.h ?? 64, p = o.post ?? 110; if (p) box(c, -3.5, -p - 4, 7, p + 4, 2); c.translate(0, -p); box(c, -w / 2, -h, w, h, 6); words(c, L, o.text ?? '', 0, -h / 2 + 1, o.fs ?? 24, L.on(o)); },
  bulb: (c, o, t, L) => { const on = o.value ?? 1; if (on > .05) { const g = c.createRadialGradient(0, -30, 6, 0, -30, 78); g.addColorStop(0, `rgba(255,214,90,${.55 * on})`); g.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -30, 78, 0, 7); c.fill(); } c.fillStyle = on > .3 ? '#ffd65a' : L.prop; c.beginPath(); c.arc(0, -32, 18, .75 * PI, .25 * PI); c.lineTo(7, -11); c.lineTo(-7, -11); c.closePath(); c.fill(); c.stroke(); c.fillStyle = L.prop; box(c, -6, -11, 12, 9, 2); },
  clock: (c, o, t) => { const r = o.r ?? 34, v = (o.value ?? t * .1) * TAU, p = (a, k) => [sin(a) * r * k, -r - cos(a) * r * k]; disc(c, 0, -r, r); for (let i = 0; i < 12; i++) seg(c, p(i / 12 * TAU, .84), p(i / 12 * TAU, .74)); c.lineWidth *= 1.5; c.lineCap = 'round'; seg(c, [0, -r], p(v, .66)); seg(c, [0, -r], p(v / 12, .44)); },
  door: (c, o, t, L) => { const w = o.w ?? 96, h = o.h ?? 205, a = o.value ?? 0, q = w * (1 - a * .78), leaf = c.fillStyle; if (a > .02) c.fillStyle = L.glow ? '#fff3cf' : L.accent; box(c, -w / 2, -h, w, h, 2); c.fillStyle = leaf; poly(c, [[-w / 2, -h], [-w / 2 + q, -h + 14 * a], [-w / 2 + q, 14 * a], [-w / 2, 0]]); c.fill(); c.stroke(); c.fillStyle = c.strokeStyle; disc(c, -w / 2 + q - 11, -h * .47, 3.6, 0); },
  ladder: (c, o) => { const h = o.h ?? 260; c.lineWidth *= 2; seg(c, [-22, 0], [-22, -h]); seg(c, [22, 0], [22, -h]); for (let y = 18; y < h; y += 28) seg(c, [-22, -y], [22, -y]); },
  wall: (c, o) => { const w = o.w ?? 120, h = o.h ?? 160; box(c, -w / 2, -h, w, h, 1); c.globalAlpha *= .4; for (let i = 0; i * 24 < h; i++) { if (i) seg(c, [-w / 2, -h + i * 24], [w / 2, -h + i * 24]); for (let x = i % 2 ? 20 : 40; x < w; x += 40) seg(c, [-w / 2 + x, -h + i * 24], [-w / 2 + x, -h + min(h, i * 24 + 24)]); } },
  bars: (c, o, t, L) => { const v = o.values || [.3, .45, .6, 1], n = v.length, w = o.w ?? 200, h = o.h ?? 160, g = w / n; v.forEach((q, i) => { const y = h * q * backOut((o.value ?? 1) * (n + 1) - i); if (y < 1) return; c.fillStyle = i === n - 1 ? o.color || L.accent : L.prop; c.beginPath(); c.roundRect(-w / 2 + i * g + g * .12, -y, g * .76, y, [5, 5, 0, 0]); c.fill(); c.stroke(); }); },
  graph: (c, o, t, L) => { const w = o.w ?? 220, h = o.h ?? 150, v = o.values || [.1, .2, .16, .4, .5, .95], n = v.length - 1, k = (o.value ?? 1) * n; seg(c, [-w / 2, -h], [-w / 2, 0], [w / 2, 0]); c.strokeStyle = o.color || L.accent; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= k + 1e-6; i += .1) { const a = min(floor(i + 1e-6), n), b = min(a + 1, n); c.lineTo(-w / 2 + 8 + (w - 16) * i / n, -h * lerp(v[a], v[b], i - a)); } c.stroke(); },
  screen: (c, o, t, L) => { const w = o.w ?? 240, h = o.h ?? 160; box(c, -w / 2, -h, w, h, 10); if (o.text) words(c, L, o.text, 0, -h / 2 + 1, o.fs ?? 26, L.on(o)); },
  text: (c, o, t, L) => words(c, L, o.text ?? '?', 0, -(o.fs ?? 48) / 2, o.fs ?? 48, o.color || L.ink, o.weight ?? 800),
  arrow: (c, o, t, L) => { const l = o.l ?? 110, e = -l / 2 + l * (o.value ?? 1); c.strokeStyle = o.color || L.accent; c.lineWidth = o.lw ?? 8; c.lineCap = c.lineJoin = 'round'; seg(c, [-l / 2, 0], [e, 0]); seg(c, [e - 18, -16], [e, 0], [e - 18, 16]); },
  coin: (c, o, t, L) => { const r = o.r ?? 17, k = abs(cos((o.turn ?? 0) * D2R)); c.fillStyle = o.color || '#f5b83d'; c.beginPath(); c.ellipse(0, -r, r * max(.12, k), r, 0, 0, 7); c.fill(); c.stroke(); if (k > .4) words(c, L, o.text ?? '$', 0, -r + 1, r * 1.15, '#6b4700', 800); },
  money: (c, o, t, L) => { c.fillStyle = o.color || '#5fae74'; box(c, -28, -28, 56, 28, 3); c.fillStyle = '#e8f6ea'; disc(c, 0, -14, 8, 0); words(c, L, '$', 0, -13, 13, '#2e6b40', 800); },
  heart: (c, o, t, L) => { c.fillStyle = o.color || L.accent; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-34, -22, -28, -50, -13, -48); c.bezierCurveTo(-4, -47, 0, -38, 0, -36); c.bezierCurveTo(0, -38, 4, -47, 13, -48); c.bezierCurveTo(28, -50, 34, -22, 0, 0); c.fill(); },
  star: (c, o) => { c.fillStyle = o.color || '#ffcf4a'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 10 : 23, a = i / 10 * TAU; c.lineTo(sin(a) * r, -23 - cos(a) * r); } c.closePath(); c.fill(); },
  trophy: (c, o) => { c.fillStyle = o.color || '#f5b83d'; c.beginPath(); c.arc(-19, -48, 9, 1.2, 5); c.stroke(); c.beginPath(); c.arc(19, -48, 9, -1.9, 1.9); c.stroke(); c.beginPath(); c.moveTo(-20, -62); c.lineTo(20, -62); c.quadraticCurveTo(18, -28, 4, -25); c.lineTo(5, -10); c.lineTo(-5, -10); c.lineTo(-4, -25); c.quadraticCurveTo(-18, -28, -20, -62); c.fill(); c.stroke(); box(c, -14, -10, 28, 10, 2); },
  flag: (c, o, t, L) => { const h = o.h ?? 130, wv = (i) => 3.5 * sin(i * .8 - t * 6) * i / 8; c.lineWidth *= 2; seg(c, [0, 0], [0, -h]); c.fillStyle = o.color || L.accent; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(i * 8, -h + wv(i)); for (let i = 8; i >= 0; i--) c.lineTo(i * 8, -h + 38 + wv(i)); c.fill(); },
  hammer: (c) => { box(c, -3, -46, 6, 46, 2); box(c, -15, -56, 30, 15, 3); },
  magnifier: (c) => { c.lineWidth = 6; c.lineCap = 'round'; seg(c, [0, 0], [0, -24]); c.lineWidth = 4; c.save(); c.globalAlpha *= .3; disc(c, 0, -42, 18, 0); c.restore(); c.beginPath(); c.arc(0, -42, 18, 0, 7); c.stroke(); },
  barbell: (c) => { box(c, -78, -28, 156, 5, 2); [[-72, 38], [-60, 52], [50, 52], [62, 38]].forEach(([x, h]) => box(c, x, -25.5 - h / 2, 10, h, 3)); },
  umbrella: (c, o, t, L) => { c.lineWidth *= 1.6; seg(c, [0, 0], [0, -90]); c.fillStyle = o.color || L.accent; c.beginPath(); c.arc(0, -84, 60, PI, 0); [40, 20, 0, -20, -40, -60].forEach((x) => c.quadraticCurveTo(x + 10, -94, x, -84)); c.fill(); },
  cloud: (c, o, t) => { c.beginPath(); c.arc(-26, -16, 16, .5 * PI, 1.4 * PI); c.arc(-10, -32, 20, 1.05 * PI, 1.8 * PI); c.arc(16, -30, 16, 1.25 * PI, .05 * PI); c.arc(28, -14, 14, 1.6 * PI, .5 * PI); c.closePath(); c.fill(); c.stroke(); if (o.rain) { c.globalAlpha *= .8; for (let i = 0; i < 6; i++) { const y = ((t * 1.7 + i * .37) % 1) * 60; seg(c, [-28 + i * 11, 6 + y], [-30 + i * 11, 15 + y]); } } },
  fire: (c, o, t) => [['#ff7a1a', 1], ['#ffcf4a', .55]].forEach(([k, s]) => { c.fillStyle = k; c.beginPath(); c.moveTo(-18 * s, 0); c.quadraticCurveTo(-26 * s, -26 * s, -6 * s + 3 * osc(t, 3), -34 * s); c.quadraticCurveTo(-2 * s, -46 * s, 3 * osc(t, 4), -60 * s); c.quadraticCurveTo(8 * s, -40 * s, 14 * s, -32 * s + 3 * osc(t, 5)); c.quadraticCurveTo(26 * s, -18 * s, 18 * s, 0); c.fill(); }),
  tree: (c) => { box(c, -6, -70, 12, 70, 2); disc(c, 0, -104, 46); },
  gear: (c, o, t) => { const r = o.r ?? 30; c.translate(0, -r); c.rotate((o.turn ?? t * 40) * D2R); c.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = i % 5 < 3 ? r : r * .78; c.lineTo(cos(a) * q, sin(a) * q); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = c.strokeStyle; disc(c, 0, 0, r * .28, 0); },
  scribble: (c, o, t, L) => { const n = floor(260 * (o.value ?? 1)); c.strokeStyle = o.color || L.accent; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < n; i++) { const a = i * .23; c.lineTo(34 * noise(i * .11, 3) + 21 * cos(a * 1.3), -38 + 24 * noise(i * .13, 4) + 20 * sin(a)); } c.stroke(); },
  zzz: (c, o, t, L) => [0, 1, 2].forEach((i) => { const u = (t * .45 + i / 3) % 1; c.save(); c.globalAlpha *= sin(PI * u); words(c, L, 'Z', 26 * u + 5 * sin(u * 7), -70 * u, 16 + 16 * u, L.ink, 800); c.restore(); }),
  drops: (c, o, t) => { c.fillStyle = o.color || '#6fb7ff'; [-1, 1].forEach((s, k) => { const u = (t * 1.3 + k * .5) % 1; c.save(); c.globalAlpha *= 1 - u; disc(c, s * (18 + 16 * u), -8 - 18 * u + 44 * u * u, 4, 0); c.restore(); }); },
  lines: (c, o, t, L) => { c.strokeStyle = o.color || L.accent; c.lineWidth = 5; c.lineCap = 'round'; const k = o.value ?? 1; for (let i = 0; i < 9; i++) { const a = lerp(-1.25, 1.25, i / 8), r = (o.r ?? 44) + 10 * k; seg(c, [sin(a) * r, -cos(a) * r], [sin(a) * (r + 18 * k), -cos(a) * (r + 18 * k)]); } },
  bubble: (c, o, t, L) => {
    const fs = o.fs ?? 24, fill = o.color || (L.glow ? '#f4f6f6' : L.prop), ls = String(o.text ?? '...').split('\n'); c.font = `700 ${fs}px ${L.font}, Inter, sans-serif`; const w = max(...ls.map((s) => c.measureText(s).width)) + fs * 1.5, h = ls.length * fs * 1.18 + fs * 1.1, s = o.side === 'left' ? -1 : 1, x = -s * w * .3; c.fillStyle = fill; c.translate(s * w * .3, -20);
    if (o.think) { box(c, -w / 2, -h, w, h, min(h / 2, 30)); disc(c, x, 9, 6); disc(c, x - s * 5, 21, 3.5); } else { box(c, -w / 2, -h, w, h, 14); poly(c, [[x, -2.5], [x - s * 5, 16], [x + s * 20, -2.5]]); c.fill(); seg(c, [x, 0], [x - s * 5, 16], [x + s * 20, 0]); }
    words(c, L, o.text ?? '...', 0, -h / 2 + 1, fs, dark(fill) ? '#ffffff' : '#111111');
  },
};
const GRIP = { sign: 22, umbrella: 12, hammer: 12, magnifier: 8, flag: 24, bag: 40, barbell: 25, bulb: 12, bubble: 0 }, TIMED = ['x', 'y', 'up', 'size', 'rot', 'alpha', 'value', 'w', 'h', 'r', 'roll', 'turn', 'l', 'dx', 'dy'];
function prop(S, o, n) {
  if (!PROP[o.is]) throw Error(`"${o.is}" is not a prop. Known: ${Object.keys(PROP).join(', ')}. Or draw it in scene.js: PROP.${o.is} = (c, o, t, L) => {...}`);
  const F = {}; for (const k of TIMED) if (o[k] !== undefined) F[k] = val(o[k]);
  const h0 = o.held, from = o.from ?? -9, to = o.to ?? (h0 && h0.to !== undefined && !h0.throw && h0.drop === undefined ? h0.to + .2 : 1e9), q = { id: o.id ?? o.is + n, kind: 'prop', o, F, from, to }, v = (k, t) => F[k] ? F[k](t) : 0, rest = (t) => [F.x ? F.x(t) : S.W / 2, (F.y ? F.y(t) : S.floor) - v('up', t)];
  // on: 'id' (over his head)   held: { by, hand 'a'|'b'|'both', from, to, throw: [vx, vy], spin, land | drop: height it lands at }   pushed: { by, dx, from, to }
  q.at = (t) => {
    const h = o.held, u = o.pushed;
    if (o.on) { const w = S.find(o.on), p = w.world(t, w.j(t).hc); return { p: [p[0] + v('dx', t), p[1] - 34 * w.size + v('dy', t)], g: 0 }; }
    if (h) {
      const a = h.from ?? -9, b = h.to ?? 1e9, hand = (s) => { const p = S.find(h.by).hand(s, h.hand ?? 'b'); return [p[0] + v('dx', t), p[1] + v('dy', t)]; };
      if (t >= a && t <= b) { const w = a < 0 ? 1 : smooth(a, a + .2, t), p = hand(t), r = rest(t); return { p: F.x ? [lerp(r[0], p[0], w), lerp(r[1], p[1], w)] : p, g: F.x ? w : 1 }; }
      if (t > b && !h.throw && h.drop === undefined) return { p: hand(t), g: 1 };                         // put away: it just fades out in the hand
      if (t > b) { const p = hand(b), k = t - b, fl = S.floor - (h.drop ?? 0), [vx, vy] = h.throw || [0, 0], y = p[1] - vy * k + 700 * k * k, gone = y >= fl, kl = gone ? (vy + Math.sqrt(vy * vy + 2800 * max(0, fl - p[1]))) / 1400 : k; return { p: [p[0] + vx * min(k, kl), min(y, fl)], g: 1 - smooth(fl - 30, fl, y), spin: gone ? 0 : (h.spin ?? 0) * k }; }
    }
    if (u) { const a = u.from ?? 0, w = S.find(u.by), dx = u.dx ?? 80, x = w.x(clamp(t, a, u.to ?? 1e9)) + dx, r = rest(t); return t < a && F.x ? { p: r, g: 0 } : { p: [x, r[1] - S.gs(x, 40)], g: 0, roll: x - w.x(a) - dx }; }
    return { p: rest(t), g: 0 };
  };
  q.x = (t) => q.at(t).p[0]; q.y = (t) => q.at(t).p[1]; q.mid = (t) => add(q.at(t).p, [0, -30]);
  q.draw = (c, t, L) => {
    if (t < from || t > to) return; const a = q.at(t), r = { ...o }; for (const k in F) r[k] = F[k](t); if (a.roll !== undefined && o.is === 'rock') r.roll = a.roll / (r.r ?? 60) / D2R;
    const s = (r.size ?? 1) * (o.pop === false || from <= 0 ? 1 : backOut((t - from) / .28)); if (s <= .01) return;
    c.save(); c.translate(...a.p); c.globalAlpha *= (r.alpha ?? 1) * (to < 1e8 ? 1 - smooth(to - .18, to, t) : 1); c.rotate(((r.rot ?? 0) + (a.spin ?? 0) + (L.boil ? noise(floor(t * 8) + .5, n + 40) * .5 : 0)) * D2R); c.scale(s, s); c.translate(0, a.g * (o.grip ?? GRIP[o.is] ?? 14));
    c.fillStyle = o.color || L.prop; c.strokeStyle = o.edge || L.edge; c.lineWidth = L.boil ? 3.4 : 2; c.lineJoin = 'round'; PROP[o.is](c, r, t, { ...L, on: (z) => z.ink || (z.color ? (dark(z.color) ? '#ffffff' : '#111111') : L.ink) }); c.restore();
  };
  return q;
}
// ready-made crowd for people: [...]:  crowd({ n: 24, rows: 4, x0, x1, y0, y1, color, wears, do: [...] }).  In its actions use by: 300 instead of to: 700.
function crowd({ n = 20, rows = 4, y0 = 600, y1 = 830, x0 = 20, x1 = 700, near = .95, far = .6, color, shade = .5, seed = 3, do: acts = [[0, 'stand']], ...rest }) {
  const R = rng(seed), per = Math.ceil(n / rows); return Array.from({ length: n }, (_, i) => {
    const r = i % rows, u = rows < 2 ? 1 : r / (rows - 1), x = lerp(x0, x1, (floor(i / rows) + .5 + (r % 2 ? .28 : -.18) + (R() - .5) * .4) / per), late = R() * .5;
    return { id: 'c' + i, x, y: lerp(y0, y1, u) + (R() - .5) * 8, size: lerp(far, near, u), seed: 100 + i, ...rest, ...(color ? { color: '#' + rgb(color).map((v) => Math.round(v * lerp(1 - shade, 1, u)).toString(16).padStart(2, '0')).join('') } : {}), do: acts.map(([t, a, o = {}]) => [t ? t + late : 0, a, o.by !== undefined ? { ...o, to: x + o.by } : o]) };
  });
}

// ---------- the film ----------
let SHOTS = [], DUR = 0, FRAMES = 0, MOVIE = {};
function film(F) {
  const [pw, ph] = F.size || [1080, 1920]; F.W = pw / 1.5; F.H = ph / 1.5; F.px = [pw, ph]; MOVIE = F; SEED = 1; let t = 0;
  SHOTS = (F.shots || [F]).map((d) => { if (!(d.len > 0)) throw Error('every shot needs len: seconds'); const s = Shot(d, F); s.t0 = t; t += s.len; return s; }); DUR = t; FRAMES = Math.round(DUR * FPS); return SHOTS;
}
const shotAt = (t) => { let k = 0; while (k + 1 < SHOTS.length && SHOTS[k + 1].t0 <= t + 1e-6) k++; return SHOTS[k]; };
const bufs = {}, buf = (n, w, h) => { let c = bufs[n]; if (!c || c.width !== w || c.height !== h) c = bufs[n] = Object.assign(document.createElement('canvas'), { width: w, height: h }); const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, w, h); return x; };
function backdrop(c, S, t, w, h) {
  const L = S.L; c.fillStyle = L.bg; c.fillRect(0, 0, w, h); if (!L.glow) return;
  const g = val(S.def.light, .75)(t), gx = (S.def.lightX ?? .85) * w, r = max(w, h) * .66, G = c.createRadialGradient(gx, -h * .06, 0, gx, -h * .06, r); [[0, .52], [.25, .36], [.5, .18], [.75, .055], [1, 0]].forEach(([q, a]) => G.addColorStop(q, `rgba(205,210,220,${a * g})`)); c.fillStyle = G; c.fillRect(0, 0, w, h);
  if (!bufs.grain) { const n = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = n.getContext('2d'), im = x.createImageData(256, 256), R = rng(8); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = R() > .5 ? 255 : 0; im.data[i + 3] = R() * 7; } x.putImageData(im, 0, 0); bufs.grain = n; }   // keeps the dark gradient from banding
  const k = Math.round(t * FPS); c.save(); c.translate(-(k * 97 % 256), -(k * 57 % 256)); c.fillStyle = c.createPattern(bufs.grain, 'repeat'); c.fillRect(0, 0, w + 256, h + 256); c.restore();
}
function floorDraw(c, S) {
  const L = S.L, Y = S.floor + 3, far = 4000, st = S.steps;
  if (L.floor === 'line') { c.strokeStyle = L.edge; c.lineWidth = 3.4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-far, Y); let h = 0; for (const [x, b] of st) { c.lineTo(x, Y - h); c.lineTo(x, Y - b); h = b; } c.lineTo(far, Y - h); c.stroke(); return; }
  if (!st.length) return; const top = max(0, ...st.map((q) => q[1])), fill = c.createLinearGradient(0, Y - top, 0, Y + 260); fill.addColorStop(0, L.glow ? '#30323a' : L.prop); fill.addColorStop(1, L.glow ? '#060607' : L.prop);
  const line = [[-far, Y]]; let h = 0; for (const [x, b] of st) { line.push([x, Y - h], [x, Y - max(b, -far)]); h = max(b, -far); } line.push([far, Y - h]); c.fillStyle = fill; c.beginPath(); line.forEach((p) => c.lineTo(...p)); c.lineTo(far, far); c.lineTo(-far, far); c.closePath(); c.fill(); c.strokeStyle = L.edge; c.lineWidth = 1.6; c.beginPath(); line.forEach((p) => c.lineTo(...p)); c.stroke();
}
function captions(c, S, t) {
  for (const T of S.def.text || []) {
    const a0 = T.from ?? 0, a1 = T.to ?? S.len + 9, a = (a0 <= 0 ? 1 : smooth(a0, a0 + .25, t)) * (1 - smooth(a1 - .22, a1, t)); if (a <= 0) continue; const fs = T.size || 52, rise = a0 <= 0 ? 0 : (1 - smooth(a0, a0 + .4, t)) * 14; c.save(); c.globalAlpha = a; c.font = `${T.weight || 750} ${fs}px ${S.L.font}, Inter, sans-serif`; c.letterSpacing = (T.spacing ?? -.02 * fs) + 'px'; c.textBaseline = 'middle'; c.textAlign = 'left';
    T.text.split('\n').forEach((ln, i) => { const q = ln.split(/(\*[^*]+\*)/).filter(Boolean), w = q.map((s) => c.measureText(s.replace(/\*/g, '')).width); let x = (T.x ?? S.W / 2) - w.reduce((x, y) => x + y, 0) / 2; q.forEach((s, k) => { c.fillStyle = s[0] === '*' ? S.L.accent : T.color || S.L.ink; c.fillText(s.replace(/\*/g, ''), x, (T.y ?? S.H * .16) + i * fs * 1.14 + rise); x += w[k]; }); }); c.restore();
  }
}
function render(ctx, T, sub = 10) {
  const w = ctx.canvas.width, h = ctx.canvas.height, S = shotAt(T), t = T - S.t0, K = w / S.W, z = S.zoom(t), sh = S.shake(t) * 10, cx = S.cx(t) + sh * noise(t * 28, 1), cy = S.cy(t) + sh * noise(t * 28, 2), L = S.L;
  const world = (c) => { c.setTransform(K * z, 0, 0, K * z, w / 2 - cx * K * z, h / 2 - cy * K * z); return c; };
  const paste = (b, blur) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = blur ? `blur(${blur}px)` : 'none'; ctx.drawImage(b.canvas, 0, 0); ctx.restore(); };
  const drawP = (c, p, t) => { const s = p.size, q = p.pose(t); c.save(); c.translate(p.x(t), p.y(t) - p.e(t) - q.up * s); c.scale(s, s); drawFigure(c, p, t, L, joints(q, p.thin)); c.restore(); }, lift = (p) => p.e(t) + p.pose(t).up * p.size - S.gs(p.x(t));
  const live = S.people.filter((p) => t >= (p.def.from ?? -9) && t <= (p.def.to ?? 1e9));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; backdrop(ctx, S, t, w, h); world(ctx);
  if (L.floor === 'mirror' && !S.steps.length) {                                                          // wet black floor
    const R = world(buf('refl', w, h)), flip = (y, fn) => { R.save(); R.translate(0, 2 * y + 4); R.scale(1, -1); fn(); R.restore(); }, many = live.some((p) => abs(p.y(t) - S.floor) > 6);
    for (const q of S.props) if (!q.o.on && !q.o.held && !q.F.up) flip(q.y(t), () => q.draw(R, t, L)); for (const p of live) if (lift(p) < 60 && lift(p) > -4) flip(p.y(t), () => drawP(R, p, t));
    R.globalCompositeOperation = 'destination-in'; if (many) R.fillStyle = 'rgba(0,0,0,.12)'; else { const G = R.createLinearGradient(0, S.floor, 0, S.floor + 95); G.addColorStop(0, 'rgba(0,0,0,.34)'); G.addColorStop(1, 'rgba(0,0,0,0)'); R.fillStyle = G; } R.fillRect(-4000, -4000, 9000, 9000); paste(R, 2 * K);
  }
  floorDraw(ctx, S);
  if (L.floor === 'shadow') for (const p of live) { const e = lift(p); if (e < -4) continue; const k = 1 / (1 + e / 60); ctx.fillStyle = `rgba(0,0,0,${.16 * k})`; ctx.beginPath(); ctx.ellipse(p.x(t), p.y(t) - S.gs(p.x(t)) + 3, 44 * p.size * k, 8 * p.size * k, 0, 0, 7); ctx.fill(); }
  const fast = (f) => { const a = f(t - .5 / FPS), b = f(t + .5 / FPS); return hypot(a[0] - b[0], a[1] - b[1]) * z; }, depth = (o) => o.held ? S.find(o.held.by).y(t) + .1 : o.on ? 9e3 : S.floor - .1;
  const items = [...live.map((p) => ({ z: (p.def.z ?? 0) * 1e4 + p.y(t), v: () => max(fast((s) => p.world(s, p.j(s).hc)), fast((s) => p.hand(s, 'a')) * .55, fast((s) => p.hand(s, 'b')) * .55), draw: (c, s) => drawP(c, p, s) })), ...S.props.map((q) => ({ z: (q.o.z ?? 0) * 1e4 + depth(q.o), v: () => t < q.from + .02 || t > q.to ? 0 : fast((s) => q.at(s).p), draw: (c, s) => q.draw(c, s, L) }))].sort((a, b) => a.z - b.z);
  for (const i of items) {
    if (sub < 2 || i.v() < 15) { i.draw(ctx, t); continue; }                                              // only fast things get motion blur
    const A = buf('acc', w, h); A.globalCompositeOperation = 'lighter'; A.globalAlpha = 1 / sub; for (let k = 0; k < sub; k++) { const q = world(buf('tmp', w, h)); i.draw(q, t + ((k + .5) / sub - .5) * .5 / FPS); A.drawImage(q.canvas, 0, 0); } paste(A);
  }
  ctx.setTransform(K, 0, 0, K, 0, 0); captions(ctx, S, t);
  const fo = MOVIE.fade ?? .25; if (fo && T > DUR - fo) { ctx.globalAlpha = smooth(DUR - fo, DUR - 1 / FPS, T); ctx.fillStyle = L.bg; ctx.fillRect(0, 0, S.W, S.H); ctx.globalAlpha = 1; }
}
// one action, moving in place: used by actions.html and render.py --actions
const CELL = { walk: { place: 1 }, run: { place: 1 }, sneak: { place: 1, speed: 60 }, push: { place: 1, speed: 45 }, pull: { place: 1, speed: -45 }, carry: { place: 1, speed: 90 }, crawl: { place: 1, speed: 50 }, climb: { up: 9e3, speed: 70 } }, LOOPS = { fall: 1.1, jump: 1.5, trip: 2, throw: 2, kick: 1.4, lift: 2.6, bow: 2.4, highfive: 1.6, idea: 2, shrug: 2.2, facepalm: 2.4 };
function actionCell(ctx, name, t, look = 'studio', w = 240, h = 270, who = {}) {
  const T = LOOPS[name] ? t % LOOPS[name] : t; SEED = 5; const S = Shot({ len: 1e4, look, floor: h - 40, people: [{ x: w / 2, ...who, do: [[0, name, CELL[name] || {}]] }] }, { W: w, H: h }), p = S.people[0], q = p.pose(T), L = S.L;
  ctx.fillStyle = L.glow ? '#0c0d0f' : L.bg; ctx.fillRect(0, 0, w, h); ctx.save(); ctx.translate(w / 2, h - 40 - (name === 'jump' ? p.e(T) : name === 'fall' ? 30 : 0) - q.up * .9); ctx.scale(.9, .9); drawFigure(ctx, p, T, L, joints(q, p.thin)); ctx.restore(); words(ctx, L, name, w / 2, h - 15, 15, L.ink, 600);
}
