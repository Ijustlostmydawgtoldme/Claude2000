// The clapping cat. One kill in a hundred brings it up from Hell: it climbs out of a burning hole, applauds, offers you a trip and goes back down.
'use strict';
(() => {
  const HY = window.HY, { rand, pick, chance, clamp, sat, smooth, lerp, damp } = HY, { sin, cos, hypot, atan2, abs, max, min, PI } = Math, P = HY.player, Po = HY.poses, J = HY.J;
  const C = (HY.cat = { CHANCE: 0.01, st: 'gone', t: 0, x: 0, y: 0, z: 0, yaw: 0, s: 1.16, up: 0, offer: false, pending: 0, waiting: false, seen: 0, rig: new HY.Rig(), look: { body: 'cat', tint: [1, 1, 1], gear: [], seed: 0.4, headK: 1.22, dis: 0, flash: 0 } });
  const WAIT = 9.5, BPS = 1.75;
  const HELLO = ['*clap*   *clap*   *clap*', 'Meow. I mean: bravo.', 'Not bad. For a skeleton.', 'Oh, I LIKED that one.', 'Now THAT was a kill.', 'Finally. Somebody with taste.'], ASK = ['Want to show me your might?', 'One hundred levels. No refunds.', 'There is more where he went.', 'Come down. It is warm.', 'I have a place for people like you.'], BYE = ['Thought so.', 'You know where to find me.', 'Everybody comes down sooner or later.', 'Your loss. Literally.', 'I will wait. I have nine lives.'];

  // ---------------------------------------------------------------- a hole straight into Hell: painted on the ground, but with real depth inside
  const holes = (HY.holes = []); let geo = null;
  HY.hole = (x, y, z, o = {}) => {
    if (!geo) geo = new THREE.CircleGeometry(1.25, 56).rotateX(-PI / 2); let h = holes.find((q) => !q.on);
    if (!h) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10, uniforms: { uTime: HY.uniforms.uTime, uNoise: HY.uniforms.uNoise, c: { value: new THREE.Vector3() }, R: { value: 1 }, H: { value: 9 } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w; uniform float uTime, R, H; uniform vec3 c; uniform sampler2D uNoise;
        void main(){ vec2 p = w.xz - c.xz; float r = length(p), g = atan(p.y, p.x), e = R * (.9 + .16 * (texture2D(uNoise, vec2(g * .55, .3)).r - .5) + .05 * sin(g * 7. + uTime * 1.3)); if (r > e * 1.12) discard;
          vec3 d = normalize(w - cameraPosition), k; float a = dot(d.xz, d.xz), b = dot(p, d.xz), t = (-b + sqrt(max(b * b - a * (r * r - e * e), 0.))) / max(a, 1e-5), y = d.y * t; // where the view ray meets the wall of the shaft
          if (y < -H) { t = -H / min(d.y, -.001); vec2 f = p + d.xz * t; float n = texture2D(uNoise, f * .09 + uTime * .06).r, m = texture2D(uNoise, f * .05 - uTime * .04).b; k = mix(vec3(1.5, .16, .01), vec3(6., 2.4, .4), smoothstep(.35, .75, n * .6 + m * .5)); }
          else { vec2 h = p + d.xz * t; float q = -y / H, an = atan(h.y, h.x), n = texture2D(uNoise, vec2(an * .8, y * .16)).r, v = texture2D(uNoise, vec2(an * 1.3, y * .22 + uTime * .16)).g; k = mix(vec3(.05, .014, .01), vec3(3.2, .75, .08), q * q) * (.35 + n) + vec3(3.4, .8, .08) * smoothstep(.56, .78, v) * (.15 + q); }
          float rim = smoothstep(.16 * R + .04, 0., abs(r - e)); k += vec3(4.2, 1.1, .14) * rim * rim; gl_FragColor = vec4(k, smoothstep(e * 1.12, e * .99, r)); }` }); h = { on: false, mesh: new THREE.Mesh(geo, m) }; h.mesh.renderOrder = 3; h.mesh.frustumCulled = false; HY.R.scene.add(h.mesh); holes.push(h); }
    Object.assign(h, { on: true, x, y, z, r: 0.02, want: o.r || 1.5, rate: o.rate || 7, H: o.depth || 9 }); h.mesh.visible = true; return h;
  };
  const holesTick = (dt) => { for (const h of holes) { if (!h.on) continue; h.r = damp(h.r, h.want, h.rate, dt); if (h.want < 0.02 && h.r < 0.06) { h.on = false; h.mesh.visible = false; continue; } const u = h.mesh.material.uniforms; u.c.value.set(h.x, h.y, h.z); u.R.value = h.r; u.H.value = h.H; h.mesh.position.set(h.x, h.y + 0.045, h.z); h.mesh.scale.setScalar(h.r); for (let i = 0, n = h.r > 2.5 ? 4 : 2; i < n; i++) if (chance(0.75)) { const a = rand(6.28); HY.fx.flame(h.x + cos(a) * h.r * 0.96, h.y + 0.05, h.z + sin(a) * h.r * 0.96, 1 + h.r * 0.22, 0, 2.4, 0); } if (chance(0.5)) { const a = rand(6.28), d = rand(h.r * 0.7); HY.fx.p(h.x + cos(a) * d, h.y + 0.1, h.z + sin(a) * d, rand(-0.6, 0.6), rand(3, 7), rand(-0.6, 0.6), { size: rand(0.05, 0.14), size1: 0.02, life: rand(0.6, 1.3), color: [4.2, 1.2, 0.15], frame: HY.fx.F.glow }); } } };

  // ---------------------------------------------------------------- when and where
  const spot = () => { const yaw = P.car ? atan2(P.car.vx || sin(P.car.yaw), P.car.vz || cos(P.car.yaw)) : HY.cam.yaw; for (let k = 0; k < 26; k++) { const a = yaw - (P.car ? 0.25 : 0.36) + (k % 2 ? 1 : -1) * Math.floor((k + 1) / 2) * 0.16, d = P.car ? 11 : k < 14 ? 4.9 : 3.9, /* a little to the right, so Johnny does not stand in the picture */ x = P.x + sin(a) * d, z = P.z + cos(a) * d, y = HY.world.ground(x, z, P.y + 0.8); if (!HY.nav.open(x, z) || abs(y - P.y) > 0.9 || HY.terrain(x, z) < -0.6) continue; if (HY.cars.some((c) => c.dist(x, y + 1, z) < 1.4)) continue; if (!HY.world.clear(P.x, P.y + 1.5, P.z, x, y + 1.5, z)) continue; return [x, y, z]; } return null; };
  const calm = () => !P.dead && !HY.boss.cur && !HY.truce && !HY.cam.shot && !P.dragon && (P.car ? P.car.speed < 5 && P.car.contacts > 2 : P.onG && ['free', 'swing'].includes(P.st));
  HY.on('playerkill', () => { if (HY.might.on || C.st !== 'gone' || C.pending > 0) return; if (Math.random() < C.CHANCE) C.pending = 45; });
  // o.offer false: it only claps
  C.appear = (o = {}) => {
    const s = o.at || spot(); if (!s) return false; C.pending = 0; [C.x, C.y, C.z] = s; C.yaw = atan2(P.x - C.x, P.z - C.z); C.st = 'rise'; C.t = 0; C.up = 0; C.offer = o.offer !== false; C.beat = 0; C.asked = C.shown = 0; C.hot = 0; C.look.dis = 0; C.rig.h.live = false; if (C.hole) C.hole.want = 0.01; C.hole = HY.hole(C.x, C.y, C.z, { r: 1.5 }); C.seen++;
    const F = HY.fx; HY.audio.play('hole', { x: C.x, y: C.y, z: C.z, vol: 1.2, ref: 24, pri: true }); HY.audio.play('thunder', { vol: 0.5, delay: 0.1 }); F.quake(C.x, C.y, C.z, 0.7); F.ring(C.x, C.y + 0.1, C.z, 6, 0.6, [4, 1, 0.15], [0, 1, 0], 0.9); HY.sky.light(C.x, C.y + 1.5, C.z, 0xff6a20, 90, 1.4, 22); for (let i = 0; i < F.n(26); i++) { const a = rand(6.28), v = rand(2, 6); F.p(C.x + cos(a), C.y + 0.1, C.z + sin(a), cos(a) * v, rand(4, 11), sin(a) * v, { size: rand(0.1, 0.35), life: rand(0.5, 1.1), color: [0.2, 0.14, 0.12], add: 0, frame: F.F.shard, grav: 18, spin: rand(-9, 9) }); }
    for (const f of HY.foes) if (!f.dead && !f.boss && f.D < 24 && ['free', 'atk', 'shoot', 'cheer', 'hit'].includes(f.st)) { f.cancelTaunt(); f.set('gawk'); f.gawk = rand(2, 4.5); f.gx = C.x; f.gz = C.z; } HY.emit('cat', 'appear'); return true;
  };
  HY.on('travel', () => { for (const h of holes) { h.on = false; h.mesh.visible = false; } C.hole = null; C.st = 'gone'; C.waiting = false; C.pending = 0; }); // it does not travel with you
  C.leave = () => { if (C.st === 'gone' || C.st === 'sink') return; C.st = 'sink'; C.t = 0; C.waiting = false; };
  const accept = () => { C.waiting = false; C.st = 'take'; C.t = 0; HY.might.descend(); };

  // ---------------------------------------------------------------- every frame
  const o3 = [0, 0, 0]; C.tick = (dt, rdt) => {
    holesTick(dt); if (C.pending > 0) { C.pending -= dt; if (calm() && !(C.look1 > 0)) { C.look1 = 0.25; C.appear(); } C.look1 -= dt; } if (C.st === 'gone') return; C.t += dt; const F = HY.fx, D = hypot(P.x - C.x, P.z - C.z), actor = C;
    if (C.st === 'rise' && C.offer && !C.shown && C.t > 0.35) { C.shown = 1; if (!P.car && !HY.cam.shot && D < 8 && P.st !== 'cut') { P.safe = max(P.safe, 3.2); const a = C.yaw + 0.16, sx = sin(a), sz = cos(a); HY.cam.play(2.5, (t, c) => { const u = HY.easeInOut(sat(t / 2.4)), d = 2.75 - 0.75 * u; c.x = C.x + sx * d * C.s; c.y = C.y + (1.05 + 0.12 * u) * C.s; c.z = C.z + sz * d * C.s; c.tx = C.x; c.ty = C.y + 1.0 * C.s; c.tz = C.z; c.fov = HY.R.cam.aspect < 1 ? 58 : 44; }, { blend: 0.3, id: 'cat' }); } } // look who is here
    if (C.st === 'rise') { C.up = HY.easeOut(sat(C.t / 0.95)); if (C.t > 1.05) { C.st = 'clap'; C.t = 0; HY.hud.say(actor, pick(HELLO), 2.8); HY.audio.play('meow', { x: C.x, y: C.y + 1.6, z: C.z, vol: 0.9, rate: 0.72, ref: 14 }); } }
    else if (C.st === 'clap') {
      C.up = 1; C.yaw = HY.dampAngle(C.yaw, atan2(P.x - C.x, P.z - C.z), 5, dt); if (!C.asked && C.t > 3 && C.offer) { C.asked = 1; HY.hud.say(actor, pick(ASK), 3.2); }
      C.waiting = C.offer && !P.dead && !HY.boss.cur && D < (P.car ? 18 : 13); if (C.waiting) { const n = Math.ceil(WAIT - C.t); HY.hud.prompt(`[E] GO TO HELL with the cat${HY.missions.cur ? ' (this ends your mission)' : ''}  ${n}`); if (HY.input.hit.use) { HY.input.hit.use = false; accept(); return; } } if (C.t > (C.offer ? WAIT : 4.6) || D > 40 || HY.boss.cur) C.leave();
    } else if (C.st === 'sink') { if (C.t - dt <= 0) { if (C.offer && D < 20) HY.hud.say(actor, pick(BYE), 1.8); C.waiting = false; } const u = sat((C.t - 0.9) / 0.75); C.up = 1 - u * u; if (C.t > 1.1 && C.hole) C.hole.want = 0.01; if (C.t > 1.1 && !C.boom) { C.boom = 1; HY.audio.play('hole', { x: C.x, y: C.y, z: C.z, vol: 0.8, rate: 1.3, ref: 20 }); } if (C.t > 1.9) { C.st = 'gone'; C.boom = 0; C.hole = null; HY.emit('cat', 'gone'); return; } }
    else if (C.st === 'take') { C.up = 1; if (C.t > 9) { C.st = 'gone'; if (C.hole) C.hole.want = 0.01; C.hole = null; } return; }
    // the applause itself
    const t = C.t * BPS + (C.st === 'rise' ? 0 : 1), n = Math.floor(t - 0.2); if (C.st !== 'sink' && C.up > 0.6 && n > C.beat) { C.beat = n; C.hot = 1; HY.audio.any('clap', { x: C.x, y: C.y + 1.3, z: C.z, vol: 1, rate: rand(0.92, 1.05), ref: 15 }); const h = C.rig.point(J.handL, -0.03, -0.07, 0, o3); F.sparks(h[0], h[1], h[2], 5, [4, 1.2, 0.15], 4); F.ring(h[0], h[1], h[2], 0.55, 0.22, [2.6, 0.8, 0.1], [sin(C.yaw), 0.2, cos(C.yaw)], 0.5); } C.hot = max(0, C.hot - dt * 4); if (D < 9 && C.st === 'clap') HY.audio.loop('purr', 'purr', { x: C.x, y: C.y + 1, z: C.z, vol: 0.5, rate: 0.8, ref: 5 });
  };
  C.draw = () => {
    if (C.st === 'gone' || C.hidden) return; const r = C.rig, t = C.t * BPS + (C.st === 'rise' ? 0 : 1), sink = C.st === 'sink' ? sat(C.t / 0.5) : 0; r.reset(); Po.clap(r, t / BPS, BPS); if (sink > 0) { r.palm = null; r.ik[0] = r.ik[1] = null; r.armL(-0.05, 0.25, 0.3, 0.5); r.armR(2.3, 0.5, 0, 0.5 + 0.35 * sin(C.t * 13)); r.handL = r.handR = 1; r.head(0.05, 0, -0.18); } r.hips(0.02 * sin(t * PI), -0.2 + 0.02 * sin(t * 6.28), 0.02, 0.03, 0, 0); r.legL(0.5, 0.2, 0.2, 0.8, 0.2); r.legR(0.45, 0.22, 0.2, 0.75, 0.2); // stands knee-deep in the hole
    C.look.lens = C.hot; const y = C.y - 0.42 * C.s - (1 - C.up) * 2.1 * C.s; r.place(C.x, y, C.z, C.yaw, C.s); r.solve(C.st === 'rise' && C.t < 0.1 ? 1 : 0.5); HY.sk.draw(r, C.look, hypot(HY.R.cam.position.x - C.x, HY.R.cam.position.z - C.z) < 22 ? 0 : 1);
  };
})();
