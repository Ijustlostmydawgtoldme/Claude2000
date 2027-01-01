// Teaches every fighter where his strikes land and writes js/data/aim.js. Run it again after changing a pose in js/sim/moves.js, the muscles in
// js/sim/motor.js, the length of a weapon or the size of a fighter:  node tools/aim.cjs            (about a minute, uses four processes)
//                                                                    node tools/aim.cjs knight,kaiju   (only looks at these, writes nothing)
// Each strike is swung in the air, alone, at five heights. Where the blade (fist, foot, head) passes the point in front of him is measured, the strike
// is turned towards that point, and so on until it goes through it. What is kept: when it arrives, how far it was turned, and from how near and far it works.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { fork } = require('child_process'), JS = path.join(__dirname, '../js/'), load = (f) => vm.runInThisContext(fs.readFileSync(JS + f, 'utf8'), { filename: f });

const lab = () => {
  const log = console.log; for (const k of ['log', 'warn', 'error']) { const f = console[k]; console[k] = (...a) => { if (!/invalid input/.test(a.join(' '))) f(...a); }; } void log;
  new Function(fs.readFileSync(JS + 'vendor/box3d.bundle.js', 'utf8') + '\n;globalThis.B3 = B3;')(); // (this one loads modules by itself, so it can not go through vm)
  for (const f of ['vendor/three.bundle.js', 'core/util.js', 'body/skeleton.js', 'body/rig.js', 'data/model.js', 'data/fit.js', 'data/balance.js', 'view/model.js', ...['physics', 'ragdoll', 'motor', 'moves', 'world', 'combat', 'reach', 'shots', 'ai', 'powers', 'record'].map((x) => `sim/${x}.js`), 'view/shape.js', 'view/dress.js', 'units/kit.js', ...fs.readdirSync(JS + 'units').filter((f) => f !== 'kit.js').sort().map((f) => 'units/' + f)]) load(f);
  const DW = globalThis.DW, { world: W, phys: P, combat: C, V, motor: M, moves: A, body, clamp, segseg, reach: T } = DW, { CHE } = body; let seed = 11;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // always the same accidents
  const SS = [0, 0, 0], F = [0, 0, 0], HIP = 0.9, med = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];

  // he stands alone and strikes n times; see(u, strike) is called after every tick of a strike
  const swing = (id, mv, n, o, see) => {
    seed = 11; W.clear(); P.reset(); P.box(P.ground, [80, 1, 80], { p: [0, -1, 0], fric: 0.8 }); const D = DW.UNITS[id], u = W.spawn(D, 0, 0, 0, 0), t = W.spawn(DW.UNITS.levy, 1, 0, 30, Math.PI); W.start();
    for (const x of [u, t]) { x.maxHp = x.hp = 1e9; x.power *= 1e-6; x.noFall = true; x.def = { ...x.def, powers: null, whole: true, shoot: null, fly: x.def.fly ? 0 : x.def.fly }; } u.fly = 0; t.brain = () => { t.want[0] = t.want[1] = 0; return true; }; let wait = 40, count = 0;
    u.brain = () => { u.face = 0; u.alert = 1; u.want[0] = u.want[1] = 0; o.each(u); if (!u.act && --wait <= 0 && count < n) { count++; wait = 26; A.start(u, mv, { speed: ((D.swing || 1) * u.haste) / u.size ** 0.42, target: t }); o.start(u, u.act); } return true; };
    for (let i = 0; i < 60 * 40 && (count < n || u.act); i++) { W.step(1 / 60); if (u.act) see(u, u.act); }
  };

  // one strike at one height y (in his own sizes)
  const study = (id, mv, y) => {
    const m = A.list[mv], leg = m.w[0] === 'k' || m.w[0] === 'n', blade = m.w === 'r' || m.w === 'l', touch = 0.13 * clamp(y / 1.25, 0.45, 1); let fix = [0, 0], L = blade ? 1 : 0.6, best = null;
    for (let pass = 0; pass < 9; pass++) {
      const runs = [], bow = T.bow(m, y, L); let cur = null, size = 1;
      swing(id, mv, pass < 3 ? 1 : 2, {
        start: (u, a) => { cur = []; runs.push(cur); a.fix = m.whirl ? [0, 0] : fix; a.dy = leg && !m.low ? clamp(y - HIP + fix[1], -0.8, 0.62) : 0; if (m.whirl) a.low = clamp(y - 1.2, -1, 0.5); },
        each: (u) => { size = u.size; M.at(u, CHE, [0, 0.19, -0.03], F); u.bow = bow; u.aimP = clamp(Math.atan2(y - F[1] / size, Math.max(0.16, L - (F[2] - u.p[2]) / size)), -1.35, 1.2); u.look = [u.p[0], y * size, u.p[2] + L * size]; },
      }, (u, a) => { // notes where the striking part is, seen from him
        if (a.k < m.live[0] - 0.05) return; const s = { a: [0, 0, 0], b: [0, 0, 0], r: 0 }, sh = Math.sin(u.h), ch = Math.cos(u.h), rel = (p) => { const dx = p[0] - u.p[0], dz = p[2] - u.p[2]; return m.whirl ? [0, p[1] / size, Math.hypot(dx, dz) / size] : [(dx * ch - dz * sh) / size, p[1] / size, (dx * sh + dz * ch) / size]; };
        cur.push((m.w === 'both' ? ['fr', 'fl'] : [m.w]).map((w) => { C.place(u, s, u.armed[0] && m.w === 'both' && u.armed[1] ? (w === 'fr' ? 'r' : 'l') : w); return [a.k, rel(s.a), rel(s.b), s.r / size]; }));
      });
      // only while it is fast: how long is that?
      const fast = runs.map((run) => { const sp = [0]; for (let i = 1; i < run.length; i++) { let b = 0; for (let w = 0; w < run[i].length; w++) for (const e of [1, 2]) b = Math.max(b, V.dist(run[i][w][e], run[i - 1][w][e]) * 60); sp.push(b); } let top = 0, at = 0; sp.forEach((v, i) => { if (run[i][0][0] < 0.85 && v > top) { top = v; at = i; } }); let i1 = at; while (i1 < sp.length - 1 && (sp[i1 + 1] > top * 0.4 || m.whirl) && run[i1 + 1][0][0] < m.live[1]) i1++; return { sp, top, i1 }; });
      // how close does it come to the point at this height, l away? The first touch counts
      const near = (run, l, f0) => { let b = { d: 9 }, hit = null; const p = [0, y, l], a = [0, 0, 0], e = [0, 0, 0]; for (let i = 1; i <= f0.i1; i++) for (let w = 0; w < run[i].length; w++) { const A0 = run[i - 1][w], B0 = run[i][w]; for (const f of [0.34, 0.67, 1]) { V.lerp(a, A0[1], B0[1], f); V.lerp(e, A0[2], B0[2], f); const d = segseg(SS, a, e, p, p)[0] - B0[3], k = A0[0] + (B0[0] - A0[0]) * f; if (d < b.d) b = { d, k, v: V.sub([], V.lerp([], a, e, SS[1]), p), sp: f0.sp[i] / f0.top }; if (d < touch && !hit && k > m.live[0] + 0.04) hit = { k, sp: f0.sp[i] / f0.top }; } } b.hit = hit; return b; };
      const at = (l) => { const q = runs.map((r, i) => near(r, l, fast[i])).filter((x) => x.v); if (!q.length) return { d: 9, k: 1, v: [0, 0, 0], sp: 0 }; const g = (f) => med(q.map(f)); return { d: g((x) => (x.hit ? x.d : Math.max(x.d, touch + 0.001))), k: g((x) => (x.hit ? x.hit.k : x.k)), sp: g((x) => (x.hit ? x.hit.sp : x.sp)), v: [0, 1, 2].map((i) => g((x) => x.v[i])) }; };
      let l0 = 0, l1 = 0, from = 0, top = null; for (let l = 0.1; l < 3.2; l += 0.05) { const h = at(l); if (h.d < touch) { if (!from) from = l; if (l - from >= l1 - l0) { l0 = from; l1 = l; } } else from = 0; if (!top || h.d < top[1].d - 0.004) top = [l, h]; } // from where to where it works
      const ok = l1 > 0, L2 = ok ? l0 + (l1 - l0) * (blade ? 0.62 : leg ? 0.55 : 0.7) : top[0], h = at(L2), score = (ok ? 0 : 1 + h.d) - Math.min(0.7, l1 - l0) - 0.15 * Math.min(1.2, L2) + 0.25 * Math.max(0, 0.6 - h.sp) + 0.12 * Math.hypot(...fix) + 0.5 * Math.max(0, h.k - 0.72);
      if (!best || score < best.score) best = { score, fix: fix.slice(), L: L2, l0: ok ? l0 : L2, l1: ok ? l1 : L2, k: m.whirl ? 0.45 : h.k, hit: ok, d: h.d }; if (m.whirl && pass > 1) break;
      const q = at(pass < 3 ? L2 : best.L), flat = Math.max(0.35, L2), [dx, dy] = q.v, g = pass < 5 ? 0.85 : 0.5; if (Math.hypot(dx, dy) < 0.02 && Math.abs(L - L2) < 0.06 && pass > 2) break; // and turns it towards the point
      fix = [clamp(fix[0] - Math.atan(dx / flat) * g, -0.9, 0.9), leg ? clamp(fix[1] - dy * g, -0.5, 0.5) : clamp(fix[1] - Math.atan(dy / Math.max(0.5, Math.hypot(flat, y - 1.35))) * g, -0.6, 0.6)]; L = L2;
    }
    return best;
  };

  // all strikes somebody can choose, those inside his powers too
  const BARE = ['jab', 'cross', 'hookL', 'hookR', 'upper', 'hammerfist', 'flurry', 'palm', 'kick', 'round', 'knee', 'stomp', 'headbutt', 'swat', 'pound', 'claw', 'clawL'];
  const inPowers = (d) => { const s = []; for (const p of d.powers || []) for (const k in p) if (typeof p[k] === 'function') for (const q of p[k].toString().matchAll(/A\.start\(u, (?:pick\(\[([^\]]*)\]\)|'(\w+)')/g)) for (const n of (q[1] || `'${q[2]}'`).matchAll(/'(\w+)'/g)) s.push(n[1]); return s; };
  const all = (id) => { if (id === 'bare') return BARE; const d = DW.UNITS[id], s = new Set([...(d.moves || []), ...(d.small || []), ...inPowers(d), ...(!d.weapon || (d.size || 1) > 1.9 ? ['stomp', 'kick'] : []), ...((d.size || 1) > 1.9 && !d.weapon ? ['swat', 'pound', 'hammerfist'] : [])]); return [...s].filter((n) => A.list[n] && A.list[n].live); };
  return { DW, T, study, all, ids: ['bare', ...Object.keys(DW.UNITS).filter((i) => !DW.UNITS[i].reach && i !== 'weightx')] }; // whose arms stretch uses the common table
};

const PARTS = 4, short = (x) => x.toFixed(2).replace(/\.?0+$/, '').replace(/^(-?)0\./, '$1.').replace(/^-0$|^$/, '0');
if (process.argv[2] === 'part') (async () => {
  const L = lab(); await L.DW.phys.init(); L.DW.record.on = false; const only = process.argv[4], jobs = []; for (const id of only ? only.split(',') : L.ids) for (const mv of L.all(id)) jobs.push([id, mv]); const out = {};
  jobs.forEach(([id, mv], j) => { if (j % PARTS !== +process.argv[3]) return; (out[id] = out[id] || {})[mv] = L.T.LEVEL.map((y) => { const b = L.study(id === 'bare' ? 'looper' : id, mv, y); return b.hit ? [b.k, ...b.fix, b.l0, b.L, b.l1] : 0; }); }); process.send(out, () => process.exit(0));
})(); else (async () => {
  const only = process.argv[2], D = {}; await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done, no) => { const c = fork(__filename, ['part', i, only || ''], { silent: false }); c.on('message', (m) => { for (const id in m) Object.assign((D[id] = D[id] || {}), m[id]); }); c.on('exit', (e) => (e ? no(new Error('part ' + i + ' failed')) : done())); })));
  const lines = ['bare', ...Object.keys(D).filter((k) => k !== 'bare').sort()].filter((k) => D[k]).map((k) => `  ${k}: { ${Object.entries(D[k]).map(([m, rows]) => `${m}: [${rows.map((r) => (r ? `[${r.map(short).join(', ')}]` : '0')).join(', ')}]`).join(', ')} },`);
  if (only) { console.log(lines.join('\n')); return; } const f = JS + 'data/aim.js', head = fs.readFileSync(f, 'utf8').split('globalThis.DW.AIM')[0]; fs.writeFileSync(f, `${head}globalThis.DW.AIM = {\n${lines.join('\n')}\n};\n`); console.log(lines.length, 'fighters written');
})();
