// What a fighter wants: whom to attack, how to get there, when to strike, shoot, use a power, step back.
'use strict';
(() => {
  const DW = globalThis.DW, { V, phys: P, moves: A, world: W, shots: S, combat: C, reach: T, ragdoll: R, motor: M, body, clamp, rand, chance, wrap } = DW, { PEL, BEL, CHE, HEA, THL, THR } = body, { sin, cos, hypot, atan2, sqrt, max, min, abs, PI } = Math;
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
    u.cd -= dt; for (const k in u.cds) u.cds[k] -= dt; if (u.mode !== 'stand' || u.stun > 0 || u.st.web > 0 || u.grabbed) { u.want[0] = u.want[1] = 0; if (u.grabbed && (u.grabbed.dead || u.grabbed.gone)) u.grabbed = null; u.near = u.target ? gapTo(u, u.target) : 99; if (u.act && u.mode !== 'stand') A.stop(u); if (u.lame && u.mode === 'down' && !u.grabbed) creep(u, dt); return; }
    if (u.wait > 0) { u.wait -= dt; u.want[0] = u.want[1] = 0; return; }
    u.think = (u.think || 0) - dt; if (u.think <= 0 || !u.target || u.target.dead || u.target.gone) { u.think = rand(0.25, 0.55); choose(u); } const t = u.target, D = u.def; if (!t) return atPeace(u, dt);
    const dx = t.p[0] - u.p[0], dz = t.p[2] - u.p[2], far = hypot(dx, dz), gap = (u.near = far - 0.2 * (u.size + t.size)), to = atan2(dx, dz); W.headAt(t, te); u.look = te.slice(); const sy = u.p[CHE * 3 + 1] + 0.19 * u.size, ty = t.mode === 'down' || t.mode === 'fall' ? t.p[1] : t.p[CHE * 3 + 1] + 0.05 * t.size; u.aimP = clamp(atan2(ty - sy, max(0.4, far)), -1.1, 1.1); u.alert = gap < 7 + u.size || D.shoot || u.act ? 1 : 0; u.dash = false;
    if (D.fly && u.fly < D.fly && gap > 4 + 2 * u.size) u.fly = min(D.fly, u.fly + 2.2 * dt); // up again as soon as somebody comes
    if (u.brain && u.brain(u, t, gap, dt)) return;
    if (u.vault && flight(u)) { u.want[0] = u.want[1] = 0; return; }
    // a strike that is under way: step into it
    const a = u.act; if (a) { const m = a.m; let v = 0, way = u.h; if (m.live) { const o = a.target && a.target !== t && !a.target.gone && !a.target.dead && a.target.bodies ? a.target : t; v = T.track(u, o, a); way = a.to; if (!m.whirl && !a.lock) u.face = a.to; if (m.fast) { if (a.k > m.live[0] - 0.22 && a.k < m.live[1] && gap > 0.35 * u.size) { v = m.drive * sqrt(u.size) * a.speed; u.dash = true; } } } else { if (!m.whirl && !a.lock) u.face = to; if (m.drive && a.k < (m.at || 1)) v = gap > 0.4 ? m.drive : 0; if (D.fly && v) v *= 1.3; } u.want[0] = sin(way) * v; u.want[1] = cos(way) * v; return; }
    if (power(u, t, gap, dt)) return;
    if (D.shoot && shooter(u, t, gap, to, far, dt)) return;
    fighter(u, t, gap, to, dt);
  };
  const reach = (u) => u.reach || (u.reach = (() => { const g = u.armed[0] && !(u.away && u.away[0]) ? u.weapon[0] : null; return (0.66 + (g && g.to > 0.2 ? g.to * 0.82 : 0)) * u.size + (u.def.reach || 0); })()); I.reach = reach; I.forget = (u) => { u.reach = 0; };

  // ---- the next blow: which one, and on which spot ----
  const LOW = ['stomp', 'kick', 'swat', 'pound', 'hammerfist'], able = (u, name) => { // what is left when the weapon is gone or something is broken
    const D = u.def; if (u.armed[0] === false && u.weapon[0] && A.list[name] && A.list[name].w === 'r') name = DW.pick(['cross', 'hookL', 'kick', 'jab']); if (u.freeL && /L$|jab/.test(name)) name = u.armed[0] && D.weapon ? 'slash' : 'cross'; if ((u.broken[11] || u.broken[12]) && /kick|round|knee|stomp/.test(name)) name = 'cross'; if (u.broken[6] || u.broken[7]) name = u.freeL ? 'headbutt' : 'hookL'; return A.list[name] ? name : 'cross';
  };
  const plan = (u, t, now) => { // now: it has to be a strike that arrives from where he stands
    const D = u.def, low = t.mode === 'down' || t.mode === 'fall', tiny = t.size < u.size * 0.55; let pool = D.moves || ['slash', 'back']; if (low && !u.armed[0] && t.size < u.size * 2) pool = ['stomp']; else if (D.small && tiny) pool = D.small; let best = null; const seen = {};
    const look = (l, more) => { for (const n0 of l) { const n = able(u, n0), sp = n in seen ? seen[n] : (seen[n] = T.spot(u, t, n)); if (!sp) continue; const w = now ? T.when(u, t, n, sp, speedOf(u, D)) : 0, c = sp.cost + more + rand(0, 1.3) + (w < 0 ? 2.5 : w > 0 ? 1.5 : 0); if (!best || c < best.c) best = { ...sp, c, name: n }; } };
    look(pool, 0); if (!best || best.off > 0.05) look(u.size > 1.9 && !u.armed[0] ? LOW : LOW.slice(0, 2), 0.6); if (!best) return (u.next = null); best.t = t; best.low = low; best.until = W.time + rand(0.7, 1.2); return (u.next = best);
  }; I.plan = plan;
  const speedOf = (u, D) => ((D.swing || 1) * u.haste) / u.size ** 0.42;
  const blow = (u, t, n) => { // strikes now
    const D = u.def, m = A.list[n.name], sp = speedOf(u, D) * rand(0.93, 1.08), a = A.start(u, n.name, { speed: sp, target: t }); T.mean(u, a, t, n); u.cd = m.t / sp + rand(0.15, 0.5) / (u.rate * u.haste); if (D.combo && chance(D.combo)) u.cd = m.t / sp; u.next = null; return a;
  };
  // ---- somebody nimble does not stay at a giant's shins: he jumps, and strikes where it hurts ----
  const WORTH = { [HEA]: 1.5, [CHE]: 1.3, [BEL]: 0.9, [PEL]: 0.7, [THL]: 0.35, [THR]: 0.35 }, q0 = {};
  const vault = (u, t) => {
    const D = u.def, s = u.size, top = min(4.6, 1.25 * u.agile * sqrt(s)), pool = (D.moves || []).map((n) => able(u, n)).filter((n) => !/kick|knee|stomp|headbutt/.test(n) && T.row(u, n, 1.3, q0).can); if (!pool.length) return false; let b = null;
    for (const c of C.caps(t)) { const w = WORTH[c.i]; if (!w || !R.attached(t, c.i)) continue; const need = (c.a[1] + c.b[1]) / 2 - u.gy - 1.32 * s; if (need < 0.5 || need > top) continue; const v = w + rand(0, 0.8); if (!b || v > b.v) b = { i: c.i, l: V.lerp([], c.c.a, c.c.b, 0.5), r: c.r, need, v }; } if (!b) return false;
    const name = DW.pick(pool), m = A.list[name], q = T.row(u, name, 1.3, q0), sp = speedOf(u, D), up = sqrt((2 * (b.need + 0.12)) / 9.81), tc = (q.k * m.t) / sp, wait = max(0, tc - up * 0.94); T.at(u, t, b, te); const dx = te[0] + (t.vx || 0) * (up + wait) * 0.8 - u.p[0], dz = te[2] + (t.vz || 0) * (up + wait) * 0.8 - u.p[2], l = hypot(dx, dz) || 1, v = (l - q.best * s) / up; if (v < 0.4 || v > max(6.5, u.speed * u.haste * 1.3)) return false;
    u.vault = { t, spot: b, name, speed: sp, up, best: q.best * s, jump: W.time + wait, strike: W.time + max(0, up * 0.94 - tc), end: W.time + up + wait + 0.2 }; u.vaultAt = W.time + rand(2.2, 4.5) / u.rate; u.next = null; return true;
  };
  const flight = (u) => { // the jump and the blow are timed so that the blow lands at the highest point
    const f = u.vault, t = f.t; if (t.dead || t.gone || W.time > f.end || !R.attached(t, f.spot.i)) { u.vault = null; return false; } T.at(u, t, f.spot, te); const dx = te[0] + (t.vx || 0) * f.up * 0.8 - u.p[0], dz = te[2] + (t.vz || 0) * f.up * 0.8 - u.p[2], l = hypot(dx, dz) || 1; u.face = atan2(dx, dz); u.look = te.slice();
    if (!f.up2 && W.time >= f.jump) { f.up2 = true; const v = clamp((l - f.best) / f.up, 0, 11); if (!M.leap(u, (dx / l) * v, 9.81 * f.up, (dz / l) * v)) { u.vault = null; return false; } W.fx('leap', { u, p: [u.p[0], u.gy, u.p[2]] }); }
    if (!f.hit && W.time >= f.strike) { f.hit = true; const a = A.start(u, f.name, { speed: f.speed, target: t }); T.mean(u, a, t, f.spot); u.cd = a.m.t / f.speed + rand(0.2, 0.6) / u.rate; } if (f.up2 && f.hit) u.vault = null; return !u.act;
  };
  const fighter = (u, t, gap, to, dt) => {
    const D = u.def, low = t.mode === 'down' || t.mode === 'fall', s = u.size, big = t.size > s * 1.6; let n = u.next; if (!n || n.t !== t || n.low !== low || W.time > n.until || !R.attached(t, n.i)) n = plan(u, t); if (!n) return; const sp = speedOf(u, D), w = T.when(u, t, n.name, n, sp), q = T.last, dir = (u.face = q.to), off = abs(wrap(dir - u.h)), l = q.l;
    if (D.fly) { const r = reach(u); u.fly = gap < 4 + r ? max(0.05, big ? t.p[CHE * 3 + 1] - u.gy - 1.3 * s : min(D.fly, t.p[1] - u.gy - 0.8 * t.size - 0.25 * s)) : D.fly; } // who flies meets a giant at the height of his chest
    // raise the guard when a blow is coming
    if (D.block && !u.act && u.cdB !== W.tick && t.act && t.act.m.live && t.target === u && t.act.k < t.act.m.live[0] && gap < reach(t) + 0.6 && t.size < s * 1.8) { if (!t.act.seen) { t.act.seen = true; if (chance(D.block)) { A.start(u, 'guard', { speed: 1.1 }); u.cd = max(u.cd, 0.25); return; } } }
    if (big && t.size > s * 1.9 && u.agile >= 1.5 && !D.fly && !low && u.cd <= 0.15 && off < 0.6 && !(u.leap > 0) && (u.vaultAt || 0) < W.time && vault(u, t)) return;
    if (w === 0 && off < 0.7 && u.cd <= 0) { blow(u, t, n); return; }
    // spacing: close in, circle a little while waiting for the next blow, step back when too close for it
    const hold = (q.long ? q.best + 0.6 * q.long : q.best) + (u.cd > 0.3 ? 0.45 : 0), v = u.speed * u.haste, near = q.near + 0.12 * (q.far - q.near); if (l > hold + 0.12) { const run = gap > reach(u) + 2.2 ? 1 : 0.62; go(u, dir, v * run, dt); } else if (l < near && (u.cd > 0.15 || w === 1)) go(u, dir + PI, v * 0.5, dt); else { u.orb = (u.orb || 0) - dt; if (u.orb <= 0) { u.orb = rand(0.7, 1.8); u.orbD = chance(0.35) ? 0 : chance(0.5) ? 1 : -1; } go(u, dir + (PI / 2) * u.orbD, u.orbD ? v * 0.25 : 0, dt); }
  };
  // strikes at somebody at once (the fighter the player leads). With `step` it returns false when no strike would get there yet: step closer first
  const strike = (u, t, step) => { if (t.dummy) { const D = u.def, n = able(u, DW.pick(D.moves || ['slash', 'back'])), sp = speedOf(u, D); u.cd = A.list[n].t / sp + 0.2; return A.start(u, n, { speed: sp, target: t }); } const n = plan(u, t, true); if (!n) return null; if (step && T.when(u, t, n.name, n, speedOf(u, u.def)) < 0) return false; return blow(u, t, n); }; I.strike = strike;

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

  // ---- no legs left ---- he crawls to whoever is nearest and goes for the legs. Who has a gun goes on shooting from the ground
  const creep = (u, dt) => { u.think = (u.think || 0) - dt; if (u.think <= 0 || !u.target || u.target.dead || u.target.gone) { u.think = rand(0.4, 0.8); choose(u); } const t = u.target; if (t) I.creep(u, t, t.p, true, dt); }, last = [0, 0, 0], hand = [0, 0, 0];
  I.creep = (u, t, to, hit, dt) => { // t: whom (or nobody), to: where he crawls, hit: may he strike
    const c = u.creep || (u.creep = { at: 0, to: [0, 0, 0], go: true, hit: null, aim: null }), s = u.size, sh = u.def.shoot; c.at = W.tick; V.copy(c.to, to); c.go = true; c.aim = null; if (!t || t.dummy) { c.hit = null; return; } M.at(u, CHE, [0, 0.19, 0], eye); if (u.modeT > 1.1) for (const k of [0, 1]) if (u.armed[k] && !(u.weapon[k] && u.weapon[k].keep) && !(k === 0 && sh && !sh.move && !sh.go)) W.drop(u, k); // a long blade is no use down here
    if (sh && !sh.move && !sh.go && u.armed[0] && u.shotsLeft !== 0 && M.armOk(u, 0) && gapTo(u, t) < sh.range * 0.9) { W.chest(t, te); if (S.sees(eye, te)) { c.go = false; c.hit = null; c.aim = te.slice(); if (hit && u.cd <= 0 && u.modeT > 1.6 && abs(wrap(atan2(te[0] - eye[0], te[2] - eye[2]) - u.h)) < 0.5) { fire(u, t, sh); u.burst = (u.burst === undefined ? sh.burst || 1 : u.burst) - 1; if (u.burst > 0) u.cd = sh.gap || 0.09; else { u.burst = sh.burst || 1; u.cd = (rand(1.3, 1.9) * (sh.wait || 0.8)) / (u.rate * u.haste); } } return; } }
    let b = 1e9, part = -1; for (let i = 0; i < body.NB; i++) if (R.attached(t, i)) { const d = hypot(t.p[i * 3] - eye[0], t.p[i * 3 + 1] - eye[1], t.p[i * 3 + 2] - eye[2]); if (d < b) { b = d; part = i; } } const far = 0.66 * s + 0.12 * t.size; c.go = b > 0.5 * s + 0.1 * t.size; if (t.fly > 1.2 && b > 2 * s) c.go = gapTo(u, t) > 1.5;
    if (c.hit) { c.hit.t -= dt; V.set(c.hit.p, t.p[c.hit.part * 3], t.p[c.hit.part * 3 + 1], t.p[c.hit.part * 3 + 2]); if (c.hit.t <= 0) { M.at(u, c.hit.k ? body.LAL : body.LAR, [0, -0.3, 0], hand); V.sub(last, u.p.subarray(0, 3), t.p.subarray(0, 3)); last[1] = 0; V.norm(last, last); if (b < far * 1.15) { C.hurt(t, { by: u, b: c.hit.part, p: hand.slice(), d: [last[0], 0.05, last[2]], dmg: (u.def.dmg || 13) * 0.75 * u.power, imp: 75 * s * s, kind: u.def.claws ? 'cut' : 'blunt', stagger: (0.3 * s) / t.size, melee: true }); } c.hit = null; } return; }
    if (hit && b < far && u.cd <= 0) { const k = M.armOk(u, 0) && (chance(0.5) || !M.armOk(u, 1)) ? 0 : 1; if (M.armOk(u, k)) { c.hit = { t: 0.24, k, part, p: [t.p[part * 3], t.p[part * 3 + 1], t.p[part * 3 + 2]] }; u.cd = rand(0.9, 1.5); } }
  };

  // ---- powers ---- each: { id, cd, first, min, max, when(u, t, gap), move, speed, go(u, t, act), during, ult }
  const power = (u, t, gap, dt) => {
    const l = u.def.powers; if (!l) return false; if (u.pw === undefined) { u.pw = 0; for (const p of l) u.cds[p.id] = (p.first === undefined ? p.cd * 0.35 : p.first) * rand(0.8, 1.2); } for (const p of l) { if (u.cds[p.id] > 0 || (p.min && gap < p.min) || (p.max && gap > p.max) || (p.ground && u.fly > 0.5) || (p.when && !p.when(u, t, gap))) continue; if (p.sight && !S.sees(W.headAt(u, eye), W.chest(t, te))) continue; return I.use(u, p, t); } return false;
  };
  I.use = (u, p, t) => {
    u.cds[p.id] = p.cd * rand(0.9, 1.15) / u.rate; if (!p.move) { p.go(u, t, null); return p.brief ? false : true; } A.start(u, p.move, { speed: (p.speed || 1) * (p.hasty === false ? 1 : sqrt(u.haste)), target: t, sure: p.sure !== false, power: p, go: (x, a) => p.go(u, a.target && !a.target.gone ? a.target : u.target, a), during: p.during ? (x, a, d) => p.during(u, a.target, a, d) : null, end: p.end ? () => p.end(u) : null }); if (p.pre) p.pre(u, t, u.act); if (p.ult) W.fx('ult', { u, t, p, dur: A.list[p.move].t / (p.speed || 1) }); u.cd = max(u.cd, 0.3); return true;
  };

  // ---- nothing left to fight ----
  const atPeace = (u, dt) => {
    u.alert = 0; u.look = null; u.want[0] = u.want[1] = 0; if (u.def.fly) u.fly = max(0.05, u.fly - dt * 0.8);
    if (W.endless && !W.over) { const x = u.home[0] - u.p[0], z = u.home[2] - u.p[2], d = hypot(x, z), far = u.back ? 0.35 : 1.6; u.back = d > far * u.size; if (u.back) { u.face = atan2(x, z); go(u, u.face, min(u.speed * 0.55, 1.2 + d * 0.5, 3.4 * u.size), dt); } else u.face = u.homeH; }
    if (W.over && W.over.team === u.team && !u.act && !u.cheered && W.time - W.over.at > 0.6 + (u.id % 7) * 0.13) { u.cheered = true; if (!u.def.stoic && chance(0.7)) A.start(u, 'raise', { speed: 0.75 }); } };
  I.idle = (u, dt) => { u.want[0] = u.want[1] = 0; u.face = u.homeH; u.alert = 0; u.gaze = (u.gaze || 0) - dt; if (u.gaze <= 0) { u.gaze = rand(1.5, 5); const a = u.homeH + (chance(0.4) ? rand(-0.9, 0.9) : 0); u.look = [u.p[0] + sin(a) * 8, u.p[1] + 0.7 * u.size + rand(-0.6, 0.8), u.p[2] + cos(a) * 8]; } if (u.def.fly) u.fly = 0.12; const dx = u.home[0] - u.p[0], dz = u.home[2] - u.p[2]; if (hypot(dx, dz) > 0.5 * u.size && u.mode === 'stand') { u.want[0] = dx * 1.5; u.want[1] = dz * 1.5; } };
})();
