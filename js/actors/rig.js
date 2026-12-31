// Skeleton rig: joints, blending, two-bone arm IK and all the poses / emotes.
// Every bone is a rigid part, so a whole gang of skeletons is just a few instanced draws.
'use strict';
(() => {
  const HY = window.HY, { sin, cos, abs, max, min, sqrt, PI, acos } = Math;
  const { clamp, sat, smooth, lerp } = HY;

  // joint ids
  const J = { hips: 0, torso: 1, head: 2, jaw: 3, armL: 4, foreL: 5, handL: 6, armR: 7, foreR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15 };
  const NJ = 16;
  const PARENT = [-1, 0, 1, 2, 1, 4, 5, 1, 7, 8, 0, 10, 11, 0, 13, 14];
  const OFF = [0, 0.94, 0, 0, 0.1, 0, 0, 0.607, -0.012, 0, 0, 0, 0.23, 0.478, -0.026, 0, -0.318, 0, 0, -0.284, 0, -0.23, 0.478, -0.026, 0, -0.318, 0, 0, -0.284, 0, 0.1, 0, 0, 0, -0.436, 0, 0, -0.404, 0, -0.1, 0, 0, 0, -0.436, 0, 0, -0.404, 0];
  const L1 = 0.318, L2 = 0.284;
  const JAW_P = [0, -0.036, -0.008]; // hinge of the jaw in skull space

  // ---- small quaternion / matrix kit on flat arrays (no allocations) ----
  const qset = (a, o, x, y, z, w) => { a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = w; };
  // rotation order X * Z * Y: swing forward/back, then sideways, then twist
  const qEuler = (a, o, x, y, z) => {
    const cx = cos(x / 2), sx = sin(x / 2), cy = cos(y / 2), sy = sin(y / 2), cz = cos(z / 2), sz = sin(z / 2);
    qset(a, o, sx * cy * cz - cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz + sx * sy * sz);
  };
  const qnlerp = (a, ao, b, bo, t) => {
    let d = a[ao] * b[bo] + a[ao + 1] * b[bo + 1] + a[ao + 2] * b[bo + 2] + a[ao + 3] * b[bo + 3]; const s = d < 0 ? -1 : 1, u = 1 - t;
    const x = a[ao] * u + b[bo] * t * s, y = a[ao + 1] * u + b[bo + 1] * t * s, z = a[ao + 2] * u + b[bo + 2] * t * s, w = a[ao + 3] * u + b[bo + 3] * t * s;
    d = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1); qset(a, ao, x * d, y * d, z * d, w * d);
  };
  // out = parent * T(off) * R(q) (3x4 affine stored in 16)
  const compose = (out, o, p, po, ox, oy, oz, q, qo) => {
    const x = q[qo], y = q[qo + 1], z = q[qo + 2], w = q[qo + 3];
    const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - w * z), r02 = 2 * (x * z + w * y), r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x), r20 = 2 * (x * z - w * y), r21 = 2 * (y * z + w * x), r22 = 1 - 2 * (x * x + y * y);
    const a = p[po], b = p[po + 1], c = p[po + 2], d = p[po + 4], e = p[po + 5], f = p[po + 6], g = p[po + 8], h = p[po + 9], i = p[po + 10];
    out[o] = a * r00 + d * r10 + g * r20; out[o + 1] = b * r00 + e * r10 + h * r20; out[o + 2] = c * r00 + f * r10 + i * r20; out[o + 3] = 0;
    out[o + 4] = a * r01 + d * r11 + g * r21; out[o + 5] = b * r01 + e * r11 + h * r21; out[o + 6] = c * r01 + f * r11 + i * r21; out[o + 7] = 0;
    out[o + 8] = a * r02 + d * r12 + g * r22; out[o + 9] = b * r02 + e * r12 + h * r22; out[o + 10] = c * r02 + f * r12 + i * r22; out[o + 11] = 0;
    out[o + 12] = p[po + 12] + a * ox + d * oy + g * oz; out[o + 13] = p[po + 13] + b * ox + e * oy + h * oz; out[o + 14] = p[po + 14] + c * ox + f * oy + i * oz; out[o + 15] = 1;
  };
  HY.mcompose = compose; HY.qEuler = qEuler;

  class Rig {
    constructor() {
      this.t = new Float32Array(NJ * 4); this.q = new Float32Array(NJ * 4); this.m = new Float32Array(NJ * 16);
      this.root = new Float32Array(16); this.hip = [0, 0, 0]; this.hipT = [0, 0, 0];
      for (let i = 0; i < NJ; i++) { this.t[i * 4 + 3] = 1; this.q[i * 4 + 3] = 1; }
      this.ik = [null, null]; this.ikW = [0, 0]; this.handL = 0; this.handR = 0; // 0 grip, 1 open, 2 horns
      // what the right hand holds: wrist position, pointing direction and up vector, blended in the skeleton's own frame
      this.h = { on: false, w: 0, frame: 0, blade: false, fore: null, t: new Float32Array(9), c: new Float32Array(9) };
      this.sh = { on: false, w: 0, t: new Float32Array(6), c: new Float32Array(6) }; this.shM = new Float32Array(16); // shield held out in front
    }
    reset() { for (let i = 0; i < NJ; i++) qset(this.t, i * 4, 0, 0, 0, 1); this.hipT[0] = this.hipT[1] = this.hipT[2] = 0; this.ik[0] = this.ik[1] = null; this.handL = this.handR = 0; this.h.on = this.sh.on = false; this.h.fore = null; this.palm = null; }
    set(j, x, y = 0, z = 0) { qEuler(this.t, j * 4, x, y, z); }
    keepLegs() { (this.lg = this.lg || new Float32Array(27)).set(this.t.subarray(40, 64)); this.lg[24] = this.hipT[0]; this.lg[25] = this.hipT[1]; this.lg[26] = this.hipT[2]; }
    backLegs() { this.t.set(this.lg.subarray(0, 24), 40); this.hipT[0] = this.lg[24]; this.hipT[1] = this.lg[25]; this.hipT[2] = this.lg[26]; }
    // readable helpers: fwd = raise forward, out = away from body, twist = turn inward, bend = elbow / knee
    armL(fwd, out, twist, bend, wx = 0, wy = 0, wz = 0) { this.set(4, -fwd, -twist, out); this.set(5, -bend); this.set(6, wx, wy, wz); }
    armR(fwd, out, twist, bend, wx = 0, wy = 0, wz = 0) { this.set(7, -fwd, twist, -out); this.set(8, -bend); this.set(9, wx, -wy, -wz); }
    legL(fwd, out, twist, bend, foot = 0) { this.set(10, -fwd, twist, out); this.set(11, bend); this.set(12, foot); }
    legR(fwd, out, twist, bend, foot = 0) { this.set(13, -fwd, -twist, -out); this.set(14, bend); this.set(15, foot); }
    hips(x, y, z, rx = 0, ry = 0, rz = 0) { this.hipT[0] = x; this.hipT[1] = y; this.hipT[2] = z; this.set(0, rx, ry, rz); }
    torso(x, y = 0, z = 0) { this.set(1, x, y, z); }
    head(x, y = 0, z = 0) { this.set(2, x, y, z); }
    jaw(x) { this.set(3, x); }

    // right-hand grip. frame 0: everything in torso space; frame 1: p = (right, up, forward) along a world-space aim direction d
    grip(frame, px, py, pz, dx, dy, dz, ux, uy, uz, blade = false, fore = null) { const h = this.h, t = h.t; h.on = true; h.frame = frame; h.blade = blade; h.fore = fore; t[0] = px; t[1] = py; t[2] = pz; t[3] = dx; t[4] = dy; t[5] = dz; t[6] = ux; t[7] = uy; t[8] = uz; }
    shieldAt(px, py, pz, nx, ny, nz) { const h = this.sh, t = h.t; h.on = true; t[0] = px; t[1] = py; t[2] = pz; t[3] = nx; t[4] = ny; t[5] = nz; }

    // place the root: position, yaw, uniform scale, optional tumble quaternion (pivots at the waist)
    place(x, y, z, yaw, s = 1, tq = null) {
      const r = this.root, c = cos(yaw) * s, n = sin(yaw) * s;
      if (!tq) { r[0] = c; r[1] = 0; r[2] = -n; r[4] = 0; r[5] = s; r[6] = 0; r[8] = n; r[9] = 0; r[10] = c; r[12] = x; r[13] = y; r[14] = z; }
      else {
        const X = tq.x, Y = tq.y, Z = tq.z, W = tq.w, h = 0.95 * s;
        r[0] = (1 - 2 * (Y * Y + Z * Z)) * s; r[1] = 2 * (X * Y + W * Z) * s; r[2] = 2 * (X * Z - W * Y) * s; r[4] = 2 * (X * Y - W * Z) * s; r[5] = (1 - 2 * (X * X + Z * Z)) * s; r[6] = 2 * (Y * Z + W * X) * s; r[8] = 2 * (X * Z + W * Y) * s; r[9] = 2 * (Y * Z - W * X) * s; r[10] = (1 - 2 * (X * X + Y * Y)) * s;
        r[12] = x - r[4] * 0.95; r[13] = y + h - r[5] * 0.95; r[14] = z - r[6] * 0.95;
      }
      r[15] = 1;
    }
    rootFrom(m, off) { HY.mmul(this.root, m, 0, off); }
    // move current pose toward the target pose, then forward kinematics
    solve(alpha = 1) {
      const { t, q, m, hip, hipT } = this;
      for (let j = 0; j < NJ; j++) qnlerp(q, j * 4, t, j * 4, alpha);
      for (let i = 0; i < 3; i++) hip[i] += (hipT[i] - hip[i]) * alpha;
      compose(m, 0, this.root, 0, OFF[0] + hip[0], OFF[1] + hip[1], OFF[2] + hip[2], q, 0);
      const fk = (j) => { const p = PARENT[j]; compose(m, j * 16, m, p * 16, OFF[j * 3], OFF[j * 3 + 1], OFF[j * 3 + 2], q, j * 4); };
      fk(1); fk(2);
      compose(m, 48, m, 32, JAW_P[0], JAW_P[1], JAW_P[2], q, 12); // the jaw hinges around its own pivot
      for (let k = 0; k < 3; k++) m[60 + k] -= m[48 + k] * JAW_P[0] + m[52 + k] * JAW_P[1] + m[56 + k] * JAW_P[2];
      const goal = this.gripGoal(alpha);
      fk(7); fk(8); this.arm(1, alpha, goal); fk(9); if (goal) this.gripHand();
      if (this.h.fore && this.h.on) { const f = this.h.fore; foreG[0] = f[0] + 0.028 + 0.05; foreG[1] = -(f[2] - 0.05) - 0.072; foreG[2] = f[1] - 0.075; foreG[3] = 9; this.ik[0] = foreG; }
      this.shieldGoal(alpha);
      fk(4); fk(5); this.arm(0, alpha, null); fk(6);
      this.palmW = (this.palmW || 0) + ((this.palm ? 1 : 0) - (this.palmW || 0)) * min(1, alpha * 1.2); if (this.palm) this.palmL = this.palm; if (this.palmW > 0.02) { this.turnHand(6, 1); this.turnHand(9, -1); }
      for (let j = 10; j < NJ; j++) fk(j);
    }
    // blend the held item's placement and return the wrist target in world space
    gripGoal(alpha) {
      const h = this.h, r = this.root, m = this.m; h.w += ((h.on ? 1 : 0) - h.w) * min(1, alpha * 1.3); if (h.w < 0.02) { h.live = false; return null; }
      const s2 = r[4] * r[4] + r[5] * r[5] + r[6] * r[6], s = sqrt(s2), t = h.t, c = h.c;
      if (h.on) {
        let px, py, pz, dx = t[3], dy = t[4], dz = t[5], ux = t[6], uy = t[7], uz = t[8];
        if (h.frame) { // aim frame anchored at the collar bone
          const bx = m[28] + m[20] * 0.46, by = m[29] + m[21] * 0.46, bz = m[30] + m[22] * 0.46; let rx = -dz, rz = dx; const l = 1 / (sqrt(rx * rx + rz * rz) || 1); rx *= l; rz *= l; // right = forward x up
          ux = -rz * dy; uy = rz * dx - rx * dz; uz = rx * dy;
          px = bx + (rx * t[0] + ux * t[1] + dx * t[2]) * s; py = by + (uy * t[1] + dy * t[2]) * s; pz = bz + (rz * t[0] + uz * t[1] + dz * t[2]) * s;
        } else {
          const v = (x, y, z, w, k) => m[16 + k] * x + m[20 + k] * y + m[24 + k] * z + m[28 + k] * w;
          px = v(t[0], t[1], t[2], 1, 0); py = v(t[0], t[1], t[2], 1, 1); pz = v(t[0], t[1], t[2], 1, 2);
          const ex = v(dx, dy, dz, 0, 0) / s, ey = v(dx, dy, dz, 0, 1) / s, ez = v(dx, dy, dz, 0, 2) / s, fx = v(ux, uy, uz, 0, 0) / s, fy = v(ux, uy, uz, 0, 1) / s, fz = v(ux, uy, uz, 0, 2) / s; dx = ex; dy = ey; dz = ez; ux = fx; uy = fy; uz = fz;
        }
        px -= r[12]; py -= r[13]; pz -= r[14]; const k = h.live ? alpha : 1; h.live = true;
        for (let i = 0; i < 3; i++) { const o = i * 4, d = s2; c[i] += ((px * r[o] + py * r[o + 1] + pz * r[o + 2]) / d - c[i]) * k; c[3 + i] += ((dx * r[o] + dy * r[o + 1] + dz * r[o + 2]) / s - c[3 + i]) * k; c[6 + i] += ((ux * r[o] + uy * r[o + 1] + uz * r[o + 2]) / s - c[6 + i]) * k; }
      }
      for (let k = 0; k < 3; k++) { gripG[k] = r[12 + k] + r[k] * c[0] + r[4 + k] * c[1] + r[8 + k] * c[2]; gripD[k] = r[k] * c[3] + r[4 + k] * c[4] + r[8 + k] * c[5]; gripU[k] = r[k] * c[6] + r[4 + k] * c[7] + r[8 + k] * c[8]; }
      gripG[3] = undefined; return gripG;
    }
    gripHand() {
      const m = this.m, w = this.h.w, o = 144, s = sqrt(this.root[4] ** 2 + this.root[5] ** 2 + this.root[6] ** 2); let [dx, dy, dz] = gripD, [ux, uy, uz] = gripU;
      let l = 1 / (sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= l; dy *= l; dz *= l; l = ux * dx + uy * dy + uz * dz; ux -= dx * l; uy -= dy * l; uz -= dz * l; l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= l; uy *= l; uz *= l;
      const b = this.h.blade, yx = b ? -ux : -dx, yy = b ? -uy : -dy, yz = b ? -uz : -dz, zx = b ? dx : ux, zy = b ? dy : uy, zz = b ? dz : uz, xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, B = [xx, xy, xz, 0, yx, yy, yz, 0, zx, zy, zz];
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) m[o + i] = m[o + i] * (1 - w) + B[i] * s * w;
    }
    // both hands held flat on purpose. palm = [fingers x y z, palm normal x y z] for the left hand in torso space, the right one mirrors it
    turnHand(j, sd) {
      const m = this.m, p = this.palmL, w = this.palmW, o = j * 16, s = sqrt(this.root[4] ** 2 + this.root[5] ** 2 + this.root[6] ** 2), v = (x, y, z, k) => (m[16 + k] * x * sd + m[20 + k] * y + m[24 + k] * z) / s; let yx = -v(p[0], p[1], p[2], 0), yy = -v(p[0], p[1], p[2], 1), yz = -v(p[0], p[1], p[2], 2), l = 1 / (sqrt(yx * yx + yy * yy + yz * yz) || 1); yx *= l; yy *= l; yz *= l;
      let xx = -sd * v(p[3], p[4], p[5], 0), xy = -sd * v(p[3], p[4], p[5], 1), xz = -sd * v(p[3], p[4], p[5], 2); l = xx * yx + xy * yy + xz * yz; xx -= yx * l; xy -= yy * l; xz -= yz * l; l = 1 / (sqrt(xx * xx + xy * xy + xz * xz) || 1); xx *= l; xy *= l; xz *= l; const B = [xx, xy, xz, 0, yx, yy, yz, 0, xy * yz - xz * yy, xz * yx - xx * yz, xx * yy - xy * yx];
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) m[o + i] = m[o + i] * (1 - w) + B[i] * s * w;
    }
    shieldGoal(alpha) {
      const h = this.sh, c = h.c, t = h.t, m = this.m; h.w += ((h.on ? 1 : 0) - h.w) * min(1, alpha * 1.3); if (h.w < 0.02) { h.live = false; return; }
      if (h.on) { const k = h.live ? min(1, alpha * 1.5) : 1; h.live = true; for (let i = 0; i < 6; i++) c[i] += (t[i] - c[i]) * k; }
      const S = this.shM; let nx = c[3], ny = c[4], nz = c[5]; let l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; let xx = nz, xz = -nx; l = 1 / (sqrt(xx * xx + xz * xz) || 1); xx *= l; xz *= l; const yx = ny * xz, yy = nz * xx - nx * xz, yz = -ny * xx;
      const v = (o, x, y, z, w) => { for (let k = 0; k < 3; k++) S[o + k] = m[16 + k] * x + m[20 + k] * y + m[24 + k] * z + m[28 + k] * w; S[o + 3] = w; };
      v(0, xx, 0, xz, 0); v(4, yx, yy, yz, 0); v(8, nx, ny, nz, 0); v(12, c[0], c[1], c[2], 1);
      shG[0] = S[12] - S[8] * 0.05 - S[0] * 0.06; shG[1] = S[13] - S[9] * 0.05 - S[1] * 0.06; shG[2] = S[14] - S[10] * 0.05 - S[2] * 0.06; shG[3] = undefined; if (h.on) this.ik[0] = shG;
    }
    // two-bone IK toward a world-space target (left = 0, right = 1)
    arm(side, alpha, goal) { // a goal may carry a joint id as its 4th number: then it is relative to that joint
      let g = goal || this.ik[side]; if (g && g[3] !== undefined) { this.point(g[3], g[0], g[1], g[2], ikP); g = ikP; } this.ikW[side] += ((g ? 1 : 0) - this.ikW[side]) * min(1, alpha * 1.2); const w = this.ikW[side];
      if (g) { const l = (this['g' + side] = this['g' + side] || [0, 0, 0]); l[0] = g[0]; l[1] = g[1]; l[2] = g[2]; }
      if (w < 0.02 || !this['g' + side]) return;
      const G = this['g' + side], m = this.m, u = (side ? 7 : 4) * 16, f = u + 16, s = sqrt(this.root[4] ** 2 + this.root[5] ** 2 + this.root[6] ** 2), a = L1 * s, b = L2 * s;
      const sx = m[u + 12], sy = m[u + 13], sz = m[u + 14]; let dx = G[0] - sx, dy = G[1] - sy, dz = G[2] - sz; let d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-4; dx /= d; dy /= d; dz /= d; d = clamp(d, abs(a - b) + 0.01, (a + b) * 0.995);
      // elbow pole: outwards, down and a little back in torso space
      const T = 16, ps = side ? -1 : 1; let px = m[T] * 0.75 * ps - m[T + 4] * 0.9 - m[T + 8] * 0.25, py = m[T + 1] * 0.75 * ps - m[T + 5] * 0.9 - m[T + 9] * 0.25, pz = m[T + 2] * 0.75 * ps - m[T + 6] * 0.9 - m[T + 10] * 0.25;
      let k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; k = 1 / (sqrt(px * px + py * py + pz * pz) || 1); px *= k; py *= k; pz *= k;
      const ca = (a * a + d * d - b * b) / (2 * a * d), sa = sqrt(max(0, 1 - ca * ca));
      const ex = sx + (dx * ca + px * sa) * a, ey = sy + (dy * ca + py * sa) * a, ez = sz + (dz * ca + pz * sa) * a, hx = sx + dx * d, hy = sy + dy * d, hz = sz + dz * d;
      basis(m, u, sx, sy, sz, ex, ey, ez, px, py, pz, s, w); basis(m, f, ex, ey, ez, hx, hy, hz, px, py, pz, s, w);
    }
    // world position of a point given in joint space
    point(j, x, y, z, out) { const m = this.m, o = j * 16; out[0] = m[o + 12] + m[o] * x + m[o + 4] * y + m[o + 8] * z; out[1] = m[o + 13] + m[o + 1] * x + m[o + 5] * y + m[o + 9] * z; out[2] = m[o + 14] + m[o + 2] * x + m[o + 6] * y + m[o + 10] * z; return out; }
  }
  const ikP = [0, 0, 0], gripG = [0, 0, 0, undefined], gripD = [0, 0, 0], gripU = [0, 0, 0], foreG = [0, 0, 0, 9], shG = [0, 0, 0, undefined];
  // orient a limb segment from A to B (local -Y along the limb, local +Z away from the elbow pole)
  const tmpB = new Float32Array(9);
  function basis(m, o, ax, ay, az, bx, by, bz, px, py, pz, s, w) {
    let yx = ax - bx, yy = ay - by, yz = az - bz; let l = 1 / (sqrt(yx * yx + yy * yy + yz * yz) || 1); yx *= l; yy *= l; yz *= l;
    let zx = -px, zy = -py, zz = -pz; l = zx * yx + zy * yy + zz * yz; zx -= yx * l; zy -= yy * l; zz -= yz * l; l = 1 / (sqrt(zx * zx + zy * zy + zz * zz) || 1); zx *= l; zy *= l; zz *= l;
    const xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, B = tmpB; B[0] = xx; B[1] = xy; B[2] = xz; B[3] = yx; B[4] = yy; B[5] = yz; B[6] = zx; B[7] = zy; B[8] = zz;
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const i = o + c * 4 + k; m[i] = m[i] * (1 - w) + B[c * 3 + k] * s * w; }
    m[o + 12] = m[o + 12] * (1 - w) + ax * w; m[o + 13] = m[o + 13] * (1 - w) + ay * w; m[o + 14] = m[o + 14] * (1 - w) + az * w;
  }

  // piecewise eased keyframes: kf(t, 0,a, 0.2,b, ...)
  const kf = (t, ...k) => { if (t <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (t <= k[i]) { let u = (t - k[i - 2]) / (k[i] - k[i - 2] || 1e-6); u = u * u * (3 - 2 * u); return k[i - 1] + (k[i + 1] - k[i - 1]) * u; } return k[k.length - 1]; };

  // ================================================================= poses
  const Po = {};
  // standing around looking dangerous. hold: 0 empty, 1 one-handed melee, 2 sword + shield, 3 long gun, 4 heavy gun at the hip, 5 launcher on the shoulder
  Po.idle = (r, t, hold = 0, mood = 0) => {
    const b = sin(t * 1.9), s = sin(t * 0.9);
    r.hips(0.015 * s, -0.035 + 0.006 * b, 0, 0, 0.12, 0.02 * s); r.torso(0.06 + 0.018 * b, -0.08 + 0.05 * s, -0.02 * s); r.head(0.05 + 0.02 * b, 0.05 + 0.12 * sin(t * 0.43), 0.03 * s); r.jaw(0.04 + 0.03 * b);
    r.legL(0.1, 0.13, 0.25, 0.16, 0.06); r.legR(-0.08, 0.15, 0.35, 0.14, 0.18);
    Po.hold(r, t, hold, 0);
  };
  // where the free hand supports each two-handed weapon (weapon space)
  const FORE = { shotgun: [0, -0.005, 0.24], rifle: [0, 0.02, 0.21], minigun: [0.0, 0.2, 0.02], launcher: [0, -0.05, 0.2], fireworkGun: [0, -0.06, 0.2], champagne: [0, 0.0, 0.1] };
  HY.FORE = FORE;
  Po.hold = (r, t, hold, run = 0) => {
    const b = sin(t * 1.9), k = b * 0.012;
    if (hold === 0) { r.armL(-0.05 + k * 2, 0.3, 0.35, 0.42, 0, 0, 0.1); r.armR(-0.05 - k * 2, 0.3, 0.35, 0.42, 0, 0, 0.1); }
    else if (hold === 1 || hold === 2) {
      if (hold === 1) r.armL(-0.05 + k, 0.32, 0.4, 0.5); else r.armL(0.5 + k, 0.3, 0.75, 1.35);
      r.armR(0.1, 0.4, 0.1, 0.6); r.grip(0, lerp(-0.4, -0.42, run), lerp(-0.04, 0.02, run) + k, lerp(0.17, -0.1, run), lerp(-0.12, -0.3, run), lerp(0.6, -0.12, run), lerp(0.8, -0.95, run), 0, 0.4, lerp(-0.6, 0.5, run), true);
    } else if (hold === 3) { r.armR(0.34, 0.2, 0.42, 1.2); r.armL(0.75, 0, 0.75, 1.05); r.grip(0, -0.17, 0.05 + k, 0.24, 0.66, -0.28 + run * 0.35, 0.7, 0, 1, 0.2, false, r.fore); }
    else if (hold === 4) { r.armR(-0.12, 0.26, 0.1, 1.42); r.armL(0.62, 0, 0.75, 0.9); r.grip(0, -0.24, 0.0 + k, 0.13, 0.16, -0.18, 0.97, 0, 1, 0.1, false, r.fore); }
    else if (hold === 5) { r.armR(0.72, 0.38, 0.25, 1.9); r.armL(1.05, 0.2, 0.5, 1.45); r.grip(0, -0.215, 0.36 + k, 0.13, 0.03, 0.3, 0.95, 0, 1, -0.2, false, r.fore); }
    else if (hold === 6) { r.armL(-0.05 + k, 0.32, 0.4, 0.5); r.armR(0.3, 0.3, 0.2, 1.4); r.grip(0, -0.27, 0.14 + k - run * 0.03, 0.33, 0.02, 1, 0.1 + run * 0.12, 0, 0, 1, true); } // carrying a milkshake without spilling
  };
  // walk / jog / sprint cycle: p = phase, v = speed in m/s
  Po.move = (r, t, p, v, hold = 0, strafe = 0) => {
    const run = smooth(2.2, 6.5, v), spr = smooth(7, 11, v), A = lerp(0.42, 0.82, run) + spr * 0.18, s = sin(p), c = cos(p);
    const lean = lerp(0.05, 0.2, run) + spr * 0.16;
    r.hips(0.03 * s * (1 - run), -0.045 - 0.03 * run + abs(cos(p)) * lerp(0.028, 0.075, run), 0, lean * 0.3, -0.16 * s, 0.05 * c);
    r.torso(lean, 0.24 * s, -0.05 * c + strafe * 0.1); r.head(-lean * 0.55, -0.1 * s, 0.03 * c); r.jaw(0.05 + 0.1 * run);
    const leg = (ph, L) => {
      const S = sin(ph), C = cos(ph), f = A * S + 0.1 + 0.12 * run, lift = max(0, cos(ph - 0.25)), bend = lerp(0.14, 0.32, run) + lerp(0.75, 1.5, run) * lift * lift * (0.4 + 0.6 * sat(0.6 - S * 0.5)) + spr * lift * 0.3;
      L.call(r, f, 0.05, 0.08, bend, f - bend * 0.9 + 0.28 * max(0, -S) + (C > 0 ? 0.2 : 0));
    };
    leg(p, r.legL); leg(p + PI, r.legR);
    const sw = lerp(0.4, 0.95, run) + spr * 0.2, el = lerp(0.35, 1.35, run);
    if (hold === 0) { r.armL(-sw * s + 0.05, 0.2 + 0.06 * run, 0.35, el + 0.25 * s); r.armR(sw * s + 0.05, 0.2 + 0.06 * run, 0.35, el - 0.25 * s); }
    else { Po.hold(r, t, hold, run); if (hold === 1) r.armL(-sw * s + 0.05, 0.22, 0.35, el + 0.2 * s); if (hold > 2) r.torso(lean * 0.7, 0.1 * s, 0); if (hold < 3) { r.h.t[2] += 0.1 * s * run; r.h.t[1] += 0.03 * c; } }
  };
  // shooting stance: d = world-space aim direction, pitch for the body lean, kick = recoil 0..1
  Po.aim = (r, t, hold, pitch, kick, d) => {
    const p = clamp(pitch, -1.1, 1.2);
    if (hold === 4) { r.torso(0.04 - p * 0.35, -0.32, 0); r.head(-p * 0.4, 0.3, 0); r.grip(1, 0.24, -0.4, 0.16 - kick * 0.05, d[0], d[1], d[2], 0, 1, 0, false, r.fore); }
    else if (hold === 5) { r.torso(0.02 - p * 0.4 - kick * 0.25, -0.22, 0); r.head(-p * 0.4, 0.2, -0.16); r.grip(1, 0.205, -0.06, 0.17 - kick * 0.12, d[0], d[1], d[2], 0, 1, 0, false, r.fore); }
    else { r.torso(0.08 - p * 0.35 - kick * 0.08, -0.42, 0); r.head(-p * 0.4 + 0.04, 0.4, -0.16); r.grip(1, 0.12, -0.06, 0.27 - kick * 0.07, d[0], d[1], d[2], 0, 1, 0, false, r.fore); }
    r.armR(1.0, 0.3, 0.3, 1.0); r.armL(1.2, 0, 0.6, 0.7); r.jaw(0.06 + 0.35 * kick);
  };
  Po.air = (r, t, vy, hold = 0) => {
    const u = sat(vy * 0.08 + 0.5), w = sin(t * 9) * 0.06;
    r.hips(0, 0, 0, 0.1, 0, 0); r.torso(0.12 + 0.12 * (1 - u), 0, w); r.head(-0.1, 0, 0); r.jaw(0.2);
    r.legL(lerp(0.35, 0.95, u) + w, 0.12, 0.1, lerp(0.55, 1.35, u), 0.4); r.legR(lerp(0.05, -0.1, u) - w, 0.14, 0.1, lerp(0.7, 0.85, u), 0.6);
    if (hold < 3) { r.armL(0.35 + w * 2, 0.95 + w, 0.1, 0.6); r.armR(0.3 - w * 2, hold ? 0.8 : 1.0 - w, 0.1, 0.6, hold ? -0.4 : 0, 0, 0); } else Po.hold(r, t, hold, 0);
  };
  Po.jet = (r, t, fwd, hold = 0) => {
    const w = sin(t * 13) * 0.03, l = clamp(fwd, -0.3, 1);
    r.hips(0, 0, 0, 0.1 + l * 0.6, 0, w); r.torso(0.1 + l * 0.15, 0, w); r.head(-0.15 - l * 0.55, 0, 0); r.jaw(0.25);
    r.legL(0.12 - l * 0.25 + w, 0.12, 0.2, 0.45 + w * 2, 0.7); r.legR(-0.02 - l * 0.25 - w, 0.12, 0.2, 0.75 - w * 2, 0.8);
    if (hold < 3) { r.armL(-0.1, 0.55 + w, 0.1, 0.4); r.armR(-0.1, 0.55 - w, 0.1, 0.5, hold ? -0.4 : 0); } else Po.hold(r, t, hold, 0);
  };
  Po.drive = (r, t, steer = 0, bike = false) => {
    if (bike) { r.hips(0, -0.27, -0.12, 0.12, 0, 0); r.torso(0.2, 0, 0); r.head(-0.16, steer * 0.3, 0); r.legL(1.05, 0.34, 0.1, 0.95, 0.2); r.legR(1.05, 0.34, 0.1, 0.95, 0.2); r.armL(1.15 + steer * 0.18, 0.28, 0.1, 0.5); r.armR(1.15 - steer * 0.18, 0.28, 0.1, 0.5); r.jaw(0.12 + 0.05 * sin(t * 3)); }
    else { r.hips(0, -0.52, 0, -0.18, 0, 0); r.torso(0.05, 0, steer * 0.12); r.head(0.02, steer * 0.35, 0); r.legL(1.5, 0.12, 0, 0.9, 0.2); r.legR(1.5, 0.12, 0, 0.9, 0.2); r.armL(1.0 + steer * 0.35, 0.05, 0.2, 0.75); r.armR(1.0 - steer * 0.35, 0.05, 0.2, 0.75); r.jaw(0.1); }
  };
  Po.ride = (r, t, lean = 0) => { r.hips(0, -0.3, 0, 0.15, 0, 0); r.torso(0.15 + lean, 0, 0); r.head(-0.12, 0, 0); r.legL(1.15, 0.6, 0.1, 1.3, 0.3); r.legR(1.15, 0.6, 0.1, 1.3, 0.3); r.armL(0.85, 0.1, 0.3, 0.7); r.armR(0.85, 0.1, 0.3, 0.7); r.jaw(0.2); };

  // melee swings: u in 0..1. kinds: 0-2 punches, 3-4 sword slashes, 6 overhead slam, 7 shield bash
  Po.swing = (r, u, kind) => {
    r.jaw(kf(u, 0, 0.05, 0.3, 0.45, 0.7, 0.4, 1, 0.05)); r.legL(0.3, 0.16, 0.15, 0.4, 0.1); r.legR(-0.22, 0.18, 0.25, 0.3, 0.3); r.hips(0, -0.07, 0);
    if (kind >= 8) { const k = kf(u, 0, 0, 0.16, 0, 0.42, 1, 0.6, 1, 1, 0), hi = kind === 9 ? kf(u, 0, 0.3, 0.2, 1, 0.34, 1, 0.44, 0.15, 1, 0) : 0; r.torso(kf(u, 0, 0, 0.22, kind === 9 ? -0.45 : -0.22, 0.44, kind === 9 ? 0.5 : 0.25, 1, 0), 0, 0); r.head(-0.05, 0, 0); r.hips(0, kf(u, 0, -0.03, 0.25, 0.02, 0.45, kind === 9 ? -0.2 : -0.09, 1, -0.03), 0); Po.clapAt(r, 0, k, hi, 1.15); return; }
    if (kind === 0 || kind === 1) {
      const S = kind ? -1 : 1; r.torso(0.14, S * kf(u, 0, 0, 0.25, -0.5, 0.45, 0.65, 0.7, 0.5, 1, 0), 0); r.head(-0.05, -S * kf(u, 0, 0, 0.25, -0.3, 0.45, 0.5, 1, 0), 0);
      const f = kf(u, 0, 0.5, 0.25, 0.1, 0.45, 1.55, 0.7, 1.3, 1, 0.3), o = kf(u, 0, 0.2, 0.25, 0.3, 0.45, 0.5, 1, 0.25), e = kf(u, 0, 1.6, 0.25, 2.15, 0.45, 0.04, 0.7, 0.7, 1, 1.1);
      if (kind) { r.armL(f, o, 0, e); r.armR(0.75, 0.1, 0.5, 1.9); } else { r.armR(f, o, 0, e); r.armL(0.75, 0.1, 0.5, 1.9); }
    } else if (kind === 2) { r.hips(0, kf(u, 0, -0.03, 0.3, -0.24, 0.5, 0.06, 1, -0.03), 0); r.torso(kf(u, 0, 0, 0.3, 0.45, 0.5, -0.32, 1, 0), kf(u, 0, 0, 0.3, -0.5, 0.5, 0.5, 1, 0), 0); r.armR(kf(u, 0, 0, 0.3, -0.4, 0.5, 2.45, 0.8, 2.3, 1, 0.2), 0.3, 0.1, kf(u, 0, 1, 0.3, 1.5, 0.5, 0.75, 1, 0.8)); r.armL(0.6, 0.3, 0.5, 1.7); const n = kf(u, 0, 0.2, 0.3, 0.8, 0.5, 0.1, 1, 0.2); r.legL(n * 0.6, 0.15, 0.1, n); r.legR(n * 0.2, 0.15, 0.2, n, 0.3); }
    else if (kind === 7) { r.torso(0.18, kf(u, 0, 0, 0.25, 0.45, 0.45, -0.5, 1, 0), 0); r.shieldAt(0.1, 0.28, kf(u, 0, 0.32, 0.25, 0.22, 0.45, 0.62, 1, 0.34), 0.15, 0.05, 1); Po.hold(r, 0, 1, 0); }
    else {
      const K = (o, q) => kf(u, 0, o[0][q], 0.26, o[1][q], 0.4, o[2][q], 0.56, o[3][q], 1, o[0][q]);
      const S = SLASH[kind] || SLASH[3]; r.torso(kf(u, 0, 0.05, 0.26, kind === 6 ? -0.4 : 0.05, 0.45, kind === 6 ? 0.55 : 0.2, 0.8, kind === 6 ? 0.5 : 0.15, 1, 0.05), S.yaw ? kf(u, 0, 0, 0.26, -S.yaw, 0.56, S.yaw, 0.8, S.yaw * 0.7, 1, 0) : 0, 0);
      r.head(-0.05, S.yaw ? -kf(u, 0, 0, 0.26, -S.yaw, 0.56, S.yaw, 1, 0) * 0.7 : 0, 0); r.armL(kind === 6 ? 1.2 : 0.55, 0.3, 0.75, 1.3); r.armR(1, 0.4, 0, 0.8);
      r.grip(0, K(S.p, 0), K(S.p, 1), K(S.p, 2), K(S.d, 0), K(S.d, 1), K(S.d, 2), K(S.e, 0), K(S.e, 1), K(S.e, 2), true, null);
      if (kind === 6) { r.hips(0, kf(u, 0, -0.03, 0.3, 0.02, 0.5, -0.24, 0.8, -0.2, 1, -0.03), 0); r.legL(0.55, 0.15, 0.1, kf(u, 0, 0.2, 0.5, 0.9, 1, 0.2)); r.legR(-0.35, 0.18, 0.2, kf(u, 0, 0.2, 0.5, 0.6, 1, 0.2), 0.35); }
    }
  };
  // wrist path (p), blade direction (d) and edge direction (e) at rest, wind-up, strike, follow-through - torso space
  const SLASH = {
    3: { yaw: 0.6, p: [[-0.4, -0.04, 0.17], [-0.44, 0.46, 0.0], [-0.12, 0.3, 0.54], [0.26, 0.12, 0.4]], d: [[-0.12, 0.6, 0.8], [-0.45, 0.7, -0.55], [-0.5, 0.25, 0.85], [0.85, -0.25, 0.45]], e: [[0, 0.4, -0.6], [0.6, 0.5, 0.4], [0.9, -0.2, 0.5], [0.4, -0.5, -0.7]] },
    4: { yaw: -0.6, p: [[-0.4, -0.04, 0.17], [0.24, 0.38, 0.28], [-0.05, 0.26, 0.56], [-0.5, 0.18, 0.28]], d: [[-0.12, 0.6, 0.8], [0.8, 0.5, -0.25], [0.45, 0.1, 0.88], [-0.92, -0.05, 0.3]], e: [[0, 0.4, -0.6], [-0.4, 0.5, 0.7], [-0.9, 0.0, 0.4], [-0.3, -0.2, -0.9]] },
    6: { yaw: 0, p: [[-0.4, -0.04, 0.17], [-0.1, 0.86, -0.02], [-0.06, 0.5, 0.52], [-0.04, 0.02, 0.5]], d: [[-0.12, 0.6, 0.8], [0.0, 0.45, -0.9], [0.0, 0.7, 0.7], [0.0, -0.3, 0.95]], e: [[0, 0.4, -0.6], [0, 0.9, 0.45], [0, -0.7, 0.7], [0, -0.95, -0.3]] },
  };
  Po.block = (r, t) => { r.torso(0.2, 0.1, 0); r.shieldAt(0.06, 0.3, 0.38, 0.05, 0.05, 1); r.armL(1.15, 0.05, 0.7, 1.15); r.head(0.12, -0.1, 0); r.hips(0, -0.1, 0); r.legL(0.35, 0.2, 0.2, 0.5, 0.1); r.legR(-0.2, 0.22, 0.3, 0.4, 0.35); };
  Po.throwIt = (r, u) => { r.torso(kf(u, 0, 0, 0.35, -0.25, 0.55, 0.3, 1, 0), kf(u, 0, 0, 0.35, 0.6, 0.55, -0.5, 1, 0), 0); r.armR(kf(u, 0, 0.3, 0.35, 2.6, 0.55, 1.4, 1, 0.3), 0.35, 0, kf(u, 0, 0.6, 0.35, 1.5, 0.55, 0.1, 1, 0.5)); };
  Po.hit = (r, u, side = 1) => { const k = kf(u, 0, 0, 0.18, 1, 1, 0); r.torso(-0.35 * k, 0.4 * k * side, 0.15 * k); r.head(-0.4 * k, 0.5 * k * side, 0.25 * k); r.jaw(0.4 * k); r.armL(0.4 * k, 0.4 + 0.5 * k, 0.1, 0.8); r.armR(0.3 * k, 0.4 + 0.5 * k, 0.1, 0.7); };
  Po.flail = (r, t, seed = 0) => { const a = t * 9 + seed, s = sin(a), c = cos(a * 1.13); r.hips(0, 0, 0); r.torso(0.25 * s, 0.35 * c, 0.2 * s); r.head(-0.3 * c, 0.4 * s, 0.2 * c); r.jaw(0.55); r.armL(1.4 + 1.3 * s, 0.9 + 0.5 * c, 0, 0.6 + 0.5 * c); r.armR(1.4 - 1.3 * c, 0.9 + 0.5 * s, 0, 0.6 - 0.5 * s); r.legL(0.5 + 0.8 * c, 0.4, 0, 0.7 + 0.6 * s, 0.4); r.legR(0.5 - 0.8 * s, 0.4, 0, 0.7 - 0.6 * c, 0.4); };
  // clawing out of the ground: u 0..1
  Po.rise = (r, u) => { const k = 1 - u; r.torso(0.5 * k, 0, 0.1 * sin(u * 20) * k); r.head(-0.6 * k, 0.2 * sin(u * 15) * k, 0); r.jaw(0.5 * k + 0.1); r.armL(lerp(0.2, 2.9, k), 0.35, 0, 0.5 + 0.5 * abs(sin(u * 12)) * k); r.armR(lerp(0.2, 2.9, k), 0.35, 0, 0.5 + 0.5 * abs(cos(u * 12)) * k); r.legL(0.4 * k, 0.1, 0, 0.6 * k); r.legR(-0.2 * k, 0.1, 0, 0.5 * k); };
  Po.cower = (r, t) => { const s = sin(t * 26) * 0.03; r.hips(0, -0.4, 0, 0.1, 0, s); r.torso(0.65, 0, s); r.head(0.35, s * 3, s * 2); r.jaw(0.15 + abs(s) * 5); r.armL(2.35, 0.25, 0.6, 2.05 + s); r.armR(2.35, 0.25, 0.6, 2.05 - s); r.legL(1.25, 0.2, 0.1, 1.9, 0.6); r.legR(1.0, 0.25, 0.1, 1.7, 0.7); };

  // ---- meme poses ----
  // The skeleton banging its shield. "beat" is seconds since the last bang, "amp" how hard.
  Po.shieldBang = (r, t, toHit, sinceHit, roar) => {
    const k = sat(1 - sinceHit / 0.09), pre = smooth(0.16, 0.0, toHit); // k = impact flash, pre = strike coming
    const strike = max(pre, sat(1 - sinceHit / 0.13));
    const back = 1 - strike, rr = sin(t * 47) * 0.02 * roar;
    r.hips(0, -0.1 - 0.03 * k, 0, 0.0, -0.1, 0); r.torso(-0.16 * roar + 0.12 + 0.07 * k, 0.12 - 0.2 * strike, rr); r.head(-0.3 * roar + rr, -0.05, rr * 2); r.jaw(0.62 * roar + 0.05);
    r.legL(0.3, 0.26, 0.4, 0.42, 0.1); r.legR(-0.12, 0.28, 0.5, 0.42, 0.42);
    r.shieldAt(0.03, 0.2 - 0.01 * k, 0.33 - 0.035 * k, 0.02, 0.1 - 0.12 * k, 1); r.armL(0.8, 0.2, 0.8, 1.2);
    r.armR(0.6, 0.6, 0.1, 0.8); const e = strike * strike * (3 - 2 * strike), L = (a, b) => lerp(a, b, e);
    r.grip(0, L(-0.6, -0.36), L(0.16, 0.14), L(0.12, 0.5), L(-0.62, 0.93), L(0.72, 0.3), L(0.3, 0.12), L(0.7, -0.1), L(0.5, 0.2), L(0.4, -1), true);
  };
  Po.shout = (r, u) => { // u in seconds, DAH at 0.93
    const pre = smooth(0, 0.8, u), go = smooth(0.86, 0.97, u) * (1 - smooth(1.5, 2.2, u)), wind = pre * (1 - smooth(0.84, 0.95, u));
    r.hips(0, -0.06 - 0.08 * go - 0.04 * wind, 0, 0, 0, 0); r.torso(-0.42 * wind + 0.42 * go, 0, 0); r.head(-0.22 * wind - 0.32 * go + sin(u * 60) * 0.02 * go, 0, 0); r.jaw(0.12 + 0.3 * smooth(0, 0.1, u) * (1 - smooth(0.25, 0.4, u)) + 0.3 * smooth(0.45, 0.55, u) * (1 - smooth(0.68, 0.8, u)) + 0.8 * go);
    r.legL(0.35 * go + 0.1, 0.2, 0.2, 0.3 + 0.2 * go, 0.05); r.legR(-0.25 * go, 0.22, 0.3, 0.25 + 0.15 * go, 0.3);
    r.armL(-0.35 * go - 0.25 * wind, 0.35 + 0.65 * go, 0, 0.75 - 0.3 * go); r.armR(-0.35 * go - 0.25 * wind, 0.35 + 0.65 * go, 0, 0.75 - 0.3 * go);
  };
  Po.snap = (r, u) => { // raise the golden hand, snap at 0.9
    const up = smooth(0, 0.35, u) * (1 - smooth(1.7, 2.2, u)), s = kf(u, 0.72, 0, 0.88, 1, 0.94, -1, 1.2, 0);
    r.torso(-0.06 * up, 0.12 * up, 0); r.head(-0.08 * up, 0.12 * up, 0.05 * up); r.jaw(0.03);
    r.armL(1.3 * up, 0.42, 0.2, 1.15 * up + 0.35 + 0.1 * s, -0.25 * s, 0, 0.3 * s); r.armR(-0.05, 0.28, 0.35, 0.4); r.handL = u < 0.9 ? 0 : 1;
  };
  // "Yummers": a smug look, then one finger into the belly. goal = the poke point in torso space, contact at 1.0
  const POKE = [-0.2, 0.2, 0.3];
  Po.poke = (r, u, goal) => {
    const up = smooth(0.05, 0.4, u) * (1 - smooth(1.42, 1.7, u)), k = kf(u, 0.84, 0, 1.0, 1, 1.34, 1, 1.6, 0), wag = sin(u * 13) * 0.03 * up * (1 - k);
    r.hips(0, -0.04 - 0.03 * k, 0.03 * k, 0, 0, 0); r.torso(0.1 * up + 0.2 * k, 0.32 * up + 0.1 * k, 0); r.head(-0.05 * up, -0.3 * up, 0.24 * up - 0.1 * k); r.jaw(kf(u, 0.14, 0.03, 0.22, 0.3, 0.36, 0.26, 0.44, 0.02, 0.5, 0.03, 0.56, 0.2, 0.66, 0.12, 0.78, 0.04)); r.legL(0.12 + 0.2 * k, 0.12, 0.2, 0.2 + 0.2 * k, 0.05); r.legR(-0.12 - 0.12 * k, 0.14, 0.3, 0.18, 0.25);
    r.armL(-0.28 * up, 0.42, 0.9, 0.9 * up + 0.3); // the other hand rests on the hip
    const g = goal || [-0.1, 0.05, 0.62], L = (i) => lerp(POKE[i], g[i], k) + (i === 1 ? wag : 0); let dx = g[0] - POKE[0], dy = g[1] - POKE[1], dz = g[2] - POKE[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const rise = (1 - k) * 0.55; r.armR(0.9 * up, 0.25, 0.3, 1.5 * up); if (up > 0.25) r.grip(0, L(0), L(1), L(2), dx, dy + rise, dz, 0, 1, -0.3, false); r.handR = 3;
  };
  // the moment it dawns on you that you are about to be dairy
  Po.shocked = (r, t, k) => { const q = sin(t * 61) * 0.03 * k; r.hips(0, 0.03 * k, -0.05 * k, 0, 0, 0); r.torso(-0.3 * k, 0, q); r.head(-0.35 * k + 0.4 * (1 - k), 0, q); r.jaw(0.05 + 0.85 * k); r.armL(0.9 * k, 0.3 + 1.0 * k, 0, 0.4 + 0.9 * k); r.armR(0.9 * k, 0.3 + 1.0 * k, 0, 0.4 + 0.9 * k); r.legL(0.1, 0.12 + 0.1 * k, 0.1, 0.15); r.legR(-0.05, 0.12 + 0.1 * k, 0.1, 0.15); r.handL = r.handR = 1; };
  // straw to the teeth, head back
  Po.drink = (r, u) => { const k = smooth(0, 0.22, u) * (1 - smooth(0.86, 1, u)), g = sin(u * 60) * 0.012 * k; r.torso(-0.1 * k, 0, 0); r.head(-0.2 * k + g, 0.05 * k, 0); r.jaw(0.05 + 0.08 * k + g * 2); r.armL(-0.05, 0.35, 0.5, 0.7); r.armR(0.9, 0.3, 0.2, 1.6); r.grip(0, lerp(-0.27, -0.09, k), lerp(0.14, 0.42, k) + g, lerp(0.33, 0.3, k), lerp(0.02, 0.12, k), lerp(1, 0.86, k), lerp(0.1, -0.42, k), 0, 0, 1, true); };
  Po.tpose = (r, t) => { const b = sin(t * 2) * 0.008; r.hips(0, b, 0); r.torso(0, 0, 0); r.head(0, 0, 0); r.jaw(0); r.legL(0, 0.0, 0, 0); r.legR(0, 0.0, 0, 0); r.armL(0, PI / 2, 0, 0); r.armR(0, PI / 2, 0, 0); r.handL = r.handR = 1; };
  Po.guitar = (r, t) => { // power stance, windmill every fourth beat
    const bt = t * 2.6, b = bt % 1, bar = Math.floor(bt) % 8, hb = sin(b * PI), wind = bar === 7;
    r.hips(0.05 * sin(bt * PI), -0.2 + 0.05 * hb, 0, -0.16, 0, 0.06 * sin(bt * PI)); r.torso(-0.12 + 0.12 * hb, 0.1, 0.12 * sin(bt * PI)); r.head(0.62 * hb - 0.25, 0.1, 0); r.jaw(0.35);
    r.legL(0.35, 0.42, 0.3, 0.62, 0.1); r.legR(-0.05, 0.45, 0.4, 0.55, 0.35);
    r.armL(0.95, 0.52, 0.25, 1.15 + 0.12 * sin(bt * 4.4), 0, 0, 0);
    if (wind) r.armR(-b * PI * 2 + 0.5, 0.25, 0, 0.1); else r.armR(0.38 + 0.2 * sin(bt * PI * 4), 0.2, 0.72, 1.12 + 0.2 * sin(bt * PI * 4));
    r.handL = 0; r.handR = 0;
  };
  Po.doot = (r, t, blow) => { r.hips(0, -0.05 - 0.05 * blow, 0, 0, 0, 0); r.torso(-0.22 * blow, 0, 0); r.head(-0.15 * blow, 0, 0); r.jaw(0.05); r.legL(0.12, 0.15, 0.3, 0.2 + 0.1 * blow, 0.05); r.legR(-0.05, 0.17, 0.3, 0.2 + 0.1 * blow, 0.2); r.armL(1.2, 0.2, 0.35, 1.3); r.armR(1.2, 0.2, 0.35, 1.3); r.ik[0] = DOOT_L; r.ik[1] = DOOT_R; };
  const DOOT_L = [0.075, -0.2, 0.27, 2], DOOT_R = [-0.075, -0.12, 0.34, 2];
  // dance moves used for the party truce and the dance emote
  Po.dance = (r, t, style = 0) => {
    if (style === 4) return Po.clap(r, t); // somebody started a slow clap
    const b = t * 2.1 * PI, s = sin(b), c = cos(b), h = abs(sin(b)); r.jaw(0.15 + 0.2 * h);
    if (style === 0) { r.hips(0.09 * s, -0.09 + 0.06 * h, 0, 0, 0.3 * s, 0.1 * s); r.torso(0.05, -0.35 * s, -0.12 * s); r.head(0.2 * h, 0.25 * s, 0.12 * s); r.armL(1.7 + 0.5 * s, 0.5, 0.2, 1.4 + 0.4 * c); r.armR(1.7 - 0.5 * s, 0.5, 0.2, 1.4 - 0.4 * c); r.legL(0.15 + 0.2 * s, 0.22, 0.3, 0.35 + 0.25 * s, 0.1); r.legR(0.15 - 0.2 * s, 0.22, 0.3, 0.35 - 0.25 * s, 0.1); r.handL = r.handR = 2; }
    else if (style === 1) { r.hips(0, -0.18 + 0.1 * h, 0, 0, 0, 0); r.torso(0.25, 0, 0.16 * s); r.head(-0.1 + 0.45 * h, 0, 0); r.armL(0.55, 0.9 + 0.4 * s, 0, 1.7); r.armR(0.55, 0.9 - 0.4 * s, 0, 1.7); r.legL(0.5 + 0.35 * s, 0.35, 0.3, 0.9, 0.2); r.legR(0.5 - 0.35 * s, 0.35, 0.3, 0.9, 0.2); }
    else if (style === 2) { const k = (t * 0.55 % 1) * PI * 2; r.hips(0, -0.05 + 0.04 * h, 0, 0, k, 0); r.torso(0, 0, 0.1 * s); r.head(0, 0.4 * s, 0); r.armL(0.1, 1.5 + 0.3 * s, 0, 0.4); r.armR(0.1, 1.5 - 0.3 * s, 0, 0.4); r.legL(0.1, 0.12, 0, 0.2 + 0.25 * h); r.legR(0.1, 0.12, 0, 0.45 - 0.25 * h); r.handL = r.handR = 1; }
    else { r.hips(0.12 * s, -0.06 + 0.05 * h, 0, 0, 0, 0.08 * s); r.torso(0, 0, -0.18 * s); r.head(0, 0, -0.16 * s); r.armL(2.7, 0.3 + 0.25 * s, 0, 0.35 + 0.2 * h); r.armR(2.7, 0.3 - 0.25 * s, 0, 0.35 + 0.2 * h); r.legL(0.08, 0.18 + 0.06 * s, 0.2, 0.22 + 0.14 * s); r.legR(0.08, 0.18 - 0.06 * s, 0.2, 0.22 - 0.14 * s); r.handL = r.handR = 1; }
  };
  Po.rattle = (r, t) => { // rattle me bones: everything shakes on the xylophone beat
    const b = t * 2.33 * PI, s = sin(b), q = sin(t * 38) * 0.05, h = abs(s); r.hips(0.1 * s, -0.14 + 0.09 * h, 0, 0, 0.25 * s, 0.14 * s + q); r.torso(0.1 + q, -0.3 * s, -0.2 * s); r.head(q * 2, 0.5 * s, 0.24 * s + q); r.jaw(0.12 + 0.35 * abs(sin(b * 2)));
    r.armL(0.9 + 0.7 * s + q, 0.75, 0.2, 1.5 - 0.4 * s); r.armR(0.9 - 0.7 * s - q, 0.75, 0.2, 1.5 + 0.4 * s); r.legL(0.35 + 0.35 * s, 0.35, 0.5, 0.75 + 0.3 * s, 0.1); r.legR(0.35 - 0.35 * s, 0.35, 0.5, 0.75 - 0.3 * s, 0.1); r.handL = r.handR = 1;
  };
  Po.uncanny = (r, t, u) => { // stands far too still, then the head slowly turns too far
    const k = smooth(0, 1, u); r.hips(0, 0, 0); r.torso(-0.05 * k, 0, 0); r.head(-0.12 * k, 0, 0.42 * k + sin(t * 33) * 0.02 * k); r.jaw(0.25 * k + (u > 0.75 ? 0.25 : 0)); r.legL(0, 0.06, 0, 0.02); r.legR(0, 0.06, 0, 0.02); r.armL(-0.08, 0.1, 0, 0.05); r.armR(-0.08, 0.1, 0, 0.05); r.handL = r.handR = 1;
  };
  Po.unwell = (r, t, u) => { // "I don't feel so good..."
    const k = smooth(0, 0.25, u), s = sin(t * 3) * 0.05; r.hips(0, -0.06 - 0.1 * smooth(0.4, 1, u), 0, 0, 0, s); r.torso(0.2 * k, 0.1 * s, s); r.head(0.42 * k, 0, 0.12); r.jaw(0.2 + 0.12 * sin(t * 5)); r.legL(0.12, 0.12, 0, 0.3 * k, 0.1); r.legR(-0.08, 0.12, 0, 0.35 * k, 0.3); r.armL(0.95 * k, 0.2, 0.35, 0.95 + 0.1 * s); r.armR(0.95 * k, 0.2, 0.35, 0.95 - 0.1 * s); r.handL = r.handR = 1;
  };
  Po.toast = (r, t) => { const s = sin(t * 2.5) * 0.06; r.hips(0, -0.03, 0, 0, 0.15, 0); r.torso(-0.08, 0.1, 0.05 + s * 0.5); r.head(-0.25, 0.1, s); r.jaw(0.35 + 0.15 * sin(t * 6)); r.legL(0.1, 0.15, 0.3, 0.15); r.legR(-0.05, 0.16, 0.3, 0.12, 0.15); r.armR(2.45 + s, 0.25, 0, 0.35); r.armL(0.1, 0.35, 0.5, 1.2); r.handL = 2; };
  Po.hellyeah = (r, t) => { const b = t * 2.4, h = abs(sin(b * PI)); r.hips(0, -0.16 + 0.05 * h, 0, 0, 0, 0); r.torso(-0.25 + 0.2 * h, 0, 0); r.head(-0.35 + 0.5 * h, 0, 0); r.jaw(0.55); r.legL(0.25, 0.4, 0.3, 0.5, 0.1); r.legR(0.05, 0.42, 0.4, 0.45, 0.25); r.armL(2.3 - 0.4 * h, 0.75, 0, 0.55); r.armR(2.3 - 0.4 * h, 0.75, 0, 0.55); r.handL = r.handR = 2; };

  // the clapping cat. k: 0 = arms wide open, 1 = palms together. high: 0 at the belly, 1 over the head
  const CL = [0, 0, 0, 1], CR = [0, 0, 0, 1], PALM = [0, 0, 0, 0, 0, 0];
  Po.clapAt = (r, t, k, high = 0, wide = 1) => {
    const e = k * k * (3 - 2 * k), o = 1 - e, x = 0.03 + 0.36 * wide * o, y = lerp(lerp(0.2, 0.27, o), lerp(0.66, 0.6, o), high), z = lerp(0.36, 0.26 - 0.04 * wide, o) - 0.08 * high; CL[0] = x; CR[0] = -x; CL[1] = CR[1] = y; CL[2] = CR[2] = z; r.ik[0] = CL; r.ik[1] = CR;
    r.armL(1 + high, 0.4 + 0.5 * o, 0.2, 1); r.armR(1 + high, 0.4 + 0.5 * o, 0.2, 1); PALM[0] = 0.55 * o; PALM[1] = lerp(0.62, 1, high) + 0.25 * o; PALM[2] = lerp(0.8, 0.25, high) * (1 - 0.35 * o); PALM[3] = -1; PALM[4] = 0.25 * o; PALM[5] = 0.55 * o; r.palm = PALM; r.handL = r.handR = 1;
  };
  Po.clap = (r, t, bps = 1.9, high = 0) => { // clapping along, leaning into every single one
    const u = (t * bps) % 1, k = u < 0.24 ? smooth(0, 0.22, u) : 1 - smooth(0.3, 0.72, u), b = sin(t * bps * PI); r.hips(0.02 * b, -0.05 - 0.02 * k, 0, 0.05, 0.05 * b, 0.03 * b); r.legL(0.12, 0.16, 0.25, 0.2, 0.05); r.legR(-0.06, 0.18, 0.35, 0.18, 0.18); r.torso(-0.1 + 0.16 * k, 0.05 * b, 0.05 * b); r.head(-0.08 + 0.14 * k, 0.06 * sin(t * 0.9), 0.09 * b); r.jaw(0.1 * (1 - k)); Po.clapAt(r, t, k, high); return k;
  };

  HY.J = J; HY.NJ = NJ; HY.Rig = Rig; HY.poses = Po; HY.kf = kf;
})();
