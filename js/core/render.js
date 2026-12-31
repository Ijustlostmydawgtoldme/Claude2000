// Renderer: HDR scene -> bloom -> filmic grade with speed blur, damage, uncanny and flash effects.
'use strict';
(() => {
  const HY = window.HY, { clamp } = HY;

  // ---- hell fog: thicker near the ground, glowing toward the eclipse. Replaces the stock fog everywhere. ----
  const SUN = (HY.sunDir = new THREE.Vector3(0.42, 0.36, -0.83).normalize());
  HY.fog = { color: new THREE.Color(0.225, 0.05, 0.03), sun: new THREE.Color(0.95, 0.27, 0.05) };
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogW = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying vec3 vFogW; uniform float fogDensity;
  vec3 hyFog(vec3 col) { vec3 d = vFogW - cameraPosition; float l = length(d); vec3 v = d / max(l, .001);
    float h = exp(-max(min(vFogW.y, cameraPosition.y) + abs(d.y) * .35, 0.) * .0085); float f = 1. - exp(-pow(l * fogDensity, 1.35) * (.35 + .85 * h));
    float s = max(dot(v, vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})), 0.);
    vec3 fc = fogColor + vec3(.95, .27, .05) * (pow(s, 5.) * .5 + .10 * exp(-max(vFogW.y, 0.) * .03)); return mix(col, fc, f); }
#endif`;
  C.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = hyFog(gl_FragColor.rgb);\n#endif';

  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const R = (HY.R = { scale: 1, fx: { ca: 0, radial: 0, hurt: 0, gray: 0, uncanny: 0, flash: 0, vig: 1, exposure: 1.16, bloom: 0.8, sat: 1.08 }, flashCol: new THREE.Color(1, 1, 1) });

  // open the graphics context once. Browsers sometimes refuse for a moment (right after a reload, or with many tabs), so ask again
  R.open = async (canvas) => { for (let i = 0; i < 6; i++) { const g = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: false, powerPreference: i < 4 ? 'high-performance' : 'default' }); if (g && !g.isContextLost()) return (R.gl = g); await new Promise((r) => setTimeout(r, 250 + i * 250)); } return null; };
  R.init = (canvas, q) => {
    const r = (R.r = new THREE.WebGLRenderer({ canvas, context: R.gl, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false;
    r.shadowMap.enabled = q.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    R.q = q; R.scene = new THREE.Scene(); R.scene.matrixWorldAutoUpdate = true; R.cam = new THREE.PerspectiveCamera(62, 1, 0.12, q.far);
    R.scene.fog = new THREE.FogExp2(0x000000, q.fog); R.scene.fog.color.copy(HY.fog.color);
    const gl = r.getContext(); R.half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const fs = (frag, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 v;\n' + frag, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    R.mBright = fs(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0.;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec3 s = min(texture2D(t, v + vec2(i, j) * px).rgb, vec3(9.)); float k = 1. / (1. + max(s.r, max(s.g, s.b))); c += s * k; w += k; }
      c /= w; float l = max(c.r, max(c.g, c.b)); float k = clamp(l - .62, 0., 1.4); k = k * k / 2.8; gl_FragColor = vec4(c * max(k, l - 1.15) / max(l, .0001), 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    R.mDown = fs(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    R.mUp = fs(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v + vec2(-2., 0.) * px).rgb + texture2D(t, v + vec2(2., 0.) * px).rgb + texture2D(t, v + vec2(0., 2.) * px).rgb + texture2D(t, v + vec2(0., -2.) * px).rgb;
      c += 2. * (texture2D(t, v + vec2(-1., 1.) * px).rgb + texture2D(t, v + vec2(1., 1.) * px).rgb + texture2D(t, v + vec2(1., -1.) * px).rgb + texture2D(t, v + vec2(-1., -1.) * px).rgb); gl_FragColor = vec4(c / 12. * k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    R.mUp.blending = THREE.CustomBlending; R.mUp.blendSrc = THREE.OneFactor; R.mUp.blendDst = THREE.OneFactor; R.mUp.blendEquation = THREE.AddEquation; R.mUp.transparent = true;
    R.mFinal = fs(`uniform sampler2D t, b; uniform float time, ca, radial, hurt, gray, uncanny, flash, vig, exposure, bloom, sat, asp; uniform vec3 fcol; uniform vec2 ctr;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 uv = v, d = v - ctr; float r2 = dot(d * vec2(asp, 1.), d * vec2(asp, 1.));
        if (uncanny > .001) { float ln = h(vec2(floor(v.y * 140.), floor(time * 18.))); uv.x += (ln - .5) * .035 * uncanny * step(.93 - uncanny * .12, ln); uv += d * r2 * -.35 * uncanny; }
        vec3 c; float cc = ca + uncanny * .004; if (cc > .0002) { vec2 o = d * cc * (.6 + 3. * r2); c = vec3(texture2D(t, uv + o).r, texture2D(t, uv).g, texture2D(t, uv - o).b); } else c = texture2D(t, uv).rgb;
        if (radial > .002) { vec3 s = c; float n = h(v * 991. + time); float k = radial * smoothstep(.01, .42, r2); for (int i = 1; i < 9; i++) s += texture2D(t, uv - d * k * (float(i) + n - .5) * .0125 * 1.6).rgb; c = s / 9.; }
        c = min(max(c, vec3(0.)), vec3(40.)); c += min(texture2D(b, uv).rgb, vec3(40.)) * bloom; c *= exposure; c *= mix(1., 1. - smoothstep(.12, .95, r2) * .78, vig);
        c = film(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c = mix(c, c * vec3(1.03, .985, .95) + vec3(.012, .0, .008) * (1. - l), 1.);
        c = mix(c, vec3(pow(l, 1.15) * 1.08), gray); if (uncanny > .001) { float g = smoothstep(.12, .82, l + (h(v * 700. + fract(time)) - .5) * .28); c = mix(c, vec3(g) * vec3(1., .985, .95), uncanny * .92); }
        float hv = smoothstep(.1, .75, r2) * hurt; c = mix(c, vec3(.75, .02, .0), hv * .85); c = mix(c, fcol, flash);
        c = pow(max(c, 0.), vec3(1. / 2.2)); c += (h(v * vec2(1920., 1080.) * .5 + fract(time) * 7.) - .5) * (.022 + uncanny * .1); gl_FragColor = vec4(c, 1.); }`,
      { t: { value: null }, b: { value: null }, time: { value: 0 }, ca: { value: 0 }, radial: { value: 0 }, hurt: { value: 0 }, gray: { value: 0 }, uncanny: { value: 0 }, flash: { value: 0 }, vig: { value: 1 }, exposure: { value: 1 }, bloom: { value: 1 }, sat: { value: 1 }, asp: { value: 1 }, fcol: { value: R.flashCol }, ctr: { value: new THREE.Vector2(0.5, 0.5) } });
    R.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), R.mDown); R.quad.frustumCulled = false; R.qs = new THREE.Scene(); R.qs.add(R.quad); R.qc = new THREE.Camera(); R.qs.matrixWorldAutoUpdate = false;
    addEventListener('resize', () => (R.dirty = true)); R.resize();
  };
  R.resize = () => {
    const q = R.q, w = Math.max(2, innerWidth), h = Math.max(2, innerHeight); R.dirty = false; R.w = w; R.h = h;
    R.pr0 = Math.min(devicePixelRatio || 1, q.pr, Math.sqrt(q.maxPix / (w * h))); const pr = clamp(Math.min(R.pr0 * R.scale, devicePixelRatio || 1), 0.35, 3); R.pr = pr; R.r.setPixelRatio(1);
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); R.r.setSize(W, H, false);
    R.cam.aspect = w / h; R.cam.updateProjectionMatrix();
    if (R.main) { R.main.dispose(); for (const m of R.mips) m.dispose(); }
    R.main = new THREE.WebGLRenderTarget(W, H, { type: R.half, samples: R.msaa === undefined ? q.msaa : R.msaa, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
    R.mips = []; let mw = W / q.bloomDiv, mh = H / q.bloomDiv;
    for (let i = 0; i < q.bloom && mw > 8 && mh > 8; i++) { R.mips.push(new THREE.WebGLRenderTarget(Math.round(mw), Math.round(mh), { type: R.half, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false })); mw /= 2; mh /= 2; }
  };
  const pass = (mat, src, dst, k) => { const u = mat.uniforms; u.t.value = src.texture; if (u.px) u.px.value.set(1 / src.width, 1 / src.height); if (u.k && k !== undefined) u.k.value = k; R.quad.material = mat; R.r.setRenderTarget(dst); R.r.render(R.qs, R.qc); };
  R.render = (time) => {
    if (R.dirty) R.resize();
    const r = R.r, f = R.fx, M = R.mips; r.info.reset(); r.shadowMap.autoUpdate = false; if (HY.frame % (R.shEvery || 1) === 0) r.shadowMap.needsUpdate = true;
    r.setRenderTarget(R.main); r.clear(true, true, false); r.render(R.scene, R.cam); R.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    pass(R.mBright, R.main, M[0]);
    for (let i = 1; i < M.length; i++) pass(R.mDown, M[i - 1], M[i]);
    for (let i = M.length - 1; i > 0; i--) pass(R.mUp, M[i], M[i - 1], 0.84);
    const u = R.mFinal.uniforms; u.b.value = M[0].texture; u.time.value = time % 61; u.asp.value = R.w / R.h;
    for (const k of ['ca', 'radial', 'hurt', 'gray', 'uncanny', 'flash', 'vig', 'exposure', 'bloom', 'sat']) u[k].value = f[k];
    pass(R.mFinal, R.main, null);
  };
  // Keeps the game smooth on whatever it runs on. Level 2 is the normal picture; below it the picture gets sharper than
  // the tier asks for, above it first pixels, then edge smoothing, shadows and crowds are cut. One step at a time, and a
  // step up that turned out too slow is not tried again.
  const LEVELS = [{ s: 1.35 }, { s: 1.16 }, { s: 1 }, { s: 0.86 }, { s: 0.82, m: 0 }, { s: 0.72, m: 0, sh: 2, near: 0.75 }, { s: 0.62, m: 0, sh: 2, near: 0.6, crowd: 0.75 }, { s: 0.52, m: 0, sh: 3, near: 0.45, crowd: 0.55 }], BASE = 2, LAST = LEVELS.length - 1;
  let lv = BASE, floor = 0, win = [], hold = 30, bad = 0, good = 0, trial = false, limit = 21.5, base = null, start = 0, stuck = 0;
  const setLevel = (n, wait = 16) => {
    const L = LEVELS[n], q = R.q; if (!base) base = { near0: q.near0, enemies: q.enemies, traffic: q.traffic }; lv = R.level = n; R.scale = L.s; R.msaa = L.m === undefined ? q.msaa : L.m; R.shEvery = L.sh || 1;
    q.near0 = base.near0 * (L.near || 1); q.enemies = Math.round(base.enemies * (L.crowd || 1)); q.traffic = Math.round(base.traffic * (L.crowd || 1)); R.dirty = true; win = []; hold = wait; bad = good = 0;
  };
  R.level = BASE; R.setLevel = setLevel; R.resetAdapt = () => { floor = 0; limit = 21.5; start = stuck = 0; trial = false; setLevel(BASE); };
  R.adapt = (ms) => {
    if (hold > 0) { hold--; return; } win.push(ms); if (win.length < 36) return; const m = win.sort((a, b) => a - b)[18]; win = [];
    if (trial) { trial = false; if (m > limit) { floor = lv + 1; setLevel(lv + 1); return; } } // sharper was too slow: go back and stay there
    if (m > limit) {
      good = 0; if (++bad < (m > 30 ? 1 : 2)) return; if (lv <= BASE) start = m; if (lv < LAST) { setLevel(lv + 1); return; }
      if (start && m > start * 0.94) { limit = m * 1.25; setLevel(BASE); start = 0; floor = BASE; } // cutting everything changed nothing, so the display itself is capped (battery saver): bring the picture back
      else if (++stuck === 3 && m > 30) HY.emit('tooslow');
    } else if (m < 18.2 || m < limit * 0.8) { bad = 0; if (++good >= 7) { good = 0; const n = lv - 1; if (n >= floor && (n >= BASE || R.pr0 * LEVELS[n].s <= (devicePixelRatio || 1) + 0.01)) { setLevel(n); trial = true; } } } else bad = good = 0;
  };
})();
