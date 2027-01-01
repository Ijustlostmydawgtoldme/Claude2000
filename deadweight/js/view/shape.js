// A small geometry kit: simple solids, cutting with planes, smooth or hard edges. Everything the game draws that is not the GLB is built with it.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, clamp, lerp } = DW, { PI, sin, cos, sqrt, abs, min, max, hypot } = Math, TAU = PI * 2;

  // p: points [x, y, z, ...], i: triangles, n: normals (optional until finish)
  class Geo {
    constructor(p = [], i = [], n = null) { this.p = p; this.i = i; this.n = n; }
    clone() { return new Geo(Array.from(this.p), Array.from(this.i), this.n && Array.from(this.n)); }
    map(f) { const p = this.p, v = [0, 0, 0]; for (let k = 0; k < p.length; k += 3) { v[0] = p[k]; v[1] = p[k + 1]; v[2] = p[k + 2]; const r = f(v, k / 3) || v; p[k] = r[0]; p[k + 1] = r[1]; p[k + 2] = r[2]; } this.n = null; return this; }
    move(x, y, z) { const p = this.p; for (let k = 0; k < p.length; k += 3) { p[k] += x; p[k + 1] += y; p[k + 2] += z; } return this; }
    at(v) { return this.move(v[0], v[1], v[2]); }
    scale(x, y = x, z = x) { const p = this.p; for (let k = 0; k < p.length; k += 3) { p[k] *= x; p[k + 1] *= y; p[k + 2] *= z; } if (x * y * z < 0) this.flip(); if (this.n) { const n = this.n; for (let k = 0; k < n.length; k += 3) { const a = n[k] / x, b = n[k + 1] / y, c = n[k + 2] / z, l = hypot(a, b, c) || 1; n[k] = a / l; n[k + 1] = b / l; n[k + 2] = c / l; } if (x * y * z < 0) for (let k = 0; k < n.length; k++) n[k] = -n[k] * -1; } return this; }
    rot(q) { for (const a of [this.p, this.n]) if (a) for (let k = 0; k < a.length; k += 3) { const r = Q.rot([0, 0, 0], q, [a[k], a[k + 1], a[k + 2]]); a[k] = r[0]; a[k + 1] = r[1]; a[k + 2] = r[2]; } return this; }
    rx(a) { return this.rot(Q.axis([], 1, 0, 0, a)); } ry(a) { return this.rot(Q.axis([], 0, 1, 0, a)); } rz(a) { return this.rot(Q.axis([], 0, 0, 1, a)); }
    // turns the y axis of the shape to point along d
    aim(d, twist = 0) { if (twist) this.ry(twist); return this.rot(Q.between([], [0, 1, 0], V.norm([], d))); }
    flip() { const i = this.i; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } if (this.n) for (let k = 0; k < this.n.length; k++) this.n[k] = -this.n[k]; return this; }
    add(...gs) { for (const g of gs) { if (!g) continue; const o = this.p.length / 3; if (this.n && g.n) for (const v of g.n) this.n.push(v); else this.n = null; for (const v of g.p) this.p.push(v); for (const v of g.i) this.i.push(v + o); } return this; }
    mirror() { const g = this.clone(); for (let k = 0; k < g.p.length; k += 3) g.p[k] = -g.p[k]; if (g.n) for (let k = 0; k < g.n.length; k += 3) g.n[k] = -g.n[k]; const n = g.n; g.n = null; g.flip(); g.n = n; return g; }
    both() { return this.add(this.mirror()); } // adds its mirror image
    box() { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], p = this.p; for (let k = 0; k < p.length; k++) { const c = k % 3; if (p[k] < a[c]) a[c] = p[k]; if (p[k] > b[c]) b[c] = p[k]; } return [a, b]; }
    get tris() { return this.i.length / 3; }

    // ---- cutting ---- planes are [nx, ny, nz, d]: a point counts as inside when n·p <= d
    split(pl) { // returns [inside, outside]; new points are added exactly on the plane
      const A = new Geo([], [], this.n ? [] : null), B = new Geo([], [], this.n ? [] : null), { p, i, n } = this, mA = new Map(), mB = new Map(), D = (v) => p[v * 3] * pl[0] + p[v * 3 + 1] * pl[1] + p[v * 3 + 2] * pl[2] - pl[3], E = 1e-7;
      const put = (G, M, v) => { let o = M.get(v); if (o === undefined) { o = G.p.length / 3; G.p.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); if (n) G.n.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]); M.set(v, o); } return o; };
      const mid = (G, M, a, b, da, db) => { const key = a < b ? a * 1e7 + b : b * 1e7 + a, k = 'e' + key; let o = M.get(k); if (o === undefined) { const t = da / (da - db); o = G.p.length / 3; for (let c = 0; c < 3; c++) G.p.push(lerp(p[a * 3 + c], p[b * 3 + c], t)); if (n) { const x = lerp(n[a * 3], n[b * 3], t), y = lerp(n[a * 3 + 1], n[b * 3 + 1], t), z = lerp(n[a * 3 + 2], n[b * 3 + 2], t), l = hypot(x, y, z) || 1; G.n.push(x / l, y / l, z / l); } M.set(k, o); } return o; };
      for (let k = 0; k < i.length; k += 3) {
        const t = [i[k], i[k + 1], i[k + 2]], d = t.map(D); if (d[0] <= E && d[1] <= E && d[2] <= E) { A.i.push(put(A, mA, t[0]), put(A, mA, t[1]), put(A, mA, t[2])); continue; } if (d[0] >= -E && d[1] >= -E && d[2] >= -E) { B.i.push(put(B, mB, t[0]), put(B, mB, t[1]), put(B, mB, t[2])); continue; }
        for (const [G, M, s] of [[A, mA, 1], [B, mB, -1]]) { const poly = []; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], da = d[e] * s, db = d[(e + 1) % 3] * s; if (da <= 0) poly.push(put(G, M, a)); if ((da < 0 && db > 0) || (da > 0 && db < 0)) poly.push(mid(G, M, a, b, da, db)); } for (let e = 2; e < poly.length; e++) G.i.push(poly[0], poly[e - 1], poly[e]); }
      } return [A, B];
    }
    keep(...pls) { let g = this; for (const pl of pls) g = g.split(pl)[0]; return g; } // what lies inside all planes
    cut(...pls) { let inside = this, out = new Geo([], [], this.n ? [] : null); for (const pl of pls) { const [a, b] = inside.split(pl); out.add(b); inside = a; } return out; } // removes what lies inside all planes

    // moves the surface outward along its normals; needs normals
    puff(d) { const { p, n } = this; for (let k = 0; k < p.length; k += 3) { const o = typeof d === 'function' ? d([p[k], p[k + 1], p[k + 2]], [n[k], n[k + 1], n[k + 2]]) : d; p[k] += n[k] * o; p[k + 1] += n[k + 1] * o; p[k + 2] += n[k + 2] * o; } return this; }
    // open edges as loops of point indices (points at the same place count as one)
    rims() { const { i, p } = this, id = this.weld(), e = new Map(); for (let k = 0; k < i.length; k += 3) for (let c = 0; c < 3; c++) { const a = id[i[k + c]], b = id[i[k + ((c + 1) % 3)]]; if (a === b) continue; const r = b + '_' + a; if (e.has(r)) e.delete(r); else e.set(a + '_' + b, [a, b]); } return [...e.values()]; }
    weld(tol = 1e-5) { const m = new Map(), { p } = this, out = new Int32Array(p.length / 3); for (let v = 0; v < out.length; v++) { const k = Math.round(p[v * 3] / tol) + ',' + Math.round(p[v * 3 + 1] / tol) + ',' + Math.round(p[v * 3 + 2] / tol); const o = m.get(k); if (o === undefined) { m.set(k, v); out[v] = v; } else out[v] = o; } return out; }
    // gives an open surface a thickness at its edges: a strip from the edge inward along -normal
    hem(t) { const { p, n } = this, e = this.rims(), g = new Geo([], [], []); for (const [a, b] of e) { const A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]], B = [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]], A2 = [A[0] - n[a * 3] * t, A[1] - n[a * 3 + 1] * t, A[2] - n[a * 3 + 2] * t], B2 = [B[0] - n[b * 3] * t, B[1] - n[b * 3 + 1] * t, B[2] - n[b * 3 + 2] * t], N = V.norm([], V.cross([], V.sub([], A2, A), V.sub([], B, A))), o = g.p.length / 3; g.p.push(...A, ...B, ...A2, ...B2); for (let c = 0; c < 4; c++) g.n.push(...N); g.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } return this.add(g); }

    // normals: faces that meet at less than `crease` degrees share a smooth edge
    finish(crease = 38) {
      if (this.n) return this; const { p, i } = this, F = i.length / 3, fn = new Float32Array(F * 3), ar = new Float32Array(F), id = this.weld(), at = new Map(), C = cos((crease * PI) / 180); for (let f = 0; f < F; f++) { const a = i[f * 3] * 3, b = i[f * 3 + 1] * 3, c = i[f * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z); ar[f] = l; fn[f * 3] = x / (l || 1); fn[f * 3 + 1] = y / (l || 1); fn[f * 3 + 2] = z / (l || 1); if (l > 1e-12) for (let k = 0; k < 3; k++) { const w = id[i[f * 3 + k]]; let s = at.get(w); if (!s) at.set(w, (s = [])); s.push(f); } }
      const P = [], N = [], I = [], seen = new Map(); for (let f = 0; f < F; f++) { if (ar[f] <= 1e-12) continue; for (let k = 0; k < 3; k++) { const v = i[f * 3 + k], w = id[v]; let x = 0, y = 0, z = 0; for (const g of at.get(w)) if (fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2] > C) { x += fn[g * 3] * ar[g]; y += fn[g * 3 + 1] * ar[g]; z += fn[g * 3 + 2] * ar[g]; } const l = hypot(x, y, z) || 1, key = w + '|' + Math.round((x / l) * 60) + ',' + Math.round((y / l) * 60) + ',' + Math.round((z / l) * 60); let o = seen.get(key); if (o === undefined) { o = P.length / 3; P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); N.push(x / l, y / l, z / l); seen.set(key, o); } I.push(o); } } this.p = P; this.n = N; this.i = I; return this;
    }
    // closes a flat hole left by a cut (fan from the middle, good for round openings)
    cap(pl) { const { p } = this, e = this.rims().filter(([a, b]) => abs(p[a * 3] * pl[0] + p[a * 3 + 1] * pl[1] + p[a * 3 + 2] * pl[2] - pl[3]) < 1e-4 && abs(p[b * 3] * pl[0] + p[b * 3 + 1] * pl[1] + p[b * 3 + 2] * pl[2] - pl[3]) < 1e-4); if (!e.length) return this; const m = [0, 0, 0]; for (const [a] of e) { m[0] += p[a * 3]; m[1] += p[a * 3 + 1]; m[2] += p[a * 3 + 2]; } V.mul(m, m, 1 / e.length); const g = new Geo([...m], [], this.n ? [pl[0], pl[1], pl[2]] : null); for (const [a, b] of e) { const o = g.p.length / 3; g.p.push(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], p[b * 3], p[b * 3 + 1], p[b * 3 + 2]); if (g.n) g.n.push(pl[0], pl[1], pl[2], pl[0], pl[1], pl[2]); g.i.push(0, o + 1, o); } return this.add(g); }
  }

  // ---- solids ---- all centred unless noted
  const S = { Geo };
  // the same shape with far fewer triangles, for things that stand far away: everything inside one cell becomes one point
  S.coarse = (g, cell) => { const { p, i } = g, at = new Map(), id = new Int32Array(p.length / 3), P = [], N = []; for (let v = 0; v < id.length; v++) { const k = Math.floor(p[v * 3] / cell) + ',' + Math.floor(p[v * 3 + 1] / cell) + ',' + Math.floor(p[v * 3 + 2] / cell); let o = at.get(k); if (o === undefined) { at.set(k, (o = N.length)); N.push(0); P.push(0, 0, 0); } id[v] = o; N[o]++; for (let c = 0; c < 3; c++) P[o * 3 + c] += p[v * 3 + c]; } N.forEach((n, o) => { for (let c = 0; c < 3; c++) P[o * 3 + c] /= n; }); const I = [], seen = new Set(); for (let t = 0; t < i.length; t += 3) { const a = id[i[t]], b = id[i[t + 1]], c = id[i[t + 2]]; if (a === b || b === c || a === c) continue; const k = a < b ? (b < c || a < c ? (a < c ? [a, b, c] : [c, a, b]) : [c, a, b]) : b < c ? [b, c, a] : [c, a, b], s = k.join(); if (seen.has(s)) continue; seen.add(s); I.push(a, b, c); } return new Geo(P, I); };
  // rows x cols points from f(u, v) -> [x, y, z]; closed in u when wrap is set
  S.grid = (nu, nv, f, wrap = false) => { const g = new Geo(), W = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); g.p.push(q[0], q[1], q[2]); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; g.i.push(a, b, d, a, d, c); } return g; };
  // profile [[radius, y], ...] from bottom to top turned around y; sx/sz squash it, arc leaves it open
  S.lathe = (prof, seg = 20, o = {}) => { const arc = o.arc || TAU, a0 = o.from || 0, sx = o.sx || 1, sz = o.sz || 1; return S.grid(seg, prof.length - 1, (u, v) => { const k = Math.round(v * (prof.length - 1)), r = prof[k][0], t = a0 + u * arc; return [sin(t) * r * sx, prof[k][1], cos(t) * r * sz]; }); };
  S.ball = (rx, ry = rx, rz = rx, seg = 16, rows = 10) => S.grid(seg, rows, (u, v) => { const t = u * TAU, e = (v - 0.5) * PI; return [sin(t) * cos(e) * rx, sin(e) * ry, cos(t) * cos(e) * rz]; });
  S.dome = (rx, ry = rx, rz = rx, seg = 18, rows = 6, from = 0) => S.grid(seg, rows, (u, v) => { const t = u * TAU, e = lerp(from, PI / 2, v); return [sin(t) * cos(e) * rx, sin(e) * ry, cos(t) * cos(e) * rz]; });
  // cylinder or cone along y from 0 to h, with bevelled edges
  S.cyl = (r0, r1, h, seg = 14, bev = 0) => { const b = min(bev, h / 2, max(r0, r1) * 0.9); return S.lathe(b ? [[0, 0], [max(0, r0 - b), 0], [r0, b], [r1, h - b], [max(0, r1 - b), h], [0, h]] : [[0, 0], [r0, 0], [r1, h], [0, h]], seg); };
  S.tube = (r0, r1, h, t, seg = 16) => S.lathe([[r0 - t, 0], [r0, 0], [r1, h], [r1 - t, h], [r0 - t, 0]], seg); // hollow
  S.box = (w, h, d, b = 0) => {
    const x = w / 2, y = h / 2, z = d / 2; if (!b) return new Geo([-x, -y, -z, x, -y, -z, x, y, -z, -x, y, -z, -x, -y, z, x, -y, z, x, y, z, -x, y, z], [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3]);
    b = min(b, x * 0.95, y * 0.95, z * 0.95); const pts = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push([sx * (x - b), sy * (y - b), sz * z], [sx * (x - b), sy * y, sz * (z - b)], [sx * x, sy * (y - b), sz * (z - b)]); return S.hull(pts);
  };
  // smallest convex body around points (small sets only)
  S.hull = (pts) => {
    const g = new Geo(), n = pts.length, E = 1e-7, faces = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) { const N = V.cross([], V.sub([], pts[b], pts[a]), V.sub([], pts[c], pts[a])), l = V.len(N); if (l < 1e-10) continue; V.mul(N, N, 1 / l); const d = V.dot(N, pts[a]); let pos = 0, neg = 0; for (let k = 0; k < n && !(pos && neg); k++) { const s = V.dot(N, pts[k]) - d; if (s > E) pos++; else if (s < -E) neg++; } if (pos && neg) continue; const M = pos ? [-N[0], -N[1], -N[2]] : N, dd = pos ? -d : d; if (faces.some((f) => V.dot(f.N, M) > 0.99999 && abs(f.d - dd) < 1e-6)) continue; faces.push({ N: M, d: dd }); }
    for (const { N, d } of faces) { const on = pts.filter((q) => abs(V.dot(N, q) - d) < 2e-6), m = on.reduce((s, q) => V.add(s, s, q), [0, 0, 0]); V.mul(m, m, 1 / on.length); let u = V.sub([], on[0], m); V.norm(u, u); const w = V.cross([], N, u); on.sort((a, b) => { const A = V.sub([], a, m), B = V.sub([], b, m); return Math.atan2(V.dot(A, w), V.dot(A, u)) - Math.atan2(V.dot(B, w), V.dot(B, u)); }); const o = g.p.length / 3; for (const q of on) g.p.push(...q); for (let k = 2; k < on.length; k++) g.i.push(o, o + k - 1, o + k); } return g;
  };
  // cuts a flat outline (counter-clockwise) into triangles by clipping its corners one after another
  S.ears = (o) => {
    const l = o.map((q, k) => k), out = [], area = (a, b, c) => (o[b][0] - o[a][0]) * (o[c][1] - o[a][1]) - (o[b][1] - o[a][1]) * (o[c][0] - o[a][0]), inside = (a, b, c, p) => area(a, b, p) >= -1e-12 && area(b, c, p) >= -1e-12 && area(c, a, p) >= -1e-12, same = (a, b) => abs(o[a][0] - o[b][0]) < 1e-9 && abs(o[a][1] - o[b][1]) < 1e-9;
    while (l.length > 3) { const n = l.length; let best = -1, top = -1e9; for (let k = 0; k < n; k++) { const a = l[(k + n - 1) % n], b = l[k], c = l[(k + 1) % n], A = area(a, b, c); if (A < -1e-12) continue; let free = true; if (A > 1e-12) for (let j = 0; j < n && free; j++) { const p = l[j]; if (p === a || p === b || p === c || same(p, a) || same(p, b) || same(p, c)) continue; if (inside(a, b, c, p)) free = false; } if (!free) continue; const e = hypot(o[c][0] - o[a][0], o[c][1] - o[a][1]), q = A <= 1e-12 ? 1e6 : A / (e * e + 1e-9); if (q > top) { top = q; best = k; } } if (best < 0) { best = 0; let low = 1e9; for (let k = 0; k < n; k++) { const A = abs(area(l[(k + n - 1) % n], l[k], l[(k + 1) % n])); if (A < low) { low = A; best = k; } } } out.push([l[(best + n - 1) % n], l[best], l[(best + 1) % n]]); l.splice(best, 1); }
    if (l.length === 3) out.push([l[0], l[1], l[2]]); return out;
  };
  // flat outline [[x, y], ...] (any direction) pulled out along z, centred, with bevel
  S.prism = (out, d, bev = 0) => {
    let a = 0; for (let k = 0; k < out.length; k++) { const q = out[k], r = out[(k + 1) % out.length]; a += q[0] * r[1] - r[0] * q[1]; } const o = a < 0 ? out.slice().reverse() : out.slice(), n = o.length, tri = S.ears(o), g = new Geo(), z = d / 2;
    const inset = o.map((q, k) => { const p0 = o[(k + n - 1) % n], p1 = o[(k + 1) % n], e0 = [q[0] - p0[0], q[1] - p0[1]], e1 = [p1[0] - q[0], p1[1] - q[1]], l0 = hypot(...e0) || 1, l1 = hypot(...e1) || 1, n0 = [-e0[1] / l0, e0[0] / l0], n1 = [-e1[1] / l1, e1[0] / l1], x = n0[0] + n1[0], y = n0[1] + n1[1], k2 = 1 + n0[0] * n1[0] + n0[1] * n1[1], s = min(2.5, 1 / max(0.3, k2)); return [q[0] + x * bev * s, q[1] + y * bev * s]; });
    const ring = (pts, zz) => { const s = g.p.length / 3; for (const q of pts) g.p.push(q[0], q[1], zz); return s; }, band = (A, B) => { for (let k = 0; k < n; k++) { const m = (k + 1) % n; g.i.push(A + k, A + m, B + m, A + k, B + m, B + k); } };
    if (bev) { const F = ring(inset, z), A = ring(o, z - bev), B = ring(o, -z + bev), K = ring(inset, -z); for (const [x, y, w] of tri) { g.i.push(F + x, F + y, F + w, K + x, K + w, K + y); } band(B, A); band(A, F); band(K, B); } else { const F = ring(o, z), K = ring(o, -z); for (const [x, y, w] of tri) g.i.push(F + x, F + y, F + w, K + x, K + w, K + y); band(K, F); } return g;
  };
  S.torus = (R, r, seg = 24, tube = 8, arc = TAU) => S.grid(seg, tube, (u, v) => { const a = u * arc, b = v * TAU; return [sin(a) * (R + cos(b) * r), sin(b) * r, cos(a) * (R + cos(b) * r)]; });
  // a round rope along points; r may be a number or f(0..1). flat squashes it into a strap
  S.rope = (pts, r, seg = 8, o = {}) => {
    const c = pts.length > 2 && !o.straight ? curve(pts, o.n || pts.length * 4) : pts, n = c.length - 1, R = typeof r === 'function' ? r : () => r, fr = []; let N = o.up || null, prev = null;
    for (let k = 0; k <= n; k++) { const t = V.norm([], V.sub([], c[min(n, k + 1)], c[max(0, k - 1)])); if (!N) N = abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const b = V.norm([], V.cross([], t, N)), u = V.norm([], V.cross([], b, t)); if (!o.fixed) N = u; fr.push([c[k], b, u]); }
    const g = S.grid(seg, n, (a, v) => { const k = Math.round(v * n), [m, b, u] = fr[k], rr = R(v), t = -a * TAU, x = cos(t) * rr * (o.w || 1), y = sin(t) * rr * (o.h || 1); return [m[0] + b[0] * x + u[0] * y, m[1] + b[1] * x + u[1] * y, m[2] + b[2] * x + u[2] * y]; }); for (const e of [0, n]) { const s = g.p.length / 3, row = e * (seg + 1); g.p.push(...fr[e][0]); for (let a = 0; a < seg; a++) e ? g.i.push(s, row + a, row + a + 1) : g.i.push(s, row + a + 1, row + a); } return g;
  };
  const curve = (P, n) => { const out = [], m = P.length - 1, g = (k) => P[clamp(k, 0, m)]; for (let j = 0; j <= n; j++) { const t = (j / n) * m, k = min(m - 1, Math.floor(t)), f = t - k, a = g(k - 1), b = g(k), c = g(k + 1), d = g(k + 2), f2 = f * f, f3 = f2 * f; out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f3))); } return out; }; S.curve = curve;
  // a spike: cone with a bend, base at the origin, along y
  S.spike = (r, h, bend = 0, seg = 7, flat = 1, rows = 5) => S.grid(seg, rows, (u, v) => { const k = 1 - v, rr = r * (k * 0.75 + 0.25 * k * k) * (v === 1 ? 0 : 1), t = u * TAU, z = bend * v * v; return [sin(t) * rr, v * h, cos(t) * rr * flat + z]; });
  // a blade: diamond cross-section. y from 0 to len, z is the edge direction. w(y) half width, t half thickness
  S.blade = (len, w, t, o = {}) => { const n = o.n || 8, W = typeof w === 'function' ? w : () => w, one = !!o.single, B = o.bend || (() => 0), g = new Geo(), tip = o.tip === undefined ? 0.12 : o.tip; for (let k = 0; k <= n; k++) { const y = (k / n) * (len - tip), hw = W(k / n), z = B(k / n); g.p.push(t, y, z - (one ? hw * 0.5 : 0), 0, y, z + hw, -t, y, z - (one ? hw * 0.5 : 0), 0, y, z - hw); } const e = g.p.length / 3; g.p.push(0, len, B(1) + (o.tipz || 0)); for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) { const a = k * 4 + c, b = k * 4 + ((c + 1) % 4); g.i.push(a, b + 4, b, a, a + 4, b + 4); } for (let c = 0; c < 4; c++) { g.i.push(n * 4 + c, e, n * 4 + ((c + 1) % 4)); } g.i.push(0, 1, 2, 0, 2, 3); return g; };
  DW.shape = S;
})();
