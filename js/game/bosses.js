// Boss fights: the rules per difficulty and the machinery that every boss's moves are written with.
// The moves themselves live in boss-tibia.js, boss-skin.js and boss-king.js. Each move also carries the text for the BOSS GUIDE.
'use strict';
(() => {
  const HY = window.HY, { clamp, sat, rand, pick, chance, wrap, smooth } = HY, { sin, cos, hypot, atan2, abs, min, max, PI, floor } = Math, P = HY.player, Po = HY.poses, J = HY.J, Z = HY.zones;
  const BS = (HY.boss = { cur: null, more: [], KITS: {}, ORDER: ['skin', 'tibia', 'king'], lost: null, held: null, gear: null }), LVL = { chill: 0, normal: 1, hell: 2 };
  BS.level = () => { if (HY.might.on) return 2; const l = LVL[HY.save.opt.level]; return l === undefined ? 1 : l; };

  // warn: how early you see an attack. rest: pause between attacks. dps + pool: how much damage his bones let through before they harden (over: what still gets through then).
  // mercy: once you are back on your feet, nothing can hit you for this many seconds (being knocked down must never be a death sentence). hurt: his strength
  const RULE = (BS.RULE = [{ warn: 1.6, rest: [1.9, 3], dps: 58, pool: 170, over: 0.3, mercy: 1.3, milk: 14, hurt: 1.2 }, { warn: 1, rest: [0.8, 1.5], dps: 34, pool: 115, over: 0.18, mercy: 0.8, milk: 24, hurt: 1.35 }, { warn: 0.66, rest: [0.2, 0.65], dps: 30, pool: 100, over: 0.1, mercy: 0.45, milk: 34, hurt: 1 }]);
  // On Hell a boss fight is pure skill: no aura, no poke, no Snap, no hiding behind an emote or a milkshake
  Object.defineProperty(HY, 'pure', { get: () => !!BS.cur && BS.level() === 2 && (!HY.sandbox.on || HY.sandbox.fair()) });
  BS.noRide = () => !!BS.cur && BS.level() > 0 && (!HY.sandbox.on || HY.sandbox.fair()); // and from Normal on: no cars, no dragon
  BS.deny = (s) => { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); HY.hud.hint(s, 2.4); };

  // run a move: a generator that yields seconds to wait, or a function that says when to go on
  const step = (g, dt) => { let left = dt; for (let i = 0; i < 30; i++) { if (typeof g.wait === 'number') { g.wait -= left; if (g.wait > 1e-6) return true; left = max(0, -g.wait); } else if (g.wait) { if (!g.wait(left)) return true; left = 0; } const n = g.it.next(); if (n.done) return false; g.wait = n.value === undefined ? 0 : n.value; } return true; };

  const lethal = () => BS.level() === 2 && (!HY.might.on || HY.might.lethal()); // red zones that kill at once. In the levels of Hell they start later
  class Boss {
    constructor(f, kit) {
      Object.assign(this, { f, kit, t: 0, rest: 1, main: null, sides: [], things: [], shots: [], cds: {}, id: '', last: '', open: 0, pool: 1e9, focus: 0, focusMax: 0, uncapped: false, shield: false, hurtSum: 0, phase: 1, pose: null, pt: 0, pa: 14, turn: 0, vx: 0, vz: 0, acc: 60, air: 0, away: 0, milkT: 10, text: '', say2: '', gates: kit.gates ? kit.gates(BS.level()) : [], hell: BS.level() === 2, dying: false, over: false, told: {} });
      f.B = this; f.brain = (dt, D, dx, dz) => this.brain(dt, D, dx, dz); f.customPose = (r, t, dt) => this.posing(r, t, dt);
    }
    // ---- numbers ----
    get L() { return BS.level(); }
    get R() { return (HY.might.on && HY.might.rule) || RULE[BS.level()]; }
    v(a, b, c) { return [a, b, c][BS.level()]; }
    T(s) { return s * this.R.warn; } // how long a warning lasts here
    get hpk() { return this.f.hp / this.f.maxHp; }

    // ---- the body ----
    act(fn, a = 14) { this.pose = fn; this.pt = 0; this.pa = a; }
    run(vx, vz, acc = 90) { this.vx = vx; this.vz = vz; this.acc = acc; }
    halt(acc = 70) { this.vx = this.vz = 0; this.acc = acc; }
    posing(r, t, dt) { const p = this.pose || (this.kit.idlePose && ((r2, u, t2) => this.kit.idlePose(this, r2, u, t2))); if (!p) return false; return p(r, this.pt, t, dt) === false ? false : this.pose ? this.pa : 11; }
    say(s, t = 2.4) { HY.hud.caption(s, t, this.kit.name); }
    sound(n, vol = 1, rate = 1, o = {}) { const f = this.f; return HY.audio.play(n, { x: f.x, y: f.y + 1.4 * f.s, z: f.z, vol, rate, ref: 26, ...o }); }
    hand(j, out = [0, 0, 0]) { return this.f.rig.point(j, 0, -0.07, 0, out); }
    dist() { return hypot(P.x - this.f.x, P.z - this.f.z); }
    toP() { return atan2(P.x - this.f.x, P.z - this.f.z); }
    touches(r) { return this.dist() < r + P.r && P.y < this.f.y + 1.9 * this.f.s && P.y > this.f.y - 1.5; }
    // step out of one hole in the air and into another
    blink(x, z, col = [0.4, 1.4, 4.4]) {
      const f = this.f, F = HY.fx, hole = (a, y, b) => { F.ring(a, y + 0.15, b, 3.2 * f.s * 0.6, 0.5, col, [0, 1, 0], 0.9); for (let i = 0, n = F.n(26); i < n; i++) { const g = rand(6.28), d = rand(0.4, 1.3) * f.s * 0.6; F.p(a + cos(g) * d, y + rand(0, 2) * f.s, b + sin(g) * d, -cos(g) * 2, rand(1, 4), -sin(g) * 2, { size: rand(0.1, 0.3), size1: 0.02, life: rand(0.3, 0.7), color: col, frame: F.F.spark, mode: 2, stretch: 0.12 }); } };
      hole(f.x, f.y, f.z); this.sound('portal', 0.9); f.x = x; f.z = z; f.y = HY.world.ground(x, z, P.y + 2, 2); f.vx = f.vz = f.vy = 0; f.onG = true; f.yaw = this.toP(); f.rig.h.live = f.rig.sh.live = false; hole(f.x, f.y, f.z); this.sound('portal', 1);
    }
    // a free spot about r metres from the player, on the side of angle a if possible
    spot(r, a = rand(6.28)) { for (let k = 0; k < 24; k++) { const g = a + (k % 2 ? 1 : -1) * floor((k + 1) / 2) * 0.27, x = P.x + sin(g) * r, z = P.z + cos(g) * r; if (HY.nav.open(x, z) && HY.terrain(x, z) > -0.5 && (!this.kit.arena || hypot(x - this.kit.arena[0], z - this.kit.arena[1]) < this.kit.arena[2])) return [x, z]; } return [P.x + sin(a) * r, P.z + cos(a) * r]; }

    // ---- hurting the player ----
    strike(o) { // o: dmg dx dz knock kill (on Hell) raw (no blocking) parry (a perfect block turns it around)
      if (P.god && HY.sandbox.on) return false; const f = this.f, dead = !!o.kill && lethal(); if (P.car) { P.car.hurt(o.dmg * 2.2, f); P.car.vx += (o.dx || 0) * 8; P.car.vz += (o.dz || 0) * 8; return true; } if (!P.canBeHit()) return false; BS.killer = { boss: this.kit.id, move: o.id || this.id };
      P.hurt(dead ? 1e4 : o.dmg * this.R.hurt, { dx: o.dx || 0, dy: 0.5, dz: o.dz || 0, knock: o.knock || 0, src: o.src || f, B: this, type: o.type || 'boss', raw: !!o.raw || dead, parry: o.parry, dead }); if (!P.dead) { P.safe = max(P.safe, P.st === 'fling' ? this.R.mercy : o.gap === undefined ? 0.3 : o.gap); if (P.st === 'fling') this.floored = true; } return true;
    }
    // a warning on the floor that turns into a hit
    zone(kind, o) {
      const id = this.id, dead = !!o.kill && lethal(), q = Z.add(kind, { y: this.f.y, dead, col: dead && !o.keepCol ? Z.COL.dead : o.raw ? Z.COL.grab : Z.COL.out, src: this, ...o, ...(dead && !o.keepCol ? { col: Z.COL.dead } : {}) });
      if (o.dmg) q.hit = () => { let dx = P.x - q.x, dz = P.z - q.z; if (kind === 'rect') { dx = sin(q.yaw); dz = cos(q.yaw); } const l = hypot(dx, dz) || 1; if (this.strike({ id, ...o, dx: dx / l, dz: dz / l }) && o.got) o.got(); }; return q;
    }
    wave(x, y, z, o = {}) { const id = this.id; this.sound('thump', 0.8, 0.8); return Z.wave(x, y, z, { hit: (w, dx, dz) => this.strike({ id, dmg: 22, knock: 12, ...o, dx, dz }), ...o }); }
    // bullets: a sculpted part flying straight (teeth, skulls, arrows)
    shot(o) { const s = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.3, dmg: 12, life: 5, t: 0, k: 1, a: rand(6), spin: 9, part: 'tooth', tint: [1, 1, 1], id: this.id, ...o }; if (this.shots.length > 150) this.shots.shift(); this.shots.push(s); return s; }
    // anything else with a life of its own: tick(dt) returns true when it is over
    thing(o) { o.t = 0; o.id = this.id; this.things.push(o); return o; }
    side(gen) { this.sides.push({ it: gen, wait: 0, id: this.id }); }

    // ---- being hurt ----
    // Emptying a magazine into him works for a moment, then his bones harden. When he is OPEN everything gets through, and then some.
    soften(dmg, h = {}) {
      if (this.dying) return 0; if (this.loyal || (HY.sandbox.on && !HY.sandbox.fair() && (h.src === P || (P.car && h.src === P.car)))) return dmg; return this.gate(this.soft(dmg, h)); }
    // some moments (the snap, a second phase) cannot be skipped with one lucky hit
    gate(d) { const g = this.gates[0]; if (!g) return d; const lim = this.f.hp - g[0] * this.f.maxHp; if (d < lim) return d; this.gates.shift(); const id = (this.must = g[1]); HY.later(0, () => { if (this.dying || this.over) return; this.cancel(); this.f.hp = max(this.f.hp, g[0] * this.f.maxHp); this.f.set('free'); this.begin(id, this.kit.moves[id].run(this, this.f), this.kit.moves[id].o); }); return max(0, lim); }
    soft(dmg, h) {
      if (this.shield && h.src === P) { this.clink(h); if (this.kit.onShield) this.kit.onShield(this, h); return 0; } if (h.src !== P || h.pass || h.type === 'poke' || h.type === 'snap') return dmg; this.fought = 1; const pw = max(0.01, P.power()), R = this.R; let raw = dmg / pw; if (h.type === 'blast' || h.type === 'shout') raw = min(raw, 110);
      if (this.kit.soften) raw = this.kit.soften(this, raw, h); if (this.focus > 0) { this.focus -= raw; HY.fx.sparks(h.x || this.f.x, h.y || this.f.y + 2, h.z || this.f.z, 4, HY.fx.COL.gold, 6); }
      if (!this.uncapped) { const a = min(raw, this.pool); this.pool -= a; if (raw - a > 1) { this.hardT = 0.7; if (chance(0.5)) this.clink(h); } raw = a + (raw - a) * R.over; } if (this.open > 0) raw *= 1.5; if (HY.might.on) raw *= 1 + 0.3 * HY.might.has('slayer'); this.hurtSum += raw; return raw * pw;
    }
    clink(h) { HY.audio.play('clang', { x: this.f.x, y: this.f.y + 2, z: this.f.z, vol: 0.35, rate: rand(1.3, 1.6), gap: 0.09 }); HY.fx.sparks(h.x || this.f.x, h.y || this.f.y + 2, h.z || this.f.z, 5, [2, 2, 2.4], 6); }
    // a perfect block throws his own force back at him
    parried(h) { if (this.over || this.dying || !h.parry) return; HY.yeah('RIBOSTE', 26, { money: 60, sub: 'Now hit him!' }); this.cancel(); this.f.hurt(this.v(60, 80, 90) * max(1, P.power()), { src: P, pass: true, type: 'parry', dx: -h.dx, dz: -h.dz, knock: 0, x: this.f.x, y: this.f.y + 1.4 * this.f.s, z: this.f.z }); if (!this.dying) this.begin('open', this.opening(this.v(3, 2.2, 1.5))); }
    // FUS RO DAH staggers him, but he learns
    shouted(dx, dz, q) { const t = this.t; this.f.vx += dx * (6 + 10 * q); this.f.vz += dz * (6 + 10 * q); if (HY.sandbox.on && !HY.sandbox.fair() && !this.dying && !this.loyal) { this.cancel(); this.begin('open', this.opening(2.5)); return; } if (this.shield || this.dying || t < (this.deaf || 0)) { if (!this.shield) { this.say(pick(this.kit.shrugs), 1.8); } return; } this.deaf = t + this.v(8, 16, 30); if (this.main && this.main.solid) return; this.cancel(); this.begin('open', this.opening(this.v(2.4, 1.8, 1.1))); }
    *opening(t, pose) {
      const f = this.f; this.open = t; this.pool = max(this.pool, this.R.pool); this.halt(30); this.turn = 0; this.say2 = 'OPEN! HIT HIM!'; this.act(pose || ((r, u) => { const k = min(1, u * 6), s = sin(u * 3.4), c = cos(u * 2.7); Po.idle(r, u, 0); r.hips(0.03 * s, -0.16 * k, 0, 0, 0.1 * s, 0.05 * s); r.torso(0.5 * k + 0.06 * c, 0.24 * s, 0.14 * s); r.head(0.42 * k, 0.4 * c, 0.3 * s); r.jaw(0.4); r.armL(0.3, 0.16, 0, 0.32); r.armR(0.36, 0.16, 0, 0.3); r.legL(0.42, 0.24, 0.2, 0.74, 0.2); r.legR(0.1, 0.26, 0.3, 0.6, 0.3); }), 9);
      let st = 0; yield (dt) => { st -= dt; if (st <= 0) { st = 0.12; const a = f.time * 5, h = f.y + 2.25 * f.s; for (const g of [a, a + 2.1, a + 4.2]) HY.fx.p(f.x + cos(g) * 0.45 * f.s, h, f.z + sin(g) * 0.45 * f.s, 0, 0.2, 0, { size: 0.26 * f.s * 0.6, life: 0.3, color: HY.fx.COL.gold, frame: HY.fx.F.star }); } return this.open <= 0 || pose === true; };
      this.say2 = '';
    }

    // ---- choosing what to do ----
    begin(id, gen, o = {}) { this.main = { it: gen, wait: 0, ...o }; this.id = id === 'open' ? this.id : id; const m = this.kit.moves[id]; if (m) { this.last = id; this.cds[id] = this.t + (m.cd ? (m.cd.length ? m.cd[this.L] : m.cd) : 0); const n = (this.told[id] = (this.told[id] || 0) + 1); this.say2 = this.L === 2 ? '' : m.name + (this.L === 0 || n < 3 ? `: ${m.tip}` : ''); } }
    finish() { this.main = null; this.pose = null; this.halt(); this.turn = 0; this.uncapped = false; this.focus = this.focusMax = 0; this.say2 = ''; this.f.ghost = false; if (this.kit.reset) this.kit.reset(this); const r = this.R.rest, k = this.kit.pace ? this.kit.pace(this) : 1; this.rest = rand(r[0], r[1]) * k; }
    cancel() { if (this.main) { const m = this.main; this.main = null; try { m.it.return(); } catch (e) { /* he killed you in the middle of this very move */ } this.finish(); } this.open = 0; this.say2 = ''; for (let i = Z.list.length - 1; i >= 0; i--) if (Z.list[i].src === this && !Z.list[i].struck && !Z.list[i].free) Z.list.splice(i, 1); if (BS.held) BS.letGo(); if (HY.frozen) BS.thaw(); }
    next(D) {
      const L = this.L, list = []; let sum = 0; for (const id in this.kit.moves) { const m = this.kit.moves[id]; if (!m.run || m.lv > L || m.w === 0 || (m.phase && m.phase !== this.phase) || (this.cds[id] || 0) > this.t) continue; let w = m.w === undefined ? 1 : typeof m.w === 'function' ? m.w(this, D) : m.w; if (id === this.last) w *= 0.15; if (w > 0) { list.push([id, w]); sum += w; } }
      if (!sum) { this.rest = 0.3; return; } let q = rand(sum); for (const [id, w] of list) if ((q -= w) <= 0) return this.begin(id, this.kit.moves[id].run(this, this.f), this.kit.moves[id].o); this.begin(list[0][0], this.kit.moves[list[0][0]].run(this, this.f));
    }
    // between attacks he comes for you
    prowl(dt, D, dx, dz) { const f = this.f, near = this.kit.near || 4.5, sp = this.v(3.4, 5, 7.2) * (this.kit.legs || 1); if (D > near) f.goto(dt, dx, dz, D > 16 ? sp * 1.5 : sp, 7); else { this.circle = this.circle || (chance(0.5) ? 1 : -1); f.steer(dt, (-dz / (D || 1)) * this.circle * 2.2, (dx / (D || 1)) * this.circle * 2.2, 20); f.face(atan2(dx, dz), 8, dt); } }

    brain(dt, D, dx, dz) {
      const f = this.f; if (this.over || P.dead) { if (this.main) this.cancel(); f.steer(dt, 0, 0, 30); f.face(atan2(dx, dz), 3, dt); if (!this.gloat) { this.gloat = true; this.act(this.kit.gloat || ((r, u) => Po.hellyeah(r, u)), 9); } return true; } if (this.gloat) { this.gloat = false; this.pose = null; }
      if (!this.main && this.must) this.begin(this.must, this.kit.moves[this.must].run(this, f), this.kit.moves[this.must].o); // interrupted in a moment that has to happen: once more
      if (this.kit.brain && this.kit.brain(this, dt, D, dx, dz)) return true;
      if (this.main) { const m = this.main; if (!step(m, dt) && this.main === m) { this.must = ''; this.finish(); } } else { this.rest -= dt; this.prowl(dt, D, dx, dz); if (this.rest <= 0) this.next(D); return true; }
      if (this.main && !f.ghost) { f.steer(dt, this.vx, this.vz, this.acc); if (this.turn) f.face(atan2(dx, dz), this.turn, dt); } return true;
    }

    // ---- every frame, whatever state he is in ----
    tick(dt) {
      const f = this.f, R = this.R; this.pt += dt; this.hardT = max(0, (this.hardT || 0) - dt); if (this.over) { this.objects(dt); return; } this.t += dt; if (BS.level() !== 2) this.hell = false;
      if (this.open > 0) this.open = max(0, this.open - dt); this.pool = min(R.pool, this.pool + R.dps * dt * (this.open > 0 ? 4 : 1));
      if (f.st === 'poke' && this.main && this.main.solid) f.st = 'free'; if (f.st !== 'free' && f.st !== 'rise' && (this.main || Z.list.length)) this.cancel(); if (HY.truce) { Z.clear(); this.shots.length = 0; } // somebody poked him, or it is midnight
      if (this.kit.tick) this.kit.tick(this, dt); if (this.floored) { if (P.st === 'fling' || P.st === 'getup') P.safe = max(P.safe, R.mercy); else this.floored = false; }
      if (HY.frozen > 0) return; if (!P.dead && f.st === 'free') for (let i = this.sides.length - 1; i >= 0; i--) { const s = this.sides[i], id = this.id; this.id = s.id; if (!step(s, dt)) this.sides.splice(i, 1); this.id = id; }
      this.objects(dt); if (P.dead || this.dying) return;
      // up in the air is not a hiding place
      const up = P.st !== 'fling' && P.st !== 'held' && (P.onG ? f.onG && P.y > f.y + 3.4 : P.y > HY.world.ground(P.x, P.z, P.y) + 2.4); /* neither is a roof */ this.air = up ? this.air + dt : max(0, this.air - dt * 2); if (this.air > this.v(5, 1.7, 0.95) && this.kit.antiAir && !this.main && f.st === 'free') { this.air = -this.v(4, 2.5, 1.6); this.kit.antiAir(this); }
      // running away does not work either
      const far = typeof this.kit.leash === 'function' ? this.kit.leash(this) : this.kit.leash; if (far && !this.main && f.st === 'free' && this.dist() > far) { const [x, z] = this.spot(this.v(12, 10, 7), P.speed > 3 ? atan2(P.vx, P.vz) : rand(6.28)); this.blink(x, z); this.rest = max(this.rest, this.v(1.6, 0.8, 0.25)); }
      if ((this.milkT -= dt) <= 0) { this.milkT = R.milk * rand(0.8, 1.2); if (HY.drops.list.filter((d) => d.boss).length < 3) { const [x, z] = this.spot(rand(8, 13)); HY.drops.add(chance(0.62) ? 'milk' : 'ammo', x, HY.world.ground(x, z, P.y + 1), z, { life: 26 }).boss = true; } }
    }
    objects(dt) {
      for (let i = this.things.length - 1; i >= 0; i--) { const o = this.things[i]; if (!o) continue; o.t += dt; const id = this.id; this.id = o.id; const end = o.tick && o.tick(dt); this.id = id; if (end) { const k = this.things.indexOf(o); if (k >= 0) this.things.splice(k, 1); } }
      const S = this.shots; for (let i = S.length - 1; i >= 0; i--) {
        const s = S[i]; if (!s) continue; s.t += dt; if (s.steer) s.steer(s, dt); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.a += s.spin * dt; const dx = P.x - s.x, dz = P.z - s.z, d = hypot(dx, dz); let end = s.t > s.life;
        if (!end && d < s.r + 0.34 && s.y > P.y - s.r && s.y < P.y + 1.85 + s.r && P.canBeHit()) { const l = hypot(s.vx, s.vz) || 1; if (s.hit) s.hit(s); else this.strike({ id: s.id, dmg: s.dmg, knock: s.knock || 3, dx: s.vx / l, dz: s.vz / l, gap: 0.22, src: this.f }); end = true; } if (!end && (s.y < HY.terrain(s.x, s.z) - 0.2 || (s.t > 0.1 && i % 2 === HY.frame % 2 && !HY.world.clear(s.x - s.vx * dt * 2, s.y, s.z - s.vz * dt * 2, s.x, s.y, s.z)))) end = true;
        if (end) { if (s.die) s.die(s); else HY.fx.shards(s.x, s.y, s.z, 3, 0, 1, 0, [0.8, 0.7, 0.5]); const k = S.indexOf(s); if (k >= 0) S.splice(k, 1); }
      }
    }
    draw() { for (const o of this.things) if (o.draw) o.draw(); for (const s of this.shots) { if (!s.part) continue; const y = s.flat ? atan2(s.vx, s.vz) : s.a; BS.part(s.part, s.x, s.y, s.z, s.k, s.tint, { yaw: y, rx: s.flat ? s.rx || 0 : s.a * 0.7, o: s.o }); } if (this.kit.draw) this.kit.draw(this); }

    // ---- his last moment ----
    finale(h) { if (this.dying) return; this.cancel(); this.sides.length = 0; for (const o of this.things) if (o.end) o.end(); this.things.length = 0; this.shots.length = 0; Z.clear(); this.dying = true; this.f.hp = 0; HY.audio.duck(3); if (this.kit.finale) this.kit.finale(this, h); else this.f.kill(h.type, h); }
    end() { this.cancel(); this.sides.length = 0; for (const o of this.things) if (o.end) o.end(); this.things.length = 0; this.shots.length = 0; Z.clear(); this.over = true; if (this.kit.end) this.kit.end(this); HY.R.fx.exposure = 1.16; HY.world.discs.length = 0; P.flip = P.bub = 0; }
  }
  BS.Boss = Boss;

  // ---------------------------------------------------------------- small shared tools for the kits
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), el = new Float32Array(16);
  BS.part = (name, x, y, z, k, tint, o = {}) => { q1.setFromAxisAngle(AY, o.yaw || 0); if (o.rx) q1.multiply(q2.setFromAxisAngle(AX, o.rx)); if (o.rz) q1.multiply(q2.setFromAxisAngle(AZ, o.rz)); m4.compose(v3.set(x, y, z), q1, s3.set(k * (o.kx || 1), k * (o.ky || 1), k * (o.kz || 1))); m4.toArray(el); const c = HY.R.cam.position, d = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2; HY.sk.part(name, el, tint, o.o || {}, d < 330 * max(1, k * k * 0.12) ? 0 : 1); return el; };
  BS.beam = (ax, ay, az, bx, by, bz, w, col, life = 0.12, a = 1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, F = HY.fx, o = { life, mode: 2, stretch: -1, axis: [dx, dy, dz], frame: F.F.glow, rot: 0, spin: 0 }; F.p(bx, by, bz, 0, 0, 0, { ...o, size: w * 2, size1: w, color: col, alpha: 0.24 * a }); F.p(bx, by, bz, 0, 0, 0, { /* a stretched particle hangs behind its position, so it sits at the far end */ ...o, size: w * 0.7, size1: w * 0.2, color: [1.2 + col[0] * 0.6, 1.2 + col[1] * 0.6, 1.2 + col[2] * 0.6], alpha: 0.8 * a }); };
  // a part whose own -Y axis runs along (dx, dy, dz): limbs, hands, lances. kr: thickness, ky: length
  BS.limb = (name, x, y, z, dx, dy, dz, kr, ky, tint, o = {}, lod) => { const l = hypot(dx, dy, dz) || 1; dx /= -l; dy /= -l; dz /= -l; let ax = abs(dy) > 0.95 ? 1 : 0, ay = ax ? 0 : 1, az = 0; let xx = dy * az - dz * ay, xy = dz * ax - dx * az, xz = dx * ay - dy * ax; const m = hypot(xx, xy, xz) || 1; xx /= m; xy /= m; xz /= m; const zx = xy * dz - xz * dy, zy = xz * dx - xx * dz, zz = xx * dy - xy * dx; el[0] = xx * kr; el[1] = xy * kr; el[2] = xz * kr; el[3] = 0; el[4] = dx * ky; el[5] = dy * ky; el[6] = dz * ky; el[7] = 0; el[8] = zx * kr; el[9] = zy * kr; el[10] = zz * kr; el[11] = 0; el[12] = x; el[13] = y; el[14] = z; el[15] = 1; const c = HY.R.cam.position; HY.sk.part(name, el, tint, o, lod === undefined ? ((x - c.x) ** 2 + (z - c.z) ** 2 < 300 ? 0 : 1) : lod); };
  // is this point on the player's screen, with nothing in between?
  const pj = {}; BS.inView = (x, y, z, m = 0.03) => { if (!HY.cam.project(x, y, z, pj)) return false; const W = HY.R.w, H = HY.R.h, c = HY.R.cam.position; return pj.x > -W * m && pj.x < W * (1 + m) && pj.y > -H * 0.35 && pj.y < H * 1.35 && HY.world.clear(c.x, c.y, c.z, x, y, z); };
  // a small helper with a life bar of its own (flying skulls, crawling hands): every weapon can hit it
  BS.minion = (o) => {
    const m = new HY.Foe('grunt', o.x, o.z, { aggro: true, hp: 1, s: o.s || 0.7, y: o.y }); m.maxHp = m.hp = o.hp || 1; m.keep = true; m.mini = o; m.st = 'mini'; m.t = 0; m.y = o.y; m.alert = () => {}; m.stagger = m.fear = m.slip = m.dust = m.fling = m.set = () => {}; m.r2 = o.r || 0.5;
    m.hurt = (dmg, h = {}) => { if (m.dead) return; m.hp -= HY.sandbox.big(dmg, h && h.src, m); m.look.flash = 1; m.last = h; HY.emit('foehurt', m, dmg, h); if (m.hp <= 0) m.kill(h.type, h); }; m.kill = (type, h = {}) => { if (m.dead) return; m.dead = true; m.alive = false; if (o.pop) o.pop(m, h); };
    m.update = (dt) => { m.time += dt; m.t += dt; m.look.flash = max(0, m.look.flash - dt * 7); m.D = hypot(P.x - m.x, P.z - m.z); if (HY.truce) m.kill('time'); else o.tick(m, dt); }; m.render = () => o.draw(m); return m;
  };

  // ---------------------------------------------------------------- held in a fist, frozen in time
  BS.grab = (fn) => { P.cancel(); P.jetting = P.aiming = P.blocking = false; P.set('held'); BS.held = fn; }; BS.letGo = () => { BS.held = null; if (P.st === 'held') P.set('free'); };
  BS.freeze = (t) => { HY.frozen = t; HY.audio.play('timestop', { vol: 1.2, pri: true, slow: false }); HY.audio.duck(t + 0.4); HY.R.fx.flash = HY.save.opt.flash ? 0.5 : 0.2; HY.R.flashCol.setRGB(0.5, 1, 0.6); P.jetting = false; }; BS.thaw = () => { if (!HY.frozen) return; HY.frozen = 0; HY.audio.play('timego', { vol: 1.1, pri: true, slow: false }); HY.cam.burst = 0.7; };
  HY.frozen = 0;

  // ---------------------------------------------------------------- a whole fight: the entrance, the fight, the medals
  // he holds a pose, the camera pushes in on his face, his name slams on screen
  const enter = (B, quick) => {
    const f = B.f, k = B.kit, E = k.enter; HY.hud.boss(f); k.shout ? k.shout(B) : B.sound('roar', 1.2, 1, { pri: true, ref: 30 }); f.yaw = B.toP(); const br = f.brain, len = quick ? 0.9 : 2.5; let t = 0;
    f.brain = (dt, D, dx, dz) => { t += dt; if (t > len || P.dead) { f.brain = br; f.customPose = (r, q, d2) => B.posing(r, q, d2); B.pose = null; B.rest = B.v(1.4, 0.7, 0.15); return br(dt, D, dx, dz); } f.steer(dt, 0, 0, 40); f.yaw = atan2(dx, dz); return true; }; f.customPose = (r, q) => { E.pose(r, t, q); return true; };
    if (quick === 'free') { HY.hud.big(k.name, 'small top'); if (E.line) HY.hud.caption(E.line, 3, k.name); } if (quick) return 0.6; HY.hud.big(k.name, 'small top');
    HY.cam.play(2.6, (q, c) => { const u = sat(q / 2.1), e = 1 - (1 - u) * (1 - u), g = f.yaw + (E.side || 1) * (0.5 - q * 0.13), d = HY.lerp((E.near || 2.6) + 1.9, E.near || 2.6, e) * f.s; c.x = f.x + sin(g) * d; c.y = f.y + (E.up || 0) + HY.lerp(0.45, 1.1, e) * f.s; c.z = f.z + cos(g) * d; c.tx = f.x; c.ty = f.y + (E.up || 0) + HY.lerp(1.3, 1.52, e) * f.s; c.tz = f.z; c.fov = 44; }, { blend: 0.3, id: 'boss' }); HY.cam.shot.skip = true;
    if (E.line) HY.hud.caption(E.line, 3, k.name); P.safe = max(P.safe, 2.6); return 2.4;
  };
  const book = (id) => { const s = HY.save.bosses; return (s[id] = s[id] || { met: 0, tries: 0, wins: {}, best: {} }); }; BS.book = book;
  BS.met = (id) => !!(book(id).met || HY.save.done[BS.KITS[id].mission]);
  const pack = () => ({ ammo: { ...HY.save.ammo }, shakes: HY.save.shakes.map((s) => ({ ...s })), armor: P.armor, meter: HY.style.meter, weapon: P.weapon });
  // used by the missions and by rematches: yields until he is dead
  BS.stage = function* (m, id, quick) {
    const k = BS.KITS[id], s = book(id); HY.spawner.hold = true; HY.law.clear(); HY.law.off = true; if (k.center) k.center(); if (k.place) k.place(m); const [x, z] = k.spot && !m.re ? k.spot() : k.at, b = m.foe('brute', x, z, { rise: !!k.rise, s: k.s, look: JSON.parse(JSON.stringify(k.look)), boss: { name: k.name, heavy: true } }); b.look.weapon = k.look.weapon || null; b.look.off = k.look.off || null; b.hold = k.hold || 0; b.maxHp = b.hp = k.hp[BS.level()]; const B = (BS.cur = new Boss(b, k)); BS.lost = BS.killer = null; s.met = 1; s.tries++; HY.store(); if (!quick || !BS.gear) BS.gear = pack();
    if (BS.noRide()) { if (P.car) P.exitCar(); if (P.dragon) HY.dragon.dismiss(); else if (HY.dragon.st === 'wait') HY.dragon.dismiss(); } if (k.init) k.init(B); if (k.rise) yield 1.2; yield enter(B, quick);
    if (B.L === 2) HY.hud.hint('HELL RULES: no aura, no poke, no Snap, no hiding in an emote. Pure skill.', 6); else if (!quick && !HY.save.tips.guide) { HY.save.tips.guide = 1; HY.hud.hint('Read the floor: get out of orange, jump over blue. The BOSS GUIDE in the pause menu explains every move.', 9); }
    m.goal(k.goal); yield () => b.dead; const t = B.t, l = ['chill', 'normal', 'hell'][B.hell ? 2 : min(1, B.L)]; s.wins[l] = (s.wins[l] || 0) + 1; const rec = !s.best[l] || t < s.best[l]; if (rec) s.best[l] = Math.round(t * 10) / 10; B.end(); BS.cur = null; BS.gear = null; HY.hud.boss(null); HY.store(); m.time2 = t; m.rec = rec;
    if (l === 'hell') { const first = !HY.save.look.owned.includes(k.trophy.id); if (first) HY.save.look.owned.push(k.trophy.id); m.trophy = first ? k.trophy : null; BS.wear(k.trophy.id, true); HY.store(); }
  };
  // a boss without a mission around him: the levels of Hell and the sandbox. o: hp, quick
  BS.summon = (k, x, z, o = {}) => {
    if (BS.cur) { if (o.more) BS.more.push(BS.cur); else BS.stop(); } const f = new HY.Foe('brute', x, z, { aggro: true, rise: !!k.rise, s: k.s, y: HY.world.ground(x, z, P.y + 3, 3), look: JSON.parse(JSON.stringify(k.look)), boss: { name: k.name, heavy: true } }); f.look.weapon = k.look.weapon || null; f.look.off = k.look.off || null; f.hold = k.hold || 0; f.keep = true; f.maxHp = f.hp = o.hp || k.hp[BS.level()]; const B = (BS.cur = new Boss(f, k)); B.loose = true; BS.lost = BS.killer = null; if (k.init) k.init(B); enter(B, o.quick); return B; };
  BS.done = (B) => { B.end(); if (BS.cur === B) BS.cur = null; HY.hud.boss(null); };
  BS.time = (t) => `${floor(t / 60)}:${HY.pad2(floor(t % 60))}`;
  BS.wear = (id, on) => { const w = (HY.save.look.trophies = HY.save.look.trophies || {}); w[id] = on ? 1 : 0; P.dress(); HY.store(); };
  // stop the fight: he won, or you left
  BS.stop = () => { for (const m of BS.more.splice(0)) { const c = BS.cur; BS.cur = m; BS.stop(); BS.cur = c; } const B = BS.cur; if (!B) return; B.end(); BS.cur = null; if (HY.frozen) HY.frozen = 0; B.f.keep = false; if (!P.dead) { HY.fx.ashes(B.f.rig, 0.6, 0.7); B.f.alive = false; B.f.dead = true; } for (const f of HY.foes) if (f.mini) f.alive = false; };

  // who hit you last? The defeat screen wants to know
  HY.on('hurt', (d, h) => { const B = BS.cur; if (!B || h.B) return; if (h.src && h.src.guard) BS.killer = { boss: 'king', move: 'guards' }; else if (h.type === 'toss') BS.killer = { boss: 'tibia', move: 'grab' }; });

  // ---- you lost ----
  HY.on('boned', () => { const B = BS.cur; if (!B || HY.might.on || B.loose) return; const h = BS.killer || {}; BS.lost = { id: B.kit.id, move: h.boss === B.kit.id ? h.move : '', left: max(1, Math.round(B.hpk * 100)), phase: B.phase, t: B.t, wait: 2.5 }; });
  BS.tick = (rdt) => { const c = BS.cur; if (c && c.loose && !HY.might.on && (c.f.dead || !c.f.alive)) { BS.done(c); HY.hud.big('HELL YEAH!!!', '', `${c.kit.name} is history`); HY.audio.play('passed', { vol: 1.1, pri: true }); if (BS.more.length) { BS.cur = BS.more.pop(); HY.hud.boss(BS.cur.f); } }
    for (let i = BS.more.length - 1; i >= 0; i--) { const m = BS.more[i]; if (m.f.dead || !m.f.alive) { BS.more.splice(i, 1); m.end(); HY.hud.big('HELL YEAH!!!', '', `${m.kit.name} is history`); } } // the sandbox can have several at once
    const l = BS.lost; if (!l || !P.dead) return; if ((l.wait -= rdt) > 0) return; if (!l.shown) { l.shown = true; HY.game.pause('bonedby'); } else HY.game.respawn(); }; // back in the game without a choice: that means giving up
  // begin (or begin again) a fight from the guide or after a defeat
  BS.fight = (id, again) => {
    const k = BS.KITS[id]; if (HY.sandbox.on) return HY.sandbox.boss(id); if (HY.missions.cur) HY.missions.abort(); if (HY.place.id !== 'city') HY.travel('city'); if (P.car) P.exitCar(); if (P.dragon) HY.dragon.dismiss(); if (HY.game.fresh) HY.game.fresh(); BS.lost = null; const e = k.entry; P.spawn(e[0], e[1], e[2]); if (k.ready) k.ready();
    if (again && BS.gear) { const g = BS.gear; Object.assign(HY.save.ammo, g.ammo); HY.save.shakes.splice(0, 99, ...g.shakes.map((s) => ({ ...s }))); P.armor = g.armor; HY.style.meter = g.meter; HY.shakes.sync(); P.equip(g.weapon); HY.shakes.leave(); } else BS.gear = null; HY.missions.begin(k.mission, { re: true, again: !!again });
  };
})();
