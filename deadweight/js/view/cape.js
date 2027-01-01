// Cloaks, scarves, ribbons: sheets of cloth that hang from a fighter, blow in the wind and slide over the body instead of passing through it.
'use strict';
(() => {
  const DW = globalThis.DW, T = globalThis.THREE, { V, Q, body, army: A, clamp, segseg, gfx: G } = DW, { part: PI_, org: ORG } = body, MAX = 9000;
  const C = (DW.cape = { list: [], wind: [0.6, 0, 0.2], gust: 0, time: 0, quality: 1 });
  let mesh = null, pos, nor, col, surf, idx, geo; const q = [0, 0, 0, 1], t = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
  const setup = () => {
    geo = new T.BufferGeometry(); pos = new Float32Array(MAX * 3); nor = new Float32Array(MAX * 3); col = new Float32Array(MAX * 3); surf = new Float32Array(MAX * 3); idx = new Uint16Array(MAX * 7); for (const [n, arr, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aSurf', surf, 3]]) { const at = new T.BufferAttribute(arr, k); at.setUsage(T.DynamicDrawUsage); geo.setAttribute(n, at); } const ia = new T.BufferAttribute(idx, 1); ia.setUsage(T.DynamicDrawUsage); geo.setIndex(ia);
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.85, shadowSide: T.DoubleSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSurf; varying vec3 vSf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSf = aSurf;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSf;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSf.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSf.y; if (vSf.z > 0.) { float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (d < vSf.z) discard; }'); };
    mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; G.scene.add(mesh); C.mesh = mesh;
  };
  const lin = (c, team) => { if (c === 'team') return team; if (c === 'teamDark') return team.map((x) => x * 0.35); const k = new T.Color(c); return [k.r, k.g, k.b]; };

  // a cape is described in the costume: { part, top: [[x, y, z], ...] in tailor's pose, len, wide (width below), rows, col, inner, trim, rough, torn, stiff, heavy }
  C.add = (u) => {
    const suit = DW.costume(u.look2 || u.def.look || u.def.id), defs = suit.capes; if (!defs.length) return; if (!mesh) setup(); u.capes = defs.map((d) => {
      const n = d.top.length, m = d.rows || Math.max(4, Math.round(d.len / 0.13)), part = PI_[d.part || 'chest'], o = ORG[part], z = u.size, N = n * (m + 1), c = { u, d, n, m, part, p: new Float32Array(N * 3), o: new Float32Array(N * 3), s: new Float32Array(N * 3), rest: [], pins: d.top.map((v) => V.sub([], v, o)), z, first: true, pad: suit.pad || [0, 0] }, w0 = V.dist(d.top[0], d.top[n - 1]) || 0.01, out = d.out || [0, 0, -1]; c.w = d.wide || w0; c.row = (d.len * z) / m; c.colW = [];
      // rest widths: from the collar to the hem, each row a little wider
      for (let j = 0; j <= m; j++) { const k = j / m, l = []; for (let i = 0; i < n - 1; i++) l.push((DW.lerp(V.dist(d.top[i], d.top[i + 1]), c.w / (n - 1), d.fan ? k ** d.fan : k)) * z); c.colW.push(l); } c.len = new Float32Array(n).fill(0).map((_, i) => 1 - (d.torn ? d.torn * DW.h2(i * 7 + u.id, 3) : 0) + (d.curve ? d.curve * Math.sin((i / (n - 1)) * Math.PI) : 0)); c.team = u.def.tone || DW.stage.team[u.team]; c.cA = lin(d.col, c.team); c.cB = lin(d.inner === undefined ? d.col : d.inner, c.team); c.cT = d.trim === undefined ? c.cA : lin(d.trim, c.team); c.out = out;
      // how it hangs when nothing disturbs it, seen from the part that carries it
      c.home = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const v = c.pins[i], k = j / m, f = (i / (n - 1) - 0.5) * 2; c.home.push([v[0] + f * Math.max(0, c.w / 2 - Math.abs(v[0])) * k * 0.45, v[1] - (j * c.row) / z, v[2] + out[2] * (0.05 + 0.1 * k) * (j ? 1 : 0)]); }
      // its upper edge lies on the clothes, so the padding of the body under it must not reach further than that
      const P0 = body.P[part]; c.most = DW.combat.caps(u).map((k) => { if (k.i !== P0.b) return 9; let l = 9; const A = k.c.a, B2 = V.sub([], k.c.b, A), bb = V.dot(B2, B2) || 1e-9; for (const v of c.pins) { const w = V.sub([], V.add([], P0.pin, v), A), f = clamp(V.dot(w, B2) / bb, 0, 1); l = Math.min(l, Math.hypot(w[0] - B2[0] * f, w[1] - B2[1] * f, w[2] - B2[2] * f)); } return l * z; });
      const ix = []; for (let j = 0; j < m; j++) for (let i = 0; i < n - 1; i++) { const e = j * n + i; ix.push(e, e + 1, e + n + 1, e, e + n + 1, e + n); } c.ix = ix; C.list.push(c); return c;
    });
  };
  C.jump = (u) => { for (const c of C.list) if (c.u === u) c.first = true; }; // after a teleport the cloth starts afresh
  C.drop = (u) => { if (u.capes) { C.list = C.list.filter((c) => c.u !== u); u.capes = null; } }; C.clear = () => { C.list.length = 0; };
  const quatOf = (u, part) => { const P = body.P[part], k = P.b * 4; q[0] = u.q[k]; q[1] = u.q[k + 1]; q[2] = u.q[k + 2]; q[3] = u.q[k + 3]; return P; };
  const anchor = (c, v, res) => { const P = quatOf(c.u, c.part), k = P.b * 3, z = c.z; t[0] = P.pin[0] + v[0]; t[1] = P.pin[1] + v[1]; t[2] = P.pin[2] + v[2]; Q.rot(res, q, t); res[0] = c.u.p[k] + res[0] * z; res[1] = c.u.p[k + 1] + res[1] * z; res[2] = c.u.p[k + 2] + res[2] * z; return res; };
  // what the cloth slides over
  const SOLID = [body.PEL, body.BEL, body.CHE, body.THL, body.THR, body.CAL, body.CAR, body.UAL, body.UAR];
  C.step = (dt) => {
    C.time += dt; if (!C.list.length) return; const gust = 0.6 + 0.4 * Math.sin(C.time * 0.9) + 0.25 * Math.sin(C.time * 2.3 + 1);
    for (const c of C.list) {
      const u = c.u, { n, m, p, o, d, z } = c; if (!u.bodies || !u.bodies.length || u.held) continue; const N = n * (m + 1), g = -9.8 * dt * dt * (d.light ? 0.45 : 1), wx = C.wind[0] * gust, wz = C.wind[2] * gust, dr = d.light ? 0.965 : 0.975;
      if (c.first) { c.first = false; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const v = c.pins[i], e = (j * n + i) * 3, k = j / m, f = (i / (n - 1) - 0.5) * 2; anchor(c, [v[0] + f * (c.w / 2 - Math.abs(v[0])) * k * 0.8, v[1] - (j * c.row) / z, v[2] + c.out[2] * 0.12 * k], a); for (let x = 0; x < 3; x++) p[e + x] = o[e + x] = a[x]; } }
      for (let i = 0; i < n; i++) { anchor(c, c.pins[i], a); const e = i * 3; p[e] = o[e] = a[0]; p[e + 1] = o[e + 1] = a[1]; p[e + 2] = o[e + 2] = a[2]; }
      for (let j = 1; j <= m; j++) for (let i = 0; i < n; i++) { const e = (j * n + i) * 3, fl = Math.sin(C.time * 3.1 + j * 0.8 + i * 0.5 + u.id) * 0.35, x = p[e], y = p[e + 1], w = p[e + 2], k = dt * dt * (d.light ? 9 : 3.2) * (d.wind === undefined ? 1 : d.wind); p[e] += (x - o[e]) * dr + (wx + fl * 0.5) * k; p[e + 1] += (y - o[e + 1]) * dr + g + fl * 0.3 * k; p[e + 2] += (w - o[e + 2]) * dr + (wz + fl * 0.4) * k; o[e] = x; o[e + 1] = y; o[e + 2] = w; }
      // a cloak keeps to its wearer's back instead of slipping off to one side
      if (!d.light && u.mode === 'stand') for (let j = 1; j <= m; j++) { const f = 0.085 * (1 - j / (m + 1)) ** 1.4 + 0.004; for (let i = 0; i < n; i++) { const e = (j * n + i) * 3; anchor(c, c.home[j * n + i], a); p[e] += (a[0] - p[e]) * f; p[e + 1] += (a[1] - p[e + 1]) * f * 0.3; p[e + 2] += (a[2] - p[e + 2]) * f; } }
      const caps = DW.combat.caps(u), PAD = (i) => (i === body.PEL ? Math.max(0.05, c.pad[0] + 0.03) : i === body.BEL || i === body.CHE ? Math.max(0.035, c.pad[1] + 0.02) : 0.025) * z;
      for (let it = 0; it < 3; it++) {
        for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const e = (j * n + i) * 3; if (j < m) link(p, e, e + n * 3, c.row * c.len[i], j === 0 ? 1 : 0.5); if (i < n - 1 && j > 0) link(p, e, e + 3, c.colW[j][i], 0.5); if (j < m - 1) link2(p, e, e + n * 6, c.row * 1.5 * c.len[i], d.stiff || 0.15, j === 0); }
        // pushed out of the body, away towards the side it belongs to
        for (let kk = 0; kk < caps.length; kk++) { const k = caps[kk]; if (!SOLID.includes(k.i)) continue; const ax = k.a[0], ay = k.a[1], az = k.a[2], bx = k.b[0] - ax, by = k.b[1] - ay, bz = k.b[2] - az, bb = bx * bx + by * by + bz * bz || 1e-6, r = Math.min(k.r + PAD(k.i), c.most[kk]); for (let e = n * 3; e < N * 3; e += 3) { const px = p[e] - ax, py = p[e + 1] - ay, pz = p[e + 2] - az; let s = (px * bx + py * by + pz * bz) / bb; s = s < 0 ? 0 : s > 1 ? 1 : s; const dx = px - bx * s, dy = py - by * s, dz = pz - bz * s, l = dx * dx + dy * dy + dz * dz; if (l < r * r && l > 1e-9) { const q2 = Math.sqrt(l), f = (r - q2) / q2; p[e] += dx * f; p[e + 1] += dy * f; p[e + 2] += dz * f; o[e] += dx * f * 0.6 + (p[e] - o[e]) * 0.1; o[e + 2] += dz * f * 0.6 + (p[e + 2] - o[e + 2]) * 0.1; } } }
      }
      const fl = (u.gy || 0) + 0.02; for (let e = n * 3; e < N * 3; e += 3) if (p[e + 1] < fl) { p[e + 1] = fl; o[e] += (p[e] - o[e]) * 0.5; o[e + 2] += (p[e + 2] - o[e + 2]) * 0.5; }
      if (V.dist([p[0], p[1], p[2]], [p[(N - 1) * 3], p[(N - 1) * 3 + 1], p[(N - 1) * 3 + 2]]) > d.len * z * 4 + 2) c.first = true;
    }
  };
  const link = (p, a, b, l, k) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, f = (d - l) / d, g = k === 1 ? 0 : f * 0.5, h = k === 1 ? f : f * 0.5; p[a] += x * g; p[a + 1] += y * g; p[a + 2] += z * g; p[b] -= x * h; p[b + 1] -= y * h; p[b + 2] -= z * h; };
  const link2 = (p, a, b, l, k, pin) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (d > l) return; const f = ((d - l) / d) * k, g = pin ? 0 : f * 0.5, h = pin ? f : f * 0.5; p[a] += x * g; p[a + 1] += y * g; p[a + 2] += z * g; p[b] -= x * h; p[b + 1] -= y * h; p[b + 2] -= z * h; };
  C.warm = () => { if (!mesh) setup(); mesh.visible = true; geo.setDrawRange(0, 3); }; // one empty triangle
  // hands the cloth to the graphics card; both faces get their own points so the lining can have another colour
  C.write = () => {
    if (!mesh) return; let v = 0, x = 0; const nn = [];
    for (const c of C.list) { const { n, m, p, d } = c, N = n * (m + 1), e0 = c.u.e; if (!e0 || e0.hide || v + N * 2 > MAX) continue; const V0 = v; nn.length = N * 3; for (let k = 0; k < N * 3; k++) nn[k] = 0; for (let k = 0; k < c.ix.length; k += 3) { const i = c.ix[k] * 3, j = c.ix[k + 1] * 3, l = c.ix[k + 2] * 3, ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], wx = p[l] - p[i], wy = p[l + 1] - p[i + 1], wz = p[l + 2] - p[i + 2], X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx; for (const w of [i, j, l]) { nn[w] += X; nn[w + 1] += Y; nn[w + 2] += Z; } }
      const th = 0.004 * c.z, ro = d.rough || 0.88, gl = d.glow || 0, ds = Math.max(e0.ghost, e0.dissolve), bk = 1 - e0.char * 0.9, st = Math.max(0, -e0.ice), dull = (K) => (0.6 + 0.5 * Math.sqrt(0.3 * K[0] + 0.59 * K[1] + 0.11 * K[2])) * st; for (const s of [1, -1]) { const C0 = s > 0 ? c.cA : c.cB; for (let k = 0; k < N; k++) { const a3 = k * 3, l = Math.hypot(nn[a3], nn[a3 + 1], nn[a3 + 2]) || 1, j = Math.floor(k / n), i = k % n, edge = d.trim !== undefined && (j === m || i === 0 || i === n - 1), K = edge ? c.cT : C0, o = v * 3; pos[o] = p[a3] + (nn[a3] / l) * th * s; pos[o + 1] = p[a3 + 1] + (nn[a3 + 1] / l) * th * s; pos[o + 2] = p[a3 + 2] + (nn[a3 + 2] / l) * th * s; nor[o] = (nn[a3] / l) * s; nor[o + 1] = (nn[a3 + 1] / l) * s; nor[o + 2] = (nn[a3 + 2] / l) * s; const sk = bk * (1 - st), sg = st ? dull(K) : 0; col[o] = K[0] * sk + 0.34 * sg; col[o + 1] = K[1] * sk + 0.33 * sg; col[o + 2] = K[2] * sk + 0.31 * sg; surf[o] = ro; surf[o + 1] = gl * (1 - st); surf[o + 2] = ds; v++; } }
      for (const s of [0, 1]) { const o = V0 + s * N; for (let k = 0; k < c.ix.length; k += 3) { idx[x++] = o + c.ix[k]; if (s) { idx[x++] = o + c.ix[k + 2]; idx[x++] = o + c.ix[k + 1]; } else { idx[x++] = o + c.ix[k + 1]; idx[x++] = o + c.ix[k + 2]; } } } }
    geo.setDrawRange(0, x); mesh.visible = x > 0; for (const k of ['position', 'normal', 'color', 'aSurf']) { const at = geo.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, v * 3); at.needsUpdate = true; } geo.index.clearUpdateRanges(); geo.index.addUpdateRange(0, x); geo.index.needsUpdate = true;
  };
  void clamp; void segseg; void b; void A;
})();
