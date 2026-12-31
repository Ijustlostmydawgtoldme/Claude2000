// Street furniture: drawn near the camera with instancing, breakable, explosive where it makes sense.
'use strict';
(() => {
  const HY = window.HY, { M4 } = HY;
  const Props = (HY.props = { list: [], batches: {}, grid: new Map() });
  // radius, height, mass: small ones fly when hit, big ones are colliders
  const INFO = { lamp: { r: 0.25, h: 5.2, hp: 60, m: 3, range: 260, lod: 34 }, barrel: { r: 0.36, h: 0.98, hp: 20, m: 1.4, boom: 1, range: 130, lod: 26 }, hydrant: { r: 0.24, h: 0.92, hp: 60, m: 2, range: 90, lod: 22 }, trash: { r: 0.34, h: 1.05, hp: 15, m: 0.8, range: 90, lod: 22 }, bench: { r: 0.6, h: 1, hp: 30, m: 1.6, range: 110, lod: 22 }, deadtree: { r: 0.32, h: 6, hp: 90, m: 5, range: 240, lod: 40 }, grave1: { r: 0.42, h: 1.4, hp: 45, m: 2.6, range: 140, lod: 24 }, grave2: { r: 0.4, h: 1.7, hp: 45, m: 2.6, range: 140, lod: 24 }, grave3: { r: 0.42, h: 1.1, hp: 45, m: 2.6, range: 140, lod: 24 }, coffin: { r: 0.6, h: 0.6, hp: 30, m: 2, range: 120, lod: 24 }, crate: { r: 0.52, h: 1.02, hp: 25, m: 1.2, loot: 1, range: 130, lod: 26 }, cone: { r: 0.2, h: 0.66, hp: 1, m: 0.2, range: 90, lod: 18 } };
  Props.INFO = INFO;
  const CS = 24, key = (x, z) => Math.floor(x / CS) * 4096 + Math.floor(z / CS);
  const e = new THREE.Euler(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
  Props.add = (type, x, y, z, yaw, s = 1, tint = [1, 1, 1]) => { const p = { type, x, y, z, yaw, s, tint, on: true, hp: INFO[type].hp, info: INFO[type], m: M4(x, y, z, 0, yaw, 0, s), respawn: 0 }; Props.list.push(p); const k = key(x, z); let l = Props.grid.get(k); if (!l) Props.grid.set(k, (l = [])); l.push(p); return p; };
  Props.init = (scene, Q) => {
    for (const p of HY.city.props) Props.add(p.type, p.x, p.y, p.z, p.yaw, p.s, p.tint);
    for (const l of HY.city.lamps) Props.add('lamp', l[0], l[1], l[2], l[3]);
    const count = {}; for (const p of Props.list) count[p.type] = (count[p.type] || 0) + 1; const far = Q.name === 'low' ? 0.5 : Q.name === 'medium' ? 0.7 : 1;
    for (const t in count) { INFO[t].R = INFO[t].range * far; Props.batches[t] = [0, 1].map((l) => new HY.Batch(scene, HY.models.geo(t, l + Q.lodBias), HY.mats.sculpt, l ? Math.min(count[t], 260) + 120 : 40, { shadow: Q.shadows })); const [a, b] = Props.batches[t]; a.more = () => b; }
    // pools of light under the lamps, painted as additive discs
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = (Props.poolMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTime: HY.uniforms.uTime }, vertexShader: 'varying vec2 v; varying float d; void main(){ v = uv - .5; vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 v; varying float d; uniform float uTime; void main(){ float r = length(v) * 2.; float a = pow(max(1. - r, 0.), 2.) * smoothstep(210., 60., d); gl_FragColor = vec4(vec3(1.25, .36, .05) * a * .5 * (.93 + .07 * sin(uTime * 9.)), 1.); }' }));
    Props.pools = new THREE.InstancedMesh(g, m, 420); Props.pools.frustumCulled = false; Props.pools.count = 0; Props.pools.renderOrder = 1; scene.add(Props.pools);
    Props.refresh(0, 0, true);
  };
  let timer = 0; Props.dirty = true;
  Props.update = (dt, cx, cz) => { timer -= dt; if (timer <= 0 || Props.dirty) { timer = 0.3; Props.refresh(cx, cz); } for (const p of Props.dead) { p.respawn -= dt; if (p.respawn <= 0 && HY.dist2(p.x, p.z, cx, cz) > 90 * 90) { p.on = true; p.hp = p.info.hp; Props.dead.splice(Props.dead.indexOf(p), 1); break; } } };
  Props.dead = [];
  Props.refresh = (cx, cz) => {
    Props.dirty = false; const B = Props.batches; for (const t in B) { B[t][0].begin(); B[t][1].begin(); } const pl = Props.pools; let n = 0;
    for (const p of Props.list) { if (!p.on) continue; const d = HY.dist2(p.x, p.z, cx, cz), i = p.info; if (d > i.R * i.R) continue; const l = d < i.lod * i.lod ? 0 : 1; B[p.type][l].add(p.m, p.tint[0], p.tint[1], p.tint[2], 0, 0, 0, p.x);
      if (p.type === 'lamp' && n < 420) { const a = pl.instanceMatrix.array, o = n++ * 16, s = 11, wx = p.x + Math.sin(p.yaw) * 1.15, wz = p.z + Math.cos(p.yaw) * 1.15; a.fill(0, o, o + 16); a[o] = s; a[o + 5] = 1; a[o + 10] = s; a[o + 12] = wx; a[o + 13] = 0.17; a[o + 14] = wz; a[o + 15] = 1; } }
    pl.count = n; pl.instanceMatrix.needsUpdate = true; for (const t in B) { B[t][0].end(); B[t][1].end(); if (B[t][1].miss) Props.dirty = true; }
  };
  // visit standing props near a point
  Props.each = (x, z, r, fn) => { for (let i = Math.floor((x - r) / CS); i <= Math.floor((x + r) / CS); i++) for (let j = Math.floor((z - r) / CS); j <= Math.floor((z + r) / CS); j++) { const l = Props.grid.get(i * 4096 + j); if (l) for (const p of l) if (p.on && HY.dist2(p.x, p.z, x, z) < (r + p.info.r) ** 2) fn(p); } };
  Props.smash = (p, vx, vy, vz, by) => { if (!p.on) return; p.on = false; p.respawn = 45; Props.dead.push(p); Props.dirty = true; HY.emit('smash', p, vx, vy, vz, by); };
  Props.hurt = (p, dmg, vx, vy, vz, by) => { p.hp -= HY.sandbox.big(dmg, by, p); if (p.hp <= 0) Props.smash(p, vx, vy, vz, by); };
})();
