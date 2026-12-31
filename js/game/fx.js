// Particles, decals, shockwaves, flying bones and everything that goes boom.
'use strict';
(() => {
  const HY = window.HY, { rand, pick, clamp, lerp } = HY, { sin, cos, PI, sqrt, max, min, abs, floor } = Math;
  const FX = (HY.fx = { shake: 0, count: 0 }); let N = 0, P, scene, q;
  // sprite cells in the 4x4 atlas
  const F = (FX.F = { glow: 0, smoke: 1, flame: 2, spark: 3, ring: 4, star: 5, square: 6, shard: 7, flake: 8, skull: 9, note: 10, muzzle: 11, fire2: 12, disc: 13, runes: 14, dollar: 15 });
  const atlas = () => {
    const S = 512, C = S / 4, [cv, g] = HY.mkCanvas(S); const cell = (i, fn) => { g.save(); g.translate((i % 4) * C + C / 2, floor(i / 4) * C + C / 2); g.beginPath(); g.rect(-C / 2, -C / 2, C, C); g.clip(); fn(); g.restore(); };
    const rad = (r, a, b = 0) => { const q2 = g.createRadialGradient(0, 0, b, 0, 0, r); q2.addColorStop(0, `rgba(255,255,255,${a})`); q2.addColorStop(0.4, `rgba(255,255,255,${a * 0.42})`); q2.addColorStop(1, 'rgba(255,255,255,0)'); return q2; };
    cell(0, () => { g.fillStyle = rad(60, 1); g.fillRect(-64, -64, 128, 128); });
    const puff = (seed, n, r0) => { const r = HY.rng(seed); for (let i = 0; i < n; i++) { const a = r() * 7, d = r() * 26, s = r0 * (0.5 + r() * 0.7); g.save(); g.translate(cos(a) * d, sin(a) * d); g.fillStyle = rad(s, 0.24); g.fillRect(-64, -64, 128, 128); g.restore(); } };
    cell(1, () => puff(3, 26, 34)); cell(2, () => { for (let i = 0; i < 7; i++) { g.save(); g.translate(sin(i * 2.4) * 10, 22 - i * 9); g.scale(0.72 - i * 0.05, 1.1); g.fillStyle = rad(36 - i * 2.4, 0.5); g.fillRect(-64, -64, 128, 128); g.restore(); } });
    cell(3, () => { const l = g.createLinearGradient(-60, 0, 60, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.75, '#fff'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.ellipse(0, 0, 60, 7, 0, 0, 7); g.fill(); });
    cell(4, () => { g.strokeStyle = '#fff'; for (const [w, a] of [[14, 0.14], [8, 0.3], [3, 1]]) { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke(); } });
    cell(5, () => { g.fillStyle = rad(26, 0.9); g.fillRect(-64, -64, 128, 128); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.rotate(PI / 4); g.beginPath(); g.ellipse(0, 0, i % 2 ? 58 : 34, 3.4, 0, 0, 7); g.fill(); } });
    cell(6, () => { g.fillStyle = '#fff'; g.fillRect(-30, -18, 60, 36); }); cell(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-34, 12); g.lineTo(-10, -18); g.lineTo(36, -8); g.lineTo(12, 16); g.fill(); });
    cell(8, () => { const r = HY.rng(8); g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { g.globalAlpha = 0.5 + r() * 0.5; g.fillRect((r() - 0.5) * 80, (r() - 0.5) * 80, 6 + r() * 15, 6 + r() * 15); } });
    cell(9, () => { HY.drawSkull(g, 0, 0, 108, '#fff', 'rgba(0,0,0,.9)'); }); cell(10, () => { g.fillStyle = '#fff'; g.font = 'bold 100px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u266B', 0, 4); });
    cell(11, () => { g.fillStyle = rad(40, 1); g.fillRect(-64, -64, 128, 128); g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 7; i++) { g.rotate((PI * 2) / 7); g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, -58 + (i % 3) * 13); g.lineTo(7, 0); g.fill(); } }); cell(12, () => puff(11, 14, 46)); cell(13, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill(); });
    cell(14, () => { g.fillStyle = '#fff'; g.font = 'bold 58px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u16A0\u16DF', 0, 0); }); cell(15, () => { g.fillStyle = '#fff'; g.font = 'bold 108px "Anton", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 6); });
    const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
  };
  FX.init = (sc, Q) => {
    scene = sc; q = Q; N = Q.parts; const a = (n) => new Float32Array(N * n);
    P = { x: a(1), y: a(1), z: a(1), vx: a(1), vy: a(1), vz: a(1), t: a(1), life: a(1), s0: a(1), s1: a(1), r: a(1), g: a(1), b: a(1), r1: a(1), g1: a(1), b1: a(1), al: a(1), rot: a(1), vr: a(1), f: a(1), add: a(1), grav: a(1), drag: a(1), mode: a(1), ax: a(1), ay: a(1), az: a(1), st: a(1), wind: a(1) }; FX.P = P; FX.cur = 0;
    const g = (FX.geo = new THREE.InstancedBufferGeometry()), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv);
    FX.A = ['iP', 'iC', 'iM', 'iX'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: { value: atlas() } },
      vertexShader: `attribute vec4 iP, iC, iM, iX; varying vec2 v; varying vec4 c; varying float ad; varying float fd;
        #include <fog_pars_vertex>
        void main(){ vec2 q = position.xy; float s = sin(iM.x), k = cos(iM.x); vec3 w; vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          if (iX.w < .5) { q = vec2(q.x * k - q.y * s, q.x * s + q.y * k); w = iP.xyz + (right * q.x + up * q.y) * iP.w; }
          else if (iX.w < 1.5) { vec3 n = normalize(iX.xyz), a = normalize(abs(n.y) > .9 ? cross(n, vec3(1., 0., 0.)) : cross(vec3(0., 1., 0.), n)), b = cross(n, a); q = vec2(q.x * k - q.y * s, q.x * s + q.y * k); w = iP.xyz + (a * q.x + b * q.y) * iP.w; }
          else { vec3 d = iX.xyz; vec3 n = normalize(cross(d, cameraPosition - iP.xyz) + 1e-5); w = iP.xyz + d * (q.x - .5) + n * q.y * iP.w; }
          vec4 mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition; vec2 cell = vec2(mod(iM.y, 4.), 3. - floor(iM.y / 4. + .01)); v = (cell + uv * .98 + .01) / 4.; c = iC; ad = iM.z; fd = smoothstep(.15, .9, -mvPosition.z); if (iX.w < .5 && iP.w > .8) fd *= smoothstep(iP.w * .35, iP.w * 1.1 + .6, -mvPosition.z);
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D t; varying vec2 v; varying vec4 c; varying float ad; varying float fd;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec4 x = texture2D(t, v); float a = x.a * c.a * fd; if (a < .004) discard; vec3 col = c.rgb; float fogA = 1.;
          #ifdef USE_FOG
            vec3 fc = hyFog(col); fogA = 1. - smoothstep(180., 620., length(vFogW - cameraPosition)) * .5 * ad; col = mix(fc, col, ad);
          #endif
          gl_FragColor = vec4(col * a * fogA, a * (1. - ad)); }` });
    FX.mesh = new THREE.Mesh(g, m); FX.mesh.frustumCulled = false; FX.mesh.renderOrder = 5; sc.add(FX.mesh); g.instanceCount = 0;

    // ground decals (scorch, skid marks, sigils) and soft shadows for phones
    const dg = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), dc = Q.name === 'low' ? 110 : 320, dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uTime: HY.uniforms.uTime, uNoise: HY.uniforms.uNoise }, vertexShader: 'attribute vec4 iD; varying vec4 d; varying vec2 v; varying vec2 w; void main(){ d = iD; v = uv - .5; vec4 p = instanceMatrix * vec4(position, 1.); w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec4 d; varying vec2 v; varying vec2 w; uniform float uTime; uniform sampler2D uNoise; void main(){ float r = length(v) * 2., n = texture2D(uNoise, w * .11).r; vec3 c = vec3(.012, .008, .007); float a;
        if (d.x < .5) { a = smoothstep(1., .25, r + (n - .5) * .9) * .85; c += vec3(2.2, .45, .05) * smoothstep(.55, .75, texture2D(uNoise, w * .3).g) * smoothstep(1., 0., r) * max(0., 1. - d.z * .22); } else if (d.x < 1.5) { a = smoothstep(.5, .3, abs(v.x)) * .5; } else if (d.x > 2.5) { // spilled milkshake, in eight flavours
          float k = d.x - 3., e = r + (n - .5) * .75 + (texture2D(uNoise, w * .37).g - .5) * .3; a = smoothstep(.96, .88, e) * .95; c = k < .5 ? vec3(.60, .27, .29) : k < 1.5 ? vec3(.21, .10, .05) : k < 2.5 ? vec3(.29, .54, .33) : k < 3.5 ? vec3(.60, .46, .17) : k < 4.5 ? vec3(.54, .07, .06) : k < 5.5 ? vec3(.17, .23, .52) : k < 6.5 ? vec3(.33, .16, .52) : vec3(.62, .46, .24);
          c *= .8 + .45 * smoothstep(.45, .9, texture2D(uNoise, w * .2 + .3).b); c += vec3(.5, .4, .34) * smoothstep(.10, .0, abs(e - .8)) * .5; } else { a = smoothstep(1., .1, r) * .62; }
        gl_FragColor = vec4(c, a * d.y); }` });
    FX.dec = new THREE.InstancedMesh(dg, dm, dc); FX.dec.frustumCulled = false; FX.dec.renderOrder = 2; FX.decA = new THREE.InstancedBufferAttribute(new Float32Array(dc * 4), 4); dg.setAttribute('iD', FX.decA); FX.dec.count = dc; FX.dec.instanceMatrix.array.fill(0); FX.decN = 0; FX.decCap = dc; sc.add(FX.dec);
    if (!Q.shadows) { const bg = dg.clone(); FX.blobA = new THREE.InstancedBufferAttribute(new Float32Array(80 * 4), 4); bg.setAttribute('iD', FX.blobA); FX.blobM = new THREE.InstancedMesh(bg, dm, 80); FX.blobM.frustumCulled = false; FX.blobM.renderOrder = 2; FX.blobM.count = 0; sc.add(FX.blobM); }
    for (let i = 0; i < Q.debris; i++) bones.push({ on: false, m: new Float32Array(16), q: new THREE.Quaternion(), wx: 0, wy: 0, wz: 0 });
  };
  /* spawn one particle. o: size, size1, life, color [r,g,b] (HDR), color1, alpha, add 0..1, frame, grav, drag, rot, spin, mode, axis, stretch, wind */
  FX.p = (x, y, z, vx, vy, vz, o) => {
    const i = FX.cur; FX.cur = (i + 1) % N; const c = o.color || W, d = o.color1 || c;
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.t[i] = -(o.delay || 0); P.life[i] = o.life || 1; P.s0[i] = o.size; P.s1[i] = o.size1 === undefined ? o.size : o.size1; P.r[i] = c[0]; P.g[i] = c[1]; P.b[i] = c[2]; P.r1[i] = d[0]; P.g1[i] = d[1]; P.b1[i] = d[2]; P.al[i] = o.alpha === undefined ? 1 : o.alpha; P.rot[i] = o.rot === undefined ? rand(6.28) : o.rot; P.vr[i] = o.spin || 0; P.f[i] = o.frame || 0; P.add[i] = o.add === undefined ? 1 : o.add; P.grav[i] = o.grav || 0; P.drag[i] = o.drag || 0; P.mode[i] = o.mode || 0; P.st[i] = o.stretch || 0; P.wind[i] = o.wind || 0; const a = o.axis; if (a) { P.ax[i] = a[0]; P.ay[i] = a[1]; P.az[i] = a[2]; }
    return i;
  };
  const W = [1, 1, 1];
  const FIRE = [3.4, 1.15, 0.18], FIRE1 = [1.3, 0.12, 0.01], SMK = [0.07, 0.05, 0.048], BONE = [0.62, 0.46, 0.3], ASH = [0.2, 0.15, 0.13];
  FX.COL = { FIRE, FIRE1, SMK, BONE, ASH, gold: [3.6, 2.1, 0.5], blue: [0.7, 1.6, 4.2], green: [0.5, 3.4, 0.6], pink: [4, 0.6, 2.4], purple: [2, 0.6, 4.2], white: [3, 3, 3], red: [4.4, 0.4, 0.2], teal: [0.3, 3, 2.8] };
  FX.PARTY = [FX.COL.gold, FX.COL.blue, FX.COL.green, FX.COL.pink, FX.COL.purple, FX.COL.red, FX.COL.teal, FX.COL.white];
  const k = () => (q.parts < 1000 ? 0.45 : q.parts < 2000 ? 0.7 : 1); // fewer particles on phones
  FX.n = (n) => max(1, Math.round(n * k()));

  FX.update = (dt) => {
    const [A, B, C, D] = FX.A.map((a) => a.array); let n = 0; const drift = FX.windX || 1.2;
    for (let i = 0; i < N; i++) {
      if (P.life[i] <= 0) continue; const t = (P.t[i] += dt); if (t < 0) continue; const u = t / P.life[i]; if (u >= 1) { P.life[i] = 0; continue; }
      const dr = 1 - min(1, P.drag[i] * dt); P.vx[i] = P.vx[i] * dr + P.wind[i] * drift * dt; P.vz[i] = P.vz[i] * dr + P.wind[i] * 0.4 * dt; P.vy[i] = (P.vy[i] - P.grav[i] * dt) * dr; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; P.rot[i] += P.vr[i] * dt;
      const o = n * 4, e = 1 - (1 - u) * (1 - u); A[o] = P.x[i]; A[o + 1] = P.y[i]; A[o + 2] = P.z[i]; A[o + 3] = lerp(P.s0[i], P.s1[i], e); B[o] = lerp(P.r[i], P.r1[i], u); B[o + 1] = lerp(P.g[i], P.g1[i], u); B[o + 2] = lerp(P.b[i], P.b1[i], u); B[o + 3] = P.al[i] * (u < 0.08 ? u / 0.08 : 1) * (u > 0.55 ? (1 - u) / 0.45 : 1); C[o] = P.rot[i]; C[o + 1] = P.f[i]; C[o + 2] = P.add[i];
      const m = P.mode[i]; D[o + 3] = m; if (m === 1) { D[o] = P.ax[i]; D[o + 1] = P.ay[i]; D[o + 2] = P.az[i]; } else if (m === 2) { const s = P.st[i]; if (s < 0) { D[o] = P.ax[i]; D[o + 1] = P.ay[i]; D[o + 2] = P.az[i]; } else { D[o] = P.vx[i] * s; D[o + 1] = P.vy[i] * s; D[o + 2] = P.vz[i] * s; } } n++;
    }
    FX.geo.instanceCount = n; FX.count = n; FX.mesh.visible = n > 0; for (const a of FX.A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    bonesUpdate(dt); FX.shake = max(0, FX.shake - dt * 1.9);
    const da = FX.decA.array; for (let i = 0; i < FX.decCap; i++) { da[i * 4 + 2] += dt; if (da[i * 4 + 1] > 0 && da[i * 4 + 2] > 14) da[i * 4 + 1] = max(0, da[i * 4 + 1] - dt * 0.3); } FX.decA.needsUpdate = true;
    if (FX.blobM) { FX.blobM.count = FX.blobN; FX.blobM.instanceMatrix.needsUpdate = FX.blobA.needsUpdate = true; FX.blobN = 0; }
  };
  FX.blobN = 0;
  FX.blob = (x, y, z, r, yaw = 0, rz = r) => { if (!FX.blobM || FX.blobN >= 80) return; const i = FX.blobN++, a = FX.blobM.instanceMatrix.array, o = i * 16, c = cos(yaw), s = sin(yaw); a[o] = c * r * 2; a[o + 1] = 0; a[o + 2] = -s * r * 2; a[o + 5] = 1; a[o + 8] = s * rz * 2; a[o + 9] = 0; a[o + 10] = c * rz * 2; a[o + 12] = x; a[o + 13] = y + 0.04; a[o + 14] = z; a[o + 15] = 1; const d = FX.blobA.array; d[i * 4] = 2; d[i * 4 + 1] = 1; };
  FX.decal = (x, y, z, w, l, yaw, type = 0, alpha = 1) => { const i = FX.decN; FX.decN = (i + 1) % FX.decCap; const a = FX.dec.instanceMatrix.array, o = i * 16, c = cos(yaw), s = sin(yaw); a[o] = c * w; a[o + 1] = 0; a[o + 2] = -s * w; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s * l; a[o + 9] = 0; a[o + 10] = c * l; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y + 0.03 + (i % 7) * 0.002; a[o + 14] = z; a[o + 15] = 1; const d = FX.decA.array; d[i * 4] = type; d[i * 4 + 1] = alpha; d[i * 4 + 2] = 0; FX.dec.instanceMatrix.needsUpdate = true; };

  // ---------------------------------------------------------------- recipes
  FX.quake = (x, y, z, amt) => { const p = HY.player; const d = p ? sqrt((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) : 0; FX.shake = min(1.25, FX.shake + (amt * HY.save.opt.shake) / (1 + d * 0.055)); };
  FX.sparks = (x, y, z, n = 8, col = FIRE, sp = 7, nx = 0, ny = 1, nz = 0) => { for (let i = 0, m = FX.n(n); i < m; i++) FX.p(x, y, z, nx * sp * 0.5 + rand(-sp, sp), ny * sp * 0.6 + rand(-sp * 0.4, sp), nz * sp * 0.5 + rand(-sp, sp), { size: rand(0.03, 0.07), life: rand(0.2, 0.6), color: col, grav: 16, mode: 2, stretch: 0.045, frame: F.spark, drag: 1 }); };
  FX.dust = (x, y, z, n = 6, s = 1, col = ASH) => { for (let i = 0, m = FX.n(n); i < m; i++) FX.p(x + rand(-0.3, 0.3) * s, y + rand(0.2) * s, z + rand(-0.3, 0.3) * s, rand(-1.6, 1.6) * s, rand(0.3, 1.5) * s, rand(-1.6, 1.6) * s, { size: rand(0.4, 0.8) * s, size1: rand(1.2, 2.2) * s, life: rand(0.5, 1.2), color: col, alpha: 0.45, add: 0, frame: F.smoke, drag: 2.5, spin: rand(-1, 1) }); };
  FX.shards = (x, y, z, n = 10, vx = 0, vy = 2, vz = 0, col = BONE) => { for (let i = 0, m = FX.n(n); i < m; i++) FX.p(x, y, z, vx * 0.5 + rand(-4, 4), vy * 0.5 + rand(0, 5), vz * 0.5 + rand(-4, 4), { size: rand(0.05, 0.14), life: rand(0.5, 1.1), color: col, add: 0, grav: 17, frame: F.shard, spin: rand(-14, 14) }); for (let i = 0, m = FX.n(3); i < m; i++) FX.p(x, y, z, rand(-1, 1), rand(0.2, 1.2), rand(-1, 1), { size: 0.3, size1: 1, life: 0.5, color: [0.4, 0.3, 0.22], alpha: 0.5, add: 0, frame: F.smoke, drag: 3 }); };
  FX.muzzle = (x, y, z, dx, dy, dz, s = 1, col = FIRE) => { FX.p(x, y, z, 0, 0, 0, { size: 0.55 * s, size1: 0.3 * s, life: 0.055, color: col, frame: F.muzzle }); FX.p(x + dx * 0.25 * s, y + dy * 0.25 * s, z + dz * 0.25 * s, 0, 0, 0, { size: 0.36 * s, life: 0.05, color: col, frame: F.glow }); FX.p(x, y, z, dx * 1.5, dy + 0.5, dz * 1.5, { size: 0.12 * s, size1: 0.6 * s, life: 0.5, color: [0.3, 0.25, 0.23], alpha: 0.3, add: 0, frame: F.smoke, drag: 2 }); };
  FX.tracer = (ax, ay, az, bx, by, bz, col = FIRE, w = 0.045) => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = sqrt(dx * dx + dy * dy + dz * dz) || 1, m = min(l, 9), sp = min(280, l / 0.06); FX.p(ax + (dx / l) * m, ay + (dy / l) * m, az + (dz / l) * m, (dx / l) * sp, (dy / l) * sp, (dz / l) * sp, { size: w, life: max(0.02, (l - m) / sp), color: col, mode: 2, stretch: m / sp, frame: F.spark, rot: 0 }); };
  FX.ring = (x, y, z, r, life = 0.5, col = FIRE, ax = [0, 1, 0], a = 0.8, r0 = 0.4) => FX.p(x, y, z, 0, 0, 0, { size: r0, size1: r * 2, life, color: col, mode: 1, axis: ax, frame: F.ring, alpha: a });
  FX.explode = (x, y, z, s = 1, o = {}) => {
    const c = o.color || FIRE, c1 = o.color1 || FIRE1; FX.p(x, y, z, 0, 0, 0, { size: 4 * s, size1: 7 * s, life: 0.11, color: o.glow || [1.7, 1.0, 0.42], frame: F.glow }); FX.ring(x, y + 0.2, z, 7 * s, 0.42, c, [0, 1, 0], 0.45);
    for (let i = 0, n = FX.n(22); i < n; i++) { const a = rand(6.28), e = rand(-0.2, 1.2), v = rand(3, 11) * s; FX.p(x, y, z, cos(a) * cos(e) * v, sin(e) * v + 2, sin(a) * cos(e) * v, { size: rand(0.7, 1.3) * s, size1: rand(1.8, 3.2) * s, life: rand(0.35, 0.75), color: [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42], color1: [c1[0] * 0.6, c1[1] * 0.6, c1[2] * 0.6], add: 0.72, frame: pick([F.fire2, F.flame, F.smoke]), drag: 3.6, spin: rand(-3, 3) }); }
    if (!o.clean) for (let i = 0, n = FX.n(14); i < n; i++) { const a = rand(6.28), v = rand(1, 6) * s; FX.p(x + rand(-0.6, 0.6), y + rand(0.8), z + rand(-0.6, 0.6), cos(a) * v, rand(2, 7) * s, sin(a) * v, { delay: rand(0.05, 0.2), size: rand(1, 1.8) * s, size1: rand(3.4, 6) * s, life: rand(1.2, 2.6), color: SMK, alpha: 0.62, add: 0, frame: F.smoke, drag: 1.8, spin: rand(-0.8, 0.8), wind: 1 }); }
    FX.sparks(x, y, z, 26, c, 16 * s); HY.sky.light(x, y + 2.4, z, o.light || 0xff7a28, 150 * s, 0.5, 42 * s); if (y - HY.terrain(x, z) < 2.5 && HY.terrain(x, z) > -1) FX.decal(x, max(HY.world.ground(x, z, y), 0), z, 6 * s, 6 * s, rand(6.28), 0); FX.quake(x, y, z, 0.95 * s);
  };
  // fire geysers in a circle. The middle, and the side facing (dx, dz), stay clear so the camera sees who is standing in it
  FX.eruption = (x, y, z, r = 3.8, dx = 0, dz = 0) => {
    FX.ring(x, y + 0.15, z, 13, 0.6, FIRE, [0, 1, 0], 0.7); FX.sparks(x, y + 0.3, z, 60, FX.COL.gold, 15); HY.sky.light(x, y + 2, z, 0xff7a28, 170, 0.9, 46); FX.decal(x, max(HY.world.ground(x, z, y), 0), z, 8, 8, rand(6.28), 0); FX.quake(x, y, z, 1);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, c = cos(a), s = sin(a); if (c * dx + s * dz > 0.42) continue; for (let j = 0, m = FX.n(11); j < m; j++) FX.p(x + c * r + rand(-0.35, 0.35), y + 0.1, z + s * r + rand(-0.35, 0.35), c * rand(0.4, 1.6), rand(5, 14), s * rand(0.4, 1.6), { delay: j * 0.045 + rand(0.06), size: rand(0.9, 1.5), size1: rand(0.25, 0.6), life: rand(0.4, 0.85), color: [1.9, 0.62, 0.1], color1: FIRE1, add: 0.8, frame: pick([F.flame, F.fire2]), rot: rand(-0.3, 0.3), spin: rand(-1.5, 1.5), drag: 1.1 }); }
  };
  FX.flame = (x, y, z, s = 1, vx = 0, vy = 1.6, vz = 0, col = FIRE) => FX.p(x + rand(-0.1, 0.1) * s, y, z + rand(-0.1, 0.1) * s, vx + rand(-0.35, 0.35) * s, vy * rand(0.7, 1.4), vz + rand(-0.35, 0.35) * s, { size: rand(0.32, 0.55) * s, size1: 0.08 * s, life: rand(0.25, 0.6), color: col, color1: [col[0] * 0.4, col[1] * 0.12, col[2] * 0.05], frame: pick([F.flame, F.fire2]), rot: rand(-0.4, 0.4), spin: rand(-2, 2) });
  FX.smoke = (x, y, z, s = 1, a = 0.35, col = SMK) => FX.p(x + rand(-0.2, 0.2) * s, y, z + rand(-0.2, 0.2) * s, rand(-0.3, 0.3), rand(1.2, 2.2) * s, rand(-0.3, 0.3), { size: 0.7 * s, size1: rand(2.4, 3.8) * s, life: rand(1.6, 3), color: col, alpha: a, add: 0, frame: F.smoke, spin: rand(-0.6, 0.6), wind: 1.2, drag: 0.3 });
  FX.confetti = (x, y, z, n = 40, sp = 9) => { for (let i = 0, m = FX.n(n); i < m; i++) { const c = pick(FX.PARTY); FX.p(x, y, z, rand(-sp, sp), rand(sp * 0.4, sp * 1.5), rand(-sp, sp), { size: rand(0.08, 0.17), life: rand(2, 4.5), color: [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], add: 0.15, frame: F.square, grav: 3.2, drag: 1.7, spin: rand(-12, 12), wind: 1 }); } };
  // aerial shell: round, ring, willow, palm, skull or a number made of stars
  FX.firework = (x, y, z, col, s = 1, style = '') => {
    const C = col || pick(FX.PARTY), C2 = pick(FX.PARTY), st = style || pick(['ball', 'ball', 'ring', 'willow', 'palm', 'skull', 'double']); FX.p(x, y, z, 0, 0, 0, { size: 9 * s, size1: 15 * s, life: 0.2, color: C, alpha: 0.22, frame: F.glow }); HY.sky.light(x, y, z, new THREE.Color(C[0], C[1], C[2]).getHex(), y > 25 ? 420 * s : 90 * s, 0.7, 120);
    const star = (vx, vy, vz, c, life, g = 5, dr = 1.5) => FX.p(x, y, z, vx, vy, vz, { size: 0.55 * s, size1: 0.2 * s, life, color: c, color1: [c[0] * 0.5, c[1] * 0.3, c[2] * 0.3], frame: F.star, grav: g, drag: dr, spin: rand(-3, 3) }), v = 22 * s;
    if (st === 'skull') { const S = FX.skullPts || (FX.skullPts = skullPoints()); const yaw = Math.atan2(HY.R.cam.position.x - x, HY.R.cam.position.z - z), c0 = cos(yaw), s0 = sin(yaw); for (let i = 0; i < S.length; i += q.parts < 1000 ? 2 : 1) { const [a, b, e] = S[i]; star(a * c0 * v * 1.15, b * v * 1.15 + 2, -a * s0 * v * 1.15, e ? C2 : C, rand(1.6, 2.1), 2.4, 1.25); } return; }
    const n = FX.n(st === 'ring' ? 46 : 74); for (let i = 0; i < n; i++) { const e = Math.acos(1 - (2 * (i + 0.5)) / n), a = i * 2.39996; let dx = cos(a) * sin(e), dy = cos(e), dz = sin(a) * sin(e), m = v * rand(0.92, 1.05); if (st === 'ring') { const t = (i / n) * 6.283; dx = cos(t); dz = sin(t); dy = 0.25 * sin(t); } if (st === 'double' && i % 3 === 0) m *= 0.5; if (st === 'palm') { m *= i % 2 ? 1.1 : 0.4; } star(dx * m, dy * m, dz * m, st === 'double' && i % 3 === 0 ? C2 : C, st === 'willow' ? rand(2.4, 3.4) : rand(1.1, 1.9), st === 'willow' ? 7 : 5, st === 'willow' ? 1.9 : 1.5); }
  };
  const skullPoints = () => { const [c, g] = HY.mkCanvas(64); HY.drawSkull(g, 32, 32, 58, '#fff', '#f00'); const d = g.getImageData(0, 0, 64, 64).data, o = []; for (let y = 1; y < 63; y += 1) for (let x = 1; x < 63; x += 1) { const k2 = (y * 64 + x) * 4, a = d[k2 + 3] > 120, red = a && d[k2 + 1] < 90; const e = (i) => d[k2 + i * 4 + 3] > 120 !== a || (d[k2 + i * 4 + 3] > 120 && d[k2 + i * 4 + 1] < 90) !== red; if (a && (e(1) || e(64) || e(-1) || e(-64)) && (x + y) % 3 === 0) o.push([(x - 32) / 32, (32 - y) / 32, red ? 1 : 0]); } return o; };
  FX.textPoints = (s, font, step = 3) => { const [c, g] = HY.mkCanvas(256, 96); g.font = `84px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s, 128, 52); const d = g.getImageData(0, 0, 256, 96).data, o = []; for (let y = 0; y < 96; y += step) for (let x = 0; x < 256; x += step) if (d[(y * 256 + x) * 4 + 3] > 130) o.push([(x - 128) / 64, (48 - y) / 64]); return o; };

  // ---------------------------------------------------------------- loose bones (and any other thrown part)
  const bones = (FX.bones = []); let bc = 0; const dq = new THREE.Quaternion(), mt = new THREE.Matrix4(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
  const RAD = { skull: 0.13, torso: 0.17, pelvis: 0.12, jaw: 0.06, lamp: 0.2, barrel: 0.35 };
  FX.bone = (part, e, vx, vy, vz, o = {}) => { const b = bones[bc]; bc = (bc + 1) % bones.length; mt.fromArray(e); mt.decompose(V, b.q, S3); b.on = true; b.part = part; b.x = V.x; b.y = V.y; b.z = V.z; b.s = S3.x; b.vx = vx; b.vy = vy; b.vz = vz; const w = o.spin === undefined ? 9 : o.spin; b.wx = rand(-w, w); b.wy = rand(-w, w); b.wz = rand(-w, w); b.t = 0; b.life = o.life || rand(5, 9); b.tint = o.tint || W; b.seed = o.seed || 0; b.r = (o.r || RAD[part] || 0.045) * b.s; b.rest = false; b.heat = o.heat || 0; b.mirror = o.mirror; b.fire = o.fire || 0; return b; };
  const bonesUpdate = (dt) => {
    const C = HY.R.cam.position, near = q.near0 * q.near0 * 0.5;
    for (const b of bones) {
      if (!b.on) continue; b.t += dt; if (b.t > b.life) { b.on = false; continue; }
      if (!b.rest) {
        b.vy -= 21 * dt; const sp = b.vx * b.vx + b.vz * b.vz + b.vy * b.vy; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const g = HY.world.ground(b.x, b.z, b.y + 0.3, 0.4) + b.r;
        if (b.y < g) { b.y = g; if (g < -1.6) { FX.flame(b.x, -2.1, b.z, 1.6); b.on = false; continue; } if (b.vy < -2.5) { HY.emit('clack', b.x, b.y, b.z, -b.vy); } b.vy = b.vy < -1.6 ? -b.vy * 0.42 : 0; const f = max(0, 1 - 5 * dt); b.vx *= f * 0.92; b.vz *= f * 0.92; b.wx *= 0.72; b.wy *= 0.8; b.wz *= 0.72; if (sp < 0.5 && b.t > 0.5) b.rest = true; }
        if (sp > 60 && b.r > 0.1) { const p = b; if (HY.world.push(p, b.r, 0.2, 0.05)) { const n = HY.world.n, vn = b.vx * n.x + b.vz * n.z; if (vn < 0) { b.vx -= 1.5 * vn * n.x; b.vz -= 1.5 * vn * n.z; } } }
        const h = dt * 0.5, Q = b.q; dq.set(b.wx * h, b.wy * h, b.wz * h, 1).normalize(); Q.premultiply(dq); if (b.fire > 0) { b.fire -= dt; FX.flame(b.x, b.y, b.z, 0.7); }
      }
      const fade = b.t > b.life - 0.7 ? (b.life - b.t) / 0.7 : 1; mt.compose(V.set(b.x, b.y - (1 - fade) * 0.1, b.z), b.q, S3.setScalar(b.s * max(0.02, fade))); mt.toArray(b.m); const d = (b.x - C.x) ** 2 + (b.y - C.y) ** 2 + (b.z - C.z) ** 2; HY.sk.part(b.part, b.m, b.tint, { seed: b.seed, heat: b.heat, mirror: b.mirror }, d < near ? 0 : 1);
    }
  };
  // blow a rig apart into its bones
  FX.shatter = (rig, look, vx, vy, vz, o = {}) => {
    const PO = HY.sk.PART_OF, sp = o.spread === undefined ? 4.5 : o.spread, skip = q.debris < 120 ? 2 : 1;
    for (let j = 0; j < 16; j += 1) { if (look.hide && look.hide[j]) continue; if (skip > 1 && (j === 12 || j === 15 || j === 6 || j === 9 || j === 5)) continue; FX.bone(PO[j], rig.m.subarray(j * 16, j * 16 + 16), vx * rand(0.6, 1.15) + rand(-sp, sp), vy * rand(0.6, 1.2) + rand(0, sp), vz * rand(0.6, 1.15) + rand(-sp, sp), { tint: look.tint, seed: look.seed, heat: look.heat || 0, fire: o.fire && chance(0.5) ? rand(0.4, 1.4) : 0 }); }
    const m = rig.m, hat = look.gear && look.gear.find((g) => HY.sk.ATT[g] && HY.sk.ATT[g][0] === 2); if (hat) FX.bone(hat, m.subarray(32, 48), vx + rand(-3, 3), vy + rand(3, 7), vz + rand(-3, 3), { tint: look.cloth || W, r: 0.1 }); if (look.weapon && HY.sk.ATT[look.weapon]) { const e = HY.mmul(new Float32Array(16), m, 144, HY.sk.ATT[look.weapon][1]); FX.bone(look.weapon, e, vx * 0.7 + rand(-3, 3), vy * 0.6 + rand(2, 5), vz * 0.7 + rand(-3, 3), { r: 0.05 }); } if (look.off === 'shield') { const e = HY.mmul(new Float32Array(16), m, 80, HY.sk.ATT.shield[1]); FX.bone('shield', e, vx * 0.7 + rand(-3, 3), vy * 0.6 + rand(2, 5), vz * 0.7 + rand(-3, 3), { r: 0.12 }); }
    FX.shards(m[28], m[29], m[30], 12, vx, vy, vz); FX.dust(m[28], m[29] - 0.3, m[30], 4, 0.8, [0.42, 0.32, 0.24]);
  };
  const chance = HY.chance;
  // "I don't feel so good": ash peeling off a dissolving rig. u = 0..1
  FX.ashes = (rig, u, dt) => { FX.ashAcc = (FX.ashAcc || 0) + dt * 90 * k(); while (FX.ashAcc > 1) { FX.ashAcc--; const j = floor(rand(16)), o = j * 16, m = rig.m; FX.p(m[o + 12] + rand(-0.12, 0.12), m[o + 13] + rand(-0.25, 0.12), m[o + 14] + rand(-0.12, 0.12), rand(0.6, 2.6), rand(0.2, 1.6), rand(-0.6, 0.9), { size: rand(0.05, 0.16), size1: 0.02, life: rand(0.8, 2.2), color: chance(0.2) ? [1.6, 0.5, 0.1] : [0.16, 0.12, 0.1], add: 0, frame: chance(0.6) ? F.flake : F.shard, spin: rand(-6, 6), wind: 5, drag: 0.6 }); } };
})();
