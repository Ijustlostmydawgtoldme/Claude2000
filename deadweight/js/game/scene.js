// Story scenes: actors who follow a cue instead of their own will, and shots with subtitles.
// A tap shows the next line or the next picture, the button skips the whole scene. Everything an actor does is still done by his own muscles.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, on, emit, clamp, lerp, damp, smooth, rand, chance, world: W, cam: C, moves: A, motor: M, ragdoll: R, phys: P, ui: U, body } = DW, { sin, cos, atan2, hypot, min, max, sqrt, PI } = Math, { NB, HEA, CHE, PEL, B } = body, now = C.now;
  const F = (DW.scene = { on: null, line: '' }), score = () => (DW.sound && DW.sound.score) || null;

  // ---- actors ----
  // role: go [x, z] and then(u), speed, face (heading), look ('eye' = into the camera, a point, a fighter, or a function), seat 0..1, limp, drop (raises ash when he lands)
  const HANDS = new Set(['fists', 'wrestle', 'claws', 'mage', 'folded']), eye = [0, 0, 0], cue = (u, dt) => {
    const r = u.role, s = u.size; u.want[0] = u.want[1] = 0; u.alert = r.alert || 0; u.face = r.face; if (u.def.fly) u.fly = r.high === undefined ? 0.1 : r.high;
    if (r.drop && u.p[1] - C.floor(u.p[0], u.p[2], u.p[1]) < 0.5 * s) { const v = -u.v[1]; r.drop = false; W.fx('land', { u, p: [u.p[0], C.floor(u.p[0], u.p[2], u.p[1]), u.p[2]], v: max(7, v) }); if (r.fell) r.fell(u); }
    if (r.go && u.mode === 'stand') { const dx = r.go[0] - u.p[0], dz = r.go[1] - u.p[2], d = hypot(dx, dz); if (d > 0.16 * s) { const v = min((r.speed || 1.35) * sqrt(s), 0.35 + d * 1.7); u.want[0] = (dx / d) * v; u.want[1] = (dz / d) * v; u.face = atan2(dx, dz); } else { const f = r.then; r.go = r.then = null; if (f) f(u); } }
    if (r.seat !== undefined) u.seat = damp(u.seat || 0, r.seat, 2.6, dt);
    u.slack = damp(u.slack || 0, !r.alert && !u.act && (u.seat || 0) < 0.3 && HANDS.has(u.guard.name) && (u.away && u.away[0] ? 1 : !u.armed[0] && !u.armed[1] && !u.shield) ? 0.96 : 0, 4, dt);
    let q = r.look; if (typeof q === 'function') q = q(u); if (q === 'eye') q = V.copy(eye, now.p); else if (q && q.bodies) q = W.headAt(q, eye); if (q) { if (!Array.isArray(u.look)) u.look = [0, 0, 0]; V.copy(u.look, q); return; }
    u.gaze = (u.gaze || 0) - dt; if (r.still) { const a = u.h; u.look = [u.p[0] + sin(a) * 8, u.p[1] + 0.68 * s, u.p[2] + cos(a) * 8]; } else if (u.gaze <= 0 || !u.look) { u.gaze = rand(1.8, 4.5); const a = u.face + (chance(0.45) ? rand(-0.8, 0.8) : 0); u.look = [u.p[0] + sin(a) * 8, u.p[1] + 0.68 * s + rand(-0.9, 0.6), u.p[2] + cos(a) * 8]; }
  };
  const cast = (u, o = {}) => { u.role = { face: o.h === undefined ? u.h : o.h, ...o }; u.cue = cue; if (o.stone) u.stone = o.stone; if (u.def.fly) { u.fly = u.role.high === undefined ? 0.1 : u.role.high; u.flyY = undefined; } if (o.seat) sit(u, true); if (o.limp) limp(u); if (o.empty) u.away = [1, 1]; return u; }; F.cast = cast;
  F.actor = (id, team, x, z, h, o = {}) => cast(W.spawn(DW.UNITS[id], team, x, z, h, o.y === undefined ? {} : { y: o.y }), { h, ...o });
  const limp = (u) => { u.throes = 0; M.go(u, 'dead'); u.settled = false; }; F.limp = limp; // no muscle does anything, but he is not dead
  F.wake = (u, t = 0.3) => { if (u.mode !== 'dead' || u.dead) return; M.go(u, 'down'); u.down = t; u.settled = false; }; // gets up by himself
  const sit = (u, now2) => { u.role.seat = 1; if (now2) u.seat = 1; u.guard = A.guards.knees; u.away = [1, 1]; }; F.sit = sit;
  F.stand = (u) => { u.role.seat = 0; u.guard = A.guards[u.def.guard || 'fists']; u.away = [0, 0]; };
  F.act = (u, name, speed = 0.8) => { if (u.mode === 'stand') A.start(u, name, { speed }); };
  // somebody who fell lies there again, whole, and may get up. He takes exactly the pose of the one who lay there
  F.again = (d, team = d.as[1]) => {
    const u = W.spawn(DW.UNITS[d.as[0]], team, d.p[0], d.p[2], d.h, { y: d.p[1] }), p = [], q = [], s = u.size; for (let i = 0; i < NB; i++) { const up = B[i].up; if (d.on[i] && (up < 0 || d.on[up])) { p.push([d.p[i * 3], d.p[i * 3 + 1], d.p[i * 3 + 2]]); q.push([d.q[i * 4], d.q[i * 4 + 1], d.q[i * 4 + 2], d.q[i * 4 + 3]]); } else { const k = Q.mul([], q[up], Q.conj([], B[up].q)), o = Q.rot([], k, V.mul([], V.sub([], B[i].at, B[up].at), s)); p.push(V.add([], p[up], o)); q.push(Q.mul([], k, B[i].q)); } }
    for (let i = 0; i < NB; i++) { P.place(u.bodies[i], p[i], q[i]); P.setV(u.bodies[i], 0, 0, 0); P.setW(u.bodies[i], 0, 0, 0); } u.hzNow.fill(-1); R.read([u]); W.remove(d); cast(u, { limp: true, h: d.h }); emit('place', u); return u;
  };
  // the other side lets go of him: the colour runs out of him, and comes back red
  F.join = (u, time = 1.5, then) => { F.stone(u, 1, time * 0.45, () => { W.defect(u, 0); u.as[1] = 0; u.role.look = 'eye'; F.stone(u, 0, time * 0.55, then); }); };

  // ---- things that change little by little ---- counted in battle time, so slow motion slows them as well
  let tweens = []; F.tween = (time, f, then) => { const t = { age: 0, time, f, then }; tweens.push(t); f(0); return t; }; F.stone = (u, to, time, then) => { const a = u.stone || 0; return F.tween(time, (k) => { u.stone = lerp(a, to, k); }, then); };
  on('tick', (dt) => { if (!tweens.length) return; for (const t of tweens.slice()) { t.age += dt; const k = clamp(t.age / t.time, 0, 1); t.f(k); if (k >= 1) { const i = tweens.indexOf(t); if (i >= 0) tweens.splice(i, 1); if (t.then) t.then(); } } }); on('clear', () => { tweens = []; });
  // lets the actors find their feet behind the curtain
  F.settle = (n = 70) => { for (let i = 0; i < n; i++) W.step(W.DT); if (DW.cape) for (let i = 0; i < min(n, 40); i++) DW.cape.step(W.DT); DW.stage.remember(); };

  // ---- a free view ----
  const SOLID = P.cat.WORLD | P.cat.PROP, GRID = []; for (const x of [-1, -0.5, 0, 0.5, 1]) for (const y of [-0.8, 0, 0.8]) GRID.push([x, y]);
  // 0: nothing is in front of the lens, 1: something covers all of it
  const shut = (p, t, fov) => { const d = V.norm([], V.sub([], t, p)), s = V.norm([], V.cross([], d, [0, 1, 0])), u = V.cross([], s, d), k = Math.tan((fov * PI) / 360); let n = 0; for (const [x, y] of GRID) { const r = [0, 1, 2].map((i) => (d[i] + s[i] * x * k * 1.7 + u[i] * y * k) * 2.6); if (P.ray(p, r, SOLID)) n++; } const far = V.mul([], V.sub([], t, p), 0.9); return n / GRID.length + (P.ray(p, far, SOLID) ? 0.45 : P.ray(t, V.mul([], V.sub([], p, t), 1.02), SOLID) ? 0.9 : 0) + (p[1] < C.floor(p[0], p[2], p[1] + 2) + 0.1 ? 1 : 0) + W.units.reduce((s, w) => { if (w.dead) return s; const e = hypot(w.p[CHE * 3] - p[0], (w.p[CHE * 3 + 1] - p[1]) * 0.5, w.p[CHE * 3 + 2] - p[2]); return s + (e < 1.5 * w.size ? 0.5 * (1.6 - e / w.size) : 0); }, 0); };
  // the planned way of the camera, or the same one mirrored or higher up if something stands in front of it
  const way = (a, b) => { const turn = (q, m, up) => [[q[0][0] * m, q[0][1] + up, q[0][2]], q[1], q[2]], cost = (x, y) => [0, 0.5, 1].reduce((s, k) => s + shut(V.lerp([], x[0], y[0], k), V.lerp([], x[1], y[1], k), x[2] || 42), 0) / 3; let best = [a, b], low = cost(a, b); if (low < 0.16) return best; for (const [m, up] of [[-1, 0], [1, 0.9], [-1, 0.9], [1, 2.2], [-1, 2.2]]) { const x = turn(a, m, up), y = turn(b, m, up), c = cost(x, y) + 0.05 * up; if (c < low - 0.08) { low = c; best = [x, y]; } } return best; };

  // ---- shots ----
  const read = (t) => 1.1 + 0.058 * t.length, GAP = 0.22; F.read = read; // seconds to read a line without hurry
  const q0 = [0, 0, 0], off = (o, u) => { const s = u.size, l = o.off || [0, 0, 0]; return l; };
  // o: what is filmed and how:
  //   on: { u, part, a: [from, to] around him (0 = in front), r: [..] distance, y: [..] height above the part, up, fov: [..], go: how quickly the camera follows, off: shift of the aim }
  //   or from, to: [place of the camera, where it looks, lens], or functions that give this when the shot begins
  //   t: shortest time, say: one line or several, wait: before the first line, do: [[seconds, f], ...], slow, blur, fade: [in, out], also(k, age, dt), begin(), end()
  const shot = (o) => {
    const say = o.say ? [].concat(o.say) : [], T = say.map(read), wait = o.wait === undefined ? 0.35 : o.wait, full = say.length ? wait + T.reduce((a, b) => a + b + GAP, 0) + (o.rest === undefined ? 0.3 : o.rest) : 0, time = max(o.t || 2.6, full), todo = (o.do || []).slice().sort((a, b) => a[0] - b[0]); let i = -1, left = wait, gap = false, a, b, head = 0, foc = null, flip = 1;
    const s = {
      time: 1e6, len: time, blur: o.blur === undefined ? (o.on ? 0.55 : 0.25) : o.blur, slow: o.slow, bars: o.bars, name: o.name,
      begin: () => { F.shot = s; if (o.begin) o.begin(); if (o.on) { const c = o.on, u = c.u; head = c.abs ? 0 : u.h; foc = null; flip = 1; if (!c.abs && c.a && c.side !== false) { const z = u.size, v = (x, k) => (x === undefined ? 0 : Array.isArray(x) ? x[k] : x), q = C.at(u, c.part === undefined ? HEA : c.part, v(c.up, 1), []), cost = (m) => { let s = 0; for (const k of [0, 1]) { const an = head + v(c.a, k) * m, r = v(c.r, k) * z, p = [q[0] + sin(an) * r, 0, q[2] + cos(an) * r]; p[1] = max(q[1] + v(c.y, k) * z, C.floor(p[0], p[2], q[1] + 3 * z) + 0.14); s += C.hidden(p, q, u) + shut(p, q, v(c.fov, k) || 36); } return s; }; if (cost(1) > cost(-1) + 0.35) flip = -1; } } else { a = typeof o.from === 'function' ? o.from() : o.from; b = typeof o.to === 'function' ? o.to() : o.to || a; if (o.fix !== true) [a, b] = way(a, b); } },
      end: (dropped) => { F.text(''); if (!dropped) while (todo.length) DW.attempt('cue', todo.shift()[1]); if (o.end) o.end(dropped); DW.gfx.fx.fade = 0; }, // whoever taps on early still gets what the shot would have brought
      at: (k0, age, dt) => {
        while (todo.length && todo[0][0] <= age && dt) DW.attempt('cue', todo.shift()[1]);
        if (dt) { left -= dt; if (left <= 0 && i < say.length) { if (gap || i < 0) { gap = false; i++; if (i < say.length) { F.text(say[i]); left = T[i]; } } else { gap = true; left = GAP; F.text(''); } } }
        const k = clamp(age / time, 0, 1), e = o.ease === 0 ? k : smooth(0, 1, k), G = DW.gfx.fx; G.fade = o.fade ? max(o.fade[0] ? 1 - clamp(age / o.fade[0], 0, 1) : 0, o.fade[1] ? clamp((age - time + o.fade[1]) / o.fade[1], 0, 1) : 0) : 0;
        if (o.on) {
          const c = o.on, u = c.u, m = (x, d) => (x === undefined ? d : Array.isArray(x) ? lerp(x[0], x[1], e) : x), z = u.size; C.at(u, c.part === undefined ? HEA : c.part, m(c.up, c.part === undefined ? 0.11 : 0), q0); if (!foc) foc = q0.slice(); else for (let j = 0; j < 3; j++) foc[j] = damp(foc[j], q0[j], c.go || 7, dt || 0); const an = head + m(c.a, 0) * flip, r = m(c.r, 2) * z, y = m(c.y, 0) * z;
          now.p = [foc[0] + sin(an) * r, foc[1] + y, foc[2] + cos(an) * r]; now.p[1] = max(now.p[1], C.floor(now.p[0], now.p[2], foc[1] + 3 * z) + 0.14); const l = off(c, u); now.to[0] = foc[0] + (cos(an) * l[0] + sin(an) * l[2]) * z; now.to[1] = foc[1] + l[1] * z; now.to[2] = foc[2] + (-sin(an) * l[0] + cos(an) * l[2]) * z; now.fov = m(c.fov, 36); now.focus = V.dist(now.p, foc); now.roll = m(c.roll, 0);
        } else if (a) { V.lerp(now.p, a[0], b[0], e); V.lerp(now.to, a[1], b[1], e); now.fov = lerp(a[2] || 42, b[2] || a[2] || 42, e); const f = typeof o.focus === 'function' ? o.focus() : o.focus; now.focus = f ? V.dist(now.p, f) : V.dist(now.p, now.to); now.roll = o.roll ? lerp(o.roll[0], o.roll[1], e) : 0; }
        const kl = o.key !== 0 && DW.story && DW.story.key(); if (kl && o.on) { const f = V.norm([], V.sub([], now.p, now.to)), d = min(3.2, V.dist(now.p, foc)) * 0.8, p = [foc[0] + (f[0] + f[2] * 0.75) * d, foc[1] + 0.75 * d, foc[2] + (f[2] - f[0] * 0.75) * d]; DW.fx.lamp(p, kl, kl[3] * (o.key || 1), 4 + d * 2); } else if (kl && o.key) { const t = now.to, f = V.norm([], V.sub([], now.p, t)), p = [t[0] + (f[0] + f[2] * 0.5) * 2.6, t[1] + 1.5, t[2] + (f[2] - f[0] * 0.5) * 2.6]; DW.fx.lamp(p, kl, kl[3] * o.key, 11); }
        if (o.also) o.also(k, age, dt);
      },
      stay: (age) => age < time || (say.length > 0 && i < say.length),
    };
    s.next = () => { if (i >= 0 && i < say.length - 1) { gap = true; left = 0; return true; } if (i < 0 && say.length && age0(s) > 0.5) { left = 0; gap = true; return true; } return false; }; return s;
  }, age0 = (s) => s.age || 0;

  // plays a scene. write(cut) is called at once and hands over its shots one by one: cut({ ... })
  // o: { done, hold: keep the last picture until done() has changed the place, music, level }
  F.play = (write, o = {}) => {
    const shots = []; write((c) => shots.push(shot(c))); const M0 = score(); if (M0) { M0.force = o.music === undefined ? 'story' : o.music; M0.fixed = o.level === undefined ? 0.45 : o.level; } let over = false;
    const quit = () => { F.on = null; F.shot = null; F.text(''); DW.gfx.fx.fade = 0; DW.fx.dim = 1; if (M0) { M0.force = null; M0.fixed = null; } }, last = { time: 1e9, blur: 0.25, at: () => { if (over) return; over = true; if (!o.hold) { C.stop(true); quit(); } if (o.done) o.done(); } };
    F.on = { o, all: shots.length }; C.toFree(); C.play([...shots, last], { name: 'story', back: false, hint: 'Tap for the next picture', tap: (all) => { if (DW.game.busy || over) return; const s = C.scene; if (all) { s.shots.splice(0, s.shots.length - 1); C.step(); } else if (!F.shot || F.shot !== s.now || !F.shot.next()) C.step(); }, drop: () => quit() }); return true;
  };
  F.text = (t) => { if (F.line === t) return; F.line = t; if (U.sub) U.sub(t); };
  void PEL; void CHE; void PI;
})();
