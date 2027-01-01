// "Yummers": one poke and your enemy is a milkshake. Also everything about those milkshakes: carrying, throwing, drinking, slipping.
'use strict';
(() => {
  const HY = window.HY, { rand, pick, chance, clamp, sat, wrap } = HY, { sin, cos, hypot, atan2, max, min, abs, PI, sqrt } = Math, P = HY.player, J = HY.J, Po = HY.poses;
  const Y = (HY.yum = { cd: 0, WAIT: 5, T: null, car: false, hit: false, swapped: false, uses: 0, p: null }), S = (HY.shakes = { list: [], air: [], slicks: [], MAX: 12, back: 'fists' });
  // The victim's scream starts 0.264 s into the clip and is chopped off at 0.455 s. That chop is the moment of the swap.
  const HIT = 1.0, CLIP_AT = 0.25, CUT = 0.205, END = 1.75;

  // flavours: [name, colour]. The order matches the puddle colours in fx.js
  const FL = [['STRAWBERRY', [1, 0.48, 0.6]], ['CHOCOLATE', [0.4, 0.19, 0.1]], ['MINT', [0.45, 1, 0.62]], ['BANANA', [1, 0.8, 0.3]], ['CHERRY', [1, 0.13, 0.12]], ['BLUEBERRY', [0.28, 0.42, 1]], ['GRAPE', [0.6, 0.28, 1]], ['ROYAL VANILLA', [1, 0.74, 0.34]]];
  const OF = { grunt: 0, banger: 1, gunner: 2, blaster: 3, bomber: 4, brute: 1, cop: 5, swat: 6 }, BOSS = { 'KING KALCIUM': 7, 'THE MAD TIBIA': 6, 'MR. SKIN': 0 };
  const GROUND = [0, 1.25, 2.7, 4.8], HELD = [0, 0.95, 1.4, 1.85], THROWN = [0, 1.15, 1.9, 3], SPLASH = [0, 3.6, 5.8, 8.5], HURT = [0, 34, 70, 130];
  const GASP = ['KEVIN?!', 'Is that... strawberry?', 'He is a milkshake now.', 'Nope. NOPE. NOPE.', 'That was my roommate!', 'Do NOT let him poke you!', 'What do I tell his mom?', 'He still owed me money!'], BOSSLINE = { 'KING KALCIUM': 'DID YOU JUST... POKE ME?', 'THE MAD TIBIA': 'Rude.', 'MR. SKIN': 'Hehehe. That tickles.' };

  // ---------------------------------------------------------------- the poke
  const target = () => {
    const yaw = hypot(HY.input.mx, HY.input.my) > 0.2 ? P.wishYaw : HY.cam.yaw; let best = 1e9, B = null;
    for (const f of HY.foes) { if (f.dead || f.friendly || ['dust', 'rise', 'fling'].includes(f.st)) continue; const dx = f.x - P.x, dz = f.z - P.z, d = hypot(dx, dz) - f.r; if (d > 3.5 * max(1, P.s) || abs(f.y - P.y) > 2 * max(1, P.s)) continue; const a = abs(wrap(atan2(dx, dz) - yaw)); if ((a > 1.5 && d > 1.3) || !HY.world.clear(P.x, P.y + 1.3, P.z, f.x, f.y + 1.2, f.z)) continue; const s = d + a * 1.3; if (s < best) { best = s; B = { o: f, car: false }; } }
    if (!B) for (const c of HY.cars) { if (c.gone || c.dead) continue; const d = c.dist(P.x, P.y + 0.9, P.z); if (d > 2.6 * max(1, P.s) || abs(c.y - P.y) > 3 * max(1, P.s)) continue; const s = d + abs(wrap(atan2(c.x - P.x, c.z - P.z) - yaw)) * 0.8; if (s < best) { best = s; B = { o: c, car: true }; } }
    return B;
  };
  const q = [0, 0, 0], pokePoint = () => { // the finger's destination, in the world
    const T = Y.T, p = (Y.p = Y.p || [0, 0, 0]); if (!T) return null;
    if (Y.car) { const s = T.spec, l = T.local(P.x, P.y + 1.05, P.z, q); T.point(clamp(l[0], -s.hx, s.hx), clamp(l[1], 0.35, s.h * 0.8), clamp(l[2], -s.hz, s.hz), p); return p; }
    const dx = P.x - T.x, dz = P.z - T.z, d = hypot(dx, dz) || 1; p[0] = T.x + (dx / d) * 0.1 * T.s; p[1] = T.y + min(1.03 * T.s, 1.55); p[2] = T.z + (dz / d) * 0.1 * T.s; return p;
  };
  Y.start = () => {
    if (P.car || P.dragon || P.dead) return; if (HY.truce && !HY.sandbox.on) { HY.hud.hint('PARTY TRUCE! No turning guests into drinks.', 2); HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); return; }
    if (HY.pure) return HY.boss.deny('No poking a boss on Hell. Pure skill.'); if (Y.cd > 0) { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); return; } if (!['free', 'swing'].includes(P.st) || (!P.onG && !HY.hellfire.flying)) return;
    const B = target(); P.cancel(); P.set('yum'); P.aiming = false; HY.time.t = 0; Object.assign(Y, { T: B ? B.o : null, car: !!(B && B.car), hit: false, swapped: false, lethal: true, cut: CUT }); Y.cd = B ? Y.WAIT : 1.6; HY.save.tips.yum = 1;
    HY.audio.clip('yummers', { vol: 3, duck: B ? 2.6 : 1.2 }); HY.emit('yum', Y.T); if (!B) { HY.hud.hint('Get within arm\'s reach of somebody first', 2.5); return; }
    const T = Y.T; if (Y.car) T.hold = 2.2; else { T.cancelTaunt(); T.scream = 0; T.set('poke'); }
    // a two-shot from the side (his right first, that is the poking arm), unless there is a brawl going on around you
    const big = Y.car ? 2 : T.s; if (P.s === 1 && (Y.uses++ < 3 || !HY.foes.some((f) => f !== T && f.aggro && !f.dead && f.D < 10))) {
      const p = pokePoint(), g = atan2(p[0] - P.x, p[2] - P.z), D = 2.35 + 1.05 * (big - 1), H = 1.12 + 0.34 * (big - 1); let side = 0; for (const s of [-1, 1]) { const x = p[0] - sin(g) * 0.35 + cos(g) * s * (D + 0.4), z = p[2] - cos(g) * 0.35 - sin(g) * s * (D + 0.4); if (HY.world.clear(p[0] - sin(g) * 0.35, P.y + 1.3, p[2] - cos(g) * 0.35, x, P.y + H, z)) { side = s; break; } }
      if (side) HY.cam.play(END + 0.25, (t, a) => { const k = sat(t / 1.6), mx = p[0] - sin(g) * 0.33, mz = p[2] - cos(g) * 0.33, d = D * (1.08 - 0.1 * k); a.x = mx + cos(g) * side * d - sin(g) * 0.45; a.y = P.y + H; a.z = mz - sin(g) * side * d - cos(g) * 0.45; a.tx = mx + sin(g) * 0.12 * big; a.ty = P.y + 0.98 + 0.3 * (big - 1) - (0.3 + 0.1 * big) * HY.smooth(1.25, 1.6, t); a.tz = mz + cos(g) * 0.12 * big; a.fov = 44; }, { blend: 0.22, id: 'yum' });
    }
  };
  const bossDmg = (f) => f.maxHp * (HY.aura.on ? 0.2 : 0.12);
  const touch = () => {
    Y.hit = true; const T = Y.T; if (Y.car) { if (T.driver) HY.audio.clip('ack', { at: CLIP_AT, vol: 0.9, x: T.x, y: T.y, z: T.z, ref: 26, duck: 2 }); else { const h = HY.audio.play('horn', { x: T.x, y: T.y, z: T.z, vol: 0.7, pri: true }); if (h) HY.later(CUT, () => h.stop(0.004)); } return; }
    if (T.boss && T.hp > bossDmg(T) && !HY.sandbox.strong()) { Y.lethal = false; T.set('free'); T.cool = 1.4; T.hurt(bossDmg(T), { src: P, type: 'poke', heavy: true, knock: 0, dx: sin(P.yaw), dz: cos(P.yaw), x: Y.p[0], y: Y.p[1], z: Y.p[2] }); HY.audio.play('roar', { x: T.x, y: T.y + 2, z: T.z, vol: 1, rate: 1.25, ref: 24 }); HY.hud.caption(BOSSLINE[T.boss.name] || 'Hey!', 2.2, T.boss.name); HY.yeah('POKED A BOSS', 16, { money: 100 }); return; }
    const rate = T.s > 1.4 ? 0.8 : rand(0.96, 1.07); Y.cut = CUT / rate; T.scream = 1; HY.audio.clip('ack', { at: CLIP_AT, vol: 0.85, rate, x: T.x, y: T.y + 1, z: T.z, ref: 24, duck: 2 });
  };
  // no flash, no smoke, no nothing. One moment he is there and the next he is a milkshake
  const swap = () => {
    Y.swapped = true; const T = Y.T; if (!Y.lethal || T.dead || T.gone) return; const { x, z } = T; let y = T.y, size, fl, k;
    if (Y.car) { const heavy = T.spec.mass > 1.6, m = max(...T.tint, 0.02); y = T.y - T.spec.cg; size = T.spec.bike ? 2 : 3; k = T.spec.bike ? 3 : heavy ? 5.8 : GROUND[3]; fl = ['UNLEADED', T.tint.map((v) => 0.12 + 0.88 * (v / m)), 0]; if (T.siren) fl = ['BLUEBERRY', FL[5][1], 5]; if (T.spec.tank) fl = ['DIESEL', [0.2, 0.17, 0.12], 1]; HY.vehicles.shake(T); }
    else { size = T.s > 1.4 || T.boss ? 2 : 1; k = GROUND[size] * (T.boss ? min(1.9, T.s / 1.5) : 1); const i = T.boss ? BOSS[T.boss.name] || 0 : OF[T.type] || 0; fl = [...FL[i], i]; T.shake(P); }
    S.add(x, y, z, size, fl, k); const kill = Y.car ? 26 : T.boss ? 80 : T.s > 1.4 ? 34 : 14; HY.yeah('YUMMERS', kill, { money: kill * 4, sub: `${fl[0]} MILKSHAKE` }); HY.save.stats.yummers = (HY.save.stats.yummers || 0) + 1; HY.emit('yummers', T);
    // everybody saw that
    const W = HY.foes.filter((f) => !f.dead && !f.boss && hypot(f.x - x, f.z - z) < 22 && ['free', 'atk', 'shoot', 'cheer', 'watch', 'hit'].includes(f.st)); for (const f of W) { f.cancelTaunt(); f.set('gawk'); f.gawk = rand(1.2, 2.1); f.gx = x; f.gz = z; } if (W.length) HY.later(0.6, () => { const f = W.find((w) => !w.dead && w.st === 'gawk'); if (f) HY.hud.say(f, pick(GASP), 2.4); });
    if (!HY.save.tips.shake) HY.later(1.1, () => { if (!HY.save.tips.shake) HY.hud.hint('Walk over the milkshake to grab it', 5); });
  };
  Y.update = (dt) => {
    const u = P.t, T = Y.T; if (!T) P.steer(dt, 0, 0, 40);
    else { if (!Y.swapped) pokePoint(); const dx = Y.p[0] - P.x, dz = Y.p[2] - P.z, d = hypot(dx, dz) || 1; if (!Y.swapped && d > 0.2) P.face(atan2(dx, dz), 14, dt); const v = u < HIT + 0.1 && !Y.swapped ? clamp((d - 0.6) * 8, -3, 7) : 0; P.steer(dt, (dx / d) * v, (dz / d) * v, 70); if (!Y.hit && u >= HIT) { if (T.dead || T.gone) Y.hit = Y.swapped = true; else touch(); } if (Y.hit && !Y.swapped && u >= HIT + Y.cut) swap(); }
    if (u >= END) { P.set('free'); P.safe = max(P.safe, 0.7); }
  };
  Y.pose = (r) => { // aim the finger: from the shoulder to the poke point, expressed in torso space
    let g = null; if (Y.T && Y.p) { const m = r.m, w = r.point(J.torso, -0.17, 0.42, 0.05, q); let dx = Y.p[0] - w[0], dy = Y.p[1] - w[1], dz = Y.p[2] - w[2]; const l = hypot(dx, dy, dz) || 1, e = 0.158 / l; dx = Y.p[0] - dx * e - m[28]; dy = Y.p[1] - dy * e - m[29]; dz = Y.p[2] - dz * e - m[30]; g = Y.g = Y.g || [0, 0, 0]; for (let i = 0; i < 3; i++) g[i] = dx * m[16 + i * 4] + dy * m[17 + i * 4] + dz * m[18 + i * 4]; } Po.poke(r, P.t, g);
  };
  let tipT = 0; Y.tick = (rdt) => {
    Y.cd = max(0, Y.cd - rdt * (P.hell > 0 ? 3 : 1) * (1 + 0.6 * HY.might.has('fingers'))); if (HY.save.tips.yum || HY.save.stats.time < 25 || (tipT -= rdt) > 0) return;
    if (P.st === 'free' && !P.car && !HY.cam.shot && HY.foes.some((f) => !f.dead && !f.boss && f.D < 2.6)) { tipT = 14; HY.hud.hint('[T] Poke him. Trust me.', 4); }
  };

  // ---------------------------------------------------------------- milkshakes on the ground
  S.add = (x, y, z, size, fl, k) => { if (S.list.length > (HY.sandbox.on ? 140 : 24)) S.list.shift(); S.list.push({ x, y, z, vy: 0, size, k: k || GROUND[size], n: fl[0], c: fl[1], i: fl[2], yaw: atan2(P.x - x, P.z - z), t: 0 }); };
  const count = () => HY.save.shakes.length; S.count = count;
  S.sync = () => { const h = HY.save.shakes, b = h[h.length - 1]; if (b) { HY.shakeHeld.s = HELD[b.s]; HY.shakeHeld.t = b.c; HY.save.weapons.shake = 1; } else delete HY.save.weapons.shake; HY.store(); };
  S.give = (size, fl) => { if (count() >= (HY.sandbox.endless() ? 99 : S.MAX)) { HY.hud.hint(`${S.MAX} milkshakes is your limit. Throw one or drink one.`, 2); return false; } HY.save.shakes.push({ s: size, n: fl[0], c: fl[1], i: fl[2] }); S.sync(); return true; };
  S.flavour = (i) => [...FL[i], i];
  const take = (b) => {
    if (!S.give(b.size, [b.n, b.c, b.i])) return false; HY.audio.play('pickup', { vol: 0.8, rate: 1.1 }); HY.audio.any('clack', { vol: 0.5, rate: 1.7 }); HY.hud.pop(`+1 ${b.size > 2 ? 'GIANT ' : b.size > 1 ? 'LARGE ' : ''}${b.n} MILKSHAKE`, 0, 0, { small: true });
    if (!P.car && !P.dragon && P.weapon !== 'shake' && P.fireT > 1.2 && P.throwT < 0) { S.back = P.weapon; P.equip('shake'); } if (!HY.save.tips.shake) { HY.save.tips.shake = 1; HY.hud.hint(HY.input.lastTouch ? 'THROW it at somebody, or DRINK it to heal' : '[LMB] throw it at somebody, [RMB] drink it to heal', 7); } return true;
  };
  S.leave = () => { if (!count() && P.weapon === 'shake') P.equip(HY.save.weapons[S.back] ? S.back : 'fists'); };

  // ---------------------------------------------------------------- throwing
  S.toss = () => {
    const h = HY.save.shakes, b = h.pop(); if (!b) return; const c = HY.cam, a = P.findAim(75), x = P.x + sin(c.yaw) * 0.5 - cos(c.yaw) * 0.25, y = P.y + 1.8, z = P.z + cos(c.yaw) * 0.5 + sin(c.yaw) * 0.25; let ax = a[0], ay = a[1], az = a[2];
    if (HY.save.opt.assist) { let best = 0.3, T = null; for (const f of HY.foes) { if (f.dead || f.st === 'dust') continue; const dx = f.x - P.x, dz = f.z - P.z, d = hypot(dx, dz); if (d > 45 || d < 1.2) continue; const k = abs(wrap(atan2(dx, dz) - c.yaw)) + d * 0.002; if (k < best && HY.world.clear(x, y, z, f.x, f.y + 1.2, f.z)) { best = k; T = f; } } if (T) { const t = hypot(T.x - x, T.z - z) / 24; ax = T.x + clamp(T.vx, -7, 7) * t; ay = T.y + 0.9 * T.s; az = T.z + clamp(T.vz, -7, 7) * t; } } // aim at whoever is closest to the crosshair
    const dx = ax - x, dy = ay - y, dz = az - z, d = hypot(dx, dz) || 1, v = clamp(14 + d * 0.55, 16, 38), t = max(0.1, d / v);
    S.air.push({ x, y, z, vx: (dx / d) * v, vy: clamp(dy / t + 0.5 * HY.GRAV * t, -30, 24), vz: (dz / d) * v, size: b.s, k: THROWN[b.s], n: b.n, c: b.c, i: b.i, t: 0, a: 0, yaw: atan2(dx, dz) }); HY.audio.play('whoosh', { rate: b.s > 1 ? 0.6 : 0.85, vol: 0.9 }); HY.emit('noise', P.x, P.z, 20); S.sync();
  };
  S.splash = (x, y, z, b, h) => {
    const F = HY.fx, n = b.size, R = SPLASH[n], c = b.c, C = [c[0] * 0.62 + 0.12, c[1] * 0.62 + 0.1, c[2] * 0.62 + 0.09], g = HY.world.ground(x, z, y + 0.6, 0.6), dm = P.power();
    HY.audio.play('smash', { x, y, z, vol: 0.95, rate: rand(0.9, 1.1) / sqrt(n), pri: true, ref: 18 }); HY.audio.play('splat', { x, y, z, vol: 1.15, rate: rand(0.9, 1.1) / sqrt(n), pri: true, ref: 18 });
    for (let i = 0, m = F.n(34 + 22 * n); i < m; i++) { const a = rand(6.28), v = rand(2, 7 + 3 * n); F.p(x, y + 0.15, z, cos(a) * v, rand(2, 7 + 2 * n), sin(a) * v, { size: rand(0.07, 0.2) * (0.8 + n * 0.3), size1: 0.05, life: rand(0.5, 1.15), color: C, add: 0, frame: F.F.disc, grav: 17, drag: 0.6 }); }
    for (let i = 0, m = F.n(9 + 5 * n); i < m; i++) { const a = rand(6.28), v = rand(1, 4 + n); F.p(x, y + 0.2, z, cos(a) * v, rand(1, 4), sin(a) * v, { size: rand(0.4, 0.8) * n, size1: rand(1.2, 2.2) * n, life: rand(0.3, 0.6), color: C, alpha: 0.8, add: 0, frame: F.F.fire2, drag: 3, grav: 6, spin: rand(-2, 2) }); }
    F.shards(x, y + 0.2, z, 10 + 6 * n, 0, 3, 0, [0.75, 0.72, 0.7]); F.ring(x, g + 0.12, z, R, 0.35, C, [0, 1, 0], 0.7); F.quake(x, y, z, 0.28 * n);
    if (g > -1.4) { F.decal(x, g, z, R * 1.75, R * 1.75, rand(6.28), 3 + b.i, 1); S.slicks.push({ x, z, y: g, r: R * 0.72, t: 0 }); if (S.slicks.length > 12) S.slicks.shift(); }
    let k = 0; for (const f of [...HY.foes]) { if (f.dead || f.st === 'dust') continue; const dx = f.x - x, dz = f.z - z, d = hypot(dx, dz), l = d || 1; if (d > R + f.r || abs(f.y + 0.6 - y) > 3) continue; const u = 1 - d / (R + f.r), direct = h && h.kind === 'actor' && h.obj === f; f.hurt((HURT[n] * (0.35 + 0.65 * u) + (direct ? 24 * n : 0)) * dm, { dx: dx / l, dy: 0.5, dz: dz / l, knock: 0, src: P, x: f.x, y: f.y + 1, z: f.z, type: 'milk', heavy: true }); if (!f.dead) { if (f.boss || f.s > 1.4) f.vx += (dx / l) * 5; else f.fling((dx / l) * (4 + 6 * u), 5 + 3 * u + n, (dz / l) * (4 + 6 * u), 9); } k++; }
    for (const o of HY.cars) { if (o.gone || o === P.car) continue; const d = o.dist(x, y, z); if (d > R * 0.7) continue; o.wake(); const dx = o.x - x, dz = o.z - z, l = hypot(dx, dz) || 1, f = (5 + 3 * n) / max(0.7, o.spec.mass); o.vx += (dx / l) * f; o.vz += (dz / l) * f; o.vy += n * 1.2; o.wy += rand(-3, 3); o.hurt(16 * n, P); k++; }
    HY.props.each(x, z, R * 0.7, (p) => { if (p.type !== 'deadtree') HY.props.hurt(p, 60 * n, rand(-6, 6), 5, rand(-6, 6), P); }); if (HY.city.air) for (const a of HY.city.air) if (!a.dead && hypot(a.x - x, a.y - y, a.z - z) < R + a.rad) a.hurt(160 * n, P);
    if (k) HY.yeah(k > 4 ? 'MILK TSUNAMI' : k > 1 ? 'SPLASH ZONE' : 'MILKED', 6 + k * 5, { money: k * 15 }); HY.emit('splash', k);
  };
  HY.slickAt = (x, z, y) => { for (const s of S.slicks) if ((x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r && abs(y - s.y) < 1.3) return s; return null; };

  // ---------------------------------------------------------------- drinking: P.st === 'drink'
  S.drink = () => { if (!count() || P.st !== 'free' || (!P.onG && !HY.hellfire.flying)) return; if (P.hp >= P.maxHp && !HY.sandbox.on) { HY.hud.hint('You are full of calcium already. Save it, or throw it.', 2.5); return; } P.set('drink'); S.sip = 0; };
  S.drinkUpdate = (dt) => {
    P.steer(dt, 0, 0, 30); if (S.sip < 1 && P.t > 0.2) { S.sip = 1; HY.audio.play('slurp', { vol: 0.9, rate: rand(0.95, 1.08) }); HY.audio.duck(1.4); }
    if (S.sip < 2 && P.t > 1.0) { S.sip = 2; const b = HY.save.shakes.pop(); if (b) { P.heal(b.s > 1 ? 999 : 45); if (b.s > 2) { P.armor = 100; HY.style.meter = min(100, HY.style.meter + 35); } HY.hud.pop(b.s > 2 ? 'CALCIUM OVERLOAD' : '+CALCIUM', 6, 0, {}); HY.audio.clip('yummers', { vol: 2.2, duck: 1 }); } }
    if (P.t > 1.25) { P.set('free'); S.sync(); S.leave(); }
  };

  // ---------------------------------------------------------------- every frame
  const el = new Float32Array(16), mt = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3();
  S.update = (dt) => {
    for (let i = S.slicks.length - 1; i >= 0; i--) if ((S.slicks[i].t += dt) > 15) S.slicks.splice(i, 1);
    for (let i = S.list.length - 1; i >= 0; i--) {
      const b = S.list[i]; b.t += dt; const g = HY.world.ground(b.x, b.z, b.y + 0.4); if (b.y > g + 0.01) { b.vy -= HY.GRAV * dt; b.y = max(g, b.y + b.vy * dt); if (b.y <= g) { b.vy = 0; HY.audio.any('clack', { x: b.x, y: b.y, z: b.z, vol: 0.6, rate: 1.6 }); } } if (g < -1.4 && b.y < -1) { HY.fx.flame(b.x, -1.9, b.z, 2); S.list.splice(i, 1); continue; } if (b.t > 240 && hypot(P.x - b.x, P.z - b.z) > 60) { S.list.splice(i, 1); continue; }
      if (P.dead || b.t < 0.5 || P.st === 'yum') continue; const o = P.car || P.dragon || P, d = hypot(o.x - b.x, o.z - b.z), R = P.car ? 2.4 : P.dragon ? 4 : 0.42 + 0.1 * b.k; if (d < R && abs(o.y - b.y) < 2.2 + 0.4 * b.k) { if (take(b)) S.list.splice(i, 1); else b.t = -2; }
    }
    for (let i = S.air.length - 1; i >= 0; i--) {
      const b = S.air[i]; b.t += dt; b.a += dt * 11; b.vy -= HY.GRAV * dt; const sp = hypot(b.vx, b.vy, b.vz) || 1e-3, L = sp * dt, h = HY.combat.ray(b.x, b.y, b.z, b.vx / sp, b.vy / sp, b.vz / sp, L + 0.12, P, 0.12 + 0.08 * b.size);
      if (h.kind || b.t > 7) { S.air.splice(i, 1); S.splash(h.x, h.y, h.z, b, h.kind ? { kind: h.kind, obj: h.obj } : null); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < -3) { S.air.splice(i, 1); continue; }
      if (chance(0.6)) HY.fx.p(b.x, b.y, b.z, rand(-0.6, 0.6), rand(-0.5, 1), rand(-0.6, 0.6), { size: 0.09 * b.k, size1: 0.03, life: 0.45, color: b.c.map((v) => v * 0.6 + 0.1), add: 0, frame: HY.fx.F.disc, grav: 9 });
    }
  };
  S.draw = () => {
    const C = HY.R.cam.position; for (const b of S.list) { const d2 = HY.dist2(b.x, b.z, C.x, C.z); if (d2 > 170 * 170) continue; const c = cos(b.yaw) * b.k, s = sin(b.yaw) * b.k; el.fill(0); el[0] = c; el[2] = -s; el[5] = b.k; el[8] = s; el[10] = c; el[12] = b.x; el[13] = b.y + 0.17 * b.k; el[14] = b.z; el[15] = 1; HY.sk.part('shake', el, b.c, {}, d2 < 90 * b.k * b.k + 60 ? 0 : 1); if (HY.fx.blobM) HY.fx.blob(b.x, b.y, b.z, 0.12 * b.k); if (b.t > 3 && chance(0.03)) HY.fx.p(b.x + rand(-0.12, 0.12) * b.k, b.y + rand(0.1, 0.45) * b.k, b.z + rand(-0.12, 0.12) * b.k, 0, 0.4, 0, { size: 0.14, size1: 0.02, life: 0.7, color: HY.fx.COL.gold, frame: HY.fx.F.star }); }
    for (const b of S.air) { qa.setFromAxisAngle(UP, b.yaw); qb.setFromAxisAngle(AX.set(1, 0, 0), b.a); qa.multiply(qb); mt.compose(v3.set(b.x, b.y, b.z), qa, s3.setScalar(b.k)); mt.toArray(el); HY.sk.part('shake', el, b.c, {}, 0); }
  };
  S.init = () => { const h = HY.save.shakes; for (let i = h.length - 1; i >= 0; i--) if (!h[i] || !h[i].c || !(h[i].s > 0)) h.splice(i, 1); S.sync(); };
})();
