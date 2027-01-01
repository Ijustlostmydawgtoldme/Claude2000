// Builds a fighter's ragdoll out of the body description: 14 bodies, 13 muscles (joints with springs) and two balance springs.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body, phys: P } = DW, { B, NB, PEL, BEL, CHE, HEA, UAL, LAL, UAR, LAR, THL, CAL, FOL, THR, CAR, FOR } = body;
  const R = (DW.ragdoll = {});
  const volume = (c) => { const h = V.dist(c.a, c.b); return Math.PI * c.r * c.r * (h + (4 / 3) * c.r); };

  // joint frames. Ball joints measure their cone around z, so z runs along the bone; hinges turn about z, so z is the bone's x axis.
  const RX = Q.axis([], 1, 0, 0, Math.PI / 2), RXn = Q.axis([], 1, 0, 0, -Math.PI / 2), RY = Q.axis([], 0, 1, 0, Math.PI / 2);
  for (const b of B) {
    const j = b.joint; if (!j) continue;
    if (j.hinge) { j.fa = j.fb = RY; continue; }
    const c = V.norm([], j.cone[0]), rest = j.up ? [0, 1, 0] : [0, -1, 0]; j.fb = j.up ? RXn : RX; j.fa = Q.mul([], Q.between([], rest, c), j.fb); j.fac = Q.conj([], j.fa);
  }
  // Springs are tuned against the small turning weight of the two bodies they join, but really move whole limbs: so they need far more damping than 1
  const ZETA = (R.ZETA = new Float32Array(NB).fill(3)); ZETA[THL] = ZETA[THR] = 5; ZETA[CAL] = ZETA[CAR] = 3.5; ZETA[BEL] = ZETA[CHE] = 4; ZETA[FOL] = ZETA[FOR] = 2; ZETA[HEA] = 2.5;
  // which parts of the same fighter may touch each other
  const pairs = new Uint8Array(NB * NB), allow = (a, b) => (pairs[a * NB + b] = pairs[b * NB + a] = 1);
  for (const f of [LAL, LAR]) for (const o of [PEL, BEL, CHE, HEA, THL, THR]) allow(f, o); allow(LAL, LAR); allow(UAL, BEL); allow(UAR, BEL); allow(HEA, UAL); allow(HEA, UAR);
  for (const [a, b] of [[THL, THR], [CAL, CAR], [THL, CAR], [THR, CAL], [FOL, FOR], [CAL, FOR], [CAR, FOL]]) allow(a, b);
  R.selfHit = (a, b) => pairs[a * NB + b] === 1;

  // u gets: bodies, joints, holds, and arrays with the state of every body. size 1 is the GLB's own size
  R.make = (u, size, at, heading) => {
    const C = P.cat, H = Q.yaw([], heading); u.size = size; u.bodies = new Array(NB); u.joints = new Array(NB).fill(0n); u.shapes = []; u.on = new Uint8Array(NB).fill(1); u.ground = 0;
    u.p = new Float32Array(NB * 3); u.q = new Float32Array(NB * 4); u.v = new Float32Array(NB * 3); u.w = new Float32Array(NB * 3); u.kg = new Float32Array(NB); u.heavy = Math.pow(size, 2.5) * (u.dense || 1);
    for (let i = 0; i < NB; i++) {
      const b = B[i], vol = b.caps.reduce((s, c) => s + volume(c), 0) * size ** 3, local = V.mul([], b.at, size), w = Q.rot([], H, local), leg = i >= THL;
      const id = (u.bodies[i] = P.body({ p: [at[0] + w[0], at[1] + w[1], at[2] + w[2]], q: Q.mul([], H, b.q), ad: 0.35, ld: 0.02 })); u.kg[i] = b.kg * u.heavy;
      for (const c of b.caps) u.shapes.push(P.capsule(id, V.mul([], c.a, size), V.mul([], c.b, size), c.r * size, { density: u.kg[i] / vol, fric: i === FOL || i === FOR ? 0.9 : leg ? 0.5 : 0.55, cat: C.UNIT, pick: true, tag: { u, b: i } }));
    }
    for (let i = 1; i < NB; i++) u.joints[i] = R.joint(u, i);
    u.holdP = P.hold(u.bodies[PEL]); u.holdC = P.hold(u.bodies[CHE]); u.mass = body.kg * u.heavy; u.hzNow = new Float32Array(NB).fill(-1); u.dragNow = new Float32Array(NB).fill(-1); P.sync(); return u;
  };
  R.joint = (u, i) => {
    const b = B[i], j = b.joint, B3 = globalThis.B3, base = { bodyIdA: u.bodies[b.up], bodyIdB: u.bodies[i], localFrameA: { p: P.v3(V.mul([], b.pin, u.size)), q: P.q4(j.fa) }, localFrameB: { p: P.v3([0, 0, 0]), q: P.q4(j.fb) } };
    if (j.hinge) return B3.b3CreateRevoluteJoint(P.world, { base, enableSpring: true, hertz: 0, dampingRatio: ZETA[i], enableLimit: true, lowerAngle: j.hinge[0], upperAngle: j.hinge[1], enableMotor: true, maxMotorTorque: 2 * u.heavy });
    return B3.b3CreateSphericalJoint(P.world, { base, enableSpring: true, hertz: 0, dampingRatio: ZETA[i], enableConeLimit: true, coneAngle: j.cone[1], enableTwistLimit: true, lowerTwistAngle: -j.twist, upperTwistAngle: j.twist, enableMotor: true, maxMotorTorque: 3 * u.heavy });
  };
  // strength of a muscle (hertz: how fast it pulls, drag: how much it resists when limp). Only talks to the engine when something changed.
  R.muscle = (u, i, hertz, drag) => { const j = u.joints[i]; if (!j) return; const K = B[i].joint.hinge ? P.hinge : P.ball; if (Math.abs(u.hzNow[i] - hertz) > 0.05) { K.hertz(j, hertz); u.hzNow[i] = hertz; } if (Math.abs(u.dragNow[i] - drag) > 0.05) { K.drag(j, drag); u.dragNow[i] = drag; } };
  const t = [0, 0, 0, 1], now = [0, 0, 0, 1], qa = [0, 0, 0, 1], qb = [0, 0, 0, 1], roll = (q) => { const a = 2 * Math.atan2(q[2], q[3]); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
  // an upper arm never aims beyond the twist its shoulder allows, and never takes the short way through the forbidden side: it would push against the joint and hang there
  const unwind = (u, i, J) => {
    const o = u.q, a = B[i].up * 4, b = i * 4, L = J.twist - 0.12, want = roll(t); for (let n = 0; n < 4; n++) { qa[n] = o[a + n]; qb[n] = o[b + n]; } Q.mul(now, Q.mul(now, Q.conj(now, qa), qb), J.fb); Q.mul(now, J.fac, now); const is = roll(now); let to = want > L ? L : want < -L ? -L : want; if (Math.abs(to - is) > 2.5) to = is + Math.sign(to - is) * 1.6; if (Math.abs(to - want) < 0.01) return;
    const h = (to - want) / 2; qa[0] = qa[1] = 0; qa[2] = Math.sin(h); qa[3] = Math.cos(h); Q.mul(t, t, qa);
  };
  R.aimBall = (u, i, q) => { const j = u.joints[i]; if (!j) return; const J = B[i].joint; Q.mul(t, Q.mul(t, J.fac, q), J.fb); if (i === UAL || i === UAR) unwind(u, i, J); P.ball.target(j, t[0], t[1], t[2], t[3]); }; // q: this part seen from its parent
  R.aimHinge = (u, i, a) => { const j = u.joints[i]; if (j) { const h = B[i].joint.hinge; P.hinge.target(j, a < h[0] ? h[0] : a > h[1] ? h[1] : a); } };
  // a joint gives way: the limb stays on but hangs loose
  R.snap = (u, i) => { const j = u.joints[i]; if (!j) return; (B[i].joint.hinge ? P.hinge : P.ball).loose(j); u.hzNow[i] = -1; };
  // a limb comes off. Everything below it goes with it
  R.mend = (u, i) => { const j = u.joints[i]; if (!j) return; (B[i].joint.hinge ? P.hinge : P.ball).tight(j); u.hzNow[i] = -1; };
  R.sever = (u, i) => { const j = u.joints[i]; if (!j) return false; P.killJoint(j); u.joints[i] = 0n; u.on[i] = 0; return true; };
  R.attached = (u, i) => { for (; i > 0; i = B[i].up) if (!u.joints[i]) return false; return true; };
  R.destroy = (u) => { for (const s of u.shapes) P.untag(s); for (const b of u.bodies) P.kill(b); u.bodies = []; };

  const scratch = { ids: new BigInt64Array(0), out: new Float32Array(0), n: 0 };
  // copies position, turn and speed of every body of every fighter out of the engine
  R.read = (units) => {
    const n = units.length * NB; if (scratch.ids.length !== n) { scratch.ids = new BigInt64Array(n); scratch.out = new Float32Array(n * 7); }
    let k = 0; for (const u of units) for (let i = 0; i < NB; i++) scratch.ids[k++] = u.bodies[i]; if (!n) return; P.readAll(scratch.ids, scratch.out); P.sync();
    const o = scratch.out; k = 0; for (const u of units) { const { p, q, v, w, bodies } = u; for (let i = 0; i < NB; i++, k += 7) { p[i * 3] = o[k]; p[i * 3 + 1] = o[k + 1]; p[i * 3 + 2] = o[k + 2]; q[i * 4] = o[k + 3]; q[i * 4 + 1] = o[k + 4]; q[i * 4 + 2] = o[k + 5]; q[i * 4 + 3] = o[k + 6]; P.getV(bodies[i], v, i * 3); P.getW(bodies[i], w, i * 3); } }
  };
})();
