// What a fighter wants: whom to attack, how to get there, when to strike, shoot, use a power, step back.
'use strict';
(() => {
  const DW = globalThis.DW, { V, phys: P, moves: A, world: W, shots: S, combat: C, body, clamp, rand, chance, wrap } = DW, { CHE, HEA } = body, { sin, cos, hypot, atan2, sqrt, max, min, abs, PI } = Math;
  const I = (DW.ai = {}), p0 = [0, 0, 0], ray = [0, 0, 0], eye = [0, 0, 0], te = [0, 0, 0];
  const SOLID = P.cat.WORLD | P.cat.PROP;

  const gapTo = (u, t) => hypot(t.p[0] - u.p[0], t.p[2] - u.p[2]) - 0.2 * (u.size + t.size); I.gap = gapTo;
  // ---- whom ----
  const choose = (u) => {
    let best = null, low = 1e9; const foes = W.foe(u), R0 = u.def.shoot ? u.def.shoot.range : 0; const nobody = W.time - W.hurtAt > 9; for (const t of foes) { if (t.hidden && !t.revealed && !nobody) continue; // after a while without a blow even the hidden are found
      const d = gapTo(u, t); let s = d + t.foes * (u.def.shoot ? 0.4 : 1.1) / t.size; if (t === u.target) s -= 2.2; if (t.mode === 'down' || t.mode === 'fall') s += 1.5; if (t.fly > 1 && !u.def.shoot && !u.fly && !u.def.jumps) s += 14; if (u.def.hunts) s -= u.def.hunts(t); if (t.taunt) s -= t.taunt; if (s < low) { low = s; best = t; } } if (best !== u.target) { if (u.target) u.target.foes = max(0, u.target.foes - 1); u.target = best; if (best) best.foes++; } return best;
  };
  DW.on('clear', () => {}); DW.on('death', (t) => { if (t.target) { t.target.foes = max(0, t.target.foes - 1); t.target = null; } });

  // ---- how to get there ----
  const free = (u, h, far) => { // is the way open, and is there ground?
    const s = u.size, y = u.p[1] - 0.25 * s, sh = sin(h), ch = cos(h); V.set(p0, u.p[0], y, u.p[2]); V.set(ray, sh * far, 0, ch * far); const w = P.ray(p0, ray, SOLID); if (w && !(w.n[1] > 0.6)) return w.t; if (!u.fly) { const k = min(far, 1.3 * s + 0.4); V.set(p0, u.p[0] + sh * k, u.p[1] + 0.4 * s, u.p[2] + ch * k); V.set(ray, 0, -(2.6 * s + 1.1), 0); if (!P.ray(p0, ray, SOLID)) return -1; } return 1;
  };
  const steer = (u, h, dt) => {
    u.look0 = (u.look0 || 0) - dt; if (u.look0 > 0) return wrap(h + (u.bend || 0)); u.look0 = rand(0.08, 0.16); const far = (1.5 + u.spd * 0.35) * u.size; let b = 0; if (free(u, h, far) < 1) { const side = u.side || (u.side = chance(0.5) ? 1 : -1); let found = false; for (const a of [0.5, 0.95, 1.4, 1.9, 2.5]) { for (const s of [side, -side]) if (free(u, h + a * s, far) >= 1) { b = a * s; u.side = s; found = true; break; } if (found) break; } if (!found) b = PI; } else if (u.bend) { u.calmT = (u.calmT || 0) + 1; if (u.calmT > 3) { u.calmT = 0; b = 0; } else b = u.bend * 0.55; } u.bend = b; return wrap(h + b);
  };
  const go = (u, h, v, dt) => { // walk or run toward heading h, keeping a little distance from friends
    if (v < 0.05) { u.want[0] = u.want[1] = 0; return; } h = steer(u, h, dt); let x = sin(h) * v, z = cos(h) * v; for (const f of W.alive[u.team]) { if (f === u) continue; const dx = u.p[0] - f.p[0], dz = u.p[2] - f.p[2], r = 0.62 * (u.size + f.size) * 0.85, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-4) { const d = sqrt(d2), k = ((r - d) / r) * 2.4 * (f.size > u.size * 1.5 ? 2.5 : 1); x += (dx / d) * k; z += (dz / d) * k; } } const s = u.st.slow > 0 ? 0.45 : 1; u.want[0] = x * s; u.want[1] = z * s;
  };
  I.go = go;
  // maps with an edge (rim: how far it is to the edge): nobody runs over it by himself, and who flies comes back
  I.rim = (u) => {
    const f = W.map && W.map.rim; if (!f || u.mode !== 'stand' || u.leap > 0) return; const x = u.p[0] + u.vx * 0.22, z = u.p[2] + u.vz * 0.22, d = f(x, z), m = 0.75 * u.size + 0.25; if (d > m + 0.7) return; const e = 0.3, gx = f(x + e, z) - f(x - e, z), gz = f(x, z + e) - f(x, z - e), l = hypot(gx, gz); if (l < 1e-4) return; const nx = gx / l, nz = gz / l, out = -(u.want[0] * nx + u.want[1] * nz), k = clamp((m + 0.7 - d) / 0.9, 0, 1); let add = out > 0 ? out * k : 0; if (d < m) add += min(u.fly ? 6 : 3, (m - d) * 3.5); u.want[0] += nx * add; u.want[1] += nz * add;
  };

  // ---- one thought ----
  I.tick = (u, dt) => {
    u.cd -= dt; for (const k in u.cds) u.cds[k] -= dt; if (u.mode !== 'stand' || u.stun > 0 || u.st.web > 0 || u.grabbed) { u.want[0] = u.want[1] = 0; if (u.grabbed && (u.grabbed.dead || u.grabbed.gone)) u.grabbed = null; u.near = u.target ? gapTo(u, u.target) : 99; if (u.act && u.mode !== 'stand') A.stop(u); return; }
    u.think = (u.think || 0) - dt; if (u.think <= 0 || !u.target || u.target.dead || u.target.gone) { u.think = rand(0.25, 0.55); choose(u); } const t = u.target, D = u.def; if (!t) return atPeace(u, dt);
    const dx = t.p[0] - u.p[0], dz = t.p[2] - u.p[2], far = hypot(dx, dz), gap = (u.near = far - 0.2 * (u.size + t.size)), to = atan2(dx, dz); W.headAt(t, te); u.look = te.slice(); const sy = u.p[CHE * 3 + 1] + 0.19 * u.size, ty = t.mode === 'down' || t.mode === 'fall' ? t.p[1] : t.p[CHE * 3 + 1] + 0.05 * t.size; u.aimP = clamp(atan2(ty - sy, max(0.4, far)), -1.1, 1.1); u.alert = gap < 7 + u.size || D.shoot || u.act ? 1 : 0; u.dash = false;
    if (u.brain && u.brain(u, t, gap, dt)) return;
    // a strike that is under way: step into it
    const a = u.act; if (a) { const m = a.m; if (!m.whirl && !a.lock) u.face = to; let v = 0; if (m.live) { const k = a.k; if (k > m.live[0] - 0.22 && k < m.live[1] && gap > 0.35 * u.size) v = m.drive * sqrt(u.size) * a.speed * (gap > reach(u) * 0.7 ? 1.15 : 0.5); if (m.fast && v) u.dash = true; } else if (m.drive && a.k < (m.at || 1)) v = gap > 0.4 ? m.drive : 0; if (D.fly && v) v *= 1.3; u.want[0] = sin(u.h) * v; u.want[1] = cos(u.h) * v; return; }
    if (power(u, t, gap, dt)) return;
    if (D.shoot && shooter(u, t, gap, to, far, dt)) return;
    fighter(u, t, gap, to, dt);
  };
  const reach = (u) => u.reach || (u.reach = (() => { const g = u.armed[0] && !(u.away && u.away[0]) ? u.weapon[0] : null; return (0.66 + (g && g.to > 0.2 ? g.to * 0.82 : 0)) * u.size + (u.def.reach || 0); })()); I.reach = reach; I.forget = (u) => { u.reach = 0; };

  const fighter = (u, t, gap, to, dt) => {
    const D = u.def, r = reach(u), down = t.mode === 'down' || t.mode === 'fall' || t.size < u.size * 0.6; u.face = to; const off = abs(wrap(to - u.h)), vel = (t.vx - u.vx) * sin(to) + (t.vz - u.vz) * cos(to), lead = gap + vel * 0.16; if (D.fly) u.fly = gap < 4 + r ? max(0.05, min(D.fly, t.p[1] - u.gy - 0.8 * t.size - 0.25 * u.size)) : D.fly;
    // raise the guard when a blow is coming
    if (D.block && !u.act && u.cdB !== W.tick && t.act && t.act.m.live && t.target === u && t.act.k < t.act.m.live[0] && gap < reach(t) + 0.6 && t.size < u.size * 1.8) { if (!t.act.seen) { t.act.seen = true; if (chance(D.block)) { A.start(u, 'guard', { speed: 1.1 }); u.cd = max(u.cd, 0.25); return; } } }
    if (lead < r && off < 0.7 && u.cd <= 0) { strike(u, t, down); return; }
    // spacing: close in, circle a little while waiting for the next blow
    const best = r * (u.cd > 0.3 ? 0.95 : 0.72), v = u.speed * u.haste; if (gap > best + 0.25 * u.size) { const run = gap > r + 2.2 ? 1 : 0.62; go(u, to, v * run, dt); } else if (gap < best * 0.45 && u.cd > 0.2) go(u, to + PI, v * 0.35, dt); else { u.orb = (u.orb || 0) - dt; if (u.orb <= 0) { u.orb = rand(0.7, 1.8); u.orbD = chance(0.35) ? 0 : chance(0.5) ? 1 : -1; } go(u, to + (PI / 2) * u.orbD, u.orbD ? v * 0.25 : 0, dt); }
  };
  const strike = (u, t, down) => {
    const D = u.def, l = D.moves || ['slash', 'back']; let pool = l; if (down && !u.armed[0] && t.size < u.size * 2) pool = ['stomp']; else if (D.small && t.size < u.size * 0.55) pool = D.small; let name = DW.pick(pool); if (u.armed[0] === false && u.weapon[0] && A.list[name].w === 'r') name = DW.pick(['cross', 'hookL', 'kick', 'jab']); if (u.freeL && /L$|jab/.test(name)) name = u.armed[0] && D.weapon ? 'slash' : 'cross'; if (u.broken[11] || u.broken[12]) { if (/kick|round|knee|stomp/.test(name)) name = 'cross'; }
    const g = u.guard; if (u.broken[6] || u.broken[7]) name = u.freeL ? 'headbutt' : 'hookL'; if (!A.list[name]) name = 'cross'; const sp = (D.swing || 1) * u.haste * rand(0.93, 1.08) / u.size ** 0.42; A.start(u, name, { speed: sp, target: t }); u.cd = A.list[name].t / sp + rand(0.15, 0.5) / (u.rate * u.haste); if (D.combo && chance(D.combo)) u.cd = A.list[name].t / sp;
  }; I.strike = strike;

  // ---- shooters ----
  const shooter = (u, t, gap, to, far, dt) => {
    const D = u.def, sh = D.shoot; if (u.armed[0] === false && u.weapon[0]) return false; if (sh.ammo !== undefined && u.shotsLeft === 0) return false; const min0 = sh.min || 0; if (gap < (sh.close === undefined ? 1.3 * u.size : sh.close) && D.moves) return false; u.face = to; if (D.fly) u.fly = D.fly;
    W.headAt(u, eye); W.chest(t, te); if (gap > sh.range * 0.92) { go(u, to, u.speed * u.haste, dt); return true; } u.see = (u.see || 0) - dt; if (u.see <= 0) { u.see = rand(0.15, 0.3); u.clear = S.sees(eye, te); } if (!u.clear) { go(u, to, u.speed * 0.8, dt); return true; }
    // keep away from those who want to come close
    if (gap < (sh.keep || 0) && !D.brave) go(u, to + PI + 0.5 * (u.side || 1), u.speed * 0.75, dt); else { u.orb = (u.orb || 0) - dt; if (u.orb <= 0) { u.orb = rand(0.8, 2.4); u.orbD = sh.still ? 0 : chance(0.5) ? 0 : chance(0.5) ? 1 : -1; } go(u, to + (PI / 2) * u.orbD, u.orbD ? u.speed * 0.28 : 0, dt); }
    if (u.cd > 0 || abs(wrap(to - u.h)) > 0.3) return true;
    if (sh.move) { const sp = (sh.speed || 1) * u.haste; A.start(u, sh.move, { speed: sp, target: t, go: () => fire(u, t, sh) }); u.cd = A.list[sh.move].t / sp + rand(0.8, 1.2) * (sh.wait || 0.4) / u.rate; } else { fire(u, t, sh); u.burst = (u.burst === undefined ? sh.burst || 1 : u.burst) - 1; if (u.burst > 0) u.cd = sh.gap || 0.09; else { u.burst = sh.burst || 1; u.cd = rand(0.8, 1.2) * (sh.wait || 0.8) / (u.rate * u.haste); } } return true;
  };
  const fire = (u, t, sh) => {
    if (t.gone) return; if (sh.go) { sh.go(u, t); return; } const hands = sh.both && u.armed[1] ? [0, 1] : [sh.alt && u.armed[1] ? (u.flip = 1 - (u.flip || 0)) : sh.hand || 0]; for (const k of hands) {
      const from = W.muzzle(u, k, [0, 0, 0]); for (let n = 0; n < (sh.pellets || 1); n++) if (sh.v) { const dir = S.aim(from, t, sh.v, sh.g || 0), s = (sh.spread || 0) * (t.spd > 3 ? 1.6 : 1); dir[0] += rand(-s, s); dir[1] += rand(-s, s) * 0.5; dir[2] += rand(-s, s); S.fire({ by: u, p: from, v: V.mul([], V.norm(dir, dir), sh.v), target: t, ...sh.shot }); } else { W.chest(t, te); const head = sh.head && chance(sh.head); if (head) W.headAt(t, te); else if (chance(0.35)) te[1] -= 0.35 * t.size; const dir = V.norm([], V.sub([], te, from)); S.bullet(u, from, dir, { dmg: sh.dmg, imp: sh.imp, range: sh.range * 1.6, spread: (sh.spread || 0.02) * (t.spd > 3 ? 1.5 : 1), pierce: sh.pierce, look: sh.look, stagger: sh.stagger, burn: sh.burn, blast: sh.blast, big: sh.big }); }
      W.fx('shoot', { u, p: from, d: V.norm([], V.sub([], W.chest(t, te), from)), look: sh.look, snd: sh.snd, k, big: sh.big }); u.recoil = 1; u.recoilK = sh.kick || 1; if (u.shotsLeft > 0) u.shotsLeft--; }
  }; I.fire = fire;

  // ---- powers ---- each: { id, cd, first, min, max, when(u, t, gap), move, speed, go(u, t, act), during, ult }
  const power = (u, t, gap, dt) => {
    const l = u.def.powers; if (!l) return false; if (u.pw === undefined) { u.pw = 0; for (const p of l) u.cds[p.id] = (p.first === undefined ? p.cd * 0.35 : p.first) * rand(0.8, 1.2); } for (const p of l) { if (u.cds[p.id] > 0 || (p.min && gap < p.min) || (p.max && gap > p.max) || (p.ground && u.fly > 0.5) || (p.when && !p.when(u, t, gap))) continue; if (p.sight && !S.sees(W.headAt(u, eye), W.chest(t, te))) continue; return I.use(u, p, t); } return false;
  };
  I.use = (u, p, t) => {
    u.cds[p.id] = p.cd * rand(0.9, 1.15) / u.rate; if (!p.move) { p.go(u, t, null); return p.brief ? false : true; } A.start(u, p.move, { speed: (p.speed || 1) * (p.hasty === false ? 1 : sqrt(u.haste)), target: t, sure: p.sure !== false, power: p, go: (x, a) => p.go(u, a.target && !a.target.gone ? a.target : u.target, a), during: p.during ? (x, a, d) => p.during(u, a.target, a, d) : null, end: p.end ? () => p.end(u) : null }); if (p.pre) p.pre(u, t, u.act); if (p.ult) W.fx('ult', { u, t, p, dur: A.list[p.move].t / (p.speed || 1) }); u.cd = max(u.cd, 0.3); return true;
  };

  // ---- nothing left to fight ----
  const atPeace = (u, dt) => { u.alert = 0; u.look = null; u.want[0] = u.want[1] = 0; if (u.def.fly) u.fly = max(0.05, u.fly - dt * 0.8); if (W.over && W.over.team === u.team && !u.act && !u.cheered && W.time - W.over.at > 0.6 + (u.id % 7) * 0.13) { u.cheered = true; if (!u.def.stoic && chance(0.7)) A.start(u, 'raise', { speed: 0.75 }); } };
  I.idle = (u, dt) => { u.want[0] = u.want[1] = 0; u.face = u.homeH; u.alert = 0; u.gaze = (u.gaze || 0) - dt; if (u.gaze <= 0) { u.gaze = rand(1.5, 5); const a = u.homeH + (chance(0.4) ? rand(-0.9, 0.9) : 0); u.look = [u.p[0] + sin(a) * 8, u.p[1] + 0.7 * u.size + rand(-0.6, 0.8), u.p[2] + cos(a) * 8]; } if (u.def.fly) u.fly = 0.12; const dx = u.home[0] - u.p[0], dz = u.home[2] - u.p[2]; if (hypot(dx, dz) > 0.5 * u.size && u.mode === 'stand') { u.want[0] = dx * 1.5; u.want[1] = dz * 1.5; } };
})();
