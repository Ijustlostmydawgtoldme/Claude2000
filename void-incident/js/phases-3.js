// Phase 4: no more turns. The buttons he ate come out of him in pieces; grab one and you hit him.
// Phase 5: he throws everything that is left, and then there is one decision.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, K = VI.K, G = VI.G, P = VI.page, cam = VI.cam, S = VI.save, { sin, cos, PI, abs, min, max, hypot, floor, round } = Math, STEP = VI.STEP, R = U.rnd;
  const snd = (n, o) => VI.snd(n, o), say = F.talk, tf = F.reply, tell = F.tell, face = (n, k, m) => F.boss.face.set(n, k, m), n = G.n;

  // ---- the third joke. Nobody laughs at this one ----
  G.joke[3] = function* () {
    yield* tf('So a clown walks into a void.', { face: 'smug' }); VI.mus.duck(0.2, 0.3); yield* say('...and?', { face: 'stare', sp: 10 }); yield* tf("That's it. That's the joke. He's still in there.", { face: 'grin' }); face('hollow', 4); yield 0.9; yield* say('...', { face: 'kind', fk: 3, sp: 3, hold: 0.8 }); yield* say('...is he okay?', { face: 'kind', sp: 12 }); yield* tf('No.', { face: 'smug' }); yield* say("...that's a good joke. I _hate_ it.", { face: 'lost', sp: 18 }); VI.mus.duck(1, 0.2);
  };

  // ---- pieces of buttons ----
  const bits = { FIGHT: () => { const h = F.boss.head(); snd('ok'); snd('chunk', { v: 0.5 }); F.heal(4); if (h[1] > F.box.ty - F.box.th / 2 - 24 || F.boss.s > 1.1) { const d = min(F.cap, round(34 * R(0.85, 1.1) * VI.power())); snd('hit'); cam.hit(8); F.boss.face.dent(R(-60, 60), R(-40, 20), R(-40, 40), 50); F.puff('blood', h[0], F.T() - 6, 14, { v: 1.6 }); F.fx.push({ k: 'star', x: h[0], y: F.T() - 20, r: 46, t: 0, l: 0.18, vx: 0, vy: 0, g: 0, col: I.INK }); F.bossHurt(d, false); } else F.run((function* () { yield* F.strike(R(0.85, 1.1), R() < 0.22, { k: 0.8 }); })(), 'ui'); }, ACT: () => { snd('bell'); snd('heal', { v: 0.5 }); F.jk3 = 1; F.num(F.soul.x, F.soul.y - 22, 'JOKE READY', I.YELLOW, 13); } };
  G.take = (k) => bits[k]();
  const piece = (kind) => (x, y, o = {}) => F.add({ x, y, r: 13, good: kind, fam: 'none', ts: 1, life: 4.6, stay: true, off: 999, z: 1, hit: (b) => { b.dead = true; F.ringAt(b.x, b.y, 6, 300, I.YELLOW); bits[kind](); return false; }, draw: (c, z) => { const l = z.life - z.age; if (l < 1.1 && floor(l * 12) % 2) return; K.piece(c, z.x, z.y, kind, min(1, z.age * 5)); }, ...o });
  const spot = () => { const b = F.box, s = F.soul; let p, k = 0; do { p = F.world(R(-0.5, 0.5) * (b.tw - 44), R(-0.5, 0.5) * (b.th - 44)); } while (hypot(p[0] - s.x, p[1] - s.y) < 74 && k++ < 14); return p; };
  const pieces = function* () { let first = !S.tips.piece; for (;;) { yield R(1.5, 2.6); yield () => F.ctl && !F.dead && !F.hz.some((h) => h.good || h.kind === 3); const A = VI.ATK[F.atk] || {}, act = F.phase === 4 && !F.jk3 && F.jokes >= 1 && F.seg >= 3 && F.atk !== 'chew' && R() < 0.6, k = act ? 'ACT' : 'FIGHT'; if (F.bhp <= F.floor && !act) continue; if (A.shard) A.shard(piece(k)); else piece(k)(...spot()); snd('bubble', { v: 0.4 }); if (first) { first = false; S.tips.piece = 1; F.shout('GRAB IT', I.YELLOW, { size: 19, l: 1.3 }); } yield 1.2; } };

  VI.PHASE[4] = function* (o) {
    const B = F.boss; F.dmg = 5; F.rot = 0; F.rotk = 0.25; F.cap = 46; F.bhp = min(F.bhp, 400); F.floor = 352; F.hp = F.max; F.btn.forEach((b) => (b.dead = 1)); F.stats = 1; F.hold = false; F.box.on = 0; F.box.ton = 0; F.soul.on = false; F.seg = 0;
    G.look({ void: 1, rays: 0.9, spin: 1.7 }, [0.75, 0.3, 1], true); VI.mus.play('p4', { out: 0.05 }); B.face.hurt('crack', max(0.62, B.face.keep.crack || 0)); B.face.hurt('mblood', 1); B.x = 320; B.y = 330; B.s = 1.9; B.ts = 0.62; B.ty = 150; B.k = 2.4; face('scream', 99, { jaw: 0.9 }).snap(); snd('scream'); snd('boom'); cam.hit(22); P.wave(320, 200, 40); P.fx({ zoom: 0.8 }, 90); yield 0.25; P.fx({ zoom: 0 }, 3); yield 0.75;
    F.setBox(184, 140, 320, 332); F.boxCut(); F.box.ton = 1; F.soul.on = F.showSoul = true; F.soul.x = 320; F.soul.y = 332; if (o.again) yield* G.hi(); else yield* say('NO MORE TURNS. NO MORE BUTTONS. NO MORE _BOX._ ...okay. _One_ box.', { face: 'rage', sp: 44 });
    F.showSoul = false; const L = ['throat', 'spin', 'eye', 'steps', 'split', 'chew', 'midnight'], X = U.shuffle(['bite', 'laugh', 'arms', 'rain', 'choir', 'stare', 'throw', 'cut']);
    const SAY = { throat: 'Down you go! Say hi to my _friends_ in there!', spin: 'I like it when it goes _round._ Everything falls down the SAME way.', eye: 'I took it out so that I can see you _better._ Look at it. LOOK AT IT.', steps: 'You told me step one. I worked out the _REST._ It took me a hundred years.', split: 'Two of you! TWO! Now one of you can laugh at the _other_ one!', chew: "Here. Eat. You never eat. That's why you're only a _HEAD._", midnight: 'Every clock says now. NOW. NOW. NOW. They all say _NOW._', bite: 'Again! The one with the TEETH! Everybody likes the one with the _TEETH!_', laugh: 'HA. HA. HA. HA. HA. See? I can do it _without_ you.', arms: 'I grew MORE. I had some time while you were _dying._', rain: "It's raining _inside_ now.", choir: 'One more song! They know only ONE song!', stare: "I can't close them anymore. I can't. Close. _Them._", throw: 'UP! DOWN! What comes after _DOWN?_', cut: 'I still have some paper left. Oh wait. _THAT IS YOU._' };
    F.run(pieces(), 'pieces'); const hue = [[1, 0.25, 0.35], [0.4, 0.5, 1], [0.9, 0.25, 0.6], [0.9, 0.6, 0.25], [0.8, 0.8, 0.9], [1, 0.8, 0.3], [0.6, 0.45, 1]];
    for (let i = o.a; i < 7 || F.bhp > 100 || i === o.a; i++) {
      const old = o.again && i === o.a, id = i < 7 ? L[i] : (old && o.id) || X[(i - 7) % X.length]; F.seg = i; G.mark(i, 1, id); F.floor = max(100, 400 - 46 * (i + 1)); F.hue = hue[i % 7]; if (SAY[id] && !old) F.run((function* () { yield 0.7; yield* say(SAY[id]); })(), 'ui'); if (i >= 7) F.len = 0.6; yield* F.attack(id, { hard: i >= 7 }); yield 0.25; if (F.jk3 === 1) { F.jk3 = 2; F.jokes++; F.hold = true; F.setBox(184, 120, 320, 330); yield* G.joke[3](); F.hold = false; }
    }
    F.kill('pieces'); F.bhp = F.floor = 100; yield* say('Stop. Stop stop stop. _STOP._', { face: 'lost', sp: 30 }); snd('crack', { v: 0.9 }); cam.hit(10); B.face.hurt('crack', 0.95); B.face.hurt('shard', 0.12); F.puff('blood', ...B.head().slice(0, 2), 24, { v: 2 }); yield 0.6;
  };

  // ---- the end of him, or not ----
  VI.PHASE[5] = function* (o) {
    const B = F.boss; F.floor = 1; F.dmg = 5; F.cap = 1e9; F.rotk = 0; F.rot = 0; F.bhp = min(F.bhp, 100); F.btn.forEach((b) => (b.dead = 1)); F.hold = false; VI.mus.stop(1.2); VI.mus.load('p5'); G.look({ void: 0.2, rays: 0, spin: 0.6 }, [0.5, 0.5, 0.6]); B.face.hurt('crack', max(0.8, B.face.keep.crack || 0)); face('dead', 4); F.setBox(184, 120, 320, 330); yield o.again ? 0.5 : 1.1;
    if (o.a < 4) {
      if (o.again) yield* G.hi(); else { yield* say("There's nothing left in here. I looked. I looked _everywhere._", { face: 'hollow', fk: 4, sp: 22 }); yield* say("So I'll throw the _rest_ of it.", { face: 'grin', fk: 5, sp: 24 }); } F.hp = F.max; snd('heal'); F.num(F.soul.x, F.soul.y - 20, 'ALL OF YOUR HP', I.GREEN, 15); if (!o.again) yield* tell('* You take a deep breath. All of your HP comes back.', '* He waited for that. He wants to take it all at once.'); VI.mus.play('p5', { at: [0, 12.8, 29.6, 38.6][o.a] }); G.look({ void: 0.8, rays: 0.5, spin: 1.5 }, [1, 0.3, 0.3]); snd('scream'); cam.hit(14);
      const b0 = F.bhp; F.run(G.over([43, 30, 13.5, 4.5][o.a], (q) => { F.bhp = max(1, round(U.lerp(b0, 1, q))); F.bar = 0.5; }), 'drain'); yield* F.attack('finale', { part: o.a }); F.kill('drain');
    }
    F.bhp = 1; F.bar = 0; G.mark(4);
    // silence
    VI.mus.stop(0.8); F.fam = 'void'; B.rest(2); B.br = 0; B.fing = 0; B.sway = 0.4; G.look({ void: 0.12, rays: 0, spin: 0.3 }, [0.55, 0.6, 0.75]); face('dead', 3); F.box.ton = 1; F.setBox(576, 136); F.stats = 0; yield 1.2; yield* say("...that was all of it. I don't have any _more._", { face: 'lost', fk: 3, sp: 16 }); yield* tell('* It is very quiet.'); face('scream', 9, { jaw: 0.5 }); snd('groan'); yield 0.35; for (let i = 0; i < 4; i++) { const b = F.btn[i]; b.dead = 0.999; b.ox = 320 - b.x - 64; b.oy = -290; snd('splat', { v: 0.5 }); F.puff('blood', B.head()[0], B.head()[1] + 30, 6); F.run((function* () { for (let t = 0; t < 0.5; t += STEP) { const q = t / 0.5; b.dead = max(0, 0.7 - q * 2); b.ox = (320 - b.x - 64) * (1 - U.ease(q)); b.oy = -290 * (1 - q * q); yield null; } b.ox = b.oy = b.dead = 0; snd('chunk', { v: 0.6 }); cam.hit(4); })(), 'ui'); yield 0.22; } F.run(G.over(0.5, (q) => (F.stats = q)), 'ui'); yield 0.6; face('dead', 4); F.btn[2].k = 'NOTHING'; F.btn[2].lab = '. . .'; yield* say("Here. You'll need those.", { face: 'lost', sp: 18 }); F.lastB = 0; F.laughed = false;
    const end = function* (id) { F.menu = false; F.kill('menu'); F.ui.mode = 'none'; F.txt = null; VI.go('end', { id }); yield 99; };
    const T = () => (F.laughed ? '* He is laughing. It sounds like a real one.' : ['* He has 1 HP left. He is not blocking.', '* He is waiting for the punchline.', '* He looks at you with your own face.'][n('fin') % 3]);
    const pick = function* (k) {
      F.txt = null; F.ui.mode = 'none';
      if (k === 'FIGHT') { F.menu = false; F.floor = 0; const r = yield* F.swing({ T: 1.5 }); F.menu = true; if (!r) { F.soul.on = true; yield* say("You missed. I'm _right here._", { face: 'lost', sp: 20 }); return 'again'; } yield* end(1); }
      if (k === 'ACT') {
        const i = yield* F.list(['Check', 'Problem?', 'Tell the last joke', 'Say nothing']); F.ui.mode = 'none'; if (i < 0) return 'again';
        if (i === 0) yield* tell('* VOID TROLLGE. HP 1. Attack: nothing left. Defense: why bother.', F.jokes >= 3 ? '* He laughed for a moment, three times. You counted.' : '* You have not made him laugh enough. Not like he used to.');
        if (i === 1) { yield* tf('Problem?', { face: 'grin' }); yield* say('...yes.', { face: 'dead', sp: 8 }); }
        if (i === 3) yield* tell('* You say nothing. It is the loudest thing in here.');
        if (i === 2) {
          yield* tf('Knock knock.', { face: 'smug' }); if (F.jokes < 3) { yield* say("...nobody's home.", { face: 'dead', sp: 14 }); yield* tell('* He does not believe you. Maybe if he had laughed more often before.'); return 'again'; }
          if (F.laughed) { yield* say('hahaha STOP. Stop it. I only have one _HP!_', { face: 'kind' }); return 'again'; }
          yield* say("...who's there?", { face: 'lost', sp: 14 }); yield* tf('You.', { face: 'grin' }); yield* say('...me who?', { face: 'lost', sp: 9 }); yield* tf("See, that's the problem. You forgot. You're the FUNNY one.", { face: 'grin' }); face('dead', 3); yield 1.3; yield* say('...hah.', { face: 'kind', fk: 3, sp: 7, hold: 0.9 }); G.ha(2.2, 'laugh0', 0.7); P.setTint(1, 0.85, 0.6); yield* say("Hah. Hahaha! That's so STUPID! That's the STUPIDEST one I ever...", { face: 'kind', fk: 6, pitch: 1.25 }); G.ha(1.6, 'laugh1', 0.6); F.laughed = true; F.btn[3].gold = true; yield* tell('* He is laughing. Nobody is bleeding.');
        } return 'again';
      }
      if (k === 'NOTHING') { yield* tell('* You could also just stop. It is quiet in there.'); const i = yield* F.list(['Stop', 'No']); F.ui.mode = 'none'; if (i === 0) yield* end(3); return 'again'; }
      if (k === 'MERCY') { if (F.laughed) yield* end(2); yield* tell('* You show him mercy.'); yield* say("You don't mean it. You're not even _LAUGHING._", { face: 'dead', sp: 22 }); return 'again'; }
      return 'again';
    };
    F.btn[3].draw = null; yield* F.turn({ text: T, pick, trick: () => { if (F.laughed && F.btn[3].dead < 1) { F.btn[3].oy = -2 * abs(sin(I.t * 5)); } } });
  };
})();
