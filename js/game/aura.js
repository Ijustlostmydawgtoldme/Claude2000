// BONUCCI: the designer outfit with the immense aura. While it holds you hit three times as hard and it takes every blow for you.
// There is no timer. Only getting hit wears it down, and once it breaks it needs a while to come back.
'use strict';
(() => {
  const HY = window.HY, { rand, pick, chance, clamp } = HY, { sin, cos, hypot, min, max } = Math, P = HY.player;
  const A = (HY.aura = { MAX: 320, POWER: 3, REST: 22, v: 0, back: 0, quiet: 9, on: false });
  const VIOLET = [1.5, 0.5, 3.4], GOLD = [2.6, 1.5, 0.32], AWE = ['Is that... BONUCCI?!', 'His aura is IMMENSE.', 'I cannot fight that drip.', 'He is HIM.', 'My aura... it is gone.', 'Look at those jeans.', '+1000 aura, bro.', 'He is coming to Fortbone!', 'We are not dressed for this.'];
  A.worn = () => HY.save.look.fit === 'bonucci'; A.power = () => (A.on ? A.POWER : 1);
  const start = () => { A.on = true; A.v = A.MAX; A.quiet = 9; A.back = 0; HY.audio.play('auraOn', { vol: 1, pri: true }); HY.hud.pop('+10,000 AURA', 60, 0, { sub: 'Triple damage. Hits drain the aura, not you.' }); const F = HY.fx; F.ring(P.x, P.y + 0.1, P.z, 6, 0.7, VIOLET, [0, 1, 0], 0.8); F.ring(P.x, P.y + 1, P.z, 4, 0.5, GOLD, [0, 1, 0], 0.6); F.shake = max(F.shake, 0.3); HY.game.music(); };
  const crack = () => {
    A.v = 0; A.on = false; A.back = A.REST; const F = HY.fx; HY.audio.play('auraOff', { vol: 1.1, pri: true }); F.ring(P.x, P.y + 1, P.z, 9, 0.5, VIOLET, [0, 1, 0], 0.9); for (let i = 0, n = F.n(46); i < n; i++) { const a = rand(6.28), v = rand(4, 13); F.p(P.x, P.y + rand(0.3, 1.8), P.z, cos(a) * v, rand(1, 7), sin(a) * v, { size: rand(0.12, 0.34), size1: 0.04, life: rand(0.4, 1), color: chance(0.7) ? VIOLET : GOLD, frame: F.F.shard, grav: 9, spin: rand(-12, 12) }); }
    HY.combat.melee(P, 7, 3.2, 40, 17, { heavy: true }); F.shake = 0.8; HY.slowmo(0.3, 0.5); P.safe = max(P.safe, 1.4); HY.hud.pop('-10,000 AURA', 0, 0, { sub: `Back in ${A.REST} seconds` }); HY.game.music(); // the last of it bursts and buys you some room
  };
  // a hit lands: the aura takes all of it
  A.soak = (dmg, h) => {
    A.v -= dmg; A.quiet = 0; const F = HY.fx, k = clamp(dmg / 18, 0.3, 1), dx = -(h.dx || 0), dz = -(h.dz || 0), l = hypot(dx, dz) || 1; if (h.type !== 'fire') HY.audio.play('auraHit', { vol: 0.35 + 0.5 * k, rate: rand(0.9, 1.15), gap: 0.07 });
    F.p(P.x + (dx / l) * 0.6, P.y + 1.15, P.z + (dz / l) * 0.6, 0, 0, 0, { size: 0.5, size1: 1.5 + k, life: 0.24, color: VIOLET, alpha: 0.8, mode: 1, axis: [dx / l, 0.01, dz / l], frame: F.F.ring }); F.sparks(P.x + (dx / l) * 0.6, P.y + 1.15, P.z + (dz / l) * 0.6, 3 + 6 * k, VIOLET, 5); F.shake = min(1, F.shake + 0.1 * k); HY.emit('soaked', dmg); if (A.v <= 0) crack();
  };
  let look = 0, spark = 0, ring = 0; A.tick = (dt) => {
    if (!A.worn()) { if (A.on) { A.on = false; A.v = 0; HY.game.music(); } A.back = 0; return; } if (P.dead) { A.on = false; A.v = 0; A.back = 6; return; }
    if (HY.pure) { if (A.on) { A.on = false; A.v = 0; HY.audio.play('auraOff', { vol: 0.7 }); HY.game.music(); } A.back = 1; return; } // boss fights on Hell are for bones, not for brands
    if (!A.on) { A.back -= dt; if (A.back <= 0 && P.st !== 'cut') start(); return; } A.quiet += dt; if (A.quiet > 8) A.v = min(A.MAX, A.v + 10 * dt);
    if ((look -= dt) < 0 && !P.car && !P.dragon && !HY.truce) { look = 0.4; for (const f of HY.foes) if (!f.awed && !f.dead && !f.boss && f.st === 'free' && f.D < 11) { f.awed = true; if (chance(0.42)) { f.set('gawk'); f.gawk = rand(1.4, 2.6); f.gx = P.x; f.gz = P.z; if (chance(0.6)) HY.hud.say(f, pick(AWE), 2.2); } } } // some of them just have to look
  };
  HY.on('playerkill', () => { if (A.on) A.v = min(A.MAX, A.v + 2); });
  // violet and gold flames around the silhouette
  A.fx = (rdt) => {
    if (!A.on || P.car || P.dragon || P.dead || HY.cam.near) return; const F = HY.fx, k = 0.45 + 0.55 * (A.v / A.MAX); spark += rdt * F.n(150) * k; while (spark > 1) { // licks of flame that hug him and close above his head, plus thin streaks of light
      spark--; const a = rand(6.28), y = rand(0, 1.7), r = 0.4 * Math.sqrt(1 - (y / 2.1) ** 2) * rand(0.8, 1.05), c = chance(0.78) ? VIOLET : GOLD, x = P.x + cos(a) * r, z = P.z + sin(a) * r, vy = rand(1.8, 3.4);
      if (chance(0.68)) F.p(x, P.y + y, z, -cos(a) * 0.5 + P.vx * 0.6, vy, -sin(a) * 0.5 + P.vz * 0.6, { size: rand(0.16, 0.3), size1: 0.03, life: rand(0.22, 0.42), color: c, alpha: 0.42, frame: F.F.flame, rot: rand(-0.25, 0.25) }); else F.p(x, P.y + y, z, P.vx * 0.6, vy * 1.5, P.vz * 0.6, { size: rand(0.03, 0.07), life: rand(0.2, 0.45), color: c, alpha: 0.7, mode: 2, stretch: 0.1, frame: F.F.spark }); }
    F.p(P.x, P.y + 1.05, P.z, 0, 0, 0, { size: 2.7, life: 0.05, color: [0.55, 0.2, 1.25], alpha: 0.2 * k, frame: F.F.glow }); if ((ring -= rdt) < 0) { ring = 0.55; F.ring(P.x, P.y + 0.07, P.z, 1.25, 0.95, VIOLET, [0, 1, 0], 0.3 * k, 0.3); }
  };
})();
