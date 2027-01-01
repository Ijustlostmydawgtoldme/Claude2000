// Where a strike lands. Every fighter knows from practice (data/aim.js) how far each of his strikes reaches at which height, when it arrives
// and how he has to turn it. So a giant lowers his sword and bends down to somebody small, and somebody small goes for the giant's shins.
// All heights and distances here are in the fighter's own sizes: 1.25 is his own chest, 0.2 his own ankle.
'use strict';
(() => {
  const DW = globalThis.DW, { V, motor: M, moves: A, ragdoll: R, world: W, combat: C, body, clamp, wrap, rand, chance } = DW, { PEL, BEL, CHE, HEA, pelH } = body;
  const { sin, cos, atan2, hypot, sqrt, abs, max, min } = Math, T = (DW.reach = {}), LEVEL = (T.LEVEL = [0.2, 0.6, 1, 1.4, 1.75]), N = LEVEL.length - 1, HIP = 0.9;
  const leg = (m) => m.w[0] === 'k' || m.w[0] === 'n';
  // how far he bows to hit something at height y that is l away. Below 0 he leans back a little
  T.bow = (m, y, l) => (leg(m) ? 0 : m.w === 'head' ? clamp(0.55 + (1.5 - y) * 0.9, 0.3, 1.1) : clamp((1.34 - y) / 0.75 - 0.28, -0.25, 1) * clamp(1.5 - l * 0.45, 0.45, 1));
  // the ground his feet are on (or would be on, when he flies)
  T.base = (u) => (u.fly || u.leap > 0 ? u.p[1] - pelH * u.size : u.gy);

  // what practice says about strike `name` at height y: o.can, o.off (how much too high or low), o.k when it lands (share of the strike), o.turn, o.tilt, and the distances o.near, o.best, o.far
  const BLANK = [[0.5, 0, 0, 0.35, 0.8, 1]], Z = [0.5, 0, 0, 0.3, 0.55, 0.8];
  const table = (u, name) => { const a = DW.AIM || {}, own = a[u.def.id]; return (own && own[name]) || (a.bare && a.bare[name]) || null; };
  T.row = (u, name, y, o = {}) => {
    const t = table(u, name); let a = null, b = null, f = 0; o.off = 0;
    if (!t) { const r = DW.ai.reach(u) / u.size + 0.2; a = BLANK[0]; o.can = true; o.k = a[0]; o.turn = o.tilt = 0; o.near = 0.3; o.best = 0.72 * r; o.far = r; return o; }
    let i = 0; while (i < N - 1 && y > LEVEL[i + 1]) i++; const lo = t[i], hi = t[i + 1]; f = (y - LEVEL[i]) / (LEVEL[i + 1] - LEVEL[i]);
    if (lo && hi) { a = lo; b = hi; f = clamp(f, 0, 1); if (y < LEVEL[0] - 0.12) o.off = LEVEL[0] - 0.12 - y; else if (y > LEVEL[N] + 0.35) o.off = y - LEVEL[N] - 0.35; }
    else { // only one of the two heights can be reached (or none): the nearest one that can counts
      let best = -1, d = 9; for (let j = 0; j <= N; j++) if (t[j] && abs(LEVEL[j] - y) < d) { d = abs(LEVEL[j] - y); best = j; } a = b = best < 0 ? Z : t[best]; f = 0; o.off = best < 0 ? 9 : max(0, d - (best === N && y > LEVEL[N] ? 0.35 : 0.14));
    }
    o.can = o.off < 0.01; o.k = a[0] + (b[0] - a[0]) * f; o.turn = a[1] + (b[1] - a[1]) * f; o.tilt = a[2] + (b[2] - a[2]) * f; o.near = a[3] + (b[3] - a[3]) * f; o.best = a[4] + (b[4] - a[4]) * f; o.far = a[5] + (b[5] - a[5]) * f;
    if (u.def.reach) { const r = u.def.reach / u.size; o.far += r; o.long = r; o.k = max(o.k, 0.46); } else o.long = 0; return o;
  };

  // ---- which spot of the other one ----
  const LIKE = new Float32Array(body.NB); LIKE[CHE] = 0.5; LIKE[HEA] = 0.34; LIKE[BEL] = 0.36; LIKE[PEL] = 0.22; // trunk and head matter most
  const row = {}, pt = [0, 0, 0];
  const skin = (u, r, o) => { const k = r - 0.13 * u.size; if (k <= 0) return o; const dx = u.p[0] - o[0], dz = u.p[2] - o[2], l = hypot(dx, dz) || 1, m = min(k, l * 0.8) / l; o[0] += dx * m; o[2] += dz * m; return o; }; // thick legs are hit at the skin, not at the bone
  // the best spot for this strike: { i: part, l: place on that part, cost }. Small cost is good: reachable, near, and where it hurts
  T.spot = (u, t, name) => {
    const s = u.size, y0 = T.base(u), list = C.caps(t), m = A.list[name]; let best = null, low = 1e9;
    for (const c of list) {
      if (!R.attached(t, c.i)) continue; const dy = c.b[1] - c.a[1], f = abs(dy) > 0.15 * s ? clamp((1.2 * s + y0 - c.a[1]) / dy, 0, 1) : 0.5; V.lerp(pt, c.a, c.b, f); skin(u, c.r, pt); const y = (pt[1] - y0) / s, l = hypot(pt[0] - u.p[0], pt[2] - u.p[2]) / s; T.row(u, name, y, row);
      const cost = row.off * 7 + max(0, row.near - l) * 3 + l * 0.55 + abs(y - 1.25) * 0.3 - LIKE[c.i] * (c.i === HEA && m.w === 'head' ? 2 : 1) - (c.r * 0.5) / s + rand(0, 0.3); if (cost < low) { low = cost; best = { i: c.i, l: V.lerp([], c.c.a, c.c.b, f), r: c.r, cost, off: row.off, y }; }
    }
    return best;
  };
  const at = (T.at = (u, t, sp, o) => skin(u, sp.r, M.at(t, sp.i, sp.l, o))); // where that spot is now

  // ---- leading a strike ----
  const F = [0, 0, 0], r0 = {};
  const PUSH = (T.push = (u) => (7 + 3 * (u.haste || 1)) * max(1, sqrt(u.size) * 0.75) * max(0.3, u.bal)); // how fast he can change his speed
  T.pace = (u, m, speed) => max(1.3, m.drive) * 1.45 * sqrt(u.size) * max(0.8, min(1.5, speed)); // and the fastest step into a strike
  // starts to steer: remembers the spot the strike is meant for
  T.mean = (u, a, t, sp) => { a.on = t; a.spot = sp || T.spot(u, t, a.m.name); a.fix = [0, 0]; return a; };
  // one tick of a strike under way: looks at the spot, bends, turns the strike, and says how fast to step (along a.to)
  T.track = (u, t, a) => {
    const m = a.m, s = u.size; if (!a.spot || a.on !== t || !R.attached(t, a.spot.i)) { T.mean(u, a, t); if (!a.spot) { a.to = u.h; return 0; } }
    const left = max(0, ((a.row ? a.row.k : 0.5) - a.k) * m.t) / a.speed, lead = min(left, 0.45) * 0.85, top = T.pace(u, m, a.speed);
    if (a.row && left > 0.06 && (a.again || 0) < W.time) { a.again = W.time + 0.08; at(u, t, a.spot, pt); if (a.row.off > 0.1 || hypot(pt[0] - u.p[0], pt[2] - u.p[2]) > a.row.far * s + top * left) { const n = T.spot(u, t, m.name); if (n) a.spot = n; } } // it got away: another one will do
    at(u, t, a.spot, pt); const ik = a.spot.i * 3, half = a.spot.i > HEA ? 0.5 : 0; pt[0] += ((t.vx || 0) * (1 - half) + (t.v ? t.v[ik] : 0) * half) * lead; pt[2] += ((t.vz || 0) * (1 - half) + (t.v ? t.v[ik + 2] : 0) * half) * lead;
    const y = (pt[1] - T.base(u)) / s, dx = pt[0] - u.p[0], dz = pt[2] - u.p[2], l = hypot(dx, dz) / s, q = T.row(u, m.name, y, a.row || (a.row = {})); a.to = l > 0.08 ? atan2(dx, dz) : u.h;
    const best = q.long ? clamp(l, q.best, q.far) : q.best, near = (u.vx * dx + u.vz * dz) / (l * s || 1), lc = left > 0 ? clamp(l - (near * left) / s, min(l, q.near), max(q.near, min(l, q.far))) : l; // how far away the spot will be when the strike arrives
    M.at(u, CHE, [0, 0.19, -0.03], F); const fx = (F[0] - u.p[0]) * sin(u.h) + (F[2] - u.p[2]) * cos(u.h); u.aimP = clamp(atan2(pt[1] - F[1], max(0.16 * s, lc * s - fx)), -1.35, 1.2); u.bow = T.bow(m, y, lc);
    if (!m.whirl) { a.fix[0] = q.turn + clamp(wrap(a.to - u.h), -0.6, 0.6); a.fix[1] = q.tilt; } if (leg(m)) a.dy = m.low ? 0 : clamp(y - HIP + q.tilt, -0.8, 0.62); if (m.whirl) a.low = clamp(y - 1.2, -1, 0.5);
    // the step: he wants to be at the right distance exactly when the strike arrives
    if (left > 0) { const need = (l - best) * s; let v = clamp(need / max(0.07, left), -0.55 * top, top); if (l > q.near + 0.12 && a.k > m.live[0] - 0.22) v = max(v, 0.3 * m.drive * sqrt(s) * min(1.4, a.speed)); return v; } return a.k < m.live[1] && l > q.near + 0.1 && m.drive > 1 ? 0.35 * m.drive * sqrt(s) : 0;
  };
  // a strike at nobody in particular (the player hits the air, a wall, a crate): along the line from his shoulders to point p
  const r1 = {}; T.air = (u, a, p) => {
    const m = a.m, s = u.size; M.at(u, CHE, [0, 0.19, -0.03], F); const tilt = clamp(atan2(p[1] - F[1], hypot(p[0] - F[0], p[2] - F[2]) || 1), -1.2, 1.1), l = T.row(u, m.name, 1.25, r1).best, y = clamp((F[1] - T.base(u)) / s + Math.tan(tilt) * l, 0.1, 2.4), q = T.row(u, m.name, y, r1);
    u.aimP = tilt; u.bow = T.bow(m, y, l); if (m.whirl) a.low = clamp(y - 1.2, -1, 0.5); else a.fix = [q.turn, q.tilt]; if (leg(m)) a.dy = m.low ? 0 : clamp(y - HIP + q.tilt, -0.8, 0.62);
  };
  // can a strike that starts now arrive? -1 too far, 1 too close, 0 good
  T.when = (u, t, name, sp, speed) => {
    const m = A.list[name], s = u.size; at(u, t, sp, pt); const y = (pt[1] - T.base(u)) / s, dx = pt[0] - u.p[0], dz = pt[2] - u.p[2], far = hypot(dx, dz) || 0.01, q = T.row(u, name, y, r0), tc = (q.k * m.t) / speed, g = PUSH(u) * 0.8, top = T.pace(u, m, speed), v0 = (u.vx * dx + u.vz * dz) / far, vt = ((t.vx || 0) * dx + (t.vz || 0) * dz) / far, d = far + clamp(vt, -6, 6) * tc * 0.85;
    const more = ((v0 + min(max(top, v0), v0 + g * tc)) / 2) * tc, less = ((v0 + max(-0.55 * top, v0 - g * tc)) / 2) * tc; r0.l = far / s; r0.y = y; r0.to = atan2(dx, dz); if (d - more > (q.best + 0.35 * (q.far - q.best)) * s) return -1; if (d - less < q.near * s) return 1; return 0;
  }; T.last = r0;
})();
