// Phase 1. Seven attacks: hello, blood rain, gravity, the stare, the bite, the arms, the laugh.
// run(lv, o): lv = how far you have adapted to this family, o.hard = he is not playing anymore.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, K = VI.K, P = VI.page, cam = VI.cam, { sin, cos, PI, abs, min, max, hypot, atan2, floor, sign } = Math, TAU = PI * 2, STEP = VI.STEP, R = U.rnd;
  const A = (VI.ATK = VI.ATK || {}), snd = (n, o) => VI.snd(n, o), face = (n, k, m) => F.boss.face.set(n, k, m);
  const hue = (r, g, b) => P.setTint(r, g, b), step = (t, fn) => (function* () { for (let q = 0; q < t; q += STEP) { fn(q, q / t); yield null; } })();
  VI.T = (s) => s * F.len; // "u mad?" makes his attacks shorter

  // ---- HELLO: the surprise at the very beginning ----
  A.hello = {
    name: 'HELLO', fam: 'hands', box: [184, 172, 320, 316], hold: false,
    *run(lv, o) {
      const s = F.soul; if (!VI.save.tips.mv) { VI.save.tips.mv = 1; F.shout(VI.touch ? 'DRAG ANYWHERE' : 'ARROWS OR WASD', I.YELLOW, { x: 520, y: 320, size: 14, l: 3.2 }); } face('grin', 12, { jaw: 0.08 }); F.boss.rest(9); let r0 = R(TAU); const star = (n, w, h, rule = 0) => { r0 += 0.9; for (let i = 0; i < n; i++) K.reach(s.x, s.y, r0 + (i * PI) / n + (i % 2 ? PI : 0), { warn: w, hold: h, rule, mute: i > 0, shake: i ? 0 : 6 }); };
      star(2, 0.66, 0.3); yield 0.82; star(3, 0.56, 0.3); yield 0.78; face('laugh'); F.boss.face.ha = 0.8; snd('laugh1', { v: 0.6 }); star(3, 0.46, 0.25); yield 0.66; star(4, 0.46, 0.25); yield 0.9;
      const comb = (dir, n, w, h) => { const side = dir % 2, L = K.lane(side, n), g = U.clamp(L + U.pick([-1, 1, 1, -1, 2, -2]), 0, n - 1); K.comb(dir, n, g === L ? (L ? L - 1 : 1) : g, 1, { warn: w, hold: h, shake: 7 }); };
      face('cackle', 14); comb(0, 5, 0.66, 0.3); yield 0.94; comb(U.pick([1, 3]), 5, 0.6, 0.3); yield 0.9; comb(2, 5, 0.54, 0.25); yield 0.52; comb(3, 5, 0.6, 0.3); yield 0.98;
      star(6, 0.6, 0.4); P.fx({ zoom: 0.7 }, 9); yield 1.3; P.fx({ zoom: 0 }, 5); yield 0.25;
    },
  };

  // ---- BLOOD RAIN ----
  A.rain = {
    name: 'BLOOD RAIN', fam: 'blood', box: [220, 154, 320, 320],
    *run(lv, o) {
      const b = F.box, T = VI.T(7.2), hard = o.hard ? 1 : 0; let t = 0, next = 0, wind = 0, lvl = 0, big = 0.1; face('hollow', 5, { blood: 1, mblood: 0.5 }); F.boss.tr = 0.12; F.boss.go(320, 158, 0.72, 4); hue(1, 0.2, 0.25); P.fx({ void: 0.6, red: 0.25 }); snd('groan', { v: 0.5 });
      const top = (x) => F.B() - lvl - (lvl > 1 ? 3 * sin(x * 0.055 + F.t * 3.1) + 1.6 * sin(x * 0.13 - F.t * 4.7) : 0);
      const pool = F.add({ pool: true, life: 99, stay: true, off: 999, z: 1, sd: (x, y) => top(x) - y + 1, draw: (c) => { if (lvl < 0.5) return; const l = F.L(), r = F.R(), e = F.B() + 6; c.beginPath(); c.moveTo(l, e); for (let x = l; x <= r + 6; x += 7) c.lineTo(x, top(x)); c.lineTo(r, e); c.closePath(); const g = c.createLinearGradient(0, e - 60, 0, e); g.addColorStop(0, '#c8001e'); g.addColorStop(1, '#4a000c'); c.fillStyle = g; c.fill(); c.beginPath(); for (let x = l; x <= r + 6; x += 7) x === l ? c.moveTo(x, top(x)) : c.lineTo(x, top(x)); c.lineWidth = 2.6; c.strokeStyle = '#ff4a5e'; c.stroke(); } });
      const drop = () => { const r = R() < big ? 6.2 : 3.2, v = R(170, 285) * (r > 5 ? 0.8 : 1) * (1 + 0.12 * hard), q = lv >= 2 && R() < 0.3 && lvl > 12; K.drop(R(b.tx - b.tw / 2 - max(0, wind), b.tx + b.tw / 2 - min(0, wind)), q ? F.B() + 8 : F.T() - 10, q ? 0 : wind, q ? -v * 0.8 : v, q ? 6.2 : r, { up: (d) => { if (d.vy > 0 && d.y > top(d.x) + 2) { d.dead = true; if (F.fx.length < 90) F.puff('drop', d.x, top(d.x), r > 5 ? 4 : 2, { a: -PI / 2, s: 0.7 }); if (r > 5) snd('drip', { v: 0.3, gap: 0.06 }); } } }); };
      while (t < T) { t += STEP; next -= STEP; if (next < 0) { next += (lv >= 2 ? 0.06 : 0.077) * (hard ? 0.8 : 1); drop(); } big = (lv >= 2 ? 0.34 : 0.1) + 0.06 * hard; if (t > T * 0.25) { lvl = U.damp(lvl, min(1, (t - T * 0.25) / (T * 0.7)) * (40 + 8 * hard), 3, STEP); wind = sin((t - T * 0.25) * 1.25) * 96 * U.sat((t - T * 0.25) * 0.7); } F.boss.face.look(wind / 100, 1); if (R() < 0.05) F.puff('blood', F.boss.head()[0] + R(-20, 50), F.boss.head()[1], 1, { a: PI / 2 }); yield null; }
      face('laugh', 8, { blood: 1, mblood: 1 }); F.boss.face.ha = 1; snd('laugh0', { v: 0.55 }); const n = 5, w = b.tw / n; let safe = -1; for (let i = 0; i < 3 + hard; i++) { let g; const L = K.lane(0, n); do g = U.clamp(L + U.int(-2, 2), 0, n - 1); while (g === safe || g === L); safe = g; for (let k = 0; k < n; k++) if (k !== g) K.pour(F.L() + w * (k + 0.5), w, { warn: 0.64 - i * 0.05, life: 0.4, mute: k > 0 }); yield 0.96 - i * 0.07; } yield 0.2;
    },
  };

  // ---- GRAVITY: he throws you against the walls ----
  A.throw = {
    name: 'GRAVITY', fam: 'throw', mode: 'heavy', box: [168, 168, 320, 314], hold: false,
    *run(lv, o) {
      const s = F.soul, n = Math.round(VI.T(8)) + (o.hard ? 1 : 0), D = [[0, 1], [-1, 0], [0, -1], [1, 0]]; let g = 0, last = 0; s.g = 0; face('smile'); hue(0.35, 0.5, 1); yield 0.25;
      const fling = (k) => { s.g = k; s.slam = true; s.ground = false; snd('whip', { v: 0.5 }); const d = D[k]; F.boss.arm(1, 104 + d[0] * 90, 60 + d[1] * 74, -12, 26); F.boss.arm(0, -112 + d[0] * 40, 60 + d[1] * 60, 20, 20); F.boss.fing = 1; cam.to(320 + d[0] * 9, 240 + d[1] * 5, 1.015, d[0] * 0.012, 12); F.boss.face.look(d[0], d[1]); F.boss.hx = d[0] * 10; };
      for (let i = 0; i < n; i++) {
        do g = U.int(0, 3); while (g === last); last = g; const q = i / n, iv = U.lerp(1.16, 0.92, q) * (o.hard ? 0.92 : 1); if (i % 3 === 2) { face('laugh', 14); F.boss.face.ha = 0.4; snd('ha' + U.int(0, 3), { v: 0.5 }); } else face('grin', 10);
        F.warn({ l: 0.16, mute: true, draw: (c, w, k) => { c.translate(F.box.x, F.box.y); c.rotate([PI / 2, PI, -PI / 2, 0][g]); c.globalAlpha = 0.55; c.fillStyle = '#3d6bff'; c.beginPath(); I.poly(c, [40, 0, 4, -34, 4, -14, -40, -14, -40, 14, 4, 14, 4, 34], true); c.fill(); } }); yield 0.13; fling(g); yield () => !s.slam; F.boss.hx = 0;
        if (i >= 2 && i % 3 === 1) { const side = R() < 0.5; K.spikes(g, 62, { warn: 0.52, life: 0.3, from: side ? 0 : 0.42, to: side ? 0.58 : 1 }); } else K.spikes(g, 32, { warn: 0.42, life: 0.26 });
        if (i >= 4) { const d = D[g], e = D[(g + (R() < 0.5 ? 1 : 3)) % 4], b = F.box, h = 62; K.head(b.tx + d[0] * (b.tw / 2 - h) - e[0] * (b.tw / 2 + 26), b.ty + d[1] * (b.th / 2 - h) - e[1] * (b.th / 2 + 26), e[0] * 150, e[1] * 150, 0.11, { fam: 'throw' }); }
        if (i >= 5 && o.hard) { const d = D[g], e = D[(g + 1) % 4], b = F.box; K.spear(b.tx + d[0] * (b.tw / 2 - 7) - e[0] * (b.tw / 2 + 24), b.ty + d[1] * (b.th / 2 - 7) - e[1] * (b.th / 2 + 24), atan2(e[1], e[0]), 120, { L: 9 }); }
        yield iv;
      }
      cam.home(); yield 0.3;
    },
  };

  // ---- STARING: blue eyes = freeze, orange eyes = keep moving ----
  A.stare = {
    name: 'STARING', fam: 'mind', box: [240, 152, 320, 324],
    *run(lv, o) {
      const b = F.box, n = Math.round(VI.T(7)) + (o.hard ? 1 : 0); let go = true, gap = 0.36; F.boss.go(320, 142, 0.78, 4); const shut = () => { face('calm', 18, { eye: -0.9, eyeL: -0.85, brow: 0.7, noise: 0.4 }); F.boss.face.p.red = 0; }; shut();
      F.run((function* () { let k = 0; while (go) { const y = (K.lane(1, 4) + U.pick([0, 0, 1, -1, 2]) + 4) % 4, d = k++ % 2 ? 1 : -1, v = R(120, 168) * (o.hard ? 1.12 : 1); K.head(b.tx - d * (b.tw / 2 + 24), b.ty + ((y + 0.5) / 4 - 0.5) * b.th, d * v, 0, 0.1, { fam: 'mind', vr: d * 2.4, rot: 0 }); yield gap / F.ts; } })()); yield 0.55;
      for (let i = 0; i < n; i++) {
        const rule = i < 2 ? 1 : i === 2 ? 2 : R() < 0.42 ? 2 : 1, col = rule === 1 ? I.BLUE : I.ORANGE, c = U.lerp(1.15, 0.72, i / n); yield c - 0.36; snd('eye', { v: 0.7, r: rule === 1 ? 1 : 1.5 }); face('calm', 20, { eye: -0.3, eyeL: -0.3 }); F.shout(rule === 1 ? 'DO NOT MOVE' : 'KEEP MOVING', col, { l: 0.95, size: 19 }); hue(...(rule === 1 ? [0.1, 0.6, 1] : [1, 0.5, 0.1])); F.boss.glow = 0.3; yield 0.36;
        const d = R(0.7, 1); face('stare', 40, { glint: 1.3, red: rule === 1 ? 0 : 1 }); F.tt = 0.3; K.gaze(rule, d); P.fx({ zoom: 0.4, bright: 1.1 }, 16); cam.hit(4); snd('sting', { v: 0.25, r: rule === 1 ? 1 : 1.4 }); VI.mus.muffle(0.55, 0.05); yield d; F.tt = F.rage ? 1.16 : 1; P.fx({ zoom: 0, bright: 1 }, 9); VI.mus.muffle(0, 0.2); hue(...F.hue); shut(); F.boss.glow = 0;
      }
      go = false; yield 1.1;
    },
  };

  // ---- THE BITE: the box is inside his mouth ----
  A.bite = {
    name: 'DINNER', fam: 'teeth', box: [240, 142, 320, 318], hold: false,
    *run(lv, o) {
      const B = F.boss, b = F.box, n = Math.round(VI.T(11)) + (o.hard ? 2 : 0), wide = [1, 1.5, 2, 3][lv]; let gx = 0, side = 0; B.go(320, 396, 1.62, 6); face('scream', 7, { jaw: 0.66, inner: 0, eye: 0.5, eyeL: 0.4, long: 0.2, mblood: 1 }); hue(1, 0.25, 0.2); P.fx({ void: 0.7, rays: 0.25 }); snd('growl', { v: 0.7 }); yield 0.7;
      for (let i = 0; i < n; i++) {
        const q = i / n, iv = U.lerp(1.05, 0.72, q) * (o.hard ? 0.92 : 1); if (i === floor(n * 0.45) || i === floor(n * 0.72)) { side = 1 - side; gx = 0; } const W = side ? b.th : b.tw, lane = 21, s = F.local(F.soul.x, F.soul.y)[side], far = min(W * 0.5, 152 * (iv - 0.18) * 0.62); let g = s + R(0.45, 1) * far * (R() < 0.5 ? -1 : 1); const hw = (lane * 1.62 * wide) / 2; g = U.clamp(g, -W / 2 + hw + 2, W / 2 - hw - 2); if (abs(g - s) < 20) g = U.clamp(s + (s > 0 ? -1 : 1) * far * 0.9, -W / 2 + hw + 2, W / 2 - hw - 2); const k = Math.round(W / lane), i0 = Math.round((g - hw) / (W / k) + k / 2), w = Math.max(1, Math.round((hw * 2) / (W / k))), g0 = (i0 - k / 2) * (W / k);
        face('scream', 9, { jaw: 0.66, inner: 0, eye: 0.5, mblood: 1 }); K.bite(side, g0, g0 + w * (W / k), { n: k, warn: max(0.36, iv - 0.3), on: () => { face('grin', 40, { jaw: 0.02, mblood: 1 }); B.hy = 7; cam.to(320, 240, 1.05, R(-0.015, 0.015), 20); F.run(function* () { yield 0.13; B.hy = 0; cam.home(9); }()); if (i > n * 0.4) for (let j = 0; j < (o.hard ? 3 : 2); j++) { const x = R(F.L() + 10, F.R() - 10); F.add({ x, y: side ? F.T() - 4 : b.ty, vx: R(-50, 50), vy: side ? R(30, 70) : R(-90, -30), ay: 250, r: 4.4, rot: R(TAU), vr: R(-8, 8), fam: 'teeth', warm: 0.12, draw: (c, z) => { c.translate(z.x, z.y); c.rotate(z.rot); c.beginPath(); I.poly(c, [-5, -6, 5, -6, 4, 4, 1, 8, -3, 5], true); c.fillStyle = '#f7f3e8'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#000'; c.stroke(); } }); } } }); yield iv;
      }
      yield 0.35; B.rest(5); cam.home();
    },
  };

  // ---- THE ARMS: two hands is the normal number. Right? ----
  A.arms = {
    name: 'TOO MANY ARMS', fam: 'hands', box: [196, 166, 320, 318], hold: false,
    *run(lv, o) {
      const s = F.soul, b = F.box, n = Math.round(VI.T(13)) + (o.hard ? 2 : 0); face('cackle', 7); F.boss.br = 2; F.boss.arm(0, -120, 10, 30, 8); F.boss.arm(1, 120, 10, -30, 8); F.boss.fing = 1; snd('crack', { v: 0.8 }); yield 0.45;
      for (let i = 0; i < n; i++) {
        const q = i / n, rule = i < 3 ? 0 : i === 3 ? 1 : i === 4 ? 2 : R() < 0.45 ? U.int(1, 2) : 0, a = R(TAU), lead = R() < 0.4 ? 0.22 : 0, x = U.clamp(s.x + s.vx * lead, F.L() + 8, F.R() - 8), y = U.clamp(s.y + s.vy * lead, F.T() + 8, F.B() - 8), w = U.lerp(0.58, 0.44, q);
        if (i === 3) F.shout('BLUE: FREEZE', I.BLUE, { l: 1, size: 18 }); if (i === 4) F.shout('ORANGE: MOVE', I.ORANGE, { l: 1, size: 18 });
        const p = K.through(x, y, a), bend = i > 4 && i % 3 === 0; K.arm(p, { rule, warn: w, hold: bend ? 0.95 : 0.5, w: rule ? 7 : 5 });
        if (rule && i > 4) K.reach(x, y, a + PI / 2, { warn: w + 0.05, hold: 0.45, mute: true }); // a white one crosses the coloured one
        if (bend) F.run((function* () { yield F.early(w) + 0.2; const m = p.length, x0 = p[m - 2], y0 = p[m - 1], a2 = atan2(s.y - y0, s.x - x0); K.arm([x0, y0, x0 + cos(a2) * 330, y0 + sin(a2) * 330], { warn: 0.42, hold: 0.28 }); })());
        if (i === floor(n / 2)) { snd('crack', { v: 0.7 }); F.boss.br = 4; cam.hit(6); } yield (rule && i < 5 ? 0.95 : U.lerp(0.74, 0.6, q)) * (o.hard ? 0.9 : 1);
      }
      yield 0.55; const L = K.lane(0, 6), M = K.lane(1, 5); K.comb(0, 6, U.clamp(L + U.pick([-1, 1]), 0, 5), 1, { warn: 0.62, hold: 0.55 }); yield 0.3; K.comb(U.pick([1, 3]), 5, U.clamp(M + U.pick([-1, 1]), 0, 4), 1, { warn: 0.66, hold: 0.4 }); yield 1.5;
    },
  };

  // ---- THE LAUGH: letters and waves of sound ----
  const ha = (ch, x, y, vx, vy, o = {}) => F.add({ x, y, vx, vy, r: 8.5, ch, fam: 'mind', rot: R(-0.3, 0.3), vr: R(-1.5, 1.5), off: 900, life: 20, in: false, up: (b, d) => { const l = F.L() + 9, r = F.R() - 9, t = F.T() + 9, e = F.B() - 9; if (b.x > l && b.x < r && b.y > t && b.y < e) b.in = true; if (!b.in) return; if (b.x < l) { b.x = l; b.vx = abs(b.vx); } if (b.x > r) { b.x = r; b.vx = -abs(b.vx); } if (b.y < t) { b.y = t; b.vy = abs(b.vy); } if (b.y > e) { b.y = e; b.vy = -abs(b.vy); } }, draw: (c, b) => { I.glow(c, b.x, b.y, 24, '#ffffff', 0.35); const k = 1 + 0.12 * sin(F.t * 13 + b.x * 0.05); c.translate(b.x, b.y); c.rotate(b.rot); I.text(c, b.ch, 0, 9 * k, 19 * k, { al: 0.5, w: 4, a: 1 }); }, ...o });
  K.ha = ha;
  A.laugh = {
    name: 'NOT FUNNY', fam: 'mind', box: [256, 156, 320, 324],
    *run(lv, o) {
      const b = F.box, B = F.boss; B.go(320, 146, 0.8, 4); face('laugh', 8, { jaw: 0.35 }); B.face.ha = 9.5; snd('laugh3', { v: 0.8 }); let n = 0; P.fx({ void: 0.65 }); const T = VI.T(7.2), cap = o.hard ? 9 : 7;
      F.run((function* () { for (;;) { snd('ha' + U.int(0, 3), { v: 0.34, r: R(0.85, 1.2) }); P.ab = max(P.ab, 0.5); cam.hit(1.4); yield 0.3; } })());
      for (let t = 0, k = 0; t < T; t += 0.5, k++) { if (F.hz.filter((z) => z.ch).length < cap) { const h = B.head(), x = R(F.L() + 24, F.R() - 24), v = R(92, 135), a = R(0.35, PI - 0.35); ha(k % 2 ? 'A' : 'H', x, F.T() - 14, cos(a) * v, abs(sin(a)) * v + 20); } if (k % 3 === 1) ring(); yield 0.5; }
      function ring() { const h = B.head(), x = h[0] + 8, y = h[1] + 24, a = atan2(F.soul.y - y, F.soul.x - x), g = U.clamp(a + U.pick([-1, 1]) * R(0.2, 0.42), 0.95, 2.2); K.ring(x, y, 172 + (o.hard ? 24 : 0), [[g, 0.115], [U.clamp(g + (g > PI / 2 ? -0.62 : 0.62), 0.9, 2.25), 0.1]], { far: 420, w: 7, R: 30 }); P.wave(x, y, 9, 520, 0.7); snd('ha3', { v: 0.6, r: 0.7 }); }
      // the last joke: whole rows of it, with one letter missing
      for (const z of F.hz) if (z.ch) { z.dead = true; F.puff('ink', z.x, z.y, 3); } yield 0.5; const N = 9, w = b.tw / N; let g = K.lane(0, N); for (let i = 0; i < 4 + (o.hard ? 1 : 0); i++) { let q; do q = U.clamp(g + U.int(-3, 3), 0, N - 2); while (abs(q - g) < 2); g = q; for (let k = 0; k < N; k++) if (k !== g && k !== g + 1) ha(k % 2 ? 'A' : 'H', F.L() + w * (k + 0.5), F.T() - 14, 0, 150, { up: null, r: 9.5, off: 60, rot: 0, vr: 0 }); snd('laugh1', { v: 0.5 }); yield 0.74; } yield 1;
    },
  };
  // for him, "growl" is a word
  if (!VI.sfxFn.growl) VI.sfxFn.growl = VI.sfxFn.groan;
})();
