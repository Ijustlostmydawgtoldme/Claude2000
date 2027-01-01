// The solid world: terrain height, boxes and ramps in a hash grid, wall sliding and ray casts.
'use strict';
(() => {
  const HY = window.HY, { clamp, smooth, fbm2 } = HY, { abs, max, min, sqrt, floor, hypot, sin, cos } = Math;
  // ---- map constants (metres) ----
  const M = (HY.map = { P: 84, RW: 14, N: 9, H: 378, EDGE: 392, LAVA: -2.2, CURB: 0.14, VX: -42, VZ: -770, CANAL: [-179, -157] });
  M.road = (i) => -378 + 84 * i; M.block = (b) => -336 + 84 * b;
  const mod = (a, n) => ((a % n) + n) % n;
  M.onRoad = (x, z) => { const ax = abs(x), az = abs(z); if (ax > 385 || az > 385) return false; const fx = mod(x + 378, 84), fz = mod(z + 378, 84); return fx < 7 || fx > 77 || fz < 7 || fz > 77; };
  const bridge = (z) => { const f = mod(z + 378, 84); return f < 8.5 || f > 75.5; };
  M.inCanal = (x, z) => x > -179 && x < -157 && abs(z) < 392 && !bridge(z);

  // height of the bare ground (city slab, shore, volcano with its highway)
  const highway = (z) => { const t = clamp((-430 - z) / 270, 0, 1), a = 0.3; return (112 * (t < a ? (t * t) / (2 * a) : t - a / 2)) / (1 - a / 2); }; // eases out of the city, then climbs steadily
  M.highway = highway;
  const town = (x, z) => {
    const ax = abs(x), az = abs(z);
    if (ax <= 392 && az <= 392) { if (M.inCanal(x, z)) return -7; return M.onRoad(x, z) ? 0 : 0.14; }
    const dx = max(ax - 392, 0), dz = max(az - 392, 0), D = sqrt(dx * dx + dz * dz), vx = x - M.VX, vz = z - M.VZ, r = sqrt(vx * vx + vz * vz);
    const n = fbm2(x * 0.021 + 40, z * 0.021 + 40, 4), D2 = min(D, max(0, r - 330));
    let h = 0.1 + smooth(4, 46, D) * (n * 9 - 3.2) - smooth(62, 128, D2) * 15;
    if (r < 420) { let c = 196 * max(0, 1 - r / 365) ** 1.45 + smooth(400, 250, r) * (fbm2(x * 0.034, z * 0.034, 4) - 0.45) * 15; if (r < 62) c = min(c, 90 + (r / 62) ** 4 * 60); const k = smooth(400, 330, r); h = h * (1 - k) + max(h * 0.35, c) * k; }
    if (z < 0) { // the highway up the volcano, the lava river feeding the canal
      const q = abs(x - M.VX), hw = 13; if (q < hw + 17 && z > -724) { const y = highway(z), top = z < -694 ? smooth(-694, -700, z) : 0, w = hw + top * 9; const k = 1 - smooth(w, w + 16, q); h = h * (1 - k) + y * k; }
      const cx = -168 + smooth(-430, -640, z) * 70, cq = abs(x - cx); if (z > -640 && cq < 26) { const k = (1 - smooth(9, 24, cq)); h = min(h, h * (1 - k) - 7 * k); if (q < hw + 6) h = max(h, highway(z)); }
    }
    return h;
  };
  // Other places lie far out in the same lava sea, beyond z = 1500 (see places.js). Each brings its own ground: { x, z, r, ground(dx, dz) }
  const LANDS = (HY.lands = []), far = (x, z) => { for (const l of LANDS) { const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz < l.r * l.r) return l.ground(dx, dz); } return -14; };
  const terrain = (HY.terrain = (x, z) => (z > 1500 ? far(x, z) : town(x, z)));

  const CELL = 24, OFFS = 48, W = 96; // grid covers +-1150 m
  const cells = new Map(), boxes = [];
  const key = (i, j) => (i + OFFS) * 1024 + (j + OFFS);
  const World = (HY.world = { boxes, version: 0 });
  // oriented box; opts: yaw, slope [heightAtBack(-z), heightAtFront(+z)], tag, noStand
  World.add = (cx, cz, hx, hz, y0, y1, o = {}) => {
    const b = { cx, cz, hx, hz, y0, y1, c: cos(o.yaw || 0), s: sin(o.yaw || 0), slope: o.slope || null, tag: o.tag || '', on: true, stamp: 0 };
    if (b.slope) b.y1 = max(b.slope[0], b.slope[1]);
    const ex = abs(b.c) * hx + abs(b.s) * hz, ez = abs(b.s) * hx + abs(b.c) * hz; b.r = hypot(hx, hz);
    for (let i = floor((cx - ex) / CELL); i <= floor((cx + ex) / CELL); i++) for (let j = floor((cz - ez) / CELL); j <= floor((cz + ez) / CELL); j++) { const k = key(i, j); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(b); }
    boxes.push(b); World.version++; return b;
  };
  World.remove = (b) => { b.on = false; for (const l of cells.values()) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); World.version++; };
  const at = (x, z) => cells.get(key(floor(x / CELL), floor(z / CELL)));
  // take many boxes out at once (a flattened house) and put them back later
  World.drop = (l) => { const s = new Set(l); for (const b of s) b.on = false; for (const c of cells.values()) for (let i = c.length - 1; i >= 0; i--) if (s.has(c[i])) c.splice(i, 1); for (let i = boxes.length - 1; i >= 0; i--) if (s.has(boxes[i])) boxes.splice(i, 1); World.version++; };
  World.back = (l) => { for (const b of l) { if (b.on) continue; b.on = true; const ex = abs(b.c) * b.hx + abs(b.s) * b.hz, ez = abs(b.s) * b.hx + abs(b.c) * b.hz; for (let i = floor((b.cx - ex) / CELL); i <= floor((b.cx + ex) / CELL); i++) for (let j = floor((b.cz - ez) / CELL); j <= floor((b.cz + ez) / CELL); j++) { const k = key(i, j); let q = cells.get(k); if (!q) cells.set(k, (q = [])); q.push(b); } boxes.push(b); } World.version++; };
  World.near = at; World.discs = []; // round platforms that come and go: {x, z, r, y}
  const topAt = (b, lz) => (b.slope ? b.slope[0] + (b.slope[1] - b.slope[0]) * clamp((lz + b.hz) / (2 * b.hz), 0, 1) : b.y1);

  const hit = (World.g = { h: 0, box: null }); // last ground query
  // highest thing to stand on at (x, z) that is not above y + step
  World.ground = (x, z, y = 1e9, step = 0.55) => {
    let h = terrain(x, z); hit.box = null; const l = at(x, z);
    if (l) for (let i = 0; i < l.length; i++) { const b = l[i], dx = x - b.cx, dz = z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (abs(lx) > b.hx || abs(lz) > b.hz) continue; const t = topAt(b, lz); if (t > h && t <= y + step) { h = t; hit.box = b; } }
    for (const d of World.discs) if (d.y > h && d.y <= y + step && (x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) { h = d.y; hit.box = d; }
    hit.h = h; return h;
  };
  World.normal = (x, z, y, out) => { const e = 0.35, a = World.ground(x - e, z, y), b = World.ground(x + e, z, y), c = World.ground(x, z - e, y), d = World.ground(x, z + e, y); let nx = (a - b) / (2 * e), nz = (c - d) / (2 * e); if (abs(nx) > 2.5) nx = 0; if (abs(nz) > 2.5) nz = 0; const l = 1 / sqrt(nx * nx + 1 + nz * nz); out.x = nx * l; out.y = l; out.z = nz * l; return out; };

  // push a vertical capsule out of walls. p: {x, y, z}. Returns true on contact, normal in World.n
  const N = (World.n = { x: 0, z: 0, d: 0, box: null });
  World.push = (p, r, height = 1.8, step = 0.55) => {
    let any = false; N.d = 0;
    for (let ci = floor((p.x - r) / CELL); ci <= floor((p.x + r) / CELL); ci++) for (let cj = floor((p.z - r) / CELL); cj <= floor((p.z + r) / CELL); cj++) {
      const l = cells.get(key(ci, cj)); if (!l) continue;
      for (let i = 0; i < l.length; i++) {
        const b = l[i]; if (p.y + height < b.y0) continue; const dx = p.x - b.cx, dz = p.z - b.cz; if (abs(dx) > b.r + r || abs(dz) > b.r + r) continue;
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz); if (topAt(b, qz) <= p.y + step) continue;
        let ox = lx - qx, oz = lz - qz, d = ox * ox + oz * oz; if (d >= r * r) continue;
        if (d > 1e-8) { d = sqrt(d); const k = (r - d) / d; ox *= k; oz *= k; } else { const px = b.hx - abs(lx), pz = b.hz - abs(lz); if (px < pz) { ox = (lx < 0 ? -1 : 1) * (px + r); oz = 0; } else { ox = 0; oz = (lz < 0 ? -1 : 1) * (pz + r); } }
        const wx = ox * b.c + oz * b.s, wz = -ox * b.s + oz * b.c; p.x += wx; p.z += wz; const m = hypot(wx, wz) || 1; if (m > N.d) { N.d = m; N.x = wx / m; N.z = wz / m; N.box = b; } any = true;
      }
    }
    return any;
  };

  // ray cast: returns distance (or max), details in World.r
  const R = (World.r = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, box: null }); let stamp = 1;
  World.ray = (ox, oy, oz, dx, dy, dz, maxT = 200, skipTerrain = false) => {
    let best = maxT; R.box = null; R.nx = 0; R.ny = 1; R.nz = 0; stamp++;
    let i = floor(ox / CELL), j = floor(oz / CELL); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tdx = abs(dx) > 1e-9 ? CELL / abs(dx) : 1e9, tdz = abs(dz) > 1e-9 ? CELL / abs(dz) : 1e9;
    let tx = abs(dx) > 1e-9 ? ((i + (dx > 0 ? 1 : 0)) * CELL - ox) / dx : 1e9, tz = abs(dz) > 1e-9 ? ((j + (dz > 0 ? 1 : 0)) * CELL - oz) / dz : 1e9, t = 0;
    for (let g = 0; g < 80 && t < best; g++) {
      const l = cells.get(key(i, j));
      if (l) for (let q = 0; q < l.length; q++) {
        const b = l[q]; if (b.stamp === stamp) continue; b.stamp = stamp;
        const px = ox - b.cx, pz = oz - b.cz, lx = px * b.c - pz * b.s, lz = px * b.s + pz * b.c, ex = dx * b.c - dz * b.s, ez = dx * b.s + dz * b.c;
        let t0 = 0, t1 = best, ax = -1, sg = 0;
        const slab = (o, d, lo, hi, a) => { if (abs(d) < 1e-9) return o >= lo && o <= hi; let u = (lo - o) / d, v = (hi - o) / d, s = -1; if (u > v) { const w = u; u = v; v = w; s = 1; } if (u > t0) { t0 = u; ax = a; sg = s; } if (v < t1) t1 = v; return t0 <= t1; };
        if (!slab(lx, ex, -b.hx, b.hx, 0) || !slab(lz, ez, -b.hz, b.hz, 2) || !slab(oy, dy, b.y0, b.y1, 1)) continue;
        if (b.slope) { // march along the wedge
          let f = -1; for (let k = 0; k <= 10; k++) { const u = t0 + ((t1 - t0) * k) / 10; if (oy + dy * u <= topAt(b, lz + ez * u)) { f = u; break; } } if (f < 0) continue; t0 = f; ax = 1; sg = 1;
        }
        if (t0 < best && t0 >= 0 && ax >= 0) { best = t0; R.box = b; R.nx = ax === 0 ? sg * b.c : ax === 2 ? sg * b.s : 0; R.nz = ax === 0 ? -sg * b.s : ax === 2 ? sg * b.c : 0; R.ny = ax === 1 ? sg : 0; }
      }
      if (tx < tz) { t = tx; tx += tdx; i += si; } else { t = tz; tz += tdz; j += sj; }
    }
    if (!skipTerrain) { // ground: exact for the flat city, marched for the hills
      const step = 5; let a = 0; for (let g = 0; g < 90 && a < best; g++) { const b = min(best, a + step + a * 0.03), y = oy + dy * b, h = terrain(ox + dx * b, oz + dz * b); if (y < h) { let lo = a, hi = b; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (oy + dy * m < terrain(ox + dx * m, oz + dz * m)) hi = m; else lo = m; } if (hi < best) { best = hi; R.box = null; R.nx = 0; R.ny = 1; R.nz = 0; } break; } if (b >= best) break; a = b; }
    }
    R.t = best; R.x = ox + dx * best; R.y = oy + dy * best; R.z = oz + dz * best; return best;
  };
  World.clear = (ax, ay, az, bx, by, bz) => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = sqrt(dx * dx + dy * dy + dz * dz) || 1; return World.ray(ax, ay, az, dx / l, dy / l, dz / l, l, true) >= l - 0.05; };

  // ---- navigation: flow field around the player so hundreds of enemies can path for free ----
  const NC = 3.5, NW = 232; let NX = -406, NZ = -406; // cells over the place we are in and its shoulders
  const solid = new Uint8Array(NW * NW), flow = new Int16Array(NW * NW), queue = new Int32Array(NW * NW); let built = -1; const nav = (HY.nav = { solid, flow, NC, NW, px: 1e9, pz: 1e9 }); nav.center = (x, z) => { NX = x - 406; NZ = z - 406; built = -1; flow.fill(0); };
  nav.build = () => {
    built = World.version; solid.fill(0);
    for (const b of boxes) { if (abs(b.cz - NZ - 406) > 440 || abs(b.cx - NX - 406) > 440) continue; if (b.tag === 'small' || b.y0 > 1.6 || b.slope) continue; const ex = abs(b.c) * b.hx + abs(b.s) * b.hz + 0.3, ez = abs(b.s) * b.hx + abs(b.c) * b.hz + 0.3; if (b.y1 - max(0, terrain(b.cx, b.cz)) < 0.9) continue;
      for (let j = floor((b.cz - ez - NZ) / NC); j <= floor((b.cz + ez - NZ) / NC); j++) for (let i = floor((b.cx - ex - NX) / NC); i <= floor((b.cx + ex - NX) / NC); i++) { if (i < 0 || j < 0 || i >= NW || j >= NW) continue; const x = NX + (i + 0.5) * NC - b.cx, z = NZ + (j + 0.5) * NC - b.cz, lx = x * b.c - z * b.s, lz = x * b.s + z * b.c; if (abs(lx) < b.hx + 0.9 && abs(lz) < b.hz + 0.9) solid[j * NW + i] = 1; } }
    for (let j = 0; j < NW; j++) for (let i = 0; i < NW; i++) if (terrain(NX + (i + 0.5) * NC, NZ + (j + 0.5) * NC) < -1) solid[j * NW + i] = 2;
  };
  nav.update = (x, z, radius = 34) => {
    if (built !== World.version) nav.build(); nav.px = x; nav.pz = z; flow.fill(0);
    let ci = clamp(floor((x - NX) / NC), 0, NW - 1), cj = clamp(floor((z - NZ) / NC), 0, NW - 1); if (solid[cj * NW + ci]) { let bd = 1e9, bi = ci, bj = cj; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < NW && b < NW && !solid[b * NW + a] && i * i + j * j < bd) { bd = i * i + j * j; bi = a; bj = b; } } ci = bi; cj = bj; }
    let head = 0, tail = 0; queue[tail++] = cj * NW + ci; flow[cj * NW + ci] = 1; const lim = radius;
    while (head < tail) { const k = queue[head++], d = flow[k], i = k % NW, j = (k / NW) | 0; if (d > lim * 1.6) continue; if (i > 0 && !flow[k - 1] && !solid[k - 1]) { flow[k - 1] = d + 1; queue[tail++] = k - 1; } if (i < NW - 1 && !flow[k + 1] && !solid[k + 1]) { flow[k + 1] = d + 1; queue[tail++] = k + 1; } if (j > 0 && !flow[k - NW] && !solid[k - NW]) { flow[k - NW] = d + 1; queue[tail++] = k - NW; } if (j < NW - 1 && !flow[k + NW] && !solid[k + NW]) { flow[k + NW] = d + 1; queue[tail++] = k + NW; } }
  };
  // direction toward the player along the flow field; false when off the field
  nav.dir = (x, z, out) => {
    const i = floor((x - NX) / NC), j = floor((z - NZ) / NC); if (i < 1 || j < 1 || i >= NW - 1 || j >= NW - 1) return false; const k = j * NW + i; let here = flow[k]; let bx = 0, bz = 0, best = here || 32000;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const q = k + b * NW + a, f = flow[q]; if (!f) continue; if (a && b && (solid[k + a] || solid[k + b * NW])) continue; const c = f + (a && b ? 0.4 : 0); if (c < best) { best = c; bx = a; bz = b; } }
    if (!bx && !bz) return false; const tx = NX + (i + 0.5 + bx) * NC - x, tz = NZ + (j + 0.5 + bz) * NC - z, l = hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l; out.d = here; return true;
  };
  nav.open = (x, z) => { const i = floor((x - NX) / NC), j = floor((z - NZ) / NC); return i >= 0 && j >= 0 && i < NW && j < NW && !solid[j * NW + i]; };
})();
