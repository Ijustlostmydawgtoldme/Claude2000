// Phase 2: he stops playing by the rules. He pokes at your menu, lies with it, and eats it, button by button.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, K = VI.K, G = VI.G, P = VI.page, cam = VI.cam, S = VI.save, { sin, cos, PI, abs, min, max, floor, round } = Math, STEP = VI.STEP, R = U.rnd;
  const snd = (n, o) => VI.snd(n, o), say = F.talk, tf = F.reply, tell = F.tell, face = (n, k, m) => F.boss.face.set(n, k, m);

  // while you choose, he pokes at whatever you are about to choose
  G.poke = (iv = 1.6, w = 0.9, many = 1) => function* () {
    yield 1.2; for (;;) { const s = F.soul, hit = (x, y) => { const q = x < 320 ? -1 : 1, a = K.arm([F.boss.x, F.boss.y + 6, 320 + q * 300, 250, x + q * 26, y - 70, x, y + 14], { warn: w, hold: 0.22, w: 5, shake: 4 }); a.tag = 'menu'; a.stay = true; }; hit(s.x, s.y); if (many > 1) { const L = F.btn.filter((b) => b.dead < 1 && abs(b.x + b.ox + 19 - s.x) > 60); if (L.length > 1) { const b = U.pick(L); hit(b.x + b.ox + 19, b.y + 20); } } yield iv + R(-0.15, 0.25); }
  };
  // he bends down and bites a button out of your menu
  G.eat = function* (i) {
    const b = F.btn[i], B = F.boss; F.hold = false; F.bossTop = true; snd('growl', { v: 0.7 }); face('scream', 9, { jaw: 0.74, inner: 0 }); B.arm(0, -90, 130, 30, 8); B.arm(1, 90, 130, -30, 8); B.go(b.x + b.w / 2 - 14, 508, 1.05, 8); for (let t = 0; t < 0.85; t += STEP) { b.ox = R(-1, 1) * 3 * (t / 0.85); b.oy = R(-1, 1) * 2; yield null; }
    face('grin', 60, { jaw: 0.02, mblood: 1 }); yield 0.05; snd('crunch'); snd('eat', { v: 0.8 }); cam.hit(13); P.wave(b.x + 64, 456, 18); F.puff('ink', b.x + b.w / 2, 456, 26, { col: I.ORANGE, v: 1.7, s: 1.5 }); b.dead = 1; for (let k = 0; k < 4; k++) { yield 0.16; snd('crunch', { v: 0.35, r: 1.2 }); B.hy = k % 2 ? 4 : 0; } snd('gulp'); B.hy = 0; B.rest(6); yield 0.4; F.bossTop = false; F.hold = true;
  };
  const swing = (x, t) => (t > 3.1 ? 1.1 : 0.5 - 0.5 * cos(t * 3.9));
  const BAR = [
    { T: 1 }, { T: 1.15, warp: (x) => (x < 0.33 ? x : x < 0.58 ? 0.33 : 0.33 + (x - 0.58) * 1.7) }, { T: 0.95, warp: (x) => (x > 1.02 ? 1.1 : 1 - x) }, { T: 1, warp: swing }, { T: 1.2, warp: (x) => x ** 2.7 },
    { T: 1.05, during: (u, t) => { u.ghost = [u.x - 0.17, u.x + 0.15, U.sat(1 - u.x)]; } }, { T: 1, during: (u) => { u.hide = U.sat((u.x - 0.18) * 6); } },
  ];
  G.BAR = BAR;

  VI.PHASE[2] = function* (o) {
    const B = F.boss; F.floor = 500; F.cap = 52; F.dmg = 4; F.rotk = 0.25; F.bhp = min(F.bhp, 750); if (F.hp < F.max) F.heal(F.max - F.hp);
    const L = [
      { id: 'clock', text: '* The box is sweating. He is poking at your buttons.', line: ["Do you know what time it is? It's TEETH o'clock. No. It's _HANDS_ o'clock.", 'grin'], atk: G.poke(1.7, 0.95) },
      { id: 'dark', text: '* You can hear him blinking.', line: ['Shhh. I turned it off. The _everything._ So that we can _talk._', 'sweet'], atk: G.poke(1.5, 0.85), eat: 3, eaten: ['Mmf. MERCY. It tastes like _giving up._', 'grin'] },
      { id: 'cut', text: '* The buttons are lying. Only their places are honest.', line: ['Rock. Paper. Scissors. You are paper. I am _never_ rock.', 'cackle'], atk: G.poke(1.5, 0.85), lie: 1 },
      { id: 'choir', text: '* He is looking at your pockets.', line: ['Listen! They are _SINGING!_ They all told me that I am not funny. Now they only do THIS.', 'laugh'], atk: G.poke(1.35, 0.8, 2), eat: 2, items: 1 },
      { id: 'nerves', text: '* It smells like burnt hair and old jokes.', line: ["You're getting on my nerves. No. Really. Get ON them. _GET ON MY NERVES._", 'rage'], atk: G.poke(1.25, 0.72, 2), jump: 1, eat: 1, eaten: ["You can't ACT. _I_ can act. Watch. This is me being _FINE._", 'sweet'] },
      { id: 'erase', text: '* There is only one button left. It is shaking.', line: ["I keep forgetting _pieces._ Of me. Of the floor. You don't NEED the floor. Do you?", 'hollow'], shake: 2 },
      { id: 'wrong', text: '* FIGHT wants to go home.', line: ["Which way is up? They keep changing it. _I_ keep changing it. WHO KEEPS _CHANGING_ IT?", 'cackle'], shake: 4, names: 1 },
    ];
    for (const q of L.slice(0, o.a)) { if (q.eat !== undefined) F.btn[q.eat].dead = 1; if (q.items) F.items = []; } // what he has already eaten
    // he stops pretending
    F.hold = true; F.box.ton = 1; F.stats = 1; VI.mus.duck(1, 0.05); VI.mus.play('p2', { out: 0.05 }); B.face.hurt('crack', max(0.3, B.face.keep.crack || 0)); B.face.hurt('mblood', 0.7); G.look({ void: 0.72, rays: 0.35 }, [0.95, 0.22, 0.3], true); P.flash = 0.8; cam.hit(16); P.wave(320, 110, 30); snd('scream', { v: 0.6 }); face('scream', 20); for (let i = 0; i < 9; i++) VI.stains.add(R(20, 620), R(10, 250), R(6, 20)); yield 0.8; if (o.again) yield* G.hi(); else yield* tell('* He stops pretending that this is a game.');
    for (let i = o.a; i < L.length; i++) {
      const q = L[i]; let t = 0; const alive = () => F.btn.filter((b) => b.dead < 1), NAMES = ['FIGHT', 'FLIGHT', 'FRIGHT', 'FRUIT', 'FIGHT?', 'FAKE', 'FINE'];
      const trick = (u, sel) => { t += STEP; if (q.lie && floor(t / 0.75) !== floor((t - STEP) / 0.75)) { const A = alive(), N = U.shuffle(A.map((b) => b.k)); A.forEach((b, k) => (b.lab = N[k])); snd('click', { v: 0.3 }); } if (q.jump) F.btn.forEach((b, k) => { b.oy = -abs(sin(t * 3.4 + k * 1.3)) * 16; b.ox = sin(t * 2.1 + k * 2) * 15; }); if (q.shake) { const b = F.btn[0]; b.ox = R(-1, 1) * q.shake + (q.names ? 150 + 150 * sin(t * 1.1 - 1.57) : 0); b.oy = R(-1, 1) * q.shake; if (q.names) b.lab = NAMES[floor(t * 3) % NAMES.length]; } };
      if (!(o.m && i === o.a)) {
        G.mark(i); yield* F.turn({ text: q.text, acts: G.acts, hold: true, atk: q.atk, trick, bar: BAR[i] }); for (const b of F.btn) { b.lab = null; b.ox = b.oy = 0; } if (F.bhp <= F.floor && i >= 4) break; F.lastB = 0;
        yield* say(q.line[0], { face: q.line[1] });
      }
      G.mark(i, 1); const h = F.hits; yield* F.attack(q.id); yield 0.25; yield* G.react(h, 0.5);
      if (q.eat !== undefined) { yield* G.eat(q.eat); if (q.eaten) yield* say(q.eaten[0], { face: q.eaten[1] }); if (q.items) { const bomb = F.items.some((a) => a.n === 'Not a Bomb'); yield* say(F.items.length ? 'Your POCKETS! They were full of _STUFF!_' : 'There was nothing in there. Just a little bit of _you._', { face: 'grin' }); F.items = []; if (bomb) { snd('tick'); yield 0.35; yield* say('...why is it _ticking._', { face: 'lost', hold: 0.5 }); snd('tick', { r: 1.3 }); yield 0.2; snd('tick', { r: 1.6 }); yield 0.15; face('grin', 50, { sx: 1.35, sy: 1.25, eye: 0.9, eyeL: 0.9 }); snd('boom'); cam.hit(20); P.flash = 1; const e = B.head(); P.wave(e[0], e[1], 36, 760, 0.9); F.puff('blood', e[0], e[1] + 20, 34, { v: 2.4 }); F.bossHurt(50, true); B.face.hurt('crack', min(0.9, (B.face.keep.crack || 0) + 0.15)); yield 0.7; yield* say('...that one was _GOOD._', { face: 'kind', fk: 4, sp: 14 }); F.jokes += 0.5; } } }
    }
    // the last button
    F.bhp = F.floor; F.hold = true; F.setBox(576, 136); for (const k of [3, 2, 1]) if (F.btn[k].dead < 1) { F.btn[k].dead = 1; F.puff('ink', F.btn[k].x + 60, 456, 14, { col: I.ORANGE, v: 1.4 }); snd('crunch'); cam.hit(6); yield 0.25; }
    yield* say("No more turns. Turns are for people who _WAIT._", { face: 'stare' }); yield* G.eat(0); yield 0.2;
    F.bub = F.mkText('My turn. My turn! MY TURN. MY TURN. MY TURN. MY TU', { w: 170, size: 16, voice: 'ge', a: 0.6, fat: 0.145, sp: 30 }); F.bub.at = [436, 34, 196]; face('rage', 12); B.face.ha = 3; P.fx({ glitch: 0.35, zoom: 0.5 }, 1.2); yield () => F.bub.done;
  };
})();
