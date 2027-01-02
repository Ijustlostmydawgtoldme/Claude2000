// VOID Trollge's face. It is always the face from the owner's picture; a shader pulls, twists, tears, melts and breaks it.
// An expression is a set of numbers that say how hard each part is being bent, so one can slide into the next.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, P = VI.page, { sin, cos, PI, abs, min, max, ceil, exp } = Math, FT = VI.faces.trollge;

  // what can be bent, and how far it is bent when nothing happens
  const BASE = (VI.GEB = {
    grin: 0, droop: 0, brow: 0, long: 0, eye: 0, eyeL: 0, mouth: 0, nose: 0, crawl: 0, // pulled corners of the mouth, pressed brows, long chin, swollen parts, something under the skin
    jaw: 0, twist: 0, melt: 0, slice: 0, crack: 0, shard: 0, blood: 0, mblood: 0, neg: 0, red: 0, noise: 1, sx: 1, sy: 1, skew: 0, faces: 0, inner: 0, glint: 1, pale: 0, // torn open, turned, melting ... more faces on his face, one more inside his mouth
  });
  VI.EX = {
    calm: {}, smile: { grin: 0.45, eye: 0.15 },
    grin: { grin: 1, eye: 0.35, mouth: 0.15 },
    stare: { eye: 0.85, eyeL: 0.7, long: 0.15, noise: 0.3 },
    laugh: { grin: 0.9, jaw: 0.2, eye: 0.25, eyeL: -0.3, sx: 1.05, sy: 0.96, noise: 2 },
    cackle: { grin: 1.25, jaw: 0.42, eye: 0.7, eyeL: 0.5, twist: 0.22, noise: 4, inner: 1 },
    rage: { brow: 1.1, eye: 0.55, eyeL: 0.45, red: 1, jaw: 0.1, grin: 0.35, noise: 6, skew: -0.06, slice: 0.12 },
    scream: { jaw: 0.72, eye: 0.95, eyeL: 0.9, long: 0.55, noise: 5, sy: 1.1, sx: 0.94, inner: 1, red: 0.5 },
    sweet: { grin: 0.7, eye: 0.6, eyeL: 0.2, glint: 1.9, sx: 1.04 },
    lost: { droop: 0.8, long: 0.35, eye: 0.2, eyeL: 0.25, sy: 1.05, glint: 1.4 },
    hollow: { eye: 0.9, eyeL: 0.8, melt: 0.45, blood: 0.8, droop: 0.3, glint: 0.7 },
    twist: { twist: 1.5, grin: 0.8, eye: 0.5, noise: 3 },
    void: { twist: 0.45, eye: 0.9, eyeL: 0.9, jaw: 0.4, grin: 0.6, red: 1, blood: 1, mblood: 1, inner: 1, noise: 5, faces: 2, crack: 0.5 },
    dead: { droop: 1, melt: 0.5, eye: -0.2, glint: 0, noise: 0.2 }, kind: { grin: 0.35, noise: 0.4, pale: 1 },
  };

  const FS = `precision highp float; varying vec2 v; uniform sampler2D F, Q, M; uniform float T, JA, TW, ML, SL, CR, SH, BL, MB, NG, RD, NO, GT, PL, IN; uniform vec2 LK, SC; uniform float SK; uniform vec4 B[6], D[8], X[3]; uniform float R[8];
${P.NOISE}
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
vec2 bend(vec2 p){
  p /= SC; p.x -= p.y * SK;
  if (SL > .01) { float f = floor(T * 15.), b = floor(p.y / (6. + 12. * h1(vec2(f, 1.)))); p.x += step(1. - SL * .7, h1(vec2(b, f))) * (h1(vec2(b + 7., f)) - .5) * 110. * SL; }
  if (TW != 0.) p = rot(p, TW * exp(-dot(p, p) / 8200.));
  p += (vec2(n1(p * .034 + T * 1.7), n1(p * .034 + 40. - T * 1.5)) - .5) * NO * 2.;
  for (int i = 0; i < 8; i++) { vec2 c = p - D[i].xy - D[i].zw; float k = 1. - dot(c, c) / (R[i] * R[i]); if (k > 0.) p -= D[i].zw * k * k; }
  for (int i = 0; i < 6; i++) { vec2 d = p - B[i].xy; float k = 1. - dot(d, d) / (B[i].z * B[i].z); if (k > 0.) p = B[i].xy + d * (1. - B[i].w * k * k); }
  if (ML > .01) p.y -= ML * smoothstep(-90., 80., p.y) * (8. + 66. * pow(n1(vec2(p.x * .085, 3.)), 2.5) + 3. * sin(p.x * .16 + T * 1.6));
  return p;
}
float cut(float x){ float y = mix(2., 26.7, smoothstep(-110., -20., x)); y = mix(y, 29., smoothstep(-20., 15., x)); y = mix(y, 35., smoothstep(15., 47., x)); return mix(y, 33., smoothstep(60., 100., x)); }
float torn(float x, float s){ return (n1(vec2(x * .14, s)) - .5) * 9. + (n1(vec2(x * .5, s + 4.)) - .5) * 5.; }
float drip(vec2 s, vec2 o, float len, float w){ if (len < 1.) return 0.; float y = s.y - o.y, t = clamp(y / len, 0., 1.), x = s.x - o.x - sin(y * .1 + o.x) * 1.4, r = w * (.5 + .22 * (1. - t) + .5 * smoothstep(.72, 1., t)); return smoothstep(r, r - 1.1, length(vec2(x, max(0., y - len)))) * step(-1., y); }
vec4 skin(vec2 s, float small){ vec2 u = s / 256. + .5; if (u.x < .01 || u.y < .01 || u.x > .99 || u.y > .99) return vec4(0.); vec4 f = small > .5 ? texture2D(Q, u) : texture2D(F, u); float soft = texture2D(M, u).g, e = smoothstep(.1, .5, f.r) * step(length((s - vec2(37., -31.)) / vec2(1.5, 1.)), 21.);
  vec2 a = (s - vec2(33., -33.) - LK * vec2(7., 2.6)) / vec2(4.3, 2.3) / max(GT, .05), b = (s - vec2(51., -31.9) - LK * vec2(6., 2.2)) / 1.7 / max(GT, .05); float gl = e * max(smoothstep(1.2, .8, length(a)), smoothstep(1.3, .7, length(b))) * step(.05, GT); float ink = f.r * (1. - gl);
  return vec4(ink, f.g, soft, gl); }
void main(){
  vec2 q = bend(v), s = q; float inside = 0., flesh = 0.; vec3 col = vec3(0.); float al = 0.;
  const vec2 HG = vec2(-98., 4.);
  if (JA > .004) {
    vec2 d = q - HG, up = rot(d, JA * .68) + HG, lo = rot(d, -JA * .32) + HG; float k = smoothstep(.0, .12, JA), cu = cut(up.x) + torn(up.x, 1.) * k, cl = cut(lo.x) + torn(lo.x, 1.6) * k; float op = step(-96., q.x);
    if (up.y < cu) { s = up; flesh = smoothstep(5.5, .5, cu - up.y) * k; } else if (lo.y > cl) { s = lo; flesh = smoothstep(5.5, .5, lo.y - cl) * k; } else {
      inside = 1.; float u = length(d), ca = atan(cut(HG.x + u) - HG.y, u), w = clamp((atan(d.y, d.x) - ca + JA * .68) / JA, 0., 1.), gap = u * JA, m = 0.; al = smoothstep(184., 176., u) * .94; col = vec3(.045, .0, .008) * (1.2 - w);
      if (IN > .01) { float z = clamp(gap / 105., .12, .8) * IN; vec2 c = HG + rot(vec2(118., 0.), ca + JA * -.16); vec2 i = (q - c) / z; i = rot(i, sin(T * 2.3) * .09); vec4 f = skin(i, 1.); if (f.g > .5) { float l = (1. - f.r) * (.46 + .07 * sin(T * 3.)) * (.35 + .65 * smoothstep(.45, .95, f.b)); col = mix(col, vec3(l) * vec3(1., .72, .72), smoothstep(.3, .7, f.g)); } }
      for (int i = 0; i < 9; i++) { float h = h1(vec2(float(i), 3.)), ui = 34. + float(i) * 16.5 + h * 9., th = (1.1 + 1.3 * h) * (.45 + 2.6 * pow(abs(2. * w - 1.), 3.)) * (1. - smoothstep(34. + 60. * h, 62. + 80. * h, gap) * smoothstep(.0, .35, w) * smoothstep(1., .65, w)); m = max(m, smoothstep(th + .7, th - .5, abs(u - ui - sin(w * 3.14) * (5. * sin(T * 2.1 + h * 9.) - 4.)))); }
      col = mix(col, mix(vec3(.5, .0, .05), vec3(1., .09, .16), m * h1(floor(q * .5))), m); al = max(al, m);
    }
  }
  if (inside < .5) {
    float line = 0.;
    if (CR > .01 || SH > .01) { vec2 g = s / (1. + SH * .5) / 42. + 3.3, i = floor(g), f = fract(g), id = vec2(0.), i2 = vec2(0.); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), r = o + h2(i + o) - f; float e = dot(r, r); if (e < a) { b = a; i2 = id; a = e; id = i + o; } else if (e < b) { b = e; i2 = i + o; } }
      float w = sqrt(b) - sqrt(a), on = step(h1(id + i2), CR * 1.05), th = .05 + .25 * SH; line = on * smoothstep(th, th * .35, w * (.75 + .5 * n1(s * .3))); s = s / (1. + SH * .5) + (h2(id + 5.) - .5) * (SH * 70. + CR * 2.5) ; if (SH > .01) s = rot(s, (h1(id + 9.) - .5) * SH * 1.5); if (SH > .5 && h1(id + 3.) < SH - .5) { gl_FragColor = vec4(0.); return; } }
    vec4 f = skin(s, 0.); float ink = f.r, cov = f.g, l = 1. - ink;
    for (int i = 1; i < 3; i++) if (X[i].w > .01) { vec2 e = (s - X[i].xy) / X[i].z; if (dot(e, e) < 12000.) { vec4 g = skin(rot(e, sin(T * 1.3 + float(i) * 2.) * .35), 1.); float k = smoothstep(.3, .7, g.g) * min(1., X[i].w) * step(.5, cov); l = mix(l, 1. - g.r, k); l *= 1. - .7 * smoothstep(.97, .5, g.b) * k; } }
    l = mix(l, 1. - l, NG); if (PL > .01) l = mix(l, 1. - l, PL * step(s.x, s.y < -54. ? -45. : s.y < 20. ? 3. : s.y < 40. ? -13. : -16.)); /* the dark half turns white, and its eye black: a whole face */ float in1 = smoothstep(.5, .97, f.b), rim = smoothstep(.86, .5, f.b);
    vec3 lit = vec3(.93, .935, .96) * mix(.42, 1., in1) * (1. - .22 * smoothstep(-40., 95., s.y)) * (.95 + .07 * n1(s * .55)); vec3 shade = mix(vec3(.012, .012, .016), vec3(.34, .37, .47) + vec3(.4, -.2, -.25) * RD, rim * .95);
    col = mix(shade, lit, l); al = cov;
    float eyeL = smoothstep(.5, .8, l) * step(s.x, -12.) * step(s.y, 2.) * step(-46., s.y) * step(-70., s.x); float hot = max(eyeL, f.a); col = mix(col, vec3(1., .07, .12) * (1. + .15 * sin(T * 17.)), hot * RD);
    if (line > 0.) { col = mix(col, l > .5 ? vec3(.03, .0, .01) : vec3(.75, .78, .85), line); col += vec3(.9, .0, .05) * line * max(0., CR - .55) * 1.6; if (SH > .05) al *= 1. - line; }
    col = mix(col, vec3(.72, .0, .07) * (.75 + .5 * n1(s * .7)), flesh * step(.5, cov));
    if (BL > .01 || MB > .01) { float w = .94 + .06 * sin(T * .8), b = 0.; b = max(b, drip(s, vec2(-47., -13.), 66. * BL * w, 4.2)); b = max(b, drip(s, vec2(-36., -4.), 40. * BL, 3.4)); b = max(b, drip(s, vec2(-58., -22.), 30. * BL, 2.6)); b = max(b, drip(s, vec2(26., -19.), 34. * BL * w, 3.2)); b = max(b, drip(s, vec2(45., -18.), 82. * BL * w, 4.4)); b = max(b, drip(s, vec2(57., -22.), 36. * BL, 2.8)); b = max(b, drip(s, vec2(8., 31.), 34. * MB, 3.)); b = max(b, drip(s, vec2(31., 37.), 50. * MB * w, 4.)); b = max(b, drip(s, vec2(53., 38.), 32. * MB, 3.2)); b = max(b, drip(s, vec2(70., 42.), 46. * MB * w, 3.8)); col = mix(col, mix(vec3(.5, .0, .05), vec3(.96, .05, .12), .35 + .65 * n1(s * vec2(.5, .12))), b * step(.3, cov)); }
  }
  gl_FragColor = vec4(col * al, al);
}`;
  const VS = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x, -a.y) * 160.; gl_Position = vec4(a, 0., 1.); }';
  let cv = null, gl = null, loc = null, still = null, jaws = null, bad = false, tries = 0, idle = 0; const N = 1024, HALF = 160; VI.fresh.push(() => { still = jaws = null; bad = false; if (gl && gl.isContextLost()) gl = null; });

  // the picture, drawn big once: red = black ink, green = where the head is
  const sheet = () => {
    const q = document.createElement('canvas'); q.width = q.height = 1024; const c = q.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.scale(4, 4); c.lineJoin = c.lineCap = 'round'; const head = () => { c.beginPath(); I.curve(c, FT.head, true); };
    head(); c.fillStyle = '#0f0'; c.fill(); c.save(); c.clip(); c.beginPath(); for (const p of FT.ink) { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } x /= p.length / 2; y /= p.length / 2; if (abs(x - 33) < 8 && abs(y + 33) < 6 && p.length < 60) continue; I.curve(c, p, true); } c.fillStyle = '#ff0'; c.fill('evenodd'); c.strokeStyle = '#cf0'; for (const d of FT.dash) { c.beginPath(); c.moveTo(d[0], d[1]); c.lineTo(d[2], d[3]); c.lineWidth = d[4]; c.stroke(); }
    c.save(); c.beginPath(); c.rect(-128, -128, 84, 200); c.rect(-128, 40, 106, 90); c.clip(); head(); c.lineWidth = 7; c.strokeStyle = '#ff0'; c.stroke(); c.restore(); head(); c.lineWidth = 2; c.strokeStyle = '#8f0'; c.stroke(); c.restore(); return q;
  };
  let tx = [], small = null, soft = null; const half = (a, n) => { let q = a; while (q.width > n) { const w = q.width / 2, b = document.createElement('canvas'); b.width = b.height = w; const c = b.getContext('2d'); c.imageSmoothingEnabled = true; c.drawImage(q, 0, 0, w, w); q = b; } return q; };
  const put = (q) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, q); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const init = () => {
    if (P.soft || bad) return false; if (gl) return true; const own = (cv = document.createElement('canvas')); cv.width = cv.height = 512; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }); } catch (e) { gl = null; } if (!gl) { bad = true; return false; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; bad = true; return false; } gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); loc[k] = gl.getUniformLocation(p, k); }
    // the same picture in several sizes, so it never flickers when it is small, and once blurred for the soft edges
    const big = sheet(); tx = [1024, 512, 256].map((n) => put(half(big, n))); small = put(half(big, 256)); const b = document.createElement('canvas'); b.width = b.height = 64; const bc = b.getContext('2d'); bc.fillStyle = '#000'; bc.fillRect(0, 0, 64, 64); const m = half(big, 64); bc.globalCompositeOperation = 'lighter'; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) { bc.globalAlpha = [0.4, 0.24, 0.06][abs(x)] * [0.4, 0.24, 0.06][abs(y)]; bc.drawImage(m, x, y); } soft = put(b);
    gl.uniform1i(loc.F, 0); gl.uniform1i(loc.Q, 1); gl.uniform1i(loc.M, 2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, small); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, soft); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.BLEND);
    cv.addEventListener('webglcontextlost', () => { if (own === cv) { gl = null; if (++tries > 4) bad = true; } }); return true;
  };
  // the untouched face as a plain picture: for tiny copies and for machines without WebGL
  VI.geStill = () => { if (still) return still; still = I.sheet(640, 640); const c = still.g; c.translate(320, 320); c.scale(2, 2); c.beginPath(); I.curve(c, FT.head, true); c.fillStyle = '#f6f6fa'; c.fill(); c.save(); c.clip(); c.beginPath(); for (const p of FT.ink) I.curve(c, p, true); c.fillStyle = '#050507'; c.fill('evenodd'); c.lineCap = 'round'; c.strokeStyle = '#333'; for (const d of FT.dash) { c.beginPath(); c.moveTo(d[0], d[1]); c.lineTo(d[2], d[3]); c.lineWidth = d[4]; c.stroke(); } c.restore(); c.beginPath(); I.curve(c, FT.head, true); c.lineWidth = 2; c.strokeStyle = '#8a90a4'; c.stroke(); return still; };
  // the same face without a graphics chip: it still opens its mouth and bleeds. Jaw, hinge and drops are where the shader has them
  const CUT = []; { const m = (a, b, x) => { const t = U.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }; for (let x = -170; x <= 170; x += 10) CUT.push([x, U.lerp(U.lerp(U.lerp(U.lerp(2, 26.7, m(-110, -20, x)), 29, m(-20, 15, x)), 35, m(15, 47, x)), 33, m(60, 100, x))]); }
  const DROPS = [[[-47, -13, 66, 4.2], [-36, -4, 40, 3.4], [-58, -22, 30, 2.6], [26, -19, 34, 3.2], [45, -18, 82, 4.4], [57, -22, 36, 2.8]], [[8, 31, 34, 3], [31, 37, 50, 4], [53, 38, 32, 3.2], [70, 42, 46, 3.8]]];
  const plain = (c, ja, p) => {
    const q = VI.geStill(), all = () => c.drawImage(q, -HALF, -HALF, HALF * 2, HALF * 2), bleed = (i, k) => { if (!(k > 0.02)) return; c.strokeStyle = '#c8001e'; c.lineCap = 'round'; for (const [x, y, l, w] of DROPS[i]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l * k); c.stroke(); } };
    if (ja < 0.02) { all(); bleed(0, p.blood); bleed(1, p.mblood); return; }
    c.beginPath(); c.moveTo(-98, 4); c.arc(-98, 4, 178, 0.16 - ja * 0.68, 0.16 + ja * 0.32); c.fillStyle = '#1c0005'; c.fill();
    for (const i of [0, 1]) { c.save(); c.translate(-98, 4); c.rotate(i ? ja * 0.32 : -ja * 0.68); c.translate(98, -4); c.beginPath(); c.moveTo(-170, i ? 170 : -170); for (const e of CUT) c.lineTo(e[0], e[1]); c.lineTo(170, i ? 170 : -170); c.clip(); all(); bleed(i, i ? p.mblood : p.blood); c.restore(); }
  };

  class Ge {
    constructor() { this.p = { ...BASE }; this.to = { ...BASE }; this.k = 11; this.lx = this.ly = this.tx = this.ty = 0; this.name = 'calm'; this.talk = 0; this.ha = 0; this.tw = 0; this.tws = 1; this.dents = []; this.keep = {}; this.t = U.rnd(50); this.fl = 0; }
    // go to an expression; keep = numbers that stay until changed (damage, blood ...)
    set(name, k = 11, more) { this.name = name; this.k = k; this.to = { ...BASE, ...VI.EX[name], ...this.keep, ...more }; for (const q in this.keep) this.to[q] = max(this.keep[q], VI.EX[name][q] || 0, more && more[q] ? more[q] : 0); return this; }
    hurt(q, v) { this.keep[q] = v; this.to[q] = max(this.to[q], v); }
    snap() { this.p = { ...this.to }; return this; }
    look(x, y) { this.tx = U.clamp(x, -1, 1); this.ty = U.clamp(y, -1, 1); }
    dent(x, y, a = 26, r = 42, b = 0.35) { this.dents.push({ x, y, a, b: a * b, r, t: 0 }); if (this.dents.length > 3) this.dents.shift(); }
    step(dt) {
      this.t += dt; const p = this.p, q = this.to; for (const k in BASE) p[k] = U.damp(p[k], q[k], this.k, dt); this.lx = U.damp(this.lx, this.tx, 16, dt); this.ly = U.damp(this.ly, this.ty, 16, dt); this.talk = U.damp(this.talk, 0, 13, dt); this.ha = max(0, this.ha - dt); for (const d of this.dents) d.t += dt; if (this.dents.length) this.dents = this.dents.filter((d) => d.t < 0.9);
      // now and then something twitches
      this.tws -= dt; if (this.tws < 0) { this.tws = U.rnd(0.5, 3.6); this.tw = U.rnd(-1, 1); this.fl = U.rnd() < 0.25 ? 0.12 : 0; } this.tw = U.damp(this.tw, 0, 18, dt); this.fl = max(0, this.fl - dt);
    }
    draw(c, X, Y, S = 1, R = 0, o = {}) {
      const p = this.p, t = this.t; c.save(); c.translate(X, Y); c.rotate(R); if (o.flip) c.scale(-1, 1);
      const hb = this.ha > 0 ? abs(sin(t * 21)) : 0, tw = this.tw; if (!init() || o.still) { c.scale(S * p.sx * (1 + hb * 0.03), S * p.sy * (1 - hb * 0.05)); c.transform(1, 0, p.skew + tw * 0.03, 1, 0, 0); c.rotate(-p.twist * 0.25); if (o.add) c.globalCompositeOperation = 'lighter'; plain(c, o.still ? 0 : max(0, p.jaw + hb * 0.3 + this.talk * 0.13), o.still ? {} : p); c.restore(); return; }
      // the canvas is only as big as the face needs: every frame a copy of all of it goes to the picture
      const want = o.px || 2 * HALF * S * VI.view.s * P.k * VI.cam.z, n = U.clamp(ceil(want / 64) * 64, 128, N); if (n > cv.width - 192) idle = 0; if (n > cv.width || ++idle > 300) { cv.width = cv.height = min(N, ceil(n / 128) * 128); idle = 0; }
      gl.viewport(0, 0, n, n); const u1 = (k, x) => gl.uniform1f(loc[k], x); u1('T', t % 400); u1('JA', max(0, p.jaw + hb * 0.3 + this.talk * 0.13)); u1('TW', p.twist + tw * 0.12); u1('ML', p.melt); u1('SL', p.slice + this.fl * 4); u1('CR', p.crack); u1('SH', p.shard); u1('BL', p.blood); u1('MB', p.mblood); u1('NG', p.neg); u1('RD', p.red); u1('NO', p.noise); u1('GT', p.glint); u1('PL', p.pale); u1('IN', p.inner); gl.bindTexture(gl.TEXTURE_2D, tx[n > 700 ? 0 : n > 340 ? 1 : 2]); u1('SK', p.skew + tw * 0.03); gl.uniform2f(loc.LK, this.lx, this.ly); gl.uniform2f(loc.SC, p.sx * (1 + hb * 0.03), p.sy * (1 - hb * 0.05));
      const g = p.grin, d = p.droop, b = p.brow, D = [72, 22, 14 * g - 3 * d, -34 * g + 26 * d, 30, -48, -3 * b, 17 * b, -36, -44, 6 * b, 15 * b, 30, 78, 2 * p.long, 46 * p.long, 84, -8, 5 * g, -9 * g], Q = [50, 36, 36, 84, 34]; for (let i = 0; i < 3; i++) { const e = this.dents[i]; if (!e) { D.push(0, 0, 0, 0); Q.push(1); continue; } const a = e.t < 0.05 ? e.t / 0.05 : cos((e.t - 0.05) * 16) * exp(-(e.t - 0.05) * 5); D.push(e.x, e.y, e.a * a, e.b * a); Q.push(e.r + abs(e.a)); } gl.uniform4fv(loc.D, D); gl.uniform1fv(loc.R, Q);
      const w = t * 0.9, cr = p.crawl; gl.uniform4fv(loc.B, [37, -31, 46, U.clamp(p.eye + tw * 0.15, -0.9, 0.9), -39, -23, 42, U.clamp(p.eyeL - tw * 0.12, -0.9, 0.9), 34, 30, 62, U.clamp(p.mouth, -0.9, 0.9), 12, -2, 36, U.clamp(p.nose, -0.9, 0.9), sin(w) * 62, cos(w * 1.37) * 58, 24, 0.75 * cr, sin(w * 0.8 + 2.4) * 58, cos(w * 1.1 + 1) * 62, 18, 0.7 * cr]);
      gl.uniform4fv(loc.X, [0, 0, 1, 0, 14, -66, 0.23, U.sat(p.faces), 32, 66, 0.2, U.sat(p.faces - 1)]);
      gl.drawArrays(gl.TRIANGLES, 0, 3); if (o.add) c.globalCompositeOperation = 'lighter'; c.drawImage(cv, 0, cv.height - n, n, n, -HALF * S, -HALF * S, HALF * 2 * S, HALF * 2 * S); c.restore();
    }
  }
  VI.Ge = Ge;
  // small screaming heads are drawn once, in five stages of open mouth, and then used as often as needed
  VI.geJaws = () => { if (jaws) return jaws; const g = new Ge(), L = []; g.t = 3; for (let i = 0; i < 5; i++) { const q = I.sheet(288, 288); g.p = { ...BASE, ...VI.EX.scream, noise: 2, inner: 0, sx: 1, sy: 1, long: 0.2, jaw: [0, 0.22, 0.48, 0.72, 0.92][i], red: 1, mblood: 0.6 }; g.tw = g.fl = 0; const k = VI.cam.z; g.draw(q.g, 144, 144, 0.9, 0, { px: 288 }); VI.cam.z = k; L.push(q); } return (jaws = L); };
})();
