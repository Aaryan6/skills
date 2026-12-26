// Pen and paper. A drawing is a list of strokes { pts, w, color, fill }; ink(c, strokes, u) shows the part drawn so far, tip(strokes, u) says where the pen is.
let W = 1080, H = 1920;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); }, outC = u => 1 - Math.pow(1 - clamp(u), 3), inC = u => Math.pow(clamp(u), 3);
const back = u => { u = clamp(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
function rnd(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const INKS = { black: "#0a0a0a", ink: "#0a0a0a", grey: "#5a5a58", red: "#d42a36", blue: "#1558b0", green: "#1f8a48", orange: "#e8781e", yellow: "#efb21c", purple: "#6a3fb0", white: "#fbfbf9" };
const FILLS = { yellow: "#f9cf4a", red: "#f28c74", green: "#93cf78", blue: "#93c3ec", grey: "#dededb", white: "#fbfbf9", orange: "#f7ae62", brown: "#cfa477", pink: "#f6b8c0", purple: "#bda7e6", dark: "#33373d" };
const inkOf = c => INKS[c] || c, fillOf = c => FILLS[c] || c;

// ---- paths. M x,y | L x,y ... | S x,y ... (smooth line through all the points, a corner where a new S starts) | Z
function spline(P, out, closed) {
  const n = P.length - 1, g = i => closed ? P[(i + n) % n] : P[i], gap = (a, b) => Math.pow(Math.max(1e-3, Math.hypot(a[0] - b[0], a[1] - b[1])), .5);
  for (let i = 0; i < n; i++) {
    const p0 = closed || i ? g(i - 1) : null, p1 = g(i), p2 = g(i + 1), p3 = closed || i + 2 <= n ? g(i + 2) : null, k = Math.max(4, Math.min(24, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4))), d2 = gap(p1, p2);
    const co = [0, 1].map(c => {
      const ch = p2[c] - p1[c], d1 = p0 && gap(p0, p1), d3 = p3 && gap(p2, p3);
      let m1 = p0 && d2 * ((p1[c] - p0[c]) / d1 - (p2[c] - p0[c]) / (d1 + d2) + ch / d2), m2 = p3 && d2 * (ch / d2 - (p3[c] - p1[c]) / (d2 + d3) + (p3[c] - p2[c]) / d3);
      if (m1 == null) m1 = m2 == null ? ch : ch + (ch - m2) * .8; if (m2 == null) m2 = ch + (ch - m1) * .8;
      return [m1 + m2 - 2 * ch, 3 * ch - 2 * m1 - m2, m1, p1[c]];
    });
    for (let j = 1; j <= k; j++) { const t = j / k; out.push(co.map(q => ((q[0] * t + q[1]) * t + q[2]) * t + q[3])); }
  }
}
function parse(d) {
  const subs = []; let cur = null;
  for (const [, c, body] of d.matchAll(/([MLSZ])([^MLSZ]*)/g)) {
    const n = (body.match(/-?[\d.]+/g) || []).map(Number), P = []; for (let i = 0; i < n.length; i += 2) P.push([n[i], n[i + 1]]);
    if (c == "M") { cur = [P[0]]; subs.push(cur); cur.push(...P.slice(1)); }
    else if (c == "L") cur.push(...P);
    else if (c == "S") { const s = cur[0], e = P[P.length - 1]; spline([cur[cur.length - 1], ...P], cur, cur.length == 1 && s[0] == e[0] && s[1] == e[1]); }
    else cur.push(cur[0]);
  }
  return subs;
}
const O = (cx, cy, rx, ry = rx, { rot = 0, a0 = -100, a1 = 262, ...o } = {}) => {                       // circle, ellipse or arc, in degrees
  const pts = [], n = 60, r = rot * Math.PI / 180;
  for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n) * Math.PI / 180, x = Math.cos(a) * rx, y = Math.sin(a) * ry; pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]); }
  return { pts, ...o };
};
const box = (x, y, w, h, r = 0, o = {}) => r ? { ...strokes(`M${x + r},${y} L${x + w - r},${y} S${x + w - r * .3},${y + r * .3} ${x + w},${y + r} L${x + w},${y + h - r} S${x + w - r * .3},${y + h - r * .3} ${x + w - r},${y + h} L${x + r},${y + h} S${x + r * .3},${y + h - r * .3} ${x},${y + h - r} L${x},${y + r} S${x + r * .3},${y + r * .3} ${x + r},${y}`)[0], ...o } : { pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], ...o };
const rays = (cx, cy, r0, r1, n, a0 = 0, a1 = 360, o = {}) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (Math.abs(a1 - a0) == 360 ? n : n - 1)) * Math.PI / 180; return { pts: [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], ...o }; });
// any SVG path data (all commands). Works in the browser only
function svg(d, o = {}) {
  return d.match(/[Mm][^Mm]*/g).map(part => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", part.replace(/^m/, "M")); const L = p.getTotalLength(), n = Math.max(2, Math.min(400, Math.ceil(L / 3))); return { pts: Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(L * i / n); return [q.x, q.y]; }), ...o }; });
}
// "path" | ["path", { w, color, fill }] | stroke | list of any of these -> strokes
function strokes(d, o = {}) {
  if (typeof d == "string") return parse(d).map(pts => ({ pts, ...o }));
  if (d.pts) return [{ ...o, ...d }];
  if (typeof d[0] == "string" && d.length == 2 && d[1] && !d[1].pts && !Array.isArray(d[1]) && typeof d[1] == "object") return parse(d[0]).map(pts => ({ pts, ...o, ...d[1] }));
  return d.flatMap(x => strokes(x, o));
}
const map = (s, f, ws = 1) => s.map(q => ({ ...q, w: (q.w ?? 1) * ws, pts: q.pts.map(p => f(p[0], p[1])) }));
const shift = (s, dx, dy) => map(s, (x, y) => [x + dx, y + dy]);
const place = (d, x, y, k = 1, rot = 0, flip = false) => { const r = rot * Math.PI / 180, c = Math.cos(r) * k, s = Math.sin(r) * k; return map(strokes(d), (a, b) => { if (flip) a = -a; return [x + a * c - b * s, y + a * s + b * c]; }); };
function bounds(s) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of s) for (const p of q.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; }
// a bent bar with a width: fat arrows. mid = points of the middle line
function band(mid, w0, w1, head = 0) {
  const M = [mid[0]]; spline(mid, M); const n = M.length - 1, l = [], r = [], dir = i => { const a = M[Math.max(0, i - 1)], b = M[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  M.forEach((p, i) => { const h = (w0 + (w1 - w0) * i / n) / 2, [x, y] = dir(i); l.push([p[0] - y * h, p[1] + x * h]); r.unshift([p[0] + y * h, p[1] - x * h]); });
  const [x, y] = dir(n), e = M[n], q = (f, s) => [e[0] + x * f * head - y * s * head, e[1] + y * f * head + x * s * head];
  return [M[Math.min(3, n)], ...l, ...(head ? [q(-.28, .62), q(1, 0), q(-.28, -.62)] : []), ...r, M[Math.min(3, n)]];
}

// ---- handwriting: each letter is the way a pen goes. Baseline 0, small letters 50 high, capitals 70
const GL = {
  A: [46, "M0,0 L24,-70 L42,0 M9,-24 L36,-26"], B: [47, "M3,-70 L3,0 M3,-69 S30,-73 35,-55 26,-39 4,-38 M4,-38 S37,-41 40,-19 28,1 3,-1"], C: [48, "M41,-60 S30,-74 14,-66 2,-45 2,-24 14,-3 30,0 42,-10"], D: [51, "M3,-70 L3,0 M3,-69 S28,-71 42,-52 43,-18 27,-2 3,-1"],
  E: [48, "M40,-71 L3,-70 L3,-1 L39,-2 M3,-36 L35,-37"], F: [44, "M39,-71 L3,-70 L3,0 M3,-37 L33,-38"], G: [53, "M42,-60 S30,-74 13,-65 2,-42 3,-20 16,-1 34,-3 44,-14 L44,-32 L27,-32"], H: [48, "M1,-70 L3,0 M35,-71 L33,0 M2,-34 L34,-35"], I: [17, "M4,-70 L5,0"],
  J: [38, "M6,-68 L42,-70 M27,-69 S25,-40 22,-14 10,1 -2,-8"], K: [46, "M3,-70 L3,0 M37,-70 L5,-32 M14,-41 L39,0"], L: [40, "M3,-70 L3,-1 L36,-2"], M: [64, "M2,0 L6,-70 L29,-22 L52,-70 L56,0"], N: [51, "M3,0 L3,-70 L41,-1 L41,-71"], O: [57, "M25,-71 S6,-62 1,-35 8,-7 25,0 43,-9 49,-36 42,-62 25,-71"],
  P: [45, "M3,0 L3,-70 S29,-73 38,-54 30,-34 4,-32"], Q: [57, "M25,-71 S6,-62 1,-35 8,-7 25,0 43,-9 49,-36 42,-62 25,-71 M30,-17 L51,6"], R: [47, "M3,0 L3,-70 S29,-73 37,-54 30,-36 4,-34 M17,-34 L41,0"], S: [50, "M40,-62 S30,-73 13,-70 4,-54 14,-41 33,-33 42,-18 31,-2 14,0 2,-9"], T: [46, "M0,-70 L42,-71 M21,-70 L21,0"],
  U: [51, "M2,-70 S1,-28 6,-9 22,0 38,-9 43,-28 43,-71"], V: [46, "M0,-70 L21,0 L41,-71"], W: [68, "M0,-70 L15,0 L31,-50 L46,0 L62,-71"], X: [46, "M1,-70 L40,0 M39,-71 L0,0"], Y: [44, "M0,-70 L20,-34 L39,-71 M20,-34 L19,0"], Z: [47, "M2,-69 L39,-70 L1,-1 L41,-2"],
  a: [47, "M33,-46 S18,-51 5,-38 2,-18 10,-2 24,-6 32,-28 L33,-48 L36,0"], b: [46, "M1,-76 L2,-1 M2,-26 S9,-44 23,-48 36,-36 36,-18 26,-2 12,0 2,-12"], c: [42, "M35,-42 S24,-51 11,-46 1,-28 5,-9 18,0 35,-8"], d: [46, "M31,-42 S18,-51 5,-38 1,-18 9,-2 23,-6 31,-28 L32,-76 L35,0"], e: [48, "M4,-26 S22,-27 33,-31 30,-46 18,-50 6,-40 2,-22 8,-5 20,0 31,-5 38,-14"],
  f: [36, "M36,-70 S25,-75 18,-64 17,-40 18,0 M2,-46 L32,-47"], g: [48, "M33,-46 S18,-51 5,-38 2,-18 10,-2 24,-6 32,-28 L33,-48 S34,-10 32,14 20,25 5,20"], h: [43, "M0,-76 L4,0 M4,-26 S10,-42 21,-47 28,-36 30,0"], i: [15, "M0,-48 L1,0 M0,-66 L.2,-65.8"], j: [22, "M10,-48 S11,-10 10,12 2,23 -8,18 M10,-66 L10.2,-65.8"],
  k: [44, "M0,-76 L3,0 M32,-48 L4,-21 L34,0"], l: [25, "M2,-76 S1,-40 4,-8 12,0 21,-9"], m: [74, "M0,-50 L3,0 M2,-28 S9,-44 20,-48 28,-36 30,0 M30,-28 S38,-44 48,-48 57,-36 59,0"], n: [46, "M0,-50 L3,0 M2,-28 S9,-43 21,-48 29,-36 32,0"], o: [47, "M18,-50 S5,-41 1,-24 7,-4 19,0 32,-9 36,-27 30,-45 18,-50"],
  p: [48, "M0,-48 L1,34 M1,-28 S10,-45 23,-49 36,-38 36,-20 27,-3 13,0 1,-12"], q: [48, "M33,-46 S18,-51 5,-38 2,-18 10,-2 24,-6 32,-28 M33,-48 L33,34"], r: [37, "M0,-50 L5,0 M3,-27 S10,-44 22,-50 34,-48"], s: [38, "M28,-45 S18,-51 6,-47 5,-34 18,-27 30,-15 22,-1 8,-1 1,-7"], t: [41, "M18,-76 L21,0 M0,-47 L35,-48"],
  u: [46, "M2,-50 S1,-20 8,-2 20,-4 29,-26 L30,-50 L33,0"], v: [43, "M0,-50 L20,0 L36,-50"], w: [52, "M0,-50 L11,0 L21,-34 L31,0 L42,-50"], x: [42, "M1,-49 L34,0 M33,-50 L0,0"], y: [42, "M0,-48 L17,-6 M34,-50 S22,-14 6,24"], z: [43, "M2,-48 L33,-49 L1,-1 L36,-2"],
  0: [44, "M18,-68 S4,-58 2,-32 8,-5 19,0 32,-10 35,-36 30,-60 18,-68"], 1: [27, "M2,-57 L13,-69 L13,0"], 2: [43, "M3,-55 S12,-70 27,-66 32,-49 18,-26 1,-1 L36,-2"], 3: [41, "M3,-61 S18,-71 31,-60 15,-39 L17,-38 S36,-31 31,-8 3,-4"], 4: [45, "M26,-69 L2,-22 L39,-23 M28,-44 L28,0"], 5: [42, "M34,-69 L8,-68 L5,-40 S18,-47 31,-38 35,-18 24,-2 10,0 1,-8"],
  6: [41, "M29,-68 S9,-47 3,-21 15,0 32,-12 25,-33 5,-23"], 7: [42, "M2,-68 L36,-69 S24,-36 14,0"], 8: [43, "M19,-36 S4,-46 6,-60 19,-69 32,-61 31,-46 19,-36 3,-26 2,-11 18,0 35,-10 34,-26 19,-36"], 9: [41, "M31,-52 S18,-69 4,-54 13,-34 31,-50 S30,-24 16,1"],
  ".": [18, "M4,-2 L4.3,-1.8"], ",": [18, "M6,-4 S7,4 1,12"], "!": [19, "M5,-70 L5,-20 M5,-2 L5.3,-1.8"], "?": [44, "M2,-61 S12,-73 28,-71 36,-56 28,-41 18,-31 17,-19 M18,-1 L18.2,-.8"], "'": [14, "M6,-72 L4,-56"], '"': [25, "M5,-72 L4,-56 M17,-72 L16,-56"], "-": [36, "M3,-27 L28,-28"], "+": [44, "M2,-30 L36,-31 M19,-48 L19,-13"], "=": [44, "M0,-38 L35,-39 M0,-20 L35,-21"],
  ":": [19, "M5,-38 L5.3,-37.8 M5,-4 L5.3,-3.8"], ";": [19, "M6,-38 L6.3,-37.8 M6,-4 S7,4 1,12"], "/": [36, "M30,-76 L1,6"], "(": [24, "M17,-80 S4,-56 3,-32 7,-6 17,12"], ")": [24, "M2,-80 S14,-56 15,-32 11,-6 2,12"], "%": [63, "M46,-70 L10,0 M12,-68 S1,-62 2,-48 13,-40 23,-49 22,-64 12,-68 M44,-31 S33,-25 34,-10 45,-1 55,-11 54,-27 44,-31"],
  "$": [48, "M40,-60 S30,-70 13,-67 4,-53 14,-41 33,-33 41,-18 31,-4 14,-2 2,-10 M22,-80 L20,10"], "₹": [46, "M2,-69 L40,-70 M2,-51 L40,-52 M4,-69 S29,-70 31,-50 22,-34 4,-32 L32,0"], "€": [48, "M41,-60 S30,-73 16,-65 7,-44 7,-24 17,-3 31,0 42,-10 M0,-42 L28,-43 M0,-28 L26,-29"], "£": [46, "M36,-58 S28,-73 15,-64 14,-36 13,-14 2,-1 L38,-2 M3,-35 L28,-36"],
  "&": [54, "M46,0 L13,-46 S7,-62 18,-69 30,-58 22,-45 4,-28 3,-10 18,0 34,-10 44,-29"], "@": [66, "M42,-22 S36,-46 22,-40 16,-20 28,-12 40,-24 L43,-42 S42,-14 52,-16 59,-40 44,-62 16,-60 1,-32 14,-2 44,2"], "#": [50, "M16,-66 L8,-4 M36,-66 L28,-4 M2,-44 L44,-45 M0,-24 L42,-25"], "*": [36, "M15,-66 L15,-38 M3,-59 L27,-45 M27,-59 L3,-45"],
  "<": [44, "M35,-54 L3,-30 L35,-8"], ">": [44, "M2,-54 L34,-30 L2,-8"], "→": [66, "M2,-30 L54,-30 M38,-46 L56,-30 L38,-14"], "[": [24, "M17,-78 L4,-78 L4,8 L17,8"], "]": [24, "M2,-78 L15,-78 L15,8 L2,8"], "_": [44, "M0,4 L38,4"], "~": [44, "M1,-26 S9,-38 19,-30 36,-36"], "°": [26, "M10,-70 S1,-64 3,-54 14,-50 20,-59 10,-70"], " ": [25, ""],
};
const plainText = s => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/×/g, "x").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const missing = s => [...new Set([...plainText(s).replace(/[*\n]/g, "")].filter(c => !GL[c]))];
const lineWidth = s => [...s].reduce((a, c) => a + (GL[c] || GL["?"])[0], 0) - 8;
// words -> strokes round 0,0. size = height of a capital in px, *stars* give words the accent colour, max = widest line in px
function letters(str, { size = 90, max = 1e9, align = "center", slant = 0, gap = 1.42, w = null, color, accent = "red" } = {}) {
  const k = size / 70, rows = [];
  for (const para of plainText(str).split("\n")) { let row = ""; for (const word of para.split(" ")) { const next = row ? row + " " + word : word; if (row && lineWidth(next.replace(/\*/g, "")) * k > max) { rows.push(row); row = word; } else row = next; } rows.push(row); }
  const out = [], wide = Math.max(...rows.map(r => lineWidth(r.replace(/\*/g, "")) * k)); let hot = false, word = 0;
  rows.forEach((row, n) => {
    const lw = lineWidth(row.replace(/\*/g, "")) * k, y = (n - (rows.length - 1) / 2) * size * gap + size / 2; let x = align == "left" ? -wide / 2 : align == "right" ? wide / 2 - lw : -lw / 2;
    for (const ch of row) {
      if (ch == "*") { hot = !hot; continue; } const g = GL[ch] || GL["?"]; if (ch == " ") word++;
      for (const pts of parse(g[1])) out.push({ w: w ?? size * .125, color: hot ? inkOf(accent) : color, word, pts: pts.map(([a, b]) => [x + (a - b * slant) * k, y + b * k]) });
      x += g[0] * k;
    } word++;
  });
  out.words = plainText(str).replace(/\*/g, "").split(/[ \n]+/); return out;
}

// ---- how long each stroke takes inside a drawing; between strokes the pen travels
function plan(S) {
  if (S.plan) return S.plan;
  const ev = []; let t = 0, last = null;
  for (const s of S) {
    if ((s.w ?? 1) < .05) continue;
    s.cum = [0]; for (let i = 1; i < s.pts.length; i++) s.cum.push(s.cum[i - 1] + Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]));
    const len = s.cum[s.cum.length - 1], p = s.pts[0];
    if (last) { const d = Math.hypot(p[0] - last[0], p[1] - last[1]), dur = d * .3 + 8; ev.push({ a: t, b: t += dur, move: [last, p] }); }
    const dur = Math.pow(len + 6, .86); ev.push({ a: t, b: t += dur, s, len }); last = s.pts[s.pts.length - 1];
  }
  for (const e of ev) { e.a /= t; e.b /= t; } ev.work = t; return S.plan = ev;
}
const along = (s, d) => { const c = s.cum; let i = 1; while (i < c.length - 1 && c[i] < d) i++; const u = c.length > 1 ? clamp((d - c[i - 1]) / Math.max(1e-6, c[i] - c[i - 1])) : 0, a = s.pts[i - 1], b = s.pts[i] || a; return { i, p: [mix(a[0], b[0], u), mix(a[1], b[1], u)] }; };
function tip(S, u) {
  for (const e of plan(S)) if (u <= e.b || e.b > .9999) { const v = clamp((u - e.a) / (e.b - e.a)); if (e.move) { const k = ease(v); return [mix(e.move[0][0], e.move[1][0], k), mix(e.move[0][1], e.move[1][1], k) - Math.sin(k * Math.PI) * 6]; } return along(e.s, e.len * v).p; }
}
const penDown = (S, u) => { const e = plan(S).find(e => u <= e.b); return !!e && !e.move; };
// secs, after: how long the drawing takes and how long ago it was finished; colour fades in a moment after its outline closes
function ink(c, S, u = 1, secs = 1, after = 9) {
  if (u <= 0) return; c.lineCap = "round"; c.lineJoin = "round"; let pend = null; const base = c.globalAlpha;
  const flush = () => { if (pend) { c.stroke(); pend = null; } }, trace = s => s.pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p));
  for (const e of plan(S)) {
    if (e.move || u < e.a) continue; const s = e.s, v = clamp((u - e.a) / (e.b - e.a)), color = s.color || INKS.ink, key = color + s.w;
    if (s.fill && v >= 1) { const a = clamp(((u - e.b) * secs + after) / .22); if (a > 0) { flush(); c.globalAlpha = base * a; c.beginPath(); trace(s); c.fillStyle = s.fill; c.fill(); c.globalAlpha = base; } }
    if (pend != key) { flush(); c.beginPath(); c.strokeStyle = color; c.lineWidth = s.w; pend = key; }
    const end = v >= 1 ? { i: s.pts.length, p: null } : along(s, e.len * v);
    c.moveTo(...s.pts[0]); if (s.pts.length == 1) c.lineTo(s.pts[0][0] + .1, s.pts[0][1]);
    for (let i = 1; i < end.i; i++) c.lineTo(...s.pts[i]); if (end.p) c.lineTo(...end.p);
  } flush();
}
// same number of points for two drawings, so one can turn into the other
function resample(s, n) { if (!s.cum) plan([s]); const c = s.cum || [0], L = c[c.length - 1]; if (!L) return Array(n).fill(s.pts[0]); return Array.from({ length: n }, (_, i) => along(s, L * i / (n - 1)).p); }
function between(A, B, u) { return A.map((s, i) => { const b = B[i], n = 48, p = s.r || (s.r = resample({ ...s, w: 1, cum: null }, n)), q = b.r || (b.r = resample({ ...b, w: 1, cum: null }, n)); return { ...(u > .5 ? b : s), w: Math.max(.01, mix(s.w, b.w, clamp(u))), cum: null, pts: p.map((a, k) => [mix(a[0], q[k][0], u), mix(a[1], q[k][1], u)]) }; }); }

// ---- covering a rectangle with slanted strokes: pictures appearing, the eraser, lettering in other scripts (deg 90)
function sweep([x0, y0, x1, y1], n, deg = 42) {
  const r = deg * Math.PI / 180, D = [Math.sin(r), Math.cos(r)], Q = [Math.cos(r), -Math.sin(r)], C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], pr = p => p[0] * D[0] + p[1] * D[1], qr = p => p[0] * Q[0] + p[1] * Q[1];
  const p0 = Math.min(...C.map(pr)), p1 = Math.max(...C.map(pr)), B = (p1 - p0) / n, xy = (p, q) => [p * D[0] + q * Q[0], p * D[1] + q * Q[1]];
  const range = p => { const q = []; C.forEach((a, i) => { const b = C[(i + 1) % 4], pa = pr(a), pb = pr(b); if ((pa - p) * (pb - p) <= 0 && Math.abs(pa - pb) > 1e-6) q.push(mix(qr(a), qr(b), (p - pa) / (pb - pa))); }); return [Math.min(...q), Math.max(...q)]; };
  const bands = [...Array(n)].map((_, k) => { const p = p0 + B * (k + .5), [a, b] = range(p); return { p, a, b, len: b - a + 90 }; }), tot = bands.reduce((s, b) => s + b.len, 0); let acc = 0; bands.forEach(b => { b.t0 = acc / tot; acc += b.len; b.t1 = acc / tot; });
  const loc = u => { u = clamp(u, 0, .99999); const k = Math.max(0, bands.findIndex(b => u < b.t1)), b = bands[k], v = (u - b.t0) / (b.t1 - b.t0); return { k, b, v, up: k % 2 == 0 }; };
  return {
    len: tot, tip(u) { const { k, b, v, up } = loc(u), e = .5 - .5 * Math.cos(Math.PI * v), nb = bands[Math.min(n - 1, k + 1)], w = v ** 3, q = (up ? mix(b.a, b.b, e) : mix(b.b, b.a, e)) + (nb == b ? 0 : up ? nb.b - b.b : nb.a - b.a) * w; return xy(mix(b.p, nb.p, w), q); },
    clip(c, u) {
      const { k, b, v, up } = loc(u), e = .5 - .5 * Math.cos(Math.PI * v), big = 4000, poly = P => { P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); }, front = p0 + B * k; c.beginPath();
      if (u >= 1) { c.rect(-9, -9, W + 18, H + 18); return; }
      poly([xy(front + .8, -big), xy(front + .8, big), xy(p0 - big, big), xy(p0 - big, -big)]);
      const q = up ? mix(b.a, b.b, e) : mix(b.b, b.a, e), [qa, qb] = up ? [-big, q] : [q, big]; poly([xy(front, qa), xy(front, qb), xy(front + B, qb), xy(front + B, qa)]);
    },
  };
}
