// FUS RO DAH, the Snap and HELL YEAH mode.
'use strict';
(() => {
  const HY = window.HY, { rand, chance, pick, clamp, sat } = HY, { sin, cos, hypot, max, min, PI, abs } = Math, P = HY.player;
  const W = (HY.powers = { cdShout: 0, cdSnap: 0, SHOUT: 5, SNAP: 40, flung: null });
  const CUES = [[0.04, 'FUS'], [0.48, 'RO'], [0.93, 'DAH!!!']]; let cue = 0, clip = null, blown = false;
  W.tick = (rdt) => { const k = P.hell > 0 ? 3 : 1; W.cdShout = max(0, W.cdShout - rdt * k); W.cdSnap = max(0, W.cdSnap - rdt * k); if (P.car && W.carT !== undefined) { W.carT += rdt; while (cue < 3 && W.carT >= CUES[cue][0]) HY.hud.shout(CUES[cue][1], cue++); if (!blown && W.carT >= 0.93) { blown = true; dah(); W.carT = undefined; } } };

  W.shout = () => {
    if (W.cdShout > 0) { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); return; } if (!P.car && !['free', 'swing'].includes(P.st)) return; W.cdShout = W.SHOUT; cue = 0; blown = false; clip = HY.audio.clip('fus', { duck: 2.6 }); if (P.car) { W.carT = 0; return; } P.set('shout'); HY.emit('shout');
  };
  const dah = () => {
    const c = HY.cam, F = HY.fx, y0 = P.y + 1.45, dy = clamp(c.fy, -0.35, 0.9), h = hypot(c.fx, c.fz) || 1, k = Math.sqrt(1 - dy * dy), dx = (c.fx / h) * k, dz = (c.fz / h) * k, R = 44, B = [1.1, 1.9, 3.4]; W.dir = [dx, dy, dz];
    for (let i = 0; i < 11; i++) { const d = 1.5 + i * 3.6; F.p(P.x + dx * d, y0 + dy * d, P.z + dz * d, dx * 26, dy * 26, dz * 26, { delay: i * 0.021, size: 0.6 + i * 0.35, size1: 3.4 + i * 1.7, life: 0.42, color: B, alpha: 0.62 - i * 0.035, mode: 1, axis: [dx, dy, dz], frame: F.F.ring, drag: 1.5 }); }
    for (let i = 0, n = F.n(60); i < n; i++) { const s = rand(20, 62); F.p(P.x + dx, y0 + dy, P.z + dz, dx * s + rand(-9, 9), dy * s + rand(-4, 6), dz * s + rand(-9, 9), { size: rand(0.04, 0.12), life: rand(0.25, 0.7), color: B, mode: 2, stretch: 0.05, frame: F.F.spark, drag: 1.2 }); }
    for (let d = 2; d < 34; d += 2.2) { const x = P.x + dx * d, z = P.z + dz * d; HY.later(d * 0.011, () => F.dust(x + rand(-1, 1) * d * 0.12, HY.world.ground(x, z, P.y + 2), z + rand(-1, 1) * d * 0.12, 3, 1 + d * 0.05)); }
    F.shake = 1.1 * HY.save.opt.shake; c.burst = 1; HY.R.fx.flash = 0.22; HY.R.flashCol.setRGB(0.75, 0.9, 1); HY.slowmo(0.28, 0.5); HY.audio.play('thump', { vol: 1, rate: 0.7, pri: true });
    let n = 0; W.flung = { t: 0, list: [], best: 0, max: 0 }; const inCone = (x, y, z, wide) => { const ax = x - P.x, ay = y - y0, az = z - P.z, d = hypot(ax, ay, az); if (d > R) return -1; if (d < 2.6) return d; return (ax * dx + ay * dy + az * dz) / d > wide ? d : -1; };
    for (const f of HY.foes) { if (f.dead || f.st === 'dust') continue; const d = inCone(f.x, f.y + 1, f.z, 0.78); if (d < 0) continue; const q = 1 - d / R, v = (16 + 34 * q) / (f.s > 1.3 ? 1.9 : 1); f.hurt(30 + 25 * q, { dx, dy: 0.5, dz, knock: 0, src: P, type: 'shout', x: f.x, y: f.y + 1, z: f.z }); if (!f.dead) f.fling(dx * v + rand(-3, 3), dy * v + 8 + 9 * q, dz * v + rand(-3, 3), 11); f.shouted = true; W.flung.list.push(f); n++; }
    for (const k2 of HY.cars) { if (k2.gone || k2 === P.car) continue; const d = inCone(k2.x, k2.y + 0.7, k2.z, 0.76); if (d < 0) continue; const q = 1 - d / R, v = (13 + 25 * q) / max(0.8, k2.spec.mass); k2.wake(); if (k2.driver && k2.driver !== P && chance(0.6)) HY.vehicles.eject(k2, true); k2.vx += dx * v; k2.vy += dy * v + 5 + 6 * q; k2.vz += dz * v; k2.wx += rand(-5, 5) * q; k2.wy += rand(-3, 3) * q; k2.wz += rand(-5, 5) * q; k2.hurt(25 + 30 * q, P); n++; }
    HY.props.each(P.x + dx * 11, P.z + dz * 11, 14, (p) => { const d = inCone(p.x, p.y + 0.6, p.z, 0.8); if (d < 0 || d > 22 || p.type === 'deadtree') return; HY.props.smash(p, dx * rand(14, 26), rand(5, 10), dz * rand(14, 26), P); });
    for (const s of HY.combat.shots) if (s.src !== P && inCone(s.x, s.y, s.z, 0.6) > 0) { const v = hypot(s.vx, s.vy, s.vz) * 1.4; s.vx = dx * v; s.vy = dy * v; s.vz = dz * v; s.src = P; s.t = 0; HY.yeah('RETURN TO SENDER', 25); } if (HY.city.air) for (const a of HY.city.air) if (!a.dead && inCone(a.x, a.y, a.z, 0.84) > 0) { a.hurt(130, P); a.vx = (a.vx || 0) + dx * 18; a.vz = (a.vz || 0) + dz * 18; }
    if (n) HY.yeah(n > 7 ? 'MASS YEET' : n > 3 ? 'FUS RO STRIKE!' : 'FUS RO DAH', 6 + n * 5, { money: n * 20 }); HY.emit('dah', n); if (P.car) P.car.vy += 2;
  };
  // measure how far the victims fly
  HY.on('foelanded', (f, d) => { if (!f.shouted) return; f.shouted = false; const m = Math.round(d); if (m >= 18 && W.flung && m > W.flung.max) { W.flung.max = m; HY.save.stats.fling = max(HY.save.stats.fling, m); HY.yeah(`${m} M FLING`, 8 + m * 0.4, { money: m * 2, x: f.x, y: f.y + 2, z: f.z }); HY.emit('fling', m); } });

  W.snap = () => { if (W.cdSnap > 0) { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); HY.hud.hint(`The Snap needs ${Math.ceil(W.cdSnap)}s to recharge`); return; } if (P.st !== 'free' || !P.onG) return; P.set('snap'); W.snapped = false; W.cdSnap = W.SNAP * (HY.save.done.tibia ? 0.5 : 1); HY.audio.duck(5); HY.hud.caption('You should have gone for the skull.', 2);
    const y = P.yaw; HY.cam.play(1.5, (t, a, u) => { const g = y + 0.5 + t * 0.12, d = 2.1 - t * 0.25; a.x = P.x + sin(g) * d; a.y = P.y + 1.6; a.z = P.z + cos(g) * d; a.tx = P.x + cos(y) * 0.25; a.ty = P.y + 1.62; a.tz = P.z - sin(y) * 0.25; a.fov = 44; }, { blend: 0.22, id: 'snap' }); };
  const QUOTES = ["Mr. Bones... I don't feel so good...", 'Not like this...', "I can't feel my femurs...", 'Tell my ribs... I loved them...', 'Dust to dust...', "I don't want to go..."];
  const doSnap = () => {
    HY.audio.play('snap', { vol: 1.2, pri: true, slow: false }); HY.R.flashCol.setRGB(1, 1, 1); HY.R.fx.flash = HY.save.opt.flash ? 0.95 : 0.4; HY.slowmo(0.22, 1.2); HY.fx.shake = 0.7; const a = P.rig.point(6, 0, -0.1, 0.03, [0, 0, 0]); for (const c of HY.fx.PARTY.slice(0, 6)) HY.fx.sparks(a[0], a[1], a[2], 6, c, 5); HY.fx.ring(P.x, P.y + 1, P.z, 60, 1.4, HY.fx.COL.gold, [0, 1, 0], 0.5);
    const list = HY.foes.filter((f) => !f.dead && f.st !== 'dust' && !f.boss && hypot(f.x - P.x, f.z - P.z) < 130).sort(() => Math.random() - 0.5), n = Math.ceil(list.length / 2), gone = list.slice(0, n).sort((p, q) => HY.dist2(p.x, p.z, P.x, P.z) - HY.dist2(q.x, q.z, P.x, P.z)); for (const b of HY.foes) if (b.boss && !b.dead) b.hurt(b.maxHp * 0.12, { src: P, type: 'snap', dx: 0, dz: 0 });
    gone.forEach((f, i) => { HY.later(0.25 + i * 0.12 + rand(0.3), () => f.dust && f.dust(P)); if (i < 3) HY.later(0.5 + i * 0.9, () => HY.hud.say(f, i ? pick(QUOTES) : QUOTES[0], 2.6)); }); HY.save.stats.snaps++; HY.audio.play('dust', { delay: 0.8, vol: 1 });
    HY.later(1.5, () => { HY.hud.caption(n ? 'Perfectly balanced. As all bones should be.' : 'Nobody around to dust. Awkward.', 3.2); if (n) HY.yeah(`${n} DUSTED`, 10 + n * 6, { money: n * 40 }); HY.emit('snapped', n); });
  };

  W.hell = () => { if (HY.style.meter < 100 || P.hell > 0 || !['free', 'swing'].includes(P.st)) { if (P.hell <= 0) HY.hud.hint('Do epic things to fill the HELL YEAH meter'); HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); return; } P.set('hellin'); P.safe = 2; HY.audio.play('yeah', { vol: 1.35, pri: true, slow: false }); HY.audio.duck(1.8); W.boomed = false; HY.slowmo(0.35, 1.3); const y = P.yaw; HY.cam.play(1.75, (t, a) => { const g = y + 0.75 - t * 0.7, d = 2.7 + t * 0.9; a.x = P.x + sin(g) * d; a.y = P.y + 0.75; a.z = P.z + cos(g) * d; a.tx = P.x; a.ty = P.y + 1.55; a.tz = P.z; a.fov = 58; }, { blend: 0.2, id: 'hell' }); };
  W.hellTick = (dt) => { const r = P.rig, F = HY.fx, q = [0, 0, 0]; if (!P.car && !P.dragon) { for (let i = 0; i < (HY.R.q.parts < 1000 ? 1 : 3); i++) { r.point(2, rand(-0.08, 0.08), rand(0.05, 0.15), rand(-0.12, 0.06), q); F.flame(q[0], q[1], q[2], 0.62, P.vx * 0.55, 2.4, P.vz * 0.55); } for (const j of [6, 9]) if (chance(0.5)) { r.point(j, 0, -0.08, 0, q); F.flame(q[0], q[1], q[2], 0.4, P.vx * 0.5, 1.8, P.vz * 0.5); } } else if (P.car) F.flame(P.car.x + rand(-0.8, 0.8), P.car.y + 1.3, P.car.z + rand(-0.8, 0.8), 1.6, P.vx * 0.7, 2, P.vz * 0.7); P.heal(7 * dt); HY.style.meter = max(0, (P.hell / 14) * 100); };
  W.hellEnd = () => { P.hell = 0; HY.style.meter = 0; HY.emit('hellend'); };
  W.update = (dt, rdt) => {
    if (P.st === 'shout') { while (cue < 3 && P.t >= CUES[cue][0]) HY.hud.shout(CUES[cue][1], cue++); if (P.t < 0.93) { const a = P.rig.point(2, 0, -0.1, 0.13, [0, 0, 0]); if (chance(0.7)) HY.fx.p(a[0] + rand(-1, 1), a[1] + rand(-0.8, 0.8), a[2] + rand(-1, 1), 0, 0, 0, { size: 0.12, size1: 0.02, life: 0.3, color: [0.9, 1.6, 3], frame: HY.fx.F.glow }); } if (!blown && P.t >= 0.93) { blown = true; dah(); } if (P.t > 1.85) P.set('free'); }
    else if (P.st === 'snap') { if (!W.snapped && P.t >= 0.9) { W.snapped = true; doSnap(); } if (P.t > 1.9) P.set('free'); }
    else if (P.st === 'hellin') { if (!W.boomed && P.t > 0.22) { W.boomed = true; P.hell = 14; HY.hud.big('HELL YEAH!!!', 'top'); HY.fx.eruption(P.x, P.y, P.z, 3.8, sin(P.yaw + 0.3), cos(P.yaw + 0.3)); HY.audio.play('boom', { vol: 0.9, pri: true, slow: false }); HY.fx.shake = 1; HY.R.flashCol.setRGB(1, 0.5, 0.1); HY.R.fx.flash = 0.35; HY.combat.melee(P, 8, 3.2, 45, 17, { heavy: true }); HY.emit('hellstart'); } if (P.t > 0.75) P.set('free'); }
  };
})();
