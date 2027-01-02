// Drawing tools: lines, blots, glow and the game's own hand-written letters. White on black; colours mean something:
// white always hurts, blue hurts if you move, orange hurts if you stand still, green heals, red is blood (and you).
'use strict';
(() => {
  const VI = (window.VI = window.VI || {});
  const { sin, cos, PI, floor, abs, min, max, sqrt, atan2 } = Math, TAU = PI * 2;
  const U = (VI.u = {
    TAU, clamp: (v, a, b) => (v < a ? a : v > b ? b : v), sat: (v) => (v < 0 ? 0 : v > 1 ? 1 : v), lerp: (a, b, t) => a + (b - a) * t, mix: (a, b, t) => a + (b - a) * t,
    ease: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) * (1 - t) * (1 - t), inn: (t) => t * t * t, back: (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
    rnd: (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), int: (a, b) => floor(a + Math.random() * (b - a + 1)), pick: (a) => a[floor(Math.random() * a.length)],
    hash: (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); }, damp: (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt),
    shuffle: (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; },
    ang: (a) => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; },
  });
  const I = (VI.ink = { INK: '#fff', PAPER: '#000', RED: '#ff1f38', BLOOD: '#b00018', GREY: '#8c8c8c', BLUE: '#25b9ff', ORANGE: '#ff8c1a', GREEN: '#38ff7c', YELLOW: '#ffe21f', PURPLE: '#b14dff', FINK: '#000', FPAP: '#fff', boil: 0, t: 0, wob: 0.55 });
  const H = U.hash, N = (n) => H(n) * 2 - 1;
  I.tick = (dt) => { I.t += dt; I.boil = floor(I.t * 7.5) % 64; };
  I.n = (k) => N(k + I.boil * 17.3); // noise that changes with the boil

  // ---- paths. Points are flat arrays [x, y, x, y ...] ----
  I.poly = (c, p, closed = true) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (closed) c.closePath(); };
  // a curve through every point (Catmull-Rom)
  I.curve = (c, p, closed = false, k = 1 / 6) => {
    const n = p.length / 2; if (n < 3) return I.poly(c, p, closed); const X = (i) => p[(closed ? (i + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i) * 2], Y = (i) => p[(closed ? (i + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i) * 2 + 1];
    c.moveTo(p[0], p[1]); for (let i = 0; i < (closed ? n : n - 1); i++) c.bezierCurveTo(X(i) + (X(i + 1) - X(i - 1)) * k, Y(i) + (Y(i + 1) - Y(i - 1)) * k, X(i + 1) - (X(i + 2) - X(i)) * k, Y(i + 1) - (Y(i + 2) - Y(i)) * k, X(i + 1), Y(i + 1)); if (closed) c.closePath();
  };
  I.jit = (p, a, seed = 0) => { const o = new Array(p.length); for (let i = 0; i < p.length; i++) o[i] = p[i] + I.n(seed + i * 3.7) * a * I.wob; return o; };
  // brush stroke: a filled shape whose width swells and tapers, like a real pen
  I.brush = (c, p, w, o = {}) => {
    const n = p.length / 2; if (n < 2) return; const t0 = o.t0 === undefined ? 0.35 : o.t0, t1 = o.t1 === undefined ? 0.25 : o.t1, s = o.seed || 0, L = [], R = [];
    for (let i = 0; i < n; i++) { const a = max(0, i - 1) * 2, b = min(n - 1, i + 1) * 2; let dx = p[b] - p[a], dy = p[b + 1] - p[a + 1]; const l = sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l; const t = i / (n - 1), q = w * 0.5 * (t < 0.2 ? U.lerp(t0, 1, t / 0.2) : t > 0.8 ? U.lerp(t1, 1, (1 - t) / 0.2) : 1) * (1 + I.n(s + i * 5.1) * 0.22 * I.wob); L.push(p[i * 2] - dy * q, p[i * 2 + 1] + dx * q); R.push(p[i * 2] + dy * q, p[i * 2 + 1] - dx * q); }
    for (let i = n - 1; i >= 0; i--) L.push(R[i * 2], R[i * 2 + 1]); c.beginPath(); I.curve(c, L, true); c.fillStyle = o.fill || I.INK; c.fill();
  };
  // straight-ish hand-drawn line
  I.line = (c, x0, y0, x1, y1, w = 3, o = {}) => { const d = Math.hypot(x1 - x0, y1 - y0), n = max(2, min(9, floor(d / 34) + 2)), p = [], s = o.seed || floor(x0 * 3 + y0 * 7), nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1), a = (o.a === undefined ? 1 : o.a) * I.wob; for (let i = 0; i < n; i++) { const t = i / (n - 1), q = i && i < n - 1 ? I.n(s + i * 9.1) * a : 0; p.push(x0 + (x1 - x0) * t + nx * q, y0 + (y1 - y0) * t + ny * q); } I.brush(c, p, w, { t0: 0.8, t1: 0.8, seed: s, ...o }); };
  I.stroke = (c, p, w, col = I.INK, closed = false) => { c.beginPath(); I.curve(c, p, closed); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
  I.rect = (c, x, y, w, h, t = 3, o = {}) => { const s = o.seed || 1, j = (k) => I.n(s + k) * (o.j === undefined ? 0.9 : o.j) * I.wob; if (o.back) { c.fillStyle = o.back; c.fillRect(x, y, w, h); } const e = t * 0.4; I.line(c, x - e + j(1), y + j(2), x + w + e + j(3), y + j(4), t, { seed: s + 10, ...o }); I.line(c, x + w + j(3), y - e + j(4), x + w + j(5), y + h + e + j(6), t, { seed: s + 20, ...o }); I.line(c, x + w + e + j(5), y + h + j(6), x - e + j(7), y + h + j(8), t, { seed: s + 30, ...o }); I.line(c, x + j(7), y + h + e + j(8), x + j(1), y - e + j(2), t, { seed: s + 40, ...o }); };
  I.disc = (c, x, y, r, col = I.INK, seed = 0, rough = 0.06) => { const p = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = r * (1 + I.n(seed + i * 2.3) * rough); p.push(x + cos(a) * q, y + sin(a) * q); } c.beginPath(); I.curve(c, p, true); c.fillStyle = col; c.fill(); };
  // blot of ink or blood with satellites; shape fixed by seed
  I.splat = (c, x, y, r, col = I.BLOOD, seed = 1) => { const p = [], n = 26; for (let i = 0; i < n; i++) { const a = ((i + H(seed + i * 3.1) * 0.5) / n) * TAU, h = H(seed + i * 1.7), q = r * (0.56 + 0.13 * sin(a * 3 + seed) + 0.09 * sin(a * 5 + seed * 2.3) + (i % 4 === 1 ? h * 0.5 : h * 0.12)); p.push(x + cos(a) * q, y + sin(a) * q * 0.88); } c.beginPath(); I.curve(c, p, true); for (let i = 0; i < 4; i++) { const a = H(seed + i * 7.7) * TAU, d = r * (0.75 + H(seed + i * 2.9) * 0.45), q = r * (0.1 + 0.1 * H(seed + i)); c.moveTo(x + cos(a) * d + q, y + sin(a) * d); c.arc(x + cos(a) * d, y + sin(a) * d, q, 0, TAU); } for (let i = 0; i < 16; i++) { const a = H(seed + i * 9.3) * TAU, d = r * (0.95 + H(seed + i * 4.1) ** 2 * 2), q = r * (0.03 + H(seed + i * 6.7) ** 3 * 0.17); c.moveTo(x + cos(a) * d + q, y + sin(a) * d); c.arc(x + cos(a) * d, y + sin(a) * d, q, 0, TAU); } c.fillStyle = col; c.fill(); };
  // hatching inside a clip, used for warnings
  I.hatch = (c, x, y, w, h, gap = 9, lw = 1.5, col = I.RED, off = 0) => { c.beginPath(); for (let d = -h + (off % gap); d < w; d += gap) { c.moveTo(x + d, y + h); c.lineTo(x + d + h, y); } c.lineWidth = lw; c.strokeStyle = col; c.stroke(); };

  // small pictures that are drawn once and then used often. Everybody who keeps some adds a function to VI.fresh that throws them away:
  // when the graphics chip gives up, they are empty and have to be drawn again
  I.sheet = (w, h) => { const q = document.createElement('canvas'); q.width = w; q.height = h; q.g = q.getContext('2d', VI.page && VI.page.soft ? { willReadFrequently: true } : undefined); return q; };
  VI.fresh = [() => { for (const k in glows) delete glows[k]; }];

  // soft light, stamped from a small picture. add: shines through everything under it
  const glows = {}; I.glow = (c, x, y, r, col = I.INK, a = 1, add = true) => { let g = glows[col]; if (!g) { g = glows[col] = I.sheet(128, 128); const q = g.g, m = /^#(..)(..)(..)$/.exec(col.length === 4 ? '#' + col[1] + col[1] + col[2] + col[2] + col[3] + col[3] : col).slice(1).map((v) => parseInt(v, 16)).join(','), d = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const t = i / 8; d.addColorStop(t, `rgba(${m},${(Math.pow(1 - t, 2.4) * 0.9).toFixed(3)})`); } q.fillStyle = d; q.fillRect(0, 0, 128, 128); } const o = c.globalCompositeOperation, w = c.globalAlpha; if (add) c.globalCompositeOperation = 'lighter'; c.globalAlpha = w * a; c.drawImage(g, x - r, y - r, r * 2, r * 2); c.globalAlpha = w; c.globalCompositeOperation = o; };

  // ---- lettering: every glyph is a few pen strokes on an 8 x 12 grid (base 17 digits: x then y). "~" means a smooth curve ----
  const G = {
    A: '0c408c 1878', B: '000c ~0050635606 ~0666896c0c', C: '~724012061a4c7a', D: '000c ~004084884c0c', E: '70000c7c 0656', F: '70000c 0656', G: '~724012061a4c7a 7a7747', H: '000c 808c 0686', I: '404c 2060 2c6c', J: '~60694c1b09', K: '000c 7007 258c', L: '000c7c', M: '0c0046808c', N: '0c008c80', O: '~4003094c898340', P: '0c00 ~0060836707', Q: '~4003094c898340 598d', R: '0c00 ~0060836707 378c', S: '~7240111446787b4c0a', T: '0080 404c', U: '~00081b4c7b8880', V: '004c80', W: '002c446c80', X: '008c 800c', Y: '0046 8046 464c', Z: '00800c8c',
    a: '~754415081b4c7a 747c', b: '000c ~063465786b3c0a', c: '~764415081b4c7a', d: '707c ~764415081b4c7a', e: '0878 ~78664415081b4c7a', f: '~7150323c 0464', g: '~764415081b4c7a ~747d5g2g0f', h: '000c ~063465787c', i: '444c 4142', j: '~545d3g1f 5152', k: '000c 6409 287c', l: '404c', m: '040c ~0624464c ~4664868c', n: '040c ~063465787c', o: '~4415081b4c7b887544', p: '040g ~063465786b3c0a', q: '747g ~764415081b4c7a', r: '040c ~073465', s: '~65441517586a4c0b', t: '~303a5c7b 0464', u: '~04091b4c7a 747c', v: '044c84', w: '042c466c84', x: '047c 740c', y: '044b 842g', z: '04740c7c',
    0: '~4013194c797340', 1: '13404c 1c7c', 2: '~03206073570c 0c8c', 3: '~0120607346 ~46796c2c0a', 4: '6c600888', 5: '701005 ~0544677a4c0b', 6: '~6123082c6c89662608', 7: '00803c', 8: '~401346794c19467340', 9: '~84662603206084692c',
    '.': '4b4c', ',': '~4b5c3e', '!': '4048 4b4c', '?': '~032060734648 4b4c', "'": '4043', '"': '3033 5053', '-': '1767', _: '0c8c', ':': '4546 4b4c', ';': '4546 ~4b5c3e', '*': '4248 1377 1773', '/': '800c', '%': '800c 0013 798a', '(': '~6033396c', ')': '~2053592c', '+': '4349 1676', '=': '1474 1878', '>': '12761a', '<': '72167a', '#': '302c 605c 0484 0888', '[': '60202c6c', ']': '20606c2c', '&': '~8c234063082c5c87', '^': '134073', '~': '~07266784', '\u2192': '0686 538659', '\u221e': '~462406284684866846',
  };
  const V = (ch) => parseInt(ch, 17), glyph = {};
  for (const k in G) { let a = 99, b = -99; const st = G[k].split(' ').map((s) => { const sm = s[0] === '~', d = sm ? s.slice(1) : s, p = []; for (let i = 0; i + 1 < d.length; i += 2) { const x = V(d[i]), y = V(d[i + 1]); p.push(x, y); a = min(a, x); b = max(b, x); } return { p, sm }; }); glyph[k] = { st, a, w: max(b - a, 1.2) }; }
  glyph[' '] = { st: [], a: 0, w: 2.6 }; I.glyph = glyph;
  const SP = 3; // space between letters
  I.width = (s, size) => { const u = size / 12; let w = 0; for (const ch of String(s)) { const g = glyph[ch] || glyph['?']; w += (g.w + SP) * u; } return max(0, w - SP * u); };
  // o: col, w (pen width), a (wobble), al (align 0..1), each(i, ch) => {dx, dy, r, s, hide, col}, n (how many letters), seed
  I.text = (c, s, x, y, size = 17, o = {}) => {
    s = String(s); const u = size / 12, a = (o.a === undefined ? 0.35 : o.a) * I.wob, sd = o.seed || 0; let px = x - (o.al ? I.width(s, size) * o.al : 0), i = 0; const lim = o.n === undefined ? 1e9 : o.n; c.lineCap = c.lineJoin = 'round'; c.lineWidth = o.w || size * 0.135; c.strokeStyle = o.col || I.INK; c.beginPath(); let col = o.col || I.INK;
    for (const ch of s) {
      const g = glyph[ch] || glyph['?']; if (i >= lim) break; const e = o.each ? o.each(i, ch, px) : null;
      if (!e || !e.hide) {
        const ox = px + (e && e.dx ? e.dx : 0), oy = y + (e && e.dy ? e.dy : 0), k = e && e.s ? e.s : 1, r = e && e.r ? e.r : 0, cr = cos(r), sr = sin(r), mx = (g.w * u) / 2, my = -size / 2;
        if (e && e.col && e.col !== col) { c.stroke(); c.beginPath(); c.strokeStyle = col = e.col; } else if ((!e || !e.col) && col !== (o.col || I.INK)) { c.stroke(); c.beginPath(); c.strokeStyle = col = o.col || I.INK; }
        g.st.forEach((st, q) => { const p = new Array(st.p.length); for (let m = 0; m < st.p.length; m += 2) { const X = ((st.p[m] - g.a) * u - mx) * k + I.n(sd + i * 31 + q * 7 + m) * a, Y = ((st.p[m + 1] - 12) * u - my) * k + I.n(sd + i * 29 + q * 11 + m + 1) * a; p[m] = ox + mx + X * cr - Y * sr; p[m + 1] = oy + my + X * sr + Y * cr; } if (st.sm) I.curve(c, p, false); else I.poly(c, p, false); });
      }
      px += (g.w + SP) * u; i++;
    }
    c.stroke(); return px;
  };
  // break a line of text so that it fits
  I.wrap = (s, size, w) => { const out = []; for (const par of String(s).split('\n')) { let l = ''; for (const word of par.split(' ')) { const t = l ? l + ' ' + word : word; if (I.width(t, size) > w && l) { out.push(l); l = word; } else l = t; } out.push(l); } return out; };
})();
