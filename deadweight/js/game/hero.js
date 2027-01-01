// Taking control of one fighter: he goes where you steer, looks where you look, and does what you press. Everyone else fights on.
'use strict';
(() => {
  const DW = globalThis.DW, { V, world: W, ai: I, moves: A, motor: M, shots: S, cam: C, phys: P, body, clamp, wrap, rand, on, emit } = DW, { NB, CHE, HEA } = body, { sin, cos, hypot, atan2, asin, abs, max, min, sqrt, PI } = Math;
  const H = (DW.hero = { u: null, move: [0, 0], fire: false, guard: false, run: false, up: 0, foe: null, want: -1, hop: false, tap: 0, last: '' });
  const te = [0, 0, 0], dir = [0, 0, 0];

  // something to aim at when nobody is in front: an empty point in the world that looks like a fighter to the rest of the code
  const ghost = { id: -1, def: { id: 'none', cost: 0, hp: 1 }, team: -1, size: 1, hp: 1, maxHp: 1, st: {}, wards: [], bodies: [], wounds: [], weapon: [null, null], armed: [false, false], on: new Uint8Array(NB).fill(1), broken: new Uint8Array(NB), p: new Float32Array(NB * 3), v: new Float32Array(NB * 3), w: new Float32Array(NB * 3), q: new Float32Array(NB * 4), kg: new Float32Array(NB).fill(5), mode: 'stand', spd: 0, vx: 0, vz: 0, gy: 0, h: 0, foes: 0, near: 99, act: null, dead: false, gone: false, dummy: true, held: 0, cds: {}, power: 1 };
  for (let i = 0; i < NB; i++) ghost.q[i * 4 + 3] = 1;
  const aimGhost = (u) => { const d = C.dir(C.oy, C.op, dir), e = W.headAt(u, te), h = P.ray(e, V.mul([], d, 60)), t = h ? h.t * 60 : 60, p = V.adds([], e, d, max(2.5, t)); for (let i = 0; i < NB; i++) { ghost.p[i * 3] = p[0]; ghost.p[i * 3 + 1] = p[1]; ghost.p[i * 3 + 2] = p[2]; } ghost.gy = p[1] - 1; ghost.team = 1 - u.team; ghost.target = null; return ghost; };

  // whoever is closest to where you look
  const seek = (u) => {
    const d = C.dir(C.oy, C.op, dir), e = W.headAt(u, te), R = u.def.shoot ? u.def.shoot.range * 1.1 : 14 + 4 * u.size; let b = null, low = 1e9; for (const t of W.foe(u)) { if (t.hidden && !t.revealed) continue; const c = W.chest(t), q = V.sub([], c, e), L = max(0.3, V.len(q)), a = Math.acos(clamp(V.dot(q, d) / L, -1, 1)) - (0.35 * t.size) / L, gap = I.gap(u, t); if (L > R + t.size) continue; const near = gap < 2.6 * u.size; if (a > (near ? 1.5 : 0.5)) continue; const s = max(0, a) * 2.2 + L * 0.05 - (t === H.foe ? 0.22 : 0) + (t.mode === 'down' ? 0.3 : 0); if (s < low) { low = s; b = t; } }
    return b;
  };
  const lock = (u, t) => { if (u.target === t) return; if (u.target) u.target.foes = max(0, u.target.foes - 1); u.target = t || null; if (t) t.foes++; };

  const powers = (u) => u.def.powers || []; H.ready = (u, i) => { const p = powers(u)[i]; if (!p || u.mode !== 'stand' || u.stun > 0) return false; if ((u.cds[p.id] || 0) > 0 || (p.ground && u.fly > 0.5)) return false; const t = H.foe || nearest(u); try { return !p.when || !!p.when(u, t || ghost, t ? I.gap(u, t) : 9); } catch (e) { return false; } };
  const nearest = (u) => { let b = null, l = 1e9; for (const t of W.foe(u)) { if (t.hidden && !t.revealed) continue; const g = I.gap(u, t); if (g < l) { l = g; b = t; } } return b; };

  const think = (u, dt) => {
    u.cd -= dt; for (const k in u.cds) u.cds[k] -= dt; if (u.pw === undefined) { u.pw = 0; for (const p of powers(u)) u.cds[p.id] = p.cd > 300 ? 0 : min(2.5, (p.first === undefined ? p.cd * 0.2 : p.first * 0.3)); }
    if (u.mode !== 'stand' || u.stun > 0 || u.st.web > 0 || u.grabbed) { u.want[0] = u.want[1] = 0; if (u.grabbed && (u.grabbed.dead || u.grabbed.gone)) u.grabbed = null; if (u.act && u.mode !== 'stand') A.stop(u); H.want = -1; H.hop = false; return; }
    const D = u.def, yaw = C.oy, [sx, sy] = H.move, l = min(1, hypot(sx, sy)); H.seek = (H.seek || 0) - dt; if (H.seek <= 0 || !H.foe || H.foe.dead || H.foe.gone) { H.seek = 0.08; H.foe = seek(u); } const t = H.foe, gap = t ? I.gap(u, t) : 99; lock(u, t); u.near = gap;
    const to = t ? atan2(t.p[0] - u.p[0], t.p[2] - u.p[2]) : yaw, way = l > 0.08 ? atan2(sin(yaw) * sy - cos(yaw) * sx, cos(yaw) * sy + sin(yaw) * sx) : yaw; const shoot = D.shoot && !(u.armed[0] === false && u.weapon[0]) && !(D.shoot.ammo !== undefined && u.shotsLeft === 0), close = D.shoot && D.moves && gap < (D.shoot.close === undefined ? 1.3 * u.size : D.shoot.close);
    if (t) { W.headAt(t, te); u.look = te.slice(); } else { const e = W.headAt(u, te), d = C.dir(yaw, C.op, dir); u.look = [e[0] + d[0] * 8, e[1] + d[1] * 8, e[2] + d[2] * 8]; } u.aimP = t && !(shoot && !close && abs(wrap(to - yaw)) > 0.5) ? clamp(atan2((t.mode === 'down' ? t.p[1] : t.p[CHE * 3 + 1] + 0.05 * t.size) - (u.p[CHE * 3 + 1] + 0.19 * u.size), max(0.4, gap)), -1.1, 1.1) : clamp(C.op, -1, 1); u.alert = t || H.fire || H.guard ? 1 : 0.35; u.dash = false;
    if (D.fly) { H.alt = clamp((H.alt === undefined ? D.fly : H.alt) + H.up * dt * 5, 0.05, max(5, D.fly * 3)); u.fly = H.alt; }
    // where to go: full speed when running, slower while striking
    const a = u.act, slow = (u.st.slow > 0 ? 0.45 : 1) * (H.guard ? 0.45 : 1), v = u.speed * u.haste * slow * (H.run ? 1.12 : 0.86) * l; let x = sin(way) * v, z = cos(way) * v; if (a) { const m = a.m; let k = m.whirl ? 0.8 : 0.35, f = 0; if (m.live && a.k > m.live[0] - 0.22 && a.k < m.live[1] && gap > 0.35 * u.size) { f = m.drive * sqrt(u.size) * a.speed * (t ? 1 : 0.6); if (m.fast) u.dash = true; } else if (m.drive && !m.live && a.k < (m.at || 1)) f = gap > 0.4 ? m.drive : 0; x = x * k + sin(u.h) * f; z = z * k + cos(u.h) * f; if (!m.whirl && !a.lock) u.face = t && abs(wrap(to - yaw)) < 1.9 ? to : yaw; } else u.face = H.guard || (shoot && !close) || (t && gap < 3.5 * u.size) ? (t && abs(wrap(to - yaw)) < 0.9 ? to : yaw) : l > 0.08 ? way : u.face; u.want[0] = x; u.want[1] = z;
    if (H.hop) { H.hop = false; if (!D.fly && !a && (u.hopT || 0) < W.time) { u.hopT = W.time + 1; const g = l > 0.08 ? 5.2 : 0.6, s = sqrt(u.size); if (M.leap(u, sin(way) * g * s, 3.7 * s, cos(way) * g * s)) W.fx('leap', { u, p: [u.p[0], u.gy, u.p[2]] }); } return; }
    if (H.want >= 0 && (!a || a.m === A.list.guard)) { const p = powers(u)[H.want], i = H.want; H.want = -1; if (p && H.ready(u, i)) { const e = t || nearest(u) || aimGhost(u); if (!(t && abs(wrap(to - yaw)) < 1.2)) u.face = yaw; if (p.move && u.act) A.stop(u); I.use(u, p, e); emit('power', u, i); return; } emit('notyet', i); }
    if (a && a.m !== A.list.guard) return;
    if (H.fire && u.cd <= 0) { const e = t && abs(wrap(to - yaw)) < (close || !shoot ? 1.7 : 0.55) ? t : aimGhost(u); if (a) A.stop(u); u.face = e === t ? to : yaw; if (shoot && !close) { const sh = D.shoot; if (abs(wrap(u.face - u.h)) > 0.45) return; if (sh.move) { const sp = (sh.speed || 1) * u.haste; A.start(u, sh.move, { speed: sp, target: e, go: () => I.fire(u, e.dummy ? aimGhost(u) : e.gone ? aimGhost(u) : e, sh) }); u.cd = A.list[sh.move].t / sp + 0.6 * (sh.wait || 0.4) / u.rate; } else { I.fire(u, e, sh); u.burst = (u.burst === undefined ? sh.burst || 1 : u.burst) - 1; if (u.burst > 0) u.cd = sh.gap || 0.09; else { u.burst = sh.burst || 1; u.cd = 0.72 * (sh.wait || 0.8) / (u.rate * u.haste); } } } else { const down = e.mode === 'down' || e.mode === 'fall'; I.strike(u, e, down && gap < I.reach(u) + 0.4); if (u.act) u.cd = u.act.m.t / u.act.speed + 0.04; } return; }
    if (H.guard && !a && u.cd <= 0.2) { A.start(u, 'guard', { speed: 1 }); u.cd = max(u.cd, 0.2); }
  };

  H.on = (u) => { if (!u || u.dead || u.gone) return false; if (H.u && H.u !== u) H.off(true); H.u = u; H.alt = undefined; H.foe = null; H.want = -1; H.fire = H.guard = false; u.player = think; if (u.act) A.stop(u); C.follow(u, { yaw: u.h, pitch: -0.12, soft: C.mode === 'follow' && C.unit === u }); C.control = u; C.scene && C.skip(); emit('hero', u); return true; };
  H.off = (quiet) => { const u = H.u; if (!u) return; H.u = null; u.player = null; H.fire = H.guard = false; H.move[0] = H.move[1] = 0; H.up = 0; if (C.control === u) { C.control = null; if (!quiet && C.mode === 'follow') C.toFree(); } if (!quiet) emit('hero', null); };
  // the next living fighter of the same side
  H.next = () => { const u = H.u, team = u ? u.team : 0, l = W.alive[team].filter((x) => x !== u && !x.master); if (!l.length) return false; l.sort((a, b) => b.def.cost - a.def.cost); return H.on(u && !u.gone ? l.sort((a, b) => hypot(a.p[0] - u.p[0], a.p[2] - u.p[2]) - hypot(b.p[0] - u.p[0], b.p[2] - u.p[2]))[0] : l[0]); };
  on('clear', () => { H.u = null; C.control = null; H.foe = null; }); on('remove', (u) => { if (u === H.u) H.off(); if (u === H.foe) H.foe = null; }); on('death', (t) => { if (t === H.foe) H.foe = null; if (t === H.u) { emit('herodead', t); } }); on('defect', (u) => { if (u === H.u) H.foe = null; });
  void asin; void rand; void S; void HEA; void PI;
})();
