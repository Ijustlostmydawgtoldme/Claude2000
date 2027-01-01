// Shared shading: one instanced "sculpt" material draws every skeleton, weapon and vehicle.
// Per instance: iTint (colour + glow) and iFx (dissolve, flash, seed, lava heat).
'use strict';
(() => {
  const HY = window.HY;
  const U = {
    uTime: { value: 0 }, uMatA: { value: [] }, uMatB: { value: [] }, uDetail: { value: null }, uNoise: { value: null },
    uRim: { value: new THREE.Color(1.0, 0.32, 0.08) }, uRimPow: { value: 0.9 },
  };
  HY.uniforms = U;

  // tiling detail map for old bone: RG = slope, B = cracks, A = blotches
  HY.makeBoneDetail = (S = 512) => {
    const H = new Float32Array(S * S), C = new Float32Array(S * S), V = new Float32Array(S * S), r = HY.rng(66);
    const cells = 7, pts = [];
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + r()) / cells, (j + r()) / cells]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = y * S + x;
      const wx = u + (HY.tfbm(u * 6, v * 6, 6, 3) - 0.5) * 0.12 + (HY.tnoise(u * 40, v * 40, 40) - 0.5) * 0.008, wy = v + (HY.tfbm(u * 6 + 3, v * 6, 6, 3) - 0.5) * 0.12;
      let a = 9, b = 9; const ci = Math.floor(wx * cells), cj = Math.floor(wy * cells);
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
        const ii = ((ci + p) % cells + cells) % cells, jj = ((cj + q) % cells + cells) % cells, P = pts[jj * cells + ii];
        const dx = P[0] + (ci + p - ii) / cells - wx, dy = P[1] + (cj + q - jj) / cells - wy, d = Math.sqrt(dx * dx + dy * dy) * cells;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const mask = HY.smooth(0.42, 0.62, HY.tfbm(u * 5 + 1, v * 5 + 8, 5, 3)), crack = (1 - HY.smooth(0.0, 0.085, b - a)) * mask;
      const pits = HY.smooth(0.7, 0.86, HY.tnoise(u * 64, v * 64, 64)) * 0.6 + HY.smooth(0.72, 0.9, HY.tnoise(u * 24, v * 24, 24)) * 0.5;
      C[i] = HY.sat(crack + pits * 0.35);
      H[i] = HY.tfbm(u * 10, v * 10, 10, 5) * 0.55 - crack * 0.5 - pits * 0.16;
      V[i] = HY.tfbm(u * 4 + 5, v * 4 + 2, 4, 4);
    }
    const d = new Uint8Array(S * S * 4), at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, k = (S / 512) * 420;
      d[i] = HY.clamp(128 + (at(x + 1, y) - at(x - 1, y)) * k, 0, 255); d[i + 1] = HY.clamp(128 + (at(x, y + 1) - at(x, y - 1)) * k, 0, 255);
      d[i + 2] = C[y * S + x] * 255; d[i + 3] = HY.clamp((V[y * S + x] - 0.25) * 2, 0, 1) * 255;
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  // general purpose tiling noise (4 independent channels)
  HY.makeNoise = (S = 256) => {
    const d = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = (y * S + x) * 4;
      d[i] = HY.tfbm(u * 8, v * 8, 8, 5) * 255; d[i + 1] = HY.tfbm(u * 16 + 5, v * 16, 16, 4) * 255; d[i + 2] = HY.tfbm(u * 4, v * 4 + 3, 4, 6) * 255; d[i + 3] = HY.tnoise(u * 64, v * 64, 64) * 255;
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };

  const vertPars = /* glsl */ `
  attribute vec4 shade; attribute vec4 iTint; attribute vec4 iFx;
  uniform vec4 uMatA[32]; uniform vec4 uMatB[32]; uniform float uTime;
  varying vec4 vMA; varying vec4 vMB; varying vec2 vSh; varying vec3 vOP; varying vec3 vON; varying vec4 vTint; varying vec4 vFx; varying mat3 vO2V;
  `;
  const vertMain = /* glsl */ `
  int mi = int(shade.z + .5); vMA = uMatA[mi]; vMB = uMatB[mi]; vSh = vec2(shade.x / 255., shade.y / 127.5 - 1.);
  vOP = position; vON = normal; vTint = iTint; vFx = iFx;
  #ifdef USE_INSTANCING
    mat3 hyIM = mat3(instanceMatrix); vO2V = normalMatrix * (hyIM * (1. / max(length(hyIM[0]), 1e-5)));
  #else
    vO2V = normalMatrix;
  #endif
  `;
  const fragPars = /* glsl */ `
  uniform sampler2D uDetail; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uRim; uniform float uRimPow;
  varying vec4 vMA; varying vec4 vMB; varying vec2 vSh; varying vec3 vOP; varying vec3 vON; varying vec4 vTint; varying vec4 vFx; varying mat3 vO2V;
  vec4 hyDet; float hyAO; vec3 hyGrad;
  void hyTri(vec3 p, vec3 n) {
    vec3 w = abs(n); hyGrad = vec3(0.);
    #ifdef HY_HQ
      w = pow(w, vec3(4.)); w /= (w.x + w.y + w.z);
      vec4 a = texture2D(uDetail, p.zy), b = texture2D(uDetail, p.xz), c = texture2D(uDetail, p.xy);
      hyDet = a * w.x + b * w.y + c * w.z;
      vec4 a2 = texture2D(uDetail, p.zy * 3.7 + .31), b2 = texture2D(uDetail, p.xz * 3.7 + .31), c2 = texture2D(uDetail, p.xy * 3.7 + .31);
      vec4 fine = a2 * w.x + b2 * w.y + c2 * w.z; hyDet.b = max(hyDet.b, fine.b * .42); hyDet.a = hyDet.a * .72 + fine.a * .28;
      hyGrad = .5 * (vec3(0., a2.y - .5, a2.x - .5) * w.x + vec3(b2.x - .5, 0., b2.y - .5) * w.y + vec3(c2.x - .5, c2.y - .5, 0.) * w.z);
      hyGrad += vec3(0., a.y - .5, a.x - .5) * w.x + vec3(b.x - .5, 0., b.y - .5) * w.y + vec3(c.x - .5, c.y - .5, 0.) * w.z;
    #else
      if (w.x > w.y && w.x > w.z) { hyDet = texture2D(uDetail, p.zy); hyGrad = vec3(0., hyDet.y - .5, hyDet.x - .5); }
      else if (w.y > w.z) { hyDet = texture2D(uDetail, p.xz); hyGrad = vec3(hyDet.x - .5, 0., hyDet.y - .5); }
      else { hyDet = texture2D(uDetail, p.xy); hyGrad = vec3(hyDet.x - .5, hyDet.y - .5, 0.); }
    #endif
  }`;
  const fragColor = /* glsl */ `
  hyDet = vec4(.5, .5, 0., .5); hyGrad = vec3(0.); hyAO = vSh.x;
  float hyEdge = 0.;
  if (vFx.x > 0.001) { // turn to dust
    float n = texture2D(uNoise, vOP.xy * 1.7 + vFx.z).r * .55 + texture2D(uNoise, vOP.zy * 6.1 + vFx.z * 2.).a * .45;
    float th = vFx.x * 1.25 - .12; if (n < th) discard; hyEdge = smoothstep(th + .16, th, n);
  }
  vec3 hyBase = mix(vMA.rgb, vMA.rgb * vTint.rgb, vMA.a);
  float hyBone = step(.75, vMB.w), hyFur = step(.3, vMB.w) - hyBone, hyMetal = vMB.x, hyRough = vMB.y;
  if (hyBone > .5) {
    hyTri(vOP * HY_DETAIL_SCALE, vON);
    vec3 dark = hyBase * vec3(.10, .065, .045), light = hyBase * vec3(1.75, 1.72, 1.6) + .03;
    float dirt = smoothstep(.12, .86, vSh.x);
    vec3 c = mix(dark, hyBase, dirt * (.35 + .65 * smoothstep(.1, .62, hyDet.a)));
    c = mix(c, light, clamp(smoothstep(.0, .55, vSh.y) * .62 + smoothstep(.55, .95, hyDet.a) * .28, 0., 1.) * dirt);
    c = mix(c, dark * .5, clamp(smoothstep(-.12, -.7, vSh.y) * .8 + hyDet.b * .86, 0., 1.));
    hyBase = c; hyRough = clamp(hyRough + hyDet.b * .25 - smoothstep(.5, .9, hyDet.a) * .16, .2, 1.);
  } else if (hyFur > .5) { // hair: thousands of thin strands running down the body, lighter where they catch the light
    hyTri(vOP * vec3(7.4, 1.5, 7.4), vON); float strand = smoothstep(.18, .85, hyDet.a) * .55 + smoothstep(-.35, .35, hyGrad.x + hyGrad.z) * .45;
    hyBase *= mix(.35, 1., vSh.x) * (.45 + 1.5 * strand * strand); hyBase += vec3(.012, .010, .013) * strand * vSh.x; hyRough = .82 - .22 * strand; hyDet.b = 0.;
  } else { hyBase *= mix(.42, 1., vSh.x); hyBase = mix(hyBase, hyBase * 1.35 + .012, smoothstep(.15, .8, vSh.y) * .5); }
  hyBase = mix(hyBase, vec3(.055, .045, .04), hyEdge * .92);
  diffuseColor.rgb = hyBase;
  `;
  const fragNormal = /* glsl */ `
  if (hyBone + hyFur > .5) { vec3 gv = vO2V * hyGrad; normal = normalize(normal - (2.1 + hyFur * .7) * (gv - dot(gv, normal) * normal)); }
  `;
  const fragEmis = /* glsl */ `
  totalEmissiveRadiance += vMA.rgb * vMB.z * (.85 + .15 * sin(uTime * 7. + vOP.x * 9.));
  #ifndef STANDARD
    { vec3 rv = reflect(-normalize(vViewPosition), normal); vec3 sk = mix(vec3(.10, .02, .03), vec3(1.25, .50, .20), smoothstep(-.25, .85, rv.y)) + vec3(1.6, 1.2, .9) * pow(max(rv.y * .8 + rv.z * .35, 0.), 14.); totalEmissiveRadiance += sk * (hyBone > .5 ? .03 : .05 + hyMetal * .5) * mix(vec3(1.), hyBase * 1.4, hyMetal) * (1. - hyRough * .7) * hyAO; }
  #endif
  { vec3 vv = normalize(vViewPosition); float fr = pow(1. - clamp(dot(vv, normal), 0., 1.), 3.2);
    totalEmissiveRadiance += uRim * uRimPow * fr * hyAO * (.35 + .65 * clamp(normal.y * .5 + .6, 0., 1.)) * (hyBase * 1.6 + .05 + hyFur * .10);
    totalEmissiveRadiance += vTint.rgb * vTint.a * (.25 + 1.5 * fr);
    totalEmissiveRadiance += vec3(1., .72, .42) * vFx.y * (.22 + .9 * fr);
    float pulse = .72 + .28 * sin(uTime * 5. + vOP.y * 14. + vFx.z * 40.);
    float veins = max(smoothstep(.22, .8, hyDet.b), smoothstep(-.2, -.75, vSh.y) * .8);
    totalEmissiveRadiance += vec3(5.2, 1.25, .16) * veins * vFx.w * pulse * hyBone + vec3(1.1, .16, .02) * vFx.w * .16 * (1. - hyAO);
    totalEmissiveRadiance += vec3(1.6, .5, .12) * hyEdge * step(hyEdge, .5) * .5; }
  `;

  function patch(mat, { hq = true, detail = 3.1 } = {}) {
    mat.defines = Object.assign(mat.defines || {}, { HY_DETAIL_SCALE: detail.toFixed(2) });
    if (hq) mat.defines.HY_HQ = 1;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vertPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertMain);
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + fragPars)
        .replace('#include <color_fragment>', fragColor)
        .replace('#include <normal_fragment_maps>', fragNormal)
        .replace('#include <emissivemap_fragment>', fragEmis)
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= hyAO; reflectedLight.directDiffuse *= mix(1., hyAO, .55); reflectedLight.directSpecular *= smoothstep(.1, .7, hyAO);
        #ifdef STANDARD
          reflectedLight.indirectSpecular *= hyAO * hyAO;
        #endif`);
      if (mat.isMeshStandardMaterial) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hyRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hyMetal;');
      s.fragmentShader = f;
    };
    mat.customProgramCacheKey = () => 'hy' + (hq ? 1 : 0) + detail + mat.type;
    return mat;
  }

  HY.mats = {
    init(q) {
      const list = HY.models.materials, A = [], B = [], c = new THREE.Color();
      for (let i = 0; i < 32; i++) {
        const m = list[i] || list[0]; c.set(m.c);
        A.push(new THREE.Vector4(c.r, c.g, c.b, m.p)); B.push(new THREE.Vector4(m.m, m.r, m.e, m.name === 'bone' || m.name === 'stone' ? 1 : m.name === 'fur' ? 0.5 : 0));
      }
      U.uMatA.value = A; U.uMatB.value = B;
      U.uDetail.value = HY.makeBoneDetail(q.detail || 512); U.uNoise.value = HY.makeNoise(256);
      const make = (detail) => patch(q.pbr ? new THREE.MeshStandardMaterial({ envMapIntensity: 1 }) : new THREE.MeshLambertMaterial(), { hq: q.hq, detail });
      this.sculpt = make(3.1); // characters and weapons
      this.big = make(0.16); // landmark-sized bones
      this.sculptIndex = Object.fromEntries(list.map((m, i) => [m.name, i]));
      this.eye = new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime },
        vertexShader: `attribute vec4 iTint; attribute vec4 iFx; varying vec3 vN; varying vec4 vC; varying float vD; void main(){ vN = normal; vC = iTint; vD = iFx.x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform float uTime; varying vec3 vN; varying vec4 vC; varying float vD;
          void main(){ if (vD > .35) discard; vec3 n = normalize(vN); float r = length(n.xy), a = atan(n.y, n.x);
          float streak = .72 + .28 * sin(a * 17. + sin(a * 5.) * 3.); vec3 iris = vC.rgb * (1.4 + 3.2 * smoothstep(.62, .2, r)) * streak * vC.a;
          vec3 col = mix(vec3(.05, .03, .02) + vC.rgb * .05 * vC.a, iris, smoothstep(.74, .56, r)); col = mix(col, vec3(.0), smoothstep(.27, .2, r) * .92);
          col += vec3(2.6) * smoothstep(.16, .06, length(n.xy - vec2(-.24, .3))) * min(vC.a, 1.);
          gl_FragColor = vec4(col, 1.); }`,
      });
    },
    patch,
  };

  // Immediate-mode instancing: clear every frame, add() what is visible, then flush().
  class Batch {
    constructor(scene, geo, mat, cap, { shadow = true, receive = true } = {}) {
      this.cap = cap; this.n = 0; this.miss = 0; // more: where to put what does not fit (the simpler model), without it the batch grows
      const g = new THREE.BufferGeometry(); // own attributes, shared vertex data
      g.setIndex(geo.index); for (const k of ['position', 'normal', 'shade', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      this.tint.setUsage(THREE.DynamicDrawUsage); this.fx.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iTint', this.tint); g.setAttribute('iFx', this.fx);
      const m = (this.mesh = new THREE.InstancedMesh(g, mat, cap));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = receive; m.count = 0; m.matrixAutoUpdate = false;
      this.mat = m.instanceMatrix.array; scene.add(m);
    }
    begin() { if (this.miss) { if (!this.more) this.grow(Math.min(6000, Math.ceil((this.cap + this.miss) * 1.4))); this.miss = 0; } this.n = 0; }
    grow(cap) { // a hundred skeletons at once: more room than planned
      const m = this.mesh, g = m.geometry, big = (s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); return a; };
      m.dispose(); m.instanceMatrix = big(16); this.mat = m.instanceMatrix.array; g.setAttribute('iTint', (this.tint = big(4))); g.setAttribute('iFx', (this.fx = big(4))); this.cap = cap;
    }
    // e: 16 matrix numbers; tint rgb + glow; dissolve, flash, seed, heat
    add(e, r = 1, g = 1, b = 1, glow = 0, dis = 0, flash = 0, seed = 0, heat = 0) {
      const n = this.n; if (n >= this.cap) { this.miss++; return this.more ? this.more().add(e, r, g, b, glow, dis, flash, seed, heat) : -1; }
      this.mat.set(e, n * 16); const o = n * 4, t = this.tint.array, f = this.fx.array;
      t[o] = r; t[o + 1] = g; t[o + 2] = b; t[o + 3] = glow; f[o] = dis; f[o + 1] = flash; f[o + 2] = seed; f[o + 3] = heat;
      return this.n++;
    }
    end() {
      const m = this.mesh, n = this.n; m.count = n; m.visible = n > 0; if (!n) return;
      for (const [a, s] of [[m.instanceMatrix, 16], [this.tint, 4], [this.fx, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }
    }
  }
  HY.Batch = Batch;
})();
