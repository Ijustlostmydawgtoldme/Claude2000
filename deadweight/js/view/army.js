// Draws all fighters. Every kind of fighter is one geometry that is drawn many times; where each body part is comes from a data texture, one
// row per fighter: 20 parts x 3 texels, 8 wounds, 4 texels with colours and states.
'use strict';
(() => {
  const DW = globalThis.DW, T = globalThis.THREE, { gfx: G, body, rig, V, Q, clamp } = DW, { NP, P, part: PI_, org: ORG } = body, W = 72, H = 192;
  const A = (DW.army = { W, H, data: new Float32Array(W * H * 4), list: new Set(), free: [], types: new Map(), group: new T.Group() }); for (let i = H - 1; i >= 0; i--) A.free.push(i);
  A.group.matrixAutoUpdate = false; const noiseSeed = (x, y) => DW.h2(x | 0, y | 0);

  // ---- fine patterns ---- one layer per material: normal (rg), brightness (b), roughness (a)
  const SCALE = [1, 24, 8, 3.2, 6, 9, 13, 3, 2.6, 8, 5, 5];
  A.patterns = () => {
    const n = 128, L = 12, out = new Uint8Array(n * n * L * 4), pn = (x, y, p, s) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => noiseSeed((a % p) + s * 131, (b % p) + s * 57); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }, an = (x, y, px, py, s) => { x = ((x % px) + px) % px; y = ((y % py) + py) % py; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => noiseSeed((a % px) + s * 131, (b % py) + s * 57); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const fb = (x, y, p, s, o = 4) => { let a = 0.5, r = 0; for (let k = 0; k < o; k++) { r += a * pn(x * p, y * p, p, s + k); p *= 2; a *= 0.5; } return r; }, cell = (x, y, p, s) => { let a = 9, b = 9; x *= p; y *= p; const i = Math.floor(x), j = Math.floor(y); for (let m = -1; m < 2; m++) for (let q = -1; q < 2; q++) { const ci = (i + m + p) % p, cj = (j + q + p) % p, d = Math.hypot(i + m + noiseSeed(ci + s * 77, cj) - x, j + q + noiseSeed(cj + s * 31, ci + 9) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
    // each returns [height, brightness, roughness offset]
    const F = [() => [0, 1, 0],
      (x, y) => { const k = 14, i = Math.floor(x * k), j = Math.floor(y * k), a = Math.abs(Math.sin(Math.PI * x * k)), b = Math.abs(Math.sin(Math.PI * y * k)), o = (i + j) & 1, h = o ? a * 0.7 + b * 0.3 * (1 - a) : b * 0.7 + a * 0.3 * (1 - b); return [h * 0.9, 0.82 + 0.22 * h + 0.1 * (fb(x, y, 4, 1) - 0.5), 0]; },
      (x, y) => { const [a, b] = cell(x, y, 12, 2), c = Math.min(1, (b - a) * 2.6), f = fb(x, y, 3, 3); return [c * 0.35 + f * 0.7, 0.86 + 0.07 * c + 0.3 * (f - 0.45), 0.1 * (0.5 - c)]; },
      (x, y) => { const s = an(x * 5, y * 118, 5, 118, 4), f = fb(x, y, 3, 6), g = fb(x, y, 7, 26); return [f * 0.9 + s * 0.05, 0.88 + 0.18 * f + 0.05 * s, 0.42 * (g - 0.42) + 0.06 * (s - 0.5)]; },
      (x, y) => { const f = fb(x, y, 5, 7, 5), d = pn(x * 60, y * 60, 60, 8), g = an(x * 8, y * 34, 8, 34, 9); return [f * 0.9 + d * 0.12 + g * 0.16, 0.86 + 0.26 * f, 0.18 * (f - 0.45)]; },
      (x, y) => { const c = pn(x * 9, y * 2, 9 * 1, 10) * 0, a = an(x * 54 + c, y * 3, 54, 3, 11), b = an(x * 20, y * 2, 20, 2, 12); return [a * 0.9 + b * 0.8, 0.62 + 0.4 * a + 0.28 * b, 0.2 * (0.5 - a)]; },
      (x, y) => { const k = 9, r = Math.floor(y * k * 1.5), u = x * k + (r & 1) * 0.5, v = y * k * 1.5, fx = u - Math.floor(u) - 0.5, fy = (v - Math.floor(v) - 0.5) / 1.5 * 1.0, d = Math.abs(Math.hypot(fx, fy * 1.15) - 0.3), e = Math.max(0, 1 - d * 9); return [e, 0.35 + 0.75 * e, 0.1 - 0.2 * e]; },
      (x, y) => { const w = fb(x, y, 2, 14) * 3, a = an(x * 30 + w, y * 2, 30, 2, 15), b = Math.abs(Math.sin((x * 6 + w) * Math.PI)); return [a * 0.6 + b * 0.3, 0.7 + 0.25 * a + 0.16 * b, 0.1 * (0.5 - a)]; },
      (x, y) => { const f = fb(x, y, 4, 16, 5), [a, b] = cell(x, y, 5, 17), c = Math.min(1, (b - a) * 9); return [f * 1.8 + c * 0.5, 0.64 + 0.5 * f + 0.14 * c, 0.12 * (f - 0.5)]; },
      (x, y) => { const a = an(x * 34 + 2 * pn(x * 8, y * 8, 8, 18), y * 7, 34, 7, 19), b = fb(x, y, 6, 20); return [a * 1.3 + b * 0.8, 0.5 + 0.55 * a + 0.3 * b, 0]; },
      (x, y) => { const f = fb(x, y, 4, 21), [a, b] = cell(x, y, 6, 22), v = Math.max(0, 1 - Math.abs(b - a) * 7); return [f * 0.9 + v * 0.5, 0.76 + 0.34 * f - v * 0.12, 0.2 * (f - 0.5)]; },
      (x, y) => { const f = fb(x, y, 5, 23, 5), g = an(x * 26, y * 3, 26, 3, 24), c = pn(x * 40, y * 40, 40, 25) > 0.9 ? 1 : 0; return [f * 0.9 + g * 0.3 - c * 0.35, 0.74 + 0.28 * f + 0.14 * g - c * 0.16, 0.08]; }];
    const h = new Float32Array(n * n), ST = [0, 0.8, 0.8, 0.22, 0.35, 0.8, 1.5, 0.6, 1.2, 1, 0.6, 0.6];
    for (let l = 0; l < L; l++) { const br = new Float32Array(n * n), ro = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = F[l](x / n, y / n); h[y * n + x] = r[0]; br[y * n + x] = r[1]; ro[y * n + x] = r[2]; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (l * n * n + y * n + x) * 4, dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * ST[l] * 2.2, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * ST[l] * 2.2, q = Math.hypot(dx, dy, 1); out[o] = (-dx / q * 0.5 + 0.5) * 255; out[o + 1] = (-dy / q * 0.5 + 0.5) * 255; out[o + 2] = clamp(br[y * n + x] * 128, 0, 255); out[o + 3] = clamp((ro[y * n + x] + 0.5) * 255, 0, 255); } }
    const t = new T.DataArrayTexture(out, n, n, L); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };

  // ---- shaders ----
  const VERT_HEAD = `uniform highp sampler2D uArmy; uniform vec3 uOrg[${NP}]; attribute float aRow; attribute vec4 aPart, aMorph, aMnor;
    vec4 row(int x, int r) { return texelFetch(uArmy, ivec2(x, r), 0); } vec3 qrot(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
    vec3 dwP, dwN, dwC, dwCN; vec4 dwFx; float dwSide; int dwRow;
    // skirts and coat tails: they hang from the hips, go where the legs go, and are pushed out of the legs that move under them
    vec3 dwO; void leg(int i, float len, float r) { vec4 a = row(i * 3, dwRow); if (a.w <= 0.) return; vec3 ax = qrot(row(i * 3 + 1, dwRow), vec3(0., -1., 0.)), d = dwP - a.xyz; float t = dot(d, ax); r *= a.w; if (t < -.04 * a.w || t > (len + .05) * a.w) return; d -= ax * t; vec3 n = dwO - ax * dot(dwO, ax); float l = length(n); if (l < .05) return; n /= l; float b = dot(d, n), q = b * b + r * r - dot(d, d); if (dot(d, d) >= r * r || q < 0.) return; dwP += n * (sqrt(q) - b); }
    vec3 follow(int th, int ca, float y, vec4 P0, vec4 P1, out vec3 tilt) { vec4 a = row(th * 3, dwRow), q = row(th * 3 + 1, dwRow), c = row(ca * 3, dwRow), k = row(ca * 3 + 1, dwRow); tilt = vec3(0.); if (a.w <= 0.) return vec3(0.); vec3 o = uOrg[th], m = uOrg[ca]; vec3 p = a.xyz + qrot(q, vec3(0., max(y, m.y) - o.y, 0.)) * a.w; if (y < m.y && c.w > 0.) p += qrot(k, vec3(0., y - m.y, 0.)) * a.w; vec3 up = qrot(P1, vec3(0., 1., 0.)); tilt = mix(qrot(q, vec3(0., 1., 0.)), c.w > 0. ? qrot(k, vec3(0., 1., 0.)) : up, smoothstep(m.y + .2, m.y - .2, y)) - up; return p - P0.xyz - qrot(P1, vec3(o.x, y, o.z) - uOrg[0]) * P0.w; }
    void skirt(vec3 p, int cut) { float f = smoothstep(.985, .74, p.y) * aMorph.y; if (f > 0.) { vec4 P0 = row(0, dwRow), P1 = row(1, dwRow); vec3 tl, tr, L = follow(${PI_.thighL}, ${PI_.calfL}, p.y, P0, P1, tl), R = follow(${PI_.thighR}, ${PI_.calfR}, p.y, P0, P1, tr); if (((cut >> ${PI_.thighL}) & 1) == 1) { L = R; tl = tr; } if (((cut >> ${PI_.thighR}) & 1) == 1) { R = L; tr = tl; } if (((cut >> ${PI_.thighL}) & 1) + ((cut >> ${PI_.thighR}) & 1) == 2) return; float s = smoothstep(-.11, .11, p.x); vec3 D = mix(R, L, s) * f, ow = qrot(P1, normalize(vec3(p.x, 0., p.z + .015))); float di = dot(D, ow); if (di < 0.) D -= ow * di * smoothstep(.7, .88, p.y); dwP += D; vec3 t = mix(tr, tl, s) * f; dwN = normalize(dwN - qrot(P1, vec3(0., 1., 0.)) * dot(dwN, t)); }
      dwO = qrot(row(1, dwRow), normalize(vec3(p.x, 0., p.z + .015))); float r = .1 + aMorph.x * .2; if (((cut >> ${PI_.thighL}) & 1) == 0) { leg(${PI_.thighL}, ${body.legU.toFixed(3)}, r); leg(${PI_.calfL}, ${body.legF.toFixed(3)}, r - .012); } if (((cut >> ${PI_.thighR}) & 1) == 0) { leg(${PI_.thighR}, ${body.legU.toFixed(3)}, r); leg(${PI_.calfR}, ${body.legF.toFixed(3)}, r - .012); } }
    void place() { dwRow = int(aRow + .5); int a = int(aPart.x + .5), b = int(aPart.y + .5); float w = aPart.z / 255.; vec4 m2 = row(70, dwRow); vec3 p = position, n = normal; if (aPart.w > .5 && aPart.w < 2.5) { float f = 1. - (aPart.w > 1.5 ? m2.z : m2.y); p += aMorph.xyz * .25 * f; n = normalize(n + aMnor.xyz * 2. * f); } dwC = p; dwCN = n; dwSide = 0.;
      vec4 A0 = row(a * 3, dwRow), A1 = row(a * 3 + 1, dwRow), A2 = row(a * 3 + 2, dwRow); vec3 l = p - uOrg[a]; l.y *= A2.x; dwP = A0.xyz + qrot(A1, l) * A0.w; dwN = qrot(A1, n); dwFx = vec4(0., A2.yzw);
      if (b != a) { int cut = int(m2.w + .5); bool off = ((cut >> b) & 1) == 1 || (a == 0 && (b == 13 || b == 16) && ((cut >> (b - 1)) & 1) == 1); if (off) { w = a == 0 ? 0. : step(.5, w); dwSide = w; } if (w > .002) { vec4 B0 = row(b * 3, dwRow), B1 = row(b * 3 + 1, dwRow), B2 = row(b * 3 + 2, dwRow); vec3 k = p - uOrg[b]; k.y *= B2.x; dwP = mix(dwP, B0.xyz + qrot(B1, k) * B0.w, w); dwN = normalize(mix(dwN, qrot(B1, n), w)); dwFx = mix(dwFx, vec4(0., B2.yzw), w); } }
      if (aPart.w > 2.5) skirt(p, int(m2.w + .5));
      if (A0.w <= 0.) dwP = vec3(0., -900., 0.); }
  `;
  const VERT_VARY = `attribute vec4 aCol, aSurf; attribute vec3 aDec; varying vec4 vCol, vSurf, vFx; varying vec3 vC, vCN, vDec; varying float vSide; flat varying vec4 vM0, vM1, vM3; flat varying float vSeed;`;
  const VERT_BODY = `place(); vec3 objectNormal = dwN;
    vCol = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vSurf = vec4(aSurf.rgb, aSurf.a * 255.); vC = dwC; vCN = dwCN; vDec = aDec; vSide = dwSide; vM0 = row(68, dwRow); vM1 = row(69, dwRow); vM3 = row(71, dwRow); vec4 M2 = row(70, dwRow); vSeed = fract(M2.x); int nw = int(M2.x); float bl = dwFx.y; for (int i = 0; i < nw; i++) { vec4 q = row(60 + i, dwRow); bl = max(bl, 1.15 * (1. - distance(dwC, q.xyz) / q.w)); } vFx = vec4(bl, dwFx.z, dwFx.w, 0.);`;
  const FRAG_HEAD = `uniform mediump sampler2DArray uPat; uniform float uPatS[12]; uniform sampler2D uDecT; uniform vec4 uDecG; uniform vec2 gTime; varying vec4 vCol, vSurf, vFx; varying vec3 vC, vCN, vDec; varying float vSide; flat varying vec4 vM0, vM1, vM3; flat varying float vSeed;
    float dwh(vec3 p) { p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); } float dwn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(dwh(i), dwh(i + vec3(1., 0., 0.)), f.x), mix(dwh(i + vec3(0., 1., 0.)), dwh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(dwh(i + vec3(0., 0., 1.)), dwh(i + vec3(1., 0., 1.)), f.x), mix(dwh(i + vec3(0., 1., 1.)), dwh(i + vec3(1.)), f.x), f.y), f.z); }
    vec4 dwPat; float dwR, dwM; vec3 dwE; vec2 dwUV;`;
  // vM0: team colour, flash. vM1: ice, char, dissolve, ghost. vM3: aura colour, aura strength
  const FRAG_COLOR = `if (vSide > .01 && vSide < .99) discard; vec3 q0 = vC + vSeed * 7.; if (vM1.z > 0.) { float d = dwn(q0 * 26.) * .65 + dwn(q0 * 9.) * .35; if (d < vM1.z * 1.05) discard; } if (vM1.w > 0.) { float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (d < vM1.w) discard; }
    vec3 base = mix(vCol.rgb, vCol.rgb * vM0.rgb, vCol.a); dwR = vSurf.x; dwM = vSurf.y; dwE = vCol.rgb * mix(vec3(1.), vM0.rgb, vCol.a) * vSurf.z * 12.; dwPat = vec4(.5, .5, .5, .5); dwUV = vec2(0.);
    #ifdef DW_DETAIL
      int pl = int(vSurf.w + .5); if (pl > 0) { vec3 an = abs(vCN); dwUV = (an.z >= an.x && an.z >= an.y ? vC.xy : an.x >= an.y ? vC.zy : vC.xz) * uPatS[pl]; dwPat = texture(uPat, vec3(dwUV, float(pl))); base *= dwPat.z * 2.; dwR = clamp(dwR + dwPat.w - .5, .05, 1.); }
    #endif
    #ifdef DW_DECAL
      float dk = floor(vDec.z + .5); if (dk > .5 && abs(vDec.z - dk) < .004 && vDec.x > 0. && vDec.x < 1. && vDec.y > 0. && vDec.y < 1.) { int c = int(dk - .5); vec2 o = vec2(float(c & 1), float(c >> 1)); vec4 s = texture2D(uDecT, (o + clamp(vDec.xy, .004, .996)) * .5); float k = s.a; vec3 sc = s.rgb / max(s.a, .001); base = mix(base, sc, k); dwM *= 1. - k * .7; dwE = mix(dwE, sc * uDecG[c], k); }
    #endif
    float burn = clamp(max(vFx.y, vM1.y), 0., 1.); if (burn > .01) { float n = dwn(q0 * 21.) * .6 + dwn(q0 * 55.) * .4; float k = smoothstep(n - .18, n + .18, burn * 1.1); base = mix(base, vec3(.014, .012, .011), k * .93); dwR = mix(dwR, .95, k); dwM *= 1. - k; dwE = mix(dwE, vec3(0.), k * .8); float e = smoothstep(.1, .0, abs(n - burn * .95)) * step(.05, burn) * vM1.x; }
    float bl = vFx.x; if (bl > .02) { float n = dwn(q0 * 17.) * .55 + dwn(q0 * 43.) * .3 + dwn(q0 * vec3(60., 9., 60.)) * .15; float k = smoothstep(.0, .09, bl - n * .85); base = mix(base, mix(vec3(.17, .003, .004), vec3(.07, .0, .002), smoothstep(.1, .5, bl - n)), k * .96); dwR = mix(dwR, .2 + .25 * n, k); dwM *= 1. - k; dwE *= 1. - k * .7; }
    if (vM1.x > 0.) { float n = dwn(q0 * 12.) * .6 + dwn(q0 * 31.) * .4, k = smoothstep(n - .25, n + .15, vM1.x * 1.3); base = mix(base, vec3(.62, .8, .93) * (.7 + .4 * n), k * .85); dwR = mix(dwR, .1 + .2 * n, k); dwM *= 1. - k; }
    diffuseColor.rgb = base;`;
  const FRAG_NORMAL = `#ifdef DW_DETAIL
      if (int(vSurf.w + .5) > 0) { vec3 mn = vec3((dwPat.xy * 2. - 1.) * (1. - clamp(vFx.x, 0., 1.) * .6), 1.); vec3 e0 = dFdx(-vViewPosition), e1 = dFdy(-vViewPosition); vec2 s0 = dFdx(dwUV), s1 = dFdy(dwUV); vec3 p1 = cross(e1, normal), p0 = cross(normal, e0), tt = p1 * s0.x + p0 * s1.x, bb = p1 * s0.y + p0 * s1.y; float iv = max(dot(tt, tt), dot(bb, bb)); if (iv > 0. && abs(s0.x) + abs(s1.x) + abs(s0.y) + abs(s1.y) < .5) { float k = inversesqrt(iv); normal = normalize(tt * (mn.x * k) + bb * (mn.y * k) + normal * max(mn.z, .25)); } }
    #endif`;
  const FRAG_OUT = `{ float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); vec3 tl = vM0.rgb; outgoingLight += tl * fr * .16 * (1. - vSurf.y * .5); outgoingLight += vM3.rgb * vM3.w * (fr * 1.6 + .05); outgoingLight += dwE + vM3.rgb * vFx.z * .8; outgoingLight = mix(outgoingLight, vec3(1.6, 1.35, 1.2) * (.25 + fr), vM0.w); if (vM1.w > 0.) outgoingLight += vec3(.5, .9, 1.) * fr * .8 * vM1.w; if (vM1.z > 0.) { vec3 q0 = vC + vSeed * 7.; float d = dwn(q0 * 26.) * .65 + dwn(q0 * 9.) * .35; outgoingLight += (vM3.rgb * 3. + vec3(.05)) * smoothstep(.12, .0, d - vM1.z * 1.05); } }`;
  const uOrg = { value: ORG.map((o) => new T.Vector3(...o)) }, uTex = { value: null };
  const patch = (m, dec) => {
    m.defines = { ...(m.defines || {}), DW_FAR: 1 }; if (A.detail) m.defines.DW_DETAIL = 1; if (dec) m.defines.DW_DECAL = 1;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { gFarT: G.farT, uArmy: uTex, uOrg, uPat: { value: A.pat }, uPatS: { value: SCALE }, uDecT: { value: dec ? dec.tex : null }, uDecG: { value: dec ? dec.glow : new T.Vector4() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD + VERT_VARY).replace('#include <beginnormal_vertex>', VERT_BODY).replace('#include <begin_vertex>', 'vec3 transformed = dwP;').replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogW = dwP;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dwR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dwM;').replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <opaque_fragment>', FRAG_OUT + '\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'army' + (A.detail ? 1 : 0) + (dec ? 1 : 0); return m;
  };
  // the shadow mesh is coarse: it is drawn in by a few millimetres so that it never darkens the finer surface
  const depthMat = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uArmy: uTex, uOrg }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', 'place(); vec3 transformed = dwP - dwN * .009 * max(.3, row(int(aPart.x + .5) * 3, dwRow).w);'); }; m.customProgramCacheKey = () => 'armyDepth'; return m; };

  A.init = () => {
    A.detail = G.q.detail; A.pat = A.patterns(); A.tex = new T.DataTexture(A.data, W, H, T.RGBAFormat, T.FloatType); A.tex.minFilter = A.tex.magFilter = T.NearestFilter; A.tex.generateMipmaps = false; A.tex.needsUpdate = true; uTex.value = A.tex; A.depth = depthMat(); G.scene.add(A.group);
    // things that only cast shadows are invisible to the camera itself
    const sm = G.r.shadowMap, f = sm.render; sm.render = (...a) => { A.inShadow = true; f.apply(sm, a); A.inShadow = false; }; A.shadowOnly = new T.MeshBasicMaterial(); Object.defineProperty(A.shadowOnly, 'visible', { get: () => !!A.inShadow, set: () => {} });
  };
  DW.on('tier', () => { if (!A.pat || A.detail === G.q.detail) return; A.detail = G.q.detail; for (const t of A.types.values()) { const old = t.mat; t.mat = patch(new T.MeshStandardMaterial({ side: T.DoubleSide, shadowSide: T.DoubleSide }), t.dec); old.dispose(); for (const m of t.meshes) m.material = t.mat; } });

  // ---- one kind of fighter ----
  const attr = (a, n, norm) => new T.BufferAttribute(a, n, !!norm);
  const decals = (c) => { if (!c.decals.length) return null; const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const g = cv.getContext('2d'), glow = new T.Vector4(); c.decals.forEach((d, i) => { if (i > 3) return; g.save(); g.beginPath(); g.rect((i & 1) * S, (i >> 1) * S, S, S); g.clip(); g.translate((i & 1) * S, (i >> 1) * S); d.draw(g, S); g.restore(); glow.setComponent(i, d.glow || 0); }); const tex = new T.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 4; return { tex, glow }; };
  A.type = (id) => {
    let t = A.types.get(id); if (t) return t; const c = DW.costume(id), base = { position: attr(c.pos, 3), normal: attr(c.nor, 4, true), aMorph: attr(c.morph, 4, true), aMnor: attr(c.mnor, 4, true), aPart: attr(c.part, 4), aCol: attr(c.col, 4, true), aSurf: attr(c.surf, 4, true), aDec: attr(c.dec, 3) }; const dec = decals(c);
    t = { id, c, dec, mat: patch(new T.MeshStandardMaterial({ side: T.DoubleSide, shadowSide: T.DoubleSide }), dec), meshes: [] }; for (const [k, idx] of [[0, c.idx], [1, c.mid], [2, c.far], [3, c.far]]) { const g = new T.InstancedBufferGeometry(); for (const n in base) g.setAttribute(n, base[n]); g.setIndex(new T.BufferAttribute(c.n < 65536 ? Uint16Array.from(idx) : idx, 1)); const r = new T.InstancedBufferAttribute(new Float32Array(H), 1); r.setUsage(T.DynamicDrawUsage); g.setAttribute('aRow', r); g.instanceCount = 0; const m = new T.Mesh(g, k === 3 ? A.shadowOnly : t.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = k < 3; m.castShadow = k === 3; if (k === 3) m.customDepthMaterial = A.depth; A.group.add(m); t.meshes.push(m); } A.types.set(id, t); return t;
  };
  A.forget = (keep) => { for (const [id, t] of A.types) if (!keep.has(id)) { for (const m of t.meshes) { A.group.remove(m); m.geometry.dispose(); } t.mat.dispose(); if (t.dec) t.dec.tex.dispose(); A.types.delete(id); } };

  // ---- fighters ---- an entry holds what the view knows about one fighter
  const identity = [0, 0, 0, 1];
  A.add = (id, o = {}) => { const row = A.free.pop(); if (row === undefined) return null; const e = { id, row, o: row * W * 4, t: A.type(id), team: o.team || [1, 1, 1], flash: 0, ice: 0, char: 0, dissolve: 0, ghost: 0, seed: Math.random() * 0.98, openR: 0, openL: 0, cut: 0, aura: [0, 0, 0, 0], wounds: [], size: 1, hide: false, shadow: true }; A.list.add(e); return e; };
  A.drop = (e) => { if (A.list.delete(e)) A.free.push(e.row); };
  // the states after the parts
  A.mark = (e) => { const d = A.data, o = e.o + 240; let n = Math.min(8, e.wounds.length); for (let i = 0; i < n; i++) { const w = e.wounds[i], k = o + i * 4; d[k] = w[0]; d[k + 1] = w[1]; d[k + 2] = w[2]; d[k + 3] = w[3]; } const m = o + 32; d[m] = e.team[0]; d[m + 1] = e.team[1]; d[m + 2] = e.team[2]; d[m + 3] = e.flash; d[m + 4] = e.ice; d[m + 5] = e.char; d[m + 6] = e.dissolve; d[m + 7] = e.ghost; d[m + 8] = n + e.seed; d[m + 9] = e.openR; d[m + 10] = e.openL; d[m + 11] = e.cut; d[m + 12] = e.aura[0]; d[m + 13] = e.aura[1]; d[m + 14] = e.aura[2]; d[m + 15] = e.aura[3]; };
  A.pose = (e, s) => { e.size = s.size; rig.write(s, A.data, e.o); A.mark(e); };

  const fr = new T.Frustum(), pm = new T.Matrix4(), sp = new T.Sphere();
  // picks who is seen and how finely, then hands the rows to the graphics card
  A.flush = () => {
    for (const t of A.types.values()) for (const m of t.meshes) m.geometry.instanceCount = 0; const c = G.cam; c.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const k = 1 / Math.tan((c.fov * Math.PI) / 360), near = A.near || 1; let seen = 0;
    for (const e of A.list) { if (e.hide) continue; const d = A.data, o = e.o, x = d[o + 24], y = d[o + 25], z = d[o + 26]; const put = (m) => { const g = m.geometry; g.attributes.aRow.array[g.instanceCount++] = e.row; }; if (e.shadow && e.ghost < 0.5 && e.dissolve < 0.6) put(e.t.meshes[3]); sp.center.set(x, y, z); sp.radius = 1.6 * e.size + (e.far || 0); if (!fr.intersectsSphere(sp)) continue; seen++; const s = (e.size * k * near) / Math.max(0.5, Math.hypot(x - c.position.x, y - c.position.y, z - c.position.z)); put(e.t.meshes[s > 0.3 ? 0 : s > 0.115 ? 1 : 2]); }
    for (const t of A.types.values()) for (const m of t.meshes) { const g = m.geometry; m.visible = g.instanceCount > 0; if (m.visible) { const a = g.attributes.aRow; a.clearUpdateRanges(); a.addUpdateRange(0, g.instanceCount); a.needsUpdate = true; } } A.tex.needsUpdate = true; A.seen = seen;
  };
})();
