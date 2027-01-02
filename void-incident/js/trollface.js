// Trollface: the owner's picture, traced, and bent as a whole.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, { PI, abs, min, max, floor, exp, sin } = Math, H = U.hash, ss = (a, b, v) => { const t = U.sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // ---- Trollface: the traced picture, bent ----
  const TF = VI.faces.troll, HEAD = TF[0];
  const EXT = (VI.EXT = { grin: {}, smug: { brow: 0.5, tilt: -0.1, wide: 0.1 }, hurt: { eyes: 0.35, wide: 0.12, mouth: 0.82, sx: 1.07, sy: 0.9 }, shock: { eyes: 1.5, mouth: 1.25, sy: 1.06 }, laugh: { eyes: 0.5, mouth: 1.3, tilt: -0.16 }, mean: { eyes: 0.7, brow: -0.8, wide: 0.16 }, dead: { eyes: 0.2, mouth: 0.6, sy: 0.86, sx: 1.1 }, sad: { eyes: 0.75, mouth: 0.55, brow: -0.5, sy: 1.05 } });
  const B2 = { eyes: 1, mouth: 1, wide: 0, brow: 0, tilt: 0, sx: 1, sy: 1, melt: 0 };
  class Troll {
    constructor() { this.p = { ...B2 }; this.to = { ...B2 }; this.k = 14; this.t = 0; this.marks = {}; }
    set(n, k = 14, more) { this.name = n; this.k = k; this.to = { ...B2, ...EXT[n], ...more }; return this; }
    step(dt) { this.t += dt; for (const k in B2) this.p[k] = U.damp(this.p[k], this.to[k], this.k, dt); }
    // o.bold: thicker lines for very small sizes; o.ring: coloured outline; o.marks: what adaptation did to him
    draw(c, X, Y, S = 1, R = 0, o = {}) {
      const p = this.p, t = this.t, j = o.j === undefined ? 0.5 : o.j, M = o.marks || this.marks; let k = 0;
      const W = (x, y) => {
        if (y < -18 && y > -62) { const cx = x < -8 ? -44 : 20, g = exp(-((x - cx) ** 2) / 900 - ((y + 39) ** 2) / 260); y += (y + 38) * (p.eyes - 1) * g; x += (x - cx) * (p.eyes - 1) * 0.25 * g; }
        if (y < -45) { const g = ss(-45, -62, y) * (1 - ss(-80, -92, y)); y -= p.brow * 9 * g * (x > 0 ? 1 : -0.35); }
        { const my = 14 - (x - 0) * 0.13, g = exp(-((y - my) ** 2) / 1500) * (1 - ss(78, 102, abs(x))); y = my + (y - my) * (1 + (p.mouth - 1) * g); } x *= 1 + p.wide * ss(-20, 30, y) * 0.6;
        if (p.melt) y += p.melt * (10 + 30 * H(floor((x + 120) / 15)) + 7 * sin(x * 0.14 + t * 3)) * ss(-80, 70, y);
        k++; return [x * p.sx + I.n(k * 2.3) * j, y * p.sy + I.n(k * 4.9 + 5) * j];
      };
      c.save(); c.translate(X, Y); c.rotate(R + p.tilt); c.scale(S, S); c.lineJoin = 'round';
      const trace = (q) => { for (let i = 0; i < q.length; i += 2) { const a = W(q[i], q[i + 1]); i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1]); } c.closePath(); };
      if (o.feet) VI.feet(c, o.feet);
      k = 0; c.beginPath(); trace(HEAD); if (o.ring) { c.lineWidth = o.rw || 14; c.strokeStyle = o.ring; c.stroke(); } c.fillStyle = o.fill || I.FPAP; c.fill();
      c.save(); c.clip(); if (o.under) o.under(c, W); c.restore();
      k = 0; c.beginPath(); for (const q of TF) trace(q); c.fillStyle = o.ink || I.FINK; c.fill('evenodd'); if (o.bold) { c.lineWidth = o.bold; c.strokeStyle = o.ink || I.FINK; c.stroke(); }
      if (o.over) o.over(c, W); c.restore();
    }
  }
  VI.Troll = Troll; VI.trollHead = HEAD;
  // the soul: the same drawing without the fine lines, readable at 24 pixels
  const box = (q) => { let a = 1e9, b = -1e9, e = 1e9, d = -1e9; for (let i = 0; i < q.length; i += 2) { a = min(a, q[i]); b = max(b, q[i]); e = min(e, q[i + 1]); d = max(d, q[i + 1]); } return [a, b, e, d]; }, mb = box(TF[2]);
  VI.trollMini = [TF[2], TF[3], TF[4], ...TF.slice(6).filter((q) => { const b = box(q); return b[0] > mb[0] && b[1] < mb[1] && b[2] > mb[2] && b[3] < mb[3] && (b[1] - b[0]) * (b[3] - b[2]) > 120; })];
})();
