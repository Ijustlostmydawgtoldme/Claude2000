// The screen: everything is drawn on a see-through 2D canvas in stage units (640 x 480). This file puts the living void behind it,
// makes bright things glow, and can ripple, glitch, shatter, invert and darken the whole picture.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, { max, min, round, cos, sin } = Math;
  const P = (VI.page = { goal: {}, ok: false, soft: false, hold: 0, note: 0, drops: 0, calm: false, k: 1, light: { x: 320, y: 320, r: 60, a: 0 }, waves: [], eye: [320, 108], tint: [0.62, 0.68, 0.85], tintTo: [0.62, 0.68, 0.85] });
  // what each number does: void = how alive the background is, spin = its speed, ab = colour fringes, zoom = blur towards his face, red = red edges
  const ZERO = { void: 0.4, spin: 1, glitch: 0, shatter: 0, inv: 0, crt: 0, flash: 0, red: 0, ab: 0, zoom: 0, rays: 0, bright: 1, glow: 1 };
  Object.assign(P, ZERO);
  const cam = (VI.cam = { x: 320, y: 240, z: 1, r: 0, shake: 0, sx: 0, sy: 0, tx: 320, ty: 240, tz: 1, tr: 0, k: 7, sway: 0, t: 0 });
  const view = (VI.view = { W: 1, H: 1, s: 1, cx: 0, cy: 0, portrait: false });
  // host: the canvas in the page, it also gets the mouse and the fingers. out: where the shader picture goes. ink: what everything is drawn on. easy: see below
  let host, out, gl, ink, c, pr, tS, easy, fb = {}, avg = 16, since = 0, qual = 1, again = 0; const now = () => performance.now(), opt = () => VI.save.opt;
  const NOISE = `float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return n1(p) * .5 + n1(p * 2.1 + 7.) * .27 + n1(p * 4.3 + 3.) * .15 + n1(p * 8.7 + 11.) * .08; }`;
  P.NOISE = NOISE;
  const VS = 'attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }', HEAD = 'precision highp float; varying vec2 v;\n';
  // the void: smoke that turns around his head, with ash in it
  const BG = HEAD + `uniform vec2 R, C, X, Y; uniform float T, S, Z, A, V, N, J; uniform vec3 K;
${NOISE}
void main(){
  vec2 px = vec2(v.x, 1. - v.y) * R, d = (px - C) / (S * Z); float ca = cos(A), sa = sin(A); vec2 p = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca) * .82 + X; vec2 q = p - Y; float r = length(q) / 250., t = T * N;
  float w = 1.9 / (r + .32) + t * .09, cw = cos(w), sw = sin(w); vec2 u = vec2(q.x * cw - q.y * sw, q.x * sw + q.y * cw) * .0105;
  float f = fbm(u + vec2(0., t * .03)), g = fbm(u * 2.3 + f * 2.2 - vec2(t * .05, 0.)), m = smoothstep(.34, .78, g * .62 + f * .5);
  float arm = .5 + .5 * sin(atan(q.y, q.x) * 3. + 5.5 / (r + .25) + t * .3 + f * 5.); float fall = exp(-r * r * .55);
  vec3 col = K * m * (.05 + .36 * V) * (.35 + .65 * arm) * fall; col += K * exp(-r * r * 5.5) * (.1 + .12 * V) * (.8 + .2 * sin(t * .9));
  if (J > .002) { float a = atan(q.y, q.x); col += K * J * pow(n1(vec2(a * 5., t * .6)) * n1(vec2(a * 13. + 4., -t * .9)) * 1.9, 3.) * exp(-r * 1.1); }
  for (int i = 0; i < 3; i++) { float k = float(i), z = 46. + k * 34.; vec2 e = p + vec2(sin(t * .4 + k) * 10., t * (9. + k * 8.)), id = floor(e / z), fr = e - (id + .5) * z; vec2 h = h2(id + k * 17.); fr -= (h - .5) * z * .7; float s = step(.52, h1(id + k * 5.)); col += K * s * smoothstep(2.1 + k * .8, .2, length(fr)) * (.16 + .5 * V) * (.5 + .5 * sin(t * 2.4 + h.x * 40.)) * (.4 + .6 * fall); }
  gl_FragColor = vec4(col, 1.);
}`;
  const DOWN = HEAD + `uniform sampler2D I; uniform vec2 D; vec3 g(vec2 o){ vec3 c = texture2D(I, v + o * D).rgb; float m = max(c.r, max(c.g, c.b)), s = (m - min(c.r, min(c.g, c.b))) / max(m, .001); return c * smoothstep(.2, .75, m) * mix(.2, 1.3, s); } void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`;
  const BLUR = HEAD + `uniform sampler2D I; uniform vec2 D; void main(){ vec3 c = texture2D(I, v).rgb * .227; c += (texture2D(I, v + D * 1.385).rgb + texture2D(I, v - D * 1.385).rgb) * .316; c += (texture2D(I, v + D * 3.231).rgb + texture2D(I, v - D * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`;
  const FIN = HEAD + `uniform sampler2D I, B, E, M, O; uniform vec2 R, C, X, Y; uniform float T, S, Z, A, G, H, N, Q, F, W, U, J, L1, GL; uniform vec4 L, V[4];
${NOISE}
void main(){
  vec2 f0 = vec2(v.x, 1. - v.y), px = f0 * R, d = (px - C) / (S * Z); float ca = cos(A), sa = sin(A); vec2 p = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca) + X, off = vec2(0.); float hole = 0., edge = 0.;
  if (G > .002) { float b = floor(p.y / (5. + 22. * h1(vec2(floor(T * 9.), 3.)))), f = floor(T * 20.); float a = step(1. - G * .55, h1(vec2(b, f))); off.x += a * (h1(vec2(b + 9., f)) - .5) * G * 130.; off.y += step(1. - G * .2, h1(vec2(floor(p.x / 40.) + 40., f))) * (h1(vec2(f, 5.)) - .5) * G * 40.; }
  if (H > .002) { vec2 g = p / 74., i = floor(g), f = fract(g), id = vec2(0.); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), r = o + h2(i + o) - f; float e = dot(r, r); if (e < a) { b = a; a = e; id = i + o; } else if (e < b) b = e; } vec2 r = h2(id + 11.) - .5; off += r * H * 46. + vec2(0., -H * H * 60. * h1(id)); float w = sqrt(b) - sqrt(a), lim = H * .13 * (.6 + h1(id + 5.)); hole = step(w, lim); edge = smoothstep(lim + .05, lim, w) * (1. - hole); hole = max(hole, step(h1(id + 2.), (H - .55) * 1.1)); }
  for (int i = 0; i < 4; i++) { if (V[i].w > .01 || V[i].w < -.01) { vec2 q = p - V[i].xy; float l = length(q), k = (l - V[i].z) / (14. + V[i].z * .12); off -= q / max(l, 1.) * exp(-k * k) * V[i].w; } }
  vec2 k = S * Z / R * vec2(1., -1.), uv = v + vec2(off.x * ca - off.y * sa, off.x * sa + off.y * ca) * k; if (Q > .002) { vec2 q = uv - .5; uv = .5 + q * (1. + Q * .16 * dot(q, q)); }
  vec2 eye = vec2(C.x + ((Y.x - X.x) * ca - (Y.y - X.y) * sa) * S * Z, C.y + ((Y.x - X.x) * sa + (Y.y - X.y) * ca) * S * Z) / R; eye.y = 1. - eye.y; vec2 fr = (uv - .5) * (U * .011 + G * .02);
  vec4 s1 = texture2D(I, uv), s0 = texture2D(I, uv + fr), s2 = texture2D(I, uv - fr); vec3 col = vec3(s0.r, s1.g, s2.b); float al = s1.a;
  if (J > .002) { vec3 acc = vec3(0.); float n = h1(px + fract(T) * 37.); for (int i = 0; i < 9; i++) acc += texture2D(I, mix(uv, eye, (float(i) + n) * .011 * J)).rgb; col = max(col, acc / 9.); }
  vec3 bg = texture2D(B, uv).rgb; col += bg * (1. - al); vec3 gw = clamp((texture2D(E, uv).rgb * .55 + texture2D(M, uv).rgb * .6 + texture2D(O, uv).rgb * .8) * GL, 0., 1.); col = 1. - (1. - clamp(col, 0., 1.)) * (1. - gw);
  col = mix(col, vec3(0.), hole); col += edge * vec3(.5, .52, .6);
  float l = smoothstep(L.z * 1.08, L.z * .72, length(p - L.xy) + (n1(p * .09 + T) - .5) * 9.); col *= mix(1., l, L.w);
  if (Q > .002) { col *= 1. - Q * .22 * (.5 + .5 * sin(px.y * 3.14159 / max(1., floor(S * 1.1)))); col += Q * .02 * sin(p.y * .02 + T * 3.); if (abs(uv.x - .5) > .5 || abs(uv.y - .5) > .5) col *= 1. - Q; }
  float y = dot(col, vec3(.3, .55, .15)); col = mix(col, clamp(col + 1. - 2. * y, 0., 1.), N * (1. - smoothstep(486., 640., p.y)));
  vec2 q = v - .5; float vg = smoothstep(.34, .86, length(q * vec2(1., .92))); col *= 1. - .5 * vg; col += vec3(.75, .0, .03) * W * vg * 1.3; col = mix(col, vec3(1.), F * (1. - .8 * smoothstep(486., 640., p.y))); col = col * L1 + (h1(px + fract(T) * 91.) - .5) * .028;
  gl_FragColor = vec4(col, 1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(gl.getShaderInfoLog(o)); return o; };
  const prog = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null; const loc = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); loc[k] = gl.getUniformLocation(p, k); } return { p, loc }; };
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); return t; };
  const target = (w, h) => { const t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const drop = () => { for (const k in fb) { gl.deleteTexture(fb[k].t); gl.deleteFramebuffer(fb[k].f); } fb = {}; };
  const targets = () => { drop(); const w = out.width, h = out.height, T = (k) => [max(2, round(w / k)), max(2, round(h / k))]; fb.bg = target(...T(3)); for (const [n, k] of [['a', 4], ['b', 9], ['c', 20]]) { fb[n] = target(...T(k)); fb[n + 't'] = target(...T(k)); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const mk = () => {
    pr = { bg: prog(BG), down: prog(DOWN), blur: prog(BLUR), fin: prog(FIN) }; if (!pr.bg || !pr.down || !pr.blur || !pr.fin) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tS = tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); fb = {}; return true;
  };
  const open = (q) => { let g = null; try { g = q.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: !!VI.testing }); } catch (e) { g = null; } if (g) q.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (q === out) P.lose(); }); return g; };
  const pen = (q, o) => { ink = P.ink = q; c = q.getContext('2d', o); };
  P.init = (canvas) => {
    host = out = canvas; qual = U.clamp((opt().q || 1) * 1.1, 0.6, 1); pen(document.createElement('canvas')); gl = open(out); P.ok = !!gl && mk(); if (!P.ok) { P.lose(); P.hold = P.note = 0; }
    P.size(); addEventListener('resize', P.size); addEventListener('orientationchange', () => setTimeout(P.size, 200));
  };

  // ---- when the graphics chip gives up ----
  // That can happen at any time: too much work, a new driver, another program. The browser then shows an empty white canvas, and sometimes it never
  // gives the picture back. So there is a second canvas on top that needs no graphics chip. It takes over at once with a simple look, after a short stop so that
  // nobody dies blind. The full look comes back by itself, with fewer pixels, and waits longer each time it breaks.
  const layer = (z) => { const q = document.createElement('canvas'); q.style.cssText = `position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none;background:#000;z-index:${z}`; q.setAttribute('aria-hidden', 'true'); document.body.appendChild(q); return q; };
  const swap = (soft) => { P.soft = soft; for (const f of VI.fresh) f(); P.size(); };
  P.lose = () => {
    if (P.soft) return; P.ok = false; P.hold = 1.1; P.note = 5; again = now() + (document.hidden ? 1 : [9, 70, 180][min(P.drops++, 2)]) * 1000; qual = opt().q = max(0.6, qual * 0.8); VI.store();
    easy = easy || layer(2); easy.style.display = 'block'; pen(easy, { alpha: false, willReadFrequently: true }); swap(true); for (const s of (VI.F && VI.F.souls) || []) s.inv = max(s.inv || 0, 0.8);
  };
  // called for every frame. Never comes back while you are dodging, unless that takes too long
  P.mend = () => {
    if (!P.soft || now() < again || (VI.F && VI.F.ctl && now() < again + 20000)) return; let q = out; if (!gl || gl.isContextLost()) { q = layer(1); gl = open(q); } if (!gl || !mk()) { if (q !== out) q.remove(); gl = null; again = now() + 20000; return; }
    if (q !== out) { if (out === host) host.width = host.height = 1; else out.remove(); out = q; } P.ok = true; fb = {}; pen(document.createElement('canvas')); swap(false); easy.style.display = 'none'; P.hold = 0.3; P.note = 0;
  };
  P.size = () => {
    const W = max(1, innerWidth), H = max(1, innerHeight), dpr = min(window.devicePixelRatio || 1, 2); view.W = W; view.H = H; view.portrait = H > W * 1.05 && VI.touch; const top = view.portrait ? 46 : 0;
    view.s = view.portrait ? min(W / 648, (H * 0.66) / 486) : min(W / 664, H / 502); view.cx = W / 2; view.cy = view.portrait ? top + view.s * 243 : H / 2; P.k = P.soft ? max(0.5, min(1, Math.sqrt(640000 / (W * H)))) : max(0.6, min(dpr, Math.sqrt(1600000 / (W * H))) * qual);
    const w = round(W * P.k), h = round(H * P.k); if (ink.width !== w || ink.height !== h) { ink.width = w; ink.height = h; } if (P.ok && (out.width !== w || out.height !== h || !fb.bg)) { out.width = w; out.height = h; targets(); }
  };
  // slow machine: fewer pixels, and the next time it starts with them
  P.watch = (ms) => { if (VI.testing || P.soft) return; avg += (min(ms, 60) - avg) * 0.03; since += ms; if (avg > 21 && since > 1200 && qual > 0.6) { qual = opt().q = max(0.6, qual * 0.84); avg = 16; since = 0; VI.store(); P.size(); } };
  P.toStage = (x, y) => { const d = view.s * cam.z, X = (x - view.cx) / d, Y = (y - view.cy) / d, a = cam.r, ca = cos(a), sa = sin(a); return [X * ca + Y * sa + cam.x, -X * sa + Y * ca + cam.y]; };
  // visible area in stage units
  P.bounds = () => { const d = view.s * cam.z; return { l: cam.x - view.cx / d, r: cam.x + (view.W - view.cx) / d, t: cam.y - view.cy / d, b: cam.y + (view.H - view.cy) / d }; };
  const ox = () => cam.x - cam.sx + sin(cam.t * 0.37) * 5 * cam.sway, oy = () => cam.y - cam.sy + sin(cam.t * 0.53) * 3.4 * cam.sway, or = () => cam.r + sin(cam.t * 0.29) * 0.007 * cam.sway;
  const xf = (g, k) => { const s = view.s * cam.z * k, r = or(), ca = cos(r) * s, sa = sin(r) * s, x = ox(), y = oy(); g.setTransform(ca, sa, -sa, ca, view.cx * k - (x * ca - y * sa), view.cy * k - (x * sa + y * ca)); };
  cam.step = (dt) => {
    cam.t += dt; for (const k of ['x', 'y', 'z', 'r']) cam[k] = U.damp(cam[k], cam['t' + k], cam.k, dt); cam.shake = max(0, U.damp(cam.shake, 0, 5.5, dt) - dt * 0.6); const a = cam.shake * (P.calm ? 0.35 : 1); cam.sx = U.rnd(-a, a); cam.sy = U.rnd(-a, a);
    for (let i = 0; i < 3; i++) P.tint[i] = U.damp(P.tint[i], P.tintTo[i], 2.2, dt); P.ab = U.damp(P.ab, 0, 5, dt); for (const q in P.goal) { const g = P.goal[q]; P[q] = U.damp(P[q], g[0], g[1], dt); if (Math.abs(P[q] - g[0]) < 0.002) { P[q] = g[0]; delete P.goal[q]; } } P.flash = max(0, P.flash - dt * 4.5); for (const w of P.waves) { w.r += w.v * dt; w.t += dt; } if (P.waves.length) P.waves = P.waves.filter((w) => w.t < w.l);
  };
  cam.to = (x, y, z = 1, r = 0, k = 7) => { cam.tx = x; cam.ty = y; cam.tz = z; cam.tr = r; cam.k = k; }; cam.home = (k = 7) => cam.to(320, 240, 1, 0, k); cam.cut = () => { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; cam.r = cam.tr; }; cam.hit = (a) => { cam.shake = max(cam.shake, a); P.ab = max(P.ab, a * 0.16); };
  // a ripple that runs through the picture
  P.wave = (x, y, a = 12, v = 620, l = 0.6) => { P.waves.push({ x, y, r: 4, a, v, l, t: 0 }); if (P.waves.length > 4) P.waves.shift(); };
  P.begin = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (P.soft) { c.fillStyle = '#000'; c.fillRect(0, 0, ink.width, ink.height); } else c.clearRect(0, 0, ink.width, ink.height); xf(c, P.k); if (P.soft) I.glow(c, P.eye[0], P.eye[1], 360, '#' + P.tint.map((v) => ('0' + (min(4, round(v * 4)) * 60).toString(16)).slice(-2)).join(''), 0.1 + 0.35 * P.void); return c; };
  P.screen = (g = c) => { g.setTransform(P.k, 0, 0, P.k, 0, 0); }; P.world = () => xf(c, P.k);
  const use = (q, to) => { gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : out.width, to ? to.h : out.height); return q.loc; }, bind = (u, t, l) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, u); }, go = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  // the simple look: no smoke, no glow around bright things, no broken glass. What matters for the fight stays: darkness, flashes, turned colours, red edges
  const simple = () => {
    const b = P.bounds(), L = P.light, all = (s, a) => { if (a < 0.005) return; c.globalAlpha = min(1, a); c.fillStyle = s; c.fillRect(b.l - 40, b.t - 40, b.r - b.l + 80, b.b - b.t + 80); c.globalAlpha = 1; }, ring = (x, y, r1, r2, col) => { const g = c.createRadialGradient(x, y, r1, x, y, r2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col); return g; }; xf(c, P.k); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (L.a > 0.01) all(ring(L.x, L.y, max(1, L.r) * 0.72, max(1, L.r) * 1.08, '#000'), L.a); if (P.inv > 0.02 && !P.calm) { c.globalCompositeOperation = 'difference'; all('#fff', P.inv); c.globalCompositeOperation = 'source-over'; } if (P.red > 0.02) all(ring(320, 240, 190, 520, '#c0000c'), P.red); all('#fff', P.calm ? min(0.12, P.flash) : P.flash * 0.9); all('#000', 1 - P.bright);
    if (P.note > 0) { c.fillStyle = '#000'; c.fillRect(76, 0, 488, 16); I.text(c, 'THE PICTURE BROKE. THIS TIME IT WAS NOT HIM. SIMPLE LOOK FOR A WHILE.', 320, 11.5, 9.5, { al: 0.5, w: 1.7, col: I.YELLOW, a: 0.2 }); }
  };
  P.end = () => {
    if (!P.ok) { simple(); return; }
    const k = P.k, soft = P.calm ? 0.35 : 1, T = I.t % 600, x = ox(), y = oy(), r = or(); let l;
    gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tS); if (tS.w !== ink.width || tS.h !== ink.height) { tS.w = ink.width; tS.h = ink.height; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, ink); // into the same memory again
    l = use(pr.bg, fb.bg); gl.uniform2f(l.R, out.width, out.height); gl.uniform2f(l.C, view.cx * k, view.cy * k); gl.uniform2f(l.X, x * 0.82 + 320 * 0.18, y * 0.82 + 240 * 0.18); gl.uniform2f(l.Y, P.eye[0], P.eye[1]); gl.uniform1f(l.T, T); gl.uniform1f(l.S, view.s * k); gl.uniform1f(l.Z, 1 + (cam.z - 1) * 0.5); gl.uniform1f(l.A, r * 0.7); gl.uniform1f(l.V, P.void); gl.uniform1f(l.N, P.spin); gl.uniform1f(l.J, P.rays); gl.uniform3f(l.K, P.tint[0], P.tint[1], P.tint[2]); go();
    l = use(pr.down, fb.a); bind(0, tS, l.I); gl.uniform2f(l.D, 1 / out.width, 1 / out.height); go(); const blur = (a, b, n = 1) => { const q = use(pr.blur, b); for (let i = 0; i < n; i++) { use(pr.blur, b); bind(0, a.t, q.I); gl.uniform2f(q.D, 1 / a.w, 0); go(); use(pr.blur, a); bind(0, b.t, q.I); gl.uniform2f(q.D, 0, 1 / a.h); go(); } }, copy = (a, b) => { const q = use(pr.blur, b); bind(0, a.t, q.I); gl.uniform2f(q.D, 0.7 / b.w, 0.7 / b.h); go(); };
    blur(fb.a, fb.at); copy(fb.a, fb.b); blur(fb.b, fb.bt); copy(fb.b, fb.c); blur(fb.c, fb.ct);
    l = use(pr.fin, null); bind(0, tS, l.I); bind(1, fb.bg.t, l.B); bind(2, fb.a.t, l.E); bind(3, fb.b.t, l.M); bind(4, fb.c.t, l.O);
    gl.uniform2f(l.R, out.width, out.height); gl.uniform2f(l.C, view.cx * k, view.cy * k); gl.uniform2f(l.X, x, y); gl.uniform2f(l.Y, P.eye[0], P.eye[1]); gl.uniform1f(l.T, T); gl.uniform1f(l.S, view.s * k); gl.uniform1f(l.Z, cam.z); gl.uniform1f(l.A, r); gl.uniform1f(l.G, P.glitch * soft); gl.uniform1f(l.H, P.shatter); gl.uniform1f(l.N, P.calm ? 0 : P.inv); gl.uniform1f(l.Q, P.crt); gl.uniform1f(l.F, P.calm ? min(0.12, P.flash) : P.flash); gl.uniform1f(l.W, P.red); gl.uniform1f(l.U, (0.12 + P.ab) * soft); gl.uniform1f(l.J, P.zoom); gl.uniform1f(l.L1, P.bright * (P.calm ? 1 - 0.4 * P.inv : 1)); gl.uniform1f(l.GL, P.glow); gl.uniform4f(l.L, P.light.x, P.light.y, max(1, P.light.r), P.light.a);
    const W = new Float32Array(16); P.waves.forEach((w, i) => { const q = 1 - w.t / w.l; W.set([w.x, w.y, w.r, w.a * q * soft], i * 4); }); gl.uniform4fv(l.V, W); go();
  };
  P.reset = () => { P.goal = {}; Object.assign(P, ZERO); P.light.a = 0; P.waves.length = 0; cam.home(); cam.cut(); cam.shake = 0; };
  // slide screen numbers to new values: P.fx({ zoom: 0.6, rays: 1 }, speed)
  P.fx = (o, k = 6) => { for (const q in o) P.goal[q] = [o[q], k]; };
  P.setTint = (r, g, b, now) => { P.tintTo = [r, g, b]; if (now) P.tint = [r, g, b]; };

  // blood that stays where it landed
  const st = (VI.stains = { cv: null, g: null, n: 0 }); st.init = () => { st.cv = I.sheet(960, 720); st.g = st.cv.g; st.g.scale(1.5, 1.5); st.n = 0; }; VI.fresh.push(st.init); st.clear = () => { st.g.clearRect(0, 0, 640, 480); st.n = 0; };
  st.add = (x, y, r, col = I.BLOOD) => { I.splat(st.g, x, y, r, col, U.rnd(999)); st.n++; }; st.drip = (x, y, l, w = 3, col = I.BLOOD) => I.brush(st.g, [x, y, x + U.rnd(-1, 1), y + l * 0.5, x, y + l], w, { fill: col, t1: 1, t0: 0.7 }); st.draw = (g) => { if (st.n) g.drawImage(st.cv, 0, 0, 640, 480); };
})();
