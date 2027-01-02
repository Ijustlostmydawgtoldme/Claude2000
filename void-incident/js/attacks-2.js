// Phase 2. Seven attacks: clock hands, lights out, scissors, the choir, his nerves, the holes, the wrong way up.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, K = VI.K, P = VI.page, cam = VI.cam, { sin, cos, PI, abs, min, max, hypot, atan2, floor, round, sign } = Math, TAU = PI * 2, STEP = VI.STEP, R = U.rnd;
  const A = VI.ATK, snd = (n, o) => VI.snd(n, o), face = (n, k, m) => F.boss.face.set(n, k, m), hue = (r, g, b) => P.setTint(r, g, b), T = VI.T, D2 = { phase: 2, song: 'p2' };
  const none = () => 99; // for things that are only there to be looked at
  const show = (o) => F.add({ sd: none, dmg: 0, life: 99, stay: true, off: 999, ...o });

  // ---------------------------------------------------------------- time
  // he stops time, does something in peace, and lets it go on
  K.stop = function* (place, o = {}) {
    F.frozen = true; snd('stop'); VI.mus.speed(0.001, 0.08); P.fx({ inv: 1 }, 40); P.wave(F.box.x, F.box.y, 26, 900, 0.5); cam.hit(4); cam.to(320, 240, 1.03, 0, 9); yield o.pre === undefined ? 0.26 : o.pre; yield* place(); yield o.post === undefined ? 0.3 : o.post;
    F.frozen = false; F.ts = F.tt; snd('go'); VI.mus.speed(1, 0.05); P.fx({ inv: 0 }, 40); cam.home(9);
  };
  // spears that hang in the air until time goes on
  const hang = (x, y, a, o = {}) => { F.puff('ink', x, y, 2, { s: 0.6 }); snd('clank', { v: 0.16, r: R(1.1, 1.7), gap: 0.02 }); return K.spear(x, y, a, 0, { fam: 'time', clip: false, z: 1, ax: cos(a) * 800, ay: sin(a) * 800, w0: 0.24, off: 260, life: 2.4, L: 13, ...o }); };
  K.hang = hang;
  K.knives = {
    *ring(n, r, k = 0.045) { const s = F.soul, a0 = R(TAU); for (let i = 0; i < n; i++) { const a = a0 + (i * TAU) / n; hang(s.x + cos(a) * r, s.y + sin(a) * r, a + PI + R(-0.03, 0.03)); yield k; } },
    *wall(side, n, gap, k = 0.05) { for (let i = 0; i < n; i++) { if (i === gap) continue; const p = K.out(side, (i + 0.5) / n, 16), a = [-PI / 2, 0, PI / 2, PI][side]; hang(p[0], p[1], a); yield k; } },
    *fan(side, n, k = 0.04) { const s = F.soul, p = K.out(side, R(0.2, 0.8), 30), a = atan2(s.y - p[1], s.x - p[0]); for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2) * 0.24 + 0.12; hang(p[0] + cos(q) * 12, p[1] + sin(q) * 12, q); yield k; } },
  };
  // ---- CLOCK HANDS: a clock has hands. His are longer ----
  A.clock = { ...D2,
    name: 'CLOCK HANDS', fam: 'time', box: [236, 196, 320, 308], hold: false,
    *run(lv, o) {
      const b = F.box, cx = b.tx, cy = b.ty, n = max(2, round(T(4))) + (o.hard ? 1 : 0); let om = 0, want = 0; face('grin'); F.boss.arm(0, -60, 30, 60, 9); F.boss.arm(1, 60, 30, -60, 9); hue(0.85, 0.8, 0.55);
      show({ draw: (c) => { c.strokeStyle = '#4c4c58'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, r0 = i % 3 ? 78 : 70; c.moveTo(cx + cos(a) * r0, cy + sin(a) * r0); c.lineTo(cx + cos(a) * 86, cy + sin(a) * 86); } c.stroke(); if (F.frozen && want) { c.beginPath(); const d = sign(want); c.arc(cx, cy, 52, -PI / 2, -PI / 2 + d * 1.5, d < 0); c.lineWidth = 3; c.strokeStyle = I.RED; c.stroke(); const a = -PI / 2 + d * 1.5, x = cx + cos(a) * 52, y = cy + sin(a) * 52; c.beginPath(); I.poly(c, [x - sin(a) * d * 13, y + cos(a) * d * 13, x + cos(a) * 8, y + sin(a) * 8, x - cos(a) * 8, y - sin(a) * 8], true); c.fillStyle = I.RED; c.fill(); } } });
      const hand = (a0, len, w, k) => F.add({ a: a0, warm: 0.7, life: 99, stay: true, off: 999, clip: true, fam: 'time', sd: (x, y, t, z) => { const a = z.a + om * k * t; return K.seg(x, y, cx, cy, cx + cos(a) * len, cy + sin(a) * len) - w / 2 - 1.5; }, up: (z, d) => { z.a += om * k * d; }, draw: (c, z) => { const q = z.warm > 0, ca = cos(z.a), sa = sin(z.a), e = q ? 1 - z.warm / 0.7 : 1; if (q) c.globalAlpha = 0.35 + 0.4 * e; K.armDraw(c, [cx, cy, cx + ca * len * 0.5 * e, cy + sa * len * 0.5 * e, cx + ca * (len - 20) * e, cy + sa * (len - 20) * e], w, 0, len > 90 ? 0.9 : 0.5, 5 + len); } });
      const a0 = atan2(F.soul.y - cy, F.soul.x - cx) + PI; hand(a0, 150, 6, 1); hand(a0 + 1.1, 66, 8, 0.42); show({ z: 2, draw: (c) => { I.glow(c, cx, cy, 30, '#ffffff', 0.4); c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fillStyle = '#fff'; c.fill(); } }); F.soul.x = cx + 60; F.soul.y = cy + 50;
      F.run((function* () { for (;;) { yield 0.42; if (!F.frozen) snd(om > 0 ? 'tick' : 'tock', { v: 0.5 }); } })()); yield 0.7; let dir = R() < 0.5 ? 1 : -1; om = want = 0.86 * dir; const kn = K.knives;
      for (let i = 0; i < n; i++) {
        yield U.lerp(1.5, 1.15, i / n); const d = R() < 0.55 ? -dir : dir; want = d * (0.9 + 0.13 * i); F.boss.face.look(0, 1); face('sweet', 20);
        yield* K.stop(function* () { const k = (i + (o.hard ? 2 : 0)) % 4; if (k === 0) yield* kn.ring(8, 78); else if (k === 1) { const v = R() < 0.5 ? 1 : 3, g = U.clamp(K.lane(1, 7) + U.pick([-1, 1]), 0, 6); yield* kn.wall(v, 7, g); } else if (k === 2) { yield* kn.ring(7, 70, 0.035); const g = U.clamp(K.lane(0, 8) + U.pick([-1, 1, 2, -2]), 0, 7); yield* kn.wall(2, 8, g, 0.03); } else { for (const q of U.shuffle([0, 1, 2, 3]).slice(0, 3)) yield* kn.fan(q, 4); } });
        dir = d; om = want; face('laugh', 14); F.boss.face.ha = 0.5;
      }
      yield 0.9; om = want = 0; for (const z of F.hz) if (z.a !== undefined) { z.dead = true; z.end = null; } F.shout('TWELVE', I.INK, { size: 24, l: 0.9 }); yield 0.25; for (let i = 0; i < 3 + (o.hard ? 1 : 0); i++) { snd('bell', { v: 0.8 }); cam.hit(6); P.wave(cx, cy, 12); const a = atan2(F.soul.y - cy, F.soul.x - cx) + U.pick([-1, 1]) * R(0.4, 0.75); K.ring(cx, cy, 135, [[a, 0.29], [a + PI, 0.29]], { fam: 'time', far: 190, w: 8, R: 24, wait: 0.4 }); yield 0.9; } yield 1.1;
    },
  };

  // ---------------------------------------------------------------- dark
  const eyes = (c, x, y, s, r, col, open = 1) => { const ca = cos(r), sa = sin(r); for (const [u, v, q] of [[-39, -23, 15], [37, -31, 19]]) { const X = x + (u * ca - v * sa) * s, Y = y + (u * sa + v * ca) * s; I.glow(c, X, Y, 44 * s + 9, col, 0.9 * open); c.beginPath(); c.ellipse(X, Y, max(2.1, q * s), max(0.4, q * 0.62 * s * open + 0.9 * open), r, 0, 7); c.fillStyle = col === '#ffffff' ? '#fff' : col; c.fill(); } };
  A.dark = { ...D2,
    name: 'LIGHTS OUT', fam: 'dark', box: [310, 178, 320, 314], hold: false,
    *run(lv, o) {
      const b = F.box, s = F.soul, B = F.boss, rad = [56, 84, 122, 420][lv]; let r = 420, want = 420, dim = 0, more = []; face('stare', 8, { glint: 1.6 }); snd('zap', { v: 0.6 }); VI.mus.muffle(0.45, 0.4);
      F.cover = (c) => { if (r < 410) { const g = c.createRadialGradient(s.x, s.y, max(0.1, r * 0.55), s.x, s.y, max(1, r)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,.985)'); c.fillStyle = g; c.fillRect(F.L() - 9, F.T() - 9, b.w + 18, b.h + 18); } for (const z of F.hz) if (z.eye) eyes(c, z.x, z.y, z.eye, z.rot, z.rule ? VI.ruleRim(z.rule).rim : '#ff3348', z.open === undefined ? 1 : z.open); for (const e of more) eyes(c, e.x, e.y, e.s, e.r, e.col, e.o); };
      F.late.push((c) => { if (dim > 0.02) { const h = B.head(); c.globalAlpha = dim; eyes(c, h[0], h[1], B.s, h[2], '#ffffff', 0.9); c.globalAlpha = 1; } });
      F.run((function* () { for (;;) { r = U.damp(r, want, want < r ? 9 : 5, STEP); dim = U.damp(dim, want < 400 ? 1 : 0, 5, STEP); B.show = 1 - 0.94 * dim; yield null; } })()); P.fx({ void: 0.08, rays: 0 }, 5); want = rad; yield 0.5;
      // a pair of eyes opens somewhere, looks at you, and comes
      const come = (o2 = {}) => { const v = o2.v || 300, sc = o2.s || 0.17, w = F.early(o2.w || 0.56), rule = o2.rule || 0, side = o2.side === undefined ? U.int(0, 3) : o2.side, p = K.out(side, o2.q === undefined ? R(0.08, 0.92) : o2.q, -13); snd('eye', { v: 0.35, r: R(1.2, 1.6) }); F.add({ x: p[0], y: p[1], r: 84 * sc, eye: sc, rule, warm: w, life: 4, open: 0, off: 60, clip: true, up: (z) => { if (z.age < w) { z.open = min(1, z.age / 0.1) * (z.age > w * 0.55 && z.age < w * 0.55 + 0.06 ? 0.1 : 1); z.rot = 0.12 * sin(z.age * 40) * (z.age / w); if (o2.fake && z.age > w - 0.1) { z.dead = true; snd('whisper', { v: 0.3 }); } } else if (!z.go) { z.go = 1; z.rot = 0; const a = o2.a === undefined ? atan2(s.y - z.y, s.x - z.x) : o2.a; z.vx = cos(a) * v; z.vy = sin(a) * v; snd('ha' + U.int(0, 3), { v: 0.4, r: 1.2 }); } }, draw: (c, z) => { if (z.age > w * 0.6) { const q = z.warm > 0 ? U.sat((z.age - w * 0.6) / (w * 0.4)) * 0.6 : 1; c.globalAlpha = q; K.headDraw(c, z.x, z.y, sc, z.rot, z.rule); } } }); };
      const E = T(7.6) + (o.hard ? 1.5 : 0); let out = 2.6; for (let t = 0, i = 0; t < E; i++) { const q = t / E, iv = U.lerp(0.62, 0.4, q) * (o.hard ? 0.9 : 1); come({ v: U.lerp(270, 345, q), rule: i > 5 && i % 3 === 0 ? U.int(1, 2) : 0, fake: i > 3 && i % 5 === 4 }); if (i > 6 && i % 4 === 1) come({ w: 0.72 }); out -= iv; if (out < 0) { out = R(2.2, 3); F.run((function* () { snd('zap', { v: 0.4 }); want = min(rad, 20); yield 0.62; want = rad; })()); } t += iv; yield iv; }
      // everybody is looking at you
      yield 0.5; snd('whisper', { v: 0.8 }); for (let i = 0; i < 24; i++) more.push({ x: R(F.L() + 16, F.R() - 16), y: R(F.T() + 14, F.B() - 14), s: R(0.08, 0.24), r: R(-0.4, 0.4), col: '#ff3348', o: 1 }); yield 0.75; more = []; yield 0.2;
      for (let i = 0; i < 3; i++) { const up = i === 0 ? s.y < b.ty : i === 1 ? s.y < b.ty : R() < 0.5, d = i % 2 ? -1 : 1; snd('growl', { v: 0.6 }); F.add({ x: b.tx - d * (b.tw / 2 - 20), y: b.ty + (up ? -1 : 1) * (b.th / 2 - 44), r: 50, eye: 0.58, open: 0, warm: 0.9, life: 2.8, off: 130, ax: 0, rot: 0, up: (z) => { z.open = min(1, z.age / 0.14); if (z.warm <= 0 && !z.go) { z.go = 1; z.ax = d * 1150; snd('scream', { v: 0.5 }); cam.hit(8); } }, draw: (c, z) => { c.globalAlpha = z.warm > 0 ? 0.25 : 1; K.headDraw(c, z.x, z.y, 0.58, z.rot); } }); yield 1.05; }
      yield 0.55; want = 420; F.boss.s = 0.9; F.boss.ts = 0.86; F.boss.ty = 176; face('sweet', 40); VI.mus.muffle(0, 0.3); yield 0.5;
    },
  };

  // ---------------------------------------------------------------- cuts
  // one thin line through everything
  K.slash = (x, y, a, w = 0.5, o = {}) => { const wt = F.early(w), ca = cos(a), sa = sin(a), L = o.L || 260; F.warn({ x: x - ca * L, y: y - sa * L, x2: x + ca * L, y2: y + sa * L, l: wt, lw: 1.8, mute: o.mute, rate: 1.5 }); return F.add({ warm: wt, life: wt + 0.2, rule: o.rule || 0, fam: 'cuts', clip: false, z: 1, sd: (px, py, t, z) => { const q = z.age + t - wt; return q < 0 || q > 0.11 ? 99 : abs(-(px - x) * sa + (py - y) * ca) - 2; }, up: (z) => { if (!z.go && z.age >= wt) { z.go = 1; snd('swing', { v: 0.4, r: R(1.3, 1.7), gap: 0.03 }); cam.hit(2.5); P.ab = max(P.ab, 0.7); } }, draw: (c, z) => { const q = z.age - wt; if (q < 0) return; const k = min(1, q / 0.035), e = 1 - q / 0.2; c.translate(x, y); c.rotate(a); const l = 420; c.beginPath(); c.moveTo(-l, 0); c.lineTo(-l + 2 * l * k, -3.4 * e); c.lineTo(-l + 2 * l * k, 3.4 * e); c.closePath(); c.fillStyle = '#fff'; c.fill(); } }); };
  const clipP = (p, nx, ny, d) => { const o = [], n = p.length; for (let i = 0; i < n; i += 2) { const x0 = p[i], y0 = p[i + 1], x1 = p[(i + 2) % n], y1 = p[(i + 3) % n], a = x0 * nx + y0 * ny - d, e = x1 * nx + y1 * ny - d; if (a <= 0) o.push(x0, y0); if (a < 0 !== e < 0) { const t = a / (a - e); o.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); } } return o; }, area = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i] * p[(i + 3) % n] - p[(i + 2) % n] * p[i + 1]; return abs(a) / 2; };
  // two fingers that open and close: rock, paper, scissors
  const fingers = (c, x, y, a, open, s = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); VI.rim(c, () => { for (const d of [-1, 1]) { const q = d * open; c.moveTo(0, d * 3); c.lineTo(cos(q) * 34, sin(q) * 34 + d * 2); c.lineTo(cos(q * 0.8) * 66, sin(q * 0.8) * 62 + d); } c.moveTo(0, -4); c.quadraticCurveTo(12, -17, 3, -19); c.moveTo(0, 5); c.quadraticCurveTo(13, 17, 3, 20); c.moveTo(-60, 0); c.lineTo(0, 0); }, 5); c.restore(); };
  A.cut = { ...D2,
    name: 'SCISSORS', fam: 'cuts', box: [262, 184, 320, 312], hold: false,
    *run(lv, o) {
      const b = F.box, s = F.soul, bits = []; face('sweet'); F.late.push((c) => { for (const q of bits) { c.save(); c.globalAlpha = max(0, 1 - q.t / 1.1); c.translate(q.x, q.y); c.rotate(q.r); c.beginPath(); I.poly(c, q.p, true); c.fillStyle = '#000'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); c.restore(); } }); F.run((function* () { for (;;) { for (const q of bits) { q.t += STEP; q.vy += 620 * STEP; q.x += q.vx * STEP; q.y += q.vy * STEP; q.r += q.w * STEP; } yield null; } })());
      const cut = function* (w) {
        const poly = F.poly(), A0 = area(poly), full = b.tw * b.th; let best = null; for (let i = 0; i < 40 && !best; i++) { const a = R(TAU), nx = cos(a), ny = sin(a), over = i < 30 ? R(9, 24) : R(-60, -20), d = s.x * nx + s.y * ny - over, k = clipP(poly, nx, ny, d), q = area(k); if (q > full * 0.3 && q > A0 * 0.5 && q < A0 * 0.88) best = { nx, ny, d, a, gone: clipP(poly, -nx, -ny, -d) }; } if (!best) return;
        const { nx, ny, d, a, gone } = best, t = a + PI / 2, m = d - (b.tx * nx + b.ty * ny), px = b.tx + nx * m, py = b.ty + ny * m, wt = F.early(w); let k = 0; F.warn({ p: gone, l: wt, rate: 0.8 }); const vis = show({ clip: false, z: 1, life: wt + 0.3, draw: (c, z) => { const q = z.age / wt; c.save(); c.globalAlpha = min(1, q * 5); const L = 190, u = q < 0.8 ? -L : U.lerp(-L, L, U.sat((z.age - wt * 0.8) / (wt * 0.2))); fingers(c, px + cos(t) * u - cos(t) * 50, py + sin(t) * u - sin(t) * 50, t, 0.1 + 0.3 * abs(sin(z.age * 26)), 1); c.restore(); } });
        for (k = 0; k < wt; k += STEP) { if (floor(k / 0.13) !== floor((k - STEP) / 0.13)) snd('snip', { v: 0.35, r: 1.2 }); yield null; } snd('rip', { v: 0.7 }); snd('snip'); cam.hit(8); F.cuts.push({ nx, ny, d: m }); let x = 0, y = 0; for (let i = 0; i < gone.length; i += 2) { x += gone[i]; y += gone[i + 1]; } x /= gone.length / 2 || 1; y /= gone.length / 2 || 1; bits.push({ p: gone.map((v, i) => v - (i % 2 ? y : x)), x, y, r: 0, w: R(-2, 2), vx: nx * 60, vy: -60 + ny * 40, t: 0 }); if (bits.length > 4) bits.shift(); if (s.x * nx + s.y * ny > d + 1) F.hurt(F.dmg, 'cuts', s, {}); vis.life = vis.age + 0.05;
      };
      const glue = () => { if (!F.cuts.length) return; F.cuts.length = 0; snd('slam', { v: 0.5 }); cam.hit(6); P.wave(b.tx, b.ty, 10); F.ringAt(b.tx, b.ty, 30, 300); }; const n = o.hard ? 3 : max(1, round(T(2)));
      for (let i = 0; i < n; i++) {
        face('grin'); yield* cut(0.95 - 0.1 * i); for (let k = 0; k < 2 + i; k++) { K.slash(s.x + R(-5, 5), s.y + R(-5, 5), R(PI), 0.5); yield 0.3; } yield 0.12; yield* cut(0.85 - 0.1 * i); for (let k = 0; k < 3; k++) { K.slash(s.x, s.y, R(PI), 0.48); yield 0.27; } if (i || o.hard) yield* cut(0.8); yield 0.5; face('laugh', 12); F.boss.face.ha = 0.5; glue(); yield 0.3;
        // a comb of cuts that runs over the whole box
        const v = i % 2 ? 1 : 0, N = v ? 7 : 9, back = R() < 0.5; for (let k = 0; k < N; k++) { const q = ((back ? N - 1 - k : k) + 0.5) / N; K.slash(v ? b.tx : F.L() + b.w * q, v ? F.T() + b.h * q : b.ty, v ? 0 : PI / 2, 0.62, { mute: k % 2 }); yield 0.085; } yield 0.72;
      }
      for (let k = 0; k < 3; k++) { const gx = R(0, 46), gy = R(0, 46); for (let x = F.L() + gx; x < F.R(); x += 46) K.slash(x, b.ty, PI / 2 + 0.0001, 0.66, { mute: true }); for (let y = F.T() + gy; y < F.B(); y += 46) K.slash(b.tx, y, 0, 0.66, { mute: y > F.T() + 50 }); yield 0.74; } yield 0.4;
    },
  };

  // ---------------------------------------------------------------- choir
  // one head flies in, aims, opens its mouth and screams a beam
  K.mouth = (x, y, a, o = {}) => {
    const s = o.s || 0.3, wt = F.early(o.warn || 0.62), on = o.life || 0.36, w = o.w || 24, rule = o.rule || 0, fl = cos(a) < -0.001 ? -1 : 1, J = VI.geJaws(), ox = x - cos(a) * 190, oy = y - sin(a) * 190;
    show({ clip: false, z: 1, life: wt + on + 0.3, ts: o.ts, draw: (c, z) => { const t = z.age, q = U.out(min(1, t / 0.2)), back = t > wt ? (t - wt) ** 2 * 900 + 7 : t > wt - 0.14 ? -5 : 0, X = U.lerp(ox, x, q) - cos(a) * back, Y = U.lerp(oy, y, q) - sin(a) * back, fr = t < wt - 0.16 ? 0 : t < wt ? min(3, 1 + floor((t - wt + 0.16) / 0.055)) : t < wt + on ? 4 : 2, j = t > wt - 0.2 && t < wt + on ? 1.6 : 0; if (t > wt + on) c.globalAlpha = max(0, 1 - (t - wt - on) / 0.22); c.translate(X + R(-j, j), Y + R(-j, j)); if (rule) I.glow(c, 0, 0, 200 * s, VI.ruleRim(rule).rim, 0.8); if (fl < 0) c.scale(-1, 1); c.rotate(fl < 0 ? PI - a : a); c.rotate(-0.12); const S = (320 * 288) / 288 * s; c.drawImage(J[fr], -S / 2, -S / 2, S, S); } });
    return K.beam(x + cos(a) * 58 * s, y + sin(a) * 58 * s, a, o.len || 640, w, { warn: o.warn || 0.62, life: on, rule, clip: false, fam: o.fam || 'void', mute: o.mute, shake: o.shake, ts: o.ts, rate: o.rate, on: () => { if (!o.quiet) snd('scream', { v: 0.16, r: R(1.1, 1.5), gap: 0.1 }); } });
  };
  const aim = (side, q, d, o = {}) => { const p = K.out(side, q, d), s = F.soul, a = o.a === undefined ? atan2(s.y - p[1], s.x - p[0]) : o.a; return K.mouth(p[0], p[1], a, o); }; K.aim = aim;
  A.choir = { ...D2,
    name: 'CHOIR', fam: 'void', box: [214, 168, 320, 316], hold: false,
    *run(lv, o) {
      const b = F.box, hard = o.hard ? 1 : 0; VI.geJaws(); F.boss.go(320, 140, 0.6, 5); face('laugh', 8, { jaw: 0.4 }); F.boss.face.ha = 1; yield 0.25;
      for (let i = 0; i < max(2, round(T(3))) + hard; i++) { const s1 = U.int(0, 3); aim(s1, R(0.1, 0.9), 40, { warn: 0.62 - 0.04 * i }); aim((s1 + U.int(1, 3)) % 4, R(0.1, 0.9), 40, { warn: 0.62 - 0.04 * i, mute: true }); if (i > 1) { yield 0.2; aim((s1 + 2) % 4, R(0.1, 0.9), 40, { warn: 0.58 }); } yield 0.66; }
      // round and round
      const n = round(T(12)) + hard * 3, a0 = R(TAU), d = U.pick([-1, 1]); for (let i = 0; i < n; i++) { const a = a0 + d * i * 0.62, r = 142, x = b.tx + cos(a) * r * 1.12, y = b.ty + sin(a) * r * 0.95, s = F.soul, q = atan2(s.y - y, s.x - x), rule = i > 3 && i % 4 === 3 ? (i % 8 === 3 ? 1 : 2) : 0; K.mouth(x, y, q, { warn: 0.56, w: rule ? 34 : 19, s: 0.25, life: 0.28, rule, mute: i % 2 }); yield 0.235 - 0.02 * hard; } yield 0.55;
      // the whole choir at once, with one free place
      for (let k = 0; k < 2 + hard; k++) { const X = 5, Y = 4, gx = U.clamp(K.lane(0, X) + U.pick([-2, -1, 1, 2]), 0, X - 1), gy = U.clamp(K.lane(1, Y) + U.pick([-1, 1]), 0, Y - 1); for (let i = 0; i < X; i++) if (i !== gx) K.mouth(F.L() + (b.w * (i + 0.5)) / X, F.T() - 36, PI / 2, { s: 0.2, w: b.w / X - 3, warn: 0.82, life: 0.34, mute: i > 0, quiet: i > 0, shake: i ? 0 : 9 }); yield 0.36; for (let i = 0; i < Y; i++) if (i !== gy) K.mouth(k % 2 ? F.R() + 40 : F.L() - 40, F.T() + (b.h * (i + 0.5)) / Y, k % 2 ? PI : 0, { s: 0.2, w: b.h / Y - 3, warn: 0.82, life: 0.34, mute: i > 0, quiet: i > 0, shake: i ? 0 : 9 }); yield 0.95; }
      // two soloists
      for (let i = 0; i < 4 + hard; i++) { const v = i % 2 ? -1 : 1, up = K.lane(1, 2); K.mouth(b.tx - v * (b.tw / 2 + 96), b.ty + (up ? 1 : -1) * b.th * 0.25, v > 0 ? 0 : PI, { s: 0.62, w: b.th * 0.5 - 4, warn: 0.66 - 0.03 * i, life: 0.3, shake: 11 }); yield 0.6 - 0.02 * i; } yield 0.75;
    },
  };

  // ---------------------------------------------------------------- nerves
  A.nerves = { ...D2,
    name: 'GETTING ON HIS NERVES', fam: 'mind', box: [360, 168, 320, 314], mode: 'string', hold: false,
    pre() { const b = F.box, N = 5; F.strings = Array.from({ length: N }, (_, i) => { const q = { a: 0, w: 0, f: 30, b: [], y: (x) => b.y - b.h / 2 + (b.h * (i + 0.5)) / N + 2.4 * sin(x * 0.02 + F.t * 1.6 + i * 2) + q.a * sin(x * 0.11 + F.t * 90) * sin(((x - b.x) / b.w + 0.5) * PI) }; return q; }); F.soul.line = 2; },
    *run(lv, o) {
      const b = F.box, s = F.soul, Q = F.strings, N = Q.length, hard = o.hard ? 1 : 0; face('rage', 8); F.boss.arm(0, -150, 60, 30, 9); F.boss.arm(1, 150, 60, -30, 9); F.boss.fing = 1; hue(0.95, 0.3, 0.6);
      const bead = (i, d, v, rule = 0) => F.add({ x: b.tx - d * (b.tw / 2 + 12), y: Q[i].y(b.tx), vx: d * v, r: 6, rule, line: i, off: 30, up: (z) => { z.y = Q[i].y(z.x); }, sd: null, draw: (c, z) => { const col = rule ? VI.ruleRim(rule).rim : '#ffffff'; I.glow(c, z.x, z.y, 30, col, 0.7); c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + F.t * 9, r = k % 2 ? 4 : 9.5; c.lineTo(z.x + cos(a) * r, z.y + sin(a) * r); } c.closePath(); c.fillStyle = col; c.fill(); } });
      // he plucks a nerve: whoever sits on it notices
      const pluck = (L, w = 0.55) => { const wt = F.early(w); snd('warn', { v: 0.3, r: 1.3 }); for (const i of L) { F.warn({ l: wt, draw: (c, q, k, f) => { c.beginPath(); for (let x = F.L(); x <= F.R(); x += 9) { const y = Q[i].y(x) + R(-1, 1) * 2; x === F.L() ? c.moveTo(x, y) : c.lineTo(x, y); } c.lineWidth = f ? 9 : 5; c.globalAlpha = 0.5; c.strokeStyle = I.RED; c.stroke(); }, mute: true }); F.add({ warm: wt, life: wt + 0.36, clip: true, sd: (x, y, t, z) => { const q = z.age + t - wt; return q < 0 || q > 0.3 ? 99 : abs(y - Q[i].y(x)) - 8; }, up: (z) => { if (!z.go && z.age >= wt) { z.go = 1; Q[i].a = 9; snd('pluck', { v: 0.8, r: 0.6 + 0.1 * i, gap: 0.01 }); cam.hit(5); } if (z.go) Q[i].a = max(0, 9 * (1 - (z.age - wt) / 0.36)); }, end: () => { Q[i].a = 0; }, draw: (c, z) => { if (z.age < wt) return; c.beginPath(); for (let x = F.L(); x <= F.R(); x += 5) { const y = Q[i].y(x) + R(-1, 1) * 9; x === F.L() ? c.moveTo(x, y) : c.lineTo(x, y); } c.lineWidth = 3.4; c.strokeStyle = '#fff'; c.stroke(); } }); } };
      // the line of the heart monitor, with a gap at one nerve
      const beat = (gap, d, v) => { snd('heart', { v: 0.8 }); F.add({ x: b.tx - d * (b.tw / 2 + 8), vx: d * v, mov: true, life: (b.tw + 30) / v, off: 99, stay: true, sd: (x, y, t, z) => { const X = z.x + z.vx * t, dy = abs(y - Q[gap].y(x)); return dy < 14 ? 40 : abs(x - X) - 4; }, draw: (c, z) => { const y0 = Q[gap].y(z.x); c.lineWidth = 5; c.strokeStyle = '#fff'; c.lineCap = 'butt'; I.glow(c, z.x, y0, 40, I.GREEN, 0.5); c.beginPath(); c.moveTo(z.x, F.T() - 4); c.lineTo(z.x, y0 - 15); c.moveTo(z.x, y0 + 15); c.lineTo(z.x, F.B() + 4); c.stroke(); } }); };
      const E = T(7.4) + hard * 2; let g = 2; F.run((function* () { let i = 0; for (;;) { const near = s.line, L = R() < 0.45 ? near : U.int(0, N - 1); bead(L, i % 2 ? 1 : -1, R(130, 180) + 25 * hard, i > 7 && i % 6 === 0 ? 1 : 0); i++; yield 0.52 - 0.1 * hard; } })(), 'beads');
      for (let t = 0, i = 0; t < E; i++) { yield 0.72; if (i % 4 === 3) { g = U.clamp(s.line + U.pick([-1, 1, 2, -2]), 0, N - 1); beat(g, i % 8 === 3 ? 1 : -1, 150); t += 1.5; yield 0.78; continue; } const a = s.line, L = i < 2 ? [a] : i < 5 ? [a, (a + U.int(1, N - 1)) % N] : U.shuffle([0, 1, 2, 3, 4]).filter((q) => q !== a).slice(0, 2).concat(a); pluck(L, i < 3 ? 0.66 : 0.58); t += 1.15; yield 0.45; }
      F.kill('beads'); yield 1.1; g = s.line; for (let i = 0; i < 5 + hard * 2; i++) { let q; do q = U.clamp(g + U.pick([-2, -1, 1, 1, -1, 2]), 0, N - 1); while (q === g); g = q; beat(g, 1, 222); yield 0.55 - 0.07 * hard; } yield 1.5;
    },
  };

  // ---------------------------------------------------------------- holes
  A.erase = { ...D2,
    name: 'MISSING PIECES', fam: 'void', box: [264, 176, 320, 314], hold: false,
    *run(lv, o) {
      const b = F.box, s = F.soul, W = 6, H = 4, N = W * H, cw = b.tw / W, ch = b.th / H, now = () => pit.age, hard = o.hard ? 1 : 0; const cell = Array.from({ length: N }, (_, i) => ({ x: i % W, y: floor(i / W), on: 1e9, off: 1e9, w: 0, secret: false, s: U.rnd(99) })); face('hollow', 6); hue(0.5, 0.25, 0.9); F.boss.arm(0, -90, 84, 30, 9); F.boss.arm(1, 90, 84, -30, 9); F.boss.fing = 1;
      const bad = (q, t) => t >= q.on && t < q.off; const pit = F.add({ pit: true, rs: 0.5, life: 99, stay: true, off: 999, fam: 'void', clip: true, sd: (x, y, t) => { const u = (x - b.x + b.w / 2) / cw, v = (y - b.y + b.h / 2) / ch, T1 = now() + t; let d = 99; for (const q of cell) if (bad(q, T1)) { const dx = max(q.x - u, u - q.x - 1) * cw, dy = max(q.y - v, v - q.y - 1) * ch; d = min(d, dx > 0 && dy > 0 ? hypot(dx, dy) : max(dx, dy)); } return d; },
        draw: (c) => { const t = now(), x0 = b.x - b.w / 2, y0 = b.y - b.h / 2; for (const q of cell) { const x = x0 + q.x * cw, y = y0 + q.y * ch; if (bad(q, t)) { const g = c.createRadialGradient(x + cw / 2, y + ch / 2, 2, x + cw / 2, y + ch / 2, cw * 0.75); g.addColorStop(0, '#000'); g.addColorStop(1, '#5a1aa0'); c.fillStyle = g; c.fillRect(x, y, cw + 0.5, ch + 0.5); c.strokeStyle = '#c48cff'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, cw - 2, ch - 2); if (q.s > 55) { const a = atan2(s.y - y - ch / 2, s.x - x - cw / 2); c.fillStyle = '#fff'; for (const e of [-5, 5]) { c.beginPath(); c.arc(x + cw / 2 + e + cos(a) * 3, y + ch / 2 + sin(a) * 3, 1.9, 0, 7); c.fill(); } } } else { c.fillStyle = (q.x + q.y) % 2 ? '#15151f' : '#1d1d2b'; c.fillRect(x, y, cw + 0.5, ch + 0.5); if (q.w && t > q.w && t < q.on) { const k = (t - q.w) / (q.on - q.w), f = floor(t * 16) % 2; c.fillStyle = `rgba(150,60,255,${0.16 + 0.3 * k + (f ? 0.12 : 0)})`; c.fillRect(x, y, cw, ch); c.strokeStyle = '#c48cff'; c.lineWidth = f ? 2.4 : 1.2; const e = (1 - k) * cw * 0.3; c.strokeRect(x + 2 + e, y + 2 + e, cw - 4 - e * 2, ch - 4 - e * 2); } if (q.mark > t) { I.glow(c, x + cw / 2, y + ch / 2, cw * 0.8, I.GREEN, 0.5); c.strokeStyle = I.GREEN; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, cw - 10, ch - 10); } } } } });
      const wipe = (L, w, on) => { const t = now(), wt = F.early(w); for (const i of L) { const q = cell[i]; q.w = t; q.on = t + wt; q.off = t + wt + on; } snd('warn', { v: 0.3, r: 0.7 }); F.run((function* () { yield wt; snd('tear', { v: 0.6 }); snd('gulp', { v: 0.5 }); cam.hit(5); const H2 = L.filter((i) => hypot(F.L() + (cell[i].x + 0.5) * cw - s.x, F.T() + (cell[i].y + 0.5) * ch - s.y) > 70); if (H2.length) { const q = cell[U.pick(H2)], x = F.L() + (q.x + 0.5) * cw, y = F.T() + (q.y + 0.5) * ch; K.spear(x, y, atan2(s.y - y, s.x - x), 150, { warm: 0.1, L: 9 }); if (hard) K.spear(x, y, atan2(s.y - y, s.x - x) + 0.4, 150, { warm: 0.1, L: 9 }); } })()); return wt; };
      const here = () => [U.clamp(floor(((s.x - b.x) / b.w + 0.5) * W), 0, W - 1), U.clamp(floor(((s.y - b.y) / b.h + 0.5) * H), 0, H - 1)], all = Array.from({ length: N }, (_, i) => i);
      for (let k = 0; k < 3; k++) { const h = here(), p = (h[0] + h[1]) % 2; yield wipe(all.filter((i) => (cell[i].x + cell[i].y) % 2 === p), 0.66 - 0.05 * k, 0.34); yield 0.24; }
      // only a small island stays, and it moves
      let [ix, iy] = here(); ix = min(ix, W - 2); iy = min(iy, H - 2); const n = round(T(7)) + hard * 2; yield 0.2; for (let k = 0; k < n; k++) { const M = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([a, e]) => [ix + a * (k > 2 ? 2 : 1), iy + e]).filter(([x, y]) => x >= 0 && x <= W - 2 && y >= 0 && y <= H - 2 && (x !== ix || y !== iy)); if (k) [ix, iy] = U.pick(M); const safe = all.filter((i) => cell[i].x >= ix && cell[i].x <= ix + 1 && cell[i].y >= iy && cell[i].y <= iy + 1), wt = wipe(all.filter((i) => !safe.includes(i)), U.lerp(0.74, 0.6, k / n), 0.3); yield wt + 0.32; }
      // remember it
      for (let k = 0; k < 2 + hard; k++) { const h = here(), L = U.shuffle(all.filter((i) => abs(cell[i].x - h[0]) + abs(cell[i].y - h[1]) <= 3 && abs(cell[i].x - h[0]) + abs(cell[i].y - h[1]) > 0)).slice(0, 4), t = now(); F.shout('REMEMBER', I.GREEN, { l: 0.8 }); snd('ok', { v: 0.5 }); for (const i of L) cell[i].mark = t + (VI.lv('mind') >= 2 ? 1.9 : 0.72); yield 0.95; const wt = wipe(all, 0.72, 0.42); for (const i of L) { cell[i].on = cell[i].off = 1e9; } for (const i of L) cell[i].fake = true; for (const i of L) { const q = cell[i]; q.w = now(); q.on = now() + wt; q.off = q.on; } yield wt + 0.62; }
      yield 0.3;
    },
  };

  // ---------------------------------------------------------------- the wrong way up
  A.wrong = { ...D2,
    name: 'WRONG WAY UP', fam: 'mind', box: [210, 170, 320, 314], hold: false,
    *run(lv, o) {
      const b = F.box, s = F.soul, hard = o.hard ? 1 : 0, kk = [1, 0.55, 0.55, 0][lv]; face('cackle'); F.boss.face.ha = 0.6; snd('laugh2', { v: 0.6 }); let n = 0;
      const row = (v) => { const side = [2, 1, 3, 0][n++ % 4], L = side % 2 ? 6 : 7, me = K.lane(side % 2, L), g = U.clamp(me + U.pick([-1, 1, 1, -1, 2, -2]), 0, L - 1); for (let i = 0; i < L; i++) if (i !== g && i !== g + (g > me ? -1 : 1) * 0) { const p = K.out(side, (i + 0.5) / L, 15); K.spear(p[0], p[1], [-PI / 2, 0, PI / 2, PI][side], v, { fam: 'mind', L: 12 }); } snd('whip', { v: 0.3 }); }, heads = () => { const d = R() < 0.5 ? 1 : -1; K.head(b.tx - d * (b.tw / 2 + 22), U.clamp(s.y + R(-14, 14), F.T() + 12, F.B() - 12), d * 128, 0, 0.13, { fam: 'mind' }); };
      const play = function* (t, v) { for (let q = 0, i = 0; q < t; q += 0.78, i++) { row(v); if (i % 2) heads(); yield 0.78; } };
      yield 0.3; yield* play(T(1.6), 150); F.shout('LEFT IS RIGHT', I.PURPLE, { l: 1.2, size: 20 }); snd('rub'); P.glitch = 0.5; P.fx({ glitch: 0 }, 5); hue(0.7, 0.2, 1); yield 0.45; F.rev = 3.3 + hard; yield* play(3.1 + hard, 140); F.rev = 0; hue(...F.hue); yield 0.35;
      if (kk) { F.shout('DOWN IS UP', I.PURPLE, { l: 1.2, size: 20 }); snd('fall', { v: 0.5 }); cam.to(320, 240, 1, PI, 5.5); } yield 0.7; yield* play((3.1 + hard) * max(0.5, kk), 145);
      F.shout('BOTH', I.PURPLE, { l: 1.2, size: 24 }); F.rev = 3.2 * (kk ? 1 : 0); snd('rub'); yield 0.3; yield* play(2.9, 165); F.rev = 0; cam.home(5); snd('fall', { v: 0.4, r: 1.5 }); yield 1;
    },
  };
  if (!VI.sfxFn.growl) VI.sfxFn.growl = VI.sfxFn.groan;
})();
