// The film. board.js describes scenes; build() turns them into timed drawings and hand moves; render(ctx, t) draws any moment from scratch.
const ENGINE = new URL(".", document.currentScript.src).href, FPS = 30, IMG = {}, SPEC = { size: "9:16", board: "stucco", scenes: [], voice: "Aoede", tone: "a warm, clear explainer, friendly and unhurried", lang: "en", pace: 1, hold: .45, end: 1, music: null, musicDb: -22 };
let DUR = 1, BOARDS = [], EVENTS = [], WARN = [], SAY = [];
const film = o => Object.assign(SPEC, o), scene = (say, items = [], o = {}) => SPEC.scenes.push({ say: say || "", items: items.flat(9).filter(Boolean), ...o });

// ---- what board.js can say
const write = (text, o = {}) => ({ k: "write", text, ...o }), draw = (what, o = {}) => ({ k: "draw", what, ...o }), lettering = (text, o = {}) => ({ k: "lettering", text, ...o }), picture = (file, o = {}) => ({ k: "picture", file, ...o });
const erase = (id, o = {}) => ({ k: "erase", id, ...o }), highlight = (id, o = {}) => ({ k: "highlight", ...o, name: o.id || o.name, id }), underline = (id, o = {}) => ({ k: "underline", ...o, name: o.id || o.name, id }), circle = (id, o = {}) => ({ k: "circle", ...o, name: o.id || o.name, id }), strike = (id, o = {}) => ({ k: "strike", ...o, name: o.id || o.name, id }), arrow = (from, to, o = {}) => ({ k: "arrow", from, to, ...o });
const change = (id, to, o = {}) => ({ k: "change", id, to, ...o }), move = (id, to, o = {}) => ({ k: "move", id, to, ...o }), out = (id, o = {}) => ({ k: "out", id, ...o }), pulse = (id, o = {}) => ({ k: "pulse", id, ...o });

// ---- shapes in board pixels
const lineFor = size => clamp(3.6 + size * .0115, 4.8, 12);
const paint = (s, lw, color) => s.map(q => ({ ...q, w: (q.w ?? 1) < .05 ? .01 : (q.w ?? 1) * lw, color: q.color ? inkOf(q.color) : color, fill: q.fill && fillOf(q.fill) }));
function shape(i, over) {                                      // over: new content for change(); position and scale stay
  const o = { ...i, ...(over || {}) }, color = inkOf(o.color || "black"), at = i.at || [W / 2, H / 2]; if (o.flip && o.text && o.what == "speech") { o.tail = "right"; i.flip = false; }      // text never runs backwards
  if (i.k == "write") {
    const s = letters(typeof over == "string" ? over : o.text, { size: o.size || 90, max: o.max || W - 150, align: o.align || "center", slant: o.slant || 0, gap: o.gap || 1.42, color, accent: o.accent || "red", w: o.line }), b = bounds(s), dx = o.align == "left" ? -b[0] : o.align == "right" ? -b[2] : 0;
    const r = (o.rot || 0) * Math.PI / 180, S = map(s, (x, y) => { x += dx; return [at[0] + x * Math.cos(r) - y * Math.sin(r), at[1] + x * Math.sin(r) + y * Math.cos(r)]; }); S.words = s.words; return S;
  }
  const raw = typeof over == "string" ? thing(over, i) : thing(o.what, o); if (i.fill === false) raw.forEach(s => delete s.fill);
  if (!i.tf) { const b = i.what == "person" ? (POSES[o.pose]?.lie ? [-510, -540, 520, 0] : [-130, -1000, 130, 0]) : bounds(raw), size = i.size || 360; i.tf = { k: size / Math.max(b[2] - b[0], b[3] - b[1]), c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], lw: i.line || lineFor(size) }; }
  const { k, c, lw } = i.tf, r = (i.rot || 0) * Math.PI / 180, f = i.flip && i.what != "person" ? -1 : 1;
  return paint(map(raw, (x, y) => { x = (x - c[0]) * k * f; y = (y - c[1]) * k; return [at[0] + x * Math.cos(r) - y * Math.sin(r), at[1] + x * Math.sin(r) + y * Math.cos(r)]; }), lw, color);
}
const grow = (b, m) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m], join = L => [Math.min(...L.map(b => b[0])), Math.min(...L.map(b => b[1])), Math.max(...L.map(b => b[2])), Math.max(...L.map(b => b[3]))];
const wobble = (P, seed, by = 3) => { const r = rnd(seed); return P.map(([x, y]) => [x + (r() - .5) * by * 2, y + (r() - .5) * by * 2]); };
const smooth = P => { const o = [P[0]]; spline(P, o); return o; };

// ---- words and their times
const norm = w => w.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}₹$€%]/gu, "");
function guess(say) { let t = 0; const words = say.split(/\s+/).filter(Boolean).map(w => { const a = t, d = .1 + .045 * w.length; t += d + (/[.!?।]$/.test(w) ? .38 : /[,;:]$/.test(w) ? .18 : .02); return [w, a, a + d]; }); return { words, len: t }; }
function when(on, S) {                                         // number: seconds into the scene. "word", "two words", "word#2"
  if (on == null) return null; if (typeof on == "number") return S.a + on; if (on == "end") return S.a + S.lead + S.len;
  const [, text, nth] = on.match(/^(.*?)(?:#(\d+))?$/), want = text.split(/\s+/).map(norm), have = S.words.map(w => norm(w[0])), hits = have.map((_, i) => i).filter(i => want.every((w, k) => (have[i + k] || "") == w || (k == want.length - 1 && (have[i + k] || "").startsWith(w))));
  const i = hits[(nth || 1) - 1]; if (i == null) { WARN.push(`scene ${S.n + 1}: "${on}" is not in its words`); return null; } return S.a + S.lead + S.words[i][1];
}

function build() {
  [W, H] = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350], "3:4": [1080, 1440] }[SPEC.size] || SPEC.size;
  BOARDS = []; EVENTS = []; WARN = []; SAY = []; let T = 0, B = null; const V = typeof VOICE == "undefined" ? null : VOICE, spoken = SPEC.scenes.map(s => s.say);
  const said = V && V.length == spoken.length && V.every((v, i) => v.say == spoken[i]); if (V && !said) WARN.push("the words changed after the voice was made: run python voice.py again (timing is a guess until then)");
  SPEC.scenes.forEach((sc, n) => {
    if (!sc.keep || !B) { if (B) B.b = T; B = { a: T, items: [], hands: [], busy: [], n: BOARDS.length, first: n, look: sc.board || SPEC.board }; BOARDS.push(B); }
    const g = said ? { words: V[n].words, len: V[n].b - V[n].a } : guess(sc.say), S = { n, a: T, lead: sc.lead ?? (n == 0 ? .15 : sc.keep ? .04 : .2), words: g.words, len: sc.say ? g.len : 0 };
    if (said && sc.say) SAY.push({ from: V[n].a, to: V[n].b, at: T + S.lead });
    const end = schedule(sc, S, B); S.b = Math.max(T + S.lead + S.len + (sc.hold ?? SPEC.hold), end + (sc.say ? .25 : sc.hold ?? 1.2), T + (sc.len || 0)); if (n == SPEC.scenes.length - 1) S.b += SPEC.end;
    if (end > T + S.lead + S.len + .6 && sc.say) WARN.push(`scene ${n + 1}: drawing goes on ${(end - T - S.lead - S.len).toFixed(1)} s after the voice. Draw less, start earlier or use how: "pop"`);
    Object.assign(sc, { a: T, b: S.b }); T = Math.round(S.b * FPS) / FPS;
  });
  B.b = DUR = T; BOARDS.forEach(b => b.hands.sort((p, q) => p.a - q.a)); EVENTS.sort((a, b) => a[0] - b[0]); review();
}

const HANDS = { [INKS.red]: "red", [INKS.blue]: "blue", [INKS.green]: "green" };
function schedule(sc, S, B) {
  const find = id => { const w = String(id).split(":")[0], i = [...B.items].reverse().find(i => i.id == w && !i.gone); if (!i) WARN.push(`scene ${S.n + 1}: nothing on the board is called "${w}". There are: ${B.items.map(i => i.id).join(", ")}`); return i; };
  const boxesOf = id => {                                       // "id", "id:some words" or [x, y, w, h] -> one box per row
    if (Array.isArray(id)) return [[id[0], id[1], id[0] + id[2], id[1] + id[3]]]; const i = find(id); if (!i) return [[0, 0, 9, 9]]; const text = String(id).split(":")[1], off = b => [b[0] + i.dx, b[1] + i.dy, b[2] + i.dx, b[3] + i.dy];
    if (!i.S?.words) return [off(i.box)]; let S2 = i.S; if (text) { const want = text.split(" ").map(norm), have = i.S.words.map(norm), at = have.findIndex((_, k) => want.every((w, j) => have[k + j] == w)); if (at < 0) WARN.push(`"${text}" is not in "${i.id}"`); else S2 = i.S.filter(s => s.word >= at && s.word < at + want.length); }
    const rows = {}; S2.forEach(s => (rows[s.row] = rows[s.row] || []).push(s)); return Object.values(rows).map(r => off(bounds(r)));
  };
  const jobs = [];
  for (const spec of sc.items) {
    const i = { ...spec, dx: 0, dy: 0, fx: [], spec }, cue = when(i.on ?? i.at0, S), t0 = cue == null ? null : cue + (i.late || 0), job = { i, cue: t0, d: 0 }; i.how = i.how || "draw";
    if (i.k == "write" || i.k == "draw") {
      i.S = shape(i); if (i.S.words) { let row = 0, y = null; const lines = i.size || 90; i.S.forEach(s => { const w = s.word; if (y == null) y = w; s.row = 0; }); rowsOf(i.S, lines * (i.gap || 1.42)); } i.box = bounds(i.S); i.id = i.id || (i.k == "write" ? i.text.replace(/\*/g, "") : typeof i.what == "string" ? i.what : "drawing");
      if (i.k == "write") missing(i.text).forEach(c => WARN.push(`no letter for "${c}": use lettering("...") for other scripts and symbols`));
      { const c = new Set(i.S.map(s => s.color)); job.hand = i.hand || HANDS[c.size == 1 ? [...c][0] : inkOf(i.color || "black")] || "pen"; } job.d = i.how == "draw" ? i.for || clamp(.2 + plan(i.S).work / (2100 * SPEC.pace), .3, i.k == "write" ? 4 : 3.2) : i.how == "push" || i.how == "place" ? .5 : 0;
    } else if (i.k == "highlight" || i.k == "underline" || i.k == "circle" || i.k == "strike" || i.k == "arrow") {
      i.S = mark(i, boxesOf); i.box = bounds(i.S); i.over = true; i.id = i.name || (i.k == "arrow" && i.id) || i.k; job.hand = i.k == "highlight" ? "hl" : HANDS[inkOf(i.color || (i.k == "arrow" ? "black" : "red"))] || "pen"; job.d = i.for || (i.how == "draw" ? clamp(.16 + plan(i.S).work / (2300 * SPEC.pace), .25, 1.6) : 0);
    } else if (i.k == "lettering" || i.k == "picture") {
      i.id = i.id || (i.k == "picture" ? i.file : i.text); pic(i); const [w, h] = [i.box[2] - i.box[0], i.box[3] - i.box[1]]; i.sw = i.k == "picture" ? sweep(i.box, clamp(Math.round((w + h) / 90), 5, 13)) : sweep(i.box, Math.max(3, Math.round(w / (i.size || 90) / .42)), 82);
      job.hand = i.hand || HANDS[inkOf(i.color || "black")] || "pen"; job.d = i.how == "draw" ? i.for || clamp(i.sw.len / (4300 * SPEC.pace), .6, 2.4) : i.how == "push" || i.how == "place" ? .5 : 0;
    } else if (i.k == "erase") { job.hand = "erase"; job.d = i.for || 1; }
    else if (i.k == "move") { job.hand = "push"; job.d = i.for || .7; }
    jobs.push(job); if (["write", "draw", "lettering", "picture", "highlight", "underline", "circle", "strike", "arrow"].includes(i.k)) B.items.push(i); else if (i.k == "erase") { i.hit = i.id == "all" ? B.items.filter(x => !x.gone) : [].concat(i.id).map(find).filter(Boolean); i.hit.forEach(x => x.gone = true); i.box = grow(join(i.hit.map(x => [x.box[0] + x.dx, x.box[1] + x.dy, x.box[2] + x.dx, x.box[3] + x.dy]).concat(i.hit.length ? [] : [[0, 0, 9, 9]])), 26); i.sw = sweep(i.box, clamp(Math.round((i.box[2] - i.box[0] + i.box[3] - i.box[1]) / 150), 4, 11), 40); if (!i.for) job.d = clamp(i.sw.len / 5200, .7, 1.6); }
    else { i.hit = [].concat(i.id).map(find).filter(Boolean); if (i.k == "move") i.hit.forEach(x => { i.from = [x.dx, x.dy]; const c = x.at || [W / 2, H / 2]; i.dest = [i.to[0] - c[0], i.to[1] - c[1]]; [x.dx, x.dy] = i.dest; }); if (i.k == "out") i.hit.forEach(x => x.gone = true); }
  }
  // the hand does one thing at a time. A drawing with a cue starts on it; what comes before is drawn faster if it has to
  const H1 = jobs.filter(j => j.d); let free = Math.max(S.a + .16, (B.hands[B.hands.length - 1]?.b ?? -9) + .1);
  for (let x = 0; x < H1.length;) {
    let y = x + 1; while (y < H1.length && H1[y].cue == null) y++;
    const run = H1.slice(x, y), start = Math.max(free, run[0].cue == null ? free : run[0].cue - .08), gap = .07, need = run.reduce((a, j) => a + j.d + gap, 0), room = y < H1.length ? H1[y].cue - .08 - start : sc.say ? S.a + S.lead + S.len + .25 - start : 1e9, f = clamp(room / need, .55, 1); let t = start;
    if (run[0].cue != null && start - run[0].cue > .5) WARN.push(`scene ${S.n + 1}: "${run[0].i.id}" starts ${(start - run[0].cue).toFixed(1)} s after its word. The hand is still busy: move the cue, draw less before it, or use how: "pop"`);
    for (const j of run) { const other = B.hands.length && B.hands[B.hands.length - 1].hand != j.hand && t - B.hands[B.hands.length - 1].b < .3 ? .2 : 0; t += other; j.a = t; j.b = t + (j.i.for || j.d) * (j.i.for || j.i.how == "push" || j.i.how == "place" ? 1 : f); act(j, B); t = j.b + gap; } free = t; x = y;
  }
  let last = S.a; for (const j of jobs) { if (j.d) { last = j.b; continue; } j.a = j.cue ?? (j.i.how == "still" ? S.a : last + .04); act(j, B); last = Math.max(last, j.b); }
  return Math.max(...jobs.map(j => j.b), S.a);
}
function rowsOf(S, pitch) { const y0 = Math.min(...S.map(s => s.pts[0][1])); const byWord = {}; S.forEach(s => { const b = bounds([s]); byWord[s.word] = Math.max(byWord[s.word] ?? -1e9, b[3]); }); let base = null, row = 0; for (const w of Object.keys(byWord).map(Number).sort((a, b) => a - b)) { if (base != null && byWord[w] - base > pitch * .6) row++; if (base == null || byWord[w] - base > pitch * .6) base = byWord[w]; S.forEach(s => { if (s.word == w) s.row = row; }); } }

function mark(i, boxesOf) {
  const color = inkOf(i.color || (i.k == "highlight" ? "#fffb6e" : i.k == "arrow" ? "black" : "red")), w = i.line || 8;
  if (i.k == "arrow") {
    const pt = (v, other) => { if (Array.isArray(v) && v.length == 2) return v; const b = grow(join(boxesOf(v)), i.gap ?? 26), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], o = Array.isArray(other) && other.length == 2 ? other : (q => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2])(join(boxesOf(other))), dx = o[0] - c[0], dy = o[1] - c[1], k = Math.min((b[2] - b[0]) / 2 / Math.max(1e-6, Math.abs(dx)), (b[3] - b[1]) / 2 / Math.max(1e-6, Math.abs(dy))); return [c[0] + dx * k, c[1] + dy * k]; };
    const a = pt(i.from, i.to), b = pt(i.to, i.from), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], q = (i.bend ?? .12) * L, m = [(a[0] + b[0]) / 2 - n[0] * q, (a[1] + b[1]) / 2 - n[1] * q];
    if (i.fat) { const d = i.fat === true ? 34 : i.fat; return [{ pts: band([a, m, [b[0] - (b[0] - m[0]) / L * d * 1.6, b[1] - (b[1] - m[1]) / L * d * 1.6]], d, d * .75, d * 1.7), w: 3.4, color, fill: fillOf(i.fill || i.color || "red") }]; }
    const P = smooth([a, m, b]), e = P[P.length - 1], p = P[Math.max(0, P.length - 6)], t = Math.atan2(e[1] - p[1], e[0] - p[0]), h = clamp(L * .16, 24, 46), wing = s => [e[0] - Math.cos(t + s) * h, e[1] - Math.sin(t + s) * h]; return [{ pts: P, w, color }, { pts: [wing(.55), e, wing(-.55)], w, color }];
  }
  const boxes = boxesOf(i.id), thick = i.line || clamp(6 + Math.min(...boxes.map(b => Math.min(b[2] - b[0], b[3] - b[1]))) * .028, 7, 14);
  if (i.k == "underline") return boxes.map((b, k) => ({ pts: smooth(wobble([[b[0] - 6, b[3] + 20], [mix(b[0], b[2], .5), b[3] + 14], [b[2] + 8, b[3] + 17]], 3 + k, 2)), w: thick, color }));
  if (i.k == "highlight") return boxes.flatMap(b => { const h = b[3] - b[1], n = Math.max(1, Math.round(h / 130)), r = h / n; return [...Array(n)].map((_, k) => { const y = b[1] + r * (k + .5), P = [[b[0] - 10, y + 3], [b[2] + 10, y - 3]]; return { pts: k % 2 ? P.reverse() : P, w: r * 1.12, color, flat: 1 }; }); });
  const b = join(boxes), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], rx = (b[2] - b[0]) / 2, ry = (b[3] - b[1]) / 2;
  if (i.k == "strike") return rx > ry * 2.2 ? [{ pts: [[b[0] - 14, c[1] + 6], [b[2] + 14, c[1] - 8]], w: thick * 1.1, color }] : [{ pts: [[b[0], b[1]], [b[2], b[3]]], w: thick, color }, { pts: [[b[2], b[1]], [b[0], b[3]]], w: thick, color }];
  const P = []; for (let k = 0; k <= 40; k++) { const a = (-110 + k * 10.2) * Math.PI / 180, g = 1 + k * .0016; P.push([c[0] + Math.cos(a) * (rx * 1.12 + 26) * g, c[1] + Math.sin(a) * (ry * 1.18 + 24) * g]); } return [{ pts: P, w: thick, color }];
}
function pic(i) {                                               // pictures and font lettering are revealed under zigzag strokes
  const at = i.at || [W / 2, H / 2]; let w, h;
  if (i.k == "picture") { const im = IMG[i.file]; w = i.size && im.width >= im.height ? i.size : i.size ? i.size * im.width / im.height : 600; h = w * im.height / im.width; const r = i.round ?? 18; i.paint = c => { c.save(); if (r) { c.beginPath(); c.roundRect(at[0] - w / 2, at[1] - h / 2, w, h, r); c.clip(); } c.drawImage(im, at[0] - w / 2, at[1] - h / 2, w, h); c.restore(); if (i.border) { c.beginPath(); c.roundRect(at[0] - w / 2, at[1] - h / 2, w, h, r); c.strokeStyle = INKS.ink; c.lineWidth = 7; c.stroke(); } }; }
  else { const c = layerCtx(), size = i.size || 90, font = `${i.weight || 600} ${size * 1.35}px ${i.font || "'Nirmala UI', 'Segoe UI', 'Noto Sans', sans-serif"}`, rows = i.text.split("\n"); c.font = font; w = Math.max(...rows.map(r => c.measureText(r).width)); h = size * 1.85 * rows.length; i.paint = c => { c.font = font; c.fillStyle = inkOf(i.color || "black"); c.textAlign = "center"; c.textBaseline = "middle"; rows.forEach((r, k) => c.fillText(r, at[0], at[1] + (k - (rows.length - 1) / 2) * size * 1.85)); }; if (w > W - 100) WARN.push(`"${i.text}" is wider than the board: add a line break (\\n) or a smaller size`); }
  i.box = [at[0] - w / 2, at[1] - h / 2, at[0] + w / 2, at[1] + h / 2];
}

// ---- one job at its final time: what the item, the hand and the sound do
const pushRise = .34;
function act(j, B) {
  const { i } = j, hand = (tip, down = () => 1, a = j.a, b = j.b, h = j.hand) => B.hands.push({ a, b, hand: h, tip, down }), busy = (a, b) => B.busy.push([a, b]), mid = i.box && [(i.box[0] + i.box[2]) / 2, (i.box[1] + i.box[3]) / 2]; j.b = j.b ?? j.a;
  if (i.fx && i.hit === undefined) {
    if (i.how == "still") { i.a = i.b = B.a - 9; return; }
    if (i.how == "push" || i.how == "place") { i.t = j.a + pushRise; i.a = i.how == "push" ? j.a : i.t; i.b = i.t; const g = [mid[0], Math.min(i.box[3] - 6, mid[1] + 40)]; hand(u => [g[0], g[1] + lift(u * .5)], () => 0, j.a, j.b, "push"); EVENTS.push([i.t, "slide"]); busy(j.a, j.b); return; }
    i.a = j.a; if (i.how == "pop") { i.b = j.b = j.a + .26; EVENTS.push([j.a, i.k == "write" ? "soft" : "pop"]); busy(j.a, j.b + .05); return; } if (i.how == "fade") { i.b = j.b = j.a + (i.for || .4); busy(j.a, j.b); return; }
    i.b = j.b; hand(i.S ? u => tip(i.S, u) : i.sw.tip, i.S ? u => +penDown(i.S, u) : () => 1); busy(i.a, i.b + .28); return;
  }
  const len = i.k == "erase" || i.k == "move" ? j.b - j.a : i.for || { out: .35, change: .28, pulse: .5 }[i.k]; if (i.k != "erase" && i.k != "move") j.b = j.a + len; busy(j.a, j.b + .05);
  if (i.k == "erase") hand(i.sw.tip); if (i.k == "change") EVENTS.push([j.a, "soft"]);
  if (i.k == "move") { const x = i.hit[0], c = x && [(x.box[0] + x.box[2]) / 2, Math.min(x.box[3] - 6, (x.box[1] + x.box[3]) / 2 + 40)]; if (x) hand(u => { const k = ease(u); return [c[0] + mix(i.from[0], i.dest[0], k), c[1] + mix(i.from[1], i.dest[1], k)]; }, () => 0); EVENTS.push([j.a + .05, "slide"]); }
  i.hit.forEach(x => x.fx.push({ k: i.k, a: j.a, b: j.b, sw: i.sw, from: i.from, dest: i.dest, to: i.k == "change" ? next(x, i.to) : null }));
}
const lift = s => s < pushRise ? 1250 * (1 - outC(s / pushRise)) : 0;
function next(x, to) {
  if (!x.S) return null; const spec = x.k == "write" ? (typeof to == "string" ? { text: to } : to) : typeof to == "string" && x.what == "person" ? (POSES[to] ? { pose: to, mood: undefined, look: undefined, joints: undefined } : { mood: to }) : typeof to == "string" ? { what: to } : to;
  const before = x.now || x; x.now = { ...before, ...spec, tf: x.tf, fx: undefined, S: undefined }; const S = shape(x.now), b = bounds(S); if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H) WARN.push(`"${x.id}" leaves the board after change()`); return S;
}

// ---- hands. Between two drawings the same hand travels; otherwise it slides in and out by the nearest edge
const IN = .15, OUT = .22;
const away = (p, hand, dy) => { const m = hand == "erase" ? 230 : 40, side = [W + m, Math.min(p[1] + dy, H + m)], down = [p[0] + (H + m - p[1]) * .45, H + m]; return hand == "push" ? [p[0], p[1] + 1500] : W + m - p[0] < (H + m - p[1]) * 1.25 ? side : down; };
function handAt(t, B) {
  let p = null, q = null; for (const h of B.hands) { if (t >= h.a && t <= h.b) return [h.hand, h.tip((t - h.a) / Math.max(1e-6, h.b - h.a))]; if (h.b < t) p = h; else if (!q && h.a > t) q = h; }
  const gap = p && q ? q.a - p.b : 9; if (p && q && p.hand == q.hand && gap < .42) { const a = p.tip(1), b = q.tip(0), u = ease((t - p.b) / gap); if (p.hand != "push") return [p.hand, [mix(a[0], b[0], u), mix(a[1], b[1], u) - 14 * Math.sin(Math.PI * u)]]; }
  const o = Math.min(OUT, gap * .58), n = q?.hand == "push" ? 0 : Math.min(IN, gap * .4);
  if (p && t - p.b < o) { const a = p.tip(1), g = away(a, p.hand, 420), u = inC((t - p.b) / o); return [p.hand, [mix(a[0], g[0], u), mix(a[1], g[1], u)]]; }
  if (q && q.a - t < n) { const b = q.tip(0), g = away(b, q.hand, 300), u = inC((q.a - t) / n); return [q.hand, [mix(b[0], g[0], u), mix(b[1], g[1], u)]]; }
  return null;
}

// ---- drawing one moment
const POOL = []; let depth = 0; const layerCtx = () => { const l = POOL[depth] || (POOL[depth] = new OffscreenCanvas(W, H)); if (l.width != W || l.height != H) { l.width = W; l.height = H; } return l.getContext("2d"); };
function layer(f) { const l = layerCtx(); l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 1; l.globalCompositeOperation = "source-over"; l.clearRect(0, 0, W, H); depth++; l.save(); f(l); l.restore(); depth--; return l.canvas; }
function body(c, i, t) {                                       // the item itself, without erasing or fading
  const u = i.b > i.a ? clamp((t - i.a) / (i.b - i.a)) : 1, how = i.how, secs = i.b - i.a;
  if (i.k == "highlight") { const l = layer(l => { l.lineCap = "butt"; const S = i.S, e = plan(S); for (const v of e) if (!v.move && u > v.a) { const q = clamp((u - v.a) / (v.b - v.a)), [a, b] = [v.s.pts[0], v.s.pts[1]]; l.strokeStyle = v.s.color; l.lineWidth = v.s.w; l.beginPath(); l.moveTo(...a); l.lineTo(mix(a[0], b[0], q), mix(a[1], b[1], q)); l.stroke(); } }); c.globalCompositeOperation = "multiply"; c.globalAlpha *= .95; c.drawImage(l, 0, 0); return; }
  let S = i.S, cross = null; for (const f of i.fx) if (f.k == "change" && t >= f.a && f.to) { const v = clamp((t - f.a) / (f.b - f.a)); if (v >= 1) S = f.to; else if (S.length == f.to.length) S = between(S, f.to, back(v)); else cross = [f.to, ease(v)]; }
  if (how == "pop" || how == "fade") { const k = how == "pop" ? mix(.35, 1, back(u)) : 1, x = (i.box[0] + i.box[2]) / 2, y = (i.box[1] + i.box[3]) / 2; c.globalAlpha *= how == "pop" ? clamp(u * 2.5) : ease(u); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); }
  if (how == "push" && t < i.t) c.translate(0, lift(t - i.a));
  if (i.S) { const show = (S, a) => { if (a >= 1) return ink(c, S, how == "draw" ? u : 1, secs, how == "draw" ? Math.max(0, t - i.b) : 9); const l = layer(l => ink(l, S)); c.save(); c.globalAlpha *= a; c.drawImage(l, 0, 0); c.restore(); }; if (cross) { show(S, 1 - cross[1]); show(cross[0], cross[1]); } else if (c.globalAlpha < 1) { const l = layer(l => ink(l, S)); c.drawImage(l, 0, 0); } else show(S, 1); }
  else { if (how == "draw" && u < 1) { i.sw.clip(c, u); c.clip(); } i.paint(c); }
}
function item(c, i, t) {
  if (t < i.a) return; let dx = 0, dy = 0, alpha = 1, k = 1, rub = null;
  for (const f of i.fx) { if (t < f.a) continue; const u = clamp((t - f.a) / (f.b - f.a)); if (f.k == "out") alpha *= 1 - ease(u); else if (f.k == "erase") { if (u >= 1) return; rub = [f.sw, u]; } else if (f.k == "move") { dx = mix(f.from[0], f.dest[0], ease(u)); dy = mix(f.from[1], f.dest[1], ease(u)); } else if (f.k == "pulse") k *= 1 + .09 * Math.sin(Math.PI * u) * (u < 1); } if (alpha <= 0) return;
  c.save(); const go = c => { c.translate(dx, dy); if (k != 1) { const x = (i.box[0] + i.box[2]) / 2, y = (i.box[1] + i.box[3]) / 2; c.translate(x, y); c.scale(k, k); c.translate(-x, -y); } body(c, i, t); };
  if (alpha < 1 || rub) { const l = layer(l => { l.save(); go(l); l.restore(); if (rub) { l.globalCompositeOperation = "destination-out"; rub[0].clip(l, rub[1]); l.fill(); } }); if (i.k == "highlight") c.globalCompositeOperation = "multiply"; c.globalAlpha = alpha; c.drawImage(l, 0, 0); } else go(c); c.restore();
}
const BACK = {}; function backdrop(B) {                         // every board sits on its own patch of the surface
  const key = B.look + B.n % 4 + W + H; if (BACK[key]) return BACK[key]; const l = new OffscreenCanvas(W, H), c = l.getContext("2d"), im = IMG["board-" + B.look], n = B.n % 4; if (!im) throw Error(`no board called "${B.look}": stucco, clean or grid`);
  c.save(); c.translate(W / 2, H / 2); if (B.look != "grid") c.scale(n & 1 ? -1 : 1, n & 2 ? -1 : 1); if (W > H) c.rotate(Math.PI / 2); const k = Math.max(Math.max(W, H) / im.height, Math.min(W, H) / im.width); c.scale(k, k); c.drawImage(im, -im.width / 2, -im.height / 2); c.restore();
  const g = c.createLinearGradient(0, 0, W, H * .4); g.addColorStop(0, "rgba(110,108,95,0)"); g.addColorStop(1, `rgba(110,108,95,${[0, .035, .045, .03][n]})`); c.fillStyle = g; c.fillRect(0, 0, W, H); return BACK[key] = l;
}
const boardAt = t => { let n = 0; while (n < BOARDS.length - 1 && t >= BOARDS[n + 1].a - 1e-6) n++; return BOARDS[n]; };
function render(c, t) {
  const B = boardAt(t); depth = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(backdrop(B), 0, 0); for (const i of B.items) item(c, i, t);
  const h = handAt(t, B); if (!h || SPEC.hand === false) return; const s = .09 / FPS, a = Math.max(t - s, B.a), e = Math.min(t + s, B.b - .001), at = t => { const q = handAt(t, B); return q && q[0] == h[0] ? q : h; }, h1 = at(a), h2 = at(e), K = SPEC.handSize || (W > H ? .82 : 1);
  const d = Math.hypot(h2[1][0] - h1[1][0], h2[1][1] - h1[1][1]), n = d < 5 ? 1 : Math.min(16, Math.ceil(d / 4)), im = IMG[h[0]], T = TIP[h[0]];
  for (let j = 0; j < n; j++) { const q = n > 1 ? at(a + (e - a) * j / (n - 1)) : h; c.globalAlpha = 1 / (j + 1); c.drawImage(im, q[1][0] - T[0] * K, q[1][1] - T[1] * K, im.width * K, im.height * K); } c.globalAlpha = 1;
}
// is this frame the same picture as the one before? (saves most of the render time)
function same(n) { if (!n) return false; const t = n / FPS, p = t - 1 / FPS, B = boardAt(t); return B == boardAt(p) && !handAt(t, B) && !handAt(p, B) && !B.busy.some(([a, b]) => b >= p - .02 && a <= t + .02); }

async function load() {
  const get = (k, src, n = 0) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(IMG[k] = i); i.onerror = () => n < 3 ? setTimeout(() => get(k, src + (n ? "" : "?again"), n + 1).then(r, j), 300) : j(Error("cannot load " + src)); i.src = src; }), looks = new Set([SPEC.board, ...SPEC.scenes.map(s => s.board).filter(Boolean)]);
  await Promise.all([...[...looks].map(b => get("board-" + b, `${ENGINE}assets/board-${b}.jpg`)), ...Object.keys(TIP).map(k => get(k, `${ENGINE}assets/${k}.webp`)), ...SPEC.scenes.flatMap(s => s.items).filter(i => i.k == "picture").map(i => get(i.file, i.file))]); build();
}

// ---- things a person would notice
function review() {
  const seen = (i, B) => [i.a, Math.min(B.b, ...i.fx.filter(f => f.k == "out" || f.k == "erase").map(f => f.a))], name = i => i.id.length > 24 ? i.id.slice(0, 22) + ".." : i.id, m = 36;
  for (const B of BOARDS) {
    B.items.filter(i => !i.over).forEach((i, x, L) => {
      const b = i.box; if (b[0] < m || b[1] < m || b[2] > W - m || b[3] > H - m) WARN.push(`board ${B.n + 1}: "${name(i)}" is too close to the edge or past it (${b.map(Math.round)})`);
      for (const j of L.slice(x + 1)) { const [a, z] = seen(i, B), [p, q] = seen(j, B), c = j.box, w = Math.min(b[2], c[2]) - Math.max(b[0], c[0]), h = Math.min(b[3], c[3]) - Math.max(b[1], c[1]), small = Math.min((b[2] - b[0]) * (b[3] - b[1]), (c[2] - c[0]) * (c[3] - c[1])); if (Math.max(a, p) < Math.min(z, q) && w > 0 && h > 0 && w * h > small * .06 && !i.behind && !j.behind && !i.fx.some(f => f.k == "move") && !j.fx.some(f => f.k == "move")) WARN.push(`board ${B.n + 1}: "${name(i)}" and "${name(j)}" overlap (add behind: true if you want that)`); }
    });
    let t = B.a; for (const [a, b] of [...B.busy, [B.b, B.b]].sort((p, q) => p[0] - q[0])) { if (a - t > 4.5) WARN.push(`board ${B.n + 1}: nothing happens from ${t.toFixed(1)} to ${a.toFixed(1)} s`); t = Math.max(t, b); }
  }
}
function info() { return { w: W, h: H, dur: DUR, frames: Math.round(DUR * FPS), warn: [...new Set(WARN)], scenes: SPEC.scenes.map(s => [+s.a.toFixed(2), +s.b.toFixed(2), s.say]), marks: BOARDS.flatMap(B => [...B.items.map(i => Math.min(B.b - .04, Math.max(i.b, B.a) + .3)), B.b - .04]).sort((a, b) => a - b).filter((t, i, L) => !i || t - L[i - 1] > .5), voice: SPEC.voice, tone: SPEC.tone, lang: SPEC.lang }; }
// for score.py: the hand 100 times a second, sounds, where each spoken line goes
function track() { return { dur: DUR, say: SAY, events: EVENTS, music: SPEC.music, musicDb: SPEC.musicDb, hand: [...Array(Math.round(DUR * 100))].map((_, k) => { const t = k / 100, B = boardAt(t), h = handAt(t, B), e = B.hands.find(e => t >= e.a && t <= e.b); return h ? [h[0], Math.round(h[1][0]), Math.round(h[1][1]), e ? +e.down((t - e.a) / Math.max(1e-6, e.b - e.a)) : 0] : ["", 0, 0, 0]; }) }; }
