// Everything that flies or blasts: bullets, arrows, balls of energy, beams, thrown things, explosions.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, phys: P, ragdoll: R, motor: M, world: W, combat: C, body, segseg, clamp, lerp, rand, chance } = DW, { NB, PEL, CHE, HEA, UAL, UAR, THL, THR, LAL, LAR, CAL, CAR } = body, { min, max, sqrt, hypot } = Math;
  const S = (DW.shots = { list: [], beams: [], stuck: [] }), SS = [0, 0, 0]; DW.on('clear', () => { S.list.length = S.beams.length = S.stuck.length = 0; });
  const SOLID = P.cat.WORLD | P.cat.PROP;

  // first enemy touched on the way from p to q by something with radius r. Result in H
  const H = { t: null, f: 1, b: 0, p: [0, 0, 0] }, ap = [0, 0, 0], d = [0, 0, 0], m = [0, 0, 0];
  S.meet = (team, p, q, r, skip, all) => {
    H.t = null; H.f = 2; V.sub(d, q, p); const L = V.len(d) || 1e-6;
    for (let i = 0; i < W.units.length; i++) {
      const t = W.units[i]; if (t.team === team || (skip && (skip === t || (skip.has && skip.has(t)))) || (t.dead && !all)) continue; const c = CHE * 3; V.set(m, t.p[c], t.p[c + 1] - 0.3 * t.size, t.p[c + 2]); const k = clamp(((m[0] - p[0]) * d[0] + (m[1] - p[1]) * d[1] + (m[2] - p[2]) * d[2]) / (L * L), 0, 1), x = p[0] + d[0] * k - m[0], y = p[1] + d[1] * k - m[1], z = p[2] + d[2] * k - m[2], R0 = 1.25 * t.size + r; if (x * x + y * y + z * z > R0 * R0) continue;
      for (const s of C.caps(t)) { const D = segseg(SS, p, q, s.a, s.b)[0]; if (D < s.r + r) { const f = max(0, SS[1] - sqrt(max(0, (s.r + r) ** 2 - D * D)) / L); if (f < H.f) { H.f = f; H.t = t; H.b = s.i; V.adds(H.p, p, d, f); } } }
    } return H.t ? H : null;
  };
  // clear view between two points?
  S.sees = (p, q) => { V.sub(d, q, p); const h = P.ray(p, d, SOLID); return !h || h.t > 0.96; };
  const spread = (dir, s) => { if (!s) return dir; const o = [dir[0] + rand(-s, s), dir[1] + rand(-s, s) * 0.7, dir[2] + rand(-s, s)]; return V.norm(o, o); };

  // a bullet arrives at once. o: dmg, imp, range, spread, pierce, kind, tracer
  S.bullet = (u, from, dir, o) => {
    dir = spread(dir, o.spread); const range = o.range || 90, to = V.adds([], from, dir, range), w = P.ray(from, V.mul([], dir, range), SOLID | P.cat.DEBRIS), wall = w ? { t: w.t, p: w.p.slice(), n: w.n.slice(), tag: w.tag } : null, end = wall ? V.copy([], wall.p) : to; let left = o.pierce || 1, dmg = (o.dmg || 12) * u.power; const done = new Set(); let stop = end;
    while (left > 0) { const h = S.meet(u.team, from, end, o.r || 0.015, done); if (!h) break; done.add(h.t); left--; const p = h.p.slice(), t = h.t; const r = C.hurt(t, { by: u, b: h.b, p, d: dir, dmg, imp: o.imp || 45, kind: o.kind || 'pierce', stagger: o.stagger, shot: true, burn: o.burn, big: o.big, shock: o.shock }); if (t.reflects && t.reflects(u, p, dir, o)) { stop = p; W.fx('trace', { a: from.slice(), b: p, look: o.look, u }); return p; } if (left <= 0 || r === 0) { stop = p; left = 0; } dmg *= 0.75; }
    if (wall && stop === end) { if (wall.tag && wall.tag.prop && W.hitProps) W.hitProps(wall.tag.prop, { p: wall.p, d: dir, dmg: dmg * 1.2, by: u }); W.fx('chip', { p: wall.p, n: wall.n, d: dir, k: min(2, dmg / 20), tag: wall.tag }); } W.fx('trace', { a: from.slice(), b: stop.slice(), look: o.look, u }); if (o.blast) S.boom(stop, { ...o.blast, by: u }); return stop;
  };

  // something that needs time to arrive. o: { by, p, v, r, dmg, imp, kind, g (gravity share), life, look, home, target, blast, pierce, stick, onHit(t, shot), onEnd(shot, hit), spin, size }
  S.fire = (o) => { const s = Object.assign({ id: W.uid++, r: 0.06, g: 0, life: 4, age: 0, team: o.by ? o.by.team : -1, kind: 'pierce', done: new Set(), left: o.pierce || 1, size: 1, q: [0, 0, 0, 1] }, o); s.p = s.p.slice(); s.v = s.v.slice(); const n = s.p[0] + s.p[1] + s.p[2] + s.v[0] + s.v[1] + s.v[2]; if (n - n !== 0) { DW.slip(new Error('no direction'), 'shot ' + s.look); V.set(s.v, 0, 0, 0); if (o.by) W.chest(o.by, s.p); s.life = 0; } S.list.push(s); DW.emit('shot', s); return s; };
  S.end = (s, why, h) => { if (s.over) return; s.over = why; const i = S.list.indexOf(s); if (i >= 0) S.list.splice(i, 1); if (s.blast && why !== 'gone') S.boom(s.p, { ...s.blast, by: s.by }); if (s.onEnd) s.onEnd(s, why, h); DW.emit('unshot', s, why); };
  // the lead a shooter needs to hit someone who runs; returns a direction
  S.aim = (from, t, speed, g = 0, part = CHE) => { const c = part * 3, k = part === CHE ? 0.1 * t.size : 0; let T = 0; const tx = t.p[c], ty = t.p[c + 1] + k, tz = t.p[c + 2]; for (let i = 0; i < 3; i++) T = hypot(tx + t.vx * T - from[0], ty - from[1], tz + t.vz * T - from[2]) / speed; const o = [tx + t.vx * T - from[0], ty - from[1] + 0.5 * 9.81 * g * T * T, tz + t.vz * T - from[2]]; return V.norm(o, o); };

  S.before = (dt) => { for (let i = S.beams.length - 1; i >= 0; i--) { const b = S.beams[i]; if (!b) continue; let on = false; try { on = beam(b, dt); } catch (e) { DW.slip(e, 'beam ' + b.look); } if (on) continue; const k = S.beams.indexOf(b); if (k >= 0) S.beams.splice(k, 1); b.over = true; if (b.onEnd) DW.attempt('beam end', b.onEnd, b); DW.emit('unbeam', b); } };
  const q = [0, 0, 0], tp = [0, 0, 0];
  S.tick = (dt) => { for (let i = S.list.length - 1; i >= 0; i--) { const s = S.list[i]; if (s) try { fly(s, dt); } catch (e) { DW.slip(e, 'shot ' + s.look); const k = S.list.indexOf(s); if (k >= 0) S.list.splice(k, 1); if (!s.over) { s.over = 'gone'; DW.emit('unshot', s, 'gone'); } } } };
  const fly = (s, dt) => {
    if (W.freeze && (s.by !== W.freeze.u || s.age > (s.hang || 9))) return; s.age += dt; if (s.age > s.life) { S.end(s, s.boomOnEnd ? 'end' : 'gone'); return; }
    if (s.home && s.target && !s.target.dead && !s.target.gone) { W.chest(s.target, tp); V.sub(tp, tp, s.p); const sp = V.len(s.v); V.norm(tp, tp); V.mul(tp, tp, sp); V.lerp(s.v, s.v, tp, min(1, s.home * dt)); const l = V.len(s.v) || 1; V.mul(s.v, s.v, sp / l); } if (s.back && s.age > s.back) { const u = s.by; if (u && !u.dead && !u.gone) { W.chest(u, tp); V.sub(tp, tp, s.p); const D = V.len(tp); if (D < 0.9 * u.size + 0.3) { S.end(s, 'gone'); if (s.caught) s.caught(u); return; } V.mul(s.v, tp, s.speed / D); s.done2 = s.done2 || (s.done = new Set()); } }
    s.v[1] += P.gravity * s.g * dt; if (s.push) s.push(s, dt); V.adds(q, s.p, s.v, dt); let h = null, wall = null; if (!s.ghost) { V.sub(d, q, s.p); const w = P.ray(s.p, V.adds([], d, d, (s.r * 0.5) / (V.len(d) || 1)), SOLID); if (w) wall = { p: w.p.slice(), n: w.n.slice(), tag: w.tag, t: w.t }; }
    const end = wall ? wall.p : q;
    while ((h = S.meet(s.team, s.p, end, s.r, s.done))) {
      const t = h.t, p = h.p.slice(); s.done.add(t); const dir = V.norm([], s.v); if (s.dodge && s.dodge(t)) continue; let r = 1; if (s.dmg || s.imp) r = C.hurt(t, { by: s.by, b: h.b, p, d: s.lift ? V.norm([], [dir[0], dir[1] + s.lift, dir[2]]) : dir, dmg: (s.dmg || 0) * (s.by ? s.by.power : 1), imp: s.imp || 30, kind: s.kind, burn: s.burn, shock: s.shock, stagger: s.stagger, lift: s.lift, shot: true, big: s.big, sever: s.sever }); if (r === 0 && t.reflects && t.reflects(s.by, p, dir, s, s)) { h = { turned: true }; break; } if (s.onHit) s.onHit(t, s, h.b, p);
      if (s.stick && r !== 0) { const l = V.sub([], p, [t.p[h.b * 3], t.p[h.b * 3 + 1], t.p[h.b * 3 + 2]]), bq = M.quat(t, h.b, [0, 0, 0, 1]); Q.unrot(l, bq, l); const dl = Q.unrot([], bq, dir); S.stuck.push({ t, b: h.b, p: V.mul([], l, 1 / t.size), d: dl, look: s.look, size: s.size, at: W.time }); if (S.stuck.length > 160) S.stuck.shift(); }
      if (--s.left <= 0 || (r === 0 && !s.through)) { V.copy(s.p, p); S.end(s, 'hit', h); break; } }
    if (s.over || (h && h.turned)) return;
    if (wall) { if (s.bounce > 0) { s.bounce--; const k = V.dot(s.v, wall.n); V.adds(s.v, s.v, wall.n, -1.75 * k); V.mul(s.v, s.v, 0.7); V.adds(s.p, wall.p, wall.n, s.r); return; } V.copy(s.p, wall.p); if (wall.tag && wall.tag.prop && W.hitProps) W.hitProps(wall.tag.prop, { p: wall.p, d: V.norm([], s.v), dmg: (s.dmg || 10) * 1.5, by: s.by }); if (s.stick) S.stuck.push({ p: wall.p.slice(), d: V.norm([], s.v), look: s.look, size: s.size, at: W.time, tag: wall.tag }); W.fx('chip', { p: wall.p, n: wall.n, d: V.norm([], s.v), k: s.stick ? 0.6 : 1, tag: wall.tag }); S.end(s, 'wall', wall); return; }
    V.copy(s.p, q);
  };

  // a beam burns along a line for a while. o: { by, from(out), dir(out), r, range, dps, imp, life, look, grow }
  S.beam = (o) => { const b = Object.assign({ id: W.uid++, r: 0.2, range: 60, dps: 200, imp: 60, life: 1, age: 0, a: [0, 0, 0], b: [0, 0, 0], d: [0, 0, 1], len: 0, team: o.by.team, kind: 'burn', every: 4 }, o); b.from(b.a); b.dir(b.d); V.copy(b.b, b.a); S.beams.push(b); DW.emit('beam', b); return b; };
  const beam = (b, dt) => {
    b.age += dt; const u = b.by; if (b.age > b.life || u.dead || u.gone || (b.needs && !b.needs())) return false; b.from(b.a); const nd = b.dir([0, 0, 0]); V.lerp(b.d, b.d, nd, b.turn || 0.35); V.norm(b.d, b.d); b.len = min(b.range, b.len + (b.grow || 90) * dt); const w = b.through ? null : P.ray(b.a, V.mul([], b.d, b.len), SOLID); let L = w ? w.t * b.len : b.len; const wall = w ? { p: w.p.slice(), n: w.n.slice(), tag: w.tag } : null; V.adds(b.b, b.a, b.d, L); b.stop = null;
    if ((W.tick + b.id) % b.every === 0) { const k = b.every * W.DT, done = new Set(); let h; if (b.first) { h = S.meet(b.team, b.a, b.b, b.r); if (h) { const p = h.p.slice(); V.copy(b.b, p); b.stop = h.t; C.hurt(h.t, { by: u, b: h.b, p, d: b.d, dmg: b.dps * k * u.power, imp: b.imp, kind: b.kind, flat: true, burn: b.burn, shock: b.shock, quiet: true, beam: true, dry: b.dry }); if (b.onHit) b.onHit(h.t, h.b, p); L = V.dist(b.a, p); } } else while ((h = S.meet(b.team, b.a, b.b, b.r, done))) { done.add(h.t); const p = h.p.slice(); C.hurt(h.t, { by: u, b: h.b, p, d: b.d, dmg: b.dps * k * u.power, imp: b.imp, kind: b.kind, flat: true, burn: b.burn, shock: b.shock, quiet: true, beam: true, dry: b.dry }); if (b.onHit) b.onHit(h.t, h.b, p); }
      if (wall) { if (wall.tag && wall.tag.prop && W.hitProps) W.hitProps(wall.tag.prop, { p: wall.p, d: b.d, dmg: b.dps * k * 1.5, by: u }); W.fx('scorch', { p: wall.p, n: wall.n, r: b.r * 1.5, look: b.look }); } }
    else if (b.first && b.L) { const h = S.meet(b.team, b.a, b.b, b.r); if (h) V.copy(b.b, h.p); } b.wall = wall; return true;
  };

  // an explosion. o: { r, dmg, imp, by, kind, burn, look, lift, safe (team that is spared) }
  S.boom = (p, o) => {
    p = p.slice(); const r = o.r || 3, by = o.by, team = by ? by.team : -1, k0 = by ? by.power : 1; W.fx('boom', { p, r, look: o.look, by, power: (o.imp || 300) / 300 });
    for (const t of W.units.slice()) {
      const list = C.caps(t); let best = 9e9, bi = CHE; for (const s of list) { const D = segseg(SS, p, p, s.a, s.b)[0] - s.r; if (D < best) { best = D; bi = s.i; } } if (best > r) continue; const f = (1 - max(0, best) / r) ** 0.7, mine = t.team === team && !o.all, c = CHE * 3, dir = [t.p[c] - p[0], t.p[c + 1] - p[1], t.p[c + 2] - p[2]]; V.norm(dir, dir); dir[1] = dir[1] * 0.6 + (o.lift === undefined ? 0.55 : o.lift); V.norm(dir, dir); if (mine && (o.spare || t === by)) continue;
      const bp = [t.p[bi * 3], t.p[bi * 3 + 1], t.p[bi * 3 + 2]], ok = C.hurt(t, { by, b: bi, p: bp, d: dir, dmg: mine ? 0 : (o.dmg || 0) * f * k0, imp: (o.imp || 300) * f * (mine ? 0.35 : 1), kind: o.kind || 'blast', lift: 0.3, flat: true, burn: mine ? 0 : o.burn, big: true, shock: o.shock, stagger: mine ? 0 : o.stagger }); if (ok === 0 && !t.dead && !mine) continue;
      if (!t.held) { const z = ((o.imp || 300) * f * (mine ? 0.2 : 0.5)) / t.mass; for (let i = 0; i < NB; i++) if (R.attached(t, i)) { const g = t.kg[i] * z * rand(0.2, 1); P.push(t.bodies[i], dir[0] * g + rand(-0.3, 0.3) * g, dir[1] * g, dir[2] * g + rand(-0.3, 0.3) * g); } }
    }
    for (const t of W.things) if (t.body && !t.fixed) { const D = V.dist(t.p, p); if (D < r * 1.2) { const f = 1 - D / (r * 1.2), dv = min(16, ((o.imp || 300) * f) / 60), g = (t.kg || P.mass(t.body)) * dv, x = V.norm([], V.sub([], t.p, p)); P.push(t.body, x[0] * g, (abs(x[1]) * 0.5 + 0.6) * g, x[2] * g); } } if (W.blastProps) W.blastProps(p, r, o);
  }; const { abs } = Math;
  // fighters in a line or cone in front of somebody
  S.cone = (u, range, half, f) => { const c = W.chest(u), h = DW.fwd([0, 0, 0], u.h); W.around(c, range, (t, D) => { if (t.team === u.team || t.dead) return; const x = t.p[0] - u.p[0], z = t.p[2] - u.p[2], l = hypot(x, z) || 1; if ((x * h[0] + z * h[2]) / l > Math.cos(half)) f(t, D); }); };
})();
