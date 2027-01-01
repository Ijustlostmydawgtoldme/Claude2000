// Weapons, hit detection, projectiles and explosions - shared by the player and everyone who hates them.
'use strict';
(() => {
  const HY = window.HY, { clamp, rand, chance, pick, sat } = HY, { sin, cos, sqrt, abs, max, min, hypot, atan2, PI } = Math;
  const K = (HY.combat = {}), COL = () => HY.fx.COL;
  const W = (HY.WEAPONS = {
    fists: { name: 'BONE FISTS', slot: 1, kind: 'melee', hold: 0, dmg: [20, 20, 42], range: 1.95, dur: [0.34, 0.34, 0.5], moves: [0, 1, 2], knock: [3, 3, 9], sfx: 'whoosh', hit: 'punch' },
    sword: { name: 'SWORD & SHIELD', slot: 2, kind: 'melee', hold: 2, off: 'shield', model: 'sword', dmg: [34, 36, 75], range: 2.75, dur: [0.42, 0.4, 0.58], moves: [3, 4, 6], knock: [4, 4, 12], sfx: 'slash', hit: 'crack', shield: true },
    shotgun: { name: 'BOOMSTICK', slot: 3, kind: 'gun', hold: 3, model: 'shotgun', rate: 0.7, pellets: 9, spread: 0.055, dmg: 13, range: 48, knock: 8, sfx: 'shotgun', kick: 0.05, shake: 0.32, price: 800, ammo: 24, pack: 120, muzzle: 0.6, flash: 1.5 },
    rifle: { name: 'AK-BONE', slot: 4, kind: 'gun', hold: 3, model: 'rifle', rate: 0.098, pellets: 1, spread: 0.016, dmg: 19, range: 140, knock: 1.4, sfx: 'rifle', kick: 0.012, shake: 0.09, price: 2500, ammo: 180, pack: 250, muzzle: 0.6, flash: 0.9 },
    minigun: { name: 'RIBCAGE RIPPER', slot: 5, kind: 'gun', hold: 4, model: 'minigun', rate: 0.042, pellets: 1, spread: 0.034, dmg: 17, range: 130, knock: 1.6, sfx: 'minigun', kick: 0.007, shake: 0.1, price: 9000, ammo: 600, pack: 700, muzzle: 0.85, flash: 1.1, spin: 0.4 },
    launcher: { name: 'HELLRAISER', slot: 6, kind: 'proj', hold: 5, model: 'launcher', rate: 1.0, proj: 'rocket', speed: 52, dmg: 160, radius: 7.5, sfx: 'launch', kick: 0.07, shake: 0.4, price: 12000, ammo: 12, pack: 900, muzzle: 0.7, flash: 1.6 },
    fireworkGun: { name: 'FIREWORK CANNON', slot: 7, kind: 'proj', hold: 3, model: 'fireworkGun', rate: 0.3, proj: 'firework', speed: 40, dmg: 85, radius: 6.5, sfx: 'pop', kick: 0.03, shake: 0.2, price: 4000, ammo: 60, pack: 400, muzzle: 0.5, flash: 1.2, nye: true, party: true },
    sparkler: { name: 'SPARKLER SWORD', slot: 8, kind: 'melee', hold: 1, model: 'sparkler', dmg: [44, 46, 95], range: 2.9, dur: [0.36, 0.34, 0.52], moves: [3, 4, 6], knock: [6, 6, 15], sfx: 'slash', hit: 'crack', nye: true, party: true, price: 3000, ammo: 0 },
    champagne: { name: 'CHAMPAGNE SHOTGUN', slot: 9, kind: 'gun', hold: 3, model: 'champagne', rate: 0.52, pellets: 8, spread: 0.07, dmg: 17, range: 40, knock: 15, sfx: 'pop', kick: 0.06, shake: 0.3, price: 3500, ammo: 48, pack: 300, muzzle: 0.32, flash: 0.8, nye: true, party: true, cork: true },
    shake: { name: 'MILKSHAKE', slot: 10, kind: 'shake', hold: 6, model: 'shake', range: 70 },
    clap: { name: 'CLAP OF HELL', slot: 11, kind: 'melee', hold: 0, icon: 'catPaw', dmg: [30, 32, 60], range: 2.5, dur: [0.42, 0.4, 0.62], moves: [8, 8, 9], knock: [4, 4, 12], sfx: 'whoosh', hit: 'punch' }, // see hellfire.js
    hellfire: { name: 'HELLFIRE', slot: 12, kind: 'fire', hold: 0, icon: 'skull', range: 90 },
  });
  K.order = Object.keys(W).sort((a, b) => W[a].slot - W[b].slot);
  HY.foes = []; HY.cars = [];

  // ---------------------------------------------------------------- ray against everything alive
  const H = (K.h = { t: 0, x: 0, y: 0, z: 0, kind: '', obj: null, head: false, nx: 0, ny: 1, nz: 0 });
  const rayActor = (a, ox, oy, oz, dx, dy, dz, maxT, fat = 0) => { const r = 0.4 * a.s + fat, px = ox - a.x, pz = oz - a.z, A = dx * dx + dz * dz; if (A < 1e-6) return -1; const B = px * dx + pz * dz, C = px * px + pz * pz - r * r, D = B * B - A * C; if (D < 0) return -1; let t = (-B - sqrt(D)) / A; if (t < 0) { if (C > 0) return -1; t = 0; } if (t > maxT) return -1; const y = oy + dy * t; return y > a.y - 0.05 && y < a.y + 2.02 * a.s ? t : -1; };
  K.ray = (ox, oy, oz, dx, dy, dz, range, src, fat = 0) => {
    let best = HY.world.ray(ox, oy, oz, dx, dy, dz, range); H.kind = best < range ? 'world' : ''; H.obj = HY.world.r.box; H.nx = HY.world.r.nx; H.ny = HY.world.r.ny; H.nz = HY.world.r.nz; H.head = false;
    const test = (a) => { if (a.dead || a === src || a.st === 'dust' || (a.friendly && src && (src === HY.player || src.friendly))) return; const t = rayActor(a, ox, oy, oz, dx, dy, dz, best, fat); if (t >= 0 && t < best) { best = t; H.kind = 'actor'; H.obj = a; H.head = oy + dy * t > a.y + 1.6 * a.s; } };
    const Q = HY.player, all = src === Q || !src || src.friendly; if (all || src.prey) for (const f of HY.foes) if (all || f.friendly) test(f); if (src !== Q && !(src && src.friendly) && (Q.canBeHit() || (Q.god && HY.sandbox.on && !Q.dead && !Q.car && !Q.dragon))) test(Q);
    for (const c of HY.cars) { if (c === (src && src.car) || c.gone) continue; const t = c.ray(ox, oy, oz, dx, dy, dz, best); if (t >= 0 && t < best) { best = t; H.kind = 'car'; H.obj = c; } }
    const X = HY.city.air; if (X) for (const a of X) { if (a.dead || a === src) continue; const px = a.x - ox, py = a.y - oy, pz = a.z - oz, q = px * dx + py * dy + pz * dz; if (q < 0 || q > best) continue; const d2 = px * px + py * py + pz * pz - q * q; if (d2 < a.rad * a.rad) { best = q - sqrt(a.rad * a.rad - d2); H.kind = 'air'; H.obj = a; } }
    if (range > 3) { const mx = ox + dx * min(best, 60) * 0.5, mz = oz + dz * min(best, 60) * 0.5; HY.props.each(mx, mz, min(best, 60) * 0.5 + 1, (p) => { if (p.type === 'lamp' || p.type === 'deadtree') return; const t = rayActor({ x: p.x, y: p.y, z: p.z, s: 1 }, ox, oy, oz, dx, dy, dz, best); if (t >= 0 && t < best && oy + dy * t < p.y + p.info.h * p.s) { best = t; H.kind = 'prop'; H.obj = p; } }); }
    H.t = best; H.x = ox + dx * best; H.y = oy + dy * best; H.z = oz + dz * best; return H;
  };
  K.impact = (h, dmg, dx, dy, dz, src, o = {}) => {
    const F = HY.fx;
    if (h.kind === 'actor') { const a = h.obj, k = h.head ? 2.2 : 1; if (a === HY.player && a.god && HY.sandbox.on) { F.sparks(h.x, h.y, h.z, 5, COL().gold, 6, -dx, 0.3, -dz); if (chance(0.5)) HY.audio.any('clack', { x: h.x, y: h.y, z: h.z, vol: 0.6 }); return; } a.hurt(dmg * k, { dx, dy, dz, knock: o.knock || 1, src, head: h.head, x: h.x, y: h.y, z: h.z, type: o.type || 'bullet' }); F.shards(h.x, h.y, h.z, h.head ? 8 : 4, dx * 5, 1.5, dz * 5); }
    else if (h.kind === 'car') { h.obj.hurt(dmg * 0.55, src); F.sparks(h.x, h.y, h.z, 5, COL().gold, 6, -dx, 0.3, -dz); if (chance(0.4)) HY.audio.any('clack', { x: h.x, y: h.y, z: h.z, vol: 0.6 }); }
    else if (h.kind === 'air') { h.obj.hurt(dmg, src); F.sparks(h.x, h.y, h.z, 5, COL().gold, 6); }
    else if (h.kind === 'prop') { HY.props.hurt(h.obj, dmg, dx * 6, 3, dz * 6, src); F.sparks(h.x, h.y, h.z, 3); }
    else if (h.kind === 'world') { F.sparks(h.x + h.nx * 0.03, h.y + h.ny * 0.03, h.z + h.nz * 0.03, 4, COL().FIRE, 4, h.nx, h.ny, h.nz); F.dust(h.x, h.y, h.z, 1, 0.45); if (chance(0.25)) HY.audio.any('clack', { x: h.x, y: h.y, z: h.z, vol: 0.35 }); }
  };
  // fire a hitscan weapon from a muzzle toward an aim point
  K.shoot = (src, w, mx, my, mz, ax, ay, az, o = {}) => {
    const dx = ax - mx, dy = ay - my, dz = az - mz, l = hypot(dx, dy, dz) || 1, n = w.pellets || 1, sp = (w.spread || 0) * (o.spread === undefined ? 1 : o.spread), F = HY.fx; const col = w.party ? pick(F.PARTY) : o.col || COL().FIRE;
    for (let i = 0; i < n; i++) { let ex = dx / l + rand(-sp, sp), ey = dy / l + rand(-sp, sp), ez = dz / l + rand(-sp, sp); const m = 1 / hypot(ex, ey, ez); ex *= m; ey *= m; ez *= m; const h = K.ray(mx, my, mz, ex, ey, ez, w.range, src, o.fat || 0); if (n < 3 || i % 2 === 0) F.tracer(mx, my, mz, h.x, h.y, h.z, w.party ? pick(F.PARTY) : col, n > 1 ? 0.03 : 0.05); const fall = n > 1 ? clamp(1.25 - h.t / w.range, 0.25, 1) : 1; K.impact(h, w.dmg * fall * (o.dmg || 1), ex, ey, ez, src, { knock: w.knock * fall, type: w.cork ? 'cork' : 'bullet' }); if (w.party && h.kind) F.confetti(h.x, h.y, h.z, 3, 3); }
    F.muzzle(mx, my, mz, dx / l, dy / l, dz / l, w.flash || 1, col); if (chance(n > 1 ? 1 : 0.35)) HY.sky.light(mx, my + 0.3, mz, 0xffa040, 13 * (w.flash || 1), 0.07, 14);
  };
  // sweep an arc in front of an attacker
  K.melee = (src, range, arc, dmg, knock, o = {}) => {
    if (src === HY.player && src.s > 1) range *= src.s;
    const fx = sin(src.yaw), fz = cos(src.yaw); let hits = 0; const list = src === HY.player || src.friendly ? HY.foes : src.prey ? [src.prey, HY.player] : [HY.player];
    for (const a of list) { if (a.dead || a === src || a.st === 'dust' || (a === HY.player && !a.canBeHit())) continue; const dx = a.x - src.x, dz = a.z - src.z, d = hypot(dx, dz); if (d > range + a.r || abs(a.y - src.y) > 2.2 * (src === HY.player ? max(1, src.s) : src.s)) continue; if (d > 0.5 && (dx * fx + dz * fz) / d < cos(arc)) continue; if (d > 1.6 && !src.thru && !HY.world.clear(src.x, src.y + 1.1, src.z, a.x, a.y + 1.1, a.z)) continue; const nx = d > 0.1 ? dx / d : fx, nz = d > 0.1 ? dz / d : fz; a.hurt(dmg, { dx: nx, dy: 0.35, dz: nz, knock, src, x: a.x - nx * 0.25, y: a.y + 1.2 * a.s, z: a.z - nz * 0.25, type: o.type || 'melee', heavy: o.heavy }); hits++; }
    if (src === HY.player) { for (const c of HY.cars) { if (c.gone) continue; const d = c.dist(src.x + fx * range * 0.6, src.y + 1, src.z + fz * range * 0.6); if (d < 0.9 * max(1, src.s)) { c.hurt(dmg * 0.8, src); c.shove(src.x + fx * range * 0.6, src.z + fz * range * 0.6, fx * knock * 60, fz * knock * 60); HY.fx.sparks(src.x + fx * 1.4, src.y + 1, src.z + fz * 1.4, 8, COL().gold, 6); hits++; } } HY.props.each(src.x + fx * range * 0.55, src.z + fz * range * 0.55, range * 0.6, (p) => { HY.props.hurt(p, dmg, fx * (4 + knock), 3, fz * (4 + knock), src); hits++; }); }
    return hits;
  };
  // explosion: falls off with distance, throws everything
  K.blast = (x, y, z, radius, dmg, src, o = {}) => {
    if (src === HY.player) { radius *= HY.might.boom() * Math.sqrt(max(1, HY.player.s)); dmg *= HY.might.boom(); }
    const F = HY.fx; if (!o.silent) { if (o.party) { F.firework(x, y, z, o.col, radius / 13); F.explode(x, y, z, radius / 11, { color: o.col, color1: [0.6, 0.2, 0.4], clean: true }); HY.audio.play('fwBoom', { x, y, z, vol: 1.1, rate: rand(0.9, 1.15), ref: 26 }); } else { F.explode(x, y, z, radius / 7); HY.audio.play('boom', { x, y, z, vol: 1.3, rate: rand(0.86, 1.1), ref: 30, pri: true }); } }
    let kills = 0; for (const a of [...HY.foes, HY.player]) { if (a.dead || a.st === 'dust' || (a === src && o.noSelf) || (a === HY.player && !a.canBeHit())) continue; if (o.team && a !== HY.player && src !== HY.player) { /* foes hurt each other too: more chaos */ } const dx = a.x - x, dy = a.y + 0.9 * a.s - y, dz = a.z - z, d = hypot(dx, dy, dz); if (d > radius + a.r) continue; const k = 1 - d / (radius + a.r), l = d || 1, before = a.dead; const mine = a === src ? 0.18 : 1; a.hurt(dmg * (0.25 + 0.75 * k) * mine, { dx: dx / l, dy: 0.75, dz: dz / l, knock: (9 + 17 * k) * (o.push || 1), src, x: a.x, y: a.y + 1, z: a.z, type: 'blast', heavy: true }); if (!before && a.dead) kills++; }
    for (const c of HY.cars) { if (c.gone) continue; const dx = c.x - x, dy = c.y - y, dz = c.z - z, d = hypot(dx, dy, dz); if (d > radius + 2.2) continue; const k = 1 - d / (radius + 2.2), l = d || 1; c.hurt(dmg * k * 1.15, src); c.wake(); const f = (k * 13 * (o.push || 1)) / max(0.6, c.spec.mass); c.vx += (dx / l) * f; c.vy += k * 7.5 / max(0.6, c.spec.mass); c.vz += (dz / l) * f; c.wx += rand(-2, 2) * k; c.wz += rand(-2, 2) * k; }
    HY.props.each(x, z, radius * 0.8, (p) => { const dx = p.x - x, dz = p.z - z, d = hypot(dx, dz) || 1; if (p.type === 'deadtree' && d > radius * 0.5) return; HY.props.hurt(p, dmg, (dx / d) * 11, 8, (dz / d) * 11, src); });
    if (HY.city.air) for (const a of HY.city.air) { const d = hypot(a.x - x, a.y - y, a.z - z); if (!a.dead && d < radius + a.rad) a.hurt(dmg * (1 - (d / (radius + a.rad)) * 0.6), src); }
    HY.emit('blast', x, y, z, radius, src, kills); return kills;
  };
  HY.on('smash', (p, vx, vy, vz, by) => { // broken street furniture becomes debris
    const m = p.m; HY.fx.bone(p.type, m, vx * rand(0.7, 1.1), Math.max(2, vy), vz * rand(0.7, 1.1), { r: 0.22, life: 6, tint: p.tint, spin: 5 }); HY.fx.dust(p.x, p.y + 0.4, p.z, 3); if (p.type === 'lamp') { HY.fx.sparks(p.x, p.y + 4.5, p.z, 14, HY.fx.COL.gold, 6); HY.audio.play('glass', { x: p.x, y: p.y, z: p.z, vol: 0.7 }); } HY.audio.play(p.type === 'trash' || p.type === 'lamp' ? 'crash' : 'crack0', { x: p.x, y: p.y, z: p.z, vol: 0.6 });
    if (p.info.boom) { const o = { x: p.x, y: p.y + 0.6, z: p.z }; HY.later(0.05 + Math.random() * 0.18, () => K.blast(o.x, o.y, o.z, 7, 110, by)); }
    if (p.type === 'hydrant') HY.geysers.push({ x: p.x, y: p.y, z: p.z, t: 0 }); if (p.info.loot) HY.drops.loot(p.x, p.y, p.z); if (by === HY.player || (by && by === HY.player.car)) HY.emit('vandal', p);
  });
  HY.geysers = []; HY.geyserUpdate = (dt) => { for (let i = HY.geysers.length - 1; i >= 0; i--) { const g = HY.geysers[i]; g.t += dt; for (let k = 0; k < 2; k++) HY.fx.flame(g.x, g.y + 0.3, g.z, 1.7, 0, 9, 0); const P = HY.player; if (HY.dist2(P.x, P.z, g.x, g.z) < 1.2 && P.y < g.y + 4 && !P.car && P.canBeHit()) { P.vy = 16; P.onG = false; P.hurt(6, { dx: 0, dy: 1, dz: 0, knock: 0, type: 'fire' }); } if (g.t > 9) HY.geysers.splice(i, 1); } };

  // ---------------------------------------------------------------- projectiles
  const shots = (K.shots = []), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), v0 = new THREE.Vector3(0, 0, 1), v1 = new THREE.Vector3(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), el = new Float32Array(16);
  K.fire = (kind, x, y, z, vx, vy, vz, src, o = {}) => { const s = { kind, x, y, z, vx, vy, vz, src, t: 0, dead: false, dmg: o.dmg || 100, radius: o.radius || 6, fuse: o.fuse || 0, col: o.col || null, spin: rand(6), seek: o.seek || null, grav: o.grav || 0, life: o.life || 6, scale: o.scale || 1 }; shots.push(s); return s; };
  K.update = (dt) => {
    const F = HY.fx; for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t += dt; let boom = false; if (s.seek && !s.seek.dead) { const a = s.seek, dx = a.x - s.x, dy = a.y + 1 - s.y, dz = a.z - s.z, l = hypot(dx, dy, dz) || 1, sp = hypot(s.vx, s.vy, s.vz), k = min(1, 3.4 * dt); s.vx += ((dx / l) * sp - s.vx) * k; s.vy += ((dy / l) * sp - s.vy) * k; s.vz += ((dz / l) * sp - s.vz) * k; }
      s.vy -= s.grav * dt; const sp = hypot(s.vx, s.vy, s.vz) || 1e-3, d = sp * dt;
      if (s.kind === 'grenade') { // bounces
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const g = HY.world.ground(s.x, s.z, s.y + 0.3, 0.3) + 0.12; if (s.y < g) { s.y = g; if (s.vy < -2) HY.audio.any('clack', { x: s.x, y: s.y, z: s.z }); s.vy = -s.vy * 0.42; s.vx *= 0.7; s.vz *= 0.7; } if (HY.world.push(s, 0.14, 0.2, 0.05)) { const n = HY.world.n, k = s.vx * n.x + s.vz * n.z; if (k < 0) { s.vx -= 1.6 * k * n.x; s.vz -= 1.6 * k * n.z; } } if (s.t > s.fuse) boom = true; else { s.spin += dt * sp; F.flame(s.x, s.y + 0.14, s.z, 0.3); }
        for (const f of HY.foes) if (!f.dead && s.src === HY.player && HY.dist2(f.x, f.z, s.x, s.z) < 0.6 && abs(f.y + 1 - s.y) < 1.2) boom = true;
      } else {
        const h = K.ray(s.x, s.y, s.z, s.vx / sp, s.vy / sp, s.vz / sp, d + 0.1, s.src, 0.15); if (h.kind) { boom = true; s.x = h.x; s.y = h.y; s.z = h.z; } else { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t > s.life) boom = true; }
        const bx = s.vx / sp, by = s.vy / sp, bz = s.vz / sp; if (s.kind === 'firework') { for (let k = 0; k < 2; k++) F.p(s.x - bx * 0.3, s.y - by * 0.3, s.z - bz * 0.3, -bx * 4 + rand(-2, 2), -by * 4 + rand(-2, 2), -bz * 4 + rand(-2, 2), { size: 0.16, size1: 0.02, life: rand(0.25, 0.6), color: s.col || pick(F.PARTY), frame: F.F.star, grav: 4 }); } else if (s.kind === 'fireball') { F.flame(s.x, s.y, s.z, 1.5 * s.scale, 0, 0.6, 0); F.flame(s.x, s.y, s.z, 1.1 * s.scale, 0, 0.6, 0); } else { F.flame(s.x - bx * 0.35, s.y - by * 0.35, s.z - bz * 0.35, 0.7, -bx * 5, -by * 5, -bz * 5); if (chance(0.6)) F.smoke(s.x - bx * 0.5, s.y - by * 0.5, s.z - bz * 0.5, 0.45, 0.32); }
        HY.audio.loop('proj' + (i % 3), 'jet', { x: s.x, y: s.y, z: s.z, vol: 0.4, rate: s.kind === 'firework' ? 1.6 : 1.1 });
        // near miss: a bit of slow motion for free drama
        if (s.src !== HY.player && !s.miss && HY.player.canBeHit() && hypot(s.x - HY.player.x, s.y - HY.player.y - 1, s.z - HY.player.z) < 2.3 && !boom) { s.miss = true; HY.yeah('CLOSE CALL', 6, { quiet: true }); }
      }
      if (boom) { shots.splice(i, 1); const X = s.x - (s.vx / sp) * 0.25, Y = s.y - (s.vy / sp) * 0.25, Z = s.z - (s.vz / sp) * 0.25; if (s.kind === 'cork') continue; K.blast(X, Y, Z, s.radius, s.dmg, s.src, { party: s.kind === 'firework', col: s.col, push: s.kind === 'firework' ? 1.2 : 1 }); continue; }
      v1.set(s.vx / sp, s.vy / sp, s.vz / sp); if (s.kind === 'grenade') { q.setFromAxisAngle(p3.set(1, 0.3, 0).normalize(), s.spin * 2); mt.compose(p3.set(s.x, s.y, s.z), q, s3.setScalar(0.85)); mt.toArray(el); HY.sk.part('skull', el, [1.2, 1, 0.9], { heat: 1 }); HY.sk.eyes(el, [1, 0.3, 0.05], 2, 1); } else if (s.kind !== 'fireball') { q.setFromUnitVectors(v0, v1); mt.compose(p3.set(s.x, s.y, s.z), q, s3.setScalar(s.scale * (s.kind === 'firework' ? 0.8 : 1.15))); mt.toArray(el); const c = s.kind === 'firework' && s.col ? s.col : [3, 0.5, 0.3]; HY.sk.part('missile', el, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]); }
    }
  };
  // tiny scheduler running on game time
  const jobs = []; HY.later = (t, fn) => { const j = { t, fn }; jobs.push(j); return j; }; HY.cancel = (j) => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); }; HY.runJobs = (dt) => { for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; if ((j.t -= dt) <= 0) { jobs.splice(i, 1); j.fn(); } } }; HY.clearJobs = () => { jobs.length = 0; };
})();
