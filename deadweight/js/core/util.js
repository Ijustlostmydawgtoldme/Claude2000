// DEADWEIGHT - shared helpers. Every script hangs its public parts on DW. This file also runs in Node for tests.
'use strict';
(() => {
  const DW = (globalThis.DW = globalThis.DW || {});
  const { sin, cos, sqrt, PI, abs, min, max, exp, floor, acos, atan2 } = Math;
  const TAU = PI * 2, DEG = PI / 180;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const ease = (t) => { t = sat(t); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => b + (a - b) * exp(-k * dt); // frame-rate independent smoothing
  const wrap = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - exp(-k * dt));
  const turn = (a, b, most) => a + clamp(wrap(b - a), -most, most);
  const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const chance = (p) => Math.random() < p;

  // seeded random numbers, so a map looks the same on every device
  const rng = (seed) => {
    let s = seed >>> 0;
    const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.range = (a, b) => a + f() * (b - a); f.int = (a, b) => floor(a + f() * (b - a + 1)); f.pick = (arr) => arr[(f() * arr.length) | 0]; f.chance = (p) => f() < p;
    return f;
  };
  const h2 = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const noise2 = (x, y) => { const ix = floor(x), iy = floor(y); x -= ix; y -= iy; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y); return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), u), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), u), v); };
  const fbm2 = (x, y, o = 4) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s / n; };

  // vectors are plain arrays [x, y, z]; the first argument receives the result
  const V = {
    set: (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; },
    copy: (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; },
    add: (o, a, b) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; },
    sub: (o, a, b) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; },
    mul: (o, a, s) => { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; },
    adds: (o, a, b, s) => { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; },
    lerp: (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; },
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; },
    len: (a) => sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
    dist: (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return sqrt(x * x + y * y + z * z); },
    distXZ: (a, b) => { const x = a[0] - b[0], z = a[2] - b[2]; return sqrt(x * x + z * z); },
    norm: (o, a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; return o; },
  };
  // quaternions are [x, y, z, w]
  const Q = {
    id: (o) => { o[0] = o[1] = o[2] = 0; o[3] = 1; return o; },
    copy: (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; o[3] = a[3]; return o; },
    conj: (o, a) => { o[0] = -a[0]; o[1] = -a[1]; o[2] = -a[2]; o[3] = a[3]; return o; },
    mul: (o, a, b) => { const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3]; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; },
    // conj(a) * b: b seen from a
    rel: (o, a, b) => { const ax = -a[0], ay = -a[1], az = -a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3]; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; },
    axis: (o, x, y, z, a) => { const s = sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = cos(a / 2); return o; },
    yaw: (o, a) => { o[0] = 0; o[1] = sin(a / 2); o[2] = 0; o[3] = cos(a / 2); return o; },
    // yaw, then pitch, then roll (all in the body's own frame): positive pitch bends forward, positive roll leans to the right
    euler: (o, pitch, yaw, roll) => { const a = sin(pitch / 2), A = cos(pitch / 2), b = sin(yaw / 2), B = cos(yaw / 2), c = sin(roll / 2), C = cos(roll / 2); o[0] = a * B * C + A * b * c; o[1] = A * b * C - a * B * c; o[2] = A * B * c - a * b * C; o[3] = A * B * C + a * b * c; return o; },
    rot: (o, q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], vx = v[0], vy = v[1], vz = v[2], tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx); o[0] = vx + w * tx + y * tz - z * ty; o[1] = vy + w * ty + z * tx - x * tz; o[2] = vz + w * tz + x * ty - y * tx; return o; },
    unrot: (o, q, v) => { const x = -q[0], y = -q[1], z = -q[2], w = q[3], vx = v[0], vy = v[1], vz = v[2], tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx); o[0] = vx + w * tx + y * tz - z * ty; o[1] = vy + w * ty + z * tx - x * tz; o[2] = vz + w * tz + x * ty - y * tx; return o; },
    norm: (o, a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; o[3] = a[3] / l; return o; },
    // from three perpendicular unit axes
    basis: (o, X, Y, Z) => {
      const a = X[0], b = Y[0], c = Z[0], d = X[1], e = Y[1], f = Z[1], g = X[2], h = Y[2], i = Z[2], t = a + e + i;
      if (t > 0) { const s = sqrt(t + 1) * 2; o[3] = s / 4; o[0] = (h - f) / s; o[1] = (c - g) / s; o[2] = (d - b) / s; }
      else if (a > e && a > i) { const s = sqrt(1 + a - e - i) * 2; o[3] = (h - f) / s; o[0] = s / 4; o[1] = (b + d) / s; o[2] = (c + g) / s; }
      else if (e > i) { const s = sqrt(1 + e - a - i) * 2; o[3] = (c - g) / s; o[0] = (b + d) / s; o[1] = s / 4; o[2] = (f + h) / s; }
      else { const s = sqrt(1 + i - a - e) * 2; o[3] = (d - b) / s; o[0] = (c + g) / s; o[1] = (f + h) / s; o[2] = s / 4; }
      return o;
    },
    // shortest turn that takes unit vector a to unit vector b
    between: (o, a, b) => { const d = V.dot(a, b); if (d < -0.9999) { const x = abs(a[0]) < 0.7 ? [0, -a[2], a[1]] : [-a[2], 0, a[0]]; V.norm(x, x); o[0] = x[0]; o[1] = x[1]; o[2] = x[2]; o[3] = 0; return o; } o[0] = a[1] * b[2] - a[2] * b[1]; o[1] = a[2] * b[0] - a[0] * b[2]; o[2] = a[0] * b[1] - a[1] * b[0]; o[3] = 1 + d; return Q.norm(o, o); },
    slerp: (o, a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let p, q; if (d > 0.9995) { p = 1 - t; q = t * s; } else { const h = acos(d), n = sin(h); p = sin((1 - t) * h) / n; q = (sin(t * h) / n) * s; } o[0] = a[0] * p + b[0] * q; o[1] = a[1] * p + b[1] * q; o[2] = a[2] * p + b[2] * q; o[3] = a[3] * p + b[3] * q; return Q.norm(o, o); },
    // keeps a turn below a largest angle
    limit: (o, q, most) => { let w = q[3], s = 1; if (w < 0) { w = -w; s = -1; } const a = 2 * acos(min(1, w)); if (a <= most) return Q.copy(o, q); const k = (sin(most / 2) / (sin(a / 2) || 1)) * s; o[0] = q[0] * k; o[1] = q[1] * k; o[2] = q[2] * k; o[3] = cos(most / 2); return o; },
    angle: (q) => 2 * acos(min(1, abs(q[3]))),
  };
  const fwd = (o, h) => V.set(o, sin(h), 0, cos(h)); // heading 0 looks along +z, +x is to the left

  // shortest distance between two segments; returns [distance, s, t] in `out`
  const segseg = (out, p, q, a, b) => {
    const d1x = q[0] - p[0], d1y = q[1] - p[1], d1z = q[2] - p[2], d2x = b[0] - a[0], d2y = b[1] - a[1], d2z = b[2] - a[2], rx = p[0] - a[0], ry = p[1] - a[1], rz = p[2] - a[2];
    const A = d1x * d1x + d1y * d1y + d1z * d1z, E = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz; let s = 0, t = 0;
    if (A < 1e-9) t = E < 1e-9 ? 0 : sat(f / E);
    else { const c = d1x * rx + d1y * ry + d1z * rz; if (E < 1e-9) s = sat(-c / A); else { const B = d1x * d2x + d1y * d2y + d1z * d2z, D = A * E - B * B; s = D > 1e-9 ? sat((B * f - c * E) / D) : 0; t = (B * s + f) / E; if (t < 0) { t = 0; s = sat(-c / A); } else if (t > 1) { t = 1; s = sat((B - c) / A); } } }
    const x = rx + d1x * s - d2x * t, y = ry + d1y * s - d2y * t, z = rz + d1z * s - d2z * t; out[0] = sqrt(x * x + y * y + z * z); out[1] = s; out[2] = t; return out;
  };

  // tiny event bus
  const handlers = {};
  const on = (n, f) => ((handlers[n] = handlers[n] || []).push(f), f);
  const off = (n, f) => { const l = handlers[n], i = l ? l.indexOf(f) : -1; if (i >= 0) l.splice(i, 1); };
  const emit = (n, ...a) => { const l = handlers[n]; if (l) for (let i = 0; i < l.length; i++) { const f = l[i]; try { f(...a); } catch (e) { DW.slip(e, 'on ' + n + (n === 'fx' ? ' ' + a[0] : '')); } } };

  // Nothing that goes wrong in one place may stop the whole battle. It is written down here once, and everything else goes on
  const slips = (DW.slips = new Map()); DW.slip = (e, where = '') => { const k = where + ': ' + String((e && e.message) || e).slice(0, 160), o = slips.get(k); if (o) { o.n++; return o; } const s = { n: 1, at: Date.now(), stack: String((e && e.stack) || '').slice(0, 700) }; if (slips.size < 60) slips.set(k, s); console.error(where, e); return s; };
  // runs f; a mistake in it costs only what f does
  const attempt = (where, f, ...a) => { try { return f(...a); } catch (e) { DW.slip(e, where); return undefined; } };

  Object.assign(DW, { clamp, sat, lerp, smooth, ease, damp, wrap, dampAngle, turn, rand, pick, chance, rng, h2, noise2, fbm2, V, Q, fwd, segseg, on, off, emit, attempt, TAU, DEG });
})();
