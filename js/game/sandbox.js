// SANDBOX MODE: you are omnipotent. Nothing hurts you, nothing stops you, everything is yours, and the OMNIPOTENCE panel makes the rules.
// The real progress waits untouched in settings.js (HY.isolate) until you leave. Teleport, obey, transform and the moon are in omni.js.
'use strict';
(() => {
  const HY = window.HY, { clamp, sat, rand, pick, chance, lerp } = HY, { sin, cos, hypot, atan2, abs, min, max, PI, floor, round, sqrt, exp, log, pow } = Math, P = HY.player, I = HY.input;
  const DEF = { god: true, inf: true, one: true, burn: true, rules: false, ghost: false, turn: 'random', calm: false, freeze: false, spawns: false, time: 1, grav: 1, size: 1, speed: 1 }, GRAV = HY.GRAV;
  const S = (HY.sandbox = { on: false, opt: { ...DEF }, last: null, held: null, kept: null, gentle: false, many: 1, tab: 'me', level: 1 });

  // ---------------------------------------------------------------- what omnipotent means. Only in here: the real game and the real 100 levels never see any of this
  S.fair = () => S.on && S.opt.rules && !!HY.boss.cur; // BOSSES PLAY BY THE RULES: an honest fight, for practice
  S.free = () => S.on && S.opt.god && !S.fair(); S.strong = () => S.on && S.opt.one && !S.fair(); S.endless = () => S.on && S.opt.inf && !S.fair();
  // one hit is enough, whatever it was (gentle: the shout throws them first, the landing does the rest)
  S.big = (d, src, f) => (!S.strong() || !f || f.dummy || !(src === P || (P.car && src === P.car)) || (S.gentle && !f.boss) ? d : max(d, (f.maxHp || (f.spec && f.spec.hp) || (f.info && f.info.hp) || 500) * 3 + 100));
  S.pace = () => (S.on && !S.fair() ? S.opt.speed : 1) * (P.s === 1 ? 1 : pow(P.s, 0.6));
  S.mine = (dt) => (S.on && !S.fair() ? dt / S.opt.time : dt); // the TIME slider is for the world, not for you
  // whatever enemies, zones and bosses do to him in this frame: he stands where he stood
  S.brace = () => { S.kept = S.on && P.god && !P.dead && !P.car && !P.dragon ? [P.x, P.y, P.z, P.vx, P.vy, P.vz, P.st] : null; };
  S.still = () => { const k = S.kept; S.kept = null; if (!k || P.car || P.dragon || P.dead) return; [P.x, P.y, P.z, P.vx, P.vy, P.vz] = k; if (P.st !== k[6] && ['held', 'fling', 'getup'].includes(P.st)) { HY.boss.held = null; P.tossed = 0; P.tq.identity(); P.set('free'); } if (HY.frozen > 0) HY.boss.thaw(); };
  // lava carries him
  S.wade = () => { if (P.y > -1.95) return; if (P.vy < -7) HY.fx.explode(P.x, -1.5, P.z, 0.7, { clean: true }); P.y = -1.95; P.vy = max(0, P.vy); P.onG = true; P.air = 0; if (chance(0.6)) HY.hellfire.lick(P.x + rand(-0.3, 0.3) * P.s, -1.9, P.z + rand(-0.3, 0.3) * P.s, 0.9 * min(P.s, 8), 0, 2, 0); };
  // the end of the world is a wall
  S.edge = (o) => { const L = HY.place, R = L.id === 'city' ? 1200 : 600, dx = o.x - L.x, dz = o.z - L.z, d = hypot(dx, dz); if (d < R) return; o.x = L.x + (dx * R) / d; o.z = L.z + (dz * R) / d; const v = (o.vx * dx + o.vz * dz) / d; if (v > 0) { o.vx -= (v * dx) / d; o.vz -= (v * dz) / d; } };

  // ---------------------------------------------------------------- in and out
  S.start = (where) => {
    if (!S.on) { HY.isolate(true); S.on = true; S.many = 1; S.craned = S.was = false; Object.assign(S.opt, DEF); const s = HY.save, L = s.look; for (const w in HY.WEAPONS) if (w !== 'shake') s.weapons[w] = 1; for (const w in HY.WEAPONS) if (HY.WEAPONS[w].ammo) s.ammo[w] = HY.WEAPONS[w].ammo * 6; s.ammo.grenade = 20; for (const k in s.unlocked) s.unlocked[k] = true; for (const l of [HY.SKINS, HY.HATS, HY.FITS]) for (const k in l) if (!L.owned.includes(k)) L.owned.push(k); for (const k of ['gauntlet', 'mask', 'shield']) if (!L.owned.includes(k)) L.owned.push(k); s.money = 6666666; for (const id of HY.boss.ORDER) HY.boss.book(id).met = 1; s.might = { ...(s.might || {}), seen: 1 }; document.body.classList.add('sandbox'); }
    S.opt.spawns = where === 'city'; HY.travel(where); if (where === 'island') dummies(); S.apply(); HY.omni.ready(); P.equip('hellfire'); P.armor = 100; HY.game.music(); banner(); if (!S.told) { S.told = 1; HY.later(1.2, () => HY.hud.hint(I.lastTouch ? 'You are OMNIPOTENT. GOD opens your powers. Double tap JUMP to fly.' : 'You are OMNIPOTENT. [O] opens your powers. Double tap [SPACE] to fly.', 9)); }
  };
  S.stop = () => { if (!S.on) return; S.drop(); HY.omni.clear(); S.on = false; document.body.classList.remove('sandbox'); Object.assign(S.opt, DEF, { god: false, inf: false, one: false, burn: false }); P.s = 1; S.apply(); HY.hellfire.clear(); HY.spawner.on = true; HY.isolate(false); P.maxHp = 100; P.hp = 100; P.armor = 0; HY.style.meter = 0; P.weapon = ''; P.dress(); P.equip(HY.save.weapons.sword ? 'sword' : 'fists'); HY.shakes.sync(); HY.hud.objective(); HY.missions.refresh(); };
  const banner = () => { if (HY.might.on) return; HY.hud.objective('SANDBOX MODE', I.lastTouch ? 'GOD: your powers. Nothing here counts.' : '[O] your powers  [Z] grab with your mind  [J] teleport  [N] same again'); };
  // turn the switches into rules
  S.apply = () => { const o = S.opt; P.god = S.free(); P.thru = S.on && !S.fair() && (o.ghost || P.s > 4); HY.hellfire.all = S.on && o.burn; HY.GRAV = S.on && !S.fair() ? max(0.15, GRAV * o.grav) : GRAV; HY.spawner.on = S.on ? o.spawns : true; if (!S.on) HY.time.t = 0; };
  S.set = (k, v) => { S.opt[k] = v; S.apply(); };

  // ---------------------------------------------------------------- looking at things
  // the line you look along, starting beside Johnny and not at the camera behind him
  S.eye = () => { const c = HY.cam, o = HY.R.cam.position, l = hypot(c.fx, c.fy, c.fz) || 1, dx = c.fx / l, dy = c.fy / l, dz = c.fz / l, d = max(0, (P.x - o.x) * dx + (P.y + P.s - o.y) * dy + (P.z - o.z) * dz) + 0.5 * min(1, P.s); return { x: o.x + dx * d, y: o.y + dy * d, z: o.z + dz * d, dx, dy, dz }; };
  // who are you looking at? { o, kind: 'foe' | 'car' } or null
  S.target = (far = 90) => {
    const e = S.eye(), W = HY.world; let best = 1e9, T = null; far *= max(1, P.s * 0.5);
    for (const f of HY.foes) { if (f.dead || f.mini || f.st === 'dust') continue; const ax = f.x - e.x, ay = f.y + 0.95 * f.s - e.y, az = f.z - e.z; let u = ax * e.dx + ay * e.dy + az * e.dz; if (u < -1.2 * f.s || u > far) continue; u = max(0, u); /* right next to you counts too */ const off = max(0, hypot(ax - e.dx * u, (ay - e.dy * u) * 0.7, az - e.dz * u) - 0.6 * f.s); if (off > 1 + 0.05 * u) continue; const s = u * 0.05 + off * 4; if (s < best && (P.thru || W.clear(e.x, e.y, e.z, f.x, f.y + 1.2 * f.s, f.z))) { best = s; T = { o: f, kind: 'foe' }; } }
    for (const c of HY.cars) { if (c.gone || c.dead || c === P.car) continue; const ax = c.x - e.x, ay = c.y + 0.3 - e.y, az = c.z - e.z, u = max(0, ax * e.dx + ay * e.dy + az * e.dz); if (u > far || (u === 0 && hypot(ax, az) > 1 + c.spec.hz)) continue; const off = max(0, hypot(ax - e.dx * u, ay - e.dy * u, az - e.dz * u) - 0.7 * c.spec.hz); if (off > 0.4 + 0.03 * u) continue; const s = u * 0.05 + off * 4 + 0.3; if (s < best && (P.thru || W.clear(e.x, e.y, e.z, c.x, c.y + 0.8, c.z))) { best = s; T = { o: c, kind: 'car' }; } } return T;
  };
  // a place on the ground where you look
  const aimAt = (far = 120, near = 4.5) => { const e = S.eye(), yaw = HY.cam.yaw, t = HY.world.ray(e.x, e.y, e.z, e.dx, e.dy, e.dz, far); let { x, y, z } = HY.world.r; if (t >= far - 0.1 || HY.terrain(x, z) < -1) { const q = min(12 * max(1, P.s), far); x = P.x + sin(yaw) * q; z = P.z + cos(yaw) * q; y = P.y + 1; } if (hypot(x - P.x, z - P.z) < near) { x = P.x + sin(yaw) * near; z = P.z + cos(yaw) * near; } return [x, HY.world.ground(x, z, y + 1.5, 1.5), z]; };

  // ---------------------------------------------------------------- making things appear there
  const poof = (x, y, z, s = 1) => { const F = HY.fx; F.ring(x, y + 0.1, z, 3 * s, 0.4, HY.hellfire.C().mid, [0, 1, 0], 0.9); for (let i = 0; i < 6; i++) HY.hellfire.lick(x + rand(-1, 1) * s, y + 0.1, z + rand(-1, 1) * s, 1.3 * s, 0, 4, 0); HY.audio.play('ignite', { x, y, z, vol: 0.9, rate: 0.7, gap: 0.04 }); };
  S.spawn = (kind, id, n = 1) => {
    S.last = [kind, id, n]; if (kind === 'boss') return S.boss(id, n); if (kind === 'dragon') { HY.dragon.cd = 0; HY.dragon.call(); return; }
    const car = kind === 'car', [x, y, z] = aimAt(120, (car ? 7 : 4.5) * clamp(P.s * 0.6, 1, 6)), a0 = atan2(P.x - x, P.z - z), gap = car ? 5 : kind === 'heli' ? 9 : 1.35; if (kind === 'cat') { HY.cat.pending = 0; HY.cat.st = 'gone'; HY.cat.appear({ at: [x, y, z] }); return; }
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 2.4, r = gap * sqrt(i); let X = x + sin(a) * r, Z = z + cos(a) * r; if (HY.terrain(X, Z) < -1) { X = x + rand(-1, 1); Z = z + rand(-1, 1); } const Y = HY.world.ground(X, Z, y + 1.5, 1.5); if (i < 12) poof(X, Y, Z, car ? 2 : 1);
      if (kind === 'foe') new HY.Foe(id, X, Z, { y: Y, rise: true, aggro: !S.opt.calm }).keep = true;
      else if (car) { const c = new HY.Car(id, X, Z, a0 + PI / 2, { y: Y + 0.3, awake: true, life: 1e9, keep: true }); c.place = HY.place.id; c.free = true; }
      else if (kind === 'prop') { HY.props.add(id, X, Y, Z, rand(6)).made = true; HY.props.dirty = true; } else if (kind === 'drop') HY.drops.add(id, X, Y + 1, Z, { life: 120, vy: 3 });
      else if (kind === 'shake') HY.shakes.add(X, Y, Z, 3, HY.shakes.flavour(floor(rand(7))), 4.8); else if (kind === 'heli') new HY.Heli(X, Y + 30 + (i % 3) * 5, Z);
    }
  };
  // a boss (or a dozen) right there, or with his own rules: one of them, in the arena
  S.boss = (id, n = 1) => {
    if (HY.missions.cur) HY.missions.abort(); const kit = () => (id === 'mutant' ? HY.boss.mutant(60) : HY.boss.KITS[id]), name = (k) => { if (k.mix) HY.later(2.7, () => HY.hud.caption(k.mix, 4.5)); HY.game.music(); };
    if (S.opt.god && !S.opt.rules) { const [x, , z] = aimAt(90, 9 * clamp(P.s * 0.5, 1, 4)); let k; for (let i = 0; i < n; i++) { const r = 6 * sqrt(i), a = i * 2.4; let X = x + sin(a) * r, Z = z + cos(a) * r; if (HY.terrain(X, Z) < -1) { X = x; Z = z; } k = kit(); if (k.center) k.center(X, Z + (k.throne ? 22.6 : 0)); HY.boss.summon(k, X, Z, { quick: 'free', more: true }); } return name(k); }
    const isle = HY.place.id === 'island', round = isle || HY.place.id === 'hell', [cx, cz] = isle ? HY.place.arena : round ? [HY.place.x, HY.place.z] : aimAt(20).filter((_, i) => i !== 1), k = kit(); HY.boss.stop(); if (P.car) P.exitCar(); if (P.dragon) HY.dragon.dismiss(); if (k.center) k.center(cx, cz); if (round && hypot(P.x - cx, P.z - cz) > 26) P.spawn(cx, cz + 17, PI); HY.hellfire.flying = false; const at = k.throne ? k.throne() : round ? [cx, cz - 8] : [cx, cz]; HY.boss.summon(k, at[0], at[1], { quick: false }); name(k);
  };
  S.wipe = () => { for (const f of [...HY.foes]) if (!f.dead && !f.dummy && !f.friendly) { if (f.B) f.B.finale({ src: P, type: 'blast' }); else f.kill('blast', { src: P, dx: rand(-1, 1), dz: rand(-1, 1), knock: 12 }); } HY.audio.play('snap', { vol: 1.1, pri: true }); };
  S.tidy = () => { HY.omni.clear(); HY.boss.stop(); S.drop(); HY.spawner.clear(); for (const c of HY.cars) if (!c.keep || c.free) if (c !== P.car) c.gone = true; HY.cars = HY.cars.filter((c) => !c.gone); for (const h of HY.city.air) h.gone = true; HY.hellfire.clear(); HY.combat.shots.length = 0; HY.zones.clear(); HY.shakes.list.length = 0; HY.shakes.slicks.length = 0; HY.drops.list = HY.drops.list.filter((d) => d.keep); const L = HY.props.list; for (let i = L.length - 1; i >= 0; i--) if (L[i].made) { L[i].on = false; L.splice(i, 1); } for (const l of HY.props.grid.values()) for (let i = l.length - 1; i >= 0; i--) if (l[i].made) l.splice(i, 1); for (const p of HY.props.dead) { p.on = !p.made; p.hp = p.info.hp; } HY.props.dead.length = 0; HY.props.dirty = true; if (HY.place.id === 'island') { for (const c of HY.cars) if (c.place === 'island' && c !== P.car) c.gone = true; HY.cars = HY.cars.filter((c) => !c.gone); for (const [k, x, z, yaw] of HY.place.cars) { const c = new HY.Car(k, x, z, yaw, { awake: false, keep: true, life: 1e9 }); c.place = 'island'; } dummies(); } };

  // ---------------------------------------------------------------- dummies on the range: they take everything and tell you how much it was
  const dummies = () => { for (const f of HY.foes) if (f.dummy) f.alive = false; HY.foes = HY.foes.filter((f) => f.alive); HY.places.island.dummies.forEach(([x, z], i) => dummy(x, z, i)); };
  const dummy = (x, z, i) => { const f = new HY.Foe('grunt', x, z, { y: 0, s: i === 5 ? 1.7 : 1.05, look: { gear: i === 5 ? ['horns', 'belt'] : ['swat', 'belt'], tint: [1.9, 1.75, 1.5], cloth: [2.2, 0.3, 0.2], eye: [0.4, 1, 0.9], heat: 0 } }); f.dummy = true; f.keep = true; f.yaw = -PI / 2; f.maxHp = f.hp = 1e9; f.hits = []; f.alert = f.fear = f.taunt = f.stagger = f.slip = () => {}; f.brain = (dt) => { f.steer(dt, 0, 0, 40); const dx = x - f.x, dz = z - f.z; if (hypot(dx, dz) > 0.15) f.goto(dt, dx, dz, 3); else f.face(-PI / 2, 6, dt); return true; }; const hurt = f.hurt.bind(f); f.hurt = (d, h = {}) => { const now = HY.time.now; f.hits.push([now, d]); while (f.hits.length && now - f.hits[0][0] > 2) f.hits.shift(); let sum = 0; for (const q of f.hits) sum += q[1]; const span = max(0.5, min(2, now - f.hits[0][0])); hurt(min(d, 1e6), { ...h, knock: min(h.knock || 0, 8) }); f.hp = 1e9; HY.hud.say(f, `${round(d)}${h.head ? ' SKULLSHOT' : ''}   (${round(sum / span)} per second)`, 1.6); }; const kill = f.kill.bind(f); f.kill = (t, h) => { kill(t, h); HY.later(4, () => { if (S.on && HY.place.id === 'island') dummy(x, z, i); }); }; const sh = f.shake.bind(f); f.shake = (s) => { sh(s); HY.later(5, () => { if (S.on && HY.place.id === 'island') dummy(x, z, i); }); }; return f; };

  // ---------------------------------------------------------------- telekinesis: grab anybody and anything, then throw it
  const no = (t) => { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); if (t) HY.hud.hint(t, 2.5); };
  S.drop = (thrown) => {
    const g = S.held; S.held = null; if (!g) return; const o = g.o, c = HY.cam, l = hypot(c.fx, c.fy, c.fz) || 1, dx = c.fx / l, dy = c.fy / l, dz = c.fz / l; if (o.dead || o.gone) return;
    if (!thrown) { if (g.kind === 'foe') { o.set('fling'); o.flew = 0; o.fx0 = o.x; o.fz0 = o.z; } return; }
    const v = 48 * pow(max(1, P.s), 0.4); if (g.kind === 'car') { o.wake(); o.vx = dx * v; o.vy = dy * v + 5; o.vz = dz * v; o.wx = rand(-4, 4); o.wz = rand(-4, 4); } else { o.fling(dx * v, dy * v + 6, dz * v, 12); o.shouted = true; o.last = { src: P, type: 'impact', dx, dz }; } HY.audio.play('whoosh', { vol: 1.2, rate: 0.6 }); HY.fx.ring(o.x, o.y + 1, o.z, 5 * max(1, sqrt(P.s)), 0.35, HY.hellfire.C().core, [dx, dy, dz], 0.9);
  };
  S.grip = () => {
    if (S.held) return S.drop(); if (S.fair()) return no('Not in a fight with rules. Take him on with your own hands.'); const T = S.target(90); if (!T) return no('Look at somebody (or at a car) first'); const o = T.o, car = T.kind === 'car', k = max(1, P.s);
    if (!car) { if (o.B && !o.B.loyal) o.B.cancel(); o.cancelTaunt(); o.set('fling'); o.flew = 0; o.fx0 = o.x; o.fz0 = o.z; o.shouted = o.fell = false; } S.held = { o, kind: T.kind, d: clamp(hypot(o.x - P.x, o.z - P.z), (car ? 9 : 3 + 1.5 * o.s) * pow(k, 0.7), 16 * k), t: 0 }; HY.audio.play('ignite', { vol: 1, rate: 0.6 }); HY.audio.play('charge', { vol: 0.5, rate: 1.4 }); HY.hud.hint(I.lastTouch ? 'FIRE throws him, GRAB lets go' : '[LMB] throw, [Z] let go', 3);
  };
  const holdTick = (dt) => {
    const g = S.held; if (!g) return; const o = g.o, car = g.kind === 'car'; g.t += dt; if (o.dead || o.gone || o.alive === false || P.dead || P.car || P.dragon) { S.held = null; return; } if (I.hit.fire) { I.hit.fire = false; I.hold.fire = false; S.drop(true); return; }
    const c = HY.cam, k = 1 - exp(-9 * dt), tx = P.x + c.fx * g.d, tz = P.z + c.fz * g.d, ty = max(HY.world.ground(tx, tz, P.y + 2 * P.s, 2) + 0.8 + (car ? 0.9 : o.s), P.y + 2 * P.s + c.fy * g.d), nx = o.x + (tx - o.x) * k, ny = o.y + (ty - (car ? 0 : o.s) - o.y) * k, nz = o.z + (tz - o.z) * k; if (car) o.wake(); o.vx = clamp((nx - o.x) / max(dt, 1e-3), -40, 40); o.vy = 0; o.vz = clamp((nz - o.z) / max(dt, 1e-3), -40, 40); o.x = nx; o.y = ny; o.z = nz; o.onG = false; if (!car) { o.st = 'fling'; o.t = 0; o.twx = 1.2; o.twy = 0.7; o.twz = 0.4; }
    const C = HY.hellfire.C(), y = o.y + (car ? 0 : o.s); for (let i = 0; i < 2; i++) { const a = rand(6.28), r = car ? 2.4 : 0.9 * o.s; HY.hellfire.lick(o.x + cos(a) * r, y + rand(-0.6, 0.6), o.z + sin(a) * r, 0.7, 0, 1, 0); } if (chance(0.5)) HY.fx.ring(o.x, y, o.z, car ? 3 : 1.3 * o.s, 0.25, C.mid, [rand(-1, 1), 1, rand(-1, 1)], 0.5); const h = P.rig.point(6, 0, -0.12, 0, [0, 0, 0]); HY.boss.beam(h[0], h[1], h[2], o.x, y, o.z, 0.1 * max(1, sqrt(P.s)), C.mid, 0.05, 0.6);
  };

  // ---------------------------------------------------------------- every frame
  const KEYS = { grip: () => S.grip(), again: () => { if (S.last) S.spawn(...S.last); else no(I.lastTouch ? 'Create something first: GOD, then CREATE' : 'Create something first: [O], then CREATE'); } }; for (const k of ['tele', 'obey', 'turn', 'moon', 'ghost', 'all']) KEYS[k] = () => (S.fair() ? no('This fight has rules. You switched them on yourself.') : HY.omni[k === 'moon' ? 'drop' : k]());
  // somebody big puts his foot down (called with every step and landing). Real giants flatten houses
  S.step = () => {
    if (!S.on || P.car || P.dragon) return; const s = P.s, way = S.foot ? hypot(P.x - S.foot[0], P.z - S.foot[1]) : 0, R = 0.6 * s; S.foot = [P.x, P.z]; HY.fx.quake(P.x, P.y, P.z, min(0.5, 0.06 * s)); HY.audio.play('thump', { vol: min(1.2, 0.35 + 0.1 * s), rate: max(0.35, 0.8 - 0.05 * s) }); if (s > 2.5) HY.fx.dust(P.x, P.y, P.z, min(14, 3 + s), min(12, s * 0.8));
    for (const f of [...HY.foes]) if (!f.dead && !f.dummy && !f.friendly && hypot(f.x - P.x, f.z - P.z) < R + f.r && f.y < P.y + s) f.hurt(60 * s, { src: P, type: 'impact', dx: 0, dz: 0, knock: 8, heavy: true, x: f.x, y: f.y + 1, z: f.z });
    if (s > 2.5) { for (const c of HY.cars) if (!c.gone && !c.dead && hypot(c.x - P.x, c.z - P.z) < R + 1.5 && c.y < P.y + s) c.hurt(120 * s, P); HY.props.each(P.x, P.z, R, (p) => HY.props.hurt(p, 1e4, rand(-3, 3), 5, rand(-3, 3), P)); } if (s > 4) HY.omni.crush(P.x, P.z, max(0.5 * s, min(way, 2 * s) * 0.6), 2.5 * s);
  };
  S.now = (k) => KEYS[k](); // the same from the panel
  S.tick = (dt, rdt) => {
    if (!S.on) return; const o = S.opt, fair = S.fair(), H = HY.hellfire;
    if (fair !== S.was) { S.was = fair; S.apply(); if (fair) { S.drop(); H.flying = false; P.hp = P.maxHp; HY.hud.hint('BY THE RULES: no powers until this is over. The switch is under YOU.', 5); } }
    P.god = S.free(); P.thru = !fair && (o.ghost || P.s > 4); const want = fair ? 1 : o.size; if (P.st !== 'cut' && P.s !== want) { const q = log(want / P.s); P.s = abs(q) < 0.004 ? want : P.s * exp(q * (1 - exp(-6 * rdt))); }
    if (S.endless()) { const W = HY.powers; P.fuel = 100; W.cdShout = W.cdSnap = HY.yum.cd = HY.dragon.cd = 0; if (P.car) P.car.nitro = 100; for (const w in HY.save.ammo) if (HY.WEAPONS[w] && HY.WEAPONS[w].ammo) HY.save.ammo[w] = max(HY.save.ammo[w], HY.WEAPONS[w].ammo); HY.save.ammo.grenade = max(5, HY.save.ammo.grenade); if (P.hell <= 0) HY.style.meter = 100; }
    if (P.god) { P.hp = P.maxHp; P.bub = P.flip = 0; if (P.car) P.car.hp = P.car.spec.hp; } if (P.car) S.edge(P.car); if (P.dragon) S.edge(HY.dragon);
    if (o.calm) for (const f of HY.foes) if (!f.boss && !f.friendly && f.aggro) { f.aggro = false; if (['atk', 'shoot'].includes(f.st)) f.set('free'); }
    if (I.hit.omni && !P.dead) { HY.game.pause('omni'); return; } if (!P.dead) for (const k in KEYS) if (I.hit[k] && (k !== 'grip' || (!P.car && !P.dragon))) KEYS[k](); holdTick(S.mine(dt));
    if (!HY.might.on && (S.bt = (S.bt || 0) - rdt) < 0) { S.bt = 2; if (!HY.missions.cur) banner(); }
  };
  HY.on('boned', () => { if (S.on && HY.boss.cur && HY.boss.cur.loose && !HY.might.on) HY.boss.stop(); });
  HY.on('travel', () => { S.held = null; HY.omni.clear(); });
})();
