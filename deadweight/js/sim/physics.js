// A thin, fast layer over Box3D. Hot calls write straight into the engine's memory, so nothing is allocated while fighting.
'use strict';
(() => {
  const DW = globalThis.DW, B3 = () => globalThis.B3;
  const P = (DW.phys = { ready: false, dt: 1 / 60, sub: 4, world: 0n, ground: 0n, tags: new Map() });
  // who collides with whom
  const C = (P.cat = { WORLD: 1n, UNIT: 2n, DEBRIS: 4n, PROP: 8n, LIMP: 16n, GHOST: 32n }); const ALL = 0xffffn;
  let M = null, F = null, s = 0, f = 0; // engine module, its memory as floats, scratch pointer in bytes and floats

  P.init = async () => { await B3().init(); M = B3().M; s = M._malloc(256); f = s >> 2; P.sync(); P.ready = true; };
  P.sync = () => { if (!F || F.buffer !== M.HEAPF32.buffer) { B3().mem(); F = M.HEAPF32; } };
  const v3 = (o) => ({ x: o[0], y: o[1], z: o[2] }), q4 = (o) => ({ v: { x: o[0], y: o[1], z: o[2] }, s: o[3] }); P.v3 = v3; P.q4 = q4;

  P.reset = (gravity = -9.81) => {
    const b = B3(); if (P.world) b.b3DestroyWorld(P.world); P.tags.clear(); P.gravity = gravity;
    P.world = b.b3CreateWorld({ gravity: { x: 0, y: gravity, z: 0 }, enableSleep: true, enableContinuous: true, contactSpeed: 4 });
    b.b3World_SetCustomFilterCallback(P.world, (a, c) => { const x = P.tags.get(a), y = P.tags.get(c); return !x || !y || P.meet(x, y); });
    P.ground = b.b3CreateBody(P.world, {}); P.sync();
  };
  // parts of one fighter only touch where it looks right (arms against the torso, leg against leg)
  P.meet = (x, y) => { if (x.u && x.u === y.u) return DW.ragdoll.selfHit(x.b, y.b); return true; };
  P.step = (dt) => { M._w_b3World_Step(P.world, dt, P.sub); P.sync(); };

  // ---- creation (not time critical) ----
  P.body = (o) => B3().b3CreateBody(P.world, { type: o.type === undefined ? 2 : o.type, position: v3(o.p), rotation: q4(o.q || [0, 0, 0, 1]), linearDamping: o.ld || 0, angularDamping: o.ad || 0, enableSleep: o.sleep !== false, ...(o.v ? { linearVelocity: v3(o.v) } : 0), ...(o.w ? { angularVelocity: v3(o.w) } : 0) });
  const def = (o) => ({ density: o.density || 0, baseMaterial: { friction: o.fric === undefined ? 0.6 : o.fric, restitution: o.rest || 0, rollingResistance: o.roll || 0 }, filter: { categoryBits: o.cat || C.WORLD, maskBits: o.mask === undefined ? ALL : o.mask, groupIndex: o.group || 0 }, enableCustomFiltering: !!o.pick, updateBodyMass: o.mass !== false });
  const tag = (id, t) => { if (t) P.tags.set(id, t); return id; };
  P.capsule = (b, a, c, r, o = {}) => tag(B3().b3CreateCapsuleShape(b, def(o), { center1: v3(a), center2: v3(c), radius: r }), o.tag);
  P.sphere = (b, c, r, o = {}) => tag(B3().b3CreateSphereShape(b, def(o), { center: v3(c), radius: r }), o.tag);
  P.box = (b, h, o = {}) => { const k = B3().b3MakeTransformedBoxHull(h[0], h[1], h[2], { p: v3(o.p || [0, 0, 0]), q: q4(o.q || [0, 0, 0, 1]) }), id = B3().b3CreateHullShape(b, def(o), k); B3().free(k); return tag(id, o.tag); };
  P.hull = (b, pts, o = {}) => { const k = B3().b3CreateHull(pts.map(v3), 32); if (!k) return 0n; const id = B3().b3CreateHullShape(b, def(o), k); B3().b3DestroyHull(k); return tag(id, o.tag); };
  P.cylinder = (b, h, r, y, n = 10, o = {}) => { const k = B3().b3CreateCylinder(h, r, y, n), id = B3().b3CreateHullShape(b, def(o), k); B3().b3DestroyHull(k); return tag(id, o.tag); };
  // heights: Float32Array, nx * nz points, cell size c, first point at (x0, z0). The height field stays alive until the world is rebuilt.
  P.field = (heights, nx, nz, c, x0, z0, o = {}) => {
    const b = B3(); let lo = 1e9, hi = -1e9; for (const h of heights) { if (h < lo) lo = h; if (h > hi) hi = h; } const hp = M._malloc(heights.length * 4), mp = M._malloc((nx - 1) * (nz - 1)); P.sync(); M.HEAPF32.set(heights, hp >> 2); M.HEAPU8.fill(0, mp, mp + (nx - 1) * (nz - 1)); if (o.holes) o.holes.forEach((h, i) => { if (h) M.HEAPU8[mp + i] = 255; });
    const hf = b.b3CreateHeightField({ heights: hp, materialIndices: mp, scale: { x: c, y: 1, z: c }, countX: nx, countZ: nz, globalMinimumHeight: lo - 0.01, globalMaximumHeight: hi + 0.01, clockwiseWinding: false }); M._free(hp); M._free(mp);
    const body = P.body({ type: 0, p: [x0, 0, z0] }); tag(b.b3CreateHeightFieldShape(body, def(o), hf), o.tag); if (P.hf) b.b3DestroyHeightField(P.hf); P.hf = 0; P.hfNext = hf; return body;
  };
  P.kill = (b) => { const l = B3(); if (l.b3Body_IsValid(b)) l.b3DestroyBody(b); }; P.killJoint = (j) => { const l = B3(); if (l.b3Joint_IsValid(j)) l.b3DestroyJoint(j, true); }; P.untag = (id) => P.tags.delete(id);
  P.mass = (b) => B3().b3Body_GetMass(b);

  // ---- hot calls ----
  const w3 = (i, x, y, z) => { F[f + i] = x; F[f + i + 1] = y; F[f + i + 2] = z; };
  const ok = (x, y, z) => { const n = x + y + z; return n - n === 0; }; // false for 'not a number' and for endless: one of them would spoil everything it touches
  P.force = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_ApplyForceToCenter(b, s, 1); };
  P.torque = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_ApplyTorque(b, s, 1); };
  P.push = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_ApplyLinearImpulseToCenter(b, s, 1); };
  P.pushAt = (b, x, y, z, px, py, pz) => { if (!ok(x, y, z) || !ok(px, py, pz)) return; w3(0, x, y, z); w3(4, px, py, pz); M._w_b3Body_ApplyLinearImpulse(b, s, s + 16, 1); };
  P.spin = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_ApplyAngularImpulse(b, s, 1); };
  P.setV = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_SetLinearVelocity(b, s); };
  P.setW = (b, x, y, z) => { if (!ok(x, y, z)) return; w3(0, x, y, z); M._w_b3Body_SetAngularVelocity(b, s); };
  P.place = (b, p, q) => { if (!ok(p[0], p[1], p[2]) || !ok(q[0] + q[3], q[1], q[2])) return; w3(0, p[0], p[1], p[2]); F[f + 4] = q[0]; F[f + 5] = q[1]; F[f + 6] = q[2]; F[f + 7] = q[3]; M._w_b3Body_SetTransform(b, s, s + 16); };
  P.getV = (b, o, i) => { M._w_b3Body_GetLinearVelocity(s, b); o[i] = F[f]; o[i + 1] = F[f + 1]; o[i + 2] = F[f + 2]; };
  P.getW = (b, o, i) => { M._w_b3Body_GetAngularVelocity(s, b); o[i] = F[f]; o[i + 1] = F[f + 1]; o[i + 2] = F[f + 2]; };
  P.gravityScale = (b, k) => M._w_b3Body_SetGravityScale(b, k);
  P.setType = (b, t) => M._w_b3Body_SetType(b, t); // 0 fixed, 1 moved by hand, 2 free
  P.wake = (b) => M._w_b3Body_SetAwake(b, 1);
  // muscles
  P.ball = { target: (j, x, y, z, w) => { const l = Math.sqrt(x * x + y * y + z * z + w * w); if (!(l > 1e-6)) return; F[f] = x / l; F[f + 1] = y / l; F[f + 2] = z / l; F[f + 3] = w / l; M._w_b3SphericalJoint_SetTargetRotation(j, s); }, hertz: (j, h) => M._w_b3SphericalJoint_SetSpringHertz(j, h), damp: (j, d) => M._w_b3SphericalJoint_SetSpringDampingRatio(j, d), drag: (j, t) => M._w_b3SphericalJoint_SetMaxMotorTorque(j, t), loose: (j) => { M._w_b3SphericalJoint_EnableConeLimit(j, 0); M._w_b3SphericalJoint_EnableTwistLimit(j, 0); }, tight: (j) => { M._w_b3SphericalJoint_EnableConeLimit(j, 1); M._w_b3SphericalJoint_EnableTwistLimit(j, 1); } };
  P.hinge = { target: (j, a) => M._w_b3RevoluteJoint_SetTargetAngle(j, a), hertz: (j, h) => M._w_b3RevoluteJoint_SetSpringHertz(j, h), damp: (j, d) => M._w_b3RevoluteJoint_SetSpringDampingRatio(j, d), drag: (j, t) => M._w_b3RevoluteJoint_SetMaxMotorTorque(j, t), loose: (j) => M._w_b3RevoluteJoint_EnableLimit(j, 0), tight: (j) => M._w_b3RevoluteJoint_EnableLimit(j, 1) };
  // a spring to the world: holds a body at an orientation with limited strength
  P.hold = (b, at) => B3().b3CreateMotorJoint(P.world, { base: { bodyIdA: P.ground, bodyIdB: b, localFrameB: { p: v3(at || [0, 0, 0]), q: q4([0, 0, 0, 1]) }, collideConnected: true }, linearHertz: 0, maxSpringForce: 0, maxVelocityForce: 0, maxVelocityTorque: 0, angularHertz: 8, angularDampingRatio: 4, maxSpringTorque: 0 });
  P.holdAt = (j, p, q) => { if (!ok(p[0], p[1], p[2]) || !ok(q[0] + q[3], q[1], q[2])) return; w3(0, p[0], p[1], p[2]); F[f + 3] = q[0]; F[f + 4] = q[1]; F[f + 5] = q[2]; F[f + 6] = q[3]; M._w_b3Joint_SetLocalFrameA(j, s); };
  P.holdTorque = (j, hertz, torque) => { M._w_b3MotorJoint_SetAngularHertz(j, hertz); M._w_b3MotorJoint_SetMaxSpringTorque(j, torque); };
  P.holdForce = (j, hertz, force) => { M._w_b3MotorJoint_SetLinearHertz(j, hertz); M._w_b3MotorJoint_SetMaxSpringForce(j, force); };
  // rope or stick between two bodies
  P.rope = (a, b, pa, pb, len, o = {}) => B3().b3CreateDistanceJoint(P.world, { base: { bodyIdA: a, bodyIdB: b, localFrameA: { p: v3(pa), q: q4([0, 0, 0, 1]) }, localFrameB: { p: v3(pb), q: q4([0, 0, 0, 1]) }, collideConnected: true }, length: len, enableSpring: true, hertz: o.hertz === undefined ? 0 : o.hertz, dampingRatio: o.damp || 0.7, enableLimit: true, minLength: o.min || 0.01, maxLength: o.max || len });
  // point joint, used for grabbing
  P.pin = (a, b, pa, pb, o = {}) => B3().b3CreateSphericalJoint(P.world, { base: { bodyIdA: a, bodyIdB: b, localFrameA: { p: v3(pa), q: q4([0, 0, 0, 1]) }, localFrameB: { p: v3(pb), q: q4([0, 0, 0, 1]) }, collideConnected: !!o.collide, constraintHertz: o.hertz || 20, constraintDampingRatio: 2 }, enableMotor: true, maxMotorTorque: o.drag || 0 });

  // ---- queries ----
  const hit = (P.hit = { ok: false, p: [0, 0, 0], n: [0, 1, 0], t: 1, tag: null, shape: 0n });
  // ray from p along d (the length of d is the reach). Returns P.hit, or null
  P.ray = (p, d, mask = C.WORLD | C.PROP | C.DEBRIS) => { if (!ok(p[0], p[1], p[2]) || !ok(d[0], d[1], d[2])) return null; const r = B3().b3World_CastRayClosest(P.world, { x: p[0], y: p[1], z: p[2] }, { x: d[0], y: d[1], z: d[2] }, { maskBits: mask }); if (!r.hit) return null; hit.p[0] = r.point.x; hit.p[1] = r.point.y; hit.p[2] = r.point.z; hit.n[0] = r.normal.x; hit.n[1] = r.normal.y; hit.n[2] = r.normal.z; hit.t = r.fraction; hit.shape = r.shapeId; hit.tag = P.tags.get(r.shapeId) || null; return hit; };
  P.readAll = (ids, out) => B3().readTransforms(ids, out);
  P.save = () => B3().saveWorld({ id: P.world }); P.load = (img) => { B3().loadWorld({ id: P.world }, img); P.sync(); };
})();
