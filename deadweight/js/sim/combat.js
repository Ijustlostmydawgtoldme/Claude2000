// Blows: finds out what a swung weapon, fist or foot really touches, and what that does to the body it hits.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, phys: P, ragdoll: R, motor: M, moves: A, world: W, body, segseg, clamp, sat, lerp, smooth, rand, chance, emit } = DW;
  const { B, NB, PEL, BEL, CHE, HEA, UAL, LAL, UAR, LAR, THL, CAL, FOL, THR, CAR, FOR } = body, { min, max, sqrt, abs, hypot, ceil } = Math;
  const C = (DW.combat = {});

  // how much a blow to each part matters, and how much each part takes before it breaks or comes off (share of full health)
  const WORTH = new Float32Array(NB); WORTH[PEL] = 0.9; WORTH[BEL] = 1; WORTH[CHE] = 1; WORTH[HEA] = 2.1; for (const i of [UAL, UAR, THL, THR]) WORTH[i] = 0.7; for (const i of [LAL, LAR, CAL, CAR]) WORTH[i] = 0.55; WORTH[FOL] = WORTH[FOR] = 0.4;
  const TOUGH = new Float32Array(NB).fill(9); TOUGH[HEA] = 0.75; for (const i of [UAL, UAR]) TOUGH[i] = 0.5; for (const i of [LAL, LAR]) TOUGH[i] = 0.38; for (const i of [THL, THR]) TOUGH[i] = 0.7; for (const i of [CAL, CAR]) TOUGH[i] = 0.5; TOUGH[FOL] = TOUGH[FOR] = 0.4;
  const TWIN = { [UAL]: LAL, [UAR]: LAR, [THL]: CAL, [THR]: CAR };

  // ---- capsules of a fighter in the world, worked out once per step when needed ----
  const caps = (u) => { if (u.capT === W.tick) return u.caps; const l = u.caps || (u.caps = B.flatMap((b, i) => b.caps.map((c) => ({ i, c, a: [0, 0, 0], b: [0, 0, 0], r: c.r * u.size })))); for (const k of l) { M.at(u, k.i, k.c.a, k.a); M.at(u, k.i, k.c.b, k.b); } u.capT = W.tick; return l; };
  C.caps = caps;
  // which part of a fighter is closest to a point
  C.partAt = (u, p) => { let best = 9e9, i = CHE; for (const k of caps(u)) { if (!R.attached(u, k.i)) continue; const d = segseg(SS, p, p, k.a, k.b)[0] - k.r; if (d < best) { best = d; i = k.i; } } return i; };

  // ---- the swing ----
  const SS = [0, 0, 0], ho = { p: [0, 0, 0], q: [0, 0, 0, 1] }, a = [0, 0, 0], b = [0, 0, 0], t3 = [0, 0, 0], cut = [0, 0, 0], dir = [0, 0, 0], FD = [0, 0, 0];
  const seg = () => ({ a: [0, 0, 0], b: [0, 0, 0], a0: [0, 0, 0], b0: [0, 0, 0], r: 0.05, live: false });
  const LIMBS = { fr: [LAR, [0, -0.2, 0], [0, -0.38, 0], 0.075], fl: [LAL, [0, -0.2, 0], [0, -0.38, 0], 0.075], kr: [CAR, [0, -0.25, 0], [0, -0.47, 0.06], 0.1], kl: [CAL, [0, -0.25, 0], [0, -0.47, 0.06], 0.1], nr: [THR, [0, -0.3, 0], [0, -0.45, 0], 0.12], head: [HEA, [0, 0.1, 0.02], [0, 0.2, 0.06], 0.12] };
  const place = (u, s, w) => { // where the striking thing is right now
    if (w === 'r' || w === 'l') { const k = w === 'l' ? 1 : 0, g = u.weapon[k]; if (!g || !u.armed[k] || (u.away && u.away[k])) return place(u, s, k ? 'fl' : 'fr'); W.hand(u, k, ho); const z = u.size, f = g.from === undefined ? 0.1 : g.from, B2 = g.axis === 2; Q.rot(t3, ho.q, B2 ? [0, 0, f] : [0, f, 0]); V.adds(s.a, ho.p, t3, z); Q.rot(t3, ho.q, B2 ? [0, 0, g.to] : [0, g.to, g.ez || 0]); V.adds(s.b, ho.p, t3, z); s.r = (g.r || 0.03) * z + 0.02; return g; }
    if (w === 'shield') { W.hand(u, 1, ho); const g = u.shield || { rad: 0.3 }; Q.rot(t3, ho.q, [0.1, -g.rad * 0.7, -0.1]); V.adds(s.a, ho.p, t3, u.size); Q.rot(t3, ho.q, [0.1, g.rad * 0.7, -0.1]); V.adds(s.b, ho.p, t3, u.size); s.r = 0.16 * u.size; return g; }
    const l = LIMBS[w]; if (w[0] === 'f' && u.long) { const k = u.long[w === 'fl' ? 1 : 0]; M.at(u, l[0], [0, l[1][1] * k, 0], s.a); M.at(u, l[0], [0, l[2][1] - (k - 1) * body.armF, 0], s.b); } else { M.at(u, l[0], l[1], s.a); M.at(u, l[0], l[2], s.b); } s.r = l[3] * u.size * (u.fistK || 1); return u.def.fist || null;
  };
  C.place = place;

  C.sweep = (dt) => {
    for (let n = 0; n < W.units.length; n++) {
      const u = W.units[n], act = u.act; if (!act || u.dead || u.held) { if (u.sw) u.sw[0].live = u.sw[1].live = false; continue; } const m = act.m; if (!m.live) continue;
      const on = act.k >= m.live[0] && act.k <= (act.k1 || m.live[1]), sw = u.sw || (u.sw = [seg(), seg()]), which = m.w === 'both' ? (u.armed[0] && u.armed[1] ? ['r', 'l'] : ['fr', 'fl']) : m.whirl && u.armed[1] ? ['r', 'l'] : [m.left && m.w === 'kr' ? 'kl' : m.w];
      for (let k = 0; k < which.length; k++) { const s = sw[k]; V.copy(s.a0, s.a); V.copy(s.b0, s.b); const g = place(u, s, which[k]); if (on && s.live) strike(u, act, s, g, dt); else if (on) { if (!act.swung) { act.swung = true; W.fx('swing', { u, p: s.b.slice(), m, g }); } } s.live = on; }
      if (m.multi && on && act.done && W.time - act.lastHit > m.multi / act.speed) act.done.clear();
    }
  };
  const strike = (u, act, s, g, dt) => {
    const m = act.m, z = u.size, tip = V.dist(s.b, s.b0), steps = clamp(ceil(tip / 0.16), 1, 7), far = V.dist(s.a, s.b) + tip + 1.2; let wallAt = 2;
    const foes = W.units; for (let i = 0; i < foes.length; i++) {
      const t = foes[i]; if (t === u || t.team === u.team || (act.done && act.done.has(t))) continue; if (t.dead && (W.time - t.diedAt > 1.2)) continue; const pc = PEL * 3, dx = t.p[pc] - s.a[0], dy = t.p[pc + 1] - s.a[1], dz = t.p[pc + 2] - s.a[2]; if (dx * dx + dy * dy + dz * dz > (far + t.size * 1.1) ** 2) continue;
      let hitAt = -1, part = 0, depth = 9; const list = caps(t);
      for (let k = 1; k <= steps && hitAt < 0; k++) { const f = k / steps; V.lerp(a, s.a0, s.a, f); V.lerp(b, s.b0, s.b, f); for (const c of list) { const d = segseg(SS, a, b, c.a, c.b)[0] - s.r - c.r; if (d < 0 && d < depth) { depth = d; hitAt = f; part = c.i; V.lerp(cut, c.a, c.b, SS[2]); V.lerp(t3, a, b, SS[1]); act.along = SS[1]; } } }
      if (hitAt < 0) continue; const way = V.sub(t3, t3, cut); V.norm(way, way); const cr = B[part].caps[0].r * t.size; const p = [cut[0] + way[0] * cr, cut[1] + way[1] * cr, cut[2] + way[2] * cr];
      (act.done = act.done || new Set()).add(t); act.lastHit = W.time; V.sub(dir, V.lerp([], s.a, s.b, act.along), V.lerp([], s.a0, s.b0, act.along)); const v = V.len(dir) / dt; if (v > 0.5) V.norm(dir, dir); DW.fwd(FD, u.h); const fb = m.pierce ? 1.6 : 0.55; V.adds(dir, dir, FD, fb); dir[1] += (m.lift || 0) * 0.9 + 0.06; V.norm(dir, dir); land(u, t, act, g, part, p, dir.slice(), v);
    }
    if (W.hitProps && !act.wall) { const d = V.sub([], s.b, s.a), h = P.ray(s.a, d, P.cat.PROP | P.cat.WORLD); if (h && h.tag && h.tag.prop) { act.wall = true; V.sub(dir, s.b, s.b0); V.norm(dir, dir); DW.fwd(FD, u.h); V.adds(dir, dir, FD, 0.6); W.hitProps(h.tag.prop, { p: h.p.slice(), d: V.norm([], dir), dmg: u.power * ((g && g.dmg) || u.def.dmg || 15) * (m.k || 1), by: u }); } else if (h && h.p[1] < u.gy + 0.25 * z && m.quake && !act.quaked && act.k > 0.5) { act.quaked = true; W.fx('thud', { p: h.p.slice(), r: 0.6 * z, u }); } }
  };
  const land = (u, t, act, g, part, p, d, v) => {
    const m = act.m, z = u.size, kind = m.kind || (m.pierce ? 'pierce' : (g && g.kind) || 'blunt'), base = ((g && g.dmg) || u.def.dmg || 14) * (m.k || 1) * u.power, kg = g && m.w !== 'fr' && m.w !== 'fl' && m.w[0] !== 'k' ? (g.kg || 1.6) : u.def.fistKg || 2.2;
    const o = { by: u, b: part, p, d, dmg: base * rand(0.88, 1.12), imp: (32 + 30 * kg * (m.k || 1)) * u.power ** 0.5 * z ** 2.5 * (u.def.shove || 1), kind, lift: m.lift || 0, melee: true, v, m, g };
    if (guards(t, u, o)) { act.speed *= 0.6; if (!m.heavy) act.k = max(act.k, 0); C.blocked(t, u, o); return; }
    C.hurt(t, o); if (u.def.onHit) u.def.onHit(u, t, o); if (g && g.onHit) g.onHit(u, t, o);
  };

  // ---- guarding ----
  const guards = (t, u, o) => { if (t.dead || t.held || t.mode !== 'stand' || t.bal < 0.2 || t.stun > 0) return false; const dx = o.by.p[0] - t.p[0], dz = o.by.p[2] - t.p[2], l = hypot(dx, dz) || 1, face = (Math.sin(t.h) * dx + Math.cos(t.h) * dz) / l; if (face < 0.2) return false; if (t.act && t.act.m.name === 'guard') return true; if (t.shield && !t.act && !R_broken(t) && o.by.size < t.size * 1.7) return chance(0.5); return false; };
  const R_broken = (t) => t.broken[LAL] || t.broken[UAL] || !R.attached(t, LAL);
  C.blocked = (t, u, o) => { const dv = o.imp / t.mass; t.bal -= (dv * 0.16) / t.poise; W.push(t, o.d[0] * dv * 0.5, 0, o.d[2] * dv * 0.5); t.rx.flinch = max(t.rx.flinch, 0.3); t.rx.fx = o.d[0]; t.rx.fz = o.d[2]; W.fx('clang', { p: o.p, d: o.d, t, u, hard: t.shield ? 1 : 0, big: dv }); if (u.size < 1.6 * t.size && dv < 4) { u.bal -= 0.12 / u.poise; u.rx.flinch = max(u.rx.flinch, 0.2); } };

  // ---- what a blow does ----
  const PROTECT = { cut: 1, blunt: 0.6, pierce: 0.6, burn: 0.5, shock: 0.25, blast: 0.7, force: 0, ice: 0.3, soul: 0 };
  // o: { by, b: body part, p: where, d: direction, dmg, imp: push in N s, kind, lift }
  // who strikes out of hiding can be seen for a moment
  const show = (u) => { let left = 1.7; u.revealed = true; const k = (u.showN = (u.showN || 0) + 1); W.hooks.push((dt) => { if ((left -= dt) > 0) return true; if (!u.gone && !u.dead && u.showN === k) u.revealed = false; return false; }); };
  C.hurt = (t, o) => {
    if (t.gone || t.dummy) return 0; if (t.held && !o.now) { (t.owed = t.owed || []).push(o); return 0; } if (o.b === undefined) o.b = o.p ? C.partAt(t, o.p) : CHE; if (!o.p) o.p = W.chest(t); if (!o.d) o.d = [0, 0, 0]; if (!t.dead) for (const w of t.wards) if (w(t, o) === false) return 0;
    if (o.imp > 40 * t.mass) o.imp = 40 * t.mass; const part = o.b, kind = o.kind || 'blunt', dv = (o.imp || 0) / t.mass, arm = clamp(t.armor * (PROTECT[kind] === undefined ? 1 : PROTECT[kind]), 0, 0.95); let dmg = (o.dmg || 0) * (1 - arm) * (o.flat ? 1 : WORTH[part]) * (o.by && o.by.st.weak ? 0.6 : 1) * (t.player ? 0.62 : 1) * (t.mode === 'stand' || o.flat ? 1 : 2 / (1 + (t.firm || 1)));
    if (t.st.ice > 0 && dmg > 0) dmg *= 1.5; if (W.rush > 1) dmg *= W.rush; if (dmg > 0) { W.hurtAt = W.time; if (o.by && o.by.hidden && !o.by.revealed && !t.dead) show(o.by); }
    // the push: part of it where it landed (that turns the body), the rest on the whole body
    if (o.imp) { const k = o.imp * (t.mode === 'stand' ? 0.3 : 0.45), d = o.d, lim = t.kg[part] * 26, kk = min(k, lim); P.pushAt(t.bodies[part], d[0] * kk, d[1] * kk, d[2] * kk, o.p[0], o.p[1], o.p[2]); const r = (o.imp - kk) / t.mass; if (r > 0.05) W.push(t, d[0] * r, d[1] * r + (o.lift || 0) * dv * 0.45, d[2] * r); t.weak[part] = max(t.weak[part], sat(dv * 0.45)); const up = B[part].up; if (up > 0) t.weak[up] = max(t.weak[up], sat(dv * 0.25)); }
    if (t.dead) { if (dmg > 0) { t.ph[part] += dmg / t.maxHp; gore(t, part, kind, dmg, o); } return 0; }

    t.hp -= dmg; t.lastBy = o.by || t.lastBy; t.hurtAt = W.time; if (o.by && dmg > 0) o.by.dealt += min(dmg, t.hp + dmg); const share = dmg / t.maxHp, rx = t.rx;
    // sense of balance
    const shock = ((dv * 0.34 + (o.stagger || 0)) / t.poise) * (t.fresh > 0 ? 0.3 : 1); t.bal -= shock; if (shock > 0.06 || share > 0.1) { rx.flinch = clamp(rx.flinch + shock * 1.4 + share, 0, 1); rx.fx = o.d[0]; rx.fz = o.d[2]; }
    if (shock > 0.3 && t.mode === 'stand') { t.stag = max(t.stag, 0.25 + min(0.6, shock * 0.5)); if (t.act && !t.act.m.fast && !t.act.sure && shock * 1.3 > rand(0.2, 0.7) * t.poise) { A.stop(t); t.cd = max(t.cd, 0.25); } }
    if (t.bal <= 0 && t.mode === 'stand' && !t.noFall) { M.go(t, 'fall'); A.stop(t); t.down = clamp(0.3 + shock * 0.35 + share, 0.35, 1.9) / (t.agile || 1); }
    // a hand goes to the wound
    if (share > 0.09 && !t.def.stoic && (kind === 'cut' || kind === 'pierce' || kind === 'blunt' || kind === 'blast') && !t.act) { let k = part === LAL || part === UAL ? 0 : 1; if (t.armed[k] && !t.armed[1 - k]) k = 1 - k; if (!(part === (k ? LAL : LAR) || part === (k ? UAL : UAR)) && (!t.armed[k] || (t.weapon[0] && t.weapon[0].two && k === 1))) { const l = [0, 0, 0]; V.sub(l, o.p, [t.p[part * 3], t.p[part * 3 + 1], t.p[part * 3 + 2]]); Q.unrot(l, M.quat(t, part, [0, 0, 0, 1]), l); V.mul(l, l, 1 / t.size); rx.clutch = { t: rand(1.2, 2.6), k, b: part, at: l }; } }
    t.ph[part] += dmg / t.maxHp; W.fx('hit', { t, by: o.by, p: o.p, d: o.d, kind, dmg, share, part, dv, big: o.big, melee: o.melee, quiet: o.quiet }); gore(t, part, kind, dmg, o);
    if (o.burn && !t.def.fireproof) t.st.burn = max(t.st.burn || 0, o.burn); if (o.shock) rx.shock = max(rx.shock, o.shock / t.poise); if (o.stun) { t.stun = max(t.stun, o.stun); }
    if (t.hp <= 0) C.die(t, o); return dmg;
  };

  // wounds, broken bones, limbs coming off
  const gore = (t, part, kind, dmg, o) => {
    const share = dmg / t.maxHp, ph = t.ph[part] * (t.dead ? 1.5 : 1), sharp = kind === 'cut' || o.sever, hard = kind === 'blunt' || kind === 'blast' || kind === 'force'; if (share > 0.03 && !o.dry && (sharp || kind === 'pierce' || (hard && share > 0.14))) { const l = V.sub([], o.p, [t.p[part * 3], t.p[part * 3 + 1], t.p[part * 3 + 2]]); Q.unrot(l, M.quat(t, part, [0, 0, 0, 1]), l); V.mul(l, l, 1 / t.size); t.wounds.push({ b: part, p: l, r: clamp(0.05 + share * 0.16, 0.05, 0.13) }); if (t.wounds.length > 8) t.wounds.shift(); t.woundV = (t.woundV || 0) + 1; }
    if (t.def.whole) return; const limit = TOUGH[part] * (t.def.tough || 1);
    if (part === PEL || part === BEL || part === CHE) { if (kind === 'blast' && t.dead && share > 0.55 && !o.whole) for (const i of [UAL, UAR, THL, THR, HEA]) if (chance(0.3 * min(2, share))) C.sever(t, i, o); return; }
    if (ph < limit) return;
    if (sharp || (kind === 'blast' && share > 0.3) || (hard && t.dead && share > 0.9)) { if (part === HEA && (t.hp > 0 || (!o.sever && !chance(o.g && o.g.two ? 0.7 : 0.3)))) return; C.sever(t, part, o); } else if (hard && !t.broken[part]) { if (part === HEA && t.hp > 0) return; C.snap(t, part, o); }
  };
  C.snap = (t, part, o = {}) => { if (t.broken[part] || !t.joints[part]) return; t.broken[part] = 1; if (part !== HEA || t.hp <= 0) R.snap(t, part); const q = part * 3; W.fx('crack', { t, part, p: [t.p[q], t.p[q + 1], t.p[q + 2]], d: o.d }); if ((part === LAR || part === UAR) && t.armed[0]) { W.drop(t, 0); } if ((part === LAL || part === UAL) && t.armed[1]) W.drop(t, 1); if (part === LAL || part === UAL) t.freeL = true; if (part >= THL && t.mode === 'stand') { t.bal = 0; M.go(t, 'fall'); t.down = 1; A.stop(t); } if (!t.dead && !t.def.stoic && (part === LAR || part === UAR || part === LAL || part === UAL)) t.rx.clutch = { t: 4, k: part === LAR || part === UAR ? 1 : 0, b: part, at: [0, -0.12, 0] }; };
  C.sever = (t, part, o = {}) => {
    if (!t.joints[part] || part < HEA) return; const q = part * 3, p = [t.p[q], t.p[q + 1], t.p[q + 2]]; if ((part === LAR || part === UAR)) W.drop(t, 0); if (part === LAL || part === UAL) { W.drop(t, 1); t.freeL = true; } R.sever(t, part); t.wounds.push({ b: part, p: [0, 0, 0], r: 0.11 }, { b: B[part].up, p: B[part].pin.slice(), r: 0.12 }); while (t.wounds.length > 8) t.wounds.shift(); t.woundV = (t.woundV || 0) + 1; t.bleed = t.bleed || []; t.bleed.push({ b: B[part].up, p: B[part].pin.slice(), t: rand(2.5, 4), d: part >= THL || (part >= UAL && part <= LAR) ? [0, -1, 0] : [0, 1, 0] });
    if (o.d) { const k = t.kg[part] * rand(2, 5); P.push(t.bodies[part], o.d[0] * k, (abs(o.d[1]) * 0.5 + 0.6) * k, o.d[2] * k); } W.fx('sever', { t, part, p, d: o.d || [0, 1, 0] }); if (part >= THL && t.mode === 'stand') { t.bal = 0; M.go(t, 'fall'); t.down = 1.2; A.stop(t); } if (!t.dead) { t.st.bleed = max(t.st.bleed || 0, 6); if (part === HEA) { t.hp = 0; C.die(t, o); } }
  };

  // ---- death ----
  C.die = (t, o = {}) => {
    if (t.dead) return; for (const w of t.def.lastStand ? [t.def.lastStand] : []) if (w(t, o) === false) return; t.dead = true; t.hp = 0; t.diedAt = W.time; A.stop(t); t.fly = 0; t.pose = null; t.rx.choke = 0; if (t.pin) C.letGo(t); const l = W.alive[t.team], i = l.indexOf(t); if (i >= 0) l.splice(i, 1); const by = o.by || t.lastBy; if (by && by !== t) { by.kills++; if (by.def.onKill) by.def.onKill(by, t, o); }
    const dv = (o.imp || 0) / t.mass, up = t.mode === 'stand' && dv < 2.2 && o.kind !== 'blast' && o.kind !== 'fall' && !o.heavy; t.stay = up && chance(0.55) && !t.def.stoic && o.b !== HEA; t.throes = t.throes0 = t.stay ? rand(1.3, 2.6) : o.b === HEA || dv > 5 ? rand(0.3, 0.8) : rand(0.8, 2); if (!t.joints[HEA]) t.throes = t.throes0 = rand(0.25, 0.6);
    M.go(t, 'dead'); if (!t.stay || chance(0.5)) { if (!(t.weapon[0] && t.weapon[0].keep)) W.drop(t, 0); W.drop(t, 1); } else W.hooks.push(after(rand(0.5, 1.2), () => { if (!t.gone) { W.drop(t, 0); W.drop(t, 1); } })); t.fade = W.endless ? rand(9, 14) : 0; W.fx('die', { t, by, o, p: o.p || W.chest(t) }); emit('death', t, by, o); if (t.def.onDeath) t.def.onDeath(t, by, o);
  };
  const after = (s, f) => { const at = W.time + s; return () => { if (W.time < at) return true; f(); return false; }; }; C.after = (s, f) => W.hooks.push(after(s, f));
  C.vanish = (t) => { W.fx('vanish', { t, p: W.chest(t) }); t.dead = true; const l = W.alive[t.team], i = l.indexOf(t); if (i >= 0) l.splice(i, 1); W.remove(t); };
  // every bone that only broke is whole again
  C.mend = (t) => { for (let i = 1; i < NB; i++) if (t.broken[i] && t.joints[i]) { t.broken[i] = 0; R.mend(t, i); } t.st.bleed = 0; };
  C.heal = (t, n) => { if (!t.dead) t.hp = min(t.maxHp, t.hp + n); };
  // nobody holds on for ever: not without a move, not lying on the ground, and never longer than four seconds
  C.holds = (u, dt) => { const p = u.pin, v = u.grabbed; if (p) { p.idle = u.act && u.mode === 'stand' ? 0 : (p.idle || 0) + dt; if (p.idle > 0.7 || W.time - (p.at || 0) > 4 || p.t.gone) C.letGo(u); } if (v && !(v.pin && v.pin.t === u)) u.grabbed = null; };
  C.letGo = (t) => { if (!t.pin) return; for (const j of t.pin.j) P.killJoint(j); const v = t.pin.t; if (v) v.grabbed = null; t.pin = null; };
  // takes hold of someone with a joint between two parts
  C.grab = (u, t, k = LAR, tp = CHE, at = [0, -0.36, 0], to = [0, 0.1, 0]) => { if (t.dummy) return false; if (u.pin) C.letGo(u); if (t.grabbed) return false; M.at(u, k, at, a); M.quat(t, tp, ho.q); const j = P.pin(u.bodies[k], t.bodies[tp], V.mul([], at, u.size), V.mul([], to, t.size), { hertz: 12, drag: 20 * t.heavy }); u.pin = { j: [j], t, at: W.time, idle: 0 }; t.grabbed = u; A.stop(t); return true; };

  // ---- burning, freezing, bleeding: things that go on for a while ----
  C.status = (u, dt) => {
    const s = u.st; if (u.bleed) for (let i = u.bleed.length - 1; i >= 0; i--) { const l = u.bleed[i]; l.t -= dt; if ((W.tick + i) % 3 === 0) { M.at(u, l.b, l.p, a); Q.rot(b, M.quat(u, l.b, ho.q), l.d); W.fx('spurt', { t: u, p: a.slice(), d: b.slice(), k: min(1, l.t) * (0.6 + 0.4 * Math.sin(W.time * 11)) }); } if (l.t <= 0) u.bleed.splice(i, 1); }
    if (s.burn > 0) { s.burn -= dt; u.rx.burn = u.dead ? 0 : u.def.stoic ? 0 : s.burn; if (W.tick % 12 === u.id % 12) { if (!u.dead) C.hurt(u, { dmg: (min(u.maxHp * 0.006, 5) + 2.2) * (s.burnK || 1), kind: 'burn', b: CHE, by: s.burnBy, flat: true, dry: true, quiet: true }); } } else if (u.rx.burn) u.rx.burn = 0;
    if (u.dead) return; if (u.lame) { if (!(s.bleed > 0.3)) s.bleed = 0.3; if (u.bleed) for (const l of u.bleed) if (l.t < 0.3) l.t = 0.3; } if (s.bleed > 0) { /* who cannot stand any more bleeds until the end */ s.bleed -= dt; if (W.tick % 30 === u.id % 30) C.hurt(u, { dmg: u.maxHp * 0.012, kind: 'soul', flat: true, dry: true, quiet: true }); }
    if (s.ice > 0) { s.ice -= dt; if (s.ice <= 0 && u.mode === 'frozen') { M.go(u, 'fall'); u.down = 0.5; W.fx('thaw', { t: u }); } } if (s.slow > 0) s.slow -= dt; if (s.web > 0) { s.web -= dt; } if (s.weak > 0) s.weak -= dt; if (s.regen) C.heal(u, s.regen * dt); if (u.def.regen) C.heal(u, u.def.regen * dt);
  };
  C.freeze = (t, time, by) => { if (t.dead || t.dummy || t.def.iceproof) return; t.st.ice = max(t.st.ice || 0, time / sqrt(t.poise)); if (t.mode !== 'frozen') { M.go(t, 'frozen'); A.stop(t); for (let i = 1; i < NB; i++) { R.muscle(t, i, 22, 60 * t.heavy); } W.fx('freeze', { t }); } };
})();
