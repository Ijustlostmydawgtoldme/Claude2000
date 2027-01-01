// The nervous system. There is no animation clip anywhere in the game: every step, swing and fall is worked out here,
// sixty times a second, as targets for the ragdoll's muscles.
//   balance  - an invisible sense of balance carries the trunk, as long as a foot can reach the ground
//   feet     - step planner: feet stay planted in the world and step to where the body is about to be (so a shove makes a fighter stumble)
//   arms     - swing, guard, strike, or react: windmill, clutch a wound, brace for the fall, protect the head, flail in the air
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body, phys: P, ragdoll: R, clamp, sat, lerp, smooth, wrap, DEG, TAU } = DW;
  const { B, NB, PEL, BEL, CHE, HEA, UAL, LAL, UAR, LAR, THL, CAL, FOL, THR, CAR, FOR, armU, armF, legU, legF, ankle: ANK, pelH } = body;
  const { sin, cos, sqrt, abs, min, max, PI, acos, atan2, hypot, floor, exp } = Math;
  const M = (DW.motor = { time: 0, H: [34, 900, 26, 620] }); // H: speed and strength of the balance springs of pelvis and chest

  // what each part needs to be carried by the sense of balance
  const CARRY = new Float32Array(NB).fill(1); CARRY[UAL] = CARRY[UAR] = CARRY[LAL] = CARRY[LAR] = 0.85; CARRY[THL] = CARRY[THR] = 0.75; CARRY[CAL] = CARRY[CAR] = 0.35; CARRY[FOL] = CARRY[FOR] = 0;
  const LIMP = new Float32Array(NB).fill(2.2); LIMP[BEL] = LIMP[CHE] = 13; LIMP[HEA] = 4; LIMP[THL] = LIMP[THR] = 6; LIMP[CAL] = LIMP[CAR] = 3; LIMP[FOL] = LIMP[FOR] = 1.4; LIMP[LAL] = LIMP[LAR] = 1.4;
  const PIN = B.map((b) => b.pin);

  M.init = (u, heading) => {
    Object.assign(u, { mode: 'stand', modeT: 0, h: heading, face: heading, want: [0, 0], look: null, bal: 1, stag: 0, tilt: 0, crouch: 0, crouchNow: 0, air: 0, gy: 0, gn: [0, 1, 0], onto: null, down: 0, gait: Math.random(), spd: 0, vx: 0, vy: 0, vz: 0, str: 1, calm: 0, throes: 0, lean: [0, 0], hov: 0, kick: null, sway: Math.random() * 9 });
    u.weak = new Float32Array(NB); u.feet = [0, 1].map((i) => ({ on: true, p: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1, dur: 0.3, cyc: -1, yaw: heading, yaw0: heading })); u.tq = Array.from({ length: NB }, () => [0, 0, 0, 1]); u.ta = new Float32Array(NB); u.hz = new Float32Array(NB);
    u.wrist = [[0, 0, 0, 1], [0, 0, 0, 1]]; u.rx = { clutch: null, flinch: 0, fx: 0, fz: 0, burn: 0, shock: 0, choke: 0, guard: 0 }; u.pose = null; u.grip = [1, 1];
    const s = u.size; for (const f of [0, 1]) { const k = f ? -1 : 1, F = u.feet[f]; F.p[0] = u.p[0] + cos(heading) * 0.12 * s * k; F.p[1] = u.p[1] - pelH * s; F.p[2] = u.p[2] - sin(heading) * 0.12 * s * k; V.copy(F.to, F.p); } u.gy = u.p[1] - pelH * s;
  };
  M.go = (u, mode) => { if (u.mode === mode) return; u.mode = mode; u.modeT = 0; if (mode === 'fall') { u.stag = 0; u.hov = 0; } };

  // ---- inverse kinematics: turns "hand there" or "foot there" into joint targets ----
  const S = [0, 0, 0], d = [0, 0, 0], e = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], q = [0, 0, 0, 1], qq = [0, 0, 0, 1], t3 = [0, 0, 0], t4 = [0, 0, 0], bq = [0, 0, 0, 1];
  const quat = (u, i, o) => { const a = u.q, k = i * 4; o[0] = a[k]; o[1] = a[k + 1]; o[2] = a[k + 2]; o[3] = a[k + 3]; return o; };
  const at = (u, i, l, o) => { quat(u, i, bq); Q.rot(o, bq, l); const s = u.size, k = i * 3; o[0] = u.p[k] + o[0] * s; o[1] = u.p[k + 1] + o[1] * s; o[2] = u.p[k + 2] + o[2] * s; return o; }; // l in GLB-size units
  M.at = at; M.quat = quat;
  // root joint position S, goal T, pole (where elbow or knee should point), bone lengths. Writes the upper bone's world turn into q and returns the bend.
  const bend = (T, pole, L1, L2, knee) => {
    V.sub(d, T, S); let D = V.len(d) || 1e-4; V.mul(d, d, 1 / D); D = clamp(D, abs(L1 - L2) * 1.05 + 0.02, (L1 + L2) * 0.996); const a = V.dot(pole, d); e[0] = pole[0] - d[0] * a; e[1] = pole[1] - d[1] * a; e[2] = pole[2] - d[2] * a; const l = V.len(e); if (l < 1e-3) { e[0] = d[2]; e[1] = 0; e[2] = -d[0]; } V.norm(e, e);
    const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), A = acos(ca), sa = sin(A), cb = clamp((L2 * L2 + D * D - L1 * L1) / (2 * L2 * D), -1, 1);
    Y[0] = -(d[0] * ca + e[0] * sa); Y[1] = -(d[1] * ca + e[1] * sa); Y[2] = -(d[2] * ca + e[2] * sa); V.cross(X, d, e); if (knee) V.mul(X, X, -1); V.cross(Z, X, Y); Q.basis(q, X, Y, Z); return A + acos(cb);
  };
  const fore = [[0, 0, 0, 1], [0, 0, 0, 1]]; // where the forearms should point (world), for the wrists
  // arm: k 0 right, 1 left. Blends its result over what is already there with weight w
  const mix = (u, i, t, w) => { const o = u.tq[i]; if (w >= 0.999) Q.copy(o, t); else if (w > 0.001) Q.slerp(o, o, t, w); };
  const armIK = (u, k, T, pole, w = 1) => { const a = k ? UAL : UAR, f = k ? LAL : LAR, s = u.size; at(u, CHE, PIN[a], S); const r = bend(T, pole, armU * s, armF * s, false); mix(u, a, Q.rel(qq, quat(u, CHE, bq), q), w); u.ta[f] = lerp(u.ta[f], -r, w); Q.axis(qq, 1, 0, 0, -r); Q.mul(fore[k], q, qq); };
  const armAng = (u, k, flex, out, twist, elbow, w = 1) => { const a = k ? UAL : UAR, f = k ? LAL : LAR, m = k ? 1 : -1; Q.axis(q, 1, 0, 0, -flex); Q.axis(qq, 0, 0, 1, out * m); Q.mul(q, qq, q); Q.axis(qq, 0, 1, 0, twist * m); Q.mul(q, q, qq); mix(u, a, q, w); u.ta[f] = lerp(u.ta[f], -elbow, w); };
  const legIK = (u, k, T, pole, pitch, yaw, w = 1, sink = 0) => {
    const a = k ? THL : THR, c = k ? CAL : CAR, o = k ? FOL : FOR, s = u.size; at(u, PEL, PIN[a], S); S[1] -= sink; const r = bend(T, pole, legU * s, legF * s, true); mix(u, a, Q.rel(qq, quat(u, PEL, bq), q), w); u.ta[c] = lerp(u.ta[c], r, w);
    Q.axis(qq, 1, 0, 0, r); Q.mul(q, q, qq); t3[0] = sin(yaw) * cos(pitch); t3[1] = -sin(pitch); t3[2] = cos(yaw) * cos(pitch); Q.unrot(t3, q, t3); u.ta[o] = lerp(u.ta[o], atan2(-t3[1], t3[2]), w);
  };
  const legAng = (u, k, flex, out, knee, foot, w = 1) => { const a = k ? THL : THR, c = k ? CAL : CAR, o = k ? FOL : FOR, m = k ? 1 : -1; Q.axis(q, 1, 0, 0, -flex); Q.axis(qq, 0, 0, 1, out * m); Q.mul(q, qq, q); mix(u, a, q, w); u.ta[c] = lerp(u.ta[c], knee, w); u.ta[o] = lerp(u.ta[o], foot, w); };
  Object.assign(M, { armIK, armAng, legIK, legAng });

  const probe = [0, 0, 0], ray = [0, 0, 0];
  const floorAt = (u, x, z, top, reach) => { probe[0] = x; probe[1] = top; probe[2] = z; ray[0] = 0; ray[1] = -reach; ray[2] = 0; return P.ray(probe, ray); };
  const clutchable = (u, k) => R.attached(u, k ? LAL : LAR) && !u.broken[k ? UAL : UAR] && !u.broken[k ? LAL : LAR];

  // a leap: the whole body gets this speed and flies until it lands. Calls done(u) on landing
  M.leap = (u, x, y, z, done) => { if (u.mode !== 'stand') return false; for (let i = 0; i < NB; i++) P.setV(u.bodies[i], x + (u.v[i * 3] - u.vx) * 0.3, y, z + (u.v[i * 3 + 2] - u.vz) * 0.3); u.leap = (2 * max(0, y)) / 9.81 + 2.5; u.leapT = 0; u.onLand = done || null; return true; };

  // ---- one tick of one fighter ----
  M.tick = (u, dt) => {
    const { p, v, size: s, hz, rx } = u, rt = sqrt(s); u.modeT += dt; const m = u.mode;
    // how the trunk moves and leans
    const cx = CHE * 3, px = PEL * 3; u.vx = v[px] * 0.4 + v[cx] * 0.6; u.vy = v[px + 1] * 0.5 + v[cx + 1] * 0.5; u.vz = v[px + 2] * 0.4 + v[cx + 2] * 0.6; u.spd = hypot(u.vx, u.vz);
    quat(u, CHE, bq); const up = 1 - 2 * (bq[0] * bq[0] + bq[2] * bq[2]); u.tilt = acos(clamp(up, -1, 1)); for (let i = 0; i < NB; i++) if (u.weak[i] > 0) u.weak[i] = max(0, u.weak[i] - dt * 2.4);
    if (rx.flinch > 0) rx.flinch = max(0, rx.flinch - dt * 2.6); if (rx.clutch && (rx.clutch.t -= dt) <= 0) rx.clutch = null; if (u.stag > 0) u.stag = max(0, u.stag - dt);
    if (m === 'frozen') return; if (m === 'dead') { dying(u, dt); return apply(u); }

    // what is under the fighter
    const legs = legPower(u), wing = !!u.def.fly, g = floorAt(u, p[px], p[px + 2], p[px + 1] + 0.25 * s, pelH * s * (u.fly ? 30 : 1.75) + 0.25 * s); u.under = g ? g.p[1] : -1e9; if (g) { u.gy = lerp(u.gy, g.p[1], abs(u.gy - g.p[1]) > 1.2 * s ? 1 : 0.35); V.copy(u.gn, g.n); u.onto = g.tag; u.high = p[px + 1] - g.p[1]; } else u.high = 1e9;
    u.lame = legs < 0.35 && !wing; const near = u.high < pelH * s * 1.3, firm = (u.firm = clamp(1 + 0.16 * (u.poise - 1), 1, 3)); if (u.fresh > 0) u.fresh -= dt; // firm: how hard it is to keep this one on the floor
    if (m === 'stand') {
      if (u.leap > 0) { u.leap -= dt; u.leapT += dt; u.air = 0; if (u.leapT > 0.12 && u.vy < 0.6 && u.high < pelH * s * 1.02 - u.vy * dt * 1.5) { u.leap = 0; u.crouchNow = 0.34; u.bal = max(u.bal, 0.7); const f = u.onLand; u.onLand = null; DW.world.stopAll(u, 0.3); DW.world.fx('land', { u, p: [p[px], u.gy, p[px + 2]], v: -u.vy }); if (f) f(u); } }
      else if (!u.fly) { if (near) u.air = 0; else if ((u.air += dt) > 0.14 + 0.16 * (firm - 1) + 0.16 * max(0, u.agile - 1)) M.go(u, 'fall'); }
      u.bal = min(1, u.bal + dt * (u.stag > 0 ? 0.25 : 0.55) * u.poise); const off = hypot(u.vx - u.want[0], u.vz - u.want[1]);
      if (u.bal <= 0 || u.tilt > (58 + 4 * firm) * DEG + (u.pose && u.pose.bow > 0 ? u.pose.bow * 0.5 : 0) || (off > (5.2 + 2 * u.bal) * rt * firm * max(1, u.speed / 5) && !u.fly && !u.dash && !(u.leap > 0)) || u.lame) { M.go(u, 'fall'); u.down = max(u.down, 0.35 + Math.random() * 0.5); }
    } else if (m === 'fall') { u.air = near ? 0 : u.air + dt; const slow = hypot(u.vx, u.vy, u.vz) < 1.1 * rt * firm, low = u.high < 0.55 * s; u.calm = slow && low ? u.calm + dt : max(0, u.calm - dt); if (u.calm > 0.16 / firm) { u.calm = 0; M.go(u, 'down'); } else if (u.fly && u.modeT > 1.1 && u.hp > 0) M.go(u, 'stand'); }
    else if (m === 'down') { if (!near && u.vy < -2) M.go(u, 'fall'); else if (u.modeT > u.down / firm && (legs > 0.35 || wing)) { u.down = 0; M.go(u, 'rise'); riseFeet(u); } }
    else if (m === 'rise') { if (!near) M.go(u, 'fall'); else if (u.modeT > u.riseT) { u.bal = max(u.bal, 0.7); u.fresh = 0.5 + 0.6 * firm; M.go(u, 'stand'); } }

    if (u.mode === 'stand' || u.mode === 'rise') upright(u, dt, legs); else tumble(u, dt);
    apply(u);
  };
  const legPower = (u) => { const one = (a, c) => (R.attached(u, c) ? (u.broken[a] || u.broken[c] ? 0.4 : 1) : 0); return min(one(THL, CAL), one(THR, CAR)) * 0.5 + max(one(THL, CAL), one(THR, CAR)) * 0.5; };
  const riseFeet = (u) => { u.riseT = (1.05 + Math.random() * 0.25) * sqrt(u.size) / sqrt((u.agile || 1) * (u.firm || 1)); u.riseLeg = Math.random() < 0.5 ? 0 : 1; quat(u, PEL, bq); Q.rot(t3, bq, [0, 0, 1]); if (hypot(t3[0], t3[2]) > 0.35) u.h = atan2(t3[0], t3[2]); for (const f of [0, 1]) { const F = u.feet[f], i = f ? FOR : FOL; F.on = true; F.t = 1; F.p[0] = u.p[i * 3]; F.p[2] = u.p[i * 3 + 2]; F.p[1] = u.gy; F.yaw = u.h; V.copy(F.from, F.p); } };

  // ---- on his feet (or getting there) ----
  const handR = [0, 0, 0], handL = [0, 0, 0], pole = [0, 0, 0], eu = [0, 0, 0, 1], yw = [0, 0, 0, 1], frame = [0, 0, 0], foot = [0, 0, 0], rest = [0, 0, 0];
  const upright = (u, dt, legs) => {
    const { p, size: s, rx } = u, rt = sqrt(s), G = -P.gravity, px = PEL * 3, rise = u.mode === 'rise' ? sat(u.modeT / u.riseT) : 1, fly = !!u.fly && rise === 1, act = u.pose;
    // facing
    u.h = DW.turn(u.h, u.face, (u.stag > 0 ? 2.5 : 9) * dt * (rise < 1 ? 0.5 : 1) / rt); const sh = sin(u.h), ch = cos(u.h), fwdV = u.vx * sh + u.vz * ch, sideV = u.vx * ch - u.vz * sh, wantS = hypot(u.want[0], u.want[1]);
    const air = u.leap > 0, moving = rise === 1 && !fly && !air && (wantS > 0.25 || u.spd > 0.55 * rt), run = smooth(1.6, 5, u.spd / rt), limp = legs < 0.9 ? 1 : 0;

    // ---- feet: a gait clock while moving, single corrective steps while standing ----
    const freq = clamp(0.92 + (0.24 * u.spd) / s, 0.9, 2.6) / rt, sw = lerp(0.42, 0.64, run), T = 1 / freq; if (moving) u.gait += dt * freq; const swinging = moving ? -cos(TAU * (u.gait + 0.5 - sw)) : 0; // +1 when the left leg is furthest forward
    const cap = u.stag > 0 || u.spd > wantS + 1 ? 0.36 : 0.2; let planted = 0;
    for (const f of [0, 1]) {
      const F = u.feet[f], m = f ? -1 : 1, a = f ? THR : THL, c = f ? CAR : CAL, lead = ((f ? -1 : 1) * (u.stance || 0) + (u.seat || 0) * 0.45) * (moving ? 0 : 1), wide = (moving ? lerp(0.1, 0.055, run) : 0.125 + 0.05 * (1 - u.bal) + (u.wide || 0)) * s; if (F.on) planted++;
      const cyc = floor(u.gait + f * 0.5), ph = u.gait + f * 0.5 - cyc; rest[0] = p[px] + ch * wide * m + sh * lead * s; rest[2] = p[px + 2] - sh * wide * m + ch * lead * s;
      if (F.on) {
        let go = false; if (moving) { if (F.cyc < cyc && ph < sw) { go = true; F.cyc = cyc; F.dur = sw * T; } } else if (!fly) { const ex = rest[0] + u.vx * cap * rt - F.p[0], ez = rest[2] + u.vz * cap * rt - F.p[2], other = u.feet[1 - f], twist = abs(wrap(u.h - F.yaw)); if (other.on && (hypot(ex, ez) > (0.13 + 0.05 * (f === u.lastStep)) * s || twist > 0.7)) { go = true; F.dur = (u.spd > 0.8 ? 0.2 : 0.3) * rt; F.cyc = cyc; u.lastStep = f; } }
        if (go && rise >= 1) { F.on = false; F.t = 0; V.copy(F.from, F.p); F.yaw0 = F.yaw; }
      }
      if (rise < 1) { const first = f === u.riseLeg, k = first ? smooth(0.06, 0.42, rise) : smooth(0.36, 0.78, rise), z = (first ? 0.2 : -0.12) * s * (1 - smooth(0.8, 1, rise)); F.on = true; F.p[0] = lerp(F.from[0], rest[0] + sh * z, k); F.p[2] = lerp(F.from[2], rest[2] + ch * z, k); F.p[1] = u.gy + sin(PI * k) * 0.12 * s; } // getting up: one foot after the other is pulled under the body
      if (!F.on) {
        F.t = min(1, F.t + dt / F.dur); const left = (1 - F.t) * F.dur, hold = moving ? ((1 - sw) * T) / 2 : cap * rt * 0.8; F.to[0] = rest[0] + u.vx * (left + hold); F.to[2] = rest[2] + u.vz * (left + hold); const most = (legU + legF) * s * 0.8, dx = F.to[0] - p[px], dz = F.to[2] - p[px + 2], l = hypot(dx, dz); if (l > most + u.spd * left) { const k = (most + u.spd * left) / l; F.to[0] = p[px] + dx * k; F.to[2] = p[px + 2] + dz * k; }
        if (F.t < 0.06 || (F.t > 0.55 && !F.seen)) { const g = floorAt(u, F.to[0], F.to[2], p[px + 1], pelH * s * 1.7); F.to[1] = g ? g.p[1] : u.gy; F.seen = F.t > 0.55; }
        const k = F.t, x = k * k * (3 - 2 * k), px0 = F.to[0] - u.vx * left, pz0 = F.to[2] - u.vz * left, back = F.dur - left, qx = lerp(F.from[0] + u.vx * back, px0, x), qz = lerp(F.from[2] + u.vz * back, pz0, x), kk = k * (1 - k) * (1 - 2 * k) * F.dur; F.p[0] = qx - u.vx * kk; F.p[2] = qz - u.vz * kk; // the swing is planned as seen from the hips, and leaves and meets the ground at ground speed
        F.p[1] = lerp(F.from[1], F.to[1], x) + sin(PI * k) * (0.05 + 0.012 * min(u.spd / rt, 6) + 0.05 * (u.stag > 0)) * s + run * 0.2 * s * sin(PI * min(1, k * 1.45)) * (k < 0.69);
        F.yaw = F.yaw0 + wrap(u.h + 0.12 * m - F.yaw0) * x; if (F.t >= 1) { F.on = true; F.seen = false; V.copy(F.p, F.to); u.stepped = f + 1; }
      }
      // leg follows the foot
      pole[0] = sh + ch * 0.16 * m; pole[1] = 0.05; pole[2] = ch - sh * 0.16 * m; const k = F.t, pitch = F.on ? 0 : lerp(0.75 * (0.3 + run), -0.28, smooth(0, 0.85, k)) * (moving ? 1 : 0.4);
      if (air) { const up = sat(u.vy / 4 + 0.5); legAng(u, f ? 0 : 1, lerp(0.35, 1.25, up) - (f ? 0.5 : 0), 0.08, lerp(0.35, 1.5, up) + (f ? 0.25 : 0), 0.5); F.on = true; F.p[0] = rest[0]; F.p[1] = p[px + 1] - pelH * s; F.p[2] = rest[2]; } else if (fly) { const w = u.modeT * 1.1 + f * 2; legAng(u, f ? 0 : 1, 0.22 + 0.1 * sin(w) - fwdV * 0.03 + (f ? 0.28 : 0), 0.05, 0.5 + 0.12 * sin(w + 1) + (f ? 0.3 : 0), 0.45); F.on = true; F.p[0] = rest[0]; F.p[1] = p[px + 1] - pelH * s; F.p[2] = rest[2]; } else { foot[0] = F.p[0] - sin(F.yaw) * ANK * s * sin(pitch) * 0.8; foot[1] = F.p[1] + ANK * s * (1 + 0.5 * sin(max(0, pitch))); foot[2] = F.p[2] - cos(F.yaw) * ANK * s * sin(pitch) * 0.8; legIK(u, f ? 0 : 1, foot, pole, pitch, F.yaw, 1, F.on ? u.sink || 0 : 0); }
      const h = 42 * u.str * (rise < 1 ? 0.35 + 0.65 * rise : 1); u.hz[a] = h * (u.broken[a] ? 0.15 : 1); u.hz[c] = h * (u.broken[c] ? 0.15 : 1); u.hz[f ? FOR : FOL] = h * 0.6;
    }
    if (u.kick) kicking(u);

    // ---- carrying the trunk ----
    const c = (u.crouch = (act && act.cr !== undefined ? act.cr : u.hunker || 0) + (u.seat || 0) * 0.47); /* seat: 0 standing, 1 sitting */ u.crouchNow = DW.damp(u.crouchNow, c + 0.05 * (1 - u.bal) + (u.stance ? 0.035 : 0) + limp * 0.06 + run * 0.045, 12, dt); const bob = moving ? cos(2 * TAU * (u.gait - sw / 2)) * lerp(0.014, -0.03, run) : sin(M.time * 1.9 + u.sway) * 0.004;
    const high = (pelH * (1 - u.crouchNow) + bob) * s * (rise < 1 ? lerp(0.28, 0.58, smooth(0, 0.4, rise)) + 0.42 * smooth(0.4, 1, rise) : 1); if (fly && u.flyY === undefined) u.flyY = p[px + 1] - high; const want = fly ? u.fly + sin(M.time * 1.6 + u.sway) * 0.06 * s : 0, top = (fly ? u.flyY : u.gy) + high + want, str = (rise < 1 ? smooth(0.05, 0.45, rise) : 1) * (fly ? 1 : lerp(0.72, 1, u.bal)) * (u.jump > 0 || air ? 0 : 1); if (u.jump > 0) u.jump -= dt;
    if (fly) u.flyY = lerp(u.flyY, max(u.under > -1e8 ? u.under : u.flyY, u.flyMin || -1e9), 0.05); else u.flyY = undefined;
    u.sink = fly || air || rise < 1 ? 0 : clamp(p[px + 1] - top - 0.05 * s, 0, 0.3 * s); /* far above where the hips want to be: the knees give way */ const kp = fly ? 22 : 210, kd = fly ? 8 : 24, ay = str * (G + clamp(kp * (top - p[px + 1]) - kd * u.vy, -(0.55 + 0.35 * sat((s - 1) / 2)) * G, (rise < 1 ? 14 : 26) * max(1, rt * 0.8)));
    const grip = fly ? 1 : planted || u.spd < 1 ? 1 : 0.55, k = u.dash ? 14 : u.stag > 0 ? 1.6 : fly ? 3.2 : 9 * u.bal, most = air ? 1.5 : (u.dash ? 60 : u.stag > 0 ? 6 : fly ? 12 * (u.haste || 1) : (7 + 3 * (u.haste || 1)) * u.bal) * max(1, rt * 0.75) * grip * (rise < 1 ? 0.15 : 1); let ax = (u.want[0] - u.vx) * k, az = (u.want[1] - u.vz) * k; const al = hypot(ax, az); if (al > most) { ax *= most / al; az *= most / al; }
    u.lean[0] = lerp(u.lean[0], ax, 0.14); u.lean[1] = lerp(u.lean[1], az, 0.14); for (let i = 0; i < NB; i++) { const w = CARRY[i] * u.kg[i]; if (w && R.attached(u, i)) P.force(u.bodies[i], ax * w, ay * w, az * w); }

    // ---- trunk: lean into the movement, twist with the strike ----
    const lf = (u.lean[0] * sh + u.lean[1] * ch) * 0.022 + fwdV * (fly ? 0.05 : 0.028) / rt, ls = (u.lean[0] * ch - u.lean[1] * sh) * 0.02, step = swinging, fl = rx.flinch, hx = (rx.fx * sh + rx.fz * ch) * fl, hs = (rx.fx * ch - rx.fz * sh) * fl, lowP = rise < 1 ? (1 - DW.ease(rise)) * 0.9 : 0;
    const tw = act ? act.c : null, bow = act ? act.bow : 0, pitchP = lf * 0.6 + lowP * 0.5 + hx * 0.25 + bow * 0.42, pitchC = min(lf + lowP + 0.05 + hx * 0.65 + (tw ? tw[0] : 0) + u.crouchNow * 0.35 + bow * 0.8, 1.25), yawC = (tw ? tw[1] : 0) + step * (0.08 + 0.14 * run) + hs * 0.3, rollC = -ls - hs * 0.45 + (tw ? tw[2] : 0), hipY = (act && act.hip) || 0;
    Q.euler(eu, pitchP, hipY - step * (0.06 + 0.1 * run), -ls * 0.5 + (moving ? cos(u.gait * TAU) * 0.04 : 0)); Q.yaw(yw, u.h); Q.mul(q, yw, eu); const tP = [q[0], q[1], q[2], q[3]]; Q.euler(eu, pitchC, yawC, rollC); Q.mul(q, yw, eu); const tC = [q[0], q[1], q[2], q[3]];
    const steady = (rise < 1 ? smooth(0, 0.5, rise) * 0.7 : 1) * (u.stag > 0 ? 0.35 : 1) * lerp(0.25, 1, u.bal) * (1 - 0.7 * max(u.weak[CHE], u.weak[PEL])); hold(u, tP, tC, M.H[0] * steady + 1, M.H[1] * u.heavy * s * steady * u.str, M.H[2] * steady + 1, M.H[3] * u.heavy * s * steady * u.str);
    Q.rel(qq, tP, tC); Q.slerp(qq, [0, 0, 0, 1], qq, 0.5); Q.copy(u.tq[BEL], qq); Q.copy(u.tq[CHE], qq); u.hz[BEL] = u.hz[CHE] = 13 * u.str * (rise < 1 ? 0.5 : 1);

    // ---- head: eyes on the target ----
    let ly = 0, lp = 0.05; if (u.look) { at(u, HEA, [0, 0.13, 0.05], t4); const dx = u.look[0] - t4[0], dy = u.look[1] - t4[1], dz = u.look[2] - t4[2]; ly = clamp(wrap(atan2(dx, dz) - u.h), -1.25, 1.25); lp = clamp(-atan2(dy, hypot(dx, dz)), -0.8, 0.7); } Q.euler(eu, lp + fl * hx * 0.5, ly, 0); Q.mul(q, yw, eu); Q.rel(u.tq[HEA], quat(u, CHE, bq), q); u.hz[HEA] = 9 * (1 - u.weak[HEA]);

    // ---- arms ----
    const swing = step * (0.28 + 0.75 * run) * sat(u.spd / rt), bentE = 0.28 + 1.25 * run; armAng(u, 0, swing + 0.05 - lf * 0.5, 0.14, -0.15, bentE); armAng(u, 1, -swing + 0.05 - lf * 0.5, 0.14, -0.15, bentE); const ah = 15 * u.str * (rise < 1 ? 0.4 : 1); u.hz[UAL] = u.hz[UAR] = ah; u.hz[LAL] = u.hz[LAR] = ah;
    at(u, CHE, [0, 0.19, -0.03], frame); M.frame = frame; M.yawC = u.h + yawC;
    if (act) poseArms(u, act, yawC); else for (const k of [0, 1]) Q.slerp(u.wrist[k], u.wrist[k], REST[k], 0.1);
    if (rise < 1) { const w = 1 - smooth(0.35, 0.8, rise); for (const k of [0, 1]) { const m = k ? 1 : -1; t3[0] = frame[0] + (ch * 0.3 * m + sh * 0.28) * s; t3[1] = u.gy + 0.03 * s; t3[2] = frame[2] + (-sh * 0.3 * m + ch * 0.28) * s; V.set(pole, ch * m, 0.1, -sh * m); armIK(u, k, t3, pole, w); } }
    reactArms(u, dt, sh, ch);
  };
  const hold = (u, a, c, h1, t1, h2, t2) => { P.holdAt(u.holdP, [u.p[0], u.p[1], u.p[2]], a); P.holdTorque(u.holdP, h1, t1); const k = CHE * 3; P.holdAt(u.holdC, [u.p[k], u.p[k + 1], u.p[k + 2]], c); P.holdTorque(u.holdC, h2, t2); };
  const kicking = (u) => { const K = u.kick, k = K.leg, a = k ? THL : THR, c = k ? CAL : CAR; if (!R.attached(u, c)) return; legIK(u, k, K.to, K.pole, K.pitch || 0, u.h, K.w); u.hz[a] = lerp(u.hz[a], 30, K.w); u.hz[c] = lerp(u.hz[c], 30, K.w); const F = u.feet[k ? 0 : 1]; F.on = true; F.t = 1; F.p[0] = u.p[(k ? FOL : FOR) * 3]; F.p[2] = u.p[(k ? FOL : FOR) * 3 + 2]; F.p[1] = u.gy; };

  // hand targets of a pose are written in chest space: x to the left, y up, z forward, in GLB-size metres from the middle of the shoulders
  const fromChest = (u, h, o, yaw, pitch) => { const s = u.size, c = cos(yaw), n = sin(yaw), cp = cos(pitch), sp = sin(pitch), y = h[1] * cp - h[2] * sp * -1, z = h[2] * cp - h[1] * sp; o[0] = frame[0] + (h[0] * c + z * n) * s; o[1] = frame[1] + y * s; o[2] = frame[2] + (-h[0] * n + z * c) * s; return o; };
  const shaft = [0, 0, 0], held = { p: [0, 0, 0], q: [0, 0, 0, 1] }, D = [0, 0, 0], N = [0, 0, 0], hq = [[0, 0, 0, 1], [0, 0, 0, 1]], fist0 = [0, 0, 0], REST = [Q.axis([], 1, 0, 0, 0.25), Q.axis([], 1, 0, 0, 0.25)];
  const swingDir = (o, d, yaw, pitch) => { const c = cos(yaw), n = sin(yaw), cp = cos(pitch), sp = sin(pitch), y = d[1] * cp + d[2] * sp, z = d[2] * cp - d[1] * sp; o[0] = d[0] * c + z * n; o[1] = y; o[2] = -d[0] * n + z * c; return o; };
  // turns the hand so that its thumb side (the shaft of a weapon) points along D and its knuckles (the edge, or a barrel) along N
  const handTurn = (o, D, N) => { V.norm(Z, D); const a = V.dot(N, Z); Y[0] = -(N[0] - Z[0] * a); Y[1] = -(N[1] - Z[1] * a); Y[2] = -(N[2] - Z[2] * a); if (V.len(Y) < 1e-3) V.set(Y, 0, 1, 0.01); V.norm(Y, Y); V.cross(X, Y, Z); return Q.basis(o, X, Y, Z); };
  const wrist = (u, k, rate) => { Q.rel(qq, fore[k], hq[k]); Q.limit(qq, qq, 1.85); Q.slerp(u.wrist[k], u.wrist[k], qq, rate); };
  const poseArms = (u, a, yawC) => {
    const yaw = u.h + yawC * (a.free === undefined ? 1 : a.free) + (a.turn || 0), aim = a.aim || 0, cy = cos(yaw), sy = sin(yaw), s = u.size;
    for (const k of [0, 1]) {
      const h = k ? a.l : a.r, w = k ? a.lw : a.rw, W = w === undefined ? 1 : w, o = k ? handL : handR, pl = k ? a.le : a.re, m = k ? 1 : -1, d = k ? a.ld : a.rd, n = k ? a.ln : a.rn; if (!h || W === 0) { Q.slerp(u.wrist[k], u.wrist[k], REST[k], 0.12); continue; }
      if (k && a.two) { // the second hand goes where it holds the weapon: `two` is a point in the weapon's own axes (y along the shaft, z the edge)
        const t = a.two, g = body.grip; DW.world.hand(u, 0, held); at(u, CHE, PIN[UAL], S); Q.rot(shaft, held.q, [0, 1, 0]); Q.rot(fist0, hq[1], g[1]); const wx = held.p[0] - fist0[0] * s - S[0], wy = held.p[1] - fist0[1] * s - S[1], wz = held.p[2] - fist0[2] * s - S[2], b1 = wx * shaft[0] + wy * shaft[1] + wz * shaft[2], dq = b1 * b1 - (wx * wx + wy * wy + wz * wz) + ((armU + armF) * s * 0.965) ** 2, sl = t[2] ? t[1] * s : dq > 0 ? clamp(t[1] * s, -b1 - sqrt(dq), -b1 + sqrt(dq)) : -b1; /* slides along the shaft to where the arm can reach */ Q.rot(fist0, held.q, [t[0], sl / s, t[2]]); V.adds(t4, held.p, fist0, s); V.sub(N, t4, S); N[1] -= 0.15 * s; if (d) swingDir(D, d, yaw, aim); else Q.rot(D, held.q, [0, 1, 0]); handTurn(hq[1], D, N); Q.rot(fist0, hq[1], g[1]); V.adds(o, t4, fist0, -s);
      } else { if (h.world) V.copy(o, h.world); else fromChest(u, h, o, yaw, aim); if (d) { swingDir(D, d, yaw, aim); swingDir(N, n || [0, 0, 1], yaw, aim); handTurn(hq[k], D, N); } }
      const ex = pl ? pl[0] : 0.55 * m, y0 = pl ? pl[1] : -0.75, z0 = pl ? pl[2] : -0.35, cA = cos(aim), sA = sin(aim), ey = y0 * cA + z0 * sA, ez = z0 * cA - y0 * sA; /* the elbow turns with the aim: an arm that strikes down does not have to twist */ pole[0] = ex * cy + ez * sy; pole[1] = ey; pole[2] = -ex * sy + ez * cy; armIK(u, k, o, pole, W); const z = a.hz || 18, U = k ? UAL : UAR, f = k ? LAL : LAR; u.hz[U] = max(u.hz[U], z * u.str * W); u.hz[f] = max(u.hz[f], z * u.str * W);
      if (d || (k && a.two)) wrist(u, k, 0.45 * W + 0.05); else Q.slerp(u.wrist[k], u.wrist[k], REST[k], 0.12);
    }
  };

  // ---- reactions of the arms while standing ----
  const reactArms = (u, dt, sh, ch) => {
    const { size: s, rx } = u, busy = u.act ? 0.25 : 1;
    // losing balance: windmill
    const mill = sat((0.62 - u.bal) * 3 + (u.tilt - 0.35) * 2) * (u.mode === 'stand' && !u.fly ? 1 : 0) * busy; if (mill > 0.02) { u.mill = (u.mill || 0) + dt * 11; for (const k of [0, 1]) { const m = k ? 1 : -1, a = u.mill * (k ? 1 : 1) + (k ? 0 : PI * 0.8); t3[0] = m * (0.36 + 0.06 * cos(a)); t3[1] = 0.02 + 0.3 * sin(a); t3[2] = 0.05 + 0.26 * cos(a); fromChest(u, t3, handR, u.h, 0); V.set(pole, ch * m * 0.6, -0.6, -sh * m * 0.6); armIK(u, k, handR, pole, mill); u.hz[k ? UAL : UAR] = 9; u.hz[k ? LAL : LAR] = 8; } }
    // a hit: arms come up in front of the body
    if (rx.flinch > 0.05 && mill < 0.5) { const w = rx.flinch * 0.75 * busy; for (const k of [0, 1]) { const m = k ? 1 : -1; t3[0] = 0.1 * m; t3[1] = -0.12 - rx.flinch * 0.05; t3[2] = 0.26; fromChest(u, t3, handR, u.h, 0); V.set(pole, ch * m * 0.7, -0.8, -sh * m * 0.7); armIK(u, k, handR, pole, w); } }
    clutching(u, busy); ailments(u, dt, sh, ch);
  };
  // a hand goes to the wound
  const clutching = (u, busy) => { const c = u.rx.clutch; if (!c || !clutchable(u, c.k)) return; at(u, c.b, c.at, t3); at(u, CHE, [0, 0.1, 0.45], t4); V.sub(pole, t4, t3); const m = c.k ? 1 : -1; pole[0] = cos(u.h) * m; pole[1] = -0.7; pole[2] = -sin(u.h) * m; armIK(u, c.k, t3, pole, sat(c.t * 3) * 0.95 * busy); u.hz[c.k ? UAL : UAR] = 12; u.hz[c.k ? LAL : LAR] = 12; };
  const ailments = (u, dt, sh, ch) => {
    const { rx, size: s } = u;
    if (rx.choke > 0) { rx.choke -= dt; for (const k of [0, 1]) { const m = k ? 1 : -1; at(u, HEA, [0.055 * m, 0.02, 0.1], t3); V.set(pole, ch * m, -0.5, -sh * m); armIK(u, k, t3, pole, 1); u.hz[k ? UAL : UAR] = 14; u.hz[k ? LAL : LAR] = 14; const w = M.time * 9 + k * 2.4; legAng(u, k, 0.5 * sin(w) + 0.25, 0.08, 0.7 + 0.6 * sin(w + 1.2), 0.3, 0.9); } }
    if (rx.burn > 0) for (const k of [0, 1]) { const m = k ? 1 : -1, w = M.time * 17 + k * 2.1 + u.sway; armAng(u, k, 0.9 + 1.0 * sin(w), 0.5 + 0.5 * sin(w * 0.7), 0, 1.0 + 0.7 * sin(w * 1.3), 0.9); u.hz[k ? UAL : UAR] = 12; }
    if (rx.shock > 0) { rx.shock -= dt; for (let i = 1; i < NB; i++) { const w = M.time * 41 + i * 2.7; if (B[i].joint.hinge) u.ta[i] += sin(w * 1.1) * 0.5; else { Q.axis(qq, sin(i * 3), cos(i * 5), sin(i * 7) * 0.5, sin(w) * 0.22); Q.mul(u.tq[i], u.tq[i], qq); } u.hz[i] = 26; } }
  };

  // ---- off his feet: falling, lying ----
  const tumble = (u, dt) => {
    const { p, v, size: s, rx } = u, m = u.mode, rt = sqrt(s), c = CHE * 3; P.holdTorque(u.holdP, 1, 0); P.holdTorque(u.holdC, 1, 0); quat(u, CHE, bq); Q.rot(Y, bq, [0, 1, 0]); Q.rot(Z, bq, [0, 0, 1]); const y = [Y[0], Y[1], Y[2]], z = [Z[0], Z[1], Z[2]], h = u.high === 1e9 ? 99 : u.high, alive = u.hp > 0 ? 1 : 0, stun = u.stun > 0 ? 0.3 : 1;
    for (let i = 1; i < NB; i++) u.hz[i] = 4 * stun; Q.id(u.tq[BEL]); Q.id(u.tq[CHE]); Q.id(u.tq[HEA]);
    if (m === 'fall') {
      const high = smooth(1.3 * s, 3 * s, h), w = M.time * (8 + 3 * sin(u.sway)) / rt + u.sway;
      // high in the air: pedal and flail. Close to the ground: reach for it, tuck the chin, bend the knees
      const spin = V.len([u.w[c], u.w[c + 1], u.w[c + 2]]), tuck = smooth(5, 11, spin) * high;
      for (const k of [0, 1]) { const g = k ? 1 : -1, f = w + k * PI; armAng(u, k, 1.1 + 1.3 * sin(f), 0.8 + 0.5 * sin(f * 0.73 + 1), 0, 0.7 + 0.6 * sin(f * 1.2)); legAng(u, k, 0.5 + 0.75 * sin(f + 0.8) + tuck * 0.9, 0.18, 0.95 + 0.7 * sin(f + 2.1) + tuck * 0.6, 0.2); u.hz[k ? THL : THR] = u.hz[k ? CAL : CAR] = 7 * stun; u.hz[k ? UAL : UAR] = u.hz[k ? LAL : LAR] = 8 * stun; }
      const br = (1 - high) * (1 - smooth(0.9, 0.2, u.vy < 0.5 ? 0 : 1) * 0) * alive * stun;
      if (br > 0.05) { // the hands go where the chest is about to land
        const t = clamp(sqrt(max(0, 2 * (p[c + 1] - u.gy)) / 9.8), 0.05, 0.5), lx = p[c] + v[c] * t * 0.9, lz = p[c + 2] + v[c + 2] * t * 0.9, belly = z[1] < 0 ? 1 : 0;
        for (const k of [0, 1]) { const g = k ? 1 : -1; quat(u, CHE, bq); Q.rot(X, bq, [g, 0, 0]); const x = [X[0], X[1], X[2]]; t3[0] = lx + x[0] * 0.3 * s + y[0] * 0.1 * s; t3[1] = u.gy; t3[2] = lz + x[2] * 0.3 * s + y[2] * 0.1 * s; pole[0] = x[0] - z[0] * 0.3; pole[1] = 0.3; pole[2] = x[2] - z[2] * 0.3; armIK(u, k, t3, pole, br * 0.95); u.hz[k ? UAL : UAR] = u.hz[k ? LAL : LAR] = 11 * stun; legAng(u, k, 0.55 + 0.25 * k, 0.14, 0.75, 0.2, br); }
        Q.axis(u.tq[HEA], 1, 0, 0, belly ? -0.5 : 0.7); u.hz[HEA] = 9; Q.axis(u.tq[CHE], 1, 0, 0, belly ? -0.1 : 0.35); u.hz[CHE] = u.hz[BEL] = 6;
      } else { Q.axis(u.tq[CHE], 1, 0, 0, 0.15 + tuck * 0.4); u.hz[CHE] = 5; }
    } else if (u.lame && alive && stun === 1 && u.modeT > 0.9 && u.creep && u.creep.at === DW.world.tick && drag(u, dt)) { /* on the way without legs */
    } else { // lying: hurt ones curl up and hold the wound, the rest gather themselves
      const hurt = sat(1.3 - u.hp / u.maxHp), w = M.time * 2.6 + u.sway, danger = u.near < 3 * s ? 1 : 0;
      for (const k of [0, 1]) { const f = w + k * 2.2; legAng(u, k, 0.5 + 0.35 * sin(f) * hurt + 0.3 * danger, 0.12, 0.9 + 0.4 * sin(f + 1), 0.2); armAng(u, k, 0.55 + 0.2 * sin(f * 1.3), 0.3, 0, 1.1); if (danger && !rx.clutch) { at(u, HEA, [0.1 * (k ? 1 : -1), 0.17, 0.1], t3); V.set(pole, z[0], z[1] + 0.2, z[2]); armIK(u, k, t3, pole, 0.9); } u.hz[k ? UAL : UAR] = u.hz[k ? LAL : LAR] = 6 * stun; u.hz[k ? THL : THR] = u.hz[k ? CAL : CAR] = 4.5 * stun; }
      Q.axis(u.tq[CHE], 1, 0, 0, 0.25 + 0.15 * hurt + 0.1 * sin(w)); Q.axis(u.tq[BEL], 1, 0, 0, 0.15 * hurt); Q.axis(u.tq[HEA], 1, 0, 0, 0.35); u.hz[HEA] = 5; clutching(u, 1);
    }
    ailments(u, dt, sin(u.h), cos(u.h));
  };

  // ---- without legs ---- he lies on his belly and pulls himself along on his arms, one after the other. u.creep = { at: tick, to: where, go, hit: { k, p }, aim }
  const armOk = (u, k) => R.attached(u, k ? LAL : LAR) && !u.broken[k ? UAL : UAR] && !u.broken[k ? LAL : LAR], prone = (o, h, a) => { const sh = sin(h), ch = cos(h), ca = cos(a), sa = sin(a); V.set(Y, sh * ca, sa, ch * ca); V.set(Z, sh * sa, -ca, ch * sa); V.cross(X, Y, Z); return Q.basis(o, X, Y, Z); };
  const tA = [0, 0, 0, 1], tB = [0, 0, 0, 1]; M.armOk = armOk;
  const drag = (u, dt) => {
    const g = u.creep, { p, size: s } = u, rt = sqrt(s), c = CHE * 3, n = (armOk(u, 0) ? 1 : 0) + (armOk(u, 1) ? 1 : 0); if (!n) return false; const e = wrap(atan2(g.to[0] - p[c], g.to[2] - p[c + 2]) - u.h); u.h = wrap(u.h + clamp(e, -1.7 * dt, 1.7 * dt)); const sh = sin(u.h), ch = cos(u.h), go = g.go && abs(e) < 1 ? 1 : 0, W0 = u.heavy * s; u.face = u.h;
    hold(u, prone(tA, u.h, 0.04), prone(tB, u.h, g.aim ? 0.5 : 0.3), 3, 75 * W0, 3.4, 120 * W0); Q.axis(u.tq[BEL], 1, 0, 0, -0.14); Q.axis(u.tq[CHE], 1, 0, 0, -0.14); u.hz[BEL] = u.hz[CHE] = 7; Q.axis(u.tq[HEA], 1, 0, 0, -0.75); u.hz[HEA] = 8;
    u.dragT = (u.dragT || u.sway) + (dt * (go ? 0.95 : 0.25) * clamp(u.haste || 1, 0.7, 1.5)) / rt; let pull = 0; at(u, CHE, [0, 0.19, 0], frame);
    for (const k of [0, 1]) {
      legAng(u, k, 0.02, 0.1, 0.1, 0.5); u.hz[k ? THL : THR] = u.hz[k ? CAL : CAR] = 1.5; if (!armOk(u, k)) continue; const m = k ? 1 : -1, U = k ? UAL : UAR, F = k ? LAL : LAR; V.set(pole, ch * m + 0.2 * sh, 0.45, -sh * m + 0.2 * ch); u.hz[U] = u.hz[F] = 11;
      if (g.hit && g.hit.k === k) { V.copy(t3, g.hit.p); u.hz[U] = u.hz[F] = 17; } else if (g.aim && k === 0) { V.sub(t3, g.aim, frame); V.norm(t3, t3); t3[0] = frame[0] + t3[0] * 0.56 * s; t3[1] = frame[1] + t3[1] * 0.56 * s; t3[2] = frame[2] + t3[2] * 0.56 * s; u.hz[U] = u.hz[F] = 16; }
      else { const f = (((u.dragT + k * 0.5) % 1) + 1) % 1, out = f < 0.4, x = out ? f / 0.4 : (f - 0.4) / 0.6, r = (out ? lerp(-0.02, 0.5, smooth(0, 1, x)) : lerp(0.5, -0.02, x)) * s, w = 0.25 * m * s; if (!out) pull = max(pull, sin(PI * x)); t3[0] = frame[0] + sh * r + ch * w; t3[1] = u.gy + (0.03 + (out ? 0.13 * sin(PI * x) : 0)) * s; t3[2] = frame[2] + ch * r - sh * w; }
      armIK(u, k, t3, pole, 1); Q.slerp(u.wrist[k], u.wrist[k], REST[k], 0.12);
    }
    if (go && pull > 0) { const v = 1.25 * rt * pull * clamp(u.speed / 4.5, 0.6, 1.35) * (n === 2 ? 1 : 0.7), a = clamp((v - u.vx * sh - u.vz * ch) * 9, -2, 13); for (const i of [PEL, BEL, CHE, HEA, THL, THR]) if (R.attached(u, i)) P.force(u.bodies[i], sh * a * u.kg[i], 4.4 * u.kg[i], ch * a * u.kg[i]); } return true;
  };

  // ---- the last seconds ---- strength runs out. Depending on the blow he drops at once, or staggers on with a hand on the wound
  const dying = (u, dt) => {
    u.throes = max(0, u.throes - dt); const k = u.throes > 0 ? sat(u.throes / u.throes0) : 0; P.holdTorque(u.holdP, 2, u.stay ? 160 * u.heavy * u.size * k : 0); P.holdTorque(u.holdC, 2, u.stay ? 120 * u.heavy * u.size * k : 0);
    if (k > 0) {
      if (u.stay && k > 0.25) { // still on his feet for a moment: knees give way
        const h = smooth(0.25, 1, k), px = PEL * 3, g = floorAt(u, u.p[px], u.p[px + 2], u.p[px + 1], pelH * u.size * 1.3); if (g) { const top = g.p[1] + pelH * u.size * lerp(0.35, 0.97, h), a = (-P.gravity) * 0.92 * h + clamp(60 * (top - u.p[px + 1]) - 12 * u.vy, -3, 8) * h; for (let i = 0; i < NB; i++) { const w = CARRY[i] * u.kg[i]; if (w && R.attached(u, i)) P.force(u.bodies[i], 0, a * w, 0); } }
      }
      const w = M.time * 7 + u.sway; for (let i = 1; i < NB; i++) { u.hz[i] = 4.5 * k; if (!u.stay) { if (B[i].joint.hinge) u.ta[i] = lerp(u.ta[i], (i === CAL || i === CAR ? 0.8 : -0.9) + 0.4 * sin(w + i), 0.06); else Q.slerp(u.tq[i], u.tq[i], [0, 0, 0, 1], 0.03); } } Q.axis(u.tq[CHE], 1, 0, 0, 0.3); Q.axis(u.tq[HEA], 1, 0, 0, 0.5); clutching(u, 1); if (u.rx.shock > 0) ailments(u, dt, 0, 1);
    } else for (let i = 1; i < NB; i++) u.hz[i] = 0;
  };

  // hands the targets to the joints
  const apply = (u) => { const lim = u.size * u.heavy, dead = u.mode === 'dead' && u.throes <= 0; if (dead && u.settled) return; for (let i = 1; i < NB; i++) { if (!u.joints[i]) continue; const b = u.broken[i] ? 0.06 : 1, h = u.hz[i] * b * (1 - 0.85 * u.weak[i]); R.muscle(u, i, h / (1 + (u.size - 1) * 0.12), LIMP[i] * lim * (u.broken[i] ? 0.35 : 1) * (dead ? 0.8 : 0.5)); if (h > 0.2) { if (B[i].joint.hinge) R.aimHinge(u, i, u.ta[i]); else R.aimBall(u, i, u.tq[i]); } } u.settled = dead; };
})();
