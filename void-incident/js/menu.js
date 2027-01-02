// Everything around the fight: title, settings, the rules, the training room and the pause.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, P = VI.page, cam = VI.cam, S = VI.save, IN = VI.input, { sin, cos, PI, abs, min, max, floor, round } = Math, STEP = VI.STEP, R = U.rnd, snd = (n, o) => VI.snd(n, o);
  // a list of lines. Keys, mouse and fingers
  class List {
    constructor(L, x, y, lh = 34, size = 19, o = {}) { Object.assign(this, { L, x, y, lh, size, sel: 0, soul: { x: x - 24, y, inv: 0 } }, o); }
    at(i) { return this.y + i * this.lh; }
    step(dt) {
      const L = this.L, n = L.length, was = this.sel; if (IN.up || IN.sup) this.sel = (this.sel + n - 1) % n; if (IN.down || IN.sdown) this.sel = (this.sel + 1) % n; const w = this.w || 300, hit = (x, y, i) => x > this.x - 46 && x < this.x + w && y > this.at(i) - this.lh * 0.72 && y < this.at(i) + this.lh * 0.28; if (IN.px !== this.mx || IN.py !== this.my) { this.mx = IN.px; this.my = IN.py; for (let i = 0; i < n; i++) if (hit(IN.px, IN.py, i)) this.sel = i; }
      if (was !== this.sel) snd('move'); const q = L[this.sel]; if (q.lr && (IN.left || IN.right || IN.sleft || IN.sright)) { q.lr(IN.right || IN.sright ? 1 : -1); snd('move'); } let go = IN.ok; for (const t of IN.taps) for (let i = 0; i < n; i++) if (hit(t.x, t.y, i)) { this.sel = i; if (L[i].lr) { L[i].lr(t.x > this.x + w * 0.55 ? 1 : t.x < this.x + w * 0.25 && !L[i].go ? -1 : 1); snd('move'); } else go = true; } const e = L[this.sel]; if (go && e.go) { snd('ok'); e.go(); } else if (go && e.lr) { e.lr(1); snd('move'); }
      this.soul.x = U.damp(this.soul.x, this.x - 24, 24, dt); this.soul.y = U.damp(this.soul.y, this.at(this.sel) - this.size * 0.45, 24, dt);
    }
    draw(c) { this.L.forEach((q, i) => { const on = i === this.sel, s = typeof q.n === 'function' ? q.n() : q.n; I.text(c, s, this.x, this.at(i), this.size, { w: this.size * 0.15, col: on ? I.YELLOW : q.col || I.INK, a: on ? 1 : 0.3, seed: i * 31 }); }); VI.drawSoul(c, this.soul); }
  }
  VI.List = List;
  const bar = (v) => '[' + '#'.repeat(round(v * 10)) + '-'.repeat(10 - round(v * 10)) + ']', vol = (k) => (d) => { S.opt[k] = U.sat(round(S.opt[k] * 10 + d) / 10); VI.volume(); VI.store(); };
  const SET = () => [{ n: () => `Music  ${bar(S.opt.mus)}`, lr: vol('mus') }, { n: () => `Sound  ${bar(S.opt.sfx)}`, lr: vol('sfx') }, { n: () => `Flashing: ${S.opt.calm ? 'LESS' : 'ALL OF IT'}`, lr: () => { S.opt.calm = !S.opt.calm; P.calm = S.opt.calm; VI.store(); } }];
  const back = (c, t) => I.text(c, t, 320, 462, 11, { al: 0.5, w: 1.8, col: I.GREY, a: 0.2 });
  const key = (a, b) => (VI.touch ? b : a);

  // ---- title ----
  const LINE = ['Come _closer._', 'I can see you. I can see your _tabs._', "Don't click FIGHT. _Click it._", 'Is it still night over there?', "I'm not laughing. This is just how my face _went._", "(Is he looking?) He's LOOKING."];
  const T = {}; const ENDS = ['THE LAST JOKE', 'NO PROBLEM', 'FORGOTTEN', 'PROBLEM SOLVED'];
  const open = (n) => { T.page = n; T.t = 0; if (n === 'main') { const p = S.cp && (S.cp.p > 1 || S.cp.a) ? S.cp.p : 0; T.again = false; T.list = new List([...(p ? [{ n: `Continue: phase ${p} of 5`, go: () => start({ cont: true }) }, { n: () => (T.again ? 'Really? Press again.' : 'Start over'), go: () => { if (T.again) start({}); T.again = true; } }] : [{ n: S.runs ? 'Fight him again' : 'Fight him', go: () => start({}) }]), { n: 'Training room', go: () => open('train') }, { n: 'Settings', go: () => open('set') }, { n: 'How to survive', go: () => open('how') }], 74, p ? 258 : 272, p ? 33 : 35, 20); } if (n === 'set') T.list = new List([...SET(), { n: () => (T.sure ? 'REALLY forget everything? Press again.' : 'Make him forget me'), col: I.RED, go: () => { if (!T.sure) { T.sure = true; return; } T.sure = false; VI.forget(); snd('zap'); T.say('...who are _you?_', 'lost'); } }, { n: 'Back', go: () => open('main') }], 74, 262, 35, 18, { w: 420 }); if (n === 'how') T.list = new List([{ n: 'Back', go: () => open('main') }], 74, 446, 35, 18); if (n === 'train') trainList(); };
  const trainList = () => { const L = Object.keys(VI.ATK).filter((k) => S.met[k] && !VI.ATK[k].hidden); T.met = L; T.tp = T.tp || 0; const per = 7, n = max(1, Math.ceil(L.length / per)); T.tp = (T.tp + n) % n; const q = L.slice(T.tp * per, T.tp * per + per).map((k) => ({ n: 'The ' + VI.ATK[k].name + ' incident', go: () => VI.go('train', { id: k }) })); if (n > 1) q.push({ n: `More (${T.tp + 1} of ${n})`, col: I.GREY, go: () => { T.tp++; trainList(); } }); q.push({ n: 'Back', col: I.GREY, go: () => open('main') }); T.list = new List(q, 74, 158, 31, 16, { w: 420 }); };
  const start = (o) => { T.how = o; T.bye = 0.001; snd('laugh2', { v: 0.7 }); T.face.set('scream', 14); cam.hit(8); VI.mus.stop(0.5); };
  VI.scenes.title = {
    enter() { P.reset(); P.calm = !!S.opt.calm; VI.stains.clear(); T.face = new VI.Ge(); T.face.set('smile').snap(); T.x = 452; T.y = 246; T.s = 1.72; T.bub = null; T.next = 5; T.bye = 0; T.sure = false; T.say = (s, f) => { T.bub = F.mkText(s, { w: 150, size: 14, voice: 'ge', a: 0.55, sp: 30 }); T.bubT = 0; T.face.set(f || 'grin', 7); }; F.boss = F.boss || new VI.Boss(); VI.mus.play('title', { fade: 1.5 }); P.void = 0.5; P.setTint(0.6, 0.66, 0.85, true); cam.sway = 1; open(S.opt.calm === null ? 'first' : 'main'); if (T.page === 'first') T.list = new List([{ n: 'Show me everything', go: () => pick(false) }, { n: 'Flash and shake less', go: () => pick(true) }], 208, 360, 38, 19); },
    step(dt) {
      const f = T.face; T.t += dt; f.step(dt); T.soulT = (T.soulT || 0) + dt; const L = T.list, hx = T.x, hy = T.y - 20, lx = IN.mouseT && performance.now() - IN.mouseT < 2500 ? IN.px : L.soul.x, ly = IN.mouseT && performance.now() - IN.mouseT < 2500 ? IN.py : L.soul.y; f.look((lx - hx) / 190, (ly - hy) / 150); P.eye[0] = T.x; P.eye[1] = T.y;
      if (T.bye) { T.bye += dt; T.s += dt * (1.2 + T.bye * 9); T.x = U.damp(T.x, 320, 5, dt); P.zoom = min(1, T.bye * 1.4); P.red = min(1, T.bye); if (T.bye > 1) VI.go('fight', T.how || {}); return; }
      if (T.page === 'main' && !T.bub) { T.next -= dt; if (T.next < 0) { T.next = R(9, 16); const night = new Date().getHours() < 5; T.say(S.deaths && R() < 0.3 ? `${S.deaths} times. I _count._` : night && R() < 0.5 ? "You should be _asleep._ I'm glad you're _not._" : LINE[(T.li = ((T.li === undefined ? U.int(0, 5) : T.li) + 1) % LINE.length)], U.pick(['grin', 'stare', 'sweet', 'laugh'])); } }
      if (T.bub) { const was = floor(T.bub.n), old = F.boss.face; F.boss.face = f; F.typed(T.bub, dt); F.boss.face = old; if (T.bub.done) { T.bubT += dt; if (T.bubT > 1.8) { T.bub = null; f.set('smile', 4); } } }
      L.step(dt); if (IN.no || IN.pause) { if (T.page !== 'main' && T.page !== 'first') { snd('no', { v: 0.3 }); open('main'); } }
    },
    draw(c) {
      const f = T.face, t = I.t; c.save(); const calm = T.page === 'main' || T.page === 'first' || T.bye ? 1 : 0.3; c.globalAlpha = calm; f.draw(c, T.x + sin(t * 0.5) * 4, T.y + sin(t * 0.8) * 5, T.s * (1 + 0.012 * sin(t * 1.1)), sin(t * 0.37) * 0.04); c.restore(); if (T.bye > 0.5) return;
      if (T.page !== 'train' && T.page !== 'how') { const g = (i) => (R() < 0.004 ? { dx: R(-9, 9), col: I.RED } : null); I.text(c, 'THE', 52, 74, 20, { w: 3.1, a: 0.6 }); I.text(c, 'VOID', 48, 150, 74, { w: 12.5, a: 1.4, each: g }); I.text(c, 'INCIDENT', 51, 196, 33, { w: 5.4, a: 1, col: I.RED, each: g }); }
      if (T.page === 'first') { c.fillStyle = 'rgba(0,0,0,.84)'; c.fillRect(48, 216, 544, 208); c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeRect(48, 216, 544, 208); I.wrap('This game flashes, shakes and bleeds. It also lies: it will pretend to crash and to touch your computer. It never really does. Everything happens inside this page.', 14.5, 490).forEach((l, i) => I.text(c, l, 320, 248 + i * 24, 14.5, { al: 0.5, w: 2.1, a: 0.2 })); }
      if (T.page === 'set') I.text(c, key('Left and right change a line.', 'Tap a line to change it.'), 74, 232, 12, { w: 1.9, col: I.GREY, a: 0.2 });
      if (T.page === 'train') { I.text(c, 'TRAINING ROOM', 52, 84, 30, { w: 4.8, a: 0.8 }); I.text(c, T.met.length ? 'Attacks he has shown you. You cannot die in here. He can wait.' : 'He has not shown you anything yet. Go and meet him first.', 54, 114, 13, { w: 2, col: I.GREY, a: 0.2 }); }
      if (T.page === 'how') { I.text(c, 'HOW TO SURVIVE', 52, 72, 30, { w: 4.8, a: 0.8 }); const L = [[key('Arrows or WASD', 'Drag anywhere'), 'move your head'], [key('Z, Enter, Space', 'Tap'), 'choose, hit, continue'], [key('X or Shift', ''), 'back. While moving: slow and exact'], [key('Escape or P', 'The two lines, top right'), 'pause']].filter((q) => q[0]); let y = 106; for (const [a, b] of L) { I.text(c, a, 56, y, 14.5, { w: 2.2, col: I.YELLOW, a: 0.2 }); I.text(c, b, 262, y, 14.5, { w: 2.1, a: 0.2 }); y += 23; } y += 11; for (const [col, a, b] of [['#ffffff', 'WHITE', 'always hurts'], [I.BLUE, 'BLUE', 'hurts only if you move. Freeze.'], [I.ORANGE, 'ORANGE', 'hurts only if you stand still. Move.'], [I.GREEN, 'GREEN', 'heals'], [I.YELLOW, 'YELLOW', 'a piece of a button. Grab it.']]) { I.glow(c, 66, y - 6, 22, col, 0.7); c.beginPath(); c.arc(66, y - 6, 6, 0, 7); c.fillStyle = col; c.fill(); I.text(c, a, 86, y, 14.5, { w: 2.2, col, a: 0.2 }); I.text(c, b, 262, y, 14.5, { w: 2.1, a: 0.2 }); y += 23; } y += 10; I.wrap('Every attack is a save point. If you die, you get back up at that attack, and your head has adapted to the thing that killed you. Everybody dies here. That is how you win.', 14.5, 530).forEach((l, i) => I.text(c, l, 56, y + i * 21, 14.5, { w: 2.1, a: 0.2 })); }
      T.list.draw(c);
      if (T.page === 'main') { VI.drawTroll(c, (T.me = T.me || new VI.Troll()), 84, 440, 0.24, 0, { j: 0.9 }); I.text(c, S.deaths ? `LV ${VI.level()}    died ${S.deaths} ${S.deaths === 1 ? 'time' : 'times'}` : 'LV 1    not dead yet', 122, 446, 13, { w: 2, a: 0.2, col: I.GREY }); ENDS.forEach((e, i) => { const k = S.ends[i + 1]; I.text(c, k ? e : '? ? ?', 604, 418 + i * 15 - 2, 9, { al: 1, w: 1.5, a: 0.2, col: k ? I.GREEN : '#4a4a55' }); }); }
      if (T.bub) { const q = T.bub, h = q.lines.length * 20 + 20, x = 344, y = 390; c.fillStyle = '#000'; c.fillRect(x, y, 176, h); c.lineWidth = 2.6; c.strokeStyle = '#fff'; c.strokeRect(x, y, 176, h); F.drawText(c, q, x + 13, y + 26, 20); }
    },
    leave() { cam.sway = 0; },
  };
  const pick = (v) => { S.opt.calm = v; P.calm = v; VI.store(); T.say('Good. _Good._', 'grin'); open('main'); };

  // ---- pause: he waits, but he comes closer ----
  const Z = (VI.pause = { on: false, t: 0,
    want: () => IN.pause || IN.tapIn(596, 4, 44, 40), open() { Z.on = true; Z.t = 0; VI.mus.muffle(0.75); VI.mus.duck(0.5); snd('no', { v: 0.4 }); Z.face = Z.face || new VI.Ge(); Z.face.set('stare').snap(); Z.keep = { zoom: P.zoom, glitch: P.glitch, shatter: P.shatter, inv: P.inv }; Z.list = new List([{ n: 'Keep fighting', go: Z.close }, ...SET(), { n: VI.sceneName === 'train' ? 'Leave the training room' : 'Run away for real', go: () => { Z.on = false; if (VI.sceneName === 'fight') { S.left = 1; VI.store(); } VI.go('title'); } }], 214, 250, 36, 18, { w: 330 }); }, close() { Z.on = false; VI.mus.muffle(0); VI.mus.duck(1); },
    step(dt) { Z.t += dt; Z.face.step(dt); Z.face.look((Z.list.soul.x - 320) / 200, 1); if (Z.t > 25 && Z.face.name === 'stare') Z.face.set('grin', 0.6); if (IN.pause || IN.no) { Z.close(); return; } Z.list.step(dt); },
    draw(c) {
      if (!Z.on) { if ((VI.touch || VI.sceneName === 'train') && !F.hidePause) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(612, 12, 5, 18); c.fillRect(622, 12, 5, 18); } return; }
      c.fillStyle = 'rgba(0,0,0,.84)'; c.fillRect(-900, -900, 2600, 2600); const k = min(1, Z.t / 60), s = 0.72 + 1.5 * k * k; Z.face.draw(c, 320, 120 + 60 * k, s, sin(I.t * 0.6) * 0.03); I.text(c, Z.t < 25 ? "GO AHEAD. I'LL WAIT." : Z.t < 50 ? 'STILL HERE.' : 'TAKE YOUR TIME. I HAVE ALL OF IT.', 320, 218, 13, { al: 0.5, w: 2.1, col: I.RED, a: 0.9 }); Z.list.draw(c);
    },
  });

  // ---- training: one attack again and again, and nobody dies ----
  VI.scenes.train = {
    enter(o) { P.reset(); F.reset(); F.n = {}; F.god = true; F.boss.legs = 0; F.hp = F.max; F.stats = 0; this.id = o.id; const A = VI.ATK[o.id], s = this; this.best = null; this.round = 0; P.void = 0.4; VI.mus.play(A.song || 'p1'); F.phase = A.phase || 1; F.main = new VI.Co((function* () { yield 0.5; for (;;) { F.hits = 0; s.round++; if (A.setup) A.setup(); yield* F.attack(o.id, { quiet: !!F.desk }); s.last = F.hits; if (s.best === null || F.hits < s.best) s.best = F.hits; if (!F.hits) { snd0('heal'); yield* F.talk(U.pick(['Fine. FINE. Again.', 'You only did that because it is _not real._', 'Do that when it _counts._']), { face: 'stare' }); } yield 0.7; } })()); },
    step(dt) { if (VI.pause.on) return VI.pause.step(dt); if (VI.pause.want()) return VI.pause.open(); F.step(dt); },
    draw(c) { F.draw(c); if (this.round) { const x = F.desk ? 176 : 42, y = F.desk ? 30 : 462; I.text(c, `HITS ${F.hits}`, x, y, 15, { w: 2.3, col: F.hits ? I.RED : I.GREEN }); if (this.best !== null) I.text(c, this.best ? `BEST ${this.best}` : 'BEST 0  PERFECT', x + 108, y, 15, { w: 2.3 }); I.text(c, key('ESC: LEAVE', ''), F.desk ? 540 : 606, y, 12, { al: 1, w: 1.9, col: I.GREY }); } VI.pause.draw(c); },
    leave() { VI.pause.on = false; if (F.desk) VI.desk.shut(); VI.mus.muffle(0); VI.mus.duck(1); },
  };
  const snd0 = (n) => VI.snd(n);
})();
