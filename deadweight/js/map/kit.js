// Tools to build maps with: one material for everything that stands, ground that mixes several surfaces, water-like reflections on
// wet floors, one big sun shadow for all that does not move, and lamps.
'use strict';
(() => {
  const DW = globalThis.DW, T = globalThis.THREE, { V, Q, gfx: G, phys: P, shape: S, surface: SF, clamp, lerp, smooth, rand } = DW, { Geo } = S, { sin, cos, abs, min, max, hypot, PI, floor } = Math, TAU = PI * 2;
  const K = (DW.mapkit = { lamps: [], fires: [], group: null });
  const GLUE = (on, k, o) => { const s = on.indexOf(k); if (s < 0) throw new Error('no ' + k); return on.replace(k, o); };

  // ---- the material ---- two colours per point: on the raised parts of the surface (aA, with roughness) and in its gaps (aB, with metal share)
  const U = (K.u = { uSurf: { value: null }, uSize: { value: new Float32Array(SF.size) }, uCover: { value: new Float32Array(4) }, uCovR: { value: new Float32Array([0.45, 0.75, 0.9, 1]) }, uWet: { value: new Float32Array([0, 0, 0, 0]) }, uPieces: { value: null }, uMir: { value: null }, uMirM: { value: new Float32Array(16) }, uMirK: { value: new Float32Array([0, 0, 0, 0]) }, uPlan: { value: null }, uMix: { value: null }, uArea: { value: new Float32Array(4) }, uGA: { value: new Float32Array(16) }, uGB: { value: new Float32Array(16) }, uGL: { value: new Float32Array(4) }, uGW: { value: new Float32Array(4) } });
  const NOISE = `float kh(vec3 p) { p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); } float kn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(kh(i), kh(i + vec3(1., 0., 0.)), f.x), mix(kh(i + vec3(0., 1., 0.)), kh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(kh(i + vec3(0., 0., 1.)), kh(i + vec3(1., 0., 1.)), f.x), mix(kh(i + vec3(0., 1., 1.)), kh(i + vec3(1.)), f.x), f.y), f.z); }`;
  const PV = `attribute float aPiece; uniform highp sampler2D uPieces; varying vec4 vPx; vec3 pq(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); } vec4 pA, pB; void piece() { int n = int(aPiece + .5); ivec2 c = ivec2((n % 128) * 3, n / 128); pA = texelFetch(uPieces, c, 0); pB = texelFetch(uPieces, c + ivec2(1, 0), 0); vPx = texelFetch(uPieces, c + ivec2(2, 0), 0); }`;
  const VERT = `attribute vec2 aUV; attribute vec4 aA, aB, aT; varying vec2 vUV; varying vec4 vA, vB; flat varying vec4 vT; varying vec3 vWN;\n#ifdef DW_PIECES\n${PV}\n#endif\n`;
  const FRAG = `uniform mediump sampler2DArray uSurf; uniform float uSize[${SF.list.length}]; uniform vec4 uCover, uCovR, uWet; varying vec2 vUV; varying vec4 vA, vB; flat varying vec4 vT; varying vec3 vWN;
    #ifdef DW_PIECES
      varying vec4 vPx;
    #endif
    #ifdef DW_GROUND
      uniform sampler2D uPlan, uMix; uniform vec4 uArea, uGA[4], uGB[4]; uniform float uGL[4], uGW[4];
    #endif
    #ifdef DW_MIRROR
      uniform sampler2D uMir; uniform mat4 uMirM; uniform vec4 uMirK;
    #endif
    ${NOISE} float kR, kM, kPud = 0.; vec3 kE = vec3(0.), kNm = vec3(0., 0., 1.); vec2 kUV; float kFlat = 1.; float khh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // drops that hit a puddle
    vec2 rings(vec2 p, float t) { vec2 s = vec2(0.); for (int i = 0; i < 3; i++) { float fi = float(i); vec2 q = p * (2.6 + fi * .7) + fi * 7.7, c = floor(q), f = fract(q) - .5; float k = khh(c + fi * 3.1), a = fract(t * 1.1 + k), w = khh(c + floor(t * 1.1 + k) * 1.7 + fi); vec2 o = f - (vec2(w, fract(w * 17.)) - .5) * .5; float d = length(o), r = a * .45; s += (d > .001 ? o / d : vec2(0.)) * sin((d - r) * 70.) * smoothstep(.06, .0, abs(d - r)) * (1. - a) * (1. - a); } return s; }`;
  const COLOR = `vec3 wn = normalize(vWN), wp = vFogW; float ma = kn(wp * .19 + 3.), mb = kn(wp * 1.07 + 7.), mc = kn(wp * vec3(5.3, 4.1, 5.3)); vec3 base; kUV = vUV; float hgt;
    #ifdef DW_GROUND
      kUV = wp.xz; vec2 av = (wp.xz - uArea.xy) * uArea.zw; vec3 w3 = texture2D(uMix, av).rgb; vec4 w = vec4(max(0., 1. - w3.r - w3.g - w3.b), w3); w += (vec4(ma, mb, 1. - ma, 1. - mb) - .5) * .5 * smoothstep(.0, .2, w) * smoothstep(1., .8, w); vec2 dx = dFdx(kUV), dy = dFdy(kUV); vec4 tx[4]; vec4 hw = vec4(0.);
      for (int i = 0; i < 4; i++) { if (w[i] > .02) { int L = int(uGL[i] + .5); float z = uSize[L] * uGW[i]; tx[i] = textureGrad(uSurf, vec3(kUV * z, float(L)), dx * z, dy * z); hw[i] = w[i] * (.35 + tx[i].a); } else tx[i] = vec4(.5, .5, .5, .5); }
      float mw = max(max(hw.x, hw.y), max(hw.z, hw.w)); hw = max(hw - mw + .22, vec4(0.)); hw /= dot(hw, vec4(1.)); base = vec3(0.); kR = 0.; kM = 0.; hgt = 0.; vec2 sl = vec2(0.);
      for (int i = 0; i < 4; i++) { float h = tx[i].a; base += hw[i] * mix(uGB[i].rgb, uGA[i].rgb, smoothstep(.12, .55, h)) * tx[i].b * 2.; kR += hw[i] * clamp(uGA[i].a + (.5 - h) * .2, .04, 1.); hgt += hw[i] * h; sl += hw[i] * (tx[i].xy * 2. - 1.); } kNm = vec3(sl, 1.); base *= .74 + .5 * mix(ma, mb, .35);
      vec4 pl = texture2D(uPlan, av); float pk = pl.a * smoothstep(.1, .45, hgt + (mc - .3) * .8 + pl.a * .4); base = mix(base, pl.rgb * (.8 + .4 * mb), pk); kR = mix(kR, .62, pk * .6);
    #else
      int L = int(vT.x + .5);
      if (L == 40) { // a house front full of windows; aT.y: share that is lit, aT.z: number of the house
        vec2 cs = vec2(1.5 + 1.3 * fract(vT.z * .37), 3.1), q = vUV / cs, c = floor(q), f = fract(q); float r = khh(c + vT.z * 3.7), r2 = khh(c * 1.7 + vT.z), wd = .2 + .12 * fract(vT.z * .61); vec2 e = smoothstep(vec2(.0), fwidth(q) * 1.2 + .01, vec2(.5 - wd * .5, .32) - abs(f - vec2(.5, .52))); float win = e.x * e.y; vec2 bar = abs(f - .5); float fr = smoothstep(.0, .012, abs(f.x - .5) - .008); win *= mix(1., fr, step(.5, fract(vT.z * .77)));
        float lit = step(1. - vT.y / 255., r) * (.35 + .65 * r2); float cu = smoothstep(.2, .8, f.y + (r2 - .5) * .8); vec3 tone = mix(vB.rgb, vec3(1., .78, .5), step(.45, r2)); tone = mix(tone, vec3(.62, .8, 1.), step(.86, khh(c + 9.))); vec4 t = texture(uSurf, vec3(vUV * uSize[${SF.id.concrete}], float(${SF.id.concrete}))); base = mix(vA.rgb * t.b * 2. * (.75 + .5 * ma), vec3(.012, .016, .022), win); kR = mix(.85, .12, win); kM = 0.; hgt = t.a; kNm = vec3((t.xy * 2. - 1.) * (1. - win), 1.); kE = tone * win * lit * (.35 + .65 * cu) * (.7 + .6 * kn(vec3(vUV * 2.3, vT.z))) * 1.5;
      } else {
        vec4 t = texture(uSurf, vec3(vUV * uSize[L], float(L))); hgt = t.a; base = mix(vB.rgb, vA.rgb, smoothstep(.12, .5, t.a)) * t.b * 2. * (.78 + .44 * mix(ma, mb, .4)); kR = clamp(vA.a + (.5 - t.a) * .22, .04, 1.); kM = vB.a; kNm = vec3(t.xy * 2. - 1., 1.);
        float gr = vT.z / 255.; if (gr > 0.) { float g = gr * (.45 + .75 * kn(vec3(wp.x * 2.1, wp.y * .5, wp.z * 2.1))); base *= 1. - min(.85, g); kR = mix(kR, .95, g); } kE = vA.rgb * vT.y / 255. * 24.; }
    #endif
    #ifdef DW_PIECES
      if (vPx.x > 0.) { float c = smoothstep(.0, .5, vPx.x - mc * .5); base = mix(base, vec3(.012, .011, .01), c * .94); kR = mix(kR, .95, c); kM *= 1. - c; } kE *= 1. - vPx.w; kE += vec3(1., .22, .03) * vPx.z * smoothstep(.66, .9, mc * .6 + mb * .55) * 2.2;
    #endif
    float cv = 0.;
    #ifndef DW_GROUND
      cv = uCover.a * (vT.w / 255.) * smoothstep(uCovR.x, uCovR.y, wn.y + (mb - .5) * .55 + (hgt - .5) * .25); base = mix(base, uCover.rgb * (.82 + .3 * mb), cv); kR = mix(kR, uCovR.z, cv); kM *= 1. - cv; kFlat = 1. - cv * .75; kE *= 1. - cv;
    #endif
    if (uWet.x > 0. && abs(vT.w - 1.) > .5) { float up = smoothstep(.55, .95, wn.y); base *= 1. - uWet.x * (.28 + .2 * up); kR = mix(kR, .24, uWet.x * (.4 + .45 * up)); kPud = up * uWet.y * smoothstep(.5, .6, kn(wp * vec3(.31, 0., .31) + 5.) * .62 + kn(wp * vec3(1.3, 0., 1.3)) * .24 + (1. - hgt) * .2); kPud *= smoothstep(95., 50., length(wp.xz)); base *= 1. - kPud * .55; kR = mix(kR, .035, kPud); kFlat *= 1. - kPud * .96; }
    diffuseColor.rgb = base;`;
  const NORMAL = `#ifdef DW_DETAIL
      { vec3 mn = vec3(kNm.xy * kFlat, 1.); if (kPud > .01 && uWet.z > 0.) mn.xy += rings(wp.xz, gT.x) * kPud * uWet.z * .5; vec3 e0 = dFdx(-vViewPosition), e1 = dFdy(-vViewPosition); vec2 s0 = dFdx(kUV), s1 = dFdy(kUV); vec3 p1 = cross(e1, normal), p0 = cross(normal, e0), tt = p1 * s0.x + p0 * s1.x, bb = p1 * s0.y + p0 * s1.y; float iv = max(dot(tt, tt), dot(bb, bb)); if (iv > 0.) { float k = inversesqrt(iv); normal = normalize(tt * (mn.x * k) + bb * (mn.y * k) + normal * max(mn.z, .25)); } }
    #endif`;
  const OUT = `outgoingLight += kE;
    #ifdef DW_MIRROR
      if (wn.y > .97) { vec4 mp = uMirM * vec4(wp, 1.); vec3 vn = normalize(normal), vv = normalize(vViewPosition); vec2 off = (vn - (viewMatrix * vec4(0., 1., 0., 0.)).xyz).xy * .16; vec2 mu = mp.xy / mp.w * .5 + .5 + off; float fr = .04 + .96 * pow(1. - clamp(dot(vn, vv), 0., 1.), 5.); float sm = clamp(1. - kR * 1.15, 0., 1.); vec3 mr = textureLod(uMir, mu, .7 + kR * 6.5).rgb; outgoingLight += mr * uMirK.x * mix(sm * sm * (.06 + fr), .1 + fr, kPud); }
    #endif
    `;
  K.mat = (o = {}) => {
    const m = new T.MeshStandardMaterial({ side: o.two ? T.DoubleSide : T.FrontSide }); m.defines = { ...(m.defines || {}), DW_FAR: 1 }; if (G.q.detail) m.defines.DW_DETAIL = 1; for (const k of ['pieces', 'ground', 'mirror']) if (o[k]) m.defines['DW_' + k.toUpperCase()] = 1;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, G.far, U, o.u || {}); let v = s.vertexShader, f = s.fragmentShader;
      v = GLUE(v, '#include <common>', '#include <common>\n' + VERT); v = GLUE(v, '#include <beginnormal_vertex>', `vec3 objectNormal = normal;\n#ifdef DW_PIECES\n piece(); if (pA.w > .5) objectNormal = pq(pB, objectNormal);\n#endif\n vUV = aUV; vA = vec4(pow(aA.rgb, vec3(2.2)), aA.a); vB = vec4(pow(aB.rgb, vec3(2.2)), aB.a); vT = aT; vWN = objectNormal;`);
      v = GLUE(v, '#include <begin_vertex>', `vec3 transformed = position;\n#ifdef DW_PIECES\n if (pA.w > .5) transformed = pA.w > 1.5 ? vec3(0., -900., 0.) : pq(pB, position * vPx.y) + pA.xyz;\n#endif`); v = GLUE(v, '#include <fog_vertex>', '#ifdef USE_FOG\n vFogW = transformed;\n#endif'); s.vertexShader = v;
      f = GLUE(f, '#include <common>', '#include <common>\n'); f = GLUE(f, '#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + FRAG); f = GLUE(f, '#include <color_fragment>', COLOR); f = GLUE(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = kR;'); f = GLUE(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = kM;'); f = GLUE(f, '#include <normal_fragment_maps>', NORMAL); f = GLUE(f, '#include <opaque_fragment>', OUT + '\n#include <opaque_fragment>'); s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'map' + JSON.stringify(m.defines); return m;
  };

  // ---- collecting shapes ----
  const col = (c) => (Array.isArray(c) ? c.map((x) => clamp(Math.round(x * 255), 0, 255)) : [(c >> 16) & 255, (c >> 8) & 255, c & 255]);
  class Batch {
    constructor(pieces) { this.n = 0; this.P = []; this.N = []; this.U = []; this.A = []; this.B = []; this.T = []; this.K = pieces ? [] : null; this.I = []; }
    // o: { tex, a, b, r rough, m metal, e glow, cover 0..1, dry: under a roof, rain and puddles leave it alone, grime: [height where it is clean, strength] or number, uv(p, n) -> [u, v], turn, crease, size (bigger = larger pattern) }; at: { p, q, s }
    add(g, o = {}, at, piece = 0) {
      if (!g.n) g.finish(o.crease || 35); const { p, n, i } = g, L = o.layer !== undefined ? o.layer : SF.id[o.tex || 'plain'], a = col(o.a === undefined ? 0x888888 : o.a), b = col(o.b === undefined ? a.map((x) => (x / 255) * 0.5) : o.b), ro = Math.round((o.r === undefined ? 0.85 : o.r) * 255), me = Math.round((o.m || 0) * 255), e = Math.round(clamp((o.e || 0) / 24, 0, 1) * 255), co = o.dry ? 1 : Math.round((o.cover === undefined ? 1 : o.cover) * 255), zoom = 1 / (o.size || 1), ox = o.shift === undefined ? 0 : o.shift, seen = new Map(), gr = o.grime, P0 = at && at.p, q = at && at.q, s = (at && at.s) || 1, w = [0, 0, 0], m = [0, 0, 0];
      for (let f = 0; f < i.length; f += 3) {
        const A = i[f] * 3, B = i[f + 1] * 3, C = i[f + 2] * 3; let ax = 1; if (!o.uv) { const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], X = abs(uy * vz - uz * vy), Y = abs(uz * vx - ux * vz), Z = abs(ux * vy - uy * vx); ax = Y >= X && Y >= Z ? 1 : X >= Z ? 0 : 2; }
        for (let c = 0; c < 3; c++) {
          const v = i[f + c], key = v * 3 + ax; let k = seen.get(key); if (k === undefined) {
            k = this.n++; seen.set(key, k); const j = v * 3; w[0] = p[j] * s; w[1] = p[j + 1] * s; w[2] = p[j + 2] * s; m[0] = n[j]; m[1] = n[j + 1]; m[2] = n[j + 2]; let uv = o.uv ? o.uv([p[j], p[j + 1], p[j + 2]], m) : ax === 1 ? [w[0], w[2]] : ax === 0 ? [w[2], w[1]] : [w[0], w[1]]; if (o.turn) uv = [uv[1], uv[0]];
            if (q) { Q.rot(w, q, w); Q.rot(m, q, m); } if (P0) { w[0] += P0[0]; w[1] += P0[1]; w[2] += P0[2]; } this.P.push(w[0], w[1], w[2]); this.N.push(m[0] * 127, m[1] * 127, m[2] * 127, 0); this.U.push(uv[0] * zoom + ox, uv[1] * zoom + ox * 0.37); this.A.push(a[0], a[1], a[2], ro); this.B.push(b[0], b[1], b[2], me); const gg = gr === undefined ? 0 : typeof gr === 'number' ? gr : gr[1] * clamp(1 - (w[1] - (gr[2] || 0)) / gr[0], 0, 1); this.T.push(L, o.lit === undefined ? e : Math.round(o.lit * 255), o.num === undefined ? Math.round(gg * 255) : o.num, co); if (this.K) this.K.push(piece);
          } this.I.push(k);
        }
      }
      return this;
    }
    geo() { const g = new T.BufferGeometry(), A = (n, a, s, norm) => g.setAttribute(n, new T.BufferAttribute(a, s, !!norm)); A('position', Float32Array.from(this.P), 3); A('normal', Int8Array.from(this.N), 4, true); A('aUV', Float32Array.from(this.U), 2); A('aA', Uint8Array.from(this.A), 4, true); A('aB', Uint8Array.from(this.B), 4, true); A('aT', Uint8Array.from(this.T), 4); if (this.K) A('aPiece', Float32Array.from(this.K), 1); g.setIndex(new T.BufferAttribute(this.n < 65536 ? Uint16Array.from(this.I) : Uint32Array.from(this.I), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5); return g; }
  }
  K.Batch = Batch;

  // ---- ground ---- o: { h(x, z), half: [x, z], cell, layers: [{ tex, a, b, r, size }], mix(g), plan(g), area: metres covered by the painted pictures, px }
  const sheet = (px, area, bg, draw) => { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, px, px); } const k = px / area; g.setTransform(k, 0, 0, k, px / 2, px / 2); if (draw) draw(g); return c; };
  const canvasTex = (c, srgb) => { const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.anisotropy = G.q.detail ? 8 : 2; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  K.canvasTex = canvasTex; K.sheet = sheet;
  const lines = (half, cell, far) => { const a = []; for (let x = -half; x <= half + 1e-6; x += cell) a.push(x); let s = cell, x = half; const out = []; while (x < far) { s *= 1.34; x = min(far, x + s); out.push(x); } return [...out.map((v) => -v).reverse(), ...a, ...out]; };
  K.ground = (o) => {
    const c = o.cell || 1, X = lines(o.half[0], c, o.far || 420), Z = lines(o.half[1], c, o.far || 420), nx = X.length, nz = Z.length, pos = new Float32Array(nx * nz * 3), nor = new Int8Array(nx * nz * 4), I = [], h = o.h || (() => 0), E = 0.25;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = X[i], z = Z[j], y = h(x, z), a = h(x + E, z) - h(x - E, z), b = h(x, z + E) - h(x, z - E), l = hypot(a, b, 2 * E); pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; nor[k * 4] = (-a / l) * 127; nor[k * 4 + 1] = ((2 * E) / l) * 127; nor[k * 4 + 2] = (-b / l) * 127; }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (o.hole && o.hole((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) continue; const a = j * nx + i; I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); const n = nx * nz; g.setAttribute('aUV', new T.BufferAttribute(new Float32Array(n * 2), 2)); for (const k of ['aA', 'aB', 'aT']) g.setAttribute(k, new T.BufferAttribute(new Uint8Array(n * 4), 4, k !== 'aT')); g.setIndex(new T.BufferAttribute(n < 65536 ? Uint16Array.from(I) : Uint32Array.from(I), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const area = o.area || 2 * max(o.half[0], o.half[1]), px = o.px || (G.q.detail ? 2048 : 1024), u = { uMix: { value: canvasTex(sheet(o.mixPx || 1024, area, '#000', o.mix)) }, uPlan: { value: canvasTex(sheet(px, area, null, o.plan), true) }, uArea: { value: new Float32Array([-area / 2, -area / 2, 1 / area, 1 / area]) }, uGA: { value: new Float32Array(16) }, uGB: { value: new Float32Array(16) }, uGL: { value: new Float32Array(4) }, uGW: { value: new Float32Array(4) } };
    for (let i = 0; i < 4; i++) { const l = o.layers[min(i, o.layers.length - 1)], A = col(l.a), B = col(l.b === undefined ? A.map((x) => (x / 255) * 0.55) : l.b), lin = (x) => Math.pow(x / 255, 2.2); u.uGA.value.set([lin(A[0]), lin(A[1]), lin(A[2]), l.r === undefined ? 0.92 : l.r], i * 4); u.uGB.value.set([lin(B[0]), lin(B[1]), lin(B[2]), 1], i * 4); u.uGL.value[i] = SF.id[l.tex]; u.uGW.value[i] = 1 / (l.size || 1); }
    const m = new T.Mesh(g, K.mat({ ground: true, mirror: !!o.mirror && G.q.mirror > 0, u })); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.tex = [u.uMix.value, u.uPlan.value]; m.userData.noMirror = !!o.mirror; K.put(m, { ground: true }); return m;
  };
  // the same hills for feet: only where fighters can get to
  K.hills = (h, half, c, o = {}) => { const nx = Math.round((half[0] * 2) / c) + 1, nz = Math.round((half[1] * 2) / c) + 1, a = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = h(-half[0] + i * c, -half[1] + j * c); return () => P.field(a, nx, nz, c, -half[0], -half[1], { fric: 0.85, ...o }); };

  // ---- what belongs to the map that is shown ----
  K.meshes = [];
  K.put = (m, o = {}) => { if (!K.group) { K.group = new T.Group(); G.scene.add(K.group); } m.frustumCulled = false; K.group.add(m); K.meshes.push(m); if (o.sun) K.sunMeshes.push(o.sun === true ? m : o.sun); return m; };
  K.sunMeshes = []; K.tints = []; // panes of coloured glass: meshes with userData.tint, the material that shows the sun's colour behind them
  K.clear = () => { for (const m of K.meshes) { K.group.remove(m); m.geometry.dispose(); for (const x of [].concat(m.material)) x.dispose(); for (const t of m.userData.tex || []) t.dispose(); } K.meshes.length = 0; K.sunMeshes.length = 0; K.tints.length = 0; K.lamps.length = 0; K.fires.length = 0; K.tick.length = 0; G.shared.gLampN.value[0] = 0; U.uWet.value.fill(0); U.uCover.value.fill(0); K.mirror = null; };
  K.tick = []; // f(time, dt) for everything that moves by itself

  // ---- the big sun shadow ---- drawn again only when something has broken
  const M4 = new T.Matrix4(), dir = new T.Vector3(), sunCam = new T.OrthographicCamera(); let sunRT = null, tintRT = null, sunScene = null, sunMat = null, sunMatP = null; K.sunDirty = true;
  const sunMats = () => { const f = 'void main(){ gl_FragColor = vec4(1.); }'; sunMat = new T.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: f, side: T.DoubleSide, colorWrite: false }); sunMatP = new T.ShaderMaterial({ vertexShader: PV + ' void main(){ piece(); gl_Position = pA.w > .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: f, side: T.DoubleSide, colorWrite: false, uniforms: { uPieces: U.uPieces } }); };
  K.sunShadow = (o = {}) => {
    const n = G.q.sun || 2048, R = o.r || K.sunR || 55, c = o.c || K.sunAt || [0, 0, 0], k = G.shared, s = k.gSun.value; if (!sunMat) sunMats(); if (!sunRT || sunRT.width !== n) { if (sunRT) { sunRT.depthTexture.dispose(); sunRT.dispose(); } const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; sunRT = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, type: T.UnsignedByteType, depthTexture: d, depthBuffer: true, generateMipmaps: false }); G.farT.value = d; }
    if (!sunScene) sunScene = new T.Scene(); while (sunScene.children.length) sunScene.remove(sunScene.children[0]); for (const m of K.sunMeshes) { const p = new T.Mesh(m.geometry, m.userData.sunMat || (m.userData.pieces ? sunMatP : sunMat)); p.frustumCulled = false; p.matrixAutoUpdate = false; p.onBeforeRender = m.userData.sunBefore || (() => {}); sunScene.add(p); }
    dir.set(s[0], s[1], s[2]); sunCam.left = -R; sunCam.right = R; sunCam.top = R; sunCam.bottom = -R; sunCam.near = 1; sunCam.far = 400; sunCam.position.set(c[0], c[1], c[2]).addScaledVector(dir, 200); sunCam.up.set(0, abs(s[1]) > 0.98 ? 0 : 1, abs(s[1]) > 0.98 ? 1 : 0); sunCam.lookAt(c[0], c[1], c[2]); sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld(); M4.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); k.gFarM.value.set(M4.elements); k.gFarK.value.set([K.tints.length ? 2 : 1, (2.2 * R * 2) / n, (K.sunBias || 0.24) / 399, 1.35 / n]);
    const r = G.r, was = r.getRenderTarget(), au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(sunRT); r.clear(true, true, false); r.render(sunScene, sunCam); if (K.tints.length) { if (!tintRT) { tintRT = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: false }); G.tintT.value = tintRT.texture; } while (sunScene.children.length) sunScene.remove(sunScene.children[0]); for (const m of K.tints) { const p = new T.Mesh(m.geometry, m.userData.tint); p.frustumCulled = false; p.matrixAutoUpdate = false; sunScene.add(p); } r.setRenderTarget(tintRT); r.setClearColor(0xffffff, 1); r.clear(true, false, false); r.render(sunScene, sunCam); r.setClearColor(0x000000, 1); } r.setRenderTarget(was); r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; K.sunDirty = false;
  };

  // ---- wet and polished floors ---- the world once more, upside down, in a small picture
  const mc = new T.PerspectiveCamera(), flip = new T.Matrix4().makeScale(1, -1, 1), plane = new T.Vector4(), q4 = new T.Vector4(), cp = new T.Plane(); let mirRT = null;
  const mirror = () => {
    const o = K.mirror, k = G.q.mirror; U.uMirK.value[0] = 0; if (!o || !k || !G.main) return; const w = Math.max(64, floor(G.main.width * k)), h = Math.max(64, floor(G.main.height * k)); if (!mirRT || mirRT.width !== w || mirRT.height !== h) { if (mirRT) mirRT.dispose(); mirRT = new T.WebGLRenderTarget(w, h, { type: G.half, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); U.uMir.value = mirRT.texture; } const cam = G.cam, y = o.y || 0; if (cam.position.y < y + 0.05) return;
    cam.updateMatrixWorld(); mc.copy(cam, false); mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false; flip.makeScale(1, -1, 1); flip.elements[13] = 2 * y; mc.matrixWorld.multiplyMatrices(flip, cam.matrixWorld); const e = mc.matrixWorld.elements; // a mirrored picture would turn every surface inside out, so the picture itself is turned back left to right
    e[0] = -e[0]; e[1] = -e[1]; e[2] = -e[2]; mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); mc.projectionMatrix.copy(cam.projectionMatrix); cp.normal.set(0, 1, 0); cp.constant = -y - 0.01; cp.applyMatrix4(mc.matrixWorldInverse); plane.set(cp.normal.x, cp.normal.y, cp.normal.z, cp.constant); const p = mc.projectionMatrix.elements; q4.x = (Math.sign(plane.x) + p[8]) / p[0]; q4.y = (Math.sign(plane.y) + p[9]) / p[5]; q4.z = -1; q4.w = (1 + p[10]) / p[14]; plane.multiplyScalar(2 / plane.dot(q4)); p[2] = plane.x; p[6] = plane.y; p[10] = plane.z + 1; p[14] = plane.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    M4.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse); U.uMirM.value.set(M4.elements); const r = G.r, hide = []; for (const m of K.meshes) if (m.userData.noMirror && m.visible) { m.visible = false; hide.push(m); } const su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(mirRT); r.setClearColor(0, 1); r.clear(true, true, false); r.render(G.scene, mc); r.shadowMap.autoUpdate = su; for (const m of hide) m.visible = true; U.uMirK.value[0] = o.k || 0.8;
  };

  // ---- lamps ---- o: { p, c: [r, g, b], k: strength, r: reach, down: shines downward only, flick: how restless }
  K.lamp = (o) => { const l = { c: [1, 0.8, 0.55], k: 1, r: 12, down: false, flick: 0, on: 1, ...o }; K.lamps.push(l); return l; };
  const order = []; const shine = (time, dt) => {
    const LP = G.shared.gLampP.value, LC = G.shared.gLampC.value, t = DW.cam ? DW.cam.now.to : [0, 0, 0]; order.length = 0; for (const l of K.lamps) { l.now = l.now === undefined ? l.on : l.now + (l.on - l.now) * min(1, dt * 14); if (l.now > 0.01) { l.d = hypot(l.p[0] - t[0], l.p[2] - t[2]) - l.r; order.push(l); } } if (order.length > 12) order.sort((a, b) => a.d - b.d); const n = min(12, order.length), edge = order.length > 12 ? order[12].d : 1e9;
    for (let i = 0; i < n; i++) { const l = order[i], f = l.flick ? 1 - l.flick * (0.5 + 0.5 * sin(time * 11 + i * 7) * sin(time * 17.3 + i * 3)) * (0.6 + 0.4 * sin(time * 5.1 + i)) : 1, k = l.k * l.now * f * clamp((edge - l.d) / 3, 0, 1); LP[i * 4] = l.p[0]; LP[i * 4 + 1] = l.p[1]; LP[i * 4 + 2] = l.p[2]; LP[i * 4 + 3] = l.r; LC[i * 4] = l.c[0] * k; LC[i * 4 + 1] = l.c[1] * k; LC[i * 4 + 2] = l.c[2] * k; LC[i * 4 + 3] = l.down ? 1 : 0; } G.shared.gLampN.value[0] = n;
  };
  let wait = 0; G.before = (time, dt) => { shine(time, dt); for (const f of K.tick) f(time, dt); wait -= dt; if (!G.farT.value || (K.meshes.length && K.sunDirty && (wait <= 0 || K.sunNew))) { K.sunShadow(); K.sunNew = false; wait = 0.12; } if (!K.meshes.length) G.shared.gFarK.value[0] = 0; mirror(); };
  K.cover = (c, k, from = 0.45, to = 0.75, rough = 0.92) => { const a = col(c); U.uCover.value.set([...a.map((x) => Math.pow(x / 255, 2.2)), k]); U.uCovR.value.set([from, to, rough, 0]); };
  K.wet = (k, puddles, rain) => U.uWet.value.set([k, puddles, rain, 0]);
  void V, Q, lerp, smooth, rand, TAU, cos;
})();
