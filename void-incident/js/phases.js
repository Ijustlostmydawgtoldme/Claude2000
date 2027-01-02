// What happens, in which order, and what everybody says. Phase 1 and everything the phases share; phases 2 to 5 are in phases-2.js.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, F = VI.F, K = VI.K, P = VI.page, cam = VI.cam, S = VI.save, { sin, cos, PI, abs, min, max, floor, round } = Math, STEP = VI.STEP, R = U.rnd;
  const snd = (n, o) => VI.snd(n, o), say = F.talk, tf = F.reply, tell = F.tell, face = (n, k, m) => F.boss.face.set(n, k, m);
  VI.PHASE = {}; const G = (VI.G = {});
  // how the screen feels in this phase
  G.look = (o, hue, now) => { F.look = { void: 0.45, rays: 0, zoom: 0, red: 0, crt: 0, glitch: 0, bright: 1, glow: 1, spin: 1, inv: 0, shatter: 0, ...o }; if (hue) { F.hue = hue; P.setTint(...hue, now); } P.fx(F.look, now ? 90 : 4); };
  const n = (k) => (F.n[k] = (F.n[k] || 0) + 1);
  G.n = n; G.over = (t, fn) => (function* () { for (let q = 0; q < t; q += STEP) { fn(q / t, q); yield null; } fn(1, t); })();
  // his laugh, with the head flapping
  G.ha = (t = 1, s = 'laugh' + U.int(0, 3), v = 0.7) => { F.boss.face.ha = t; snd(s, { v }); };

  // ---- troll science ----
  const ITEM = {
    magnet: { n: 'Magnet on a Stick', *use() { yield* tell('* You hold a magnet in front of your own head. You fly. This is science.'); snd('grow'); F.fast = 3; F.spdB = F.spd = 1.24; yield* say("That's not how magnets work. That's not how _ANYTHING_ works. ...I miss that.", { face: 'lost' }); } },
    oil: { n: 'Bucket of Oil', *use() { yield* tell('* STEP 1: COVER YOURSELF IN OIL. Blood and hands slide off you. For two attacks.'); snd('bubble'); F.oil = 2; yield* say("And step TWO? What's step two? You never _TOLD_ me step two!", { face: 'stare' }); } },
    tears: { n: "Someone's Tears", *use() { F.heal(12); yield* tell("* You drink someone's tears. They are still warm. You feel better than them."); yield* say('Those were _MINE._', { face: 'hollow' }); } },
    cake: { n: 'Forever Alone Cake', *use() { F.heal(18); yield* tell('* A cake for one. You eat all of it in front of him.'); yield* say("You didn't even ASK. I would have said no. But you didn't even _ASK._", { face: 'sweet' }); } },
    comic: { n: 'Old Rage Comic', *use() { yield* tell('* You roll up a comic from 2009 and hit him with it.'); yield* F.strike(1.1, false, { k: 1.5, move: ['slap', -66, 100, 'laugh'] }); yield* say('...I remember this one. I was IN this one. People _liked_ this one.', { face: 'lost' }); } },
    bomb: { n: 'Not a Bomb', *use() { yield* tell('* The label says: NOT A BOMB. You throw it at him.'); const h = F.boss.head(); snd('tick'); yield 0.3; snd('tick'); yield 0.3; snd('tick', { r: 1.5 }); yield 0.25; snd('boom'); cam.hit(18); P.flash = 1; P.wave(h[0], h[1], 34, 700, 0.9); F.puff('blood', h[0], h[1], 26, { v: 2.2 }); F.boss.face.hurt('crack', min(0.9, (F.boss.face.keep.crack || 0) + 0.2)); F.bossHurt(round(80 * VI.power()), true); if (F.hp > 3) F.hp -= 3; F.troll.set('dead', 30); yield 0.7; yield* tell('* The label was wrong.'); F.troll.set('grin'); } },
  };
  F.startItems = () => Object.values(ITEM).map((a) => ({ ...a })); G.ITEM = ITEM;

  // ---- ACT ----
  const joke = {
    *1() {
      yield* tf('Why did the stickman cross the page?', { face: 'smug' }); VI.mus.duck(0.25, 0.4); yield* say('...why.', { face: 'stare', sp: 9 }); yield* tf('To get to the punchline.', { face: 'laugh' }); yield 0.5; face('kind', 5); yield* say('...heh.', { face: 'kind', fk: 4, sp: 8, hold: 0.9, pitch: 1.3 }); yield 0.35; snd('sting', { v: 0.7 }); cam.hit(9); VI.mus.duck(1, 0.1);
      yield* say("DON'T. Don't DO that. That part of me is dead and I am KEEPING it _DEAD._", { face: 'rage' }); yield* tell('* For one second he looked like somebody you know.');
    },
    *2() {
      if (F.jk2) { F.jk2 = 2; yield* tf("What's black and white and red all over?", { face: 'smug' }); yield* say("ME. It's _ME._ Look at me! I'm the...", { face: 'grin' }); yield* say("...I'm the joke?", { face: 'lost', sp: 12 }); yield* tf('You always were the joke. That was the good part.', { face: 'grin' }); yield* say('...', { face: 'kind', sp: 4, hold: 1.1 }); return; }
      F.jk2 = 1; yield* tf('Knock knock.', { face: 'smug' }); yield* say("Who's THERE? Who is it? WHO IS _IN HERE?_", { face: 'stare' }); yield* tf('Nobody.', { face: 'grin' }); yield* say('...nobody who?', { face: 'lost', sp: 14 }); yield* tf('Exactly.', { face: 'laugh' }); face('kind', 5); yield* say('...hah. Hah! That one is so _SAD!_', { face: 'laugh' }); G.ha(0.9, 'laugh0'); yield 0.8;
    },
  };
  G.joke = joke;
  G.acts = () => [
    { n: 'Check', *go() { yield* tell(['* VOID TROLLGE. Attack: yes. Defense: why bother. He was funny once.', '* VOID TROLLGE. He is what was left of you after everybody stopped laughing.', '* You check yourself. You are a head.', '* You check the exits. He drew them on.'][(n('check') - 1) % 4]); } },
    { n: 'Problem?', *go() { const k = n('prob'); yield* tf('Problem?', { face: 'grin' }); cam.hit(6); yield* say([`NO. There's no problem. Who SAID there was a problem? _WHO SAID IT?_`, 'That was MY line. I said it FIRST. I said it _BEST._', "I'll show you a problem. I'll show you ALL of them. I keep them in _HERE._"][(k - 1) % 3], { face: 'rage' }); F.rage = 1; F.boost = 2; yield* tell('* He gets faster. He also forgets to protect himself: your next hit counts twice.'); } },
    { n: 'U mad?', *go() { const k = n('mad'); yield* tf('U mad?', { face: 'smug' }); G.ha(1.2, 'laugh2'); yield* say(["MAD? I'm not mad! I'm the OPPOSITE of mad! I'm _ALL OF THE MADS!_", 'You asked me that already. Or was that me? Did _I_ ask me that?', 'Yes. _Yes._ Next question.'][min(2, k - 1)], { face: 'cackle' }); if (k < 4) { F.len = 0.66; yield* tell('* He laughs so hard that he runs out of breath. His next attack will be shorter.'); } else yield* tell('* It is not funny anymore. That never stopped you.'); } },
    { n: 'Look behind you', *go() { const k = n('look'); yield* tf('Look behind you.', { face: 'mean' }); if (k > 1) { yield* say(["I LOOKED. It was ME. It's ALWAYS _me._", 'I never STOPPED looking.'][min(1, k - 2)], { face: 'stare' }); return; } face('smile', 8); yield 0.3; snd('crack', { v: 0.9 }); const B = F.boss; yield* G.over(0.9, (q) => { B.r = B.tr = U.ease(q) * PI; if (R() < 0.06) snd('crack', { v: 0.5 }); }); B.face.look(0, 0); yield* say("There's nobody there. There's NEVER anybody there. That's the _whole thing._", { face: 'lost', at: [430, 20, 196] }); snd('crack', { v: 0.9 }); yield* G.over(0.35, (q) => { B.r = B.tr = PI + U.ease(q) * PI; }); B.r = B.tr = 0; F.len = 0.6; yield* tell('* He needed a while to turn his head back. His next attack will be shorter.'); } },
    { n: 'Tell a joke', *go() { const p = F.phase, k = n('joke' + p); if (!joke[p] || k > p) { yield* tell(['* You already told him one. He is still thinking about it.', '* You have no more jokes for him right now. That has never happened before.'][min(1, k - p - 1)] || '* ...'); return; } F.jokes++; yield* joke[p](); F.len = min(F.len, 0.75); } },
    { n: 'Do nothing', *go() { const k = n('none'); if (k < 4) F.heal(4); yield* tell(['* You do nothing. You are very good at it. You rest for a moment.', '* You do nothing again. He takes it personally.', '* You do even less than before. This should not be possible.', '* You do nothing. It stopped working. Even nothing gets old.'][min(3, k - 1)]); } },
  ];

  // ---- MERCY ----
  F.mercy = function* () {
    const i = yield* F.list(['Spare him', 'Run away']); if (i < 0) return 'again'; F.menu = false; F.ui.mode = 'none'; F.txt = null;
    if (i === 0) { const k = n('spare'); yield* tell(['* You show him mercy.', '* You show him mercy again. He looks at it from all sides.', '* Mercy.'][min(2, k - 1)]); yield* say(['Mercy? _Mercy?_ I ATE mercy. It was crunchy.', "You keep giving me this. What do I DO with it? It doesn't even _scream._", "You can't spare me. There is nobody IN here. ...is there? _IS THERE?_", 'Make me laugh. Then ask again.'][min(3, k - 1)], { face: k === 1 ? 'grin' : k === 2 ? 'sweet' : 'stare' }); return; }
    const k = n('flee'); yield* tell('* You run away.'); if (k > 1) { yield* tell('* There is no away.'); return; }
    snd('fall'); yield* G.over(0.55, (q) => { P.shatter = U.ease(q); P.bright = 1 - q; }); F.boss.show = 0; yield 0.9; P.shatter = 0; P.bright = 1; F.boss.show = 1; face('sweet', 99).snap(); cam.hit(8); snd('sting'); yield* say('Hi! Welcome _BACK!_', { face: 'sweet' }); yield* tell('* You ran away so fast that you arrived here.');
  };

  // ---- he knows you ----
  const CAUSE = {
    blood: ['You DROWNED. In a RAIN. Do you know how _funny_ that is?', "You were breathing me in. I'm _in_ there now."], hands: ["I can still feel you on my hands. I didn't _wash_ them.", 'Eleven fingers! You made me grow ELEVEN FINGERS!'], teeth: ['You taste like _old jokes._', "There's a piece of you between my teeth. I'm _saving_ it."], throw: ['You FELL. You fell so many times. I counted _nine._ Then I counted _you._', 'The floor says hello. The floor says _MORE._'],
    time: ["You died while the clock was stopped. So you're _still_ dying. Right now. _Look._", "I had so much TIME with you. You didn't _notice._"], dark: ['You were afraid of the dark. The dark is _me_ with my eyes closed.', 'I saw you the whole time. I _always_ see you.'], void: ['I put you where NOTHING is. And you came BACK. Why do _YOU_ get to come back?', 'Was it cold in there? It was cold when _I_ was in there.'], mind: ["I was in your head. It's very _roomy._", 'You hit YOURSELF. With your own HEAD. I only _asked_ nicely!'], cuts: ['I kept the piece I cut off. I gave it a name. It has _your_ name.', 'You came apart so EASILY. Like _paper._'], code: ['Your computer killed you. I only _ASKED_ it to.', 'Have you tried turning yourself off? And _OFF?_ And _OFF?_'],
  };
  const COUNT = { 1: ["Again? AGAIN! He wants to go _AGAIN!_", 'sweet'], 3: ["Three! That's a PATTERN. I love patterns. I can't _stop_ seeing them.", 'stare'], 5: ['Five times now. You and me. People get MARRIED for less.', 'sweet'], 10: ['Ten. I started drawing you on the wall. With _you._', 'grin'], 15: ["Fifteen. They told me I was the crazy one. _They_ told me. Before I _ate_ them.", 'cackle'], 20: ["Twenty. Do you dream about me? I don't dream. I just _wait._", 'stare'], 30: ["Thirty times you died and you are still SMILING. What is _WRONG_ with you?", 'rage'], 40: ["Forty. I don't remember what I did before this. I think there was a _before._", 'lost'], 50: ['FIFTY! I made a cake! I made it out of _the other forty-nine!_', 'laugh'], 75: ["Seventy-five. We're the only two people who still _care_ about this.", 'lost'], 100: ['One hundred. ...who is trolling _who,_ at this point?', 'kind'] };
  // you already saw how it ends. He remembers that too
  const AFTER = { 1: ['You told the LAST joke. The LAST one! So why am I still _HERE?_ Who keeps _PRESSING_ that?', 'stare'], 2: ['You came back! You SAID you would! ...do I have to be bad again? I think I have to be _BAD_ again.', 'sweet'], 3: ['Who are you? You have a very familiar face. Did somebody _LEAVE_ it here?', 'stare'], 4: ['It was SMALL in the bin. There were old pictures in there. Of _YOU._ Without the _SMILE._', 'rage'] };
  G.back = () => {
    const d = S.deaths, h = new Date().getHours(), away = S.seen ? (Date.now() - S.seen) / 864e5 : 0, L = S.last || {};
    if (S.tips.end) { const e = S.tips.end; S.tips.end = 0; return AFTER[e]; } if (S.left) { S.left = 0; return ['You _closed_ me. I was _TALKING._', 'rage']; } if (away > 0.8) { const q = max(1, round(away)); return [`You were gone for ${q === 1 ? 'a whole day' : q + ' days'}. I didn't move. I didn't _blink._ My eyes are so _DRY._`, 'stare']; } if (COUNT[d] && S.tips.c !== d) { S.tips.c = d; return COUNT[d]; }
    if (h < 5 && R() < 0.3) return [`It's ${h === 0 ? 'midnight' : h + ' at night'}. Everybody is asleep. Nobody would _hear_ it.`, 'sweet']; if (S.lastEvo && R() < 0.35) return ['What is THAT on your face? Did you GROW that? _DID I MAKE THAT?_', 'stare']; if (L.bhp && L.bhp < 130 && S.tips.near !== d) { S.tips.near = d; return ["You were SO close. You should have seen your face. I did. It's in my _hand._", 'laugh']; }
    const C = CAUSE[L.fam]; if (C) return [C[d % C.length], ['laugh', 'grin', 'sweet', 'cackle'][d % 4]]; return ["Oh good, you're still dead. I mean _here._ You're still _here._", 'grin'];
  };

  G.hi = function* (o) { const q = G.back(); yield* say(q[0], { face: q[1], ...o }); if (q[1] === 'laugh' || q[1] === 'cackle') G.ha(0.7); };

  // ---- the beginning ----
  const eyes = (o) => (c) => { const a = o.a; if (a < 0.01) return; for (const [x, y, r] of [[-50, 0, 9], [52, -2, 13]]) { I.glow(c, 320 + x, 118 + y, r * 6, I.RED, a * 0.8); c.beginPath(); c.ellipse(320 + x, 118 + y, r * 1.1, r * 0.7 * (o.open === undefined ? 1 : o.open), 0, 0, 7); c.globalAlpha = a; c.fillStyle = '#ff3348'; c.fill(); c.globalAlpha = 1; } };
  const intro = function* (o) {
    const B = F.boss; F.box.on = F.box.ton = 0; F.stats = 0; F.soul.on = false; F.hold = false; B.show = 0; G.look({ void: 0.05, bright: 1 }, [0.5, 0.55, 0.7], true); VI.mus.stop(0.8);
    const IN = VI.input; let out = false, held = 0; const skip = () => (held = IN.focus ? held + STEP : 0) > 0.6; // holding X skips the meeting
    const scene = (function* () {
      const m = (F.man = new VI.Man()); m.s = 1.15; m.x = 120; m.y = 402; m.pose('walk'); m.face.set('grin'); const lamp = { a: 1 }; F.under.push((c) => { if (lamp.a < 0.01) return; c.save(); c.globalAlpha = lamp.a * (0.9 + 0.1 * sin(I.t * 31) * sin(I.t * 7)); const g = c.createLinearGradient(0, 40, 0, 410); g.addColorStop(0, 'rgba(200,210,240,0)'); g.addColorStop(1, 'rgba(200,210,240,.13)'); c.fillStyle = g; c.beginPath(); c.moveTo(m.x - 16, 20); c.lineTo(m.x + 16, 20); c.lineTo(m.x + 104, 404); c.lineTo(m.x - 104, 404); c.fill(); c.beginPath(); c.ellipse(m.x, 404, 104, 17, 0, 0, 7); c.fillStyle = 'rgba(200,210,240,.16)'; c.fill(); c.restore(); }); snd('wind', { v: 0.4 }); const W = (x) => G.over(abs(x - m.x) / 105, (() => { const x0 = m.x; return (q) => { m.x = U.lerp(x0, x, q); m.y = 402 - abs(sin(q * 22)) * 4; }; })()); yield* W(320); m.pose('stand'); m.y = 402;
      const at = [92, 214, 176]; yield* tf('Hello? I was told that somebody in here does not laugh.', { at, face: 'smug' }); m.pose('point'); yield* tf('Challenge accepted.', { at, face: 'grin' }); m.pose('stand'); yield 0.3; snd('laugh0', { v: 0.28, r: 0.8 }); yield* G.over(1.1, (q) => { lamp.a = R() < 0.2 ? 0.25 : 1 - 0.5 * q; }); m.face.set('shock'); yield* tf("...that's MY laugh.", { at, face: 'shock' });
      const e = { a: 0, open: 0.1 }; F.under.push(eyes(e)); VI.snd('eye'); yield* G.over(0.7, (q) => { e.a = q; e.open = U.ease(q); lamp.a = 0.5 - 0.3 * q; }); yield* say('hello.', { at: [420, 60, 110], sp: 9, hold: 0.9, tail: false }); m.face.set('grin');
      snd('boom', { v: 0.8 }); cam.hit(14); F.under.length = 0; B.show = 1; B.x = B.tx = 320; B.y = B.ty = 236; B.s = B.ts = 1.3; B.legs = 0; face('stare', 99).snap(); G.look({ void: 0.6, rays: 0.4, zoom: 0.5 }, [0.7, 0.75, 0.95], true); P.wave(320, 110, 26); yield 0.5; P.fx({ zoom: 0 }, 3);
      const a2 = [452, 60, 176]; yield* say('I used to have that face. _THAT ONE._ You are WEARING it.', { at: a2, face: 'smile' }); yield* say('Then nobody laughed. Then there was nobody. Then there was _ME._', { at: a2, face: 'grin' }); m.pose('shrug'); yield* tf('Problem?', { at: [150, 270, 110], face: 'grin' }); face('rage', 40); cam.hit(8); yield 0.5; face('cackle', 20); G.ha(1.1, 'laugh2'); yield 1.0; m.face.set('shock');
      // get in the box
      B.fing = 1; B.arm(0, -46, 92, 30, 16); B.arm(1, 46, 92, -30, 16); for (const q of B.arms) q.front = true; snd('whip'); yield 0.22; snd('crunch'); cam.hit(12); m.pose('fall', 40); F.puff('blood', m.x, m.y - 70, 10); yield* say('GET IN THE _BOX._', { at: a2, face: 'scream', hold: 0.35, sp: 60 }); yield* G.over(0.16, (q) => { m.y = 402 + 60 * q; m.s = 1.15 * (1 - 0.75 * q); B.arm(0, -46, 92 + 50 * q, 30, 40); B.arm(1, 46, 92 + 50 * q, -30, 40); }); F.man = null; snd('slam'); snd('splat', { v: 0.6 }); cam.hit(16); F.puff('blood', 320, 350, 18, { v: 1.6 }); for (let i = 0; i < 7; i++) VI.stains.add(R(210, 430), R(340, 440), R(5, 13)); out = true;
    })();
    if (!S.deaths && !S.seenIntro && !o.skip) { const co = new VI.Co(scene); F.late.push((c) => { if (!out) I.text(c, VI.touch ? '' : 'HOLD X TO SKIP', 606, 466, 10, { al: 1, w: 1.6, a: 0.2, col: '#5a5a66' }); }); yield () => co.step(STEP) || skip(); F.late.length = 0; S.seenIntro = 1; VI.store(); if (!out) { F.man = null; F.bub = null; F.under.length = 0; } }
    F.man = null; for (const q of B.arms) q.front = false; P.light.a = 0; B.show = 1; B.legs = 0; B.fing = 0; B.rest(5); B.x = 320; if (out) B.y = 190; F.box.ton = 1; F.box.x = 320; F.box.y = 330; F.box.w = F.box.h = 30; F.setBox(184, 172, 320, 316); F.soul.x = 320; F.soul.y = 316; F.soul.on = F.showSoul = true; F.hold = true; G.look({ void: 0.45 }, [0.62, 0.68, 0.85]); F.run(G.over(0.5, (q) => (F.stats = U.ease(q))), 'ui');
    if (out || (!S.deaths && !S.tips.end)) { yield 0.35; yield* say("There. Now you're _contained._", { face: 'sweet' }); } else { yield 0.25; yield* G.hi(); } F.showSoul = false;
  };

  // after an attack he comments on it. Not every time
  G.R = {
    1: { hit: ['Did that hurt? It LOOKED like it hurt. Do it again. No, _I_ do it again.', 'You should see your FACE. It is almost _MINE._', 'I felt that one in MY teeth!'], miss: ['You moved. I told you to die and you _MOVED._', 'Stand STILL. Nobody ever stands _still._', "(Did we get him?) No. (Why not?) He keeps _LIVING._"], low: ["You're nearly empty! I can see right _through_ you!", 'One more. One more. One more. One _MORE._'] },
    2: { hit: ['That one is still IN you. Can you feel it going _down?_', "You're turning PURPLE. I love purple. I love it so _MUCH._", 'I heard something break. It was YOU. It sounded like _me._'], miss: ['How. _How._ HOW.', "You're doing the FACE. Stop doing the face. STOP _DOING THE FACE._", "(He's good.) He is NOT good. (He's better than _you_ were.)"], low: ["Shhh. It's almost over. It's always _almost_ over.", "I'm going to miss you. I'm going to miss you for about _nine seconds._"] },
  };
  G.react = function* (h0, p = 0.55) { const got = F.hits - h0, W = G.R[F.phase] || G.R[1]; if (F.dead || R() > p) return; const k = F.hp <= F.max * 0.3 ? 'low' : got ? 'hit' : 'miss', L = W[k], i = n('r' + F.phase + k) - 1; if (i >= L.length) return; yield* say(L[i], { face: got ? 'laugh' : U.pick(['stare', 'rage', 'sweet']), hold: 0.7 }); };

  VI.PHASE[1] = function* (o) {
    F.floor = 750; F.cap = 64; F.dmg = 3; VI.mus.play('p1'); face('grin'); if (!o.a) { yield* F.attack('hello'); if (!o.again) yield* say('Hello. Hello! HELLO. Three times. That is how _MANNERS_ work.', { face: 'sweet' }); }
    const L = [
      ['rain', '* VOID Trollge blocks the way. There is no way.', "It's raining! It's RAINING! ...no, wait. That's _me._", 'hollow'],
      ['throw', '* He is smiling. He has been smiling for a very long time.', 'Do you want to FLY? Everybody wants to fly. Nobody wants to _LAND._', 'sweet'],
      ['stare', '* He counts his teeth. He gets a different number every time.', 'BLUE: you freeze. ORANGE: you move. I tell you the rules because I am _NICE._', 'stare'],
      ['bite', '* Something is moving behind his face.', 'Open wide! No. Not you. _ME._', 'grin'],
      ['arms', '* He is talking to somebody behind you. Do not look.', 'I have two hands. That is the normal number. Right? _RIGHT?_', 'lost'],
      ['laugh', '* He forgot what he was laughing about. He is laughing anyway.', "HA HA HA! ...why aren't YOU laughing? You used to laugh at _EVERYTHING._", 'cackle'],
    ];
    for (let i = max(1, o.a); i <= L.length; i++) { const [id, text, line, f] = L[i - 1]; if (!(o.m && i === o.a)) { G.mark(i); yield* F.turn({ text, acts: G.acts, hold: true }); if (F.bhp <= F.floor) break; yield* say(line, { face: f }); } G.mark(i, 1); const h = F.hits; yield* F.attack(id); yield 0.25; yield* G.react(h); }
    // the end of phase 1
    F.hold = true; F.setBox(576, 136); VI.mus.duck(0.2, 0.6); if (F.bhp > F.floor) { yield* say("You're not even HITTING me. Hit me. HIT. ME. ...fine. _I'll do it._", { face: 'stare' }); F.boss.fing = 1; for (let i = 0; i < 3; i++) { F.boss.arm(1, 24, -46, -70, 30); yield 0.14; snd('hit'); cam.hit(9); F.boss.face.dent(60, 0, -40, 46); F.puff('blood', F.boss.head()[0] + 30, F.boss.head()[1], 8); F.bossHurt(max(1, round((F.bhp - F.floor) / (3 - i)))); F.boss.arm(1, 104, 60, -22, 20); yield 0.2; } F.boss.fing = 0; }
    F.bhp = F.floor; yield* say('...it _tickled._', { face: 'lost', sp: 14 }); yield* say("Do it again. No. _MY_ turn. My turn. _MY TURN. MY TURN. MY TURN._", { face: 'rage', sp: 46 });
  };

  // Save points: every attack is one, and every part of the very last attack. A death brings you back to the attack that killed you, with full HP and all your items, and so does "Continue" on the title page.
  // p: phase, a: which attack in it, m: your turn before it is already over, id: its name where he picks one himself, fx: what you did in that turn and still have (oil, magnet, ...)
  const FX = ['oil', 'fast', 'spdB', 'spd', 'rage', 'boost', 'len'];
  G.mark = (a = 0, m = 0, id = null) => { if (F.god) return; S.cp = { p: F.phase, a, m, id, bhp: F.bhp, jokes: F.jokes, jk2: F.jk2, jk3: F.jk3, del: VI.desk.del || 0, n: { ...F.n }, fx: FX.map((k) => F[k]) }; VI.store(); };
  const bring = (q) => { if (q.bhp) F.bhp = q.bhp; F.jokes = q.jokes || 0; F.jk2 = q.jk2 || 0; F.jk3 = q.jk3 || 0; F.n = { ...q.n }; if (q.fx) FX.forEach((k, i) => (F[k] = q.fx[i])); };
  // what you did to him stays, even in the try that killed you
  G.died = () => { const q = S.cp; if (!q || F.god) return; q.bhp = min(q.bhp || F.bhp, F.bhp); q.jk3 = F.jk3; };
  G.where = () => { const q = S.cp || { p: 1 }, a = (q.a || 0) + 1, N = [0, 7, 7, 5, 7, 4][q.p]; return `PHASE ${q.p}, ${q.p === 5 ? 'PART' : 'ATTACK'} ${a}${a > N ? '' : ' OF ' + N}`; };
  VI.story = function* (o = {}) {
    const q = o.from ? { p: o.from, a: o.a, m: o.m, id: o.id } : (o.retry || o.cont) && S.cp, p0 = q ? q.p : 1; F.n = {}; if (q) bring(q); F.phase = p0; if (p0 === 1) yield* intro(o); else { F.boss.legs = 0; F.hold = true; }
    for (let i = p0; VI.PHASE[i]; i++) { const e = (q && i === p0 && q) || {}; F.phase = i; S.far = max(S.far, i); if (!e.a && !e.m) G.mark(); yield* VI.PHASE[i]({ ...o, again: !!(o.retry || o.cont) && i === p0, a: e.a || 0, m: e.m || 0, id: e.id, del: e.del || 0 }); } VI.go('title');
  };

  // ---- the scene ----
  VI.scenes.fight = {
    enter(o = {}) { P.reset(); F.reset(); this.o = o; F.god = !!o.god; F.onDeath = (fam) => VI.go('death', { fam }); S.runs++; VI.store(); F.main = new VI.Co(VI.story(o)); },
    step(dt) { if (VI.pause.on) return VI.pause.step(dt); if (VI.pause.want()) return VI.pause.open(); S.time += dt; F.menuSoul(dt); F.step(dt); }, draw(c) { F.draw(c); VI.pause.draw(c); }, leave() { VI.pause.on = false; VI.mus.muffle(0); VI.mus.duck(1); },
  };
})();
