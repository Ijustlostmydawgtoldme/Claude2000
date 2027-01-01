// The body: joint positions, body parts and capsules, all measured from the ALS Ragdoll GLB.
// Metres, y is up, the fighter looks along +z and his left is +x.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q } = DW;
  // joints in the pose the GLB comes in. The right side is the mirror image of the left.
  const J = {
    pelvis: [0, 0.9675, -0.0106], spine1: [0, 1.0756, -0.0017], spine2: [0, 1.2676, -0.0152], spine3: [0, 1.4003, -0.035], neck: [0, 1.5642, -0.0587], head: [0, 1.6552, -0.0398],
    shoulder: [0.177, 1.4953, -0.0971], elbow: [0.3726, 1.2645, -0.1191], wrist: [0.5665, 1.1168, -0.0033], knuckle: [0.6449, 1.0348, 0.0448], index: [0.6304, 1.0381, 0.0677], pinky: [0.6403, 1.0302, -0.0016],
    hip: [0.0901, 0.953, -0.0053], knee: [0.1422, 0.5307, -0.018], ankle: [0.1708, 0.1347, -0.0807], toe: [0.1791, 0.0281, 0.0835],
  };
  const side = (p, s) => [p[0] * s, p[1], p[2]];
  const axesOf = (Y, X0) => { Y = V.norm([], Y); const X = V.norm([], V.adds([], X0, Y, -V.dot(X0, Y))); return Q.basis([], X, Y, V.cross([], X, Y)); };
  // Every limb gets its own axes: y runs up the bone, x points left in a relaxed stance, z is the front. With all joints
  // at zero the fighter stands straight with his arms hanging. Bending an elbow is a negative turn about x, a knee a positive one.
  const arm = (s) => { const S = side(J.shoulder, s), E = side(J.elbow, s), W = side(J.wrist, s), K = side(J.knuckle, s), u = V.sub([], E, S), f = V.sub([], W, E), X = V.mul([], V.cross([], u, f), -1); const across = V.sub([], side(J.index, s), side(J.pinky, s)), Yh = V.norm([], V.sub([], W, K)), Zh = V.norm([], V.adds([], across, Yh, -V.dot(across, Yh))); return { S, E, W, ua: axesOf(V.mul([], u, -1), X), la: axesOf(V.mul([], f, -1), X), ha: Q.basis([], V.cross([], Yh, Zh), Yh, Zh) }; };
  const leg = (s) => { const H = side(J.hip, s), K = side(J.knee, s), A = side(J.ankle, s); return { H, K, A, th: axesOf(V.sub([], H, K), [1, 0, 0]), ca: axesOf(V.sub([], K, A), [1, 0, 0]) }; };
  const L = arm(1), R = arm(-1), l = leg(1), r = leg(-1), I = [0, 0, 0, 1];

  // ---- physics bodies ----
  const PEL = 0, BEL = 1, CHE = 2, HEA = 3, UAL = 4, LAL = 5, UAR = 6, LAR = 7, THL = 8, CAL = 9, FOL = 10, THR = 11, CAR = 12, FOR = 13, NB = 14;
  // capsule in the GLB's pose: middle, axis, half length, radius
  const cap = (m, a, h, rad, s = 1) => { a = V.norm([], a); return { a: V.adds([], side(m, s), side(a, s), -h), b: V.adds([], side(m, s), side(a, s), h), r: rad }; };
  const X = [1, 0, 0];
  const armCaps = (s) => [[cap([0.2707, 1.3848, -0.1065], [-0.645, 0.761, 0.073], 0.118, 0.06, s)], [cap([0.4573, 1.2, -0.0676], [0.718, -0.548, 0.429], 0.1015, 0.045, s), cap([0.604, 1.066, 0.02], [0.35, -0.9, 0.2], 0.035, 0.045, s)]];
  const legCaps = (s) => [[cap([0.1158, 0.7442, -0.011], [-0.122, 0.992, 0.031], 0.162, 0.09, s)], [cap([0.1611, 0.3381, -0.0486], [0.071, -0.985, -0.157], 0.158, 0.07, s)], [cap([0.176, 0.046, 0.0], [0.05, -0.02, 1], 0.105, 0.046, s)]];
  const [cUL, cFL] = armCaps(1), [cUR, cFR] = armCaps(-1), [cTL, cCL, cOL] = legCaps(1), [cTR, cCR, cOR] = legCaps(-1);
  const B = [
    { n: 'pelvis', up: -1, at: J.pelvis, q: I, kg: 11, caps: [cap([0, 0.9726, -0.0143], X, 0.0355, 0.14)] },
    { n: 'belly', up: PEL, at: J.spine1, q: I, kg: 9, caps: [cap([0, 1.1193, -0.0043], X, 0.0368, 0.1248)] },
    { n: 'chest', up: BEL, at: J.spine2, q: I, kg: 18, caps: [cap([0, 1.3995, -0.045], X, 0.038, 0.156), cap([0, 1.491, -0.0604], X, 0.15, 0.07)] },
    { n: 'head', up: CHE, at: J.neck, q: I, kg: 6, caps: [cap([0, 1.7, -0.008], [0, 1, 0], 0.036, 0.097)] },
    { n: 'upperArmL', up: CHE, at: L.S, q: L.ua, kg: 3, caps: cUL }, { n: 'foreArmL', up: UAL, at: L.E, q: L.la, kg: 2.8, caps: cFL },
    { n: 'upperArmR', up: CHE, at: R.S, q: R.ua, kg: 3, caps: cUR }, { n: 'foreArmR', up: UAR, at: R.E, q: R.la, kg: 2.8, caps: cFR },
    { n: 'thighL', up: PEL, at: l.H, q: l.th, kg: 9, caps: cTL }, { n: 'calfL', up: THL, at: l.K, q: l.ca, kg: 4.5, caps: cCL }, { n: 'footL', up: CAL, at: l.A, q: I, kg: 2, caps: cOL },
    { n: 'thighR', up: PEL, at: r.H, q: r.th, kg: 9, caps: cTR }, { n: 'calfR', up: THR, at: r.K, q: r.ca, kg: 4.5, caps: cCR }, { n: 'footR', up: CAR, at: r.A, q: I, kg: 2, caps: cOR },
  ];
  const into = (p, b) => Q.unrot([], b.q, V.sub([], p, b.at)); // point in the GLB's pose -> the part's own axes
  for (const b of B) { b.caps = b.caps.map((c) => ({ a: into(c.a, b), b: into(c.b, b), r: c.r })); b.pin = b.up >= 0 ? into(b.at, B[b.up]) : [0, 0, 0]; }

  // ---- joints ---- limits in degrees. cone: [direction of the middle, half angle], hinge: [lowest, highest] turn about x
  const D = DW.DEG;
  B[BEL].joint = { up: 1, cone: [[0, 1, 0], 30 * D], twist: 22 * D }; B[CHE].joint = { up: 1, cone: [[0, 1, 0], 34 * D], twist: 34 * D }; B[HEA].joint = { up: 1, cone: [[0, 1, 0.12], 50 * D], twist: 75 * D };
  for (const [u, f, s] of [[UAL, LAL, 1], [UAR, LAR, -1]]) { B[u].joint = { cone: [[0.72 * s, -0.3, 0.62], 112 * D], twist: 115 * D }; B[f].joint = { hinge: [-152 * D, 3 * D] }; }
  for (const [t, c, o, s] of [[THL, CAL, FOL, 1], [THR, CAR, FOR, -1]]) { B[t].joint = { cone: [[0.22 * s, -0.8, 0.52], 76 * D], twist: 50 * D }; B[c].joint = { hinge: [-3 * D, 148 * D] }; B[o].joint = { hinge: [-42 * D, 55 * D] }; }

  // ---- visible parts ---- every bone of the GLB belongs to one of them. `mix` parts sit between two bodies so the spine and neck bend softly.
  const P = [
    { n: 'pelvis', b: PEL, at: J.pelvis, q: I, bones: ['pelvis'] }, { n: 'belly', b: BEL, at: J.spine1, q: I, bones: ['spine_01'] }, { n: 'waist', b: BEL, mix: CHE, at: J.spine2, q: I, bones: ['spine_02'] },
    { n: 'chest', b: CHE, at: J.spine2, q: I, bones: ['spine_03', 'clavicle_l', 'clavicle_r'] }, { n: 'neck', b: CHE, mix: HEA, at: J.neck, q: I, bones: ['neck'] }, { n: 'head', b: HEA, at: J.neck, q: I, bones: ['head'] },
    { n: 'upperArmL', b: UAL, at: L.S, q: L.ua, bones: ['upperarm_l'] }, { n: 'foreArmL', b: LAL, at: L.E, q: L.la, bones: ['lowerarm_l'] }, { n: 'handL', b: LAL, hand: 1, at: L.W, q: L.ha, bones: ['hand_l', 'index_l', 'middle_l', 'ring_l', 'pinky_l', 'thumb_l'] },
    { n: 'upperArmR', b: UAR, at: R.S, q: R.ua, bones: ['upperarm_r'] }, { n: 'foreArmR', b: LAR, at: R.E, q: R.la, bones: ['lowerarm_r'] }, { n: 'handR', b: LAR, hand: 0, at: R.W, q: R.ha, bones: ['hand_r', 'index_r', 'middle_r', 'ring_r', 'pinky_r', 'thumb_r'] },
    { n: 'thighL', b: THL, at: l.H, q: l.th, bones: ['thigh_l'] }, { n: 'calfL', b: CAL, at: l.K, q: l.ca, bones: ['calf_l'] }, { n: 'footL', b: FOL, at: l.A, q: I, bones: ['foot_l', 'ball_l'] },
    { n: 'thighR', b: THR, at: r.H, q: r.th, bones: ['thigh_r'] }, { n: 'calfR', b: CAR, at: r.K, q: r.ca, bones: ['calf_r'] }, { n: 'footR', b: FOR, at: r.A, q: I, bones: ['foot_r', 'ball_r'] },
    { n: 'weaponR', hold: 0 }, { n: 'weaponL', hold: 1 },
  ];
  const PI_ = {}; P.forEach((p, i) => { p.i = i; PI_[p.n] = i; if (p.at) p.pin = into(p.at, B[p.b]); });
  const d = (a, b) => V.dist(a, b);
  // Tailor's pose: every joint at zero, arms hanging. In this pose all parts have the same axes, so a point belongs to a part simply by
  // subtracting the part's origin. Costumes are cut in this pose.
  const drop = (o, l) => [o[0], o[1] - l, o[2]], ORG = {}; for (const n of ['pelvis', 'belly', 'waist', 'chest', 'neck', 'head']) ORG[n] = P[PI_[n]].at;
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; ORG['upperArm' + s] = side(J.shoulder, k); ORG['foreArm' + s] = drop(ORG['upperArm' + s], d(J.shoulder, J.elbow)); ORG['hand' + s] = drop(ORG['foreArm' + s], d(J.elbow, J.wrist)); ORG['thigh' + s] = side(J.hip, k); ORG['calf' + s] = drop(ORG['thigh' + s], d(J.hip, J.knee)); ORG['foot' + s] = drop(ORG['calf' + s], d(J.knee, J.ankle)); }
  ORG.weaponR = ORG.weaponL = [0, 0, 0];
  DW.body = {
    J, B, P, org: P.map((p) => ORG[p.n]), part: PI_, NB, NP: P.length, PEL, BEL, CHE, HEA, UAL, LAL, UAR, LAR, THL, CAL, FOL, THR, CAR, FOR,
    kg: B.reduce((s, b) => s + b.kg, 0), armU: d(J.shoulder, J.elbow), armF: d(J.elbow, J.wrist), legU: d(J.hip, J.knee), legF: d(J.knee, J.ankle), ankle: J.ankle[1], hipH: J.hip[1], pelH: J.pelvis[1],
    wristPin: [0, -d(J.elbow, J.wrist), 0], fist: 0.085, grip: [[0.036, -0.098, 0], [-0.036, -0.098, 0]], // in hand axes: the middle of the closed fist, and where a handle sits (right, left)
  };
})();
