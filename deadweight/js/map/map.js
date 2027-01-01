// Loads a map, rebuilds its solid parts for every new battle, and gives the map makers their tools.
'use strict';
(() => {
  const DW = globalThis.DW, T = globalThis.THREE, { V, Q, gfx: G, phys: P, world: W, shape: S, mapkit: K, breaks: B, nature: N, props: PR, on, clamp, lerp, rand, rng } = DW, { Geo } = S, { sin, cos, abs, min, max, PI, hypot, floor } = Math, TAU = PI * 2;
  const M = (DW.map = W.map = { id: null, solid: [], half: [36, 28], zone: [14, 7, 24] }); DW.MAPS = {}; DW.MAPORDER = [];
  // def: { name, text, sky, weather, half, zone, cam, top, view, wind, build(k) }
  DW.addMap = (id, def) => { def.id = id; DW.MAPS[id] = def; if (!def.hidden) DW.MAPORDER.push(id); };
  const WALL = (P.cat.WALL = 64n);

  // ---- tools for the makers ----
  const tools = (def) => {
    const st = new K.Batch(), leaves = N.leafBatch(), list = M.solid, k = { K, B, N, S, L: PR.look, P: PR, st, leaves, def };
    k.solid = (f) => list.push(f);
    k.add = (g, look, at) => st.add(g, look, at); // only to look at
    const sh = (k.shades = new S.Geo()); k.shade = (g) => sh.add(g); // never seen, but the sun does not get through
    const corners = (g) => { const s = new Map(); for (let i = 0; i < g.p.length; i += 3) s.set([0, 1, 2].map((c) => Math.round(g.p[i + c] * 200)).join(), [g.p[i], g.p[i + 1], g.p[i + 2]]); let l = [...s.values()]; if (l.length > 30) { const o = new Set(); for (let i = 0; i < 30; i++) { const y = 1 - (2 * (i + 0.5)) / 30, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [cos(a) * r, y, sin(a) * r]; let b = -1e9, q = null; for (const p of l) { const v = V.dot(p, d); if (v > b) { b = v; q = p; } } o.add(q); } l = [...o]; } return l; };
    k.corners = corners;
    // a block: [width, height, depth], standing on `at`. o: { ry, q, b: bevel, phys: false }
    k.box = (d, look, at, o = {}) => { const q = o.q || Q.yaw([], o.ry || 0), g = S.box(d[0], d[1], d[2], o.b === undefined ? 0.02 : o.b).move(0, o.mid ? 0 : d[1] / 2, 0); if (look) st.add(g, look, { p: at, q }); if (o.phys !== false) { const h = [d[0] / 2, d[1] / 2, d[2] / 2], c = o.mid ? at.slice() : V.add([], at, Q.rot([], q, [0, d[1] / 2, 0])); list.push(() => P.box(P.ground, h, { p: c, q, fric: 0.8 })); } return g; };
    // any shape that is solid as a whole (its convex outside)
    k.hull = (g, look, at = {}, o = {}) => { const q = at.q || [0, 0, 0, 1], s = at.s || 1, p = at.p || [0, 0, 0], pts = corners(o.hull || g).map((c) => { const w = Q.rot([], q, V.mul([], c, s)); return V.add(w, w, p); }); if (look) st.add(g, look, at); list.push(() => P.hull(P.ground, pts, { fric: o.fric || 0.8 })); };
    // boulders and stones
    k.stone = (r, sq = [1, 0.75, 0.9], rough = 0.22, seg = 14) => { const g = S.ball(r, r, r, seg, Math.round(seg * 0.64)), a = rand(99), f = (p, s) => DW.noise2(p[0] * s + a + p[1] * 1.7 * s, p[2] * s - a + p[1] * 1.3 * s); g.map((p) => { const n = V.norm([], p), k2 = 1 + (f(n, 1.3) - 0.5) * rough * 3 + (f(n, 3.1) - 0.5) * rough + (seg > 20 ? ((0.5 - abs(f(n, 4.3) * 2 - 1)) * 0.8 + (0.5 - abs(f(n, 9.7) * 2 - 1)) * 0.4) * rough : 0); return [n[0] * r * k2 * sq[0], n[1] * r * k2 * sq[1], n[2] * r * k2 * sq[2]]; }); return g; };
    k.rock = (at, r, look, o = {}) => { const g = k.stone(r, o.sq, o.rough); k.hull(g, { crease: 28, ...look, shift: rand(9) }, { p: at, q: Q.yaw([], rand(TAU)) }, o); };
    // scattered small stones around a place, without weight for the feet
    k.debris = (x, z, r, n, look, o = {}) => { for (let i = 0; i < n; i++) { const a = rand(TAU), d = Math.sqrt(Math.random()) * r, px = x + cos(a) * d, pz = z + sin(a) * d * (o.flat || 1), s = (o.s || 0.1) * (0.4 + Math.pow(Math.random(), 3) * 2.4), g = S.box(s * rand(1, 2), s * rand(0.7, 1.2), s * rand(0.8, 1.6), s * 0.25); st.add(g, { ...look, shift: rand(9), crease: 20 }, { p: [px, k.h(px, pz) + s * 0.2, pz], q: Q.norm([], [rand(-0.3, 0.3), rand(-1, 1), rand(-0.3, 0.3), 1]) }); } };
    // a strip of far hills or mountains. o: { r, h, y, seed, rough, look, n, hole: [angle, width, depth] }
    k.ridge = (o) => { const n = o.n || 180, g = S.grid(n, 5, (u, v) => { const a = u * TAU, c = cos(a) * (o.rough || 3), s = sin(a) * (o.rough || 3), q = o.seed || 0; let y = 0, am = 1, t = 0, f = 1; for (let i = 0; i < 6; i++) { const e = DW.noise2(c * f + q + i * 9, s * f - q); y += (o.sharp ? 1 - abs(e * 2 - 1) : e) * am; t += am; am *= 0.5; f *= 2.05; } y = Math.pow(y / t, o.pow || 1.5) * o.h * 1.6; if (o.hole) { const d = abs(DW.wrap(a - o.hole[0])) / o.hole[1]; y *= lerp(1 - o.hole[2], 1, clamp(d, 0, 1)); } const R = o.r * (1 + v * (o.deep || 0.25)) + (1 - v) * 0, h = Math.pow(v, 0.8) * y; return [cos(a) * R, (o.y || -8) + h + (v < 1 && v > 0 ? (DW.noise2(c * 9 + v * 7, s * 9) - 0.5) * o.h * 0.16 : 0), sin(a) * R]; }, true); g.flip(); st.add(g, { crease: 70, size: 7, cover: o.cover === undefined ? 0.5 : o.cover, ...o.look }); };
    k.h = def.h || (() => 0);
    // the ground to stand on. flat: one plain block below; otherwise hills from k.h
    k.ground = (o) => { const m = K.ground({ h: def.h, half: def.grid || def.half.map((v) => v + 10), ...o }); M.floor = m; M.mixTex = m.userData.tex[0]; M.area = o.area || 2 * max(...(def.grid || def.half.map((v) => v + 10))); if (o.phys !== false) { if (def.h) { const c = o.cell || 1, hf = (def.grid || def.half.map((v) => v + 10)).map((v) => floor(v / c) * c); list.push(K.hills(def.h, hf, c)); } else list.push(() => P.box(P.ground, [def.half[0] + 60, 2, def.half[1] + 60], { p: [0, -2, 0], fric: 0.85 })); } return m; };
    k.grass = (o) => N.grass({ h: k.h, area: M.area, mix: M.mixTex, ...o });
    k.tree = (o) => { const r = N.tree(st, leaves, o); list.push(() => P.capsule(P.ground, [o.at[0], o.at[1], o.at[2]], [o.at[0], o.at[1] + (o.h || 7) * 0.5, o.at[2]], (o.r || 0.34) * 1.05, { fric: 0.7 })); return r; };
    k.fir = (o) => { N.fir(st, leaves, o); if (o.phys !== false) list.push(() => P.capsule(P.ground, o.at, [o.at[0], o.at[1] + 3, o.at[2]], o.h * 0.025, { fric: 0.7 })); };
    k.flag = (x, z, o = {}) => { const y = k.h(x, z), h = o.h || 3.6, lean = o.lean || [rand(-0.12, 0.12), rand(-0.12, 0.12)], top = [x + lean[0] * h, y + h, z + lean[1] * h]; st.add(S.rope([[x, y - 0.3, z], top], 0.032, 7, { straight: true }), { ...PR.look.oldwood, cover: 0 }); const a = o.ry === undefined ? Math.atan2(N.wind.value[1], N.wind.value[0]) : o.ry, d = V.norm([], V.sub([], top, [x, y, z])); N.cloth({ p: V.adds([], top, d, -0.08), x: [cos(a), 0, sin(a)], y: [-d[0], -d[1], -d[2]], w: o.w || 1.5, hang: 'side', tear: 0.3, color: '#5d1513', ...o, h: o.fh || 1.1 }); };
    // walks around an oval in n steps and gives for each step its middle, its length and the turn that faces the centre. rx, rz: half widths
    k.oval = (rx, rz, n, f) => { const at = (t) => [sin(t) * rx, 0, cos(t) * rz]; for (let i = 0; i < n; i++) { const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU, a = at(t0), b = at(t1); f({ i, t: (t0 + t1) / 2, t0, t1, a, b, m: V.lerp([], a, b, 0.5), len: V.dist(a, b), ry: Math.atan2(b[2] - a[2], -(b[0] - a[0])) }); } };
    // a wall nobody sees, around an oval: nobody leaves, but arrows and the camera pass
    k.fence = (rx, rz, n = 28) => list.push(() => k.oval(rx, rz, n, (s) => P.box(P.ground, [s.len / 2 + 0.7, 60, 1.5], { p: [s.m[0] + sin(s.ry) * -1.5, 40, s.m[2] + cos(s.ry) * -1.5], q: Q.yaw([], s.ry), fric: 0.1, cat: WALL, mask: P.cat.UNIT | P.cat.PROP | P.cat.DEBRIS })));
    // a fire that burns as long as its lamp is on. o: { r: size, k: light, reach, c, smoke }
    k.fire = (p, o = {}) => { const lamp = o.lamp || K.lamp({ p: [p[0], p[1] + 0.5 * (o.r || 0.4) + 0.25, p[2]], c: o.c || [1, 0.52, 0.2], k: o.k || 26, r: o.reach || 13, flick: 0.3 }); K.fires.push({ p, r: o.r || 0.4, lamp, smoke: o.smoke === undefined ? 1 : o.smoke, c: o.look }); return lamp; };
    // wall with an arch in it, as an outline: [x, y] pairs; half width a of the opening, spring height s, total width w, height h
    k.archOutline = (w, h, a, s, o = {}) => { const pts = [[-w / 2, 0]]; const top = o.top || [[-w / 2, h], [w / 2, h]]; pts.push(...top, [w / 2, 0], [a, 0], [a, s]); const n = 9; for (let i = 1; i < n * 2; i++) { const t = i / (n * 2); if (o.round) pts.push([cos(t * PI) * a, s + sin(t * PI) * a]); else { const u = t < 0.5 ? t * 2 : (1 - t) * 2, x = t < 0.5 ? 1 : -1, an = u * 1.0472; pts.push([x * (-a + 2 * a * cos(an)), s + 2 * a * sin(an)]); } } pts.push([-a, s], [-a, 0]); return pts; };
    return k;
  };

  // ---- loading ----
  const later = []; let real = null;
  M.load = (id) => {
    const def = DW.MAPS[id]; if (!def) throw new Error('no map ' + id); if (M.id === id) { W.clear(); return; } K.u.uSurf.value = DW.surface.make(); M.id = null; B.props.length = B.pieces.length = B.groups.length = 0; W.clear(); K.clear(); M.solid = []; M.half = def.half; M.zone = def.zone || [14, 7, 24]; M.cam = def.cam || 60; M.room = def.room || null; M.top = def.top || 45; M.view = def.view; M.lands = null; M.rim = def.rim || null; W.abyss = def.abyss; M.def = def;
    if (def.dust) DW.magic.dust = def.dust; if (def.rock) DW.magic.rock = def.rock; real = Math.random; Math.random = rng ? rng(def.seed || 77) : real;
    try {
      N.wind.value.set(def.wind || [1, 0.3, 0.35, 1]); const l = hypot(N.wind.value[0], N.wind.value[1]) || 1; N.wind.value[0] /= l; N.wind.value[1] /= l; DW.sky.set(def.sky); DW.fx.relight(); B.open(); K.sunR = def.sunR || 52; K.sunAt = def.sunAt || [0, 0, 0]; K.sunBias = def.sunBias || 0.24; K.tick.push((t) => N.tick(t)); const k = tools(def); def.build(k);
      if (k.st.n) { const m = new T.Mesh(k.st.geo(), K.mat()); m.receiveShadow = true; m.matrixAutoUpdate = false; K.put(m, { sun: true }); M.stone = m; } if (k.shades.p.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(k.shades.p), 3)); g.setIndex(k.shades.i); const m = new T.Mesh(g, new T.MeshBasicMaterial()); m.visible = false; K.put(m, { sun: true }); } N.leaves(k.leaves, def.leaves || {}); N.cloths(); B.close();
      if (def.border !== false) { const [x, z] = def.half, t = 3, H = 40; M.solid.push(() => { for (const [c, h] of [[[x + t, H, 0], [t, H + 20, z + 9]], [[-x - t, H, 0], [t, H + 20, z + 9]], [[0, H, z + t], [x + 9, H + 20, t]], [[0, H, -z - t], [x + 9, H + 20, t]]]) P.box(P.ground, h, { p: c, fric: 0.1, cat: WALL, mask: P.cat.UNIT | P.cat.PROP | P.cat.DEBRIS }); }); }
    } finally { Math.random = real; } M.id = id; air = def.weather || null; DW.fx.weather(air, def.low === undefined ? 0 : def.low); W.clear(); K.sunDirty = K.sunNew = true; DW.emit('map', id); void later;
  };
  // the same place in another light
  let air = null; M.mood = (sky) => { const s = sky || M.def.sky, w = s.air || M.def.weather || null; if (w !== air) { air = w; DW.fx.weather(w, M.def.low === undefined ? 0 : M.def.low); } if (DW.sky.now === s) return; DW.sky.set(s); DW.fx.relight(); K.sunDirty = K.sunNew = true; };
  // every battle starts with a whole world
  on('clear', () => { if (!M.id) return; for (const f of M.solid) f(); B.reset(true); });
  on('tier', () => { if (!M.id) return; const id = M.id; M.id = null; M.retier = id; });
  // where the two sides stand at the start
  M.spot = (team, i, n, o = {}) => { const [x, z0, z1] = M.zone, cols = Math.max(1, Math.min(9, Math.ceil(Math.sqrt(n * 2.2)))), r = floor(i / cols), c = i % cols, last = Math.ceil(n / cols) - 1, inRow = r === last ? n - r * cols : cols, gap = Math.min((2 * x) / Math.max(1, cols - 1), o.gap || 1.9); return [(c - (inRow - 1) / 2) * gap + (r % 2 ? gap * 0.3 : 0), (team ? 1 : -1) * min(z1, z0 + r * (o.row || 1.9))]; };
  void Geo; void G; void abs;
})();
