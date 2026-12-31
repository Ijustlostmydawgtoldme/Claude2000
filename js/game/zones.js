// Danger, painted on the floor. Every boss attack shows here where it is going to land before it does.
// The colours are a language: orange = get out, blue = jump, yellow = a grab (blocking is useless), red with a skull = kills at once, green = safe.
'use strict';
(() => {
  const HY = window.HY, { clamp, wrap, rand, chance } = HY, { sin, cos, hypot, abs, min, max, PI, atan2 } = Math, P = HY.player;
  const CAP = 110, KIND = { disc: 0, rect: 1, cone: 2 }, Z = (HY.zones = { list: [], waves: [] }); let mesh = null, A, B, C, n = 0;
  Z.COL = { out: [3.2, 0.62, 0.07], jump: [0.3, 1.35, 3.4], grab: [3.0, 2.1, 0.16], dead: [4.4, 0.1, 0.07], safe: [0.35, 2.9, 0.6] };

  /* add a zone. disc: x z r r0 | rect: x z (where it starts) yaw l w | cone: x z yaw r r0 a (half angle)
     warn: seconds until it strikes, hold: seconds it stays dangerous after that, top: how high it reaches
     at(q): keeps moving it until `lock` seconds before the strike, fire(q): the show, hit(q): only if the player is inside, soft: picture only */
  Z.add = (kind, o) => { const q = { k: KIND[kind], x: 0, z: 0, y: P.y, yaw: 0, r: 3, r0: 0, l: 10, w: 2, a: 0.6, t: 0, warn: 1, hold: 0, lock: 0, every: 0.5, top: 99, col: Z.COL.out, dead: false, soft: false, alpha: 1, struck: false, ...o }; if (q.at) q.at(q); q.gy = floorAt(q); Z.list.push(q); return q; };
  const floorAt = (q) => HY.world.ground(q.k === 1 ? q.x + sin(q.yaw) * min(6, q.l * 0.5) : q.x, q.k === 1 ? q.z + cos(q.yaw) * min(6, q.l * 0.5) : q.z, q.y + 1.2, 0.6);
  Z.covers = (q, x, z, m = 0) => { const dx = x - q.x, dz = z - q.z; if (q.k === 1) { const s = sin(q.yaw), c = cos(q.yaw), u = dx * s + dz * c, v = dx * c - dz * s; return u > -m && u < q.l + m && abs(v) < q.w / 2 + m; } const d = hypot(dx, dz); if (d > q.r + m || d < q.r0 - m) return false; return q.k === 0 || d < 0.3 + m || abs(wrap(atan2(dx, dz) - q.yaw)) < q.a + m / max(d, 0.5); };
  Z.on = (q) => { const T = P.car || P.dragon || P; return T.y < q.gy + q.top && T.y > q.gy - 3 && Z.covers(q, T.x, T.z, P.car ? 0.8 : 0); };
  Z.drop = (q) => { const i = Z.list.indexOf(q); if (i >= 0) Z.list.splice(i, 1); };
  Z.clear = () => { Z.list.length = 0; Z.waves.length = 0; };

  // a ring that runs over the ground: jump it. v > 0 runs outward, v < 0 closes in from `from`
  Z.wave = (x, y, z, o = {}) => { const w = { x, y, z, v: 17, max: 26, from: 1.5, top: 0.75, half: 0.95, col: Z.COL.jump, hit: null, done: false, ...o }; w.r = w.from; Z.waves.push(w); return w; };

  Z.update = (dt) => {
    for (let i = Z.list.length - 1; i >= 0; i--) {
      const q = Z.list[i]; if (!q) continue; q.t += dt; if (q.at && q.t < q.warn - q.lock) { q.at(q); q.gy = floorAt(q); }
      if (!q.struck) { if (q.t < q.warn) continue; q.struck = true; q.next = q.every; if (q.fire) q.fire(q); if (!q.soft && q.hit && Z.on(q)) q.hit(q); }
      else if (q.t < q.warn + q.hold) { if (!q.soft && q.hit && (q.next -= dt) <= 0) { if (Z.on(q)) q.hit(q); q.next = q.every; } }
      if (q.t > q.warn + q.hold + 0.28) Z.drop(q);
    }
    for (let i = Z.waves.length - 1; i >= 0; i--) {
      const w = Z.waves[i], was = w.r; w.r += w.v * dt; const d = hypot(P.x - w.x, P.z - w.z), lo = min(was, w.r) - w.half, hi = max(was, w.r) + w.half;
      for (let k = 0, m = HY.fx.n(3); k < m; k++) { const a = rand(6.28); HY.fx.flame(w.x + cos(a) * w.r, w.y + 0.1, w.z + sin(a) * w.r, 0.9, cos(a) * w.v * 0.3, 2.2, sin(a) * w.v * 0.3, w.col); }
      if (!w.done && w.hit && d > lo && d < hi && P.y < w.y + w.top && P.canBeHit()) { w.done = true; const l = (d || 1) * (w.v < 0 ? -1 : 1); w.hit(w, (P.x - w.x) / l, (P.z - w.z) / l); }
      if (w.v > 0 ? w.r > w.max : w.r < 0.4) { Z.waves.splice(i, 1); if (w.end) w.end(w); }
    }
  };

  // ---------------------------------------------------------------- drawing: one instanced quad per shape, the outline is computed in metres
  const init = () => {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2); A = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); B = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); C = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { uTime: HY.uniforms.uTime, t: { value: HY.fx.mesh.material.uniforms.t.value } },
      vertexShader: 'attribute vec4 iA, iB, iC; varying vec2 v; varying vec4 a, b, c; void main(){ a = iA; b = iB; c = iC; v = position.xz * iB.xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; varying vec4 a, b, c; uniform float uTime; uniform sampler2D t;
        void main(){ float d, g, r = length(v);
          if (a.x < .5) { d = max(r - b.y, a.y - r); g = (r - a.y) / max(b.y - a.y, .01); }
          else if (a.x < 1.5) { d = max(abs(v.x) - b.x, abs(v.y) - b.y); g = (v.y + b.y) / (2. * b.y); }
          else { d = max(max(r - b.y, a.y - r), (abs(atan(v.x, v.y)) - a.z) * r); g = r / b.y; }
          if (d > 0.) discard; float w = max(fwidth(d), .015), edge = smoothstep(-.09 - w, -.045, d), glow = exp(d * 3.4), fill = 1. - smoothstep(a.w - .02, a.w, g), tip = (1. - smoothstep(0., .035 + .12 / b.y, abs(g - a.w))) * step(a.w, .995);
          float al = .26 + .16 * fill + .2 * glow + .5 * edge + .2 * tip; vec3 k = c.rgb * (.05 + .062 * fill + .09 * glow + .62 * edge + .22 * tip); // glowing paint: bright lines, a dim floor
          if (b.z > .5) { k += c.rgb * .09 * smoothstep(.40, .48, abs(fract((v.x + v.y) * .28 - uTime * .9) - .5)); float s = clamp(min(b.x, b.y) * .82, .5, 2.4); vec2 q = v; if (a.x > .5 && a.x < 1.5) q.y = mod(v.y + s * 2., s * 4.) - s * 2.; else if (a.x > 1.5) q.y -= b.y * .6; q /= s * 1.5; if (abs(q.x) < .5 && abs(q.y) < .5) { vec4 m = texture2D(t, (vec2(1., 1.) + clamp(q * .96 + .5, .02, .98)) / 4.); al = mix(al, .95, m.a); k = mix(k, m.rgb * vec3(1.15, .95, .8), m.a); } }
          gl_FragColor = vec4(k * c.a, min(al, 1.) * b.w * c.a); }` });
    mesh = new THREE.InstancedMesh(g, m, CAP); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.count = 0; HY.R.scene.add(mesh);
  };
  const put = (kind, x, y, z, yaw, hx, hz, r0, ang, fill, dead, col, alpha, cover = 0.8) => { if (n >= CAP) return; const e = mesh.instanceMatrix.array, o = n * 16, s = sin(yaw), c = cos(yaw), i = n * 4; e[o] = c * hx; e[o + 1] = 0; e[o + 2] = -s * hx; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = s * hz; e[o + 9] = 0; e[o + 10] = c * hz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y + 0.05 + (n % 9) * 0.004; e[o + 14] = z; e[o + 15] = 1; A.array[i] = kind; A.array[i + 1] = r0; A.array[i + 2] = ang; A.array[i + 3] = fill; B.array[i] = hx; B.array[i + 1] = hz; B.array[i + 2] = dead ? 1 : 0; B.array[i + 3] = cover; C.array[i] = col[0]; C.array[i + 1] = col[1]; C.array[i + 2] = col[2]; C.array[i + 3] = alpha; n++; };
  Z.draw = () => {
    if (!mesh) { if (!Z.list.length && !Z.waves.length) return; init(); } n = 0;
    for (const q of Z.list) {
      const u = clamp(q.t / q.warn, 0, 1), end = q.warn + q.hold, live = q.struck && q.t < end, al = q.alpha * min(1, q.t / 0.09 + 0.25) * (q.struck && !live ? max(0, 1 - (q.t - end) / 0.26) : 1), hot = q.struck ? 1.7 : 1 + 0.25 * sin(q.t * (10 + 26 * u)), col = [q.col[0] * hot, q.col[1] * hot, q.col[2] * hot];
      if (q.k === 1) put(1, q.x + sin(q.yaw) * q.l / 2, q.gy, q.z + cos(q.yaw) * q.l / 2, q.yaw, q.w / 2, q.l / 2, 0, 0, u, q.dead, col, al); else put(q.k, q.x, q.gy, q.z, q.yaw, q.r, q.r, q.r0, q.a, u, q.dead, col, al);
    }
    for (const w of Z.waves) { const f = w.v > 0 ? clamp((w.max - w.r) / 5, 0, 1) : 1, r = max(0.6, w.r); put(0, w.x, w.y, w.z, 0, r + 0.75, r + 0.75, max(0, r - 0.75), 0, 1, w.dead, w.col, 0.95 * f, 0.4); }
    mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = A.needsUpdate = B.needsUpdate = C.needsUpdate = true; }
  };
})();
