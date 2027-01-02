// Dying. Everything goes away except your head, your head learns something, and you get back up at the attack that killed you.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, P = VI.page, cam = VI.cam, S = VI.save, IN = VI.input, { sin, cos, PI, abs, min, max, floor } = Math, STEP = VI.STEP, R = U.rnd, snd = (n, o) => VI.snd(n, o);
  const D = {}; const HOW = { blood: 'DROWNED', hands: 'TORN APART', teeth: 'EATEN', throw: 'DROPPED', time: 'RAN OUT OF TIME', dark: 'LOST IN THE DARK', void: 'ERASED', mind: 'LOST YOUR MIND', cuts: 'CUT OUT', code: 'STOPPED WORKING' };
  const KEYTXT = (a, b) => (VI.touch ? b : a);
  const run = function* (fam) {
    const s = F.soul, d = D; VI.mus.stop(0.05); snd('sting'); cam.shake = 0; P.flash = 0.7; P.ab = 2; P.goal = {}; d.stage = 0; d.x = s.x; d.y = s.y; yield 0.1; P.inv = 1; yield 0.13; P.inv = 0; P.fx({ bright: 1, void: 0, rays: 0, zoom: 0, red: 0, glitch: 0, crt: 0, shatter: 0 }, 9); yield 0.3;
    d.stage = 1; VI.stains.clear(); cam.home(5); yield 0.45; snd('crack', { v: 0.9 }); d.split = 1; cam.hit(5); yield 0.5; snd('crunch'); snd('splat', { v: 0.8 }); cam.hit(12); d.stage = 2; d.bits = []; for (let i = 0; i < 46; i++) { const a = R(U.TAU), v = R(40, 330); d.bits.push({ x: d.x, y: d.y, vx: cos(a) * v, vy: sin(a) * v - 70, r: R(1.4, 5.4), c: i % 3 ? I.RED : '#ffffff', a: R(6), w: R(-9, 9) }); } yield 0.5;
    d.head = `YOU ${HOW[fam] || 'DIED'}`; d.headN = 0; if (HOW[fam] === 'EATEN' || HOW[fam] === 'DROWNED' || HOW[fam] === 'TORN APART' || HOW[fam] === 'DROPPED' || HOW[fam] === 'ERASED' || HOW[fam] === 'CUT OUT') d.head = `YOU WERE ${HOW[fam]}`; if (fam === 'blood') d.head = 'YOU DROWNED'; snd('laugh0', { v: 0.3, r: 0.75 }); yield 0.75;
    // the body answers
    VI.mus.play('over', { fade: 1.2 }); d.stage = 3; d.back = 0; snd('heart'); yield 0.34; snd('heart'); yield 0.4; snd('chunk', { v: 0.55 }); cam.hit(5); d.stage = 4; d.troll.set('shock', 99); d.pop = 1; yield 0.42; const q = d.got; if (q) { snd('grow'); d.grow = 0.01; yield 0.5; snd('chunk'); cam.hit(13); P.flash = 0.45; P.wave(320, 196, 22); d.show = { ...S.evo }; d.pop = 1.4; d.troll.set('grin', 12); d.name = q.name; } else d.troll.set('smug', 12); d.ready = 0; d.t = 0; yield 0.55; d.ready = 1;
  };
  VI.scenes.death = {
    enter(a) {
      const fam = a.fam || 'mind'; S.deaths++; S.cause[fam] = (S.cause[fam] || 0) + 1; S.last = { fam, atk: F.atk, phase: F.phase, bhp: F.bhp }; VI.G.died(); const before = { ...S.evo }, got = VI.adapt(fam); S.lastEvo = got && got.lv === 1 ? got.fam : null; S.left = 0; VI.store();
      Object.assign(D, { stage: 0, split: 0, bits: [], head: '', headN: 0, got, show: before, grow: 0, pop: 0, name: '', t: 0, ready: 0, n: 0, troll: new VI.Troll(), back: 0, sel: 0, fam }); D.can = S.deaths >= 8 && !a.train; this.co = new VI.Co(run(fam)); this.bye = 0;
    },
    step(dt) {
      const d = D; d.t += dt; d.troll.step(dt); d.pop = U.damp(d.pop, 0, 9, dt); if (d.head) d.headN += dt * 26; if (d.name) d.n += dt * 46; for (const b of d.bits) { b.vy += 300 * dt; if (d.stage === 3) { b.vx = U.damp(b.vx, (320 - b.x) * 6, 9, dt); b.vy = U.damp(b.vy, (196 - b.y) * 6, 9, dt); } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; }
      if (this.bye) { this.bye += dt; P.bright = max(0, 1 - this.bye * 3.4); if (this.bye > 0.34) { P.bright = 1; if (d.stay) VI.go('end', { id: 3 }); else VI.go('fight', { retry: true }); } return; }
      const press = IN.ok || IN.taps.length; if (!d.ready) { if (press) for (let i = 0; i < 2400 && !d.ready; i++) { if (this.co.step(STEP)) break; } if (!d.ready) this.co.step(dt); else { d.pop = 0.4; d.headN = 99; P.inv = 0; } return; }
      if (d.can) { if (IN.left || IN.right || IN.up || IN.down) { d.sel = 1 - d.sel; snd('move'); } if (IN.tapIn(120, 398, 190, 50)) { d.sel = 0; } else if (IN.tapIn(330, 398, 190, 50)) { d.sel = 1; } else if (IN.taps.length) return; } if (press) { snd(d.sel ? 'no' : 'ok'); d.stay = d.can && d.sel === 1; this.bye = 0.001; VI.mus.stop(0.3); }
    },
    draw(c) {
      const d = D; if (d.stage === 0) { F.draw(c); return; }
      if (d.stage === 1) { const j = d.split ? 1.6 : 0.7, sl = { ...F.soul, x: d.x + R(-j, j), y: d.y + R(-j, j), inv: 0, flash: 0, mode: 'free' }; VI.drawSoul(c, sl); if (d.split) { c.beginPath(); I.poly(c, [d.x - 2, d.y - 13, d.x + 3, d.y - 6, d.x - 3, d.y, d.x + 2, d.y + 6, d.x - 1, d.y + 13], false); c.lineWidth = 3; c.strokeStyle = I.RED; c.stroke(); } return; }
      for (const b of d.bits) if (d.stage < 4) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.c; c.beginPath(); c.ellipse(0, 0, b.r * 1.5, b.r, 0, 0, 7); c.fill(); c.restore(); }
      if (d.head) I.text(c, d.head, 320, 62, 30, { al: 0.5, w: 5, col: I.RED, a: 1.1, n: floor(d.headN) });
      if (d.stage >= 4) {
        const k = 1 + d.pop * 0.35, g = d.grow && !d.name ? 3 : 0; I.glow(c, 320, 196, 190, d.name ? I.RED : '#8890a8', 0.35 + d.pop * 0.4); VI.drawTroll(c, d.troll, 320 + R(-g, g), (d.show.throw ? 180 : 196) + R(-g, g), (d.show.throw ? 0.82 : 0.9) * k, sin(I.t * 1.2) * 0.02, { evo: d.show, j: 0.9 });
        if (d.name) { const q = d.got; I.text(c, q.spill ? 'YOUR BODY LEARNED SOMETHING ELSE INSTEAD' : 'YOUR BODY LEARNED SOMETHING', 320, 318, 11, { al: 0.5, w: 1.8, a: 0.2 }); let x = 320 - (I.width(q.name, 24) + 16 + I.width('I'.repeat(q.lv), 24)) / 2; x = I.text(c, q.name, x, 350, 24, { w: 4, col: I.GREEN, n: floor(d.n) }); I.text(c, 'I'.repeat(q.lv), x + 16, 350, 24, { w: 4, col: I.GREEN, n: floor(d.n - q.name.length) }); I.wrap(q.text, 14, 470).forEach((l, i, L) => I.text(c, l, 320, 376 + i * 19, 14, { al: 0.5, w: 2.1, a: 0.2, n: floor(d.n - 12 - (i ? L.slice(0, i).join('').length : 0)) })); }
        else if (!d.got) { I.text(c, 'YOUR BODY HAS NOTHING LEFT TO LEARN.', 320, 340, 16, { al: 0.5, w: 2.4 }); I.text(c, 'You are on your own now.', 320, 366, 14, { al: 0.5, w: 2.1, a: 0.2 }); }
      }
      if (d.ready) { const on = (i) => (d.can ? d.sel === i : true); if (d.can) { I.text(c, 'GET BACK UP', 215, 432, 17, { al: 0.5, w: 2.7, col: on(0) ? I.YELLOW : I.ORANGE }); I.text(c, 'STAY DOWN', 425, 432, 17, { al: 0.5, w: 2.7, col: on(1) ? I.YELLOW : I.ORANGE }); VI.drawSoul(c, { x: d.sel ? 425 - I.width('STAY DOWN', 17) / 2 - 20 : 215 - I.width('GET BACK UP', 17) / 2 - 20, y: 424, inv: 0 }); } else if (floor(d.t * 1.7) % 4) I.text(c, KEYTXT('Z: GET BACK UP', 'TAP: GET BACK UP'), 320, 438, 16, { al: 0.5, w: 2.5, col: I.YELLOW }); I.text(c, `DEATH ${S.deaths}     LV ${VI.level()}     HP ${VI.maxHp()}     SAVED: ${VI.G.where()}`, 320, 466, 10.5, { al: 0.5, w: 1.7, a: 0.2, col: I.GREY }); }
    },
    leave() { P.inv = 0; },
  };
  VI.deathState = D;
})();
