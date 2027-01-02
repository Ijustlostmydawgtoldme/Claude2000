// Stickmen. Black limbs like in the owner's pictures; on a black screen a thin rim of light makes them readable.
// Trollge has elbows wherever he wants them.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, { sin, cos, PI, abs, min, max, hypot, atan2 } = Math;
  const RIM = '#d3daf0', CORE = '#07070b';
  // strokes the path that "fn" puts down twice: light first, black on top, moved a little so one side is brighter
  VI.rim = (c, fn, w, o = {}) => { const e = o.edge || min(2.1, 0.9 + w * 0.16); c.lineCap = c.lineJoin = 'round'; c.beginPath(); fn(c); c.lineWidth = w + e * 2; c.strokeStyle = o.rim || RIM; c.stroke(); c.save(); c.translate(-e * 0.3, e * 0.22); c.beginPath(); fn(c); c.lineWidth = w; c.strokeStyle = o.core || CORE; c.stroke(); c.restore(); };
  // colours of things that hurt: 0 white, 1 blue (do not move), 2 orange (keep moving)
  VI.ruleRim = (r) => (r === 1 ? { rim: I.BLUE, core: '#04283c' } : r === 2 ? { rim: I.ORANGE, core: '#3d1d02' } : { rim: RIM, core: CORE });

  // points of a limb from (x0,y0) to (x1,y1). bow: how far it bends; br: extra joints at wrong angles
  VI.limbPts = (x0, y0, x1, y1, o = {}) => {
    const dx = x1 - x0, dy = y1 - y0, d = hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, bow = o.bow || 0, br = o.br || 0, s = o.seed || 1, p = [x0, y0];
    if (br) { const n = br + 1; for (let i = 1; i < n; i++) { const t = i / n, a = (i % 2 ? 1 : -1) * (14 + 16 * U.hash(s + i)) * (o.ba || 1); p.push(x0 + dx * t + nx * (a + bow * sin(t * PI)), y0 + dy * t + ny * (a + bow * sin(t * PI))); } } else for (let i = 1; i < 4; i++) { const t = i / 4; p.push(x0 + dx * t + nx * bow * sin(t * PI), y0 + dy * t + ny * bow * sin(t * PI)); }
    p.push(x1, y1); return p;
  };
  VI.limb = (c, x0, y0, x1, y1, o = {}) => {
    const q = VI.limbPts(x0, y0, x1, y1, o), w = o.w || 4.4, br = o.br || 0, n = q.length, a = atan2(q[n - 1] - q[n - 3], q[n - 2] - q[n - 4]);
    VI.rim(c, () => { br ? I.poly(c, q, false) : I.curve(c, q, false); if (br) for (let i = 2; i < n - 2; i += 2) { c.moveTo(q[i] + w * 0.45, q[i + 1]); c.arc(q[i], q[i + 1], w * 0.45, 0, 7); } if (o.fing > 0.02) VI.handPath(c, q[n - 2], q[n - 1], a, o.fing * (o.hs || 1), o); }, w, o); return q;
  };
  // a hand with too long fingers
  VI.handPath = (c, x, y, a, s, o = {}) => { const g = o.grip || 0, k = (o.seed || 1) + (o.still ? 0 : I.t * 0); for (let i = 0; i < 5; i++) { const sp = (i - 2) * (0.42 - 0.12 * g) + (i === 0 ? -0.35 : 0), l = (i === 0 ? 12 : 21 - abs(i - 2.4) * 2.8) * s, a1 = a + sp + sin(I.t * 2.1 + i * 1.7 + k) * 0.05, a2 = a1 + (i < 2 ? 1 : -1) * (0.2 + 1.3 * g) * (i === 0 ? -1 : 1) * 0.7, mx = x + cos(a1) * l * 0.5, my = y + sin(a1) * l * 0.5; c.moveTo(x, y); c.lineTo(mx, my); c.lineTo(mx + cos(a2) * l * 0.62, my + sin(a2) * l * 0.62); } };
  VI.hand = (c, x, y, a, s, o = {}) => VI.rim(c, () => VI.handPath(c, x, y, a, s, o), (o.w || 4.4) * 0.72, o);

  // ---- the boss. x, y = where his neck starts ----
  class Boss {
    constructor() { this.face = new VI.Ge(); this.face.set('calm').snap(); this.x = 320; this.y = 150; this.tx = 320; this.ty = 150; this.s = 0.62; this.ts = 0.62; this.r = 0; this.tr = 0; this.k = 7; this.t = 0; this.show = 1; this.sway = 1; this.hip = 0; this.fing = 0; this.br = 0; this.arms = [{ x: -112, y: 104, bow: 24 }, { x: 104, y: 104, bow: -22 }]; for (const a of this.arms) { a.tx = a.x; a.ty = a.y; a.tb = a.bow; a.k = 8; } this.legs = 1; this.hurt = 0; this.headless = false; this.neck = 0; this.bob = 0; this.jit = 0; this.ghost = 0; this.trail = []; this.hx = 0; this.hy = 0; this.glow = 0; }
    arm(i, x, y, bow, k = 10) { const a = this.arms[i]; a.tx = x; a.ty = y; if (bow !== undefined) a.tb = bow; a.k = k; }
    rest(k = 6) { this.arm(0, -112, 104, 24, k); this.arm(1, 104, 104, -22, k); this.tx = 320; this.ty = 150; this.ts = 0.62; this.tr = 0; this.k = 6; this.neck = 0; this.ghost = 0; }
    go(x, y, s = this.ts, k = 7) { this.tx = x; this.ty = y; this.ts = s; this.k = k; }
    step(dt) {
      this.t += dt; for (const k of ['x', 'y', 's', 'r']) this[k] = U.damp(this[k], this['t' + k], this.k, dt); for (const a of this.arms) { a.x = U.damp(a.x, a.tx, a.k, dt); a.y = U.damp(a.y, a.ty, a.k, dt); a.bow = U.damp(a.bow, a.tb, a.k, dt); } this.hurt = max(0, this.hurt - dt); this.face.step(dt); this.bob = this.face.ha > 0 ? abs(sin(this.t * 21)) * 5 : U.damp(this.bob, 0, 12, dt);
      this.tc = (this.tc || 0) + dt; if (this.tc > 0.045) { this.tc = 0; if (this.ghost > 0.02) { const h = this.head(); this.trail.push(h); if (this.trail.length > 7) this.trail.shift(); } else if (this.trail.length) this.trail.shift(); }
    }
    // where is the head right now?
    head() { const t = this.t, s = this.s; return [this.x + 10 * s + sin(t * 0.9) * 2 * this.sway + this.neck * 0.06 + this.hx, this.y - 78 * s - this.bob - this.neck + sin(t * 1.7) * 1.4 * this.sway + this.hy, this.r + sin(t * 0.7) * 0.03 * this.sway]; }
    hand(i) { const a = this.arms[i]; return [this.x + a.x * this.s / 0.62, this.y + a.y * this.s / 0.62]; }
    drawBody(c, front) {
      if (this.show < 0.01) return; const t = this.t, q = this.s / 0.62, x = this.x, y = this.y - this.bob * 0.5, w = 4.8 * q, sw = sin(t * 0.9) * 3 * this.sway, hx = x - 11 * q + sw * 0.4 + this.hip, hy = y + 112 * q; if (!front) {
        if (this.legs) for (const [f, kx] of [[-42, -6], [50, 6]]) { const fx = hx + f * q, fy = hy + 168 * q; VI.limb(c, hx, hy, fx, fy, { w, bow: kx * q, seed: 300 + f, br: this.br ? 1 : 0, ba: 0.6 }); c.save(); c.translate(fx, fy); c.beginPath(); const d = f < 0 ? -1 : 1; I.poly(c, [-4 * q, -3 * q, 6 * d * q, -4 * q, 13 * d * q, 6 * q, 14 * d * q, 13 * q, -10 * d * q, 13 * q, -9 * d * q, 2 * q], true); c.fillStyle = '#6f737d'; c.fill(); c.lineWidth = 2 * q; c.strokeStyle = RIM; c.stroke(); c.restore(); }
        const h = this.head(), p = [h[0] - 8 * this.s, h[1] + 76 * this.s, x, y + 4, x - 4 * q + sw * 0.2, y + 56 * q, hx, hy]; VI.rim(c, () => I.curve(c, p), w * 1.08);
      }
      const A = this.arms; for (let i = 0; i < A.length; i++) { const a = A[i]; if (!!a.front !== !!front) continue; VI.limb(c, x, y + 5 * q, x + a.x * q + (a.free ? 0 : sw), y + a.y * q - this.bob * 0.4, { w, bow: a.bow * q, br: a.br === undefined ? this.br : a.br, fing: a.fing === undefined ? this.fing : a.fing, grip: a.grip, hs: q * (a.hs || 1), seed: 40 + i * 13, ...(a.rule ? VI.ruleRim(a.rule) : null) }); }
    }
    draw(c) {
      if (this.show < 0.01) return; c.save(); c.globalAlpha = this.show; const h = this.head(); P.eye[0] = h[0]; P.eye[1] = h[1]; if (this.glow > 0.01) I.glow(c, h[0], h[1], 190 * this.s / 0.62, I.RED, this.glow * 0.5); this.drawBody(c, false);
      if (!this.headless) { if (this.trail.length) { this.trail.forEach((q, i) => { c.globalAlpha = this.show * this.ghost * 0.32 * ((i + 1) / this.trail.length); this.face.draw(c, q[0], q[1], this.s, q[2], { px: 200 }); }); c.globalAlpha = this.show; } const j = this.hurt > 0 ? U.rnd(-4, 4) : 0; this.face.draw(c, h[0] + j + U.rnd(-1, 1) * this.jit, h[1] + U.rnd(-1, 1) * this.jit, this.s, h[2]); } c.restore();
    }
    drawFront(c) { if (this.show > 0.01 && this.arms.some((a) => a.front)) this.drawBody(c, true); }
    lookAt(x, y) { const h = this.head(); this.face.look((x - h[0]) / 150, (y - h[1]) / 170); }
  }
  const P = VI.page; VI.Boss = Boss;

  // ---- Trollface's whole body, for hits and endings. Pose = angles of a simple skeleton (feet at y) ----
  const POSE = (VI.POSE = {
    stand: { la: [-0.42, 0.12], ra: [0.42, -0.12], ll: [-0.14, 0.05], rl: [0.16, -0.12], lean: 0 }, walk: { la: [-0.7, 0.5], ra: [0.6, -0.1], ll: [-0.5, 0.25], rl: [0.5, -0.1], lean: 0.06 }, punch: { la: [-1.1, 1.3], ra: [1.57, 0], ll: [-0.55, 0.2], rl: [0.5, -0.5], lean: 0.3 }, kick: { la: [-1.5, 0.3], ra: [1.3, -0.5], ll: [-0.25, 0.1], rl: [1.75, -0.1], lean: -0.35 }, point: { la: [-0.4, 0.2], ra: [1.75, -0.1], ll: [-0.16, 0.05], rl: [0.18, -0.12], lean: -0.05 }, fall: { la: [-2.5, 0.4], ra: [2.3, -0.3], ll: [-0.7, 0.6], rl: [0.9, -0.9], lean: -0.6 }, sit: { la: [-0.5, 0.9], ra: [0.5, -0.9], ll: [1.35, -1.25], rl: [1.5, -1.3], lean: -0.08 }, slap: { la: [-0.8, 0.5], ra: [2.6, -0.6], ll: [-0.4, 0.1], rl: [0.45, -0.3], lean: 0.12 }, shrug: { la: [-1.0, -0.9], ra: [1.0, 0.9], ll: [-0.14, 0.05], rl: [0.16, -0.12], lean: 0 }, fly: { la: [-2.9, 0.1], ra: [2.9, -0.1], ll: [-0.1, 0.1], rl: [0.12, -0.1], lean: 0 }, dance: { la: [-2.3, -0.8], ra: [1.2, 0.9], ll: [-0.5, 0.7], rl: [0.3, -0.2], lean: 0.12 },
  });
  class Man {
    constructor() { this.face = new VI.Troll(); this.p = JSON.parse(JSON.stringify(POSE.stand)); this.to = POSE.stand; this.k = 12; this.x = 0; this.y = 0; this.s = 1; this.r = 0; this.flip = 1; this.headR = 0; this.t = 0; }
    pose(n, k = 12) { this.to = POSE[n]; this.k = k; return this; }
    step(dt) { this.t += dt; const a = this.p, b = this.to; for (const k of ['la', 'ra', 'll', 'rl']) for (let i = 0; i < 2; i++) a[k][i] = U.damp(a[k][i], b[k][i], this.k, dt); a.lean = U.damp(a.lean, b.lean, this.k, dt); this.face.step(dt); }
    // s = 1: about 170 tall. y = the feet
    draw(c, o = {}) {
      const p = this.p, t = this.t, br = sin(t * 2.2) * 0.8; c.save(); c.translate(this.x, this.y); c.rotate(this.r); c.scale(this.s * this.flip, this.s); const leg = 27, tor = 58, arm = 30, hy = -52 + br * 0.3, nx = sin(p.lean) * tor, ny = hy - cos(p.lean) * tor + br * 0.5;
      const two = (x, y, a, b, l, foot) => { const x1 = x + sin(a) * l, y1 = y + cos(a) * l, x2 = x1 + sin(a + b) * l, y2 = y1 + cos(a + b) * l; c.moveTo(x, y); c.quadraticCurveTo(x1, y1, x2, y2); if (foot) c.lineTo(x2 + foot * 10, y2 + 0.5); };
      VI.rim(c, () => { two(0, hy, p.ll[0], p.ll[1], leg, -1); two(0, hy, p.rl[0], p.rl[1], leg, 1); c.moveTo(0, hy); c.quadraticCurveTo(nx * 0.5 - 1, (hy + ny) / 2, nx, ny); two(nx, ny + 2, p.la[0] + p.lean, p.la[1], arm, 0); two(nx, ny + 2, p.ra[0] + p.lean, p.ra[1], arm, 0); }, 4.2, o);
      if (!o.headless) this.face.draw(c, nx + 2, ny - 26 - br * 0.3, 0.36, p.lean * 0.5 + this.headR, { ...o.head }); c.restore(); this.hx = this.x + (nx + 2) * this.s * this.flip; this.hy = this.y + (ny - 26) * this.s;
    }
  }
  VI.Man = Man;
})();
