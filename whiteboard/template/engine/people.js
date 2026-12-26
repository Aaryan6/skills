// People. A person is about 1000 high, feet on y = 0, facing you. Joints: [x, y]; L is on the left of the picture, R on the right.
const BASE = { head: [0, -865], neck: [0, -740], hip: [0, -430], bend: 0, aL: [[-92, -585], [-116, -470]], aR: [[92, -585], [116, -470]], lL: [[-44, -215], [-72, 0]], lR: [[44, -215], [72, 0]], feet: [-1, 1], hL: "mitt", hR: "mitt", mood: "neutral", look: [0, 0] };
const POSES = {
  stand: {},
  think: { aL: [[-122, -580], [-22, -480]], aR: [[165, -600], [104, -742]], mood: "thinking", look: [-.3, -.7] },
  wave: { aR: [[130, -640], [205, -810]], mood: "happy" },
  point: { aR: [[118, -640], [232, -690]], hR: "point", look: [.9, 0] },
  pointUp: { aL: [[-125, -580], [-22, -480]], aR: [[128, -625], [165, -790]], hR: "point", look: [.4, -.7] },
  idea: { aR: [[128, -625], [150, -800]], hR: "point", mood: "happy", look: [.3, -.8] },
  cheer: { aL: [[-135, -690], [-190, -860]], aR: [[135, -690], [190, -860]], lL: [[-58, -215], [-105, 0]], lR: [[58, -215], [105, 0]], mood: "delighted" },
  shrug: { aL: [[-108, -575], [-215, -625]], aR: [[108, -575], [215, -625]], mood: "unsure" },
  hips: { aL: [[-140, -580], [-22, -475]], aR: [[140, -580], [22, -475]], mood: "happy" },
  present: { aR: [[108, -595], [232, -640]], mood: "happy", look: [.5, 0] },
  thumb: { aR: [[108, -585], [205, -640]], hR: "thumb", mood: "happy" },
  facepalm: { aR: [[150, -650], [62, -800]], head: [-6, -850], mood: "tired" },
  headache: { aL: [[-170, -690], [-118, -870]], aR: [[170, -690], [118, -870]], mood: "worried" },
  phone: { aR: [[125, -580], [112, -690]], look: [.6, .7] },
  hold: { aL: [[-70, -585], [55, -545]], aR: [[125, -590], [150, -520]], look: [.5, .5] },
  carry: { aL: [[-40, -575], [95, -545]], aR: [[90, -585], [185, -555]], look: [.5, .3] },
  give: { aR: [[112, -610], [225, -615]], mood: "happy", look: [.8, .1] },
  push: { head: [70, -845], neck: [48, -725], bend: -8, aL: [[120, -640], [235, -640]], aR: [[140, -575], [240, -590]], lL: [[-90, -225], [-190, 0]], lR: [[78, -235], [40, 0]], feet: [1, 1], mood: "tired", look: [.8, .1] },
  walk: { head: [12, -865], aL: [[-78, -590], [-128, -495]], aR: [[72, -580], [132, -500]], lL: [[-38, -225], [-140, -4]], lR: [[72, -235], [92, 0]], feet: [1, 1], look: [.7, 0] },
  run: { head: [78, -845], neck: [52, -725], bend: -8, aL: [[-70, -640], [-95, -520]], aR: [[130, -590], [215, -660]], lL: [[-55, -265], [-215, -215]], lR: [[130, -300], [120, -80]], feet: [1, 1], look: [.7, 0] },
  jump: { aL: [[-135, -700], [-185, -870]], aR: [[135, -700], [185, -870]], lL: [[-92, -290], [-100, -120]], lR: [[92, -290], [100, -120]], mood: "delighted" },
  slump: { head: [-105, -770], neck: [-42, -668], bend: 52, aL: [[-84, -520], [-98, -375]], aR: [[-30, -510], [-52, -362]], lL: [[-32, -215], [-60, 0]], lR: [[34, -215], [48, 0]], feet: [-1, -1], mood: "sad", look: [-.5, .6] },
  sit: { head: [8, -770], neck: [0, -645], hip: [0, -335], aL: [[60, -520], [165, -455]], aR: [[85, -500], [205, -450]], lL: [[165, -345], [160, 0]], lR: [[190, -325], [205, 0]], feet: [1, 1], look: [.7, .3] },
  sleep: { lie: true, head: [160, -865], neck: [92, -748], hip: [46, -430], bend: -4, aL: [[24, -600], [22, -470]], aR: [[178, -610], [104, -500]], lL: [[40, -215], [26, 0]], lR: [[78, -220], [62, -14]], feet: [1, 1], mood: "asleep" },             // on the back, head on a pillow
  doze: { head: [255, -566], neck: [140, -590], hip: [0, -335], bend: -34, aL: [[150, -452], [330, -440]], aR: [[185, -446], [352, -436]], lL: [[165, -345], [160, 0]], lR: [[190, -325], [205, 0]], feet: [1, 1], mood: "asleep" },                        // head on the arms: needs a table under it, use draw("worker", { pose: "doze" })
};
// brows: 4 numbers each (or none), eyes: dot | shut | wide, mouth: points of the mouth
const MOODS = {
  neutral: { mouth: [[-30, 50], [0, 52], [30, 50]] },
  happy: { mouth: [[-46, 34], [-24, 56], [0, 62], [24, 56], [46, 34]] },
  delighted: { brows: [[-54, -52, -26, -60], [26, -60, 54, -52]], mouth: [[-46, 32], [0, 38], [46, 32], [28, 66], [0, 76], [-28, 66], [-46, 32]], open: 1 },
  sad: { brows: [[-56, -36, -26, -50], [26, -50, 56, -36]], mouth: [[-38, 68], [-18, 50], [0, 46], [18, 50], [38, 68]] },
  worried: { brows: [[-58, -40, -28, -54], [28, -54, 58, -40]], mouth: [[-38, 56], [-18, 46], [0, 56], [18, 46], [38, 56]] },
  angry: { brows: [[-58, -52, -22, -34], [22, -34, 58, -52]], mouth: [[-36, 64], [0, 50], [36, 64]] },
  surprised: { eyes: "wide", brows: [[-54, -58, -26, -66], [26, -66, 54, -58]], mouth: [[0, 38], [-17, 56], [0, 76], [17, 56], [0, 38]], open: 1 },
  thinking: { brows: [[-54, -42, -26, -44], [24, -60, 54, -54]], mouth: [[-22, 56], [6, 52], [30, 46]] },
  unsure: { brows: [[-54, -42, -26, -44], [24, -60, 54, -54]], mouth: [[-34, 50], [-12, 58], [10, 48], [34, 56]] },
  tired: { eyes: "shut", brows: [[-58, -34, -28, -40], [28, -40, 58, -34]], mouth: [[-30, 60], [0, 50], [30, 60]] },
  asleep: { eyes: "shut", mouth: [[-14, 54], [0, 58], [14, 54]] },
  smirk: { brows: [[-54, -40, -26, -40], [24, -60, 54, -54]], mouth: [[-28, 54], [8, 56], [40, 38]] },
};
const RH = 125, WHITE = "#fbfbf9", HAIR = "#33373d";
function face(mood, look = [0, 0]) {                          // round 0,0; always five strokes, so moods can turn into each other
  const m = MOODS[mood]; if (!m) throw Error(`no mood "${mood}". There are: ${Object.keys(MOODS).join(", ")}`);
  const dx = look[0] * 34, dy = look[1] * 24, at = P => ({ pts: P.map(([x, y]) => [x + dx, y + dy]) }), none = x => ({ ...at([[x, -48], [x + 1, -48]]), w: .01 });
  const brow = (b, x) => b ? { ...at([[b[0], b[1]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - 4], [b[2], b[3]]]), w: .8 } : none(x);
  const eye = x => m.eyes == "shut" ? { ...at([[x - 15, -10], [x, -4], [x + 15, -10]]), w: .9 } : m.eyes == "wide" ? { ...O(x + dx, -10 + dy, 11, 14), w: .85 } : { ...at([[x, -20], [x + 1, 0]]), w: 1.35 };
  const mouth = [m.mouth[0]]; if (mood == "delighted") { mouth.push(...m.mouth.slice(1, 3)); spline(m.mouth.slice(2), mouth); } else spline(m.mouth, mouth, m.open);
  return [brow(m.brows?.[0], -40), eye(-36), brow(m.brows?.[1], 40), eye(36), { ...at(mouth), w: .95, fill: m.open ? WHITE : undefined }];
}
const mid2 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
function hand(kind, e, h) {                                   // e elbow, h wrist: the hand goes on in the same direction
  const a = Math.atan2(h[1] - e[1], h[0] - e[0]), c = Math.cos(a), s = Math.sin(a), at = (f, q) => [h[0] + c * f - s * q, h[1] + s * f + c * q], o = at(30, 0);
  const digit = kind == "point" ? { pts: [at(56, 0), at(108, 0)], w: 1.5 } : kind == "thumb" ? { pts: [[o[0], o[1] - 20], [o[0] + 3, o[1] - 66]], w: 1.7 } : { pts: [at(44, 8), at(45, 8)], w: .01 };
  return [O(o[0], o[1], kind == "mitt" ? 34 : 29, kind == "mitt" ? 23 : 25, { rot: a * 180 / Math.PI, a0: 180, a1: 540, fill: WHITE }), digit];
}
const foot = (p, d) => ({ ...strokes(`M${p[0]},${p[1]} S${p[0] + 22 * d},${p[1] - 34} ${p[0] + 60 * d},${p[1] - 48} ${p[0] + 98 * d},${p[1] - 34} ${p[0] + 124 * d},${p[1]} L${p[0]},${p[1]}`)[0], fill: WHITE });
// f = { head, neck, hip, look } -> strokes
const WEAR = {
  glasses: f => { const x = f.head[0] + f.look[0] * 34, y = f.head[1] - 10 + f.look[1] * 24; return [O(x - 38, y, 31, 31, { w: .85 }), O(x + 38, y, 31, 31, { w: .85 }), { pts: [[x - 8, y - 4], [x + 8, y - 4]], w: .85 }]; },
  hair: f => place([["M-122,-28 S-118,-95 -60,-132 10,-146 72,-128 122,-88 122,-28 S96,-62 70,-78 S10,-52 -40,-64 S-92,-62 -122,-28", { fill: HAIR }], []], ...f.head),
  longhair: f => place([["M-118,60 S-150,-20 -120,-90 -60,-140 20,-146 96,-112 138,-30 118,60 S104,70 92,64 S112,-20 70,-72 S20,-50 -50,-66 S-104,-20 -92,64 S-104,70 -118,60", { fill: HAIR }], []], ...f.head),
  bun: f => place([O(0, -152, 40, 36, { fill: HAIR }), ["M-118,-40 S-104,-104 -40,-124 40,-126 104,-104 118,-40 S70,-86 0,-88 S-70,-86 -118,-40", { fill: HAIR }]], ...f.head),
  curls: f => place(Array.from({ length: 9 }, (_, i) => { const a = (196 + i * 18.5) * Math.PI / 180; return O(Math.cos(a) * 118, Math.sin(a) * 112, 32, 30, { fill: HAIR }); }), ...f.head),
  spikes: f => place("M-104,-68 L-112,-128 L-66,-108 L-50,-164 L-14,-124 L14,-172 L38,-120 L80,-146 L84,-94 L122,-92 L106,-62", ...f.head),
  cap: f => place([["M-120,-42 S-108,-122 0,-140 S108,-122 120,-42 L-120,-42", { fill: FILLS.red }], ["M60,-42 S140,-52 200,-26 S130,-22 60,-30", { fill: FILLS.red }]], ...f.head),
  gradcap: f => place([["M-88,-88 L-84,-132 L84,-132 L88,-88", { fill: FILLS.dark }], ["M0,-196 L170,-144 L0,-96 L-170,-144 Z", { fill: FILLS.dark }], "M0,-146 L128,-128 L132,-62"], ...f.head),
  beard: f => place([["M-112,46 S-96,110 -40,148 40,148 96,110 112,46 S60,92 0,88 S-60,92 -112,46", { fill: HAIR }], []], ...f.head),
  tie: f => place([["M0,14 L-20,36 L0,54 L20,36 Z", { fill: FILLS.red, w: .7 }], ["M0,54 L-26,150 L0,186 L26,150 Z", { fill: FILLS.red, w: .7 }]], ...f.neck),
  dress: f => { const m = mid2(f.neck, f.hip, .5), [nx, ny] = f.neck, [hx, hy] = f.hip; return strokes(`M${nx},${ny + 14} S${m[0] + 34},${m[1]} ${hx + 112},${hy + 130} L${hx - 112},${hy + 130} S${m[0] - 34},${m[1]} ${nx},${ny + 14}`, { fill: FILLS.blue }); },
};
const UNDER = ["dress", "tie"];                               // drawn before the arms
const zzz = (x, y, d = 1) => [[0, 0, .75], [75, -80, 1], [170, -170, 1.3]].flatMap(([a, b, k]) => place("M-22,-26 L22,-26 L-22,26 L22,26", x + a * d, y + b, k));
// person({ pose, mood, look, wear: ["hair", "glasses"], flip, joints: { aR: [...] }, holding: "phone", colors: { hair: "brown" } })
function person(o = {}) {
  const pose = POSES[o.pose || "stand"]; if (!pose) throw Error(`no pose "${o.pose}". There are: ${Object.keys(POSES).join(", ")}`);
  const p = { ...BASE, ...pose, ...(o.joints || {}) }, look = o.look || p.look, f = { head: p.head, neck: p.neck, hip: p.hip, look };
  const wear = [].concat(o.wear || []).map(n => { const g = typeof n == "function" ? n : WEAR[n]; if (!g) throw Error(`nothing to wear called "${n}". There are: ${Object.keys(WEAR).join(", ")}`); const s = strokes(g(f)); return { n, s: o.colors?.[n] ? s.map(q => q.fill ? { ...q, fill: fillOf(o.colors[n]) } : q) : s }; });
  const m = [mix(p.neck[0], p.hip[0], .45) + p.bend, mix(p.neck[1], p.hip[1], .45)], sh = mid2(p.neck, p.hip, .11); sh[0] += p.bend * .35;
  const arm = (a, k) => [...strokes(`M${sh} S${a[0]} ${a[1]}`), ...hand(k, a[0], a[1])], leg = l => strokes(`M${p.hip} L${l[0]} L${l[1]}`), on = u => wear.filter(w => UNDER.includes(w.n) == u).flatMap(w => w.s);
  let s = [O(...p.head, RH - 3, RH, { fill: o.skin ? fillOf(o.skin) : WHITE }), ...shift(face(o.mood || p.mood, look), ...p.head), ...on(false), ...strokes(`M${p.neck} S${m} ${p.hip}`), ...leg(p.lL), foot(p.lL[1], p.feet[0]), ...leg(p.lR), foot(p.lR[1], p.feet[1]), ...on(true), ...arm(p.aL, p.hL), ...arm(p.aR, p.hR)];
  if (o.holding) {                                            // a drawing in the right hand: "phone" or { d: "sign", text: "SALE", size: 260, dy: -120 }
    const h = typeof o.holding == "string" ? { d: o.holding } : o.holding, w = bounds([hand("mitt", ...p.aR)[0]]), t = thing(h.d, h), b = bounds(t), k = (h.size || 190) / Math.max(b[2] - b[0], b[3] - b[1]);
    s = [...s, ...place(t, (w[0] + w[2]) / 2 - (b[0] + b[2]) / 2 * k + (h.dx || 0), (w[1] + w[3]) / 2 - (b[1] + b[3]) / 2 * k + (h.dy ?? -40), k).map(x => ({ ...x, w: x.w * .85 }))];
  }
  if (p.lie) s = [{ ...strokes("M-505,-8 S-520,-44 -470,-54 -330,-58 -222,-50 -204,-22 -236,-4 -400,-2 -505,-8")[0], fill: WHITE }, ...map(s, (x, y) => [y + 500, -x])];
  if (o.flip) s = map(s, (x, y) => [-x, y]);
  return p.lie && (o.mood || p.mood) == "asleep" ? [...s, ...zzz(o.flip ? 215 : -215, -330, o.flip ? -1 : 1)] : s;
}
