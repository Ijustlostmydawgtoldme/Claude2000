// Burning sky, eclipse, lava sea, embers and the light rig.
'use strict';
(() => {
  const HY = window.HY, S = HY.sunDir;
  const Sky = (HY.sky = { night: 0, hell: 0, lightning: 0, wind: 1 }); // night: party night in the city, hell: 1 while we are down there
  Sky.init = (scene, q) => {
    const U = HY.uniforms, u = { uTime: U.uTime, uNoise: U.uNoise, uNight: (U.uNight = U.uNight || { value: 0 }), uHell: (U.uHell = { value: 0 }), uFlash: { value: 0 }, uMoon: { value: 1 }, uFlashDir: { value: new THREE.Vector3(1, 0.3, 0) }, sun: { value: S } };
    Sky.u = u;
    const dome = (Sky.dome = new THREE.Mesh(new THREE.SphereGeometry(q.far * 0.9, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u, defines: q.skyHQ ? { HQ: 1 } : {},
      vertexShader: 'varying vec3 p; void main(){ p = position; vec4 q = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = q.xyww; }',
      fragmentShader: `varying vec3 p; uniform sampler2D uNoise; uniform float uTime, uNight, uHell, uFlash; uniform vec3 sun, uFlashDir; uniform float uMoon;
        float n(vec2 u){ return texture2D(uNoise, u).b; }
        void main(){ vec3 d = normalize(p); float y = max(d.y, 0.); float sd = max(dot(d, sun), 0.);
          vec3 hor = mix(vec3(1.15, .30, .045), vec3(.36, .055, .07), uNight), mid = mix(vec3(.42, .045, .010), vec3(.085, .012, .07), uNight), zen = mix(vec3(.07, .006, .006), vec3(.008, .004, .018), uNight);
          hor = mix(hor, vec3(.62, .055, .010), uHell); mid = mix(mid, vec3(.15, .010, .006), uHell); zen = mix(zen, vec3(.022, .002, .004), uHell);
          vec3 c = mix(hor, mid, smoothstep(0., .22, y)); c = mix(c, zen, smoothstep(.16, .8, y));
          float vg = max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(-.06, 0., -1.))), 0.); c += vec3(1.3, .34, .05) * pow(vg, 16.) * exp(-y * 7.) * .7 * (1. - uHell);
          // stars peek out on party night
          if (uNight > .05) { vec2 sv = d.xz / (d.y + .35) * 46.; vec2 id = floor(sv); float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5); float st = smoothstep(.12, .0, length(fract(sv) - .5 + (h - .5) * .5)) * step(.965, h); c += st * vec3(1., .86, .7) * uNight * smoothstep(.1, .4, y) * (1. + sin(uTime * 3. + h * 90.)); }
          vec2 uv = d.xz / (y + .16); float t = uTime * .0032;
          if (uHell > .01) { float r0 = length(uv), a0 = uHell * (3.4 / (r0 * .55 + .5) + uTime * .055); uv = mat2(cos(a0), -sin(a0), sin(a0), cos(a0)) * uv; } // down there the clouds circle a drain
          float w = n(uv * .021 + t); float a = n(uv * .055 + vec2(t * 1.6, -t) + w * .22);
          #ifdef HQ
            a = a * .72 + texture2D(uNoise, uv * .17 + vec2(-t * 2.4, t * 3.) + w * .4).r * .28; float b = n(uv * .055 + vec2(t * 1.6, -t) + w * .22 + sun.xz * .018) * .72 + texture2D(uNoise, uv * .17 + vec2(-t * 2.4, t * 3.) + w * .4 + sun.xz * .03).r * .28;
          #else
            float b = n(uv * .055 + vec2(t * 1.6, -t) + w * .22 + sun.xz * .018);
          #endif
          float cl = smoothstep(.42 + uNight * .10, .72 + uNight * .08, a), edge = clamp((a - b) * 5. + .42, 0., 1.2);
          vec3 lit = mix(vec3(1.35, .30, .03), vec3(2.6, .95, .16), pow(sd, 3.)), dk = vec3(.055, .010, .008); lit = mix(lit, lit * vec3(.32, .2, .42), uNight); lit = mix(lit, lit * vec3(.8, .34, .3) + vec3(1.3, .16, .0) * exp(-length(uv) * .7), uHell);
          vec3 cc = mix(dk, lit, edge * edge * (.25 + .75 * exp(-y * 1.8))); cc += lit * exp(-y * 10.) * .3; float hz = smoothstep(0., .10, y); c = mix(c, cc, cl * hz * .94);
          // eclipse
          float ang = acos(clamp(dot(d, sun), -1., 1.)); vec3 sx = normalize(cross(vec3(0., 1., 0.), sun)), sy = cross(sun, sx); float aa = atan(dot(d, sy), dot(d, sx));
          float ray = .55 + .45 * texture2D(uNoise, vec2(aa * .3183 * 1.5, uTime * .006)).r * 2.; float cor = exp(-max(ang - .066, 0.) * 15.) * ray; float disc = smoothstep(.069, .066, ang) * uMoon;
          c += vec3(3.6, 1.35, .28) * mix(vec3(1.), vec3(.8, .5, .4), uHell) * cor * (1. - disc) * (1. - uNight * .55); c += vec3(1.1, .34, .05) * exp(-ang * 3.4) * .55 * (1. - uNight * .7) * (1. - uHell * .6); c = mix(c, vec3(.012, .002, .002), disc);
          c += vec3(6., 3., 1.) * smoothstep(.0035, .0, abs(ang - .067)) * (.6 + .4 * ray) * uMoon; c += vec3(9., 5.4, 2.1) * (1. - uMoon) * smoothstep(.074, .05, ang); // somebody took the moon: there is the sun
          // far mountains
          float az = atan(d.x, d.z); float m = n(vec2(az * .35, .31)) * .10 + n(vec2(az * 1.7, .77)) * .035 - .045; float mt = smoothstep(m + .004, m - .004, d.y); c = mix(c, mix(vec3(.16, .026, .012), vec3(.9, .24, .04), smoothstep(m, -.02, d.y) * .75), mt);
          c += vec3(1.5, .7, .5) * uFlash * (.12 + cl * pow(max(dot(d, uFlashDir), 0.), 7.) * 2.2);
          gl_FragColor = vec4(c, 1.); }` })));
    dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

    // lava, everywhere below y = -2.2
    const L = (Sky.lava = new THREE.Mesh(new THREE.PlaneGeometry(q.far * 2.2, q.far * 2.2, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      fog: true, toneMapped: false, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), defines: q.hq ? { HQ: 1 } : {},
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 a = modelMatrix * vec4(position, 1.); w = a.xyz; vec4 mvPosition = viewMatrix * a; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        varying vec3 w; uniform sampler2D uNoise; uniform float uTime;
        void main(){ vec2 u = w.xz; float t = uTime; float w1 = texture2D(uNoise, u * .0065 + t * .0021).b, w2 = texture2D(uNoise, u * .017 - vec2(t * .004, 0.) + w1 * .12).r;
          float r = 1. - abs(texture2D(uNoise, u * .0125 + vec2(w1, w2) * .16 + t * .0012).b * 2. - 1.); r = pow(r, 5.);
          #ifdef HQ
            float r2 = 1. - abs(texture2D(uNoise, u * .047 + vec2(w2, w1) * .22 - t * .003).b * 2. - 1.); r = max(r, pow(r2, 8.) * .62);
          #endif
          float hot = smoothstep(.40, .78, w1 * .6 + w2 * .45); vec3 crust = mix(vec3(.030, .010, .008), vec3(.10, .022, .010), w2);
          vec3 c = mix(crust, vec3(1.5, .17, .012), smoothstep(.25, .85, r)); c = mix(c, vec3(4.4, 1.5, .22), smoothstep(.72, 1.0, r)); c = mix(c, mix(vec3(1.35, .17, .010), vec3(3.1, .92, .11), w2 * w2 * 1.6), hot * .8);
          gl_FragColor = vec4(c, 1.);
          #include <fog_fragment>
        }` })));
    Object.assign(L.material.uniforms, { uNoise: U.uNoise, uTime: U.uTime }); L.position.y = HY.map.LAVA; L.frustumCulled = false; scene.add(L);
    const crater = (Sky.crater = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), L.material)); crater.position.set(HY.map.VX, 100, HY.map.VZ); scene.add(crater);

    // lights
    const hemi = (Sky.hemi = new THREE.HemisphereLight(0xff9a68, 0x5a2236, q.pbr ? 2.0 : 2.3)); scene.add(hemi);
    const sun = (Sky.sun = new THREE.DirectionalLight(0xffb877, q.pbr ? 4.0 : 3.6)); sun.castShadow = q.shadows; scene.add(sun, sun.target); Sky.range = q.name === 'medium' ? 38 : 62;
    const fill = (Sky.fill = new THREE.DirectionalLight(0xc85a86, q.pbr ? 1.5 : 1.25)); fill.position.set(-0.5, 0.55, 0.75).multiplyScalar(100); scene.add(fill); // magenta bounce so south-facing sides read
    const lamp = (Sky.lamp = new THREE.DirectionalLight(0xffe0c4, q.pbr ? 1.15 : 1.0)); scene.add(lamp, lamp.target); // soft light from behind the camera keeps characters readable
    if (q.shadows) { const c = sun.shadow.camera, r = Sky.range; sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.2; }
    Sky.pts = Array.from({ length: q.dragLights }, () => { const l = new THREE.PointLight(0xff6a20, 0, 40, 1.8); l.life = 0; l.peak = 0; scene.add(l); return l; });

    // embers drifting around the camera
    const n = q.embers, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), R = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = Math.random() * 60; P[i * 3 + 1] = Math.random() * 30; P[i * 3 + 2] = Math.random() * 60; R[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('r', new THREE.BufferAttribute(R, 1));
    const em = (Sky.embers = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, px: { value: 1 }, uNight: u.uNight },
      vertexShader: `attribute float r; uniform float uTime, px; varying float a; void main(){ vec3 c = cameraPosition; vec3 q = position; q.x += uTime * (1.1 + r) + sin(uTime * .7 + r * 40.) * 1.4; q.y += uTime * (.7 + r * 1.3); q.z += uTime * .5 + cos(uTime * .6 + r * 70.) * 1.4;
        q = mod(q - c + vec3(30., 8., 30.), vec3(60., 30., 60.)) - vec3(30., 8., 30.) + c; vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; float d = -m.z; gl_PointSize = clamp(px * (26. + 40. * r) / max(d, .1), 1.2, 14.); a = smoothstep(.5, 3., d) * smoothstep(32., 18., d) * (.45 + .55 * sin(uTime * (5. + r * 9.) + r * 99.)); }`,
      fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(3.4, .95, .13) * a * smoothstep(.5, .05, d), 1.); }' })));
    em.frustumCulled = false; scene.add(em);
  };
  // environment reflections from the sky itself
  Sky.env = (renderer, scene) => { const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), d = Sky.dome.clone(); d.frustumCulled = false; s.add(d); const f = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.035, 0.012) })); f.position.y = -6; s.add(f); const t = pm.fromScene(s, 0.03, 0.1, 4000).texture; scene.environment = t; scene.environmentIntensity = 0.62; pm.dispose(); };

  const v = new THREE.Vector3(); let nextBolt = 6;
  Sky.update = (dt, focus, cam) => {
    const U = HY.uniforms, u = Sky.u; U.uNight.value = HY.damp(U.uNight.value, Sky.hell ? 0 : Sky.night, 0.7, dt); U.uHell.value = HY.damp(U.uHell.value, Sky.hell, 1.5, dt); const N = U.uNight.value, H = U.uHell.value;
    // keep shadows on the action and snapped to texels so they do not shimmer
    const s = Sky.sun, r = Sky.range, tex = (2 * r) / (s.shadow.mapSize.x || 1024); v.copy(focus); v.x = Math.round(v.x / tex) * tex; v.z = Math.round(v.z / tex) * tex; v.y = Math.round(v.y / tex) * tex; s.target.position.copy(v); s.position.copy(v).addScaledVector(S, 190); s.target.updateMatrixWorld();
    const M = HY.R.cam.matrixWorld.elements; Sky.lamp.target.position.set(0, 0, 0); Sky.lamp.position.set(M[8] - M[0] * 0.5, M[9] + 0.75, M[10] - M[2] * 0.5); s.intensity = (R0 = R0 || s.intensity) * (1 - N * 0.62 - H * 0.35); Sky.hemi.intensity = (H0 = H0 || Sky.hemi.intensity) * (1 - N * 0.3 - H * 0.3);
    s.color.setRGB(1, 0.48 - N * 0.08 - H * 0.12, 0.2 + N * 0.12 - H * 0.06); HY.R.scene.fog.color.setRGB(0.225 - N * 0.15 + H * 0.05, 0.05 - N * 0.032 - H * 0.022, 0.03 + N * 0.03 - H * 0.016);
    Sky.lava.position.x = Math.round(cam.x / 100) * 100; Sky.lava.position.z = Math.round(cam.z / 100) * 100; Sky.embers.material.uniforms.px.value = HY.R.pr * HY.R.h / 720;
    nextBolt -= dt; if (nextBolt < 0) { nextBolt = HY.rand(9, 26); Sky.lightning = 1; u.uFlashDir.value.set(HY.rand(-1, 1), 0.32, HY.rand(-1, 1)).normalize(); HY.emit('thunder'); }
    Sky.lightning = Math.max(0, Sky.lightning - dt * 1.7); const L = Sky.lightning; u.uFlash.value = L * (0.55 + 0.45 * Math.sin(L * 43)) * (HY.save.opt.flash ? 1 : 0.25);
    for (const l of Sky.pts) if (l.life > 0) { l.life -= Math.max(dt, 0.004); const k = Math.max(0, l.life / l.max); l.intensity = l.peak * k * k; }
  };
  let R0 = 0, H0 = 0; Sky.jump = () => { HY.uniforms.uHell.value = Sky.hell; HY.uniforms.uNight.value = Sky.hell ? 0 : Sky.night; }; // no slow fade when we arrive somewhere else
  // borrow a real light for an explosion or muzzle flash
  Sky.light = (x, y, z, color, power, life, dist = 34) => { const P = Sky.pts; if (!P.length) return; let b = P[0]; for (const l of P) if (l.life < b.life) b = l; b.position.set(x, y, z); b.color.set(color); b.peak = b.intensity = power; b.life = b.max = life; b.distance = dist; };
})();
