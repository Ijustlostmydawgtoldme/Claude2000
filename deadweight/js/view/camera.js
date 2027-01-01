// The eye: flying around freely, following a fighter, a film director who looks for the best action, shaking, slow motion, and a player for scenes.
'use strict';
(() => {
  const DW = globalThis.DW, { V, clamp, lerp, damp, smooth, rand, chance, pick, wrap, on, emit, noise2, world: W, phys: P, gfx: G, body } = DW, { sin, cos, tan, atan, atan2, asin, sqrt, hypot, abs, min, max, exp, PI } = Math, { CHE, HEA, PEL } = body;
  const C = (DW.cam = { mode: 'free', yaw: 0, pitch: -0.3, fov: 50, dist: 1, calm: false, k: 1, wish: { f: 0, r: 0, u: 0, fast: false }, unit: null, scene: null, sens: 1 });
  const SOLID = P.cat.WORLD | P.cat.PROP, UP = [0, 1, 0];
  const now = (C.now = { p: [0, 6, -18], to: [0, 1, 0], fov: 50, roll: 0, blur: 0, focus: 10 }); // what is shown, before shaking
  const free = { p: [0, 7, -20], t: [0, 7, -20], yaw: 0, pitch: -0.28, ty: 0, tp: -0.28 }; C.free = free;
  const dir = (yaw, pitch, o = []) => { const c = cos(pitch); o[0] = sin(yaw) * c; o[1] = sin(pitch); o[2] = cos(yaw) * c; return o; }; C.dir = dir;
  const at = (u, b, y = 0, o = [0, 0, 0]) => { const s = u.s || u, i = b * 3; o[0] = s.p[i]; o[1] = s.p[i + 1] + y * u.size; o[2] = s.p[i + 2]; return o; }; C.at = at;
  const floor = (C.floor = (x, z, y = 40) => { const M = DW.map; if (M && M.height) { const h = M.height(x, z, y); if (h !== null && h !== undefined) return h; } const g = W.ground(x, z, y + 1, 140); return g === null ? -50 : g; });

  // ---- time ---- the world runs slower while anyone asks for it
  const slows = []; C.slow = (k, t, out = 0.3) => slows.push({ k, t, out, age: 0 });
  C.time = (rdt) => { let k = 1; for (let i = slows.length - 1; i >= 0; i--) { const s = slows[i]; s.age += rdt; const e = s.age < s.t ? 1 : 1 - (s.age - s.t) / s.out; if (e <= 0) slows.splice(i, 1); else k = min(k, lerp(1, s.k, e * e * (3 - 2 * e))); } const s = C.scene && C.scene.now; if (s && s.slow !== undefined) { const q = typeof s.slow === 'function' ? s.slow(s.age / s.time, s.age) : s.slow; k = min(k, q); } return (C.k = k); };
  C.normal = () => { slows.length = 0; };

  // ---- shaking ----
  let trauma = 0, clock = 0; C.shake = (k) => { trauma = min(1.5, trauma + k); };
  on('shake', (p, k, r) => { const d = V.dist(p, now.p), R = r || 14 + 26 * k, f = clamp(1 - d / R, 0, 1); trauma = min(1.5, trauma + min(1.2, k) * f * sqrt(f)); });
  const nz = (i, f) => noise2(clock * f + i * 37.7, i * 11.3) * 2 - 1;

  // ---- is the view open? ---- 0 = perfect, more = something in between. A standing fighter hides everything from his feet to his head
  const ry = [0, 0, 0]; C.hidden = (p, q, ...skip) => { V.sub(ry, q, p); const L = V.len(ry); let s = 0; const h = P.ray(p, ry, SOLID); if (h && h.t < 0.93) s += 3; const g = floor(p[0], p[2], p[1] + 2); if (p[1] < g + 0.15) s += 4; for (const u of W.units) { if (skip.includes(u)) continue; const c = at(u, CHE), t = clamp(((c[0] - p[0]) * ry[0] + (c[1] - p[1]) * ry[1] + (c[2] - p[2]) * ry[2]) / (L * L), 0, 1), y = p[1] + ry[1] * t, d = hypot(p[0] + ry[0] * t - c[0], max(0, y - c[1] - 0.3 * u.size, u.dead ? c[1] - 0.3 - y : u.gy - y), p[2] + ry[2] * t - c[2]), r = 0.42 * u.size; if (t < 0.02 && d < r + 0.5) s += 2.5; else if (t < 0.88 && d < r) s += 1.1 * (1 - d / r) + 0.4; } return s; };
  // the best of several places to stand
  C.best = (list, q, ...skip) => { let b = list[0], low = 1e9; list.forEach((p, i) => { const s = C.hidden(p, q, ...skip) + i * 0.04 + (p.cost || 0); if (s < low) { low = s; b = p; } }); b.score = low; return b; };

  // ---- free flight ----
  C.turn = (dx, dy) => { const k = 0.0045 * C.sens; if (C.mode === 'follow') { C.oy -= dx * k; C.op = clamp(C.op - dy * k, -1.25, 0.6); C.idle = 0; return; } if (C.mode !== 'free') return; free.ty -= dx * k; free.tp = clamp(free.tp - dy * k, -1.52, 1.3); };
  C.pan = (dx, dy) => { if (C.mode !== 'free') return; const h = max(2, free.t[1] - floor(free.t[0], free.t[2], free.t[1])), k = 0.0016 * (h + 5) * C.sens, s = sin(free.ty), c = cos(free.ty); free.t[0] += (dx * c + dy * s) * k; free.t[2] += (-dx * s + dy * c) * k; };
  C.zoom = (k, d) => { if (C.mode === 'follow') { C.dist = clamp(C.dist * (1 - k * 0.12), 0.45, 3.2); return; } if (C.mode !== 'free') return; const v = d || dir(free.ty, free.tp), h = max(1.5, free.t[1] - floor(free.t[0], free.t[2], free.t[1])), s = k * (1 + h * 0.16); V.adds(free.t, free.t, v, s); };
  const inside = (p) => { const r = DW.map && DW.map.room; if (r) { p[0] = clamp(p[0], -r[0], r[0]); p[1] = min(p[1], r[1]); p[2] = clamp(p[2], -r[2], r[2]); if (r[3] && abs(p[0]) > r[3] && p[1] > r[4]) { if (abs(p[0]) - r[3] < p[1] - r[4]) p[0] = Math.sign(p[0]) * r[3]; else p[1] = r[4]; } } return p; }; C.inside = inside; // some places are a closed room: [half width, height, half length, half width of the high middle, height of the sides]
  C.limit = () => { const M = DW.map, R = (M && M.cam) || 70, T = (M && M.top) || 55, t = free.t, l = hypot(t[0], t[2]); if (l > R) { t[0] *= R / l; t[2] *= R / l; } inside(t); t[1] = clamp(t[1], floor(t[0], t[2], t[1] + 2) + 0.45, T); };
  const fly = (dt) => {
    const w = C.wish, h = max(1, free.t[1] - floor(free.t[0], free.t[2], free.t[1])), v = (5 + h * 0.55) * (w.fast ? 2.4 : 1) * dt, s = sin(free.ty), c = cos(free.ty), l = max(1, hypot(w.f, w.r)); free.t[0] += ((s * w.f - c * w.r) / l) * v; free.t[2] += ((c * w.f + s * w.r) / l) * v; free.t[1] += w.u * v * 0.75; C.limit();
    for (let i = 0; i < 3; i++) free.p[i] = damp(free.p[i], free.t[i], 9, dt); free.yaw = damp(free.yaw, free.ty, 16, dt); free.pitch = damp(free.pitch, free.tp, 16, dt); const d = dir(free.yaw, free.pitch); V.copy(now.p, free.p); V.adds(now.to, free.p, d, 10); now.fov = damp(now.fov, 50, 8, dt); now.blur = 0; now.roll = 0;
  };
  // puts the free camera at a place, looking at a point
  C.put = (p, q, snap = true) => { const d = V.norm([], V.sub([], q, p)); V.copy(free.t, p); free.ty = atan2(d[0], d[2]); free.tp = asin(clamp(d[1], -1, 1)); free.ty = free.yaw + wrap(free.ty - free.yaw); if (snap) { V.copy(free.p, p); free.yaw = free.ty; free.pitch = free.tp; } };
  C.home = (team = 0) => { const M = DW.map, a = M && M.view; if (a) C.put(a[0], a[1]); else C.put([0, 9, team ? 24 : -24], [0, 0.5, 0]); };

  // ---- following one fighter ----
  const fp = [0, 0, 0]; let arm = 4; C.oy = 0; C.op = -0.2; C.idle = 0;
  C.follow = (u, o = {}) => { C.mode = 'follow'; C.unit = u; C.auto = o.auto !== false; C.oy = o.yaw === undefined ? u.h : o.yaw; C.op = o.pitch === undefined ? -0.16 : o.pitch; C.dist = o.dist || 1; C.idle = 0; C.lost = 0; if (!o.soft) { at(u, CHE, 0.25, fp); arm = 4; } emit('camera', 'follow'); };
  const chase = (dt) => {
    const u = C.unit; if (!u || u.gone) { C.toFree(); return; } if (u.dead) { C.lost += dt; if (C.lost > 3.2) { emit('lost', u); if (C.unit === u) C.toFree(); return; } } const z = u.size, q = at(u, u.dead ? PEL : CHE, 0.3); for (let i = 0; i < 3; i++) fp[i] = damp(fp[i], q[i], i === 1 ? 7 : 13, dt); C.idle += dt;
    if (C.auto && !C.control && C.idle > 2.2 && u.spd > 1) C.oy += wrap(u.h - C.oy) * (1 - exp(-1.1 * dt)); const d = dir(C.oy, C.op), side = (C.control ? 0.42 : 0.28) * z, s = [-cos(C.oy), 0, sin(C.oy)], L = (C.control ? 3.3 : 3.9) * z ** 0.92 * C.dist, a = V.adds([], fp, s, side), b = V.adds([], a, d, -L), h = P.ray(a, V.sub([], b, a), SOLID), e = h ? max(0.5, h.t * L - 0.25) : L; arm = e < arm ? damp(arm, e, 22, dt) : damp(arm, e, 4, dt); V.adds(now.p, a, d, -arm); const g = floor(now.p[0], now.p[2], now.p[1] + 1.5) + 0.25; if (now.p[1] < g) now.p[1] = g; V.adds(now.to, a, d, 8); now.fov = damp(now.fov, 56, 6, dt); now.blur = 0; now.roll = 0;
  };
  C.toFree = () => { const d = V.norm([], V.sub([], now.to, now.p)); C.mode = 'free'; C.unit = null; C.control = null; V.copy(free.t, now.p); V.copy(free.p, now.p); free.yaw = free.ty = atan2(d[0], d[2]); free.pitch = free.tp = asin(clamp(d[1], -1, 1)); emit('camera', 'free'); };

  // ---- the director ---- looks where something is happening and films it like a fight scene
  const D = { u: null, t: null, age: 0, len: 0, kind: '', n: 0, f: [0, 0, 0], a: 0, r: 5, y: 1, side: 1, bad: 0, look: 0 };
  on('fx', (k, o) => { const add = (u, x) => { if (u && u.p) u.heat = min(12, (u.heat || 0) + x); }; if (k === 'hit') { add(o.by, (o.share || 0) * 2.4 + 0.1); add(o.t, (o.share || 0) * 1.2); } else if (k === 'ult') add(o.u, 4); else if (k === 'die') { add(o.by, 1.4); add(o.t, 0.8); } else if (k === 'sever') add(o.t, 1.5); else if (k === 'boom') add(o.by, 0.5); });
  const middle = () => { const m = [0, 0, 0]; let n = 0; for (const l of W.alive) for (const u of l) { const w = u.target && u.near < 4 ? 3 : 1; m[0] += u.p[0] * w; m[1] += u.p[1] * w; m[2] += u.p[2] * w; n += w; } return n ? V.mul(m, m, 1 / n) : m; }; C.middle = middle;
  const spread = (m) => { let s = 0, n = 0; for (const l of W.alive) for (const u of l) { s += hypot(u.p[0] - m[0], u.p[2] - m[2]); n++; } return n ? s / n : 6; };
  const cutTo = () => {
    D.age = 0; D.bad = 0; D.n++; const all = W.alive[0].concat(W.alive[1]).filter((u) => !(u.hidden && !u.revealed)); const old = D.u; if (!all.length) { D.kind = 'high'; D.u = null; D.len = 9; } else {
      const busy = all.some((u) => u.near < 3.5); let u = null, top = -1; for (const x of all) { const s = ((x.heat || 0) + 0.25 + 0.06 * sqrt(x.def.cost || 100) ** 0.9 + (x.near < 3 ? 1 : 0)) * rand(0.6, 1.25) * (x === old ? 0.45 : 1); if (s > top) { top = s; u = x; } } D.u = u; D.t = u.target && !u.target.gone ? u.target : null;
      D.kind = D.n === 1 ? 'wide' : !busy ? pick(['run', 'run', 'wide', 'low']) : D.n % 5 === 0 ? pick(['high', 'wide']) : pick(u.size > 1.9 ? ['low', 'low', 'giant', 'side'] : u.def.shoot && u.near > 5 ? ['shoulder', 'side', 'low'] : ['side', 'side', 'shoulder', 'low', 'round']); D.len = D.kind === 'wide' || D.kind === 'high' ? rand(3.2, 4.6) : rand(3, 5.6); }
    const m = middle(), u = D.u, t = D.t, f = D.f; if (D.kind === 'wide' || D.kind === 'high' || !u) { V.copy(f, m); const R = spread(m), M = DW.map, hi = D.kind === 'high'; D.r = min(M && M.cam ? M.cam * 0.85 : 60, hi ? 7 + R * 1.2 : 10 + R * 1.7); D.y = hi ? 5 + R * 0.7 : 1.7 + R * 0.16; const L = []; for (let i = 0; i < 8; i++) { const a = D.a + i * 0.785, p = [m[0] + sin(a) * D.r, 0, m[2] + cos(a) * D.r]; p[1] = floor(p[0], p[2], m[1] + 20) + D.y; p.a = a; L.push(p); } D.a = C.best(L, [m[0], m[1] + 0.3, m[2]]).a; D.side = chance(0.5) ? 1 : -1; } else {
      const z = max(u.size, t && u.near < 8 ? (t.size < u.size * 2 ? t.size : t.size * 0.55) : 0), c = at(u, CHE), q = t && u.near < 7 ? at(t, CHE) : V.adds([], c, dir(u.h, 0), 1.5), d = atan2(q[0] - c[0], q[2] - c[2]), pair = D.kind === 'side' || D.kind === 'round'; V.lerp(f, c, q, pair ? 0.5 : 0.12); const L = [], put = (a, r, y) => { const p = [f[0] + sin(a) * r, f[1] + y, f[2] + cos(a) * r]; p[1] = max(p[1], floor(p[0], p[2], f[1] + 2) + 0.22); p.a = a - d; p.r = r; p.y = p[1] - f[1]; L.push(p); }, far = (2.7 + min(3, u.near * 0.45)) * z;
      for (const s of chance(0.5) ? [1, -1] : [-1, 1]) { if (pair) for (const a of [1.57, 1.2, 1.95, 0.8]) put(d + a * s, far, rand(-0.25, 0.35) * z); else if (D.kind === 'shoulder') for (const a of [2.75, 2.5, 2.95]) put(d + a * s, 2.3 * z, 0.5 * z); else if (D.kind === 'giant') for (const a of [0.5, 1, 1.6, 2.2]) put(d + a * s, 3.6 * z, -0.75 * z); else if (D.kind === 'run') for (const a of [0.9, 1.3, 0.5]) put(d + a * s, 3.1 * z, -0.1 * z); else for (const a of [0.55, 0.95, 1.5]) put(d + a * s, 2.5 * z, -0.85 * z); }
      const b = C.best(L, c, u, t); D.a = b.a; D.r = b.r; D.y = b.y; D.h = d; D.side = b.a > 0 ? 1 : -1; if (b.score > 2.2 && D.n > 1) { D.kind = 'high'; D.u = null; V.copy(f, m); const R = spread(m); D.r = 7 + R * 1.2; D.y = 4.5 + R * 0.7; D.a = rand(0, 6.28); } } D.snap = true; emit('camera', 'cut');
  };
  const direct = (dt) => {
    D.age += dt; const u = D.u; if (u) { if (u.dead || u.gone) D.bad += dt; D.look -= dt; if (D.look <= 0) { D.look = 0.3; if (!u.gone && D.age > 1 && C.hidden(now.p, at(u, CHE), u, D.t) > 1.9) D.bad += 0.45; if (D.age > 2.6) for (const l of W.alive) for (const x of l) if (x !== u && (x.heat || 0) > 3.2 && x.heat > 2.4 * (u.heat || 0.4)) D.bad += 2; } } if (!D.kind || D.age > D.len || D.bad > 1.35) cutTo();
    const f = D.f, v = D.u; let q; if (!v || D.kind === 'wide' || D.kind === 'high') { q = middle(); q[1] += 0.4; D.a += dt * 0.055 * D.side; D.r *= 1 - dt * 0.02; } else { if (v.gone) return; const c = at(v, v.dead ? PEL : CHE), t = D.t; if (t && !t.gone && (D.kind === 'side' || D.kind === 'round') && V.dist(c, at(t, CHE)) < 8 * v.size) q = V.lerp([], c, at(t, t.dead ? PEL : CHE), 0.5); else if (t && !t.gone && D.kind === 'shoulder') q = V.lerp([], c, at(t, CHE), 0.12); else q = c; if (D.kind === 'round') D.a += dt * 0.28 * D.side; else D.a += dt * 0.045 * D.side; D.r *= 1 - dt * (D.kind === 'low' || D.kind === 'giant' ? 0.05 : 0.025); }
    if (D.snap) V.copy(f, q); else for (let i = 0; i < 3; i++) f[i] = damp(f[i], q[i], D.kind === 'run' ? 9 : 4.5, dt); const big = !v || D.kind === 'wide' || D.kind === 'high', a = big ? D.a : D.h + D.a; const p = [f[0] + sin(a) * D.r, f[1] + D.y, f[2] + cos(a) * D.r], g = floor(p[0], p[2], big ? f[1] + 20 : f[1] + 2.5); p[1] = max(p[1], g + (big ? 1 : 0.2)); const r = V.sub([], p, f), rl = max(0.5, V.len(r)), h = P.ray(f, r, SOLID); if (h && h.t > 0.12) { if (h.t < 0.45 && !D.snap) D.bad += dt * 2.5; V.adds(p, f, r, max(0.12, h.t - 0.35 / rl)); } if (D.snap) V.copy(now.p, p); else for (let i = 0; i < 3; i++) now.p[i] = damp(now.p[i], p[i], 7, dt);
    let to = f; if (D.kind === 'shoulder' && D.t && !D.t.gone) { const t = at(D.t, CHE); to = V.lerp([], f, t, 0.7); } if (D.snap || !D.to) D.to = to.slice(); else for (let i = 0; i < 3; i++) D.to[i] = damp(D.to[i], to[i], 8, dt); V.copy(now.to, D.to); now.fov = big ? 42 : D.kind === 'shoulder' ? 44 : D.kind === 'giant' ? 52 : 38; now.focus = V.dist(now.p, v && !v.gone ? at(v, CHE) : f); now.blur = big ? 0.12 : 0.5; now.roll = 0; now.hand = 1; D.snap = false;
  };
  C.director = () => { C.mode = 'director'; C.unit = null; C.control = null; D.n = 0; D.kind = ''; D.a = rand(0, 6.28); emit('camera', 'director'); };
  on('tick', (dt) => { for (const u of W.units) if (u.heat) u.heat *= 1 - dt * 0.5; });

  // ---- scenes ---- a list of shots: { time, at(k, t, dt) fills C.now, slow, blur, bars, begin(), stay() -> false ends it early }
  C.play = (shots, o = {}) => { if (C.scene) C.stop(true); const keep = { ...now, p: now.p.slice(), to: now.to.slice() }; C.scene = { shots: shots.slice(), o, keep, age: 0, now: null }; next(); emit('scene', C.scene); return C.scene; };
  const next = () => { const s = C.scene, t = DW.attempt; if (!s) return; if (s.now && s.now.end) t('shot end', s.now.end); const n = s.shots.shift(); if (C.scene !== s) return; if (!n) { C.stop(); return; } s.now = n; n.age = 0; now.roll = 0; now.hand = n.hand === undefined ? 1 : n.hand; now.blur = n.blur || 0; now.fov = n.fov || 40; if (n.begin) t('shot begin', n.begin); if (C.scene === s && n.at) t('shot', n.at, 0, 0, 0); emit('camera', 'cut'); };
  C.stop = (quiet) => { const s = C.scene; if (!s) return; C.scene = null; if (s.now && s.now.end) DW.attempt('shot end', s.now.end, true); if (s.o.back !== false) { V.copy(now.p, s.keep.p); V.copy(now.to, s.keep.to); now.fov = s.keep.fov; } now.blur = 0; now.roll = 0; D.snap = true; emit('camera', 'cut'); emit('scened', s); if (s.o.done && !quiet) DW.attempt('scene end', s.o.done); else if (s.o.drop && quiet) DW.attempt('scene end', s.o.drop); };
  C.skip = () => { const s = C.scene; if (!s || s.o.fixed) return false; if (s.age < 0.15) return true; s.skipped = true; C.stop(); return true; };
  const act = (rdt) => { const s = C.scene, n = s.now; s.age += rdt; if (!n) { next(); return; } n.age += rdt; try { if (n.stay && n.stay(n.age) === false) { next(); return; } if (n.at) n.at(clamp(n.age / n.time, 0, 1), n.age, rdt); } catch (e) { DW.slip(e, 'scene ' + (s.o.name || '')); if (C.scene === s) next(); return; } if (n.age >= n.time && C.scene === s && s.now === n) next(); };
  // a shot that glides from one place to another
  C.glide = (a, b, o = {}) => ({ time: 2.5, fov: 40, ...o, at: (k, t) => { const e = o.ease === 0 ? k : smooth(0, 1, k); V.lerp(now.p, a.p, b.p, e); V.lerp(now.to, a.to, b.to, e); now.fov = lerp(a.fov || o.fov || 40, b.fov || o.fov || 40, e); now.focus = o.focus ? V.dist(now.p, typeof o.focus === 'function' ? o.focus() : o.focus) : V.dist(now.p, now.to); if (o.also) o.also(k, t); } });

  // ---- one picture ----
  const camP = [0, 0, 0], camT = [0, 0, 0]; let bars = 0, blur = 0;
  C.update = (rdt, dt) => {
    clock += rdt * (0.35 + 0.65 * min(1, C.k)); if (C.scene) act(rdt); else { now.hand = 0; if (C.mode === 'follow') chase(rdt); else if (C.mode === 'director') direct(rdt * (0.4 + 0.6 * C.k)); else fly(rdt); } inside(now.p);
    trauma = max(0, trauma - rdt * (1.25 + trauma)); const q = trauma * trauma * (C.calm ? 0.2 : 1), hand = now.hand ? 0.0032 : 0; V.copy(camP, now.p); V.sub(camT, now.to, now.p); let L = V.len(camT); if (L < 1e-4) { camT[2] = 1; L = 1; } V.mul(camT, camT, 1 / L); const yaw = atan2(camT[0], camT[2]) + q * 0.03 * nz(1, 13) + hand * nz(4, 0.55), pitch = asin(clamp(camT[1], -1, 1)) + q * 0.026 * nz(2, 14) + hand * nz(5, 0.47), roll = now.roll + q * 0.035 * nz(3, 11) + hand * 0.6 * nz(6, 0.4); dir(yaw, pitch, camT); camP[0] += q * 0.07 * nz(7, 12); camP[1] += q * 0.07 * nz(8, 12); camP[2] += q * 0.07 * nz(9, 12);
    const cam = G.cam, asp = cam.aspect || 1.6; let f = (now.fov * PI) / 180; if (asp < 1.25) f = 2 * atan(tan(f / 2) * min(1.75, 1.25 / asp)); const deg = (f * 180) / PI; if (abs(cam.fov - deg) > 0.01) { cam.fov = deg; cam.updateProjectionMatrix(); } cam.position.set(camP[0], camP[1], camP[2]); cam.up.set(-sin(roll) * -cos(yaw), cos(roll), -sin(roll) * sin(yaw)); cam.lookAt(camP[0] + camT[0], camP[1] + camT[1], camP[2] + camT[2]); cam.updateMatrixWorld();
    const s = C.scene, want = s && (s.now ? s.now.bars !== 0 : true) ? 0.115 : C.mode === 'director' && !C.scene ? 0.085 : 0; bars = damp(bars, want, 9, rdt); if (bars < 0.0005) bars = 0; G.fx.bars = C.noBars ? 0 : bars; blur = damp(blur, now.blur, 12, rdt); G.fx.blur = G.q && G.q.dof === false ? 0 : blur; G.fx.focus = now.focus;
  };

  // ---- from the screen into the world ---- x, y in -1..1
  C.ray = (x, y) => { const c = G.cam, t = tan((c.fov * PI) / 360), e = c.matrixWorld.elements, a = x * t * c.aspect, b = y * t, d = [e[0] * a + e[4] * b - e[8], e[1] * a + e[5] * b - e[9], e[2] * a + e[6] * b - e[10]]; return { p: [c.position.x, c.position.y, c.position.z], d: V.norm(d, d) }; };
  C.ground = (x, y, mask = P.cat.WORLD) => { const r = C.ray(x, y), h = P.ray(r.p, V.mul([], r.d, 260), mask); return h ? { p: h.p.slice(), n: h.n.slice() } : null; };
  C.pick = (x, y, wide = 1) => { const r = C.ray(x, y); let b = null, low = 1e9; for (const u of W.units) { if (!u.s) continue; for (const i of [HEA, CHE, PEL, body.THL, body.THR, body.CAL, body.CAR]) { const q = V.sub([], at(u, i), r.p), t = V.dot(q, r.d); if (t < 0.2) continue; const d = sqrt(max(0, V.dot(q, q) - t * t)), R = (0.24 * u.size + t * 0.008) * wide; if (d < R && t + d * 2 < low) { low = t + d * 2; b = u; } } } return b; };
  C.screen = (p) => { const v = new THREE.Vector3(p[0], p[1], p[2]).project(G.cam); return { x: v.x, y: v.y, ok: v.z < 1 && v.z > -1 }; };
  on('clear', () => { if (C.scene) C.stop(true); C.normal(); trauma = 0; if (C.mode !== 'free') C.toFree(); });
})();
