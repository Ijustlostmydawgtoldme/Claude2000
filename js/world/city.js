// Los Huesos: builds every street, tower, grave and ramp into a few merged meshes plus colliders.
'use strict';
(() => {
  const HY = window.HY, { LAY, map: MAP, world: World, rng, clamp } = HY, { sin, cos, PI, max, min, abs, round, floor, hypot } = Math;
  const City = (HY.city = { refill: [], blips: [], lamps: [], props: [], spots: {}, bones: [], buildings: [], glows: [], rings: [], smoke: [], ads: [] });

  // ---------------------------------------------------------------- geometry builder
  class Geo {
    constructor() { this.p = []; this.n = []; this.u = []; this.b = []; this.c = []; this.i = []; }
    v(x, y, z, nx, ny, nz, u, v, L, o) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.b.push(L, o.seed || 0, o.lit === undefined ? 0.4 : o.lit, o.glow || 0); const t = o.tint || WHITE; this.c.push(t[0] * 128, t[1] * 128, t[2] * 128, 255); }
    quad(a, b, c, d, u0, v0, u1, v1, L, o = {}) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]; let vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; if (!vx && !vy && !vz) { vx = c[0] - a[0]; vy = c[1] - a[1]; vz = c[2] - a[2]; }
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const k = this.p.length / 3;
      this.v(...a, nx, ny, nz, u0, v0, L, o); this.v(...b, nx, ny, nz, u1, v0, L, o); this.v(...c, nx, ny, nz, u1, v1, L, o); this.v(...d, nx, ny, nz, u0, v1, L, o); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    // horizontal patch, uv in world units / tile
    flat(x0, z0, x1, z1, y, L, tile, o = {}) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], x0 / tile, -z1 / tile, x1 / tile, -z0 / tile, L, o); }
    // box with yaw; L wall layer. win: window grid UVs, otherwise world tiling
    box(cx, cz, w, d, y0, y1, L, o = {}) {
      const c = cos(o.yaw || 0), s = sin(o.yaw || 0), hx = w / 2, hz = d / 2, P = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c], win = o.win !== false && L < 7, t = o.tile || 6, T = o.taper || 0, hx2 = hx - T, hz2 = hz - T;
      const U = (len) => (win ? max(1, round(len / 3.6)) / 4 : len / t), V = win ? (o.v0 || 0) : y0 / t, V1 = win ? V + (y1 - y0) / 14.4 : y1 / t;
      const S = (a, b, a2, b2, len, k) => this.quad(P(a[0], y0, a[1]), P(b[0], y0, b[1]), P(b2[0], y1, b2[1]), P(a2[0], y1, a2[1]), 0, V, U(len), V1, L, win ? { ...o, seed: (o.seed || 0) + k * 3.7 } : o);
      S([-hx, hz], [hx, hz], [-hx2, hz2], [hx2, hz2], w, 0); S([hx, hz], [hx, -hz], [hx2, hz2], [hx2, -hz2], d, 1); S([hx, -hz], [-hx, -hz], [hx2, -hz2], [-hx2, -hz2], w, 2); S([-hx, -hz], [-hx, hz], [-hx2, -hz2], [-hx2, hz2], d, 3);
      if (o.top !== null) { const tl = o.top === undefined ? LAY.roof : o.top, q = o.topTile || 10; this.quad(P(-hx2, y1, hz2), P(hx2, y1, hz2), P(hx2, y1, -hz2), P(-hx2, y1, -hz2), 0, 0, w / q, d / q, tl, { ...o, lit: 0, glow: 0 }); }
      if (o.bottom) this.quad(P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz), 0, 0, w / t, d / t, L, { ...o, lit: 0 });
      return this;
    }
    spike(cx, cz, w, d, y0, y1, L, o = {}) { const c = cos(o.yaw || 0), s = sin(o.yaw || 0), hx = w / 2, hz = d / 2, P = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c], A = P(0, y1, 0), t = o.tile || 6, h = (y1 - y0) / t; for (const [a, b, l] of [[[-hx, hz], [hx, hz], w], [[hx, hz], [hx, -hz], d], [[hx, -hz], [-hx, -hz], w], [[-hx, -hz], [-hx, hz], d]]) this.quad(P(a[0], y0, a[1]), P(b[0], y0, b[1]), A, A, 0, 0, l / t, h, L, { lit: 0, ...o }); return this; }
    cyl(cx, cz, r, y0, y1, n, L, o = {}) { const r2 = o.r2 === undefined ? r : o.r2, t = o.tile || 6; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2; this.quad([cx + sin(a) * r, y0, cz + cos(a) * r], [cx + sin(b) * r, y0, cz + cos(b) * r], [cx + sin(b) * r2, y1, cz + cos(b) * r2], [cx + sin(a) * r2, y1, cz + cos(a) * r2], (a * r) / t, y0 / t, (b * r) / t, y1 / t, L, { lit: 0, ...o }); if (o.cap !== false && r2 > 0.01) this.quad([cx, y1, cz], [cx + sin(a) * r2, y1, cz + cos(a) * r2], [cx + sin(b) * r2, y1, cz + cos(b) * r2], [cx, y1, cz], 0, 0, 1, 1, o.capL || LAY.roof, { lit: 0, ...o }); } return this; }
    // drivable wedge, rises toward local +z
    ramp(cx, cz, w, len, y0, h0, h1, yaw, L, o = {}) {
      const c = cos(yaw), s = sin(yaw), hx = w / 2, hz = len / 2, P = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c], q = o.tile || 5; const O = { lit: 0, ...o };
      this.quad(P(-hx, y0 + h1, hz), P(hx, y0 + h1, hz), P(hx, y0 + h0, -hz), P(-hx, y0 + h0, -hz), 0, len / q, w / q, 0, L, O);
      this.quad(P(-hx, y0, hz), P(hx, y0, hz), P(hx, y0 + h1, hz), P(-hx, y0 + h1, hz), 0, 0, w / q, h1 / q, o.side || L, O);
      this.quad(P(hx, y0, hz), P(hx, y0, -hz), P(hx, y0 + h0, -hz), P(hx, y0 + h1, hz), 0, 0, len / q, h1 / q, o.side || L, O); this.quad(P(-hx, y0, -hz), P(-hx, y0, hz), P(-hx, y0 + h1, hz), P(-hx, y0 + h0, -hz), 0, 0, len / q, h1 / q, o.side || L, O);
    }
    mesh(mat) {
      const g = new THREE.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? 0 : round(this.n[(i >> 2) * 3 + (i % 4)] * 127))), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 4)); g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(this.c, (v) => clamp(v, 0, 255)), 4, true));
      g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.updateMatrix(); return m;
    }
  }
  const WHITE = [1, 1, 1]; HY.Geo = Geo;

  // ---------------------------------------------------------------- shared material for everything static
  HY.makeCityMat = (tex, q) => {
    const m = q.pbr ? new THREE.MeshStandardMaterial({ envMapIntensity: 0.8 }) : new THREE.MeshLambertMaterial(), U = { uFac: { value: tex }, uTime: HY.uniforms.uTime, uNoise: HY.uniforms.uNoise, uNight: (HY.uniforms.uNight = HY.uniforms.uNight || { value: 0 }), uSnap: HY.uniforms.uSnap };
    m.defines = { HY_CITY: 1 }; m.customProgramCacheKey = () => 'city' + m.type;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; attribute vec4 aC; varying vec2 vU; varying vec4 vB; varying vec3 vC; varying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vB = aB; vC = aC.rgb * 1.992; vW = (modelMatrix * vec4(position, 1.)).xyz; vWN = normal;');
      let f = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uFac; uniform sampler2D uNoise; uniform float uTime, uNight; uniform vec4 uSnap; varying vec2 vU; varying vec4 vB; varying vec3 vC; varying vec3 vW; varying vec3 vWN; float hyMask; vec3 hyEm; // uSnap: where somebody snapped, how far the wave got, how many lights it puts out
        float hyH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
        .replace('#include <color_fragment>', `
        float L = floor(vB.x + .5); vec4 tx = texture(uFac, vec3(vU, L)); vec4 nz = texture2D(uNoise, vW.xz * .013 + vW.y * .007);
        vec3 bs = tx.rgb * vC * (.82 + nz.b * .7) * (L > 10.5 ? 1.45 : 1.12); hyMask = tx.a; hyEm = vec3(0.); float lit = vB.z, sd = distance(vW.xz, uSnap.xy);
        if (lit < 1.01) { vec2 cell = floor(vU * 4. + .0005); float h = hyH(vec3(cell, vB.y)), h2 = hyH(vec3(cell + 19., vB.y + 3.)); float on = step(h, lit); on *= 1. - step(sd, uSnap.z) * step(hyH(vec3(cell + 41., vB.y + 7.)), uSnap.w);
          vec3 wc = h2 < .55 ? vec3(1., .33, .06) : h2 < .82 ? vec3(1., .56, .17) : h2 < .94 ? vec3(1., .09, .025) : vec3(.55, .2, 1.);
          float fl = h2 > .8 && h > .1 ? .75 + .25 * sin(uTime * (6. + h * 20.) + h2 * 60.) : 1.;
          hyEm = wc * hyMask * on * (.55 + 1.5 * h2 * h2) * fl; bs *= mix(1., .55, hyMask);
        } else if (L > 21.5 && L < 22.5) hyEm = tx.rgb * hyMask * (lit - 1.) * (.75 + .25 * sin(uTime * 1.6 - length(vW.xz - vec2(0., 3000.)) * .09)); // the grid of the test island
        else hyEm = vec3(1., .19, .022) * hyMask * smoothstep(.38, .62, nz.b) * (lit - 1.) * (1.5 + .7 * sin(uTime * 1.3 + vW.x * .06 + vW.z * .05));
        #ifdef HY_LAVAFALL
          vec2 vq = vW.xz - vec2(${MAP.VX}., ${MAP.VZ}.); float vr = length(vq), va = atan(vq.x, vq.y);
          if (vr < 390. && L > 18.5) { float w1 = texture2D(uNoise, vec2(vr * .0042, va * .7)).r - .5, st = texture2D(uNoise, vec2(va * 1.45 + w1 * .22, vr * .0011 + .3)).b; float fl2 = texture2D(uNoise, vec2(va * 5., vr * .016 - uTime * .035)).g;
            float s2 = smoothstep(.60, .70, st + smoothstep(140., 50., vr) * .12) * smoothstep(385., 260., vr); s2 *= 1. - smoothstep(12., 17., 13. - abs(vW.x - ${MAP.VX}.) + 14. ) * step(-730., vW.z) * step(0., vq.y);
            hyEm += mix(vec3(.9, .07, .005), vec3(3.4, 1.0, .12), fl2 * fl2 * 1.5) * s2 * (1.1 + smoothstep(230., 60., vr)); bs *= 1. - s2 * .8; }
        #endif
        hyEm += (vec3(1.35, .52, .11) * exp(-abs(sd - uSnap.z) * .13) + vec3(.4, .1, .015) * step(sd, uSnap.z) * exp(min(sd - uSnap.z, 0.) * .03)) * step(.01, uSnap.w) * step(uSnap.z, 1040.);
        float ug = exp(-max(vW.y, 0.) * .16); hyEm += vec3(1., .16, .02) * ug * (1. - abs(vWN.y)) * .05 * (.4 + nz.r) * step(L, 11.5); hyEm += bs * vB.w * vec3(2.4, 1.0, .5);
        diffuseColor.rgb = bs;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hyEm;');
      if (m.isMeshStandardMaterial) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = L < 6.5 ? mix(.86, .16, hyMask) : L > 10.5 && L < 16.5 ? clamp(.95 - nz.r * .5 + nz.g * .2, .4, 1.) : .88;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = L < 6.5 ? hyMask * .55 : L == 17. ? .6 : .02;');
      s.fragmentShader = f;
    };
    return m;
  };

  // ---------------------------------------------------------------- district plan (north at the top)
  const PLAN = ['HHCMMWWPP', 'HHCMMMLLP', 'GGCMTTMMW', 'GGCTTTMSS', 'HUCTQTXSS', 'HHCTTTMSS', 'HPCMTMMAW', 'HHCMMMWWW', 'HHCWDDDDW'];
  City.plan = PLAN;
  City.district = (x, z) => {
    const r = hypot(x - MAP.VX, z - MAP.VZ); if (r < 370) return r < 80 ? 'THE CRATER' : z > -440 && abs(x - MAP.VX) < 60 ? "HELL'S HIGHWAY" : 'MOUNT RAAAH'; if (abs(x) > 400 || abs(z) > 400) return z > 400 ? 'BRIMSTONE BEACH' : 'THE ASHLANDS';
    const i = clamp(floor((x + 378) / 84), 0, 8), j = clamp(floor((z + 378) / 84), 0, 8); return { H: x < 0 && z < 0 ? 'MARROW HEIGHTS' : 'FEMUR FLATS', C: 'THE LAVA CANAL', M: z < 0 ? 'NORTH RIBS' : 'SOUTH RIBS', T: 'DOWNTOWN', Q: 'SKULL SQUARE', G: 'GRAVEWOOD', S: "HELL'S PLAYGROUND", D: 'BRIMSTONE DOCKS', W: 'RUSTBONE YARDS', P: 'ASHTREE PARK', L: 'LEVIATHAN PARK', A: 'THE RIBCAGE', U: 'CATHEDRAL HILL', X: 'POLICE HQ' }[PLAN[j][i]];
  };

  const col = (cx, cz, w, d, y0, y1, o) => World.add(cx, cz, w / 2, d / 2, y0, y1, o);
  const bone = (model, x, y, z, s, o = {}) => City.bones.push({ model, x, y, z, s, yaw: o.yaw || 0, rx: o.rx || 0, rz: o.rz || 0, sx: o.sx || 1, tint: o.tint || [1.25, 1.3, 1.32], heat: o.heat || 0, eyes: o.eyes });
  const prop = (type, x, z, yaw = 0, o = {}) => City.props.push({ type, x, y: o.y === undefined ? HY.terrain(x, z) : o.y, z, yaw, s: o.s || 1, tint: o.tint || WHITE, on: true });
  const sign = (name, x, y, z, w, h, yaw, o = {}) => City.ads.push({ name, x, y, z, w, h, yaw, k: o.k || 1, back: o.back !== false });

  const STY = [LAY.stone, LAY.brick, LAY.deco, LAY.gothic, LAY.glass];
  // one building with tiers, cornices, a crown and street-level shops
  function building(G, r, cx, cz, w, d, h, o = {}) {
    const L = o.L === undefined ? r.pick(STY) : o.L, seed = r() * 90 + 1, k = r.range(0.82, 1.22), tint = o.tint || [k * r.range(0.94, 1.1), k * r.range(0.9, 1), k * r.range(0.86, 1)], y0 = o.y0 === undefined ? 0.14 : o.y0, lit = o.lit === undefined ? r.range(0.28, 0.62) : o.lit;
    let y = y0; const trim = { tint: tint.map((v) => v * 0.8), lit: 0, tile: 5, win: false };
    if (o.shop !== false) { G.box(cx, cz, w, d, y, y + 4.4, LAY.shop, { seed, lit: 0.85, tint: [1.2, 1.1, 1.05], win: true, top: null, tile: 7 }); y += 4.4; G.box(cx, cz, w + 0.7, d + 0.7, y - 0.35, y + 0.25, LAY.plain, trim); }
    const tiers = o.tiers || (h > 48 ? 3 : h > 26 ? 2 : 1); let tw = w, td = d, left = h - (y - y0); City.buildings.push([cx, cz, w, d, h]);
    for (let t = 0; t < tiers; t++) {
      const part = tiers === 1 ? 1 : [0.42, 0.34, 0.24][t] * (tiers === 2 ? 1.32 : 1), th = max(3.6, round((left * part) / 3.6) * 3.6); G.box(cx, cz, tw, td, y, y + th, L, { seed: seed + t, lit, tint, top: LAY.roof }); col(cx, cz, tw, td, t ? y - 0.3 : y0 - 0.5, y + th); y += th;
      G.box(cx, cz, tw + 0.9, td + 0.9, y - 0.5, y + 0.5, LAY.plain, trim); G.box(cx, cz, tw - 0.6, td - 0.6, y + 0.5, y + 0.52, LAY.roof, { lit: 0, win: false, tile: 10 });
      if (L === LAY.gothic || o.spikes) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.box(cx + a * tw * 0.47, cz + b * td * 0.47, 1.3, 1.3, y - 2, y + 1.6, LAY.plain, trim); G.spike(cx + a * tw * 0.47, cz + b * td * 0.47, 1.5, 1.5, y + 1.6, y + 5 + h * 0.05, LAY.plain, trim); }
      tw *= 0.76; td *= 0.76;
    }
    tw /= 0.76; td /= 0.76; const top = y + 0.5, roll = r();
    // roof life
    for (let i = 0, n = r.int(1, 3); i < n; i++) G.box(cx + r.range(-0.3, 0.3) * tw, cz + r.range(-0.3, 0.3) * td, r.range(1.6, 3.4), r.range(1.6, 3.4), top, top + r.range(1, 2.4), LAY.metal, { lit: 0, win: false, tile: 8 });
    if (h > 40 && roll < 0.42) bone('skull', cx, top + tw * 0.27, cz, tw * 2.3, { yaw: o.face === undefined ? Math.atan2(-cx, -cz) : o.face, eyes: [1, 0.3, 0.04] });
    else if (roll < 0.62) { const tx = cx + tw * 0.2, tz = cz - td * 0.2, tr = min(2.2, tw * 0.16); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.box(tx + a * tr * 0.6, tz + b * tr * 0.6, 0.25, 0.25, top, top + 2.6, LAY.planks, { lit: 0, win: false, top: null }); G.cyl(tx, tz, tr, top + 2.6, top + 5.8, 10, LAY.planks, { tile: 3 }); G.cyl(tx, tz, tr * 1.08, top + 5.8, top + 7.3, 10, LAY.shingle, { r2: 0.02, cap: false }); }
    else if (h > 24) { G.spike(cx, cz, 1, 1, top, top + h * 0.32, LAY.metal, { lit: 0 }); City.glows.push([cx, top + h * 0.32, cz, 1, 0.1, 0.05, 1.8, 1]); }
    return { top, tw, td, L };
  }
  function house(G, r, x, z, yaw) {
    const w = r.range(8.5, 11), d = r.range(8, 10.5), h = r.pick([3.6, 7.2, 7.2]), k = r.range(0.7, 1.25), t = [k * r.range(0.9, 1.25), k, k * r.range(0.8, 1.05)], c = cos(yaw), s = sin(yaw), P = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c], hx = w / 2, hz = d / 2, y1 = 0.14 + h + 0.4, rh = r.range(3, 4.8), e = 0.6; const o = { lit: 0, tint: [1, 0.9, 0.9] }, seed = r() * 90;
    G.box(x, z, w, d, 0.14, y1, LAY.siding, { yaw, seed, lit: 0.55, tint: t, win: true, top: null }); col(x, z, w, d, -0.4, y1 + rh * 0.45, { yaw }); City.buildings.push([x, z, abs(c) * w + abs(s) * d, abs(s) * w + abs(c) * d, h + rh]);
    // siding layer index is above the window range, so give it window style UVs by hand
    G.quad(P(-hx - e, y1 - 0.3, hz + e), P(hx + e, y1 - 0.3, hz + e), P(hx + e, y1 + rh, 0), P(-hx - e, y1 + rh, 0), 0, 0, w / 5, 1.3, LAY.shingle, o); G.quad(P(hx + e, y1 - 0.3, -hz - e), P(-hx - e, y1 - 0.3, -hz - e), P(-hx - e, y1 + rh, 0), P(hx + e, y1 + rh, 0), 0, 0, w / 5, 1.3, LAY.shingle, o);
    G.quad(P(hx, y1 - 0.4, hz), P(hx, y1 - 0.4, -hz), P(hx, y1 + rh - 0.2, 0), P(hx, y1 + rh - 0.2, 0), 0, 0, d / 6, rh / 6, LAY.plain, { tint: t, lit: 0 }); G.quad(P(-hx, y1 - 0.4, -hz), P(-hx, y1 - 0.4, hz), P(-hx, y1 + rh - 0.2, 0), P(-hx, y1 + rh - 0.2, 0), 0, 0, d / 6, rh / 6, LAY.plain, { tint: t, lit: 0 });
    const ch = P(hx * 0.5, 0, -hz * 0.4); G.box(ch[0], ch[2], 1.1, 1.1, y1, y1 + rh + 1.2, LAY.brick, { win: false, lit: 0, yaw, tile: 6 }); if (r.chance(0.5)) City.smoke.push([ch[0], y1 + rh + 1.4, ch[2]]);
    const pf = P(0, 0, hz + 1.1); G.box(pf[0], pf[2], w * 0.55, 2.2, 0.14, 0.45, LAY.planks, { win: false, lit: 0, yaw, top: LAY.planks }); G.box(pf[0], pf[2], w * 0.6, 2.4, 3.1, 3.35, LAY.shingle, { win: false, lit: 0, yaw, top: LAY.shingle, bottom: true }); for (const a of [-1, 1]) { const q = P(a * w * 0.26, 0, hz + 2); G.box(q[0], q[2], 0.22, 0.22, 0.4, 3.1, LAY.planks, { win: false, lit: 0, yaw, top: null }); }
  }

  // ---------------------------------------------------------------- blocks
  const BLOCK = {
    T(G, r, x, z, bx, bz) {
      const face = Math.atan2(-x, -z);
      if (r.chance(0.55)) { const h = r.range(62, 118); building(G, r, x + r.range(-5, 5), z + r.range(-5, 5), r.range(33, 40), r.range(33, 40), h, { face }); for (const [a, b] of [[-24, -24], [24, 24]]) building(G, r, x + a, z + b, 12.5, 12.5, r.range(14, 30), { face }); G.flat(x - 30.5, z - 30.5, x + 30.5, z + 30.5, 0.15, LAY.plaza, 6, { lit: 0 }); }
      else for (const [a, b] of [[-16, -16], [16, -16], [16, 16], [-16, 16]]) building(G, r, x + a, z + b, r.range(24, 28), r.range(24, 28), r.range(34, 84), { face });
    },
    M(G, r, x, z) { const n = r.pick([2, 2, 3]), c = 61 / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if (!r.chance(0.07)) building(G, r, x - 30.5 + c * (i + 0.5), z - 15.2 + j * 30.4, c - r.range(0.6, 3), r.range(23, 28), r.range(13, 44)); },
    H(G, r, x, z) { G.flat(x - 30.5, z - 30.5, x + 30.5, z + 30.5, 0.15, LAY.ash, 9, { lit: 1.25 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) house(G, r, x - 22.8 + i * 15.2, z + s * 17.5, s > 0 ? 0 : PI); for (let i = 0; i < 5; i++) prop('deadtree', x + r.range(-28, 28), z + r.range(-5, 5), r() * 6, { s: r.range(0.7, 1.15) }); for (let i = 0; i < 6; i++) prop('trash', x - 26 + i * 10 + r.range(-2, 2), z + r.pick([-1, 1]) * 29.3, r() * 6); },
    W(G, r, x, z) { G.flat(x - 30.5, z - 30.5, x + 30.5, z + 30.5, 0.15, LAY.ash, 9, { lit: 1.15 }); const yaw = 0; for (const s of [-1, 1]) { const h = r.range(9, 14), k = r.range(0.8, 1.2), cz = z + s * 15.5; G.box(x, cz, 52, 24, 0.14, h, LAY.metal, { tint: [k * r.range(0.9, 1.4), k, k * 0.95], lit: 0.5, win: true, seed: r() * 50 }); col(x, cz, 52, 24, -0.4, h); City.buildings.push([x, cz, 52, 24, h]); for (let i = -2; i <= 2; i++) G.box(x + i * 10.4, cz, 4.4, 24.4, h, h + 1.6, LAY.metal, { win: false, lit: 0, tile: 8 }); if (r.chance(0.6)) { G.cyl(x + r.range(-18, 18), cz, 1.4, h, h + 15, 12, LAY.brick, { r2: 1, tile: 14, capL: LAY.crust }); } } for (let i = 0; i < 7; i++) prop(r.pick(['barrel', 'crate', 'barrel']), x + r.range(-28, 28), z + r.range(-2.4, 2.4), r() * 6); for (let i = 0; i < 4; i++) City.smoke.push([x + r.range(-18, 18), 16, z + r.range(-12, 12)]); },
    P(G, r, x, z) { G.flat(x - 30.5, z - 30.5, x + 30.5, z + 30.5, 0.15, LAY.ash, 9, { lit: 1.4 }); G.flat(x - 2.5, z - 30.5, x + 2.5, z + 30.5, 0.17, LAY.plaza, 5, { lit: 0 }); G.flat(x - 30.5, z - 2.5, x + 30.5, z + 2.5, 0.17, LAY.plaza, 5, { lit: 0 }); for (let i = 0; i < 20; i++) { const a = x + r.range(-28, 28), b = z + r.range(-28, 28); if (abs(a - x) > 4 && abs(b - z) > 4) prop('deadtree', a, b, r() * 6, { s: r.range(0.8, 1.5) }); } for (const [a, b, y] of [[8, 3.6, PI], [-8, 3.6, PI], [8, -3.6, 0], [-8, -3.6, 0], [3.6, 12, -PI / 2], [-3.6, 12, PI / 2]]) prop('bench', x + a, z + b, y); G.cyl(x, z, 4.6, 0.14, 0.9, 20, LAY.plain, { tile: 4, capL: LAY.crust, glow: 0 }); G.cyl(x, z, 4.1, 0.9, 0.92, 20, LAY.crust, { lit: 2.4, capL: LAY.crust }); col(x, z, 7, 7, 0, 0.9, { tag: 'small' }); bone('skull', x, 3.1, z, 14, { yaw: PI * 0.25, heat: 0.7, eyes: [1, 0.35, 0.05] }); City.smoke.push([x, 5, z]); },
    G(G, r, x, z, bx, bz) {
      G.flat(x - 35, z - 35, x + 35, z + 35, 0.16, LAY.ash, 10, { lit: 1.3, tint: [0.8, 0.82, 0.8] }); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const a = x - 27 + i * 6.7 + r.range(-0.6, 0.6), b = z - 25 + j * 8.2 + r.range(-0.6, 0.6); if (hypot(a - x, b - z) < 9 || r.chance(0.12)) continue; prop(r.pick(['grave1', 'grave2', 'grave3', 'grave3']), a, b, r.range(-0.12, 0.12), { s: r.range(0.9, 1.35) }); }
      // mausoleum
      const mz = z; G.box(x, mz, 9, 11, 0.14, 5.4, LAY.gothic, { lit: 0.8, win: true, seed: r() * 9, spikes: true }); G.spike(x, mz, 10, 12, 5.4, 10, LAY.shingle, {}); col(x, mz, 9, 11, -0.4, 6.4); City.buildings.push([x, mz, 9, 11, 8]); bone('skull', x, 5.7, mz + 5.7, 8.5, { eyes: [1, 0.3, 0.04] }); for (let i = 0; i < 9; i++) prop('deadtree', x + r.range(-31, 31), z + r.range(-31, 31), r() * 6, { s: r.range(0.9, 1.5) }); for (let i = 0; i < 3; i++) prop('coffin', x + r.range(-25, 25), z + r.range(-25, 25), r() * 6);
      for (const s of [-1, 1]) { for (let i = 0; i <= 14; i++) { const a = -34 + i * (68 / 14); if (abs(a) > 5) { G.box(x + a, z + s * 34, 0.35, 0.35, 0.14, 2.6, LAY.metal, { win: false, lit: 0, top: null }); G.spike(x + a, z + s * 34, 0.5, 0.5, 2.6, 3.3, LAY.metal, {}); G.box(x + s * 34, z + a, 0.35, 0.35, 0.14, 2.6, LAY.metal, { win: false, lit: 0, top: null }); G.spike(x + s * 34, z + a, 0.5, 0.5, 2.6, 3.3, LAY.metal, {}); } } for (const q of [-1, 1]) for (const y of [0.7, 2]) { G.box(x + q * 20, z + s * 34, 29, 0.12, y, y + 0.14, LAY.metal, { win: false, lit: 0 }); G.box(x + s * 34, z + q * 20, 0.12, 29, y, y + 0.14, LAY.metal, { win: false, lit: 0 }); } for (const q of [-1, 1]) { col(x + q * 20, z + s * 34, 29, 0.3, 0, 2.6); col(x + s * 34, z + q * 20, 0.3, 29, 0, 2.6); } }
    },
    U(G, r, x, z) { // cathedral
      const o = { L: LAY.gothic }, t = [1.15, 1, 0.98]; G.flat(x - 31, z - 31, x + 31, z + 31, 0.15, LAY.plaza, 6, { lit: 0 }); G.box(x, z - 3, 22, 46, 0.14, 20, LAY.gothic, { seed: 5, lit: 0.75, tint: t }); col(x, z - 3, 22, 46, -0.4, 20); G.box(x, z - 10, 40, 12, 0.14, 17, LAY.gothic, { seed: 8, lit: 0.75, tint: t }); col(x, z - 10, 40, 12, -0.4, 17);
      const e = 1, P = (a, y, b) => [x + a, y, z + b]; G.quad(P(-12, 20, 20.5), P(-12, 20, -26.5), P(0, 32, -26.5), P(0, 32, 20.5), 0, 0, 8, 3, LAY.shingle, { lit: 0 }); G.quad(P(12, 20, -26.5), P(12, 20, 20.5), P(0, 32, 20.5), P(0, 32, -26.5), 0, 0, 8, 3, LAY.shingle, { lit: 0 }); G.quad(P(-11, 20, 20), P(11, 20, 20), P(0, 31.4, 20), P(0, 31.4, 20), 0, 0, 3, 2, LAY.plain, { lit: 0 }); G.quad(P(11, 20, -26), P(-11, 20, -26), P(0, 31.4, -26), P(0, 31.4, -26), 0, 0, 3, 2, LAY.plain, { lit: 0 });
      for (const s of [-1, 1]) { G.box(x + s * 12, z + 21, 9, 9, 0.14, 34, LAY.gothic, { seed: 11 + s, lit: 0.6, tint: t }); col(x + s * 12, z + 21, 9, 9, -0.4, 34); G.box(x + s * 12, z + 21, 10, 10, 33.6, 34.6, LAY.plain, { win: false, lit: 0 }); G.spike(x + s * 12, z + 21, 9, 9, 34.6, 62, LAY.shingle, {}); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.spike(x + s * 12 + a * 4.4, z + 21 + b * 4.4, 1.6, 1.6, 34.6, 41, LAY.plain, {}); City.glows.push([x + s * 12, 62, z + 21, 1, 0.25, 0.05, 2.4, 1]); for (let i = 0; i < 5; i++) { G.box(x + s * 14, z - 22 + i * 8, 5, 1.2, 0.14, 13, LAY.plain, { win: false, lit: 0, taper: 0 }); G.spike(x + s * 15.5, z - 22 + i * 8, 1.6, 1.6, 13, 17, LAY.plain, {}); } }
      G.quad([x - 6, 8, z + 20.2], [x + 6, 8, z + 20.2], [x + 6, 20, z + 20.2], [x - 6, 20, z + 20.2], 0.02, 0.02, 0.98, 0.98, LAY.stain, { lit: 1, seed: 1, glow: 0.8 }); bone('skull', x, 24.2, z + 20.4, 22, { eyes: [1, 0.25, 0.03], heat: 0.35 }); G.box(x, z + 20.6, 5, 0.6, 0.14, 6.6, LAY.planks, { win: false, lit: 0 }); City.buildings.push([x, z - 3, 24, 48, 30], [x, z - 10, 40, 12, 20]); sign('chapel', x, 5.6, z + 33.8, 9, 2.25, 0); G.box(x, z + 33.6, 9.6, 0.3, 4.2, 7, LAY.planks, { win: false, lit: 0 }); for (const s of [-1, 1]) G.box(x + s * 4.2, z + 33.6, 0.4, 0.3, 0.14, 4.2, LAY.planks, { win: false, lit: 0 }); for (let i = 0; i < 8; i++) prop('grave2', x + r.pick([-1, 1]) * r.range(21, 29), z + r.range(-28, 28), 0);
    },
    X(G, r, x, z) { // police HQ
      building(G, r, x, z - 6, 46, 36, 30, { L: LAY.stone, tint: [0.75, 0.8, 1.05], shop: false, tiers: 2, lit: 0.6 }); sign('pd', x, 9, z + 12.4, 16, 4, 0); G.flat(x - 30, z + 13, x + 30, z + 30.5, 0.16, LAY.asphalt, 14, { lit: 0 }); City.spots.police = [x, z + 24]; for (const s of [-1, 1]) { G.box(x + s * 9, z + 13, 2, 3, 0.14, 9, LAY.plain, { win: false, lit: 0 }); bone('skull', x + s * 9, 10, z + 13, 9, { tint: [0.9, 0.95, 1.2], eyes: [0.1, 0.35, 1] }); } City.cars = City.cars || []; for (let i = 0; i < 4; i++) City.cars.push(['cop', x - 18 + i * 9, z + 22, 0]); },
    A(G, r, x, z) { // the Ribcage: sand pit under giant ribs
      G.flat(x - 33, z - 33, x + 33, z + 33, 0.16, LAY.ash, 7, { lit: 1.5, tint: [1.4, 1.1, 0.9] }); for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; if (abs(HY.wrap(a)) < 0.2 || abs(HY.wrap(a - PI)) < 0.2) continue; const px = x + sin(a) * 28.5, pz = z + cos(a) * 28.5; G.box(px, pz, 6.6, 1.2, 0.14, 2.6, LAY.planks, { yaw: a, win: false, lit: 0, tile: 4 }); G.box(x + sin(a) * 31, z + cos(a) * 31, 7.2, 4, 0.14, 3.6, LAY.planks, { yaw: a, win: false, lit: 0, tile: 4, top: LAY.planks }); col(x + sin(a) * 30.3, z + cos(a) * 30.3, 7, 5, -0.2, 3.4, { yaw: a }); } for (let i = 0; i < 6; i++) { const q = z - 22 + i * 8.8; bone('ribarch', x, 0.4, q, 27, {}); bone('ribarch', x, 0.4, q, 27, { sx: -1 }); bone('vertebraBig', x, 27.6, q, 9, {}); } sign('arena', x, 7.6, z + 33.4, 13, 3.25, 0); G.box(x, z + 33.1, 14, 0.4, 5.8, 9.5, LAY.metal, { win: false, lit: 0 }); for (const s of [-1, 1]) { G.box(x + s * 6.6, z + 33.1, 0.8, 0.8, 0.14, 9.5, LAY.metal, { win: false, lit: 0 }); col(x + s * 6.6, z + 33.1, 0.8, 0.8, 0, 9.5); } City.spots.arena = [x, z];
    },
    D(G, r, x, z, bx) { // docks: container stacks and cranes
      G.flat(x - 35, z - 35, x + 35, z + 35, 0.15, LAY.plate, 7, { lit: 0 }); const CO = [[2, 0.55, 0.4], [0.5, 0.75, 1.6], [1.9, 1.3, 0.3], [0.6, 1.2, 0.5], [1.4, 1.4, 1.4], [1.5, 0.4, 0.9]];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (r.chance(0.2)) continue; const n = r.pick([1, 1, 2, 2, 3]), px = x - 25 + i * 16.5, pz = z - 25 + j * 14; for (let k = 0; k < n; k++) G.box(px, pz, 12.2, 2.6, 0.14 + k * 2.7, 0.14 + (k + 1) * 2.7 - 0.06, LAY.metal, { tint: r.pick(CO), win: false, lit: 0, tile: 6, top: LAY.metal, topTile: 6 }); col(px, pz, 12.2, 2.6, -0.2, 0.14 + n * 2.7); } for (let i = 0; i < 9; i++) prop(r.pick(['barrel', 'barrel', 'crate']), x + r.range(-30, 30), z + r.pick([-18, -4, 10, 24]) + r.range(-1.5, 1.5), r() * 6);
      if (bx % 2 === 0) { const cx = x + 30, h = 34; for (const [a, b] of [[-4, -8], [4, -8], [4, 8], [-4, 8]]) { G.box(cx + a, z + b + 14, 1, 1, 0.14, h, LAY.metal, { tint: [2.2, 0.8, 0.3], win: false, lit: 0 }); col(cx + a, z + b + 14, 1, 1, 0, h); } G.box(cx, z + 24, 3, 74, h, h + 3, LAY.metal, { tint: [2.2, 0.8, 0.3], win: false, lit: 0, bottom: true }); col(cx, z + 24, 3, 74, h, h + 3); G.box(cx, z + 12, 7, 8, h + 3, h + 7, LAY.metal, { tint: [2.2, 0.8, 0.3], lit: 0.6 }); City.glows.push([cx, h + 4, z + 61, 1, 0.12, 0.05, 2.4, 1]); }
    },
    C(G, r, x, z) { // canal block: thin rows of buildings either side of the lava
      for (const s of [-1, 1]) { const px = x + s * 24.5; for (let i = 0; i < 3; i++) if (r.chance(0.86)) building(G, r, px, z - 20.4 + i * 20.4, 16.5, r.range(15, 19), r.range(12, 34)); for (let i = 0; i < 9; i++) { G.box(x + s * 11.6, z - 24 + i * 6, 0.4, 0.4, 0.14, 1.3, LAY.plain, { win: false, lit: 0 }); } G.box(x + s * 11.6, z, 0.3, 52, 1.05, 1.3, LAY.plain, { win: false, lit: 0 }); }
      if (r.chance(0.55)) { const s = r.pick([-1, 1]), zz = z + r.range(-14, 14); for (const q of [-1, 1]) World.add(x + q * 13.4, zz, 2.4, 3.2, 0, 0, { yaw: q * PI / 2 * -1, slope: [0.16, 1.9], tag: 'small' }), G.ramp(x + q * 13.4, zz, 4.8, 6.4, 0.14, 0.02, 1.76, (q * -PI) / 2, LAY.planks, { tile: 4 }); }
    },
    L(G, r, x, z, bx) { // the leviathan: a colossal skeleton lying across two blocks
      G.flat(x - 35, z - 35, x + 35, z + 35, 0.15, LAY.ash, 9, { lit: 1.5 }); if (bx === 6) { const L = 112, x0 = x - 26; for (let i = 0; i < 15; i++) { const q = x0 + 12 + i * (L / 15), k = sin((i / 14) * PI * 0.92 + 0.12); bone('vertebraBig', q, 7 + k * 13, z, 5 + k * 5.5, { yaw: PI / 2 }); if (i > 1 && i < 13 && abs(q - (x + 42)) > 8) { bone('ribarch', q, -0.4, z, 9 + k * 12.5, { yaw: PI / 2 }); bone('ribarch', q, -0.4, z, 9 + k * 12.5, { yaw: PI / 2, sx: -1 }); } } bone('dragonHead', x0 + 2, 3.8, z, 13, { yaw: -PI / 2, rx: 0.12, eyes: null, heat: 0.4 }); bone('dragonJaw', x0 + 2, 2.6, z, 13, { yaw: -PI / 2, rx: 0.2 }); col(x0 - 7, z, 16, 6, 0, 6); City.spots.leviathan = [x + 42, z]; } for (let i = 0; i < 5; i++) prop('deadtree', x + r.range(-30, 30), z + r.pick([-1, 1]) * r.range(26, 32), r() * 6, { s: 1.2 });
    },
    S(G, r, x, z, bx, bz) { // stunt park
      G.flat(x - 35, z - 35, x + 35, z + 35, 0.15, LAY.asphalt, 14, { lit: 1.6 }); const R = (cx, cz, w, l, h, yaw, L2 = LAY.planks) => { G.ramp(cx, cz, w, l, 0.14, 0.02, h, yaw, L2, { tile: 5, side: LAY.metal }); World.add(cx, cz, w / 2, l / 2, 0, 0, { yaw, slope: [0.16, 0.14 + h], tag: 'small' }); };
      const k = (bx - 7) + (bz - 3) * 2;
      if (k === 0) { R(x - 20, z, 12, 18, 5, PI / 2); for (let i = 0; i < 6; i++) City.cars.push([i % 2 ? 'hearse' : 'sedan', x - 4 + i * 4.4, z, 0, 1]); R(x + 32, z, 12, 15, 4, -PI / 2); City.rings.push([x + 8, 11, z, PI / 2]); }
      if (k === 1) { R(x, z + 10, 14, 26, 11, PI, LAY.plate); City.rings.push([x, 20, z - 32, 0], [x, 21, z - 58, 0]); G.box(x - 24, z, 10, 60, 0.14, 4.4, LAY.metal, { win: false, lit: 0, tile: 8, top: LAY.plate, topTile: 7 }); col(x - 24, z, 10, 60, -0.2, 4.4); R(x - 24, z + 38, 9, 16, 4.26, PI); }
      if (k === 2) { bone('skull', x, 9.4, z - 6, 88, { eyes: [1, 0.3, 0.04], heat: 0.5 }); col(x, z - 17, 17, 14, 0, 16); R(x, z + 13, 12, 22, 7, PI, LAY.plate); City.rings.push([x, 22, z - 16, 0]); }
      if (k === 3) { for (let i = 0; i < 5; i++) R(x - 24 + i * 12, z + (i % 2 ? 9 : -9), 8, 12, 2.6 + i * 0.5, i % 2 ? PI : 0); sign('stunt', x, 9, z + 34, 18, 4.5, 0); for (const s of [-1, 1]) { G.box(x + s * 8.6, z + 33.8, 0.6, 0.6, 0.14, 11.4, LAY.metal, { win: false, lit: 0 }); col(x + s * 8.6, z + 33.8, 0.6, 0.6, 0, 11.4); } }
      if (k === 4) { R(x - 22, z, 16, 20, 6.4, PI / 2, LAY.plate); G.box(x + 1, z, 26, 16, 0.14, 6.54, LAY.metal, { win: false, lit: 0, tile: 8, top: LAY.plate, topTile: 7 }); col(x + 1, z, 26, 16, -0.2, 6.54); R(x + 24, z, 16, 20, 6.4, -PI / 2, LAY.plate); }
      if (k === 5) { for (const [a, h] of [[-22, 3], [0, 5], [22, 8]]) { R(x + a, z + 12, 9, 16 + h, h, PI); City.rings.push([x + a, h + 6.5, z - 14 - h, 0]); } }
      for (let i = 0; i < 6; i++) prop('cone', x + r.range(-32, 32), z + r.pick([-33, 33]), 0); for (let i = 0; i < 3; i++) prop('barrel', x + r.pick([-33, 33]), z + r.range(-30, 30), 0);
    },
    Q(G, r, x, z) { // Skull Square
      G.flat(-35, -35, 35, 35, 0.15, LAY.plaza, 8, { lit: 0, tint: [1.15, 1.05, 1] }); const tint = [0.95, 0.82, 0.8], tz = -12; City.tower = { x: 0, z: tz, top: 78, mast: 112 };
      // tower: gothic foot, ribbed shaft, crown and the mast the flaming skull rides on
      G.box(0, tz, 20, 20, 0.14, 2.4, LAY.plain, { win: false, lit: 0, tile: 5 }); G.box(0, tz, 16, 16, 2.4, 24, LAY.gothic, { seed: 3, lit: 0.85, tint }); G.box(0, tz, 17.6, 17.6, 23.4, 25, LAY.plain, { win: false, lit: 0 }); G.box(0, tz, 11.6, 11.6, 25, 78, LAY.deco, { seed: 4, lit: 0.9, tint }); col(0, tz, 20, 20, -0.4, 2.4); col(0, tz, 16, 16, 0, 25); col(0, tz, 11.6, 11.6, 24, 78);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.box(a * 8, tz + b * 8, 2.4, 2.4, 0.14, 28, LAY.plain, { win: false, lit: 0, tile: 4 }); G.spike(a * 8, tz + b * 8, 3, 3, 28, 37, LAY.shingle, {}); G.box(a * 5.9, tz + b * 5.9, 1.5, 1.5, 25, 82, LAY.plain, { win: false, lit: 0, tile: 4 }); G.spike(a * 5.9, tz + b * 5.9, 2, 2, 82, 92, LAY.shingle, {}); }
      G.box(0, tz, 14, 14, 77, 79, LAY.plain, { win: false, lit: 0, bottom: true, top: LAY.plate, topTile: 6 }); col(0, tz, 14, 14, 77, 79); G.cyl(0, tz, 0.55, 79, 112, 10, LAY.metal, { r2: 0.35 }); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, sx = sin(a), cz = cos(a); sign(['raah', 'dust', 'bonek', 'uncanny'][i], sx * 6.1, 34, tz + cz * 6.1, 11, 5.5, a); sign(['uncanny', 'raah', 'fus', 'dust'][i], sx * 6.1, 41, tz + cz * 6.1, 11, 5.5, a); sign(['fus', 'bonek', 'war', 'raah'][i], sx * 6.1, 48, tz + cz * 6.1, 11, 5.5, a); sign('year', sx * 7.4, 73, tz + cz * 7.4, 13.5, 6.75, a, { k: 1.5 }); bone('skull', sx * 8.4, 27.6, tz + cz * 8.4, 17, { yaw: a, eyes: [1, 0.3, 0.04], heat: 0.4 }); }
      // statue plinth
      G.box(0, 15, 9, 9, 0.14, 1.2, LAY.plain, { win: false, lit: 0, tile: 4 }); G.box(0, 15, 6.6, 6.6, 1.2, 4.4, LAY.plain, { win: false, lit: 0, tile: 4, tint: [0.8, 0.75, 0.75], top: LAY.plain }); col(0, 15, 9, 9, -0.2, 1.2); col(0, 15, 6.6, 6.6, 0, 4.4); col(0, 15, 4.5, 3.4, 4, 17); City.statue = [0, 4.4, 15]; for (const [a, b] of [[-20, 24], [20, 24], [-24, -6], [24, -6]]) prop('bench', a, b, Math.atan2(-a, -b)); for (const [a, b] of [[-27, 27], [27, 27], [-27, -27], [27, -27]]) { G.cyl(a, b, 2.2, 0.14, 0.9, 14, LAY.plain, { tile: 3, capL: LAY.crust }); G.cyl(a, b, 1.8, 0.9, 0.92, 14, LAY.crust, { lit: 3, capL: LAY.crust }); col(a, b, 3.6, 3.6, 0, 0.9, { tag: 'small' }); City.smoke.push([a, 1.4, b]); City.glows.push([a, 1.8, b, 1, 0.3, 0.05, 5, 0]); }
    },
  };

  // ---------------------------------------------------------------- assemble
  City.build = (scene, tex, q, step) => {
    const had = scene.children.length, mat = (City.mat = HY.makeCityMat(tex, q)), r = rng(666); City.cars = City.cars || [];
    const chunks = {}, chunk = (x, z) => { const k = floor((x + 420) / 252) + ',' + floor((z + 420) / 252); return (chunks[k] = chunks[k] || new Geo()); };
    // roads: segments between crossings, with crosswalks at both ends
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
      const x = MAP.road(i), z = MAP.road(j), G = chunk(x, z); G.flat(x - 7, z - 7, x + 7, z + 7, 0.0, LAY.asphalt, 14, { lit: 1.35 });
      const seg = (vert) => { const a = 7, b = 77; const Q = (p0, p1, L, v0, v1) => { if (vert) G.quad([x - 7, 0, z + p1], [x + 7, 0, z + p1], [x + 7, 0, z + p0], [x - 7, 0, z + p0], 0, v0, 1, v1, L, { lit: 1.35 }); else G.quad([x + p0, 0, z + 7], [x + p1, 0, z + 7], [x + p1, 0, z - 7], [x + p0, 0, z - 7], 0, 0, 1, 1, L, { lit: 1.35, uvr: [v0, v1] }); if (!vert) { const k = G.u.length - 8; G.u[k] = 0; G.u[k + 1] = v0; G.u[k + 2] = 0; G.u[k + 3] = v1; G.u[k + 4] = 1; G.u[k + 5] = v1; G.u[k + 6] = 1; G.u[k + 7] = v0; } }; Q(a, a + 3.4, LAY.cross, 0, 1); Q(a + 3.4, b - 3.4, LAY.road, 0, 4.5); Q(b - 3.4, b, LAY.cross, 0, 1); };
      if (j < 9) seg(true); if (i < 9) seg(false);
    }
    // blocks with raised kerbs
    for (let bz = 0; bz < 9; bz++) for (let bx = 0; bx < 9; bx++) {
      const x = MAP.block(bx), z = MAP.block(bz), G = chunk(x, z), type = PLAN[bz][bx], K = { lit: 0, win: false, tile: 6, top: null }, pave = (x0, x1) => { G.flat(x0, z - 35, x1, z + 35, 0.14, LAY.walk, 6, { lit: 0 }); };
      if (type === 'C') { pave(x - 35, x - 11); pave(x + 11, x + 35); for (const s of [-1, 1]) { G.quad([x + s * 11, -7, z + s * 33.5], [x + s * 11, -7, z - s * 33.5], [x + s * 11, 0.14, z - s * 33.5], [x + s * 11, 0.14, z + s * 33.5], 0, 0, 11, 1.2, LAY.plain, { lit: 0, glow: 0.05 }); G.box(x + s * 23, z, 24, 70, -0.02, 0.139, LAY.plain, K); G.flat(x - 11, z + (s > 0 ? 33.5 : -35), x + 11, z + (s > 0 ? 35 : -33.5), 0.14, LAY.walk, 6, { lit: 0 }); G.quad([x - 11 * s, -7, z + s * 33.5], [x + 11 * s, -7, z + s * 33.5], [x + 11 * s, 0.14, z + s * 33.5], [x - 11 * s, 0.14, z + s * 33.5].slice(), 0, 0, 4, 1.2, LAY.plain, { lit: 0 }); G.quad([x + 11 * s, -7, z + s * 33.5], [x - 11 * s, -7, z + s * 33.5], [x - 11 * s, 0.14, z + s * 33.5], [x + 11 * s, 0.14, z + s * 33.5], 0, 0, 4, 1.2, LAY.plain, { lit: 0 }); } }
      else { if (!'GDSL'.includes(type)) pave(x - 35, x + 35); G.box(x, z, 70, 70, -0.02, 0.139, LAY.plain, K); }
      BLOCK[type](G, r, x, z, bx, bz); if (step) step((bz * 9 + bx) / 81);
      // street furniture on the kerbs
      if (type !== 'C' && type !== 'S') for (let s = 0; s < 4; s++) { const a = (s * PI) / 2, c = cos(a), n = sin(a), W = (u, v) => [x + u * c + v * n, z - u * n + v * c]; for (const u of [-17, 17]) { const [px, pz] = W(u, 33.6); City.lamps.push([px, 0.14, pz, a]); } if (type !== 'Q') { let [px, pz] = W(r.range(-30, 30), 33.2); prop('hydrant', px, pz, a); [px, pz] = W(r.range(-30, 30), 33); prop(r.pick(['trash', 'bench', 'trash']), px, pz, a + PI); if ('TM'.includes(type) && r.chance(0.5)) { [px, pz] = W(r.range(-30, 30), 33); prop('crate', px, pz, a); } } }
    }
    { const G = chunk(0, 380); for (const s of [-1, 1]) { const a = Math.min(s * 385, s * 392.5), b = Math.max(s * 385, s * 392.5); G.flat(-392.5, a, 392.5, b, 0.12, LAY.walk, 6, { lit: 0 }); G.flat(a, -385, b, 385, 0.12, LAY.walk, 6, { lit: 0 }); } }
    // storefronts around Skull Square (interactive, see shops.js) and the big neon
    const G = chunk(0, 0), shopFront = (name, x, z, yaw, w = 15) => { const c = cos(yaw), s = sin(yaw); G.box(x - s * 0.6, z - c * 0.6, w, 1.4, 4.7, 9, LAY.metal, { yaw, win: false, lit: 0, tile: 8 }); sign(name, x + s * 0.2, 6.85, z + c * 0.2, w - 0.6, (w - 0.6) / 4, yaw, { back: false }); G.box(x + s * 1.2, z + c * 1.2, w, 2.8, 4.1, 4.4, LAY.planks, { yaw, win: false, lit: 0, bottom: true, top: LAY.planks }); };
    shopFront('ammu', 52.6, 6, -PI / 2); shopFront('skin', -52.6, 6, PI / 2); shopFront('milk', -8, 52.6, PI); shopFront('spray', 84, 52.6, PI);
    City.spots.ammu = [49.3, 6]; City.spots.skin = [-49.3, 6]; City.spots.milk = [-8, 49.3]; City.spots.spray = [84, 45.5]; City.spots.spawn = [0, 28.5, PI];
    // more billboards scattered through town
    const ads = ['hot', 'zone', 'doot', 'fine', 'tibia', 'humerus', 'fm', 'gym', 'oof', 'pressf'], big = ['raah', 'bonek', 'dust', 'uncanny', 'fus', 'war']; let n = 0;
    for (const b of City.buildings) { const [x, z, w, d, h] = b; if (h < 11 || w < 11 || r.chance(0.52)) continue; const near = hypot(x, z) < 130; const side = [[0, 1, d, w], [1, 0, w, d], [0, -1, d, w], [-1, 0, w, d]].filter(([a, c, , len]) => { const px = x + a * (w / 2 + 6), pz = z + c * (d / 2 + 6); return (MAP.onRoad(px, pz) || MAP.onRoad(px + a * 4, pz + c * 4)) && len > 9; }); if (!side.length) continue; const [a, c, dep, len] = r.pick(side), yaw = Math.atan2(a, c), nm = near || r.chance(0.3) ? r.pick(big) : r.pick(ads), asp = big.includes(nm) ? 2 : nm === 'oof' || nm === 'pressf' ? 2 : 4, sw = min(len * 0.86, near ? 15 : 12), sh = sw / asp, y = 5.2 + sh / 2 + r.range(0.2, max(0.3, min(12, h * 0.4 - sh))); sign(nm, x + a * (dep / 2 + 0.42), y, z + c * (dep / 2 + 0.42), sw, sh, yaw, { back: false }); G.box(x + a * (dep / 2 + 0.2), z + c * (dep / 2 + 0.2), sw + 0.5, 0.36, y - sh / 2 - 0.25, y + sh / 2 + 0.25, LAY.metal, { yaw, win: false, lit: 0 }); n++; }
    sign('enter', MAP.VX + 13, 5.4, -386.5, 11, 2.75, PI); G.box(MAP.VX + 13, -386.3, 11.6, 0.3, 3.8, 7, LAY.planks, { win: false, lit: 0 }); for (const s of [-1, 1]) G.box(MAP.VX + 13 + s * 5, -386.3, 0.4, 0.4, 0, 3.8, LAY.planks, { win: false, lit: 0 });
    // rib arches over the main street
    for (const z of [-126, -210, -294, 126, 210, 294]) { bone('ribarch', MAP.VX, -0.6, z, 13.5, {}); bone('ribarch', MAP.VX, -0.6, z, 13.5, { sx: -1 }); bone('skull', MAP.VX, 15.6, z, 16, { yaw: 0, eyes: [1, 0.3, 0.04] }); for (const s of [-1, 1]) col(MAP.VX + s * 12.2, z, 1.4, 1.4, 0, 6); }
    // Hell Drop: the mega ramp at the foot of the volcano, and its rings
    const RG = chunk(MAP.VX, -400); for (const [z, a, b] of [[-431, 0.02, 1.1], [-421, 1.1, 3.8], [-411, 3.8, 7.4]]) { RG.ramp(MAP.VX, z + 5, 11, 10, 0, a, b, 0, LAY.plate, { tile: 6, side: LAY.metal }); World.add(MAP.VX, z + 5, 5.5, 5, 0, 0, { slope: [a + 0.03, b], tag: 'small' }); } for (const s of [-1, 1]) { RG.box(MAP.VX + s * 5.8, -401.5, 0.7, 0.7, 0, 13, LAY.metal, { win: false, lit: 0 }); City.smoke.push([MAP.VX + s * 5.8, 13.2, -401.5]); } City.rings.push([MAP.VX, 18, -366, 0, 8], [MAP.VX, 22.5, -330, 0, 8.5], [MAP.VX, 28, -272, 0, 10.5]);
    // pier with a jump over the lava
    const PG = chunk(42, 420); PG.box(42, 432, 12, 84, -1.2, 0.4, LAY.planks, { win: false, lit: 0, tile: 5, top: LAY.planks, topTile: 5 }); World.add(42, 432, 6, 42, -1.4, 0.4); PG.ramp(42, 468, 10, 12, 0.4, 0.02, 3, 0, LAY.planks, { tile: 5 }); World.add(42, 468, 5, 6, 0, 0, { slope: [0.42, 3.4], tag: 'small' }); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) PG.box(42 + s * 5.4, 394 + i * 10.5, 0.7, 0.7, -9, 1.6, LAY.planks, { win: false, lit: 0 });

    // terrain outside the slab
    const T = new Geo(), S = q.pbr ? 11 : 16, X0 = -790, X1 = 790, Z0 = -1180, Z1 = 640, nx = Math.ceil((X1 - X0) / S), nz = Math.ceil((Z1 - Z0) / S), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1); const vx = (i) => { const x = X0 + i * S; return abs(abs(x) - 392) < S / 2 ? Math.sign(x) * 392 : x; }, vz = (j) => { const z = Z0 + j * S; return abs(abs(z) - 392) < S / 2 ? Math.sign(z) * 392 : z; };
    const vert = (i, j) => { const k = j * (nx + 1) + i; if (id[k] >= 0) return id[k]; const x = vx(i), z = vz(j), edge = abs(x) <= 392 && abs(z) <= 392, h = (a, b) => (abs(a) <= 392 && abs(b) <= 392 ? 0.1 : HY.terrain(a, b)), y = h(x, z), e = 4, nxx = h(x - e, z) - h(x + e, z), nzz = h(x, z - e) - h(x, z + e), l = 1 / hypot(nxx, 2 * e, nzz), rv = hypot(x - MAP.VX, z - MAP.VZ); id[k] = T.p.length / 3; const g = clamp(rv < 330 ? 0.62 + rv / 700 : 1.1, 0.5, 1.2) * (0.85 + HY.noise2(x * 0.05, z * 0.05) * 0.35); T.v(x, y, z, nxx * l, 2 * e * l, nzz * l, x / 17, z / 17, LAY.rock, { lit: 1.5 + clamp((300 - rv) / 300, 0, 1) * 1.2, tint: [g * 1.06, g, g * 0.97] }); return id[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x0 = vx(i), x1 = vx(i + 1), z0 = vz(j), z1 = vz(j + 1); if (x0 >= -392 && x1 <= 392 && z0 >= -392 && z1 <= 392) continue; const a = vert(i, j), b = vert(i, j + 1), c = vert(i + 1, j + 1), d = vert(i + 1, j); const ymax = max(T.p[a * 3 + 1], T.p[b * 3 + 1], T.p[c * 3 + 1], T.p[d * 3 + 1]); if (ymax < -5.5) continue; T.i.push(a, b, c, a, c, d); }
    const tmat = HY.makeCityMat(tex, q); tmat.defines.HY_LAVAFALL = 1; tmat.customProgramCacheKey = () => 'terrain' + tmat.type; const tm = T.mesh(tmat); tm.receiveShadow = q.shadows; tm.castShadow = false; scene.add(tm); City.terrain = tm;
    // highway surface
    const H = new Geo(); for (let z = -385; z > -716; z -= 6) { const y0 = HY.terrain(MAP.VX, z) + 0.07, y1 = HY.terrain(MAP.VX, z - 6) + 0.07, w = 9.5; H.quad([MAP.VX - w, y0, z], [MAP.VX + w, y0, z], [MAP.VX + w, y1, z - 6], [MAP.VX - w, y1, z - 6], 0, -z / 14, 1, (6 - z) / 14, LAY.road, { lit: 1.6 }); } const hm = H.mesh(mat); hm.receiveShadow = q.shadows; scene.add(hm);

    City.meshes = Object.values(chunks).map((g) => { const m = g.mesh(mat); m.castShadow = m.receiveShadow = q.shadows; scene.add(m); return m; });

    City.signMesh(scene, City.ads); City.boneMeshes(scene, City.bones, q); City.parts = scene.children.slice(had);
    City.signsPlaced = n;
  };

  // neon signs, all in one mesh
  City.signMesh = (scene, ads) => {
    const sg = { p: [], u: [], c: [], i: [] };
    for (const a of ads) { const uv = HY.signs.uv[a.name], c = cos(a.yaw), s = sin(a.yaw), k = sg.p.length / 3, hw = a.w / 2, hh = a.h / 2; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { sg.p.push(a.x + u * hw * c, a.y + v * hh, a.z - u * hw * s); sg.u.push(u < 0 ? uv[0] : uv[2], v < 0 ? uv[1] : uv[3]); sg.c.push(a.k, a.k, a.k); } sg.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sg.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sg.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(sg.c, 3)); g.setIndex(sg.i); const sm = (City.signMat = City.signMat || new THREE.MeshBasicMaterial({ map: HY.signs.tex, vertexColors: true, toneMapped: false })); sm.color.setScalar(1.25); const am = new THREE.Mesh(g, sm); am.ads = ads; City.adMesh = City.adMesh || am; scene.add(am);
  };
  // giant bones, instanced per model
  City.boneMeshes = (scene, bones, q) => {
    const by = {}, eyes = []; for (const b of bones) (by[b.model] = by[b.model] || []).push(b); const e = new THREE.Euler(), qn = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), M4 = new THREE.Matrix4();
    for (const k in by) for (const flip of [1, -1]) for (const big of [0, 1]) { const list = by[k].filter((b) => b.sx === flip && (b.s > 40 || k.startsWith('dragon') ? 1 : 0) === big); if (!list.length) continue; const lod = q.lodBias + 1 - big, batch = new HY.Batch(scene, flip < 0 ? HY.models.mirrored(k, lod) : HY.models.geo(k, lod), HY.mats.sculpt, list.length, { shadow: q.shadows }); const fill = (first) => { batch.begin(); for (const b of list) { if (b.off) continue; e.set(b.rx, b.yaw, b.rz, 'YXZ'); M4.compose(P.set(b.x, b.y, b.z), qn.setFromEuler(e), Sc.set(b.s, b.s, b.s)); batch.add(M4.elements, b.tint[0], b.tint[1], b.tint[2], 0, 0, 0, b.x * 0.1, b.heat); if (first && b.eyes) eyes.push([Float32Array.from(M4.elements), b.eyes, b]); } batch.end(); }; fill(true); City.refill.push(fill); }
    if (eyes.length) { const mk = (x) => { const g2 = new THREE.SphereGeometry(0.0172, 14, 10); g2.translate(x, -0.0125, 0.079); return g2; }, b = new HY.Batch(scene, THREE.mergeGeometries([mk(0.0405), mk(-0.0405)]), HY.mats.eye, eyes.length, { shadow: false, receive: false }); const fill = () => { b.begin(); for (const [m, c, w] of eyes) if (!w.off) b.add(m, c[0], c[1], c[2], 1.6); b.end(); }; fill(); City.refill.push(fill); }
  };
  City.kit = { col, bone, prop, sign, building, house };

  // ---------------------------------------------------------------- minimap picture (1 px = 2 m)
  City.drawMap = () => {
    const S = 1024, [cv, g] = HY.mkCanvas(S), X = (x) => x / 1.55 + S / 2, Z = (z) => (z + 190) / 1.55 + S / 2; City.mapScale = 1 / 1.55; City.mapX = X; City.mapZ = Z;
    g.fillStyle = '#d8420a'; g.fillRect(0, 0, S, S); const im = g.getImageData(0, 0, S, S), d = im.data; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i - S / 2) * 1.55, z = (j - S / 2) * 1.55 - 190, h = HY.terrain(x, z), k = (j * S + i) * 4; if (h > -2.2) { const s = clamp(40 + h * 0.5 - (HY.terrain(x + 3, z + 3) - h) * 9, 22, 120); d[k] = s * 1.2; d[k + 1] = s * 0.86; d[k + 2] = s * 0.8; } else { const n = HY.noise2(x * 0.05, z * 0.05); d[k] = 200 + n * 50; d[k + 1] = 50 + n * 60; d[k + 2] = 8; } } g.putImageData(im, 0, 0);
    g.fillStyle = '#3a2c28'; for (let b = 0; b < 9; b++) for (let c = 0; c < 9; c++) { const x = MAP.block(c), z = MAP.block(b), t = PLAN[b][c]; g.fillStyle = { P: '#4a3a2c', G: '#33383a', S: '#5a3a20', D: '#40403e', L: '#4a3226', A: '#5e2a1c', Q: '#6a4a30' }[t] || '#3c2e2a'; if (t === 'C') { g.fillRect(X(x - 35), Z(z - 35), 24 / 1.55, 70 / 1.55); g.fillRect(X(x + 11), Z(z - 35), 24 / 1.55, 70 / 1.55); } else g.fillRect(X(x - 35), Z(z - 35), 70 / 1.55, 70 / 1.55); }
    g.strokeStyle = '#a89888'; g.lineWidth = 14 / 1.55; g.beginPath(); for (let i = 0; i < 10; i++) { const p = MAP.road(i); g.moveTo(X(-385), Z(p)); g.lineTo(X(385), Z(p)); g.moveTo(X(p), Z(-385)); g.lineTo(X(p), Z(385)); } g.moveTo(X(MAP.VX), Z(-385)); g.lineTo(X(MAP.VX), Z(-716)); g.stroke();
    g.fillStyle = '#1c1412'; for (const [x, z, w, dd] of City.buildings) g.fillRect(X(x - w / 2), Z(z - dd / 2), w / 1.55, dd / 1.55); g.fillStyle = '#8a5a34'; g.fillRect(X(-10), Z(-22), 20 / 1.55, 20 / 1.55); return (City.mapCanvas = cv);
  };
})();
