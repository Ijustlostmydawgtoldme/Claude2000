// Building blocks for special powers: energy balls, shockwaves, lightning, teleports, leaps, summoned helpers, telekinesis.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, phys: P, ragdoll: R, motor: M, moves: A, world: W, shots: S, combat: C, ai: I, body, clamp, rand, chance, fwd } = DW, { NB, PEL, CHE, HEA, LAR, LAL } = body, { sin, cos, hypot, atan2, sqrt, max, min, abs, PI } = Math;
  const X = (DW.pow = {}), ho = { p: [0, 0, 0], q: [0, 0, 0, 1] }, SOLID = P.cat.WORLD | P.cat.PROP;
  X.hand = (u, k = 0) => { W.hand(u, k, ho); return ho.p.slice(); };
  X.mid = (u, f = 0.1) => { const a = X.hand(u, 0), b = X.hand(u, 1), h = fwd([0, 0, 0], u.h); return [(a[0] + b[0]) / 2 + h[0] * f * u.size, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + h[2] * f * u.size]; };
  X.front = (u, d = 0.6, y = 0) => { const c = W.chest(u), h = fwd([0, 0, 0], u.h); return [c[0] + h[0] * d * u.size, c[1] + y * u.size, c[2] + h[2] * d * u.size]; };
  X.feet = (u) => [u.p[0], u.gy, u.p[2]];
  X.dir = (from, t, part = CHE) => { const i = part * 3; return V.norm([], [t.p[i] - from[0], t.p[i + 1] - from[1], t.p[i + 2] - from[2]]); };
  X.face = (u, t) => atan2(t.p[0] - u.p[0], t.p[2] - u.p[2]);
  X.alive = (t) => t && !t.dead && !t.gone;
  X.foes = (u, p, r) => { const l = []; W.around(p, r, (t, d) => { if (t.team !== u.team && !t.dead) l.push([d, t]); }); return l.sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
  X.after = (s, f) => C.after(s, f);
  // repeats f every `gap` seconds for `time` seconds while the fighter lives
  X.during = (u, time, gap, f, end) => { let t = 0, n = 0; W.hooks.push((dt) => { if (!X.alive(u) || t >= time) { if (end) end(); return false; } t += dt; while (n * gap <= t && n * gap < time) { f(n, t); n++; } return true; }); };

  // a ball of energy. o: v, r, dmg, imp, look, kind, burn, blast, home, g, pierce, from, spread
  X.ball = (u, t, o) => { const from = o.from || X.hand(u, o.k || 0), v = o.v || 18, d = o.dir || (t ? S.aim(from, t, v, o.g || 0) : fwd([0, 0, 0], u.h)); if (o.spread) { d[0] += rand(-o.spread, o.spread); d[1] += rand(-o.spread, o.spread) * 0.6; d[2] += rand(-o.spread, o.spread); V.norm(d, d); } return S.fire({ by: u, p: from, v: V.mul([], d, v), r: 0.12, kind: 'burn', target: t, life: 4, ...o, from: undefined }); };
  X.beam = (u, t, o) => { const k = o.hand, from = o.from || ((p) => V.copy(p, k === undefined ? X.mid(u, 0.16) : X.hand(u, k))); return S.beam({ by: u, from, dir: o.dir || ((d) => { const a = from([0, 0, 0]), x = X.alive(u.target) ? u.target : t; if (!x || x.gone) return fwd(d, u.h); return V.copy(d, X.dir(a, x)); }), ...o }); };
  // hits everybody in a cone in front / in a circle around
  const each = (u, t, D, r, o) => { const f = o.fall === 0 ? 1 : 1 - (o.fall || 0.55) * (D / r), d = V.sub([], W.chest(t), o.at || W.chest(u)); V.norm(d, d); d[1] = d[1] * 0.4 + (o.lift === undefined ? 0.3 : o.lift); V.norm(d, d); if (o.pull) { d[0] = -d[0]; d[2] = -d[2]; } C.hurt(t, { by: u, dmg: (o.dmg || 0) * f * u.power, imp: (o.imp || 200) * f, d, kind: o.kind || 'force', flat: true, lift: o.lift || 0.3, stagger: o.stagger, burn: o.burn, shock: o.shock, stun: o.stun, big: true }); if (o.hit) o.hit(t, D); };
  X.cone = (u, o) => { if (o.fx !== 0) W.fx(o.fx || 'wave', { u, p: X.front(u, 0.5), d: fwd([0, 0, 0], u.h), r: o.r || 6, half: o.half || 0.6, look: o.look }); S.cone(u, o.r || 6, o.half || 0.6, (t, D) => each(u, t, D, o.r || 6, o)); X.break(u, X.front(u, (o.r || 6) * 0.4), (o.r || 6) * 0.5, o.dmg || 30); };
  X.ring = (u, p, o) => { const r = o.r || 5; W.fx(o.fx || 'ring', { u, p: p.slice(), r, look: o.look }); for (const t of X.foes(u, p, r)) each(u, t, max(0, V.dist(p, W.chest(t)) - 0.3 * t.size), r, { ...o, at: p }); X.break(u, p, r, o.dmg || 30); };
  X.break = (u, p, r, dmg) => { if (W.blastProps) W.blastProps(p, r, { dmg, by: u, imp: 260 }); };
  // lightning from a hand to a target, and on to others close by
  X.bolt = (u, t, o = {}) => { let a = o.from || X.hand(u, o.k || 0), n = o.jumps || 1, cur = t, dmg = o.dmg || 30; const done = new Set(); while (cur && n-- > 0) { done.add(cur); const b = W.chest(cur); W.fx('bolt', { a: a.slice(), b: b.slice(), look: o.look || 'bolt', u }); C.hurt(cur, { by: u, dmg: dmg * u.power, imp: o.imp || 60, d: V.norm([], V.sub([], b, a)), kind: 'shock', flat: true, shock: o.shock === undefined ? 0.8 : o.shock, stagger: o.stagger || 0.5, big: o.big }); dmg *= 0.75; a = b; cur = X.foes(u, b, o.reach || 4).find((x) => !done.has(x)); } };
  // a strike from the sky
  X.sky = (u, t, o = {}) => { const b = X.alive(t) ? W.chest(t) : t.p0 || [t.p[0], t.p[1], t.p[2]], g = W.ground(b[0], b[2], b[1] + 0.5); const p = [b[0], g === null ? b[1] : g, b[2]]; W.fx('bolt', { a: [p[0] + rand(-3, 3), p[1] + 26, p[2] + rand(-3, 3)], b: p, look: o.look || 'bolt', u, big: true }); S.boom(V.adds([], p, [0, 1, 0], 0.3), { by: u, r: o.r || 2.4, dmg: o.dmg || 60, imp: o.imp || 260, kind: 'shock', shock: 1.2, look: o.boom || 'bolt' }); };

  // ---- moving in an instant ---- finds firm ground near a point
  X.spot = (u, x, z) => { const g = W.ground(x, z, u.p[1] + 3 * u.size, 14 + 6 * u.size); if (g === null) return null; const h = P.ray([u.p[0], u.p[1] + 0.2 * u.size, u.p[2]], [x - u.p[0], 0, z - u.p[2]], P.cat.WORLD); void h; const lim = W.map && W.map.half; if (lim && (abs(x) > lim[0] || abs(z) > lim[1])) return null; return [x, g, z]; };
  X.blink = (u, x, z, h, o = {}) => { const s = X.spot(u, x, z); if (!s) return false; W.fx('blink', { u, p: W.chest(u), look: o.look, out: true }); const keep = { act: u.act, bal: u.bal, face: h === undefined ? u.h : h }; W.place(u, s[0], s[1] + (o.y || 0), s[2], keep.face); u.act = keep.act; u.bal = max(0.6, keep.bal); u.look0 = 0; W.fx('blink', { u, p: W.chest(u), look: o.look }); return true; };
  // next to an enemy: d metres away, a: 0 in front of him, PI behind him
  X.blinkTo = (u, t, d = 1.1, a = PI, o) => { const h = t.h + a, r = d * (u.size + t.size) * 0.5, x = t.p[0] + sin(h) * r, z = t.p[2] + cos(h) * r; return X.blink(u, x, z, atan2(t.p[0] - x, t.p[2] - z), o); };
  // a jump that lands at a target. o: { h: height, short: metres before it, land(u) }
  X.leap = (u, t, o = {}) => { const g = 9.81, h = o.h || 1.6, vy = sqrt(2 * g * h), T = (2 * vy) / g, tx = t.p[0] + (t.vx || 0) * T * 0.6, tz = t.p[2] + (t.vz || 0) * T * 0.6, dx = tx - u.p[0], dz = tz - u.p[2], l = hypot(dx, dz) || 1, D = max(0, l - (o.short === undefined ? 0.8 * (u.size + (t.size || 1)) * 0.5 : o.short)), v = min(o.most || 26, D / T); u.face = u.h = atan2(dx, dz); W.fx('leap', { u, p: X.feet(u) }); return M.leap(u, (dx / l) * v, vy, (dz / l) * v, o.land); };
  // a rush: pushes the fighter along his heading at speed v for a moment, hitting what he meets
  X.rush = (u, t, o = {}) => { const v = o.v || 14, done = new Set(); X.during(u, o.time || 0.35, 1 / 60, () => { if (u.mode !== 'stand') return; u.dash = true; if (X.alive(t) && !o.straight) u.face = u.h = X.face(u, t); const stop = o.stop && X.alive(t) && I.gap(u, t) < o.stop; u.want[0] = sin(u.h) * (stop ? 0 : v); u.want[1] = cos(u.h) * (stop ? 0 : v); if (o.touch) for (const f of X.foes(u, X.front(u, 0.4), o.r || 1)) if (!done.has(f)) { done.add(f); o.touch(f); } }); };

  // ---- hands that are not there ---- pulls or throws a body
  X.pull = (t, to, v, up = 2) => { const d = V.sub([], to, W.chest(t)); V.norm(d, d); const k = t.size > 1.7 ? 0.35 : 1; t.bal = -0.2; if (t.mode === 'stand') { M.go(t, 'fall'); t.down = 0.7; } A.stop(t); W.push(t, d[0] * v * k - t.vx, d[1] * v * 0.5 * k + up * k, d[2] * v * k - t.vz); };
  X.lift = (u, t, time, o = {}) => { if (t.size > (o.most || 1.8) || t.dead) return false; A.stop(t); M.go(t, 'fall'); t.down = 1; t.rx.choke = time; const y0 = (o.y || 1.1) + t.gy + 0.97 * t.size; X.during(u, time, 1 / 60, () => { if (!X.alive(t) || t.held) return; const k = y0 - t.p[1]; for (let i = 0; i < NB; i++) if (R.attached(t, i)) { const m = t.kg[i]; P.force(t.bodies[i], m * (-t.vx * 4), m * (9.81 + clamp(k * 30 - t.vy * 8, -12, 24)), m * (-t.vz * 4)); } t.modeT = 0; }, () => { if (o.end && !t.gone) o.end(t); }); return true; };

  // ---- helpers from nowhere ----
  X.summon = (u, id, n, o = {}) => { const d = typeof id === 'string' ? DW.UNITS[id] : id, out = []; for (let i = 0; i < n; i++) { if (W.units.length >= (W.most || 110)) break; const a = o.ring ? (i / n) * 2 * PI : u.h + PI / 2 + (i - (n - 1) / 2) * 0.9 + (o.ahead ? -PI / 2 : 0), r = o.r || 1.6, x = (o.at ? o.at[0] : u.p[0]) + sin(a) * r, z = (o.at ? o.at[2] : u.p[2]) + cos(a) * r, g = W.ground(x, z, u.p[1] + 2); if (g === null) continue; const s = W.spawn(d, u.team, x, z, u.h, { y: g, master: u, life: o.life }); s.cd = rand(0.2, 0.6); W.fx('blink', { u: s, p: W.chest(s), look: o.look || 'smoke' }); out.push(s); } return out; };
  X.mine = (u) => W.alive[u.team].filter((x) => x.master === u);

  // ---- standing defences ----
  // sends bullets and arrows back or away; how often, and from the front only
  X.deflect = (u, k, look) => { u.reflects = (by, p, dir, o, shot) => { W.fx('clang', { p, d: dir, t: u, u: by, hard: 1, big: 1, look }); if (!by || by.gone) return true; const back = X.dir(p, by); back[0] += rand(-0.25, 0.25); back[1] += rand(-0.1, 0.25); back[2] += rand(-0.25, 0.25); V.norm(back, back); if (shot && shot.v) { V.mul(shot.v, back, V.len(shot.v)); shot.team = u.team; shot.by = u; shot.done = new Set([u]); shot.target = by; shot.age = 0; } else if (chance(0.55)) X.after(0.01, () => S.bullet(u, p, back, { dmg: o.dmg, imp: o.imp, look: o.look, range: 60 })); return true; }; u.wards.push((t, o) => { if (!o.shot || t.mode !== 'stand' || t.stun > 0 || t.st.ice > 0) return true; const dx = o.d[0], dz = o.d[2]; if (dx * sin(t.h) + dz * cos(t.h) > 0.1) return true; return !chance(k); }); };
  // a second skin that soaks up damage and comes back
  X.shield = (u, most, o = {}) => { u.sh = u.shMax = most; u.shT = 0; u.wards.push((t, x) => { if (t.sh <= 0 || x.kind === 'soul') return true; t.shT = W.time; const d = (x.dmg || 0) * (1 - t.armor * 0.5); t.sh -= d; W.fx('shield', { u: t, p: x.p || W.chest(t), look: o.look, gone: t.sh <= 0 }); if (t.sh <= 0) { x.dmg = -t.sh; return true; } if (x.imp) { const k = (x.imp / t.mass) * 0.4; W.push(t, x.d[0] * k, 0, x.d[2] * k); } return false; }); W.hooks.push((dt) => { if (u.dead || u.gone) return false; if (W.time - u.shT > (o.wait || 4) && u.sh < most) { if (u.sh <= 0) u.sh = 1; u.sh = min(most, u.sh + most * dt * (o.rate || 0.4)); } return true; }); };
  // steps out of the way of things that fly
  X.dodge = (u, k) => { u.wards.push((t, o) => { if (!o.shot || t.mode !== 'stand' || t.stun > 0 || t.held || !chance(k)) return true; const s = chance(0.5) ? 1 : -1; W.push(t, cos(t.h) * 2.6 * s, 0, -sin(t.h) * 2.6 * s); t.rx.flinch = 0.2; W.fx('dodge', { u: t, p: o.p }); return false; }); };
  // can still win when he would have died: once (or n times)
  X.undying = (n, f) => (t, o) => { t.lives = t.lives === undefined ? n : t.lives; if (t.lives <= 0 || o.kind === 'fall') return true; t.lives--; f(t, o); return false; };
  // grows or changes for a while
  X.boost = (u, o, time, end) => { const old = {}; for (const k in o) { old[k] = u[k]; u[k] = o[k]; } I.forget(u); u.boosted = true; if (time) X.after(time, () => { if (u.gone) return; for (const k in old) u[k] = old[k]; u.boosted = false; I.forget(u); if (end) end(u); }); };
  X.aura = (u, look, time) => W.fx('aura', { u, look, time });
  X.nextTo = (u, t) => I.gap(u, t) < I.reach(u) * 0.95;
  // takes the weapon out of a hand from afar
  X.disarm = (t, k = 0) => { if (!t.armed[k] || (t.weapon[k] && t.weapon[k].bound)) return false; W.drop(t, k); return true; };
  // another costume in the middle of a fight
  X.look = (u, id) => DW.emit('look', u, id);
  // everything stands still except one fighter and what he throws
  X.timestop = (u, time) => { if (W.freeze) return false; W.fx('timestop', { u, time, p: W.chest(u) }); W.freeze = { u, t: time }; for (const t of W.units) if (t !== u) { A.stop(t); W.hold(t, time); } W.holdThings(true); W.hooks.push((dt) => { W.freeze.t -= dt; for (const t of W.units) if (t !== u && !t.held && W.freeze.t > 0.02) W.hold(t, W.freeze.t); if (W.freeze.t > 0 && !u.dead && !u.gone) return true; for (const t of W.units) if (t.held) t.held = Math.min(t.held, 0.001); W.freeze = null; W.holdThings(false); W.fx('timego', { u, p: W.chest(u) }); return false; }); return true; };
  // spikes that break out of the ground in a line toward someone. o: { n, gap, r, h, dmg, imp, look, wide, each(t) }
  X.spikes = (u, t, o = {}) => { const n = o.n || 7, gap = o.gap || 1.1, h = o.dir === undefined ? atan2(t.p[0] - u.p[0], t.p[2] - u.p[2]) : o.dir, done = new Set(); for (let i = 0; i < n; i++) X.after(0.045 * i, () => { const d = (1.2 + i * gap) * (o.k || 1), x = u.p0x + sin(h) * d + rand(-0.15, 0.15) * (o.wide || 1), z = u.p0z + cos(h) * d + rand(-0.15, 0.15) * (o.wide || 1), y = W.ground(x, z, u.p[1] + 2); if (y === null) return; const H = (o.h || 1.5) * (0.7 + 0.5 * (i / n)) * rand(0.85, 1.15); W.fx('spike', { p: [x, y, z], h: H, r: o.r || 0.4, look: o.look || 'rock', dir: h, u, life: o.life || 2.4 }); for (const f of X.foes(u, [x, y + 0.7, z], (o.r || 0.4) + 0.75)) if (!done.has(f)) { done.add(f); C.hurt(f, { by: u, dmg: (o.dmg || 50) * u.power, imp: o.imp || 320, d: V.norm([], [sin(h) * 0.35, 1, cos(h) * 0.35]), kind: o.kind || 'pierce', lift: 0.8, stagger: 1.2, flat: true, big: true }); if (o.each) o.each(f); } X.break(u, [x, y + 0.5, z], 1, o.dmg || 50); }); u.p0x = u.p[0]; u.p0z = u.p[2]; };
  // copies of a fighter that are made of little more than will
  X.clones = (u, n, o = {}) => { const d = u.def, k = d.clone || (d.clone = { ...d, id: d.id + '-copy', look: d.look || d.id, hp: o.hp || 60, powers: (d.powers || []).filter((p) => p.copy), power: (d.power || 1) * 0.5, poise: 0.8, lastStand: null, start: null, onDeath: (t) => { W.fx('blink', { u: t, p: W.chest(t), look: 'smoke' }); X.after(0.05, () => { if (!t.gone) W.remove(t); }); }, temp: true }); return X.summon(u, k, n, { life: o.life || 12, r: o.r || 1.4, ring: o.ring, look: 'smoke' }); };
  // everybody of the other side that stands in a strip ahead of somebody
  X.strip = (u, h, far, half, f) => { const sx = sin(h), cz = cos(h); for (const t of W.alive[1 - u.team].slice()) { const x = t.p[0] - u.p[0], z = t.p[2] - u.p[2], a = x * sx + z * cz, b = abs(x * cz - z * sx); if (a > -0.5 && a < far && b < half + 0.3 * t.size) f(t, a); } };
  // the strongest enemy in sight
  X.strongest = (u, f = () => true) => { let b = null, m = 0; for (const t of W.alive[1 - u.team]) { const v = (t.hp || 1) * (1 + (t.def.cost || 100) / 900); if (v > m && f(t)) { m = v; b = t; } } return b; };
  // a slash that leaves the blade and flies on
  X.slashwave = (u, t, o = {}) => S.fire({ by: u, p: o.from || X.front(u, 0.7, -0.1), v: V.mul([], o.dir || S.aim(X.front(u, 0.7, -0.1), t, o.v || 22), o.v || 22), r: o.r || 0.55, dmg: o.dmg || 70, imp: o.imp || 220, kind: o.kind || 'cut', look: o.look || 'wind', shape: 'crescent', tilt: o.tilt === undefined ? rand(-0.9, 0.9) : o.tilt, size: o.size || 1, pierce: o.pierce || 4, life: o.life || 1.1, sever: o.sever, burn: o.burn, stagger: o.stagger || 0.8, big: true, onHit: o.onHit });
  void Q; void PEL; void HEA; void LAR; void LAL;
})();
