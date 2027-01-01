// Draws every skeleton (and the bones flying off them) with shared instanced batches.
'use strict';
(() => {
  const HY = window.HY, { Batch, J } = HY;
  const PART = ['pelvis', 'torso', 'skull', 'jaw', 'upperArm', 'forearm', 0, 'upperArm', 'forearm', 1, 'thigh', 'shin', 'foot', 'thigh', 'shin', 'foot'];
  const HANDS = ['handGrip', 'handOpen', 'handHorns', 'handPoint'];
  const CAT = ['catHips', 'catTorso', 'catHead', 'catJaw', 'catArm', 'catFore', 0, 'catArm', 'catFore', 1, 'catThigh', 'catShin', 'catFoot', 'catThigh', 'catShin', 'catFoot']; // the same sixteen joints, but furry
  const M4 = (px, py, pz, rx = 0, ry = 0, rz = 0, s = 1) => new Float32Array(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)).elements);
  const H = Math.PI / 2, ID = M4(0, 0, 0);

  // where each piece of gear is attached: [joint, local matrix, mirrored?]
  const WEAPON_R = M4(0.028, -0.072, 0, H, 0, 0);
  const ATT = {
    horns: [J.head, ID], mohawk: [J.head, ID], copcap: [J.head, ID], swat: [J.head, ID], viking: [J.head, ID], crown: [J.head, ID], partyhat: [J.head, ID], tophat: [J.head, ID], shades: [J.head, ID],
    vest: [J.torso, ID], swatvest: [J.torso, ID], jetpack: [J.torso, ID], belt: [J.hips, ID],
    shield: [J.foreL, M4(0.05, -0.17, 0.0, 0, H, 0)],
    fleshHead: [J.head, ID], hairdo: [J.head, ID], tee: [J.torso, ID], jeansTop: [J.hips, ID],
    skinMask: [J.head, ID], kingShield: [J.foreL, M4(0.05, -0.17, 0.0, 0, H, 0)],
    guitar: [J.torso, M4(0.02, 0.02, 0.24, 0.1, 0, -0.95)],
    trumpet: [J.head, M4(0, -0.115, 0.19)],
  };
  const PAIRS = { pauldron: [[J.torso, M4(0.242, 0.5, -0.026)], [J.torso, M4(-0.242, 0.5, -0.026)]], boot: [[J.footL, ID], [J.footR, ID]], bracer: [[J.foreL, ID], [J.foreR, ID]], teeSleeve: [[J.armL, ID], [J.armR, ID]], jeansThigh: [[J.thighL, ID], [J.thighR, ID]], jeansShin: [[J.shinL, ID], [J.shinR, ID]], sneaker: [[J.footL, ID], [J.footR, ID]] };
  const HAND_ITEMS = ['sword', 'shotgun', 'rifle', 'minigun', 'launcher', 'fireworkGun', 'sparkler', 'champagne'];
  for (const n of HAND_ITEMS) ATT[n] = [J.handR, WEAPON_R];
  ATT.shake = [J.handR, WEAPON_R]; HY.shakeHeld = { s: 1, t: [1, 1, 1] }; // size and flavour of the one in Johnny's hand

  const tmp = new Float32Array(16);
  const mul = (out, a, ao, b) => { // out = a[ao..] * b
    for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 3; r++) out[c * 4 + r] = a[ao + r] * x + a[ao + 4 + r] * y + a[ao + 8 + r] * z + a[ao + 12 + r] * w; out[c * 4 + 3] = c === 3 ? 1 : 0; }
    return out;
  };
  HY.mmul = mul; HY.M4 = M4;

  const SK = (HY.sk = { lods: [], gear: {}, all: [] });
  SK.init = (scene, q) => {
    const mat = HY.mats.sculpt, base = q.lodBias | 0, caps = q.instCaps || [18, 90];
    const mk = (geo, cap, o) => { const b = new Batch(scene, geo, mat, cap, o); SK.all.push(b); return b; };
    for (let l = 0; l < 2; l++) {
      const L = l + base, C = l ? Math.max(130, caps[l]) : caps[l], o = { shadow: q.shadows };
      const S = { L };
      for (const p of ['pelvis', 'torso', 'skull', 'jaw']) S[p] = mk(HY.models.geo(p, L), C, o);
      for (const p of ['upperArm', 'forearm', 'thigh', 'shin', 'foot']) S[p] = mk(HY.models.geo(p, L), C * 2, o);
      S.hand = [[], []];
      HANDS.forEach((h, i) => { const n = Math.ceil(i ? C * 0.7 : C); S.hand[0].push(mk(HY.models.geo(h, L), n, o)); S.hand[1].push(mk(HY.models.mirrored(h, L), n, o)); });
      const seg = l ? [8, 6] : [18, 12], eye = (x) => { const g = new THREE.SphereGeometry(0.0172, ...seg); g.translate(x, -0.0125, 0.079); return g; };
      S.eyes = new Batch(scene, THREE.mergeGeometries([eye(0.0405), eye(-0.0405)]), HY.mats.eye, C, { shadow: false, receive: false }); SK.all.push(S.eyes);
      SK.lods.push(S);
    }
    const [A, B] = SK.lods, to = (a, b) => { a.more = () => b; }; for (const k in A) if (k === 'hand') A.hand.forEach((l, s) => l.forEach((b, i) => to(b, B.hand[s][i]))); else if (A[k].add) to(A[k], B[k]); // too many close by: the rest get the simpler model
    SK.scene = scene; SK.q = q; SK.baseLod = base; SK.mk = mk;
  };
  // gear batches appear the first time something is worn
  const CAPS = { catHead: [4, 40], catJaw: [4, 40], catShades: [4, 40], catTorso: [4, 40], catHips: [4, 40], catArm: [8, 80], catFore: [8, 80], catThigh: [8, 80], catShin: [8, 80], catFoot: [8, 80], catPaw: [8, 80], catFist: [8, 80], furSeg: [36, 360], pillar: [14, 14], skinSeg: [44, 44], spike: [70, 70], arrow: [40, 40], tooth: [90, 90], gem: [12, 24], cookie: [8, 8], wheel: [28, 420], wheelBig: [8, 16], wheelBike: [26, 26], milk: [10, 30], cash: [16, 40], missile: [8, 24], vertebraBig: [40, 60], thighBig: [4, 4] };
  const gearBatch = (name, l, mirror) => {
    const k = name + l + (mirror ? 'm' : ''), c = CAPS[name] || [16, 130];
    if (SK.gear[k]) return SK.gear[k]; const b = (SK.gear[k] = SK.mk(mirror ? HY.models.mirrored(name, l + SK.baseLod) : HY.models.geo(name, l + SK.baseLod), c[l], { shadow: SK.q.shadows })); if (!l) b.more = () => gearBatch(name, 1, mirror); return b;
  };
  SK.warm = (names) => { for (const n of names) { gearBatch(n, 0); gearBatch(n, 1); } };
  SK.begin = () => { for (const b of SK.all) b.begin(); };
  SK.end = () => { for (const b of SK.all) b.end(); };

  /* look: { tint:[r,g,b], eye:[r,g,b], eyeA, glow, dis, flash, seed, heat, gear:[names], cloth:[r,g,b], weapon, off, nohead } */
  SK.draw = (rig, k, lod = 0) => {
    const S = SK.lods[lod], m = rig.m, t = k.tint, seed = k.seed || 0, glow = k.glow || 0, dis = k.dis || 0, fl = k.flash || 0, heat = k.heat || 0;
    if (k.body === 'cat') { cat(rig, k, lod); const c = k.cloth || t; if (k.gear) for (const n of k.gear) SK.wear(rig, n, c, lod, dis, fl, seed); if (k.weapon) SK.wear(rig, k.weapon, c, lod, dis, fl, seed); if (k.off) SK.wear(rig, k.off, c, lod, dis, fl, seed); return; }
    const boots = k.gear && (k.gear.indexOf('boot') >= 0 || k.gear.indexOf('sneaker') >= 0), jeans = k.gear && k.gear.indexOf('jeansTop') >= 0, tee = k.gear && k.gear.indexOf('tee') >= 0;
    const paws = k.gear && k.gear.indexOf('catGloves') >= 0;
    for (let j = 0; j < 16; j++) {
      if ((k.hide && k.hide[j]) || (paws && (j === 6 || j === 9)) || (boots && (j === 12 || j === 15)) || (jeans && (j === 0 || j === 10 || j === 13))) continue;
      const p = PART[j]; const b = p === 0 ? S.hand[0][rig.handL] : p === 1 ? S.hand[1][rig.handR] : S[p];
      if (tee && j === 1) { for (let i = 0; i < 16; i++) slim[i] = m[16 + i]; for (const i of [0, 1, 2]) { slim[i] *= 0.86; slim[8 + i] *= 0.8; } b.add(slim, t[0], t[1], t[2], glow, dis, fl, seed + 0.13, heat); continue; } // breathe in, there is a shirt over those ribs
      b.add(m.subarray(j * 16, j * 16 + 16), t[0], t[1], t[2], glow, dis, fl, seed + j * 0.13, heat);
    }
    if (!(k.hide && k.hide[2]) || k.flesh) { const e = k.eye; S.eyes.add(m.subarray(32, 48), e[0], e[1], e[2], k.eyeA === undefined ? 1 : k.eyeA, dis); }
    const g = k.gear, c = k.cloth || t;
    if (g) for (let i = 0; i < g.length; i++) SK.wear(rig, g[i], c, lod, dis, fl, seed);
    if (k.weapon) SK.wear(rig, k.weapon, c, lod, dis, fl, seed);
    if (k.off) SK.wear(rig, k.off, c, lod, dis, fl, seed);
  };
  // the clapping cat: fur over every joint, sunglasses, and a tail that never holds still
  const FUR = [1, 1, 1], hm = new Float32Array(16), headM = (m, j, K) => { const o = j * 16; for (let i = 0; i < 12; i++) hm[i] = i % 4 === 3 ? 0 : m[o + i] * K; for (let i = 12; i < 15; i++) hm[i] = m[32 + i] + (m[o + i] - m[32 + i]) * K; hm[15] = 1; return hm; };
  const cat = (rig, k, lod) => {
    const m = rig.m, t = k.fur || FUR, dis = k.dis || 0, fl = k.flash || 0, seed = k.seed || 0, glow = k.glow || 0;
    for (let j = 0; j < 16; j++) { if (k.hide && k.hide[j]) continue; const n = CAT[j]; if (n === 0 || n === 1) gearBatch((n ? rig.handR : rig.handL) ? 'catPaw' : 'catFist', lod, n === 1).add(m.subarray(j * 16, j * 16 + 16), t[0], t[1], t[2], glow, dis, fl, seed, 0); else gearBatch(n, lod).add((j === 2 || j === 3) && k.headK ? headM(m, j, k.headK) : m.subarray(j * 16, j * 16 + 16), t[0], t[1], t[2], glow, dis, fl, seed + j * 0.1, 0); }
    if (!(k.hide && k.hide[2])) gearBatch('catShades', lod).add(k.headK ? headM(m, 2, k.headK) : m.subarray(32, 48), 1, 1, 1, 0, dis, fl + (k.lens || 0) * 0.8, seed, 0);
    // the tail starts at the back of the hips, sweeps out and curls up
    const s = Math.hypot(m[0], m[1], m[2]), T = HY.uniforms.uTime.value + seed * 3, n = 9, L = 0.082 * s; let x = m[12] + m[4] * 0.07 - m[8] * 0.13, y = m[13] + m[5] * 0.07 - m[9] * 0.13, z = m[14] + m[6] * 0.07 - m[10] * 0.13;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), p = -0.55 + 2.35 * u * u + 0.12 * Math.sin(T * 1.7 - i * 0.6), w = (0.1 + 0.5 * u) * Math.sin(T * 2.3 - i * 0.55), cp = Math.cos(p), a = Math.sin(w) * cp, b = Math.sin(p), c = -Math.cos(w) * cp, dx = (m[0] * a + m[4] * b + m[8] * c) / s, dy = (m[1] * a + m[5] * b + m[9] * c) / s, dz = (m[2] * a + m[6] * b + m[10] * c) / s, r = (0.05 - 0.012 * u + 0.012 * Math.sin(u * 3.1)) * s * 2.1; if (dis < 0.6) HY.boss.limb('furSeg', x, y, z, dx, dy, dz, i === n - 1 ? r * 0.8 : r, L, t, { flash: fl, dis }, lod); x += dx * L; y += dy * L; z += dz * L; }
  };
  // the golden gauntlet: cuff, hand plate and six kidney stones (rig.lit = the one that glows right now)
  const GEMS = [[0.0255, -0.066, 0.0285, 0.62, [1.1, 0.25, 2]], [0.0255, -0.066, 0.0095, 0.62, [0.2, 0.7, 2.2]], [0.0255, -0.066, -0.0095, 0.62, [2.1, 0.16, 0.12]], [0.0255, -0.066, -0.027, 0.58, [2, 0.75, 0.1]], [0.0175, -0.034, 0.047, 0.6, [0.2, 1.8, 0.4]], [0.0295, -0.027, 0, 1.2, [2, 1.55, 0.2]]].map(([x, y, z, s, c]) => [M4(x, y, z, 0, 0, 0, s), c]);
  const gauntlet = (rig, lod, dis, fl, seed) => { gearBatch('gauntCuff', lod).add(mul(tmp, rig.m, J.foreL * 16, ID), 1, 1, 1, 0, dis, fl, seed, 0); gearBatch('gauntHand', lod).add(mul(tmp, rig.m, J.handL * 16, ID), 1, 1, 1, 0, dis, fl, seed, 0); GEMS.forEach(([m, k], i) => { const on = rig.lit === i, q = on ? 1.8 : 1; gearBatch('gem', lod).add(mul(tmp, rig.m, J.handL * 16, m), k[0] * q, k[1] * q, k[2] * q, on ? 3.2 : 0.55, dis, 0, seed, 0); }); };
  SK.wear = (rig, name, c, lod, dis = 0, fl = 0, seed = 0) => {
    if (name === 'gauntlet') return gauntlet(rig, lod, dis, fl, seed); if (name === 'catGloves') { for (const [n, j] of [[0, 6], [1, 9]]) gearBatch((n ? rig.handR : rig.handL) ? 'catPaw' : 'catFist', lod, n === 1).add(rig.m.subarray(j * 16, j * 16 + 16), 1, 1, 1, 0, dis, fl, seed, 0); return; } if (name === 'shield' && rig.royal) name = 'kingShield';
    const P = PAIRS[name];
    if (P) { for (let s = 0; s < 2; s++) gearBatch(name, lod, s === 1).add(mul(tmp, rig.m, P[s][0] * 16, P[s][1]), c[0], c[1], c[2], 0, dis, fl, seed, 0); return; }
    const a = ATT[name]; if (!a) return;
    mul(tmp, rig.m, a[0] * 16, a[1]); if ((name === 'shield' || name === 'kingShield') && rig.sh.w > 0.02) for (let i = 0; i < 16; i++) tmp[i] += (rig.shM[i] - tmp[i]) * rig.sh.w;
    if (name === 'shake') { const k = HY.shakeHeld; for (let i = 0; i < 11; i++) if (i % 4 !== 3) tmp[i] *= k.s; c = k.t; }
    gearBatch(name, lod).add(tmp, c[0], c[1], c[2], 0, dis, fl, seed, 0);
    if (name === 'minigun') { HY.mmul(tmp2, tmp, 0, spinM(SK.spin || 0)); gearBatch('minigunBarrels', lod).add(tmp2, 1, 1, 1, 0, dis, fl, seed, SK.barrelHeat || 0); }
  };
  const slim = new Float32Array(16), tmp2 = new Float32Array(16), sm = M4(0, 0.02, 0.1);
  const spinM = (a) => { const c = Math.cos(a), s = Math.sin(a); sm[0] = c; sm[1] = s; sm[4] = -s; sm[5] = c; return sm; };
  // a loose part (debris, pickups, thrown skulls)
  SK.part = (name, e, t, o = {}, lod = 1) => {
    const S = SK.lods[lod]; let b = S[name];
    if (!b) { if (name === 'handL') b = S.hand[0][0]; else if (name === 'handR') b = S.hand[1][0]; else b = gearBatch(name, lod, o.mirror); }
    if (b.add(e, t[0], t[1], t[2], o.glow || 0, o.dis || 0, o.flash || 0, o.seed || 0, o.heat || 0) < 0 && !lod) SK.part(name, e, t, o, 1); // the good ones are used up
  };
  SK.eyes = (e, c, a = 1, lod = 0) => SK.lods[lod].eyes.add(e, c[0], c[1], c[2], a);
  SK.PART_OF = ['pelvis', 'torso', 'skull', 'jaw', 'upperArm', 'forearm', 'handL', 'upperArm', 'forearm', 'handR', 'thigh', 'shin', 'foot', 'thigh', 'shin', 'foot'];
  SK.ATT = ATT;
})();
