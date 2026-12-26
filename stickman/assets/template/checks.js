// node checks.js -> reads scene.js without drawing: names that do not exist, limbs that jump, people out of frame. Writes events.json for score.py.
const fs = require('fs'), rd = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');
let r; try { r = new Function(rd('engine.js') + '\n' + rd('scene.js') + `
const bad = [], E = [], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
for (const S of SHOTS) {
  const out = {}, name = 'shot ' + (SHOTS.indexOf(S) + 1);
  for (const p of S.people) {
    let P = null, near = 0; const lens = 180 * p.size;
    for (let i = 0; i <= S.len * FPS; i++) {
      const t = i / FPS, j = p.j(t), w = (q) => p.world(t, q, j), J = { head: w(j.hc), 'hand a': w(j.arms[0].h), 'hand b': w(j.arms[1].h), 'foot a': w(j.legs[0].a), 'foot b': w(j.legs[1].a) }, a = p.acts[p.actAt(t)];
      if (Object.values(J).flat().some((v) => !Number.isFinite(v))) { bad.push(name + ', ' + p.id + ' (' + a.name + '): a pose number is missing at ' + t.toFixed(2)); break; }
      if (P && !/fall|punch|throw|hammer|kick/.test(a.name)) for (const k in J) if (dist(J[k], P[k]) > (k.startsWith('hand') ? 46 : 40) * p.size) { bad.push(name + ', ' + p.id + ' ' + k + ' jumps ' + dist(J[k], P[k]).toFixed(0) + 'px at ' + t.toFixed(2) + ' (' + a.name + ')'); break; }
      P = J; const z = S.zoom(t), x = S.W / 2 + (p.x(t) - S.cx(t)) * z; if (x > 0 && x < S.W) near++;
    }
    if (!near && !/^c[0-9]+$/.test(p.id)) bad.push(name + ', ' + p.id + ' is never in the picture');
    for (const a of p.acts) {
      if (a.o.to !== undefined && /walk|run|sneak|push|pull|carry/.test(a.name)) { const g = GAIT[a.name === 'run' ? 'run' : /walk|carry/.test(a.name) ? 'walk' : 'short'].L, D = a.x(a.gap) - a.x0, sp = Math.abs(D) / a.T / p.size; if (sp > (a.name === 'run' ? 620 : 260)) bad.push(name + ', ' + p.id + ': ' + a.name + ' at ' + a.t0 + ' covers ' + Math.abs(D).toFixed(0) + 'px in ' + a.T.toFixed(1) + 's, too fast to look right');
        let q = null; for (let u = 0; u < a.gap && u < a.T; u += 1 / 120) { const k = Math.floor((Math.abs(a.x(u) - a.x0) / p.size / g + .1) * 2); if (q !== null && k !== q && p.id[0] !== 'c') E.push({ k: 'step', t: S.t0 + a.t0 + u, x: a.x(u) / S.W, g: p.size * (a.name === 'run' ? 1.4 : 1) }); q = k; } }
      for (const [u, k] of (SOUND[a.name]?.(a) || [])) if (u < a.gap && p.id[0] !== 'c') E.push({ k, t: S.t0 + a.t0 + u, x: a.x(u) / S.W, g: p.size });
    }
  }
  for (const q of S.props) { if (q.o.on || q.o.held || q.o.pushed) q.at(0.01); if (q.from > 0 && q.o.sound !== false) E.push({ k: q.o.sound || 'pop', t: S.t0 + q.from, x: q.x(q.from) / S.W, g: 1 }); }
  for (const [t, k, g] of S.def.sounds || []) E.push({ k, t: S.t0 + t, x: .5, g: g ?? 1 }); for (const [t] of S.def.camera?.shake || []) E.push({ k: 'thud', t: S.t0 + t, x: .5, g: 1.6 });
  for (const T of S.def.text || []) if ((T.y ?? S.H * .16) < 110 && S.H > S.W) bad.push(name + ': words at y ' + T.y + ' sit under the Instagram bar, use 150 or more');
}
return { bad, data: { duration: DUR, music: MOVIE.music ?? 'calm', cuts: SHOTS.map((s) => s.t0), events: E.filter((e) => e.t < DUR).sort((a, b) => a.t - b.t) } };`)(); }
catch (e) { console.error('SCENE ERROR: ' + e.message); process.exit(1); }
fs.writeFileSync(__dirname + '/events.json', JSON.stringify(r.data)); console.log(r.bad.length ? 'LOOK AT:\n  ' + r.bad.slice(0, 25).join('\n  ') : 'motion ok', '|', r.data.duration.toFixed(2) + 's,', r.data.events.length, 'sounds');
