// Memory of the battle. Two kinds:
//   checkpoints - the complete state of the world, so time itself can be turned back (for the Looper)
//   film        - where every limb was during the last seconds, for the slow-motion replay of the final blow
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, phys: P, world: W, motor: M, shots: S, body, on, emit } = DW, { NB } = body;
  const R = (DW.record = { film: [], on: true, playing: false }), N3 = NB * 3, N4 = NB * 4;

  // ---- checkpoints ----
  const points = []; R.points = points;
  const SKIP = new Set(['e', 's', 'p0', 'q0', 'w0', 'w1', 'capes', 'caps', 'capT', 'woundS', 'player', 'loops', 'def', 'id', 'bodies0']);
  const plain = (o) => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null; };
  const copy = (v, d) => {
    if (v === null || typeof v !== 'object') return v; if (ArrayBuffer.isView(v)) return v.slice(); if (Array.isArray(v)) return d > 3 ? v : v.map((x) => copy(x, d + 1));
    if (!plain(v) || v.bodies || v.hp !== undefined || v.live || v.w !== undefined || d > 3) return v; // fighters, moves and the like are only pointed at
    const o = {}; for (const k in v) o[k] = k === 'target' || k === 't' && v[k] && v[k].bodies ? v[k] : copy(v[k], d + 1); return o;
  };
  const keep = (u) => { const o = {}; for (const k in u) if (!SKIP.has(k)) o[k] = k === 'target' || k === 'master' || k === 'guard' || k === 'weapon' || k === 'shield' || k === 'onto' || k === 'lastBy' || k === 'grabbed' ? u[k] : copy(u[k], 0); return o; };
  const give = (u, o) => {
    for (const k in u) if (!(k in o) && !SKIP.has(k)) delete u[k];
    for (const k in o) { const v = o[k], now = u[k]; if (ArrayBuffer.isView(v) && ArrayBuffer.isView(now) && now.length === v.length) now.set(v); else u[k] = k === 'target' || k === 'master' || k === 'guard' || k === 'weapon' || k === 'shield' || k === 'onto' || k === 'lastBy' || k === 'grabbed' ? v : copy(v, 0); }
  };
  R.save = () => {
    const s = { world: P.save(), tags: new Map(P.tags), t: W.time, tick: W.tick, mt: M.time, over: W.over, mode: W.mode, freeze: W.freeze, hooks: W.hooks.slice(), alive: W.alive.map((l) => l.slice()), units: W.units.map((u) => [u, keep(u), u.def]), things: W.things.map((t) => [t, copy({ ...t, body: undefined, def: undefined }, 0), t.body]), extra: {} };
    emit('save', s); return s;
  };
  R.load = (s) => {
    P.load(s.world); for (const q of S.list.slice()) { q.dead = true; emit('unshot', q, 'rewound'); } S.list.length = 0; for (const b of S.beams.slice()) emit('unbeam', b); S.beams.length = 0;
    const then = new Set(s.units.map((x) => x[0])), now = new Set(W.units), had = new Set(s.things.map((x) => x[0]));
    for (const u of W.units) if (!then.has(u)) { u.gone = true; emit('remove', u); } for (const t of W.things) if (!had.has(t)) { t.gone = true; emit('unthing', t); }
    P.tags.clear(); for (const [k, v] of s.tags) P.tags.set(k, v);
    W.time = s.t; W.tick = s.tick; M.time = s.mt; W.over = s.over; W.mode = s.mode; W.freeze = s.freeze; W.hooks = s.hooks.slice(); W.alive = s.alive.map((l) => l.slice()); const look = new Map(W.units.map((u) => [u, u.look2])), team = new Map(W.units.map((u) => [u, u.team]));
    W.units.length = 0; for (const [u, o, def] of s.units) { u.def = def; give(u, o); u.gone = false; u.capT = -1; u.woundS = -1; W.units.push(u); } const gone = W.things.slice(); W.things.length = 0; for (const [t, o, b] of s.things) { const was = t.gone; t.keepV = null; Object.assign(t, copy(o, 0), { body: b, def: t.def, gone: false }); W.things.push(t); if (was || !gone.includes(t)) emit('thing', t); }
    DW.ragdoll.read(W.units); W.readThings(); for (const u of W.units) if (!now.has(u)) emit('spawn', u); else { if (look.get(u) !== u.look2) { const l = u.look2; u.look2 = null; emit('look', u, l || u.def.look || u.def.id); u.look2 = l; } if (team.get(u) !== u.team) emit('defect', u); emit('place', u); }
    emit('load', s);
  };
  const STEP = 60, KEEP = 5;
  const wanted = () => W.alive[0].some((u) => u.def.rewinds) || W.alive[1].some((u) => u.def.rewinds);
  on('tick', () => { if (R.playing) return; if (R.on) film(); if (W.mode !== 'fight' || W.over || W.tick % STEP || !wanted()) return; points.push(R.save()); while (points.length > KEEP) points.shift(); });
  on('clear', () => { points.length = 0; film.n = 0; for (const f of R.film) if (f) f.t = -1; if (!R.playing) pending = []; }); on('fight', () => { points.length = 0; if (wanted()) points.push(R.save()); });
  R.can = (u) => (u.loops || 0) < (u.def.rewinds || 0) && points.length > 0 && W.time - points[0].t > 1.5;
  // everyone goes back, only he remembers
  R.rewind = (u) => {
    const s = points[0], n = (u.loops || 0) + 1, at = W.time, p = W.chest(u), run = () => { if (!points.includes(s)) return; try { R.load(s); } catch (e) { DW.slip(e, 'going back'); u.hp = Math.max(u.hp, u.maxHp * 0.7); u.loops = n; return; } points.length = 0; points.push(s); u.loops = n; u.hp = Math.max(u.hp, u.maxHp * 0.7); u.haste = (u.def.haste || 1) * (1 + 0.09 * n); u.agile = (u.def.agile || 1) + 0.35 * n; u.power = (u.def.power || 1) * (1 + 0.3 * n); u.st = {}; W.fx('rewound', { u, n, back: at - s.t }); };
    u.hp = 1; if (R.queued) return; R.queued = true; W.fx('rewind', { u, n, p, back: at - s.t }); R.after = run; // the world must not change in the middle of a step
  };
  const old = W.step; W.step = (dt) => { old(dt); if (R.after) { const f = R.after; R.after = null; R.queued = false; DW.attempt('going back', f); } };

  // ---- film ---- thirty pictures a second: every limb, what is still attached, loose things, shots, beams, and every effect with its moment
  const MAXF = 200, EX = 3, LEN = N3 + N4 + 8 + EX; let pending = []; const ev = (kind, o) => { if (!R.playing && R.on && W.mode === 'fight') pending.push([W.time, kind, o]); }; on('fx', ev);
  const flags = (u) => (u.dead ? 1 : 0) | (u.hidden && !u.revealed ? 2 : 0) | (u.mode === 'frozen' || u.st.ice > 0 ? 4 : 0) | (u.st.burn > 0 ? 8 : 0) | (u.armed[0] ? 16 : 0) | (u.armed[1] ? 32 : 0) | (u.away && u.away[0] ? 64 : 0) | (u.away && u.away[1] ? 128 : 0);
  const film = () => {
    if (W.tick % 2 || W.mode !== 'fight') return; const k = (film.n = (film.n || 0) + 1) % MAXF, f = R.film[k] || (R.film[k] = { t: -1, units: [], d: new Float32Array(0), ev: [], shots: [], beams: [], things: [], td: new Float32Array(0) }); const n = W.units.length; if (f.d.length < n * LEN) f.d = new Float32Array((n + 8) * LEN); f.t = W.time; f.units.length = 0; f.ev = pending; pending = [];
    for (let i = 0; i < n; i++) { const u = W.units[i], o = i * LEN, e = o + N3 + N4 + 8; f.units.push(u); f.d.set(u.p, o); f.d.set(u.q, o + N3); f.d.set(u.wrist[0], o + N3 + N4); f.d.set(u.wrist[1], o + N3 + N4 + 4); let m = 0; for (let b = 0; b < NB; b++) if (u.on[b]) m |= 1 << b; f.d[e] = m; f.d[e + 1] = u.wounds.length + 64 * flags(u); f.d[e + 2] = u.vanish || 0; }
    f.shots.length = 0; for (const s of S.list) f.shots.push([s, s.p[0], s.p[1], s.p[2]]); f.beams.length = 0; for (const b of S.beams) if (b.len) f.beams.push({ ...b, a: b.a.slice(), b: b.b.slice() });
    f.things.length = 0; for (const t of W.things) if (t.body && !t.fixed) f.things.push(t); if (f.td.length < f.things.length * 7) f.td = new Float32Array((f.things.length + 16) * 7); f.things.forEach((t, i) => { f.td.set(t.p, i * 7); f.td.set(t.q, i * 7 + 3); }); emit('film', f);
  };
  // the pictures between two moments, oldest first
  R.cut = (a, b) => R.film.filter((f) => f && f.t >= a && f.t <= b).sort((x, y) => x.t - y.t);
  // puts everyone and everything where it was at moment t. Returns the picture that is shown
  R.seen = new Set();
  R.show = (pics, t) => {
    let i = 0; while (i < pics.length - 2 && pics[i + 1].t <= t) i++; const A = pics[i], B = pics[Math.min(i + 1, pics.length - 1)], k = B.t > A.t ? Math.min(1, Math.max(0, (t - A.t) / (B.t - A.t))) : 0, at = new Map(B.units.map((u, j) => [u, j])); const here = new Set(A.units);
    for (let j = 0; j < A.units.length; j++) { const u = A.units[j], m = at.get(u); if (!u.p0 || u.gone) continue; const o = j * LEN, o2 = (m === undefined ? j : m) * LEN, D = m === undefined ? A.d : B.d; for (let x = 0; x < N3; x++) { u.p0[x] = A.d[o + x]; u.p[x] = D[o2 + x]; } for (let x = 0; x < N4; x++) { u.q0[x] = A.d[o + N3 + x]; u.q[x] = D[o2 + N3 + x]; } for (let h = 0; h < 2; h++) for (let x = 0; x < 4; x++) { u.w0[h][x] = A.d[o + N3 + N4 + h * 4 + x]; u.w1[h][x] = D[o2 + N3 + N4 + h * 4 + x]; }
      const e = o + N3 + N4 + 8, mask = A.d[e], w = A.d[e + 1] & 63, g = A.d[e + 1] >> 6, all = u.allWounds || u.wounds; for (let b = 0; b < NB; b++) u.on[b] = (mask >> b) & 1; if (u.wounds.length !== w || u.filmM !== mask) { u.allWounds = all; u.wounds = all.slice(0, w); u.filmM = mask; u.woundS = -1; } u.dead = !!(g & 1); u.hidden = !!(g & 2); u.revealed = false; u.mode = g & 4 ? 'frozen' : u.dead ? 'dead' : 'stand'; u.st.ice = g & 4 ? 1 : 0; u.st.burn = g & 8 ? 1 : 0; u.armed[0] = !!(g & 16); u.armed[1] = !!(g & 32); if (u.away) { u.away[0] = g & 64 ? 1 : 0; u.away[1] = g & 128 ? 1 : 0; } u.vanish = A.d[e + 2] + (D[o2 + N3 + N4 + 10] - A.d[e + 2]) * k; u.fade = 0; u.capT = -1; }
    for (const u of W.units) if (!here.has(u)) u.vanish = 1; // not born yet
    const tb = new Map(B.things.map((x, j) => [x, j])); R.seen.clear(); A.things.forEach((x, j) => { if (x.gone) return; R.seen.add(x); const m = tb.get(x), o = j * 7, o2 = (m === undefined ? j : m) * 7, D = m === undefined ? A.td : B.td; if (!x.p0) { x.p0 = x.p.slice(); x.q0 = x.q.slice(); } for (let c = 0; c < 3; c++) { x.p0[c] = A.td[o + c]; x.p[c] = D[o2 + c]; } for (let c = 0; c < 4; c++) { x.q0[c] = A.td[o + 3 + c]; x.q[c] = D[o2 + 3 + c]; } });
    const sb = new Map(B.shots.map((x) => [x[0], x])), shots = A.shots.map((x) => { const y = sb.get(x[0]) || x; return [x[0], x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k, x[3] + (y[3] - x[3]) * k]; }); emit('unfilm', A, B, k); return { k, pic: A, i, shots, beams: A.beams };
  };
  const KEEPS = ['mode', 'dead', 'hidden', 'revealed', 'fade', 'vanish'];
  R.keepNow = () => ({ units: W.units.map((u) => [u, u.p.slice(), u.q.slice(), u.w1 && u.w1.map((q) => q.slice()), u.on.slice(), u.wounds, u.armed.slice(), u.away && u.away.slice(), KEEPS.map((k) => u[k]), u.st.ice, u.st.burn, u.charK]), things: W.things.map((t) => [t, t.p.slice(), t.q.slice()]) });
  R.giveBack = (l) => { for (const [u, p, q, w, onn, wounds, armed, away, st, ice, burn, ch] of l.units) { if (u.gone) continue; u.p.set(p); u.q.set(q); if (u.p0) { u.p0.set(p); u.q0.set(q); } if (w && u.w1) for (let h = 0; h < 2; h++) for (let x = 0; x < 4; x++) u.w0[h][x] = u.w1[h][x] = w[h][x]; u.on.set(onn); u.wounds = wounds; u.allWounds = null; u.filmM = -1; u.armed[0] = armed[0]; u.armed[1] = armed[1]; if (away) { u.away[0] = away[0]; u.away[1] = away[1]; } KEEPS.forEach((k, i) => { u[k] = st[i]; }); u.st.ice = ice; u.st.burn = burn; u.charK = ch; u.woundS = -1; u.capT = -1; } for (const [t, p, q] of l.things) { if (t.gone) continue; for (let c = 0; c < 3; c++) t.p[c] = p[c]; for (let c = 0; c < 4; c++) t.q[c] = q[c]; if (t.p0) { V.copy(t.p0, p); Q.copy(t.q0, q); } } R.seen.clear(); emit('unfilmed'); };
})();
