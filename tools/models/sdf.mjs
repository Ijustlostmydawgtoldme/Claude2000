// Tiny signed-distance-field sculpting kit: primitives, blending, meshing,
// simplification helpers and per-vertex ambient occlusion / curvature.
const { abs, max, min, sqrt, sin, cos, floor, ceil, PI } = Math;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- primitives (return a function of x, y, z) ----------
export const sphere = (cx, cy, cz, r) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  return sqrt(x * x + y * y + z * z) - r;
};
export const ell = (cx, cy, cz, rx, ry, rz) => {
  const m = min(rx, ry, rz);
  return (x, y, z) => {
    const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
    const k0 = sqrt(a * a + b * b + c * c);
    const d = a / rx, e = b / ry, f = c / rz;
    const k1 = sqrt(d * d + e * e + f * f);
    return k1 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1;
  };
};
export const cap = (ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const uu = ux * ux + uy * uy + uz * uz || 1e-9;
  return (x, y, z) => {
    x -= ax; y -= ay; z -= az;
    const h = clamp((x * ux + y * uy + z * uz) / uu, 0, 1);
    const dx = x - ux * h, dy = y - uy * h, dz = z - uz * h;
    return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
};
export const box = (cx, cy, cz, hx, hy, hz, r = 0) => (x, y, z) => {
  x = abs(x - cx) - hx + r; y = abs(y - cy) - hy + r; z = abs(z - cz) - hz + r;
  const ox = max(x, 0), oy = max(y, 0), oz = max(z, 0);
  return sqrt(ox * ox + oy * oy + oz * oz) + min(max(x, y, z), 0) - r;
};
// cylinder along an axis ('x' | 'y' | 'z')
export const cyl = (axis, cx, cy, cz, r, h, round = 0) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  let a, b, c;
  if (axis === 'x') { a = y; b = z; c = x; } else if (axis === 'y') { a = x; b = z; c = y; } else { a = x; b = y; c = z; }
  const d = sqrt(a * a + b * b) - r + round, e = abs(c) - h + round;
  const ox = max(d, 0), oy = max(e, 0);
  return min(max(d, e), 0) + sqrt(ox * ox + oy * oy) - round;
};
export const torus = (axis, cx, cy, cz, R, r) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  let a, b, c;
  if (axis === 'x') { a = y; b = z; c = x; } else if (axis === 'y') { a = x; b = z; c = y; } else { a = x; b = y; c = z; }
  const q = sqrt(a * a + b * b) - R;
  return sqrt(q * q + c * c) - r;
};
export const plane = (nx, ny, nz, d) => {
  const l = sqrt(nx * nx + ny * ny + nz * nz);
  nx /= l; ny /= l; nz /= l;
  return (x, y, z) => nx * x + ny * y + nz * z - d;
};
// cone from base point to tip
export const cone = (ax, ay, az, bx, by, bz, r) => cap(ax, ay, az, bx, by, bz, r, 0.0015);

// smooth curve through points [[x,y,z,r],...]
export const curve = (pts, sub = 4, k = 0) => {
  const out = [];
  const P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2, 3].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  const seg = [];
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i], b = out[i + 1];
    seg.push(cap(a[0], a[1], a[2], b[0], b[1], b[2], max(a[3], 0.0005), max(b[3], 0.0005)));
  }
  return bounded((x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < seg.length; i++) { const e = seg[i](x, y, z); d = k ? smin(d, e, k) : e < d ? e : d; }
    return d;
  }, out);
};
// skip the exact (slow) distance when far outside a bounding sphere: returns a safe lower bound instead
export const bounded = (f, pts) => {
  let cx = 0, cy = 0, cz = 0, R = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
  cx /= pts.length; cy /= pts.length; cz /= pts.length;
  for (const p of pts) R = max(R, Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz) + (p[3] || 0));
  const far = R + max(R * 0.35, 0.03), far2 = far * far;
  return (x, y, z) => { const dx = x - cx, dy = y - cy, dz = z - cz, q = dx * dx + dy * dy + dz * dz; return q > far2 ? sqrt(q) - R : f(x, y, z); };
};

// 2D polygon distance (signed), used for car side profiles and blades
export const poly2 = (pts) => {
  const n = pts.length;
  return (px, py) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i, i++) {
      const vi = pts[i], vj = pts[j];
      const ex = vj[0] - vi[0], ey = vj[1] - vi[1];
      const wx = px - vi[0], wy = py - vi[1];
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12), 0, 1);
      const bx = wx - ex * h, by = wy - ey * h;
      const dd = bx * bx + by * by;
      if (dd < d) d = dd;
      const c1 = py >= vi[1], c2 = py < vj[1], c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * sqrt(d);
  };
};

// ---------- operators ----------
export const U = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const SUB = (k, a, ...f) => (x, y, z) => { let d = a(x, y, z); for (let i = 0; i < f.length; i++) d = smax(d, -f[i](x, y, z), k); return d; };
export const INT = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smax(d, f[i](x, y, z), k); return d; };
export const mirX = (f) => (x, y, z) => f(abs(x), y, z);
export const mirZ = (f) => (x, y, z) => f(x, y, abs(z));
export const tr = (f, tx, ty, tz) => (x, y, z) => f(x - tx, y - ty, z - tz);
export const scale = (f, s) => (x, y, z) => f(x / s, y / s, z / s) * s;
export const offset = (f, r) => (x, y, z) => f(x, y, z) - r;
export const shell = (f, t) => (x, y, z) => abs(f(x, y, z)) - t;
export const rot = (f, ax = 0, ay = 0, az = 0) => {
  const a = cos(ax), b = sin(ax), c = cos(ay), d = sin(ay), e = cos(az), g = sin(az);
  // R = Rx * Ry * Rz ; apply the transpose to the sample point
  const m00 = c * e, m01 = -c * g, m02 = d;
  const m10 = a * g + b * e * d, m11 = a * e - b * g * d, m12 = -b * c;
  const m20 = b * g - a * e * d, m21 = b * e + a * g * d, m22 = a * c;
  return (x, y, z) => f(m00 * x + m10 * y + m20 * z, m01 * x + m11 * y + m21 * z, m02 * x + m12 * y + m22 * z);
};
export const at = (f, px, py, pz, ax = 0, ay = 0, az = 0) => tr(rot(f, ax, ay, az), px, py, pz);
export const ring = (n, make) => { const f = []; for (let i = 0; i < n; i++) f.push(make((i / n) * PI * 2, i)); return U(0, ...f); };

// value noise for surface wear
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise3 = (x, y, z) => {
  const ix = floor(x), iy = floor(y), iz = floor(z); x -= ix; y -= iy; z -= iz;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), v),
    l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), v), w) * 2 - 1;
};
export const rough = (f, amp, freq) => (x, y, z) => { const d = f(x, y, z); return d > amp * 6 || d < -amp * 6 ? d : d + amp * noise3(x * freq, y * freq, z * freq) + amp * 0.5 * noise3(x * freq * 2.3 + 7, y * freq * 2.3, z * freq * 2.3); };

// engrave polylines (given as directions from a centre) so grooves have an even depth on any curved surface
export const engrave = (f, c, lines, width, depth) => {
  const L = lines.map((l) => l.map(([x, y, z]) => { x -= c[0]; y -= c[1]; z -= c[2]; const q = Math.hypot(x, y, z); return [x / q, y / q, z / q]; }));
  return (x, y, z) => {
    const d = f(x, y, z); if (abs(d) > depth * 4) return d;
    let px = x - c[0], py = y - c[1], pz = z - c[2]; const q = sqrt(px * px + py * py + pz * pz) || 1e-6; px /= q; py /= q; pz /= q;
    let m = 1e9;
    for (const l of L) for (let i = 0; i < l.length - 1; i++) {
      const a = l[i], b = l[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = px - a[0], wy = py - a[1], wz = pz - a[2];
      const h = clamp((wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
      const e = sqrt((wx - ux * h) ** 2 + (wy - uy * h) ** 2 + (wz - uz * h) ** 2) * q * (1 + 0.55 * ((i + h) / (l.length - 1)));
      if (e < m) m = e;
    }
    if (m > width) return d;
    const t = 1 - m / width; return d + depth * t * t * (3 - 2 * t);
  };
};

// ---------- meshing (naive surface nets) ----------
export function surfaceNets(sdf, lo, hi, cell) {
  const nx = ceil((hi[0] - lo[0]) / cell) + 1, ny = ceil((hi[1] - lo[1]) / cell) + 1, nz = ceil((hi[2] - lo[2]) / cell) + 1;
  const g = new Float32Array(nx * ny * nz);
  const B = 4, skip = cell * B * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = sdf(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
    const full = abs(c) < skip;
    for (let kk = k; kk < min(k + B, nz); kk++) for (let jj = j; jj < min(j + B, ny); jj++) for (let ii = i; ii < min(i + B, nx); ii++)
      g[ii + nx * (jj + ny * kk)] = full ? sdf(lo[0] + ii * cell, lo[1] + jj * cell, lo[2] + kk * cell) : c;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const at_ = (i, j, k) => g[i + nx * (j + ny * k)];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [at_(i, j, k), at_(i + 1, j, k), at_(i, j + 1, k), at_(i + 1, j + 1, k), at_(i, j, k + 1), at_(i + 1, j, k + 1), at_(i, j + 1, k + 1), at_(i + 1, j + 1, k + 1)];
    let neg = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) neg++;
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      const ax = a & 1, ay = (a >> 1) & 1, az = a >> 2, bx = b & 1, by = (b >> 1) & 1, bz = b >> 2;
      sx += ax + (bx - ax) * t; sy += ay + (by - ay) * t; sz += az + (bz - az) * t; n++;
    }
    id[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  const I = (i, j, k) => id[i + nx * (j + ny * k)];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = at_(i, j, k) < 0;
    if (s !== at_(i + 1, j, k) < 0) quad(I(i, j - 1, k - 1), I(i, j, k - 1), I(i, j, k), I(i, j - 1, k), !s);
    if (s !== at_(i, j + 1, k) < 0) quad(I(i - 1, j, k - 1), I(i - 1, j, k), I(i, j, k), I(i, j, k - 1), !s);
    if (s !== at_(i, j, k + 1) < 0) quad(I(i - 1, j - 1, k), I(i, j - 1, k), I(i, j, k), I(i - 1, j, k), !s);
  }
  // snap vertices onto the true surface
  const P = Float32Array.from(pos);
  for (let v = 0; v < P.length; v += 3) {
    const ox = P[v], oy = P[v + 1], oz = P[v + 2];
    let x = ox, y = oy, z = oz;
    for (let it = 0; it < 3; it++) {
      const d = sdf(x, y, z), h = cell * 0.25;
      const gx = sdf(x + h, y, z) - sdf(x - h, y, z), gy = sdf(x, y + h, z) - sdf(x, y - h, z), gz = sdf(x, y, z + h) - sdf(x, y, z - h);
      const l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
      x -= (gx / l) * d; y -= (gy / l) * d; z -= (gz / l) * d;
    }
    const m = cell * 0.9;
    P[v] = ox + clamp(x - ox, -m, m); P[v + 1] = oy + clamp(y - oy, -m, m); P[v + 2] = oz + clamp(z - oz, -m, m);
  }
  return { pos: P, idx: Uint32Array.from(idx) };
}

// ---------- per-vertex shading data ----------
const DIRS = (() => { const n = 40, o = []; const ga = PI * (3 - sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n; const r = sqrt(1 - y * y); o.push([cos(ga * i) * r, y, sin(ga * i) * r]); } return o; })();
export function shadeData(sdf, pos, cell, aoDist, aoSdf = sdf) {
  const n = pos.length / 3, nor = new Float32Array(pos.length), ao = new Float32Array(n), cur = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], h = cell * 0.6;
    let gx = sdf(x + h, y, z) - sdf(x - h, y, z), gy = sdf(x, y + h, z) - sdf(x, y - h, z), gz = sdf(x, y, z + h) - sdf(x, y, z - h);
    const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
    nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
    // tangent frame
    const ax = abs(gy) < 0.9 ? 0 : 1, ay = abs(gy) < 0.9 ? 1 : 0;
    let tx = ay * gz, ty = -ax * gz, tz = ax * gy - ay * gx;
    const tl = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const bx = gy * tz - gz * ty, by = gz * tx - gx * tz, bz = gx * ty - gy * tx;
    let occ = 0, tot = 0;
    for (const d of DIRS) {
      const dx = tx * d[0] + gx * d[1] + bx * d[2], dy = ty * d[0] + gy * d[1] + by * d[2], dz = tz * d[0] + gz * d[1] + bz * d[2];
      let t = cell * 1.6, hit = 0;
      for (let s = 0; s < 11 && t < aoDist; s++) {
        const e = aoSdf(x + dx * t, y + dy * t, z + dz * t);
        if (e < cell * 0.12) { hit = 1 - (t / aoDist) * 0.75; break; }
        t += max(e, cell * 0.5);
      }
      occ += hit * d[1]; tot += d[1];
    }
    ao[v] = 1 - occ / tot;
    const q = cell * 2.2, c0 = sdf(x, y, z);
    const lap = sdf(x + q, y, z) + sdf(x - q, y, z) + sdf(x, y + q, z) + sdf(x, y - q, z) + sdf(x, y, z + q) + sdf(x, y, z - q) - 6 * c0;
    cur[v] = clamp((lap / q) * 0.9, -1, 1);
  }
  return { nor, ao, cur };
}
