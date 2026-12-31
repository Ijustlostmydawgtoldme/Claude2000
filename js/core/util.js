// HELL YEAH!!! - shared helpers. Every script hangs its public parts on window.HY.
'use strict';
(() => {
  const HY = (window.HY = window.HY || {});
  const { floor, sqrt, PI, exp, abs, min, max } = Math;
  const TAU = PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt)); // frame-rate independent smoothing
  const wrap = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - exp(-k * dt));
  const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const chance = (p) => Math.random() < p;
  const dist2 = (ax, az, bx, bz) => { ax -= bx; az -= bz; return ax * ax + az * az; };
  const dist = (ax, az, bx, bz) => sqrt(dist2(ax, az, bx, bz));
  const easeOut = (t) => 1 - (1 - t) ** 3;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const bump = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * PI));

  // seeded random numbers: the town is identical on every device
  const rng = (seed) => {
    let s = seed >>> 0;
    const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.range = (a, b) => a + f() * (b - a);
    f.int = (a, b) => floor(a + f() * (b - a + 1));
    f.pick = (arr) => arr[(f() * arr.length) | 0];
    f.chance = (p) => f() < p;
    return f;
  };

  const h2 = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const noise2 = (x, y) => {
    const ix = floor(x), iy = floor(y); x -= ix; y -= iy;
    const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y);
    return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), u), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), u), v);
  };
  const fbm2 = (x, y, o = 4) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s / n; };
  // tiling variants for textures (period in cells)
  const tnoise = (x, y, p) => {
    const ix = floor(x), iy = floor(y); x -= ix; y -= iy;
    const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), m = (a) => ((a % p) + p) % p;
    return lerp(lerp(h2(m(ix), m(iy)), h2(m(ix + 1), m(iy)), u), lerp(h2(m(ix), m(iy + 1)), h2(m(ix + 1), m(iy + 1)), u), v);
  };
  const tfbm = (x, y, p, o = 4) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * tnoise(x + i * 13, y + i * 7, p); n += a; x *= 2; y *= 2; p *= 2; a *= 0.5; } return s / n; };

  // tiny event bus
  const handlers = {};
  const on = (n, f) => ((handlers[n] = handlers[n] || []).push(f), f);
  const emit = (n, ...a) => { const l = handlers[n]; if (l) for (let i = 0; i < l.length; i++) l[i](...a); };

  // fixed-size pool that never allocates while playing
  class Pool {
    constructor(n, make) { this.items = Array.from({ length: n }, (_, i) => { const o = make(i); o.alive = false; return o; }); this.cur = 0; }
    get() { const a = this.items, n = a.length; for (let i = 0; i < n; i++) { const o = a[(this.cur + i) % n]; if (!o.alive) { this.cur = (this.cur + i + 1) % n; o.alive = true; return o; } } const o = a[this.cur]; this.cur = (this.cur + 1) % n; o.alive = true; return o; }
    clear() { for (const o of this.items) o.alive = false; }
  }

  const fmtMoney = (n) => '$' + floor(n).toLocaleString('en-US');
  const pad2 = (n) => String(n).padStart(2, '0');

  Object.assign(HY, { clamp, lerp, sat, smooth, damp, wrap, dampAngle, rand, pick, chance, dist, dist2, easeOut, easeInOut, bump, rng, h2, noise2, fbm2, tnoise, tfbm, on, emit, Pool, fmtMoney, pad2, TAU, abs, min, max });
})();
