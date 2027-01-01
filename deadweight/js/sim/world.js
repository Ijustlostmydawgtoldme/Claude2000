// The battle itself: who is on the field, loose things, time, and who has won. Runs in fixed steps of 1/60 s and knows nothing about drawing.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, phys: P, ragdoll: R, motor: M, moves: A, body, emit, clamp, rand } = DW, { NB, PEL, CHE, HEA, LAL, LAR, UAL, UAR } = body;
  const W = (DW.world = { units: [], alive: [[], []], things: [], time: 0, tick: 0, mode: 'place', over: null, scale: 1, hooks: [], uid: 1, blood: true });
  W.DT = 1 / 60;
  const GRIPQ = Q.axis([], 1, 0, 0, Math.PI / 2); // weapons are drawn with their shaft along y and their edge along z

  // tells everyone who listens (effects, sound, camera, recorder) that something happened
  W.fx = (kind, o) => emit('fx', kind, o);

  W.clear = (gravity = -9.81) => { W.units.length = 0; W.alive = [[], []]; W.things.length = 0; W.hooks.length = 0; W.time = 0; W.tick = 0; W.over = null; W.mode = 'place'; M.time = 0; W.freeze = null; P.reset(gravity); emit('clear'); };

  // ground height at a point (only the fixed world), or null over an abyss
  W.ground = (x, z, from = 60, reach = 200) => { const h = P.ray([x, from, z], [0, -reach, 0], P.cat.WORLD); return h ? h.p[1] : null; };

  const lim = (v, d) => (v === undefined ? d : v);
  W.spawn = (def, team, x, z, h, o = {}) => {
    const y = o.y !== undefined ? o.y : W.ground(x, z, o.from) || 0, size = def.size || 1;
    const u = { id: W.uid++, def, team, as: [def.id, team], size, hp: def.hp, maxHp: def.hp, poise: lim(def.poise, 1), agile: lim(def.agile, 1), dense: lim(def.dense, 1), haste: lim(def.haste, 1), speed: lim(def.speed, 4), armor: lim(def.armor, 0), power: lim(def.power, 1), rate: lim(def.rate, 1), broken: new Uint8Array(NB), ph: new Float32Array(NB), part: new Float32Array(body.NP * 4), wounds: [], stun: 0, near: 99, act: null, dead: false, born: W.time, kills: 0, dealt: 0, target: null, foes: 0, cd: 0, cds: {}, st: {}, wards: [], master: o.master || null, temp: o.life || 0, aimP: 0, alert: 0, ready: 0, recoil: 0 };
    for (let i = 0; i < body.NP; i++) u.part[i * 4] = 1;
    R.make(u, size, [x, y, z], h); u.face = h; R.read([u]); M.init(u, h); u.guard = A.guards[def.guard || 'fists']; u.weapon = [def.weapon || null, def.off || null]; u.armed = [!!def.weapon, !!(def.off && !def.off.shield)]; u.freeL = false; u.gripQ = [GRIPQ, GRIPQ]; u.shield = def.off && def.off.shield ? def.off : null; u.tips = [null, null];
    u.home = [x, y, z]; u.homeH = h; if (def.fly) { u.fly = def.fly; u.flyMin = -1e9; } if (def.start) def.start(u); W.units.push(u); W.alive[team].push(u); emit('spawn', u); return u;
  };
  W.remove = (u) => { const i = W.units.indexOf(u); if (i < 0) return; W.units.splice(i, 1); for (const l of W.alive) { const k = l.indexOf(u); if (k >= 0) l.splice(k, 1); } for (const o of W.units) if (o.target === u) o.target = null; if (u.leash) u.leash.forEach((j) => P.killJoint(j)); if (u.pin) DW.combat.letGo(u); if (u.grabbed) DW.combat.letGo(u.grabbed); R.destroy(u); u.gone = true; emit('remove', u); };
  // puts a fighter somewhere else, standing
  W.place = (u, x, y, z, h) => { const q = Q.yaw([], h); for (let i = 0; i < NB; i++) { const b = body.B[i], w = Q.rot([], q, V.mul([], b.at, u.size)); P.place(u.bodies[i], [x + w[0], y + w[1], z + w[2]], Q.mul([], q, b.q)); P.setV(u.bodies[i], 0, 0, 0); P.setW(u.bodies[i], 0, 0, 0); } u.face = h; u.hzNow.fill(-1); R.read([u]); const keep = u.sway; M.init(u, h); u.sway = keep; u.flyY = undefined; u.leap = 0; if (W.mode === 'place') { u.home = [x, y, z]; u.homeH = h; } emit('place', u); };
  // adds speed to a whole fighter at once
  W.push = (u, x, y, z) => { for (let i = 0; i < NB; i++) if (R.attached(u, i)) { const m = u.kg[i]; P.push(u.bodies[i], x * m, y * m, z * m); } };
  W.stopAll = (u, k = 0) => { for (let i = 0; i < NB; i++) P.setV(u.bodies[i], u.v[i * 3] * k, u.v[i * 3 + 1] * k, u.v[i * 3 + 2] * k); };

  // ---- loose things: dropped weapons, rubble, cars ---- view draws them by `look`
  W.thing = (o) => { const t = Object.assign({ id: W.uid++, p: [0, 0, 0], q: [0, 0, 0, 1], born: W.time }, o); W.things.push(t); emit('thing', t); return t; };
  W.dropThing = (t) => { const i = W.things.indexOf(t); if (i < 0) return; W.things.splice(i, 1); if (t.shapes) t.shapes.forEach(P.untag); if (t.body) P.kill(t.body); t.gone = true; emit('unthing', t); };
  let ids = new BigInt64Array(0), buf = new Float32Array(0);
  const readThings = () => { const l = W.things.filter((t) => t.body && !t.fixed), n = l.length; if (!n) return; if (ids.length < n) { ids = new BigInt64Array(n + 64); buf = new Float32Array((n + 64) * 7); } for (let i = 0; i < n; i++) ids[i] = l[i].body; P.readAll(ids.subarray(0, n), buf.subarray(0, n * 7)); P.sync(); for (let i = 0; i < n; i++) { const t = l[i], k = i * 7; t.p[0] = buf[k]; t.p[1] = buf[k + 1]; t.p[2] = buf[k + 2]; t.q[0] = buf[k + 3]; t.q[1] = buf[k + 4]; t.q[2] = buf[k + 5]; t.q[3] = buf[k + 6]; } };
  W.readThings = readThings;

  // ---- hands and weapons in the world ----
  const fq = [0, 0, 0, 1], wq = [0, 0, 0, 1], wp = [0, 0, 0];
  // hand k (0 right, 1 left): fills o.p (where the grip is) and o.q (how the weapon is turned)
  W.hand = (u, k, o) => { const i = k ? LAL : LAR, s = u.size; M.quat(u, i, fq); Q.rot(wp, fq, body.wristPin); o.p[0] = u.p[i * 3] + wp[0] * s; o.p[1] = u.p[i * 3 + 1] + wp[1] * s; o.p[2] = u.p[i * 3 + 2] + wp[2] * s; Q.mul(wq, fq, u.wrist[k]); Q.rot(wp, wq, body.grip[k]); V.adds(o.p, o.p, wp, s); Q.mul(o.q, wq, GRIPQ); return o; };
  const ho = { p: [0, 0, 0], q: [0, 0, 0, 1] };
  W.muzzle = (u, k, out) => { const w = u.weapon[k] || u.weapon[0], m = (w && w.muzzle) || [0, 0.05, 0.25]; W.hand(u, k, ho); Q.rot(wp, ho.q, m); return V.adds(out, ho.p, wp, u.size); };
  W.chest = (u, o = [0, 0, 0]) => M.at(u, CHE, [0, 0.13, 0], o);
  W.headAt = (u, o = [0, 0, 0]) => M.at(u, HEA, [0, 0.13, 0.02], o);

  W.drop = (u, k) => { // lets go of a weapon: it becomes a loose thing
    const w = u.weapon[k]; if (!w || !u.armed[k] || w.bound) return; u.armed[k] = false; W.hand(u, k, ho); const s = u.size, L = w.to || 0.5, B0 = w.from || -0.1, r = Math.max(0.02, (w.r || 0.02)) * s, i = (k ? LAL : LAR) * 3; const b = P.body({ p: ho.p, q: ho.q, v: [u.v[i], u.v[i + 1], u.v[i + 2]], w: [u.w[i], u.w[i + 1], u.w[i + 2]], ad: 0.6 }); const sh = P.capsule(b, [0, B0 * s, 0], [0, L * s, 0], r, { density: ((w.kg || 1.5) * s * s) / (Math.PI * r * r * (L - B0) * s), fric: 0.6, cat: P.cat.DEBRIS, mask: P.cat.WORLD | P.cat.PROP }); W.thing({ body: b, shapes: [sh], look: 'weapon', def: u.def, hand: k, size: s, team: u.team, life: 25 });
  };

  // ---- one step of the whole battle ----
  const one = (u, dt, fight) => { if (u.held) { u.held -= dt; if (u.held <= 0) W.unhold(u); return; } if (fight) { DW.combat.status(u, dt); if (u.pin || u.grabbed) DW.combat.holds(u, dt); } if (!u.dead) { if (u.stun > 0) u.stun -= dt; if (u.cue) u.cue(u, dt); else if (fight) { if (u.player) u.player(u, dt); else DW.ai.tick(u, dt); } else if (DW.ai.idle) DW.ai.idle(u, dt); if (!u.player && !u.cue) DW.ai.rim(u); A.tick(u, dt); } M.tick(u, dt); };
  // a mistake with one fighter costs him his move, never the battle. If it does not end, he falls, and at last he is taken away
  const stumble = (u, e) => { DW.slip(e, 'fighter ' + u.def.id); u.slips = (u.slips || 0) + 1; try { A.stop(u); u.target = null; u.pw = undefined; if (u.slips > 40 && !u.dead) DW.combat.die(u, { kind: 'fall', d: [0, -1, 0] }); else if (u.slips > 160) W.remove(u); } catch (x) { DW.slip(x, 'stumble'); } };
  const freed = () => { if (!W.freeze) return; for (const t of W.units) if (t.held) t.held = Math.min(t.held, 0.001); W.freeze = null; W.holdThings(false); };
  const turn = (dt) => {
    const t = DW.attempt; W.tick++; W.time += dt; M.time += dt; const fight = W.mode === 'fight'; if (fight) W.rush = 1 + Math.max(0, W.time - W.began - 75) / 40; // the longer a battle lasts, the harder the blows: every battle comes to an end
    for (let i = 0; i < W.units.length; i++) { const u = W.units[i]; try { one(u, dt, fight); } catch (e) { stumble(u, e); } }
    if (fight) { t('beams', DW.shots.before, dt); for (let i = 0; i < W.hooks.length; i++) { let on = true; try { on = W.hooks[i](dt) !== false; } catch (e) { on = false; DW.slip(e, 'power'); t('freed', freed); } if (!on) W.hooks.splice(i--, 1); } }
    P.step(dt); R.read(W.units); readThings(); lost();
    if (fight) { t('blows', DW.combat.sweep, dt); t('shots', DW.shots.tick, dt); t('tidy', tidy, dt); judge(); }
    emit('tick', dt);
  };
  // who is nowhere any more (his place is no number) is taken away before he spoils the others
  const lost = () => { for (let i = W.units.length - 1; i >= 0; i--) { const u = W.units[i], n = u.p[0] + u.p[1] + u.p[2] + u.p[6] + u.p[7] + u.p[8]; if (n - n === 0 && u.p[0] < 1e5 && u.p[0] > -1e5 && u.p[1] < 1e4) continue; DW.slip(new Error('nowhere'), 'fighter ' + u.def.id); u.dead = true; W.remove(u); } for (let i = W.things.length - 1; i >= 0; i--) { const p = W.things[i].p, n = p[0] + p[1] + p[2]; if (n - n !== 0 || p[1] < -160) W.dropThing(W.things[i]); } };
  W.step = turn;
  const tidy = (dt) => {
    for (let i = W.things.length - 1; i >= 0; i--) { const t = W.things[i]; if (t.life && (t.life -= dt) <= 0) W.dropThing(t); }
    for (let i = W.units.length - 1; i >= 0; i--) { const u = W.units[i]; if (u.form > 0) { u.form -= dt; u.vanish = Math.max(0, Math.min(0.999, u.form / 1.1)); } if (!u.dead) { if (u.temp && (u.temp -= dt) <= 0) DW.combat.vanish(u); else if (u.p[1] < (W.abyss === undefined ? -30 : W.abyss)) DW.combat.die(u, { kind: 'fall', d: [0, -1, 0] }); } else if (u.fade && (u.fade -= dt) <= 0) W.remove(u); else if (u.p[1] < -80) W.remove(u); }
  };
  W.count = (team) => { let n = 0; for (const u of W.alive[team]) if (!u.master) n++; return n; };
  const judge = () => { if (W.over) return; const a = W.count(0), b = W.count(1); if (a && (b || W.endless)) return; W.over = { team: a ? 0 : b ? 1 : -1, at: W.time }; emit('over', W.over); };
  W.start = () => { W.mode = 'fight'; W.over = null; W.began = W.hurtAt = W.time; W.rush = 1; for (const u of W.units) { u.born = W.time; u.cd = rand(0.1, 0.7); } emit('fight'); };

  // stops a fighter in time: his body becomes solid as rock, and goes on exactly where it was
  W.hold = (u, t) => { if (!u.held) { u.keepV = [u.v.slice(), u.w.slice()]; for (const b of u.bodies) P.setType(b, 0); } u.held = Math.max(u.held || 0, t); };
  W.unhold = (u) => { u.held = 0; u.bodies.forEach((b, i) => { P.setType(b, 2); P.setV(b, u.keepV[0][i * 3], u.keepV[0][i * 3 + 1], u.keepV[0][i * 3 + 2]); P.setW(b, u.keepV[1][i * 3], u.keepV[1][i * 3 + 1], u.keepV[1][i * 3 + 2]); }); if (u.owed) { const l = u.owed; u.owed = null; for (const o of l) DW.combat.hurt(u, o); } };
  W.holdThings = (on) => { for (const t of W.things) if (t.body && !t.fixed) { if (on && !t.keepV) { const q = [0, 0, 0]; P.getV(t.body, q, 0); t.keepV = [q, [0, 0, 0]]; P.setType(t.body, 0); } else if (!on && t.keepV) { P.setType(t.body, 2); P.setV(t.body, ...t.keepV[0]); P.setW(t.body, ...t.keepV[1]); t.keepV = null; } } };
  // everyone within r of a point; f(u, distance)
  W.around = (p, r, f, team = -1) => { for (let i = 0; i < W.units.length; i++) { const u = W.units[i]; if (team >= 0 && u.team !== team) continue; const dx = u.p[CHE * 3] - p[0], dy = u.p[CHE * 3 + 1] - p[1], dz = u.p[CHE * 3 + 2] - p[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) - 0.25 * u.size; if (d < r) f(u, Math.max(0, d)); } };
  W.foe = (u) => W.alive[1 - u.team];
  // changes sides in the middle of a battle (and back again)
  W.defect = (u, team) => { if (u.team === team || u.dead) return; const l = W.alive[u.team], i = l.indexOf(u); if (i >= 0) l.splice(i, 1); u.team = team; W.alive[team].push(u); u.target = null; A.stop(u); for (const o of W.units) if (o.target === u) o.target = null; emit('defect', u); };
})();
