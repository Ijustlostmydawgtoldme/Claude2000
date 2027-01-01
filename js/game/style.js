// The HELL YEAH meter, combos, money, slow motion and pickups.
'use strict';
(() => {
  const HY = window.HY, { clamp, rand, chance, pick, damp } = HY, { sin, cos, min, max, hypot, floor } = Math, P = HY.player;
  const S = (HY.style = { meter: 0, combo: 0, t: 0, best: 0, words: ['NICE', 'SICK', 'BRUTAL', 'HELL YEAH', 'HELL YEAH!!', 'HELL YEAH!!!'] });
  // every epic thing goes through here
  HY.yeah = (label, pts, o = {}) => {
    S.t = 4.5; S.combo++; const k = 1 + min(S.combo, 30) * 0.05; if (P.hell <= 0) { const was = S.meter; S.meter = min(100, S.meter + pts * 0.62 * k * (1 + 0.6 * HY.might.has('meter'))); if (was < 100 && S.meter >= 100) { HY.audio.play('passed', { vol: 0.5 }); HY.emit('meterfull'); } }
    const money = Math.round((o.money || 0) * (P.hell > 0 ? 2 : 1)); if (money) HY.cash(money, true); if (!o.quiet || S.combo % 5 === 0) HY.hud.pop(label, pts, money, o); if (S.combo > S.best) S.best = S.combo; HY.save.stats.best = max(HY.save.stats.best, S.combo);
    if (S.combo > 0 && S.combo % 10 === 0) { HY.audio.play('yeah', { vol: 0.9, gap: 6 }); HY.hud.pop(`${S.combo}X HELL YEAH`, 60, S.combo * 10, {}); HY.cash(S.combo * 10, true); } else if (S.combo % 5 === 0) HY.audio.play('combo', { vol: 0.6, rate: 1 + S.combo * 0.01 }); HY.emit('yeah', label, pts);
  };
  HY.cash = (n, quiet) => { HY.save.money = max(0, HY.save.money + n); if (!quiet && n > 0) HY.audio.play('cash', { vol: 0.6 }); HY.store(); HY.emit('money', n); };
  const T = (HY.time = { scale: 1, s: 1, t: 0, hit: 0, now: 0 });
  HY.slowmo = (s, dur) => { if (T.t <= 0 || s < T.s) T.s = s; T.t = max(T.t, dur); }; HY.hitstop = (d) => { T.hit = max(T.hit, d); };
  T.step = (rdt) => { if (T.hit > 0) { T.hit -= rdt; return 0.0001; } T.t -= rdt; const want = T.t > 0 ? T.s : 1; T.scale = damp(T.scale, want, want < T.scale ? 26 : 7, rdt); if (T.t <= 0) T.s = 1; return T.scale; };
  S.update = (rdt) => { S.t -= rdt; if (S.t <= 0 && S.combo) { S.combo = 0; } HY.R.fx.flash = max(0, HY.R.fx.flash - rdt * 2.4); };

  // ---------------------------------------------------------------- pickups
  const D = (HY.drops = { list: [] }), el = new Float32Array(16), INFO = { cash: { m: 'cash', s: 1.5, y: 0.35, r: 1.7 }, milk: { m: 'milk', s: 1.35, y: 0.25, r: 1.6 }, femur: { m: 'femur', s: 1.5, y: 1, r: 2 }, ammo: { m: 'crate', s: 0.42, y: 0.3, r: 1.6 }, armor: { m: 'swatvest', s: 1.2, y: 0.1, r: 1.7 }, grenade: { m: 'skull', s: 1.6, y: 0.5, r: 1.6 }, weapon: { m: '', s: 1.25, y: 0.9, r: 1.8 } };
  D.add = (type, x, y, z, o = {}) => { if (D.list.length > 70) { const i = D.list.findIndex((d) => !d.keep); if (i >= 0) D.list.splice(i, 1); } const d = { type, x, y, z, vx: o.vx || 0, vy: o.vy === undefined ? 0 : o.vy, vz: o.vz || 0, t: 0, life: o.life || 28, keep: !!o.keep, val: o.val || 0, w: o.w, id: o.id, wait: o.wait || 0, g: 0, onG: !!o.keep, info: INFO[type] }; D.list.push(d); return d; };
  D.loot = (x, y, z) => { const n = 1 + floor(rand(2)); for (let i = 0; i < n; i++) { const a = rand(6.28), r = Math.random(), type = r < 0.42 ? 'cash' : r < 0.62 ? 'milk' : r < 0.86 ? 'ammo' : r < 0.95 ? 'grenade' : 'armor'; D.add(type, x, y + 0.4, z, { vx: cos(a) * 2.4, vy: 5, vz: sin(a) * 2.4, val: 40 + floor(rand(90)), wait: 0.35 }); } };
  D.fromKill = (f) => { const r = Math.random(), a = rand(6.28), o = { vx: cos(a) * 2, vy: 5, vz: sin(a) * 2, wait: 0.4 }; if (f.boss) { for (let i = 0; i < 8; i++) D.add('cash', f.x, f.y + 1, f.z, { vx: rand(-4, 4), vy: rand(4, 8), vz: rand(-4, 4), val: 150, wait: 0.5 }); return; } const low = (P.hp < 45 ? 0.2 : 0.07) + 0.09 * HY.might.has('milk'); if (r < 0.34) D.add('cash', f.x, f.y + 0.8, f.z, { ...o, val: 15 + floor(rand(35)) * (f.s > 1.3 ? 4 : 1) }); else if (r < 0.34 + low) D.add('milk', f.x, f.y + 0.8, f.z, o); else if (r < 0.5 + low && f.look.weapon && f.look.weapon !== 'sword') D.add('ammo', f.x, f.y + 0.8, f.z, { ...o, w: f.look.weapon }); };
  D.take = (d) => {
    const s = HY.save, A = HY.audio, W = HY.WEAPONS; switch (d.type) {
      case 'cash': HY.cash(d.val || 25); HY.hud.pop('', 0, d.val || 25, { small: true }); break;
      case 'milk': if (P.hp >= P.maxHp && !d.keep) return false; P.heal(35 * (1 + HY.might.has('milk'))); A.play('gulp', { vol: 0.9 }); HY.hud.pop('GOT MILK', 3, 0, { small: true }); break;
      case 'armor': P.armor = min(100, P.armor + 60); A.play('pickup'); HY.hud.pop('CALCIUM ARMOR', 3, 0, { small: true }); break;
      case 'grenade': s.ammo.grenade = min(20, s.ammo.grenade + 2); A.play('pickup'); HY.hud.pop('+2 SKULL GRENADES', 0, 0, { small: true }); break;
      case 'ammo': { const own = Object.keys(W).filter((w) => s.weapons[w] && W[w].ammo); const w = d.w && s.weapons[d.w] ? d.w : own.length ? pick(own) : null; if (!w) { if (d.w && W[d.w]) { P.give(d.w, Math.round(W[d.w].ammo * 0.5)); HY.hud.pop(W[d.w].name, 6, 0, {}); A.play('pickup'); break; } HY.cash(30); break; } const n = Math.max(1, Math.round(W[w].ammo * 0.34 * (1 + HY.might.has('ammo')))); s.ammo[w] = min(W[w].ammo * 6, (s.ammo[w] || 0) + n); A.play('pickup'); HY.hud.pop(`+${n} ${W[w].name}`, 0, 0, { small: true }); break; }
      case 'weapon': { const f = P.give(d.w); A.play(f ? 'uiPick' : 'pickup'); HY.hud.pop(W[d.w].name, f ? 20 : 2, 0, {}); if (f) P.equip(d.w); HY.emit('gotweapon', d.w, f); break; }
      case 'femur': if (!s.femurs.includes(d.id)) { s.femurs.push(d.id); HY.cash(250, true); A.play('passed', { vol: 0.6 }); HY.hud.big(`GOLDEN FEMUR ${s.femurs.length}/20`, 'small'); HY.yeah('GOLDEN FEMUR', 20, { money: 250 }); HY.emit('femur', s.femurs.length); } break;
      default: } HY.store(); HY.fx.sparks(d.x, d.y + 0.5, d.z, 8, HY.fx.COL.gold, 3); return true;
  };
  D.update = (dt) => {
    const C = HY.R.cam.position, reach = P.car || P.dragon ? 2.2 : 0; for (let i = D.list.length - 1; i >= 0; i--) {
      const d = D.list[i]; d.t += dt; if (!d.onG) { d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const g = HY.world.ground(d.x, d.z, d.y + 0.4); if (d.y <= g) { d.y = g; d.onG = true; if (g < -1) { D.list.splice(i, 1); continue; } } } if (!d.keep && d.t > d.life) { D.list.splice(i, 1); continue; }
      const dx = P.x - d.x, dz = P.z - d.z, q = hypot(dx, dz); if (!P.dead && d.t > d.wait && q < d.info.r + reach && Math.abs(P.y - d.y) < 2.4 + reach && !(d.hidden)) { if (D.take(d) !== false) { D.list.splice(i, 1); if (d.onTake) d.onTake(); continue; } } else if (!P.dead && d.onG && !d.keep && q < 4 && d.t > 0.8) { d.x += (dx / q) * 5 * dt; d.z += (dz / q) * 5 * dt; }
      const c2 = HY.dist2(d.x, d.z, C.x, C.z); if (c2 > 120 * 120 || d.hidden) continue; const blink = !d.keep && d.life - d.t < 5 && floor(d.t * 6) % 2; if (blink) continue; const a = d.t * 2.2 + d.x, s = d.info.s, bob = d.info.y + sin(d.t * 2.6 + d.x) * 0.09; const m = d.type === 'weapon' ? HY.WEAPONS[d.w].model : d.info.m, cc = cos(a) * s, ss = sin(a) * s; el[0] = cc; el[1] = 0; el[2] = -ss; el[4] = 0; el[5] = s; el[6] = 0; el[8] = ss; el[9] = 0; el[10] = cc; el[12] = d.x; el[13] = d.y + bob; el[14] = d.z; el[15] = 1; HY.sk.part(m, el, d.type === 'grenade' ? [1.3, 1, 0.8] : [1, 1, 1], { glow: 0.12, heat: d.type === 'grenade' ? 0.8 : 0 }, c2 < 400 ? 0 : 1);
      if (d.keep && chance(dt * 5)) HY.fx.p(d.x + rand(-0.4, 0.4), d.y + rand(0.2, 1.4), d.z + rand(-0.4, 0.4), 0, rand(0.4, 1), 0, { size: 0.12, size1: 0.02, life: 0.8, color: HY.fx.COL.gold, frame: HY.fx.F.star });
    }
  };
})();
