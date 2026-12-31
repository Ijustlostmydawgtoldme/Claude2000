// Johnny Marrow: the baddest set of bones in Los Huesos.
'use strict';
(() => {
  const HY = window.HY, { clamp, sat, lerp, damp, wrap, rand, chance, pick, smooth } = HY, { sin, cos, abs, max, min, hypot, atan2, PI } = Math, Po = HY.poses, J = HY.J;
  // skins and hats sold in the Skin Shop
  HY.SKINS = { classic: { name: 'CRACKED CLASSIC', tint: [1, 1, 1], eye: [1, 0.42, 0.06], price: 0 }, ivory: { name: 'FRESH IVORY', tint: [1.75, 1.95, 2.1], eye: [1, 0.2, 0.05], price: 1500 }, burnt: { name: 'EXTRA CRISPY', tint: [0.3, 0.26, 0.26], eye: [1, 0.3, 0.03], price: 2500, heat: 0.35 }, blood: { name: 'CRIMSON KILLER', tint: [1.5, 0.3, 0.26], eye: [1, 0.85, 0.2], price: 3500 }, toxic: { name: 'TOXIC MARROW', tint: [0.7, 1.7, 0.45], eye: [0.4, 1, 0.1], price: 4500, glow: 0.05 }, gold: { name: 'SOLID GOLD', tint: [2.6, 1.6, 0.36], eye: [1, 0.1, 0.05], price: 15000, glow: 0.05 }, lava: { name: 'WALKING VOLCANO', tint: [0.24, 0.2, 0.22], eye: [1, 0.55, 0.1], price: 25000, heat: 1 } };
  HY.HATS = { none: { name: 'BARE SKULL', price: 0 }, shades: { name: 'DEAL WITH IT', price: 420 }, horns: { name: 'DEMON HORNS', price: 1200 }, mohawk: { name: 'PUNK SPIKES', price: 900 }, viking: { name: 'RAAAH HELMET', price: 2000 }, tophat: { name: 'SIR BONES', price: 1800 }, partyhat: { name: 'PARTY ANIMAL', price: 600 }, copcap: { name: 'BAD COP', price: 1500 }, crown: { name: 'KING OF LOS HUESOS', price: 20000 } };

  HY.FITS = { none: { name: 'ROAD WARRIOR', price: 0, gear: ['vest', 'belt', 'pauldron', 'boot'], img: 'vest' }, bonucci: { name: 'BONUCCI DRIP', note: 'IMMENSE AURA. Triple damage, and it soaks up every hit until it breaks.', price: 30000, gear: ['tee', 'teeSleeve', 'jeansTop', 'jeansThigh', 'jeansShin', 'sneaker'], hair: 'hairdo', img: 'tee' } };

  const P = (HY.player = new HY.Actor({ hp: 100, look: { cloth: [1, 1, 1], gear: ['vest', 'belt', 'pauldron', 'boot'], seed: 0.3 } }));
  Object.assign(P, { isPlayer: true, weapon: 'fists', armor: 0, fuel: 100, cd: 0, fireT: 9, spinT: 0, car: null, dragon: null, jetting: false, aiming: false, blocking: false, blockT: 9, sprinting: false, hell: 0, hype: 0, safe: 0, steps: 0, god: false, combo: 0, comboT: 0, sinceHit: 9, throwT: -1 });
  P.dress = () => { const L = HY.save.look, s = HY.SKINS[L.bone] || HY.SKINS.classic; P.look.tint = s.tint; P.look.eye = s.eye; P.baseHeat = s.heat || 0; P.look.glow = s.glow || 0; const fit = HY.FITS[L.fit] || HY.FITS.none; P.look.gear = [...fit.gear]; if (L.hat && L.hat !== 'none') P.look.gear.push(L.hat); else if (fit.hair) P.look.gear.push(fit.hair); const w = L.trophies || {}; if (w.gauntlet) P.look.gear.push('gauntlet'); if (w.mask) { const i = P.look.gear.indexOf('shades'); if (i >= 0) P.look.gear.splice(i, 1); P.look.gear.push('skinMask'); } P.rig.royal = !!w.shield; };
  P.power = () => (P.bub > 0 ? 0 : 1) * (P.hell > 0 ? 2 : 1) * (P.hype > 0 ? 1.5 : 1) * HY.aura.power(); // everything that makes you hit harder
  P.guard = () => !HY.pure && (P.st === 'emote' || P.st === 'snap' || P.st === 'yum' || P.st === 'drink'); // nothing can touch you while you do these
  P.canBeHit = () => !P.dead && !P.car && !P.dragon && P.safe <= 0 && P.st !== 'cut' && P.st !== 'held' && !P.guard();
  P.equip = (w) => { if (!HY.save.weapons[w] || w === P.weapon) return; if (P.st === 'swing') { P.set('free'); P.queue = false; } P.weapon = w; P.spinT = 0; P.cd = max(P.cd, 0.15); const W = HY.WEAPONS[w]; P.look.weapon = W.model || null; P.look.off = W.off || null; P.rig.fore = W.model ? HY.FORE[W.model] : null; HY.audio.play('click', { vol: 0.8 }); HY.emit('weapon', w); };
  P.cycle = (d) => { const own = HY.combat.order.filter((w) => HY.save.weapons[w]); P.equip(own[(own.indexOf(P.weapon) + d + own.length) % own.length]); };
  P.give = (w, ammo) => { const s = HY.save, W = HY.WEAPONS[w], fresh = !s.weapons[w]; s.weapons[w] = 1; if (W.ammo) s.ammo[w] = min((s.ammo[w] || 0) + (ammo || W.ammo), W.ammo * 6); HY.store(); return fresh; };

  // ---------------------------------------------------------------- taking damage
  P.hurt = (dmg, h = {}) => {
    if (P.dead || P.god || P.safe > 0 || P.guard()) return; const L = HY.LV; if (h.src !== P) dmg *= h.type === 'fall' ? L.fall : h.type === 'car' ? L.carDmg : L.dmg; if (P.hell > 0) dmg *= 0.35; if (h.type === 'blast' && h.src !== P) dmg *= 0.5; if (h.dead) dmg = 1e4; const F = HY.fx, src = h.src;
    if (P.blocking && h.type !== 'fire' && !h.raw && -(h.dx * sin(P.yaw) + h.dz * cos(P.yaw)) > 0.15) { // shield up
      const perfect = P.blockT < (HY.pure ? 0.17 : 0.24); F.sparks(P.x + sin(P.yaw) * 0.6, P.y + 1.25, P.z + cos(P.yaw) * 0.6, perfect ? 26 : 9, perfect ? F.COL.gold : F.COL.FIRE, perfect ? 10 : 6); HY.audio.play(perfect ? 'parry' : 'clang', { vol: perfect ? 1 : 0.6, rate: rand(0.94, 1.08) }); if (perfect) { HY.slowmo(0.3, 0.35); HY.yeah('PARRY!', 14); if (h.B) h.B.parried(h); else if (src && src.stagger) src.stagger(1.3, h.dx, h.dz); return; } dmg *= h.type === 'blast' ? 0.4 : 0.1; P.vx += h.dx * 2; P.vz += h.dz * 2; if (h.type !== 'blast') { P.hp -= dmg; if (P.hp <= 0) P.die(h); return; } }
    if (HY.aura.on && h.type !== 'fall') { HY.aura.soak(dmg, h); const k = (h.knock || 0) * L.knock * 0.3; P.vx += (h.dx || 0) * k; P.vz += (h.dz || 0) * k; return; }
    let a = 0; if (P.armor > 0) { a = min(P.armor, dmg * 0.7); P.armor -= a; dmg -= a; } P.hp -= dmg; P.sinceHit = 0; P.look.flash = 0.8; HY.R.fx.hurt = min(1, HY.R.fx.hurt + dmg * 0.022 + 0.1); HY.emit('hurt', dmg + a, h); F.shake = min(1, F.shake + dmg * 0.012);
    if (h.type !== 'fire') { HY.audio.any('crack', { vol: 0.8, rate: 0.9 }); F.shards(P.x, P.y + 1.2, P.z, 4, (h.dx || 0) * 4, 1, (h.dz || 0) * 4); } if (dmg > 6 && chance(0.5)) HY.audio.play('grunt', { vol: 0.7, gap: 0.5, rate: rand(0.9, 1.1) });
    if (P.hp <= 0) return P.die(h); const k = (h.knock || 0) * (h.src === P ? 1 : L.knock); if (k > 9 && P.st !== 'fling') { P.cancel(); P.fling((h.dx || 0) * k * 0.75, 5 + k * 0.32, (h.dz || 0) * k * 0.75); } else if (k) { P.vx += (h.dx || 0) * k * 0.6; P.vz += (h.dz || 0) * k * 0.6; }
  };
  P.die = (h = {}) => { if (P.dead) return; P.cancel(); P.dead = true; P.hp = 0; P.set('dead'); P.hell = 0; const v = 6; if (!P.car && !P.dragon) { HY.fx.shatter(P.rig, P.look, (h.dx || 0) * v + P.vx * 0.5, 4, (h.dz || 0) * v + P.vz * 0.5, { spread: 5.5 }); HY.audio.any('shatter', { pri: true }); } if (P.car) { P.car.driver = null; P.car = null; } if (P.dragon) HY.dragon.dismiss(); HY.emit('boned', h); };
  P.lava = (dt) => { if (P.dead || P.jetting) { if (!P.dead && P.y < -2) P.y = -2; return; } HY.fx.explode(P.x, -1.5, P.z, 0.7, { clean: true }); HY.audio.play('launch', { vol: 1 }); if (P.god || P.safe > 0) { P.vy = 24; P.y = -1; return; } P.die({ type: 'lava' }); };
  P.landed = (v) => { if (v > 5) HY.audio.play('land', { vol: min(1, v / 16) }); if (v > 7) HY.fx.dust(P.x, P.y, P.z, 5, min(1.6, v / 12)); if (v > 24 && P.hell <= 0) P.hurt((v - 23) * 3.2, { type: 'fall', dx: 0, dz: 0 }); if (v > 16 && !P.dead) { HY.fx.quake(P.x, P.y, P.z, 0.35); HY.fx.ring(P.x, P.y + 0.1, P.z, 3.4, 0.35, [1, 0.7, 0.5], [0, 1, 0], 0.4); } };
  P.cancel = () => { if (P.st === 'emote') HY.emotes.stop(); if (['swing', 'shout', 'snap', 'emote', 'hellin', 'yum', 'drink'].includes(P.st)) P.set('free'); P.blocking = false; P.throwT = -1; };
  P.heal = (n) => { P.hp = min(P.maxHp, P.hp + n); };

  // ---------------------------------------------------------------- shooting
  const aim = [0, 0, 0], muz = [0, 0, 0], dir = [0, 0, 1]; P.aimDir = dir;
  // where the crosshair points; on touch it snaps to the nearest enemy near the centre
  P.findAim = (range) => {
    const c = HY.cam, o = HY.R.cam.position; let dx = c.fx, dy = c.fy, dz = c.fz; const d0 = max(0, (P.x - o.x) * dx + (P.y + 1.4 - o.y) * dy + (P.z - o.z) * dz) + 0.4; P.lock = null;
    const assist = HY.save.opt.assist ? (HY.input.lastTouch ? 0.955 : 0.9988) : 2; let best = 0; for (const f of HY.foes) { if (f.dead || f.st === 'dust') continue; const ax = f.x - o.x, ay = f.y + 1.25 * f.s - o.y, az = f.z - o.z, l = hypot(ax, ay, az); if (l > range + 6 || l < d0) continue; const k = (ax * dx + ay * dy + az * dz) / l; if (k > assist && k - l * 0.0006 > best && HY.world.clear(P.x, P.y + 1.5, P.z, f.x, f.y + 1.25 * f.s, f.z)) { best = k - l * 0.0006; P.lock = f; } }
    if (P.lock) { const f = P.lock; aim[0] = f.x + f.vx * 0.04; aim[1] = f.y + 1.25 * f.s; aim[2] = f.z + f.vz * 0.04; return aim; }
    const h = HY.combat.ray(o.x + dx * d0, o.y + dy * d0, o.z + dz * d0, dx, dy, dz, range, P); aim[0] = h.x; aim[1] = h.y; aim[2] = h.z; P.over = h.kind === 'actor' || h.kind === 'air' ? h.obj : null; return aim;
  };
  const bubbles = () => { // the REALITY STONE got you
    if (P.cd > 0) return; P.cd = 0.09; P.fireT = 0; const a = P.rig.point(J.handR, 0, -0.5, 0.05, muz), c = HY.cam; HY.audio.play('pop', { vol: 0.35, rate: rand(1.4, 2.2) }); for (let i = 0; i < 3; i++) HY.fx.p(a[0], a[1], a[2], c.fx * rand(2, 6) + rand(-1, 1), rand(0.3, 1.6), c.fz * rand(2, 6) + rand(-1, 1), { size: rand(0.1, 0.35), life: rand(0.8, 2), color: pick([[1.4, 1.8, 2.4], [2.2, 1.4, 2.2], [1.6, 2.4, 1.8]]), alpha: 0.7, frame: HY.fx.F.ring, grav: -0.6, drag: 1.2 }); };
  const shoot = (w, dt) => {
    const W = HY.WEAPONS[w], S = HY.save; if (P.bub > 0) { bubbles(); return; } P.fireT = 0; if (W.spin) { P.spinT = min(1, P.spinT + dt / W.spin); HY.sk.spin += dt * 34 * P.spinT; HY.audio.loop('spin', 'spin', { vol: 0.5 * P.spinT, rate: 0.5 + P.spinT * 0.9 }); if (P.spinT < 0.95) return; }
    if (P.cd > 0) return; const free = P.hell > 0; if (!free && !(S.ammo[w] > 0)) { P.cd = 0.3; HY.audio.play('click', { rate: 0.7 }); if (HY.input.hit.fire || chance(0.2)) { HY.emit('dry', w); P.equip(HY.save.weapons.sword ? 'sword' : 'fists'); } return; }
    P.cd = W.rate * (free ? 0.7 : 1); if (!free) S.ammo[w]--; const a = P.findAim(W.range || 160); P.rig.point(J.handR, 0.028, -W.muzzle - 0.072, 0.05, muz); const dm = P.power();
    // do not shoot through a wall the gun is poking into
    if (!HY.world.clear(P.x, P.y + 1.4, P.z, muz[0], muz[1], muz[2])) { muz[0] = P.x; muz[1] = P.y + 1.4; muz[2] = P.z; }
    if (W.kind === 'gun') HY.combat.shoot(P, W, muz[0], muz[1], muz[2], a[0], a[1], a[2], { dmg: dm, spread: P.aiming ? 0.55 : 1, fat: HY.input.lastTouch ? 0.1 : 0.02 });
    else { const dx = a[0] - muz[0], dy = a[1] - muz[1], dz = a[2] - muz[2], l = hypot(dx, dy, dz) || 1, col = W.proj === 'firework' ? pick(HY.fx.PARTY) : null; HY.combat.fire(W.proj, muz[0], muz[1], muz[2], (dx / l) * W.speed, (dy / l) * W.speed, (dz / l) * W.speed, P, { dmg: W.dmg * dm, radius: W.radius, col, life: W.proj === 'firework' ? 2.4 : 5, seek: HY.input.lastTouch ? P.lock : null }); HY.fx.muzzle(muz[0], muz[1], muz[2], dx / l, dy / l, dz / l, W.flash, col || undefined); if (W.proj === 'rocket') HY.fx.smoke(muz[0] - (dx / l) * 1.3, muz[1], muz[2] - (dz / l) * 1.3, 0.8, 0.5); }
    HY.audio.play(W.sfx, { vol: w === 'minigun' ? 0.6 : 0.85, rate: rand(0.94, 1.07), gap: 0.02 }); if (W.proj === 'firework') HY.audio.play('fwUp', { vol: 0.5, rate: rand(0.9, 1.3) }); HY.cam.pitch += W.kick * (P.aiming ? 0.7 : 1); HY.cam.yaw += rand(-0.3, 0.3) * W.kick; HY.fx.shake = min(1, HY.fx.shake + W.shake * 0.5 * HY.save.opt.shake); P.kick = 1; HY.emit('noise', P.x, P.z, 60);
  };

  // ---------------------------------------------------------------- melee
  const melee = () => {
    const W = HY.WEAPONS[P.weapon]; if (!W.moves) return; if (P.st === 'swing' && P.t < P.sw.dur * 0.58) { P.queue = true; return; } if (P.st !== 'free' && P.st !== 'swing') return; P.queue = false; const i = P.comboT > 0 ? P.combo % W.moves.length : 0; P.combo = i + 1; P.comboT = 1.1; let kind = W.moves[i]; if (P.onG === false && P.vy < 4 && W.hold) kind = 6;
    P.set('swing'); P.sw = { kind, dur: W.dur[i] * (P.hell > 0 ? 0.75 : 1), hit: false, i, slam: kind === 6 && !P.onG };
    // turn to the closest enemy in front and lunge at them
    const want = hypot(HY.input.mx, HY.input.my) > 0.2 ? P.wishYaw : HY.cam.yaw; let best = 1e9, T = null; for (const f of HY.foes) { if (f.dead || f.st === 'dust') continue; const dx = f.x - P.x, dz = f.z - P.z, d = hypot(dx, dz); if (d > W.range + 3.6 || abs(f.y - P.y) > 2) continue; const a = abs(wrap(atan2(dx, dz) - want)); if (a > 1.35 && d > 1.6) continue; const s = d + a * 2.4; if (s < best) { best = s; T = f; } } P.sw.T = T; P.sw.yaw = T ? atan2(T.x - P.x, T.z - P.z) : want; HY.audio.play(W.sfx, { rate: rand(0.9, 1.12) * (kind === 6 ? 0.8 : 1), vol: 0.8 });
  };
  const swingUpdate = (dt) => {
    const s = P.sw, W = HY.WEAPONS[P.weapon], u = P.t / s.dur; if (s.T && !s.T.dead && u < 0.42) s.yaw = atan2(s.T.x - P.x, s.T.z - P.z); P.face(s.yaw, 22, dt); const d = s.T ? hypot(s.T.x - P.x, s.T.z - P.z) : 9; const push = u > 0.12 && u < 0.46 ? (s.T ? clamp((d - 1.35) * 7, 0, 13) : 3.2) : 0; P.steer(dt, sin(P.yaw) * push, cos(P.yaw) * push, 90);
    if (P.weapon === 'sparkler') for (let i = 0; i < 2; i++) { const a = P.rig.point(J.handR, 0.028, -0.072, rand(0.3, 1), muz); HY.fx.sparks(a[0], a[1], a[2], 2, pick(HY.fx.PARTY), 4); }
    if (!s.hit && u >= 0.42) { s.hit = true; const dm = P.power(), heavy = s.i === W.dmg.length - 1 || s.kind === 6; const n = HY.combat.melee(P, W.range * (heavy ? 1.15 : 1), heavy ? 1.5 : 1.1, W.dmg[s.i] * dm, W.knock[s.i], { heavy });
      if (n) { HY.audio.play(W.hit === 'punch' ? 'punch' : 'crack' + ((Math.random() * 3) | 0), { rate: rand(0.9, 1.1) }); HY.fx.shake = min(1, HY.fx.shake + (heavy ? 0.42 : 0.2)); HY.hitstop(heavy ? 0.075 : 0.035); if (P.weapon === 'sparkler') { const x = P.x + sin(P.yaw) * 1.8, z = P.z + cos(P.yaw) * 1.8; HY.fx.firework(x, P.y + 1.4, z, null, heavy ? 0.24 : 0.12, 'ball'); if (heavy) HY.audio.play('fwBoom', { vol: 0.6 }); } }
      if (s.kind === 6) { const x = P.x + sin(P.yaw) * 1.7, z = P.z + cos(P.yaw) * 1.7; HY.fx.dust(x, P.y, z, 5, 1.2); HY.fx.ring(x, P.y + 0.1, z, 3, 0.3, [1.6, 0.8, 0.4], [0, 1, 0], 0.5); HY.audio.play('thump', { vol: 0.8 }); if (s.slam) { HY.combat.melee(P, 4.4, 3.2, 40 * dm, 13, { heavy: true }); HY.fx.quake(x, P.y, z, 0.5); } } }
    if (u >= 1) { P.set('free'); if (P.queue) melee(); }
  };

  // ---------------------------------------------------------------- main update
  let wasFire = false;
  P.update = (dt, rdt) => {
    const I = HY.input, c = HY.cam, L = P.look; P.time += dt; P.t += dt; P.cd -= dt; P.fireT += dt; P.comboT -= dt; P.sinceHit += dt; P.safe -= dt; P.hype -= dt; P.flip = max(0, (P.flip || 0) - dt); P.bub = max(0, (P.bub || 0) - dt); P.kick = damp(P.kick || 0, 0, 16, dt); L.flash = max(0, L.flash - dt * 6); HY.R.fx.hurt = max(0, HY.R.fx.hurt - rdt * 1.6);
    { const R = HY.LV.regen; if (P.sinceHit > R[0] && P.hp < R[1] && !P.dead) P.hp = min(R[1], P.hp + R[2] * dt); } // catch your breath, up to a point
    if (P.hell > 0) { P.hell -= rdt; if (P.hell <= 0) HY.powers.hellEnd(); else HY.powers.hellTick(dt); } L.heat = damp(L.heat, P.hell > 0 ? 1.2 : P.baseHeat || 0, 5, dt); if (P.dead) return;
    if (P.car) { HY.vehicles.drive(P.car, I, dt); const k = P.car; P.x = k.x; P.y = k.y; P.z = k.z; P.yaw = k.yaw; P.vx = k.vx; P.vy = k.vy; P.vz = k.vz; if (I.hit.enter) P.exitCar(); if (I.hit.shout) HY.powers.shout(); return; }
    if (P.dragon) return; // steered by dragon.js
    if (P.st === 'held') { if (HY.boss.held) HY.boss.held(dt); else P.set('free'); P.rig.reset(); Po.flail(P.rig, P.time * 1.3); P.pose(dt, 14); return; } // in somebody's fist
    if (P.st === 'cut') { P.steer(dt, 0, 0, 40); P.physics(dt); return P.show(dt, 0); }
    if (P.flip > 0) { I.mx = -I.mx; I.my = -I.my; }
    if (P.st === 'fling') { if (P.tossed && P.t > 0.3 && P.fuel > 5 && !P.onG && I.hit.jump) { P.tossed = 0; P.tq.identity(); P.set('free'); P.jumpHeld = false; P.vy = max(P.vy, 2); HY.audio.play('launch', { vol: 0.8, rate: 1.3 }); HY.yeah('CAUGHT YOURSELF', 12); return; }
      const v = P.tumble(dt); if (P.tossed && v > 5) { const d = P.tossed; P.tossed = 0; if (!P.dead) { P.safe = 0; P.hurt(d, { type: 'toss', src: P.hurtBy && P.hurtBy.f, dx: 0, dz: 0 }); if (!P.dead) P.safe = 0.8; } } if (v > 5) { HY.audio.any('crack', { vol: 0.6 }); if (v > 19 && !HY.boss.cur) P.hurt((v - 17) * 1.4, { type: 'fall' }); if (P.dead) return; } if (P.t > 0.5 && P.onG && P.speed < 2.4) P.set('getup'); P.rig.reset(); Po.flail(P.rig, P.time); P.pose(dt, 12); return; }
    if (P.st === 'getup') { P.settle(dt); P.steer(dt, 0, 0, 30); P.vy = 0; P.y = HY.world.ground(P.x, P.z, P.y + 0.3); P.rig.reset(); Po.idle(P.rig, P.time, 0); if (P.t > 0.42) { P.tq.identity(); P.set('free'); P.safe = max(P.safe, HY.LV.grace); } P.pose(dt, 14); return; }

    if (I.slot) { const w = HY.combat.order.find((k) => HY.WEAPONS[k].slot === I.slot); if (w) P.equip(w); } if (I.wheel) P.cycle(Math.sign(I.wheel)); if (I.hit.weapon) P.cycle(1); const W = HY.WEAPONS[P.weapon], shake = W.kind === 'shake', gun = W.kind !== 'melee' && !shake;
    const m = hypot(I.mx, I.my), fx = sin(c.yaw), fz = cos(c.yaw), wx = fx * I.my - fz * I.mx, wz = fz * I.my + fx * I.mx; if (m > 0.1) P.wishYaw = atan2(wx, wz); else if (P.wishYaw === undefined) P.wishYaw = P.yaw;
    if (P.st === 'emote') { if (m > 0.35 || I.hit.jump || I.hit.fire || I.hit.aim) { HY.emotes.stop(); } else { HY.emotes.update(dt, rdt); P.steer(dt, 0, 0, 40); P.physics(dt); P.pose(dt); P.fuel = min(100, P.fuel + 30 * dt); return; } }
    if (I.hit.enter && P.tryEnter()) return; if (I.hit.shout) HY.powers.shout(); if (I.hit.snap) HY.powers.snap(); if (I.hit.yum) HY.yum.start(); if (P.st === 'yum' || P.st === 'drink') { if (P.st === 'yum') HY.yum.update(dt); else HY.shakes.drinkUpdate(dt); P.physics(dt); if (!P.dead) P.show(dt, 0); return; } if (I.hit.hell) HY.powers.hell(); if (I.hit.dragon) HY.dragon.call(); if (I.hit.emote) HY.emotes.open(); if (I.hit.use) HY.emit('use');

    const busy = P.st !== 'free'; P.aiming = gun && I.hold.aim && !busy; const firing = gun && I.hold.fire && (P.st === 'free' || P.st === 'shout'); P.blocking = !!W.shield && I.hold.aim && !busy && P.onG; P.blockT = P.blocking ? P.blockT + dt : 0; if (P.blocking && P.wasBlock === false) P.blockT = 0; P.wasBlock = P.blocking;
    const faceCam = P.aiming || firing || (gun && P.fireT < 0.35 && !(I.hold.sprint && m > 0.5)) || P.st === 'shout' || P.blocking || (shake && P.throwT >= 0); P.sprinting = I.hold.sprint && m > 0.5 && !faceCam && P.st === 'free' && P.onG;
    let sp = P.blocking ? 3 : P.aiming ? 3.4 : firing ? 5 : P.sprinting ? 11.2 : 6.4; if (P.weapon === 'minigun' && firing) sp = 3.4; if (P.hell > 0) sp *= 1.25; if (P.st === 'shout') sp = 2.4; if (P.st === 'snap' || P.st === 'hellin') sp = 0;
    if (P.st === 'swing') swingUpdate(dt); else { if (I.lastTouch) sp *= m > 0.93 ? 1 : max(0.3, m); const k = min(1, m) || 0; P.steer(dt, m > 0.1 ? (wx / (m || 1)) * sp * (I.lastTouch ? 1 : k) : 0, m > 0.1 ? (wz / (m || 1)) * sp * (I.lastTouch ? 1 : k) : 0, P.onG ? (m > 0.1 ? 62 : 48) * (HY.slickAt(P.x, P.z, P.y) ? 0.2 : 1) : P.jetting ? 26 : 15); if (faceCam) P.face(c.yaw, 20, dt); else if (m > 0.1) P.face(P.wishYaw, P.onG ? 13 : 6, dt); }

    // jump, then hold in the air for the jetpack
    if (I.hit.jump && P.onG && (P.st === 'free' || P.st === 'swing')) { P.vy = P.sprinting ? 9.6 : 8.6; P.onG = false; P.jumpHeld = true; HY.audio.play('jump', { vol: 0.8 }); HY.fx.dust(P.x, P.y, P.z, 3, 0.7); } if (!I.hold.jump) P.jumpHeld = false;
    const jet = I.hold.jump && !P.onG && (!P.jumpHeld || P.vy < 1.5) && P.fuel > 0 && P.st !== 'shout'; if (jet && !P.jetting) { P.fuel -= 3; HY.audio.play('launch', { vol: 0.5, rate: 1.4 }); } P.jetting = jet;
    if (jet) { P.vy = min(P.vy + 52 * dt, 12.5); P.fuel -= (P.hell > 0 ? 6 : 20) * dt; if (m > 0.1) { const v = 19; P.vx += ((wx / m) * v - P.vx) * min(1, 2.6 * dt); P.vz += ((wz / m) * v - P.vz) * min(1, 2.6 * dt); } HY.audio.loop('jet', 'jet', { vol: 0.55, rate: 0.95 + P.vy * 0.02 }); for (const s of [-1, 1]) { P.rig.point(J.torso, s * 0.092, 0.03, -0.235, muz); HY.fx.flame(muz[0], muz[1], muz[2], 0.62, P.vx * 0.3, -7, P.vz * 0.3); HY.fx.flame(muz[0], muz[1] - 0.12, muz[2], 0.5, P.vx * 0.3, -9, P.vz * 0.3, HY.fx.COL.blue); } if (chance(0.3)) HY.fx.smoke(P.x, P.y - 0.4, P.z, 0.5, 0.2); } else P.fuel = min(100, P.fuel + (P.onG ? 42 : 7) * dt);
    P.hasJet = damp(P.hasJet || 0, jet || (!P.onG && P.fuel < 99) ? 1 : 0, 8, dt);

    if (shake) { if (I.hit.fire && P.throwT < 0 && P.st === 'free' && HY.shakes.count()) { P.throwT = 0; P.thrown = false; P.throwing = 'shake'; } else if (I.hit.aim && P.throwT < 0) HY.shakes.drink(); else if (P.throwT < 0) HY.shakes.leave(); }
    else if (gun) { if (firing) shoot(P.weapon, dt); else P.spinT = max(0, P.spinT - dt * 1.6); } else { if (I.hit.fire) melee(); else if (I.hold.fire && P.st === 'free' && P.comboT < 0.75) melee(); P.spinT = 0; }
    if (I.hit.grenade && P.throwT < 0 && P.st === 'free') { if (HY.save.ammo.grenade > 0 || P.hell > 0) { P.throwT = 0; P.thrown = false; P.throwing = 'grenade'; } else HY.audio.play('denied', { vol: 0.6 }); }
    if (P.throwT >= 0) { P.throwT += dt / 0.5; if (P.throwT > 0.52 && !P.thrown && P.throwing === 'shake') { P.thrown = true; HY.shakes.toss(); } else if (P.throwT > 0.52 && !P.thrown) { P.thrown = true; if (P.hell <= 0) HY.save.ammo.grenade--; const a = P.findAim(60), dx = a[0] - P.x, dz = a[2] - P.z, d = clamp(hypot(dx, dz), 4, 34), v = 17, pt = clamp(c.pitch + 0.42, 0.1, 1.2); HY.combat.fire('grenade', P.x + sin(c.yaw) * 0.6, P.y + 1.8, P.z + cos(c.yaw) * 0.6, sin(c.yaw) * v * cos(pt) + P.vx * 0.4, v * sin(pt), cos(c.yaw) * v * cos(pt) + P.vz * 0.4, P, { dmg: 130 * HY.aura.power(), radius: 6.5, fuse: 1.6, grav: HY.GRAV }); HY.audio.play('whoosh', { rate: 0.8 }); } if (P.throwT >= 1) P.throwT = -1; }
    if (P.st === 'shout' || P.st === 'snap' || P.st === 'hellin') HY.powers.update(dt, rdt);
    P.physics(dt); if (P.dead) return; HY.save.stats.time += dt; P.show(dt, m);
  };
  P.show = (dt, m) => {
    const r = P.rig, v = P.speed, W = HY.WEAPONS[P.weapon], shake = W.kind === 'shake', gun = W.kind !== 'melee' && !shake, hold = P.st === 'yum' ? 0 : W.hold, moving = v > 0.5 && P.onG, prev = P.ph; r.reset(); if (moving) P.walkCycle(dt, v);
    if (P.st === 'cut' && P.cutPose) { P.cutPose(r, P.time); P.pose(dt); return; }
    if (!P.onG && (P.air > 0.12 || P.vy > 1)) { if (P.jetting) Po.jet(r, P.time, v / 19, hold); else Po.air(r, P.time, P.vy, hold); } else if (moving) { const back = cos(wrap(atan2(P.vx, P.vz) - P.yaw)) < -0.3; Po.move(r, P.time, back ? -P.ph : P.ph, v, hold); } else Po.idle(r, P.time, hold);
    if (moving && Math.floor(prev / PI) !== Math.floor(P.ph / PI)) { HY.audio.any('step', { vol: v > 7 ? 0.7 : 0.45, rate: rand(0.85, 1.15), gap: 0.05 }); if (v > 9) HY.fx.dust(P.x, P.y, P.z, 1, 0.4); }
    let a = 15; const c = HY.cam;
    if (P.st === 'swing') { const fast = v > 1.5; if (fast) r.keepLegs(); Po.swing(r, min(1, P.t / P.sw.dur), P.sw.kind); if (fast) r.backLegs(); a = 32; }
    else if (P.st === 'shout') { Po.shout(r, P.t); a = 20; } else if (P.st === 'snap') { Po.snap(r, P.t); a = 20; } else if (P.st === 'hellin') { Po.hellyeah(r, P.t); } else if (P.st === 'yum') { HY.yum.pose(r); a = 26; } else if (P.st === 'drink') { Po.drink(r, min(1, P.t / 1.25)); a = 16; }
    else if (P.throwT >= 0) { r.keepLegs(); Po.throwIt(r, P.throwT); r.backLegs(); a = 24; } else if (P.blocking) { r.keepLegs(); Po.block(r, P.time); if (moving) r.backLegs(); }
    else if (gun && (P.aiming || P.fireT < 0.45)) { const l = hypot(c.fx, c.fy, c.fz) || 1; const A = P.fireT < 0.45 && P.lock ? [aim[0] - P.x, aim[1] - P.y - 1.45, aim[2] - P.z] : [c.fx / l, c.fy / l, c.fz / l], q = hypot(A[0], A[1], A[2]) || 1; dir[0] = A[0] / q; dir[1] = A[1] / q; dir[2] = A[2] / q; Po.aim(r, P.time, hold, Math.asin(clamp(dir[1], -1, 1)), P.kick, dir); a = 24; }
    P.look.off = P.st === 'snap' || P.st === 'yum' ? null : W.off || null; P.look.weapon = P.st === 'yum' || (shake && ((P.throwT >= 0.52 && P.throwing === 'shake') || !HY.shakes.count())) ? null : W.model || null;
    const g = P.look.gear, j = g.indexOf('jetpack'); if (P.hasJet > 0.25 && j < 0) g.push('jetpack'); else if (P.hasJet <= 0.25 && j >= 0) g.splice(j, 1); const b = g.indexOf('bracer'); if (P.st === 'snap' && b < 0 && !g.includes('gauntlet')) g.push('bracer'); else if (P.st !== 'snap' && b >= 0) g.splice(b, 1);
    P.pose(dt, a);
  };
  P.render = () => { if (P.dead || HY.cam.near) return; if (P.car) { if (P.car.spec.open) { P.car.seatRider(P); HY.sk.draw(P.rig, P.look, 0); } return; } P.draw(); };

  // ---------------------------------------------------------------- vehicles
  P.tryEnter = () => { const ride = !HY.boss.noRide(); if (ride && HY.dragon.tryMount()) return true; let b = null, bd = 3.1; for (const c of HY.cars) { if (c.gone || c.dead || c.locked) continue; const d = c.dist(P.x, P.y + 0.8, P.z); if (d < bd) { bd = d; b = c; } } if (!b) return false; if (!ride) { HY.boss.deny('No cars in a boss fight. On foot, like a real skeleton.'); return true; } P.enterCar(b); return true; };
  P.enterCar = (c) => {
    P.cancel(); if (c.driver && c.driver !== P) { HY.vehicles.eject(c, true); HY.yeah('CARJACKED!', 10, { money: 25 }); HY.emit('crime', 'jack', c); } else if (c.kindName === 'cop') HY.emit('crime', 'jack', c); c.wake(); c.driver = P; c.ai = null; c.life = 1e9; P.car = c; P.set('car'); P.jetting = false; P.aiming = false; HY.audio.play('crash', { vol: 0.35, rate: 1.7 }); HY.input.vehicle = true; HY.cam.pitch = -0.17; HY.emit('entercar', c); HY.save.stats.jacked = (HY.save.stats.jacked || 0) + 1;
  };
  P.exitCar = (thrown) => {
    const c = P.car; if (!c) return; P.car = null; HY.input.vehicle = false; if (c.driver === P) c.driver = null; c.input = null; const s = sin(c.yaw), k = cos(c.yaw), w = c.spec.hx + 0.75; let ok = false; for (const q of [1, -1]) { const x = c.x + k * w * q, z = c.z - s * w * q; const t = { x, y: c.y, z }; if (!HY.world.push(t, 0.4, 1.8, 0.8)) { P.x = x; P.z = z; ok = true; break; } } if (!ok) { P.x = c.x; P.z = c.z; P.y = c.y + c.spec.h; } P.y = max(P.y, HY.world.ground(P.x, P.z, c.y + 1.2)); P.yaw = c.yaw; P.vx = c.vx; P.vz = c.vz; P.vy = c.vy; P.onG = false; P.air = 0; P.set('free'); P.wishYaw = c.yaw; const v = hypot(c.vx, c.vz); P.safe = 0.35; if (thrown || v > 14) { P.fling(c.vx * 0.9 + k * 3, thrown ? 9 : 4, c.vz * 0.9 - s * 3, 9); if (v > 24 && !thrown) HY.yeah('BAIL OUT!', 12); } HY.emit('exitcar', c);
  };
  P.spawn = (x, z, yaw, y) => { Object.assign(P, { x, z, y: y === undefined ? HY.world.ground(x, z) : y, vx: 0, vy: 0, vz: 0, yaw, hp: P.maxHp, dead: false, fuel: 100, car: null, dragon: null, onG: true, safe: 2.5, hell: 0, hype: 0, throwT: -1, wishYaw: yaw }); P.flip = P.bub = P.tossed = 0; P.tq.identity(); P.set('free'); P.look.dis = 0; HY.cam.reset(yaw); HY.input.vehicle = false; };
  HY.sk.spin = 0;
})();
