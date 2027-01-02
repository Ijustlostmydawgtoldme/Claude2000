// The fight: box, soul, hazards, damage, menus and text. Attacks live in attacks-*.js, the order of things in phases.js.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, U = VI.u, P = VI.page, cam = VI.cam, IN = VI.input, S = VI.save, { sin, cos, PI, abs, min, max, hypot, atan2, floor, round, sign } = Math, TAU = PI * 2, STEP = VI.STEP;
  const F = (VI.F = {}), snd = (n, o) => VI.snd(n, o), RS = 4.6, PAD = 11;
  F.SPEED = 152; F.RS = RS;
  // Time to react. During an attack his clock runs slower than yours (PACE), and every warning is longer than the number in the attack (EARLY).
  F.PACE = 0.85; F.EARLY = 1.275;
  const newSoul = (x, y) => ({ x, y, vx: 0, vy: 0, mode: 'free', g: 0, ground: false, jumps: 0, hold: 0, vn: 0, inv: 0, mv: 0, rot: 0, lean: 0, sqx: 1, sqy: 1, size: 1, on: true, lim: null, mir: 1, line: 1, dir: 0, flash: 0, half: 0, air: 0 });
  const BTN = [['FIGHT', 32], ['ACT', 181], ['ITEM', 330], ['MERCY', 479]];

  F.reset = (o = {}) => {
    VI.stains.clear(); Object.assign(F, {
      t: 0, ts: 1, tt: 1, hz: [], fx: [], cos: [], warns: [], nums: [], words: [], plats: [], cuts: [], box: { x: 320, y: 322, w: 576, h: 136, r: 0, tx: 320, ty: 322, tw: 576, th: 136, tr: 0, k: 13, on: 1, ton: 1 }, souls: [newSoul(320, 322)], max: VI.maxHp(), rot: 0, rotT: 0, name: 'TROLLFACE', label: null, dmg: 4, rotk: 0, phase: 1, boss: new VI.Boss(), troll: new VI.Troll(), man: null, bub: null, txt: null,
      ui: { mode: 'none', sel: 0 }, btn: BTN.map(([k, x]) => ({ k, x, y: 436, w: 129, h: 40, ox: 0, oy: 0, r: 0, dead: 0, bite: 0 })), fam: 'blood', atk: null, rev: 0, spd: 1, pull: null, ctl: false, menu: false, god: false, bhp: 1000, bmax: 1000, floor: 0, bar: 0, barT: 0, boost: 1, jokes: 0, used: {}, strings: null, hold: false, stats: 1, dead: false, title: null, late: [], under: [], stopT: 0, turnNo: 0, taunt: 0,
      pace: 1, beat: 0, jk2: 0, spdB: 1, grav: 1, frozen: false, upright: false, onSlam: null, cover: null, tick: null, desk: null, bossTop: false, halt: false, showSoul: false, jk3: 0, seg: 0, laughed: false, lastB: 0, hidePause: false, hits: 0, nohit: 0, tookT: 0, hurtF: 0, over: null, len: 1, rage: 0, oil: 0, fast: 0, cover: null, desk: null, bossTop: false, halt: false, showSoul: false, cap: 1e9, look: { void: 0.45, rays: 0, zoom: 0, red: 0, crt: 0, glitch: 0, bright: 1, glow: 1, spin: 1, inv: 0, shatter: 0 }, hue: [0.62, 0.68, 0.85], ...o,
    }); F.hp = F.max; F.soul = F.souls[0]; F.boss.legs = 0; F.items = F.startItems ? F.startItems() : []; F.main = null;
  };
  F.run = (g, tag = 'atk') => { const c = new VI.Co(g, tag); F.cos.push(c); return c; };
  F.kill = (tag) => { for (const c of F.cos) if (c.tag === tag) c.kill(); };
  F.mk = newSoul;

  // ---- the box: a rectangle that can move, turn and be cut ----
  F.local = (x, y) => { const b = F.box, dx = x - b.x, dy = y - b.y, ca = cos(b.r), sa = sin(b.r); return [dx * ca + dy * sa, -dx * sa + dy * ca]; };
  F.world = (u, v) => { const b = F.box, ca = cos(b.r), sa = sin(b.r); return [b.x + u * ca - v * sa, b.y + u * sa + v * ca]; };
  F.poly = (g = 0) => { const b = F.box, w = b.w / 2 + g, h = b.h / 2 + g; let p = [[-w, -h], [w, -h], [w, h], [-w, h]]; for (const q of F.cuts) { const o = [], n = p.length; for (let i = 0; i < n; i++) { const a = p[i], e = p[(i + 1) % n], da = a[0] * q.nx + a[1] * q.ny - q.d - g, de = e[0] * q.nx + e[1] * q.ny - q.d - g; if (da <= 0) o.push(a); if (da < 0 !== de < 0) { const t = da / (da - de); o.push([a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t]); } } p = o; } const r = []; for (const a of p) { const q = F.world(a[0], a[1]); r.push(q[0], q[1]); } return r; };
  F.setBox = (w, h, x = 320, y = 322, r = 0, k = 13) => { const b = F.box; b.tw = w; b.th = h; b.tx = x; b.ty = y; b.tr = r; b.k = k; };
  F.boxCut = () => { const b = F.box; for (const k of ['x', 'y', 'w', 'h', 'r']) b[k] = b['t' + k]; };
  F.boxReady = () => { const b = F.box; return abs(b.w - b.tw) < 5 && abs(b.h - b.th) < 5 && abs(b.x - b.tx) < 4 && abs(b.y - b.ty) < 4; };
  F.L = () => F.box.x - F.box.w / 2; F.R = () => F.box.x + F.box.w / 2; F.T = () => F.box.y - F.box.h / 2; F.B = () => F.box.y + F.box.h / 2;
  const clamp = (s) => { const b = F.box; let [u, v] = F.local(s.x, s.y), hit = 0; const l = s.lim, x0 = l ? l[0] : -b.w / 2, x1 = l ? l[2] : b.w / 2, y0 = l ? l[1] : -b.h / 2, y1 = l ? l[3] : b.h / 2; if (u < x0 + PAD) { u = x0 + PAD; hit |= 1; } if (u > x1 - PAD) { u = max(x0 + PAD, x1 - PAD); hit |= 2; } if (v < y0 + PAD) { v = y0 + PAD; hit |= 4; } if (v > y1 - PAD) { v = max(y0 + PAD, y1 - PAD); hit |= 8; } for (const q of F.cuts) { const d = u * q.nx + v * q.ny - q.d + PAD; if (d > 0) { u -= q.nx * d; v -= q.ny * d; } } const p = F.world(u, v); s.x = p[0]; s.y = p[1]; return hit; };
  F.clampSoul = clamp;

  // ---- hazards ----
  // w0: seconds it still hangs in the air before it starts moving
  // r circle | L half length of a capsule along rot | w,h box | sd(x,y,t) own shape. warm: harmless that long. rule 1: hurts only who moves, 2: only who stands still
  F.add = (b) => { const d = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, r: 4, rot: 0, vr: 0, age: 0, life: 14, warm: 0, dmg: F.dmg, fam: F.fam, rule: 0, clip: true, z: 0, off: 90, t0: F.t, tag: 'atk', ...b }; F.hz.push(d); return d; };
  F.sd = (b, x, y, t = 0) => { if (b.sd) return b.sd(x, y, t, b); const k = b.ts === 0 ? 0 : b.w0 > 0 ? max(0, t - b.w0) : t, px = b.x + b.vx * k + 0.5 * b.ax * k * k, py = b.y + b.vy * k + 0.5 * b.ay * k * k, a = b.rot + b.vr * k; if (b.L) { const dx = cos(a), dy = sin(a), q = U.clamp((x - px) * dx + (y - py) * dy, -b.L, b.L); return hypot(x - px - dx * q, y - py - dy * q) - b.r; } if (b.w) { const ca = cos(a), sa = sin(a), u = abs((x - px) * ca + (y - py) * sa) - b.w / 2, v = abs(-(x - px) * sa + (y - py) * ca) - b.h / 2; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0); } return hypot(x - px, y - py) - b.r; };
  F.charge = (k, n) => { const u = F.used[k] || 0; if (u >= n) return false; F.used[k] = u + 1; return true; };
  const touch = (b, s) => {
    if (b.hit) { const r = b.hit(b, s); if (r === false) return; } const lv = VI.lv(b.fam);
    if (b.rule === 1 && s.mv < 14 * (1 + [0, 3.2, 6.5, 99][VI.lv('mind')])) return; if (b.rule === 2 && s.mv > 30) return;
    if (b.heal) { F.heal(b.heal); b.dead = true; return; } if (b.slip) return;
    if (F.oil > 0 && ((b.fam === 'blood' && (b.small || b.pool)) || (b.fam === 'hands' && F.charge('oil', 1)))) { if (b.fam === 'hands') { b.slip = true; F.say2('OIL!'); snd('bubble'); s.inv = 0.25; } else if (b.small) b.dead = true; return; }
    if (b.fam === 'blood' && b.pool) { if (lv >= 3) { F.drink = (F.drink || 0) + STEP; if (F.drink > 0.9) { F.drink = 0; F.heal(1, true); } } if (lv >= 1) return; }
    if (b.fam === 'blood' && b.small && lv >= 2) { b.dead = true; F.puff('drop', s.x, s.y - 8, 3); return; }
    if (b.fam === 'void' && b.pit) { const grace = [0.12, 0.55, 1.25, 3][lv]; F.pitT = min(grace + 0.1, (F.pitT || 0) + STEP * 2); if (F.pitT < grace) return; } if (s.inv > 0) return;
    if (b.fam === 'hands' && F.charge('hands', lv)) { b.slip = true; F.say2('SLIP!'); snd('bubble'); s.inv = 0.25; return; }
    if (b.fam === 'code' && F.charge('code', lv)) { F.say2('BLOCKED'); snd('zap', { v: 0.6 }); s.inv = 0.5; F.ringAt(s.x, s.y); return; }
    if (b.fam === 'cuts' && lv >= 3 && F.charge('cuts', 1)) { F.say2('STITCHED'); snd('snip'); s.inv = 0.5; return; }
    F.hurt(b.dmg, b.fam, s, b); if (b.once) b.dead = true;
  };
  F.hurt = (d, fam, s = F.soul, b) => {
    if (s.inv > 0 || F.dead) return; d = max(1, round(d * VI.resist(fam))); for (const q of F.souls) q.inv = 0.9; s.inv = 0.9; s.flash = 0.12; F.hits++; F.tookT = F.t; F.lastFam = fam; F.nohit = 0; F.hurtF = 0.5; snd('hurt'); cam.hit(5); F.troll.set('hurt', 30); F.puff('ink', s.x, s.y, 7); if (S.hits !== undefined) S.hits++;
    if (F.god) { F.num(s.x, s.y - 16, 'HIT ' + F.hits, I.RED, 14); return; } F.hp -= d; if (F.rotk && F.hp > 1) F.rot = min(F.hp - 1, F.rot + round(d * F.rotk)); F.num(s.x + U.rnd(-6, 6), s.y - 16, '-' + d, I.RED, 15); if (F.onHurt) F.onHurt(d, fam); if (F.hp <= 0) { F.hp = 0; F.die(fam); }
  };
  F.heal = (n, quiet) => { const h = min(n, F.max - F.hp); F.hp += h; F.rot = max(0, F.rot - n); if (!quiet) { snd('heal'); F.num(F.soul.x, F.soul.y - 16, '+' + n, I.GREEN, 15); } };
  F.die = (fam) => { if (F.dead) return; F.dead = true; F.deathFam = fam; if (F.onDeath) F.onDeath(fam); };

  // ---- small effects ----
  F.puff = (k, x, y, n = 6, o = {}) => { if (F.fx.length > 260) return; for (let i = 0; i < n; i++) { const a = o.a === undefined ? U.rnd(TAU) : o.a + U.rnd(-0.5, 0.5), v = U.rnd(30, 150) * (o.v || 1); F.fx.push({ k, x, y, vx: cos(a) * v, vy: sin(a) * v - (k === 'ink' ? 30 : 50), r: U.rnd(1.2, 3.6) * (o.s || 1), t: 0, l: U.rnd(0.3, 0.75) * (o.l || 1), g: o.g === undefined ? 330 : o.g, rot: U.rnd(TAU), vr: U.rnd(-9, 9), col: o.col || (k === 'drop' || k === 'blood' ? I.RED : I.INK), s: o.txt }); } };
  F.num = (x, y, s, col = I.RED, size = 22) => F.nums.push({ x, y, s, col, size, t: 0, vx: U.rnd(-14, 14), vy: -92 });
  F.say2 = (s) => F.nums.push({ x: F.soul.x, y: F.soul.y - 18, s, col: I.INK, size: 11, t: 0, vx: 0, vy: -46 });
  // a word that is thrown at you: F.shout('MOVE', colour)
  F.shout = (t, col = I.INK, o = {}) => { const w = { s: t, col, x: 320, y: F.box.ty - F.box.th / 2 - 15, size: 21, l: 0.85, t: 0, ...o }; if (F.words.length > 5) F.words.shift(); F.words.push(w); return w; };
  F.ringAt = (x, y, r = 6, v = 260, col = I.INK) => F.fx.push({ k: 'ring', x, y, r, v, t: 0, l: 0.4, col, vx: 0, vy: 0, g: 0 });
  // red pencil marks that show where something will happen
  F.warn = (b) => { const w = { t: 0, l: 0.5, clip: true, ...b }; F.warns.push(w); if (!b.mute) snd('warn', { v: 0.32, r: b.rate || 1, gap: 0.05 }); return w; };
  F.early = (t) => t * F.EARLY + [0, 0.12, 0.26, 0.26][VI.lv('cuts')];

  // ---- moving ----
  const G = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // gravity: down, left, up, right
  const move = (s, dt) => {
    const real = dt, pc = F.pace;    let ax = IN.ax * s.mir, ay = IN.ay; if (F.rev > 0) { ax = -ax; ay = -ay; } let sp = F.SPEED * F.spd * (IN.focus && s.mode !== 'heavy' ? 0.5 : 1); if (F.stopT > 0 || F.frozen) sp *= [0, 0.36, 0.7, 1][VI.lv('time')]; const ox = s.x, oy = s.y, D = IN.drag && VI.touch ? IN.drag : null;
    if (s.mode === 'free') {
      let vx = ax * sp, vy = ay * sp; if (D) { let dx = D.dx * s.mir, dy = D.dy; if (F.rev > 0) { dx = -dx; dy = -dy; } const d = hypot(dx, dy), m = min(d, sp * dt); if (d > 0.01) { vx = (dx / d) * (m / dt); vy = (dy / d) * (m / dt); if (s === F.souls[F.souls.length - 1]) { D.dx *= 1 - m / d; D.dy *= 1 - m / d; } } } if (F.pull) { const q = F.pull(s); vx += q[0] * pc; vy += q[1] * pc; } s.vx = vx; s.vy = vy; s.x += vx * dt; s.y += vy * dt; clamp(s);
    } else if (s.mode === 'heavy') {
      dt *= pc; sp /= pc; // falling and jumping belong to his clock, walking to yours
      const g = G[s.g], a = F.box.r, gx = g[0] * cos(a) - g[1] * sin(a), gy = g[0] * sin(a) + g[1] * cos(a), tx = -gy, ty = gx; let run = F.upright ? ax * sign(tx) : ax * tx + ay * ty, up = F.upright ? ay < -0.4 : -(ax * gx + ay * gy) > 0.4; if (D) { const X = (D.x - D.ox) * s.mir, Y = D.y - D.oy; run = U.clamp((F.upright ? X * sign(tx) : X * tx + Y * ty) / 20, -1, 1); up = (F.upright ? -Y : -(X * gx + Y * gy)) > 17; if (abs(run) < 0.25) run = 0; } else run = run ? sign(run) : 0;
      if (F.frozen) { up = false; run *= [0, 0.36, 0.7, 1][VI.lv('time')]; }
      const jmax = 1 + [0, 1, 1, 2][VI.lv('throw')]; if (s.ground) { s.jumps = 0; s.air = 0; } else s.air += dt; if (up && !s.hold) { if (s.ground || s.air < 0.06 || s.jumps < jmax) { if (!s.ground && s.air >= 0.06 && s.jumps === 0) s.jumps = 1; if (s.jumps < jmax) { s.jumps++; s.vn = -262; s.ground = false; s.air = 1; snd('jump', { v: 0.35, r: 1 + 0.15 * s.jumps }); s.sqx = 0.8; s.sqy = 1.2; } } } if (!up && s.hold && s.vn < -70) s.vn *= 0.45; s.hold = up;
      s.vn += (s.vn < 0 ? 560 : 820) * dt * (F.grav || 1); s.vn = min(s.vn, up && !s.slam && VI.lv('throw') >= 2 ? 105 : 330); if (s.slam) s.vn = 900; const vr = run * sp * 0.96; s.vx = tx * vr + gx * s.vn; s.vy = ty * vr + gy * s.vn; if (F.pull) { const q = F.pull(s); s.vx += q[0]; s.vy += q[1]; } const py = s.y; s.x += s.vx * dt; s.y += s.vy * dt; const h = clamp(s), bit = [8, 1, 4, 2][s.g]; s.ground = false;
      if (s.g === 0) for (const p of F.plats) if (s.vn >= 0 && abs(s.x - p.x) < p.w / 2 + 5 && py + PAD - 1 <= p.y + 3 && s.y + PAD >= p.y - 1) { s.y = p.y - PAD; s.ground = true; s.vn = 0; s.x += (p.vx || 0) * dt; }
      if (h & bit) { if (s.slam) { s.slam = false; snd('slam'); cam.hit(7); s.sqx = 1.4; s.sqy = 0.6; if (F.onSlam) F.onSlam(s); } else if (s.vn > 200) { s.sqx = 1.18; s.sqy = 0.84; } s.ground = true; s.vn = 0; } else if (h && s.vn < 0 && h & [4, 2, 8, 1][s.g]) s.vn = 20;
      s.rot = U.damp(s.rot, s.rot + U.ang([0, PI / 2, PI, -PI / 2][s.g] + a - s.rot), 20, dt);
    } else if (s.mode === 'string') {
      const Q = F.strings; if ((IN.up || IN.sup) && s.line > 0) { s.line--; snd('pluck', { v: 0.3, r: 1.5 - s.line * 0.14 }); } if ((IN.down || IN.sdown) && s.line < Q.length - 1) { s.line++; snd('pluck', { v: 0.3, r: 1.5 - s.line * 0.14 }); } let vx = ax * sp; if (D) { const m = min(abs(D.dx), sp * dt); vx = sign(D.dx) * (m / dt); D.dx -= sign(D.dx) * m; } s.vx = vx; s.x += vx * dt; s.y = U.damp(s.y, Q[s.line].y(s.x), 34, dt); s.vy = 0; clamp(s);
    } else if (s.mode === 'bite') {
      const q = IN.ax || IN.ay ? (abs(IN.ax) > abs(IN.ay) ? (IN.ax > 0 ? 1 : 3) : IN.ay > 0 ? 2 : 0) : D && hypot(D.x - D.ox, D.y - D.oy) > 9 ? (abs(D.x - D.ox) > abs(D.y - D.oy) ? (D.x > D.ox ? 1 : 3) : D.y > D.oy ? 2 : 0) : -1; if (q >= 0 && q !== s.dir) { s.dir = q; } s.rot = U.damp(s.rot, s.rot + U.ang((s.dir * PI) / 2 - s.rot), 30, dt); s.vx = s.vy = 0; clamp(s);
    }
    s.mv = hypot(s.x - ox, s.y - oy) / real; if (s.mode === 'free') { s.lean = U.damp(s.lean, U.clamp(s.vx / 900, -0.16, 0.16), 12, dt); s.rot = U.damp(s.rot, 0, 12, dt); }
  };

  // ---- one step ----
  F.step = (dt) => {
    if (F.halt) { if (F.main) F.main.step(dt); return; }
    // things that fly get a shorter step (da). His plans count whole steps, so they skip one now and then to stay together with them
    const da = dt * F.pace; F.beat += F.pace; const go = F.beat > 0.999 || IN.ok || IN.no || IN.taps.length > 0; if (go) F.beat -= 1;
    F.t += da; F.ts = U.damp(F.ts, F.tt, 30, dt); if (F.frozen) F.ts = 0; for (let i = 0; i < F.cos.length; i++) if (go || F.cos[i].tag === 'ui') F.cos[i].step(dt); F.cos = F.cos.filter((q) => !q.done); if (F.main && go) F.main.step(dt);
    const b = F.box; for (const k of ['x', 'y', 'w', 'h', 'r']) b[k] = U.damp(b[k], b['t' + k], b.k, dt); b.on = U.damp(b.on, b.ton, 10, dt); F.boss.step(dt); if (F.hold) { const q = F.boss.s / 0.62; F.boss.arm(0, (b.x - b.w / 2 - F.boss.x) / q, (b.y - b.h / 2 - F.boss.y) / q, 26, 14); F.boss.arm(1, (b.x + b.w / 2 - F.boss.x) / q, (b.y - b.h / 2 - F.boss.y) / q, -26, 14); } F.troll.step(dt); if (F.man) F.man.step(dt);
    F.rev = max(0, F.rev - da * [1, 2, 2, 99][VI.lv('mind')]); F.hurtF = max(0, F.hurtF - dt); if (!F.hurtF && F.troll.name === 'hurt') F.troll.set(F.mood || 'grin', 8); F.nohit += dt; F.pitT = max(0, (F.pitT || 0) - dt);
    for (const s of F.souls) { s.inv = max(0, s.inv - dt); s.flash = max(0, s.flash - dt); s.sqx = U.damp(s.sqx, 1, 13, dt); s.sqy = U.damp(s.sqy, 1, 13, dt); if (F.ctl && !F.dead) move(s, dt); }
    const h = da * F.ts; for (const a of F.hz) { const d = a.ts === undefined ? h : da * a.ts; a.age += d; if (a.warm > 0) a.warm -= d; if (a.up) a.up(a, d); if (a.w0 > 0) a.w0 -= d; else if (!a.sd || a.mov) { a.vx += a.ax * d; a.vy += a.ay * d; a.x += a.vx * d; a.y += a.vy * d; a.rot += a.vr * d; } if (a.age > a.life) a.dead = true; else if (!a.sd && !a.stay && (a.x < b.x - b.w / 2 - a.off || a.x > b.x + b.w / 2 + a.off || a.y < b.y - b.h / 2 - a.off || a.y > b.y + b.h / 2 + a.off) && a.age > 0.3) a.dead = true; }
    if ((F.ctl || F.menu) && !F.dead) for (const s of F.souls) if (s.on) for (const a of F.hz) if (!a.dead && a.warm <= 0 && a.dmg !== 0 && F.sd(a, s.x, s.y, 0) < (a.rs || RS) * s.size) touch(a, s);
    for (const a of F.hz) if (a.dead && a.end) a.end(a); F.hz = F.hz.filter((a) => !a.dead);
    for (const a of F.warns) a.t += a.ts === 1 ? da : h || (F.frozen ? 0 : da); F.warns = F.warns.filter((a) => a.t < a.l && !a.dead);
    for (const a of F.fx) { a.t += dt; a.vy += a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt; if (a.vr) a.rot += a.vr * dt; if (a.k === 'ring') a.r += a.v * dt; if (a.k === 'blood' && a.t > a.l * 0.9 && Math.random() < 0.1) VI.stains.add(a.x, a.y, a.r * 1.4); } F.fx = F.fx.filter((a) => a.t < a.l); for (const a of F.nums) { a.t += dt; a.vy += 210 * dt; a.x += a.vx * dt; a.y += a.vy * dt; } F.nums = F.nums.filter((a) => a.t < 0.85); for (const a of F.words) a.t += dt; F.words = F.words.filter((a) => a.t < a.l);
    if (F.rot > 0 && !F.dead && !F.god) { F.rotT += dt; if (F.rotT > 0.42) { F.rotT = 0; F.rot--; if (F.hp > 1) F.hp--; } }
    F.bar = max(0, F.bar - dt); F.barV = U.damp(F.barV === undefined ? F.bhp : F.barV, F.bhp, 6, dt); typed(F.txt, dt); typed(F.bub, dt); if (F.title) { F.title.t += dt; if (F.title.t > 2.6) F.title = null; } if (F.tick) F.tick(dt);
  };

  // ---- text. "_" switches shaking red letters on and off ----
  const mkText = (s, o) => { let plain = '', hot = [], on = false; for (const ch of s) { if (ch === '_') { on = !on; continue; } plain += ch; hot.push(on); } const size = o.size || 16, lines = I.wrap(plain, size, o.w), map = []; let k = 0; for (const l of lines) { const m = []; for (let i = 0; i < l.length; i++) m.push(hot[k++]); map.push(m); if (plain[k] === ' ' || plain[k] === '\n') k++; } return { s: plain, lines, hot: map, size, n: 0, len: lines.reduce((a, l) => a + l.length, 0), t: 0, sp: 38, done: false, ...o }; };
  const typed = (q, dt) => { if (!q || q.done) return; q.t += dt; if (q.rest > 0) { q.rest -= dt; return; } const was = floor(q.n); q.n = min(q.len, q.n + q.sp * dt); if (floor(q.n) > was) { let k = floor(q.n) - 1, ch = ''; for (const l of q.lines) { if (k < l.length) { ch = l[k]; break; } k -= l.length; } if (ch === '.' || ch === ',' || ch === '?' || ch === '!') q.rest = q.sp < 90 ? (ch === ',' ? 0.07 : 0.13) : 0; if (ch && ch !== ' ' && q.voice && floor(q.n) % 2 === 0) { snd(q.voice, { v: q.voice === 'ge' ? 0.5 : 0.28, r: q.voice === 'ge' ? U.rnd(0.8, 1.35) * (q.pitch || 1) : q.pitch || 1, gap: 0.045 }); } if (q.voice === 'ge' && ch !== ' ') F.boss.face.talk = 1; if (q.voice === 'tf' && ch !== ' ') F.troll.p.mouth = 1.28; } if (q.n >= q.len) q.done = true; };
  F.mkText = mkText; F.typed = typed;
  F.drawText = (c, q, x, y, lh, col) => { let k = 0, n = floor(q.n); q.lines.forEach((l, i) => { const m = q.hot[i], left = n - k; k += l.length; if (left <= 0) return; I.text(c, l, x, y + i * lh, q.size, { n: left, w: q.size * (q.fat || 0.135), a: q.a === undefined ? 0.3 : q.a, col, seed: i * 40, each: (j) => (m[j] ? { col: I.RED, dx: U.rnd(-1, 1), dy: U.rnd(-1, 1), s: 1.06 } : q.each ? q.each(j, i) : null) }); }); };
  F.write = (s, o = {}) => (F.txt = mkText(s, { w: 536, voice: 'blip', ...o }));
  // narration in the box, waits for a key
  F.tell = function* (...L) { F.ui.mode = 'none'; F.setBox(576, 136); for (const s of L) { const q = F.write(s); yield null; yield () => { if (IN.ok || IN.no || IN.taps.length) { if (q.done) return true; q.n = q.len; } return false; }; snd('move', { v: 0.3 }); } F.txt = null; };
  // he speaks. o: face, at [x, y, w], hold seconds, size, pitch, sp (letters per second), wait (only a key continues)
  F.talk = function* (s, o = {}) { if (o.face) F.boss.face.set(o.face, o.fk || 11, o.more); const a = o.at || [436, 34, 190], q = (F.bub = mkText(s, { w: a[2] - 26, size: o.size || 14.5, voice: 'ge', a: 0.55, fat: 0.145, sp: o.sp || 34, pitch: o.pitch })); q.at = a; q.tail = o.tail; yield null; const hold = o.hold === undefined ? 0.55 + q.len * 0.026 : o.hold; let t = 0; yield () => { if (q.done) t += STEP; if (IN.ok || IN.no || IN.taps.length) { if (q.done) return true; q.n = q.len; } return !o.wait && q.done && t > hold; }; if (F.bub === q && !o.keep) F.bub = null; };
  // Trollface answers
  F.reply = function* (s, o = {}) { F.troll.set(o.face || 'smug'); F.mood = o.face || 'smug'; const a = o.at || [64, 130, 190], q = (F.bub = mkText(s, { w: a[2] - 26, size: 14.5, voice: 'tf', pitch: U.rnd(0.95, 1.1), sp: o.sp || 42 })); q.at = a; q.me = true; yield null; let t = 0; yield () => { if (q.done) t += STEP; if (IN.ok || IN.no || IN.taps.length) { if (q.done) return true; q.n = q.len; } return q.done && t > 0.5 + q.len * 0.02; }; F.bub = null; };

  // ---- your turn ----
  F.swing = function* (o = {}) {
    F.txt = null; const u = (F.ui = { mode: 'bar', x: 0, sel: 0, dir: 1, go: false }); F.setBox(576, 112, 320, 322); F.soul.on = false; yield 0.12; let t = 0; const T = o.T || 1.05; let q = 0;
    for (;;) { yield null; t += STEP; let x = t / T; if (o.warp) x = o.warp(x, t); u.x = x; if (o.during) o.during(u, t); if (IN.ok || IN.taps.length) { q = 1 - abs(x - 0.5) * 2; u.go = true; break; } if (x > 1.02) { q = -1; break; } }
    if (q < 0) { snd('no'); F.num(320, 110, 'MISS', I.INK, 22); yield 0.35; F.ui.mode = 'none'; F.soul.on = true; return 0; }
    const crit = q > 0.935, k = crit ? 1.55 : U.lerp(0.35, 1.12, q * q); snd(crit ? 'sting' : 'ok', { v: 0.5 }); yield* F.strike(k, crit); F.ui.mode = 'none'; F.soul.on = true; return k;
  };
  const MOVES = [['punch', -64, 92, 'grin'], ['kick', -92, 74, 'laugh'], ['slap', -66, 100, 'mean'], ['point', -70, 104, 'smug']];
  // Trollface's body jumps out of the picture and hits him
  F.strike = function* (k, crit, o = {}) {
    const B = F.boss, m = (F.man = new VI.Man()), mv = o.move || U.pick(MOVES), side = o.side || (U.rnd() < 0.5 ? 1 : -1), h = B.head(); m.s = 0.92; m.flip = side; m.pose('walk'); m.face.set(mv[3]); m.x = 320 - side * 330; m.y = 380; const tx = h[0] + mv[1] * side, ty = h[1] + mv[2] * m.s; snd('swing'); const x0 = m.x, y0 = m.y; for (let t = 0; t < 0.2; t += STEP) { const q = t / 0.2; m.x = U.lerp(x0, tx, q); m.y = U.lerp(y0, ty, q) - sin(q * PI) * 60; yield null; } m.pose(mv[0], 60); yield 0.05;
    const d = round(42 * k * VI.power() * F.boost * (o.k || 1)); F.boost = 1; snd(crit ? 'crit' : 'hit'); cam.hit(crit ? 13 : 7); B.face.dent(-side * 62, 6, side * (crit ? 52 : 34), 46); B.r = side * (crit ? 0.3 : 0.17); B.hurt = 0.28; P.flash = crit ? 0.5 : 0; const p = [h[0] - side * 40, h[1]]; F.puff('ink', p[0], p[1], crit ? 16 : 8, { v: 1.5 }); F.puff('blood', p[0], p[1], crit ? 14 : 5, { v: 1.4 }); F.fx.push({ k: 'star', x: p[0], y: p[1], r: crit ? 62 : 40, t: 0, l: 0.16, vx: 0, vy: 0, g: 0, col: I.INK }); if (crit) { snd('crack'); F.fx.push({ k: 'tooth', x: p[0], y: p[1] + 20, vx: side * 120, vy: -170, t: 0, l: 1.1, g: 480, r: 5, rot: 0, vr: 12, col: I.INK }); B.face.hurt('crack', min(0.9, (B.face.keep.crack || 0) + 0.11)); P.wave(p[0], p[1], 16); }
    F.bossHurt(d, crit); yield 0.09; m.pose('fall', 20); const vx = -side * 190; for (let t = 0; t < 0.5; t += STEP) { m.x += vx * STEP; m.y += (-120 + 900 * t) * STEP; m.r -= side * STEP * 5; yield null; } F.man = null; return d;
  };
  F.bossHurt = (d, crit) => { d = min(d, F.cap); F.bhp = max(F.floor, F.bhp - d); const h = F.boss.head(); F.num(h[0] + 112, h[1] + 16, d, crit ? I.RED : I.INK, crit ? 32 : 24); F.bar = 1.5; };
  // pick one of several things; returns its index or -1. opt: {at(i) -> [x,y,w,h]}, n
  const choose = (n, cols, at, start = 0) => { let sel = start; return () => { const was = sel; if (IN.left && cols > 1) sel -= sel % cols ? 1 : 0; if (IN.right && cols > 1 && sel % cols < cols - 1 && sel + 1 < n) sel++; if (IN.up && sel - cols >= 0) sel -= cols; if (IN.down && sel + cols < n) sel += cols; for (let i = 0; i < n; i++) { const r = at(i); if (IN.tapIn(r[0], r[1], r[2], r[3])) { F.ui.sel = i; F.tap = true; return i; } } if (was !== sel) snd('move'); F.ui.sel = sel; if (IN.ok) return sel; if (IN.no) return -1; return -2; }; };
  F.list = function* (L, o = {}) { F.txt = null; F.ui = { mode: 'list', sel: 0, L, cols: 2, page: 0 }; snd('ok', { v: 0.4 }); yield null; const at = (i) => [44 + (i % 2) * 276, 270 + floor(i / 2) * 31, 268, 31], f = choose(L.length, 2, at); let r; yield () => (r = f()) !== -2; if (r < 0) snd('no', { v: 0.3 }); else snd('ok', { v: 0.5 }); return r; };
  // o: text (what the box says), acts, atk (generator that attacks you while you think), trick (per step)
  F.turn = function* (o = {}) {
    F.turnNo++; F.ctl = false; F.setBox(576, 136); F.hold = !!o.hold; F.soul.mode = 'free'; F.soul.rot = 0; F.soul.size = 1; const done = () => { F.menu = false; F.kill('menu'); for (const h of F.hz) if (h.tag === 'menu') h.dead = true; F.ui.mode = 'none'; F.txt = null; }; F.menu = true; if (o.atk) F.run(o.atk(), 'menu'); let sel = F.lastB || 0;
    for (;;) {
      while (F.btn[sel].dead) sel = (sel + 1) % 4; F.ui = { mode: 'menu', sel }; F.write(typeof o.text === 'function' ? o.text() : o.text || '* ...'); let got = -1; yield null;
      yield () => { const live = [0, 1, 2, 3].filter((i) => F.btn[i].dead < 1); let was = sel; const d = (IN.right || IN.sright ? 1 : 0) - (IN.left || IN.sleft ? 1 : 0); if (d) { do sel = (sel + d + 4) % 4; while (F.btn[sel].dead >= 1); } for (const i of live) { const b = F.btn[i]; if (IN.tapIn(b.x + b.ox - 4, b.y + b.oy - 6, b.w + 8, b.h + 12)) { sel = i; got = i; } } if (was !== sel) snd('move'); F.ui.sel = sel; if (o.trick) { const r = o.trick(F.ui, sel); if (r !== undefined) { sel = r; F.ui.sel = r; } } if (IN.ok && F.txt) got = sel; if (got >= 0) { F.ui.sel = sel = got; return true; } return false; };
      F.lastB = sel; snd('ok', { v: 0.5 }); const k = F.btn[sel].k; if (o.pick) { const r = yield* o.pick(k); if (r === 'again') continue; if (r === 'done') { done(); return; } }
      if (k === 'FIGHT') { done(); yield* F.swing(o.bar || {}); return 'fight'; }
      if (k === 'ACT') { const A = (typeof o.acts === 'function' ? o.acts() : o.acts || []).filter((a) => !a.if || a.if()); const i = yield* F.list(A.map((a) => a.n)); if (i < 0) continue; done(); yield* A[i].go(); return 'act'; }
      if (k === 'ITEM') { if (!F.items.length) { yield* empty(); continue; } const i = yield* F.list(F.items.map((a) => a.n)); if (i < 0) continue; const it = F.items.splice(i, 1)[0]; done(); yield* it.use(); return 'item'; }
      if (k === 'MERCY') { const r = yield* (o.mercy || F.mercy)(); if (r === 'again') continue; done(); return 'mercy'; }
    }
  };
  const empty = function* () { F.ui.mode = 'none'; F.write('* Your pockets are empty. You have no pockets.'); yield 1.1; };

  // ---- run one attack ----
  F.attack = function* (id, o = {}) {
    const A = VI.ATK[id]; if (!F.god) S.met[id] = (S.met[id] || 0) + 1; F.atk = id; F.fam = A.fam; F.used = {}; F.txt = null; F.bub = null; F.ui.mode = 'none'; F.menu = false; F.title = o.quiet ? null : { s: A.name, t: 0 }; if (A.box) F.setBox(A.box[0], A.box[1], A.box[2] || 320, A.box[3] || 322); const s = F.soul; if (!o.keep) { s.x = F.box.tx; s.y = F.box.ty; } s.mode = A.mode || 'free'; s.vn = 0; s.on = true; F.hold = A.hold !== false; F.tt = F.rage ? 1.16 : 1; if (!o.keep) { if (A.pre) A.pre(); yield () => F.boxReady(); } F.ctl = true; F.pace = F.PACE; yield* A.run(VI.lv(A.fam), o); if (!o.chain) { F.clear(); F.len = 1; F.rage = 0; if (F.oil) F.oil--; if (F.fast && !--F.fast) { F.spdB = 1; F.spd = 1; F.say2('the magnet is tired'); } }
  };
  F.clear = () => { F.ctl = false; F.pace = 1; F.kill('atk'); for (const h of F.hz) { if (h.tag !== 'atk') continue; if (!h.sd && F.fx.length < 120) F.puff('ink', h.x, h.y, 1, { l: 0.6 }); h.dead = true; h.end = null; } F.warns.length = 0; F.cuts.length = 0; F.plats.length = 0; F.souls.length = 1; const s = F.souls[0]; s.lim = null; s.mir = 1; s.half = 0; s.mode = 'free'; s.size = 1; F.frozen = false; F.tt = 1; F.ts = 1; F.rev = 0; F.pull = null; F.strings = null; F.grav = 1; F.upright = false; F.onSlam = null; F.box.tr = 0; F.spd = F.spdB || 1; P.light.a = 0; P.inv = 0; F.late.length = F.under.length = 0; F.cover = null; if (!F.desk) F.boss.show = 1; F.boss.rest(); F.boss.fing = 0; F.boss.br = 0; F.boss.glow = 0; F.boss.face.k = 10; P.fx(F.look, 4); P.setTint(...F.hue); cam.home(6); F.words.length = 0; };

  // ---- drawing ----
  const spr = {}; // small things are drawn once per boil frame and then stamped
  I.stamp = (key, w, h, fn) => { let a = spr[key]; if (!a) { a = spr[key] = []; const k = 3, t = I.boil; for (let i = 0; i < 3; i++) { const cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); I.boil = i * 7 + 3; fn(g); a.push(cv); } I.boil = t; a.w = w; a.h = h; } return a; };
  F.stamp = (c, a, x, y, r = 0, s = 1, sy = s) => { const cv = a[(I.boil + floor(x)) % 3]; c.save(); c.translate(x, y); if (r) c.rotate(r); if (s !== 1 || sy !== 1) c.scale(s, sy); c.drawImage(cv, -a.w / 2, -a.h / 2, a.w, a.h); c.restore(); };
  const drawWarn = (c, w) => { const q = w.t / w.l, on = (floor(w.t * 16) & 1) === 0 || w.solid; c.save(); c.globalAlpha = w.al || 1; c.strokeStyle = c.fillStyle = I.RED; if (w.draw) w.draw(c, w, q, on); else if (w.p) { c.beginPath(); I.poly(c, w.p, true); c.lineWidth = on ? 2.4 : 1.3; c.stroke(); c.clip(); const b = bounds(w.p); I.hatch(c, b[0], b[1], b[2] - b[0], b[3] - b[1], 9, on ? 1.9 : 1, I.RED, w.t * 26); } else if (w.w) { c.beginPath(); c.rect(w.x, w.y, w.w, w.h); c.lineWidth = on ? 2.4 : 1.3; c.stroke(); c.clip(); I.hatch(c, w.x, w.y, w.w, w.h, 9, on ? 1.9 : 1, I.RED, w.t * 26); } else if (w.R) { c.beginPath(); c.arc(w.x, w.y, w.R, 0, TAU); c.lineWidth = on ? 2.4 : 1.3; c.stroke(); c.clip(); I.hatch(c, w.x - w.R, w.y - w.R, w.R * 2, w.R * 2, 9, on ? 1.9 : 1, I.RED, w.t * 26); } else { c.beginPath(); c.moveTo(w.x, w.y); c.lineTo(w.x2, w.y2); c.lineWidth = (w.lw || 2) * (on ? 1.3 : 0.7); c.setLineDash(w.dash || [9, 6]); c.lineDashOffset = -w.t * 60; c.stroke(); } c.restore(); };
  const bounds = (p) => { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { a = min(a, p[i]); d = max(d, p[i]); b = min(b, p[i + 1]); e = max(e, p[i + 1]); } return [a, b, d, e]; };
  F.drawHz = (c, b) => { if (b.draw) { c.save(); b.draw(c, b); c.restore(); } else { const q = VI.ruleRim(b.rule); I.glow(c, b.x, b.y, b.r * 4, q.rim, 0.5); c.beginPath(); c.arc(b.x, b.y, b.r + 1, 0, TAU); c.fillStyle = b.rule ? q.rim : I.INK; c.fill(); } };
  const clipBox = (c) => { c.beginPath(); I.poly(c, F.poly(), true); c.clip(); };
  F.drawBox = (c) => {
    const b = F.box; if (b.on < 0.02) return; c.save(); c.globalAlpha = b.on; const p = F.poly(); if (p.length >= 6) { c.beginPath(); I.poly(c, p, true); c.fillStyle = b.fill || '#000'; c.fill(); } c.restore();
  };
  F.drawEdge = (c) => { const b = F.box; if (b.on < 0.02) return; const p = F.poly(2); if (p.length < 6) return; c.save(); c.globalAlpha = b.on; c.lineJoin = 'miter'; c.beginPath(); I.poly(c, p, true); c.lineWidth = 4.6; c.strokeStyle = b.col || I.INK; c.stroke(); c.restore(); };
  F.drawUI = (c) => {
    const u = F.ui, k = F.stats; if (k > 0.02) {
      c.save(); c.globalAlpha = k; const y = 423, oy = (1 - k) * 60; c.translate(0, oy); VI.drawTroll(c, F.troll, 50, y - 7, 0.2, 0, { j: 0.9 }); let x = 78; x = I.text(c, F.name, x, y, 13.5, { w: 2.1, a: F.hurtF ? 1.4 : 0.3 }) + 14; x = I.text(c, 'LV ' + (F.lvl || VI.level()), x, y, 13.5, { w: 2.1 }) + 16; x = max(x, 262); I.text(c, 'HP', x, y, 10, { w: 1.7 }); x += 22; const bw = 26 + F.max * 1.7, f = F.hp / F.max; c.fillStyle = '#6d0016'; c.fillRect(x, y - 14, bw, 16); c.fillStyle = I.YELLOW; c.fillRect(x, y - 14, bw * f, 16); if (F.rot > 0) { c.fillStyle = I.PURPLE; const r = (F.rot / F.max) * bw; c.fillRect(x + bw * f - r, y - 14, r, 16); } x += bw + 12; x = I.text(c, `${F.hp} / ${F.max}`, x, y, 13.5, { w: 2.1, col: F.rot > 0 ? I.PURPLE : I.INK }) + 16; const st = F.label || (F.hp <= 0 ? 'BURNT' : f > 0.999 ? 'NIGH-COOKED' : f > 0.6 ? 'COOKED' : f > 0.3 ? 'WELL DONE' : f > 0.12 ? 'BURNING' : 'ASH'); I.text(c, st, min(x, 608 - I.width(st, 10)), y, 10, { w: 1.7, col: I.RED, a: 0.5 });
      F.btn.forEach((b, i) => { if (b.dead >= 1) return; const on = u.mode === 'menu' && u.sel === i, X = b.x + b.ox, Y = b.y + b.oy, col = on || b.gold ? I.YELLOW : I.ORANGE; c.save(); c.translate(X + b.w / 2, Y + b.h / 2); c.rotate(b.r + (on ? I.n(i) * 0.012 : 0)); const s = 1 - b.dead; c.scale(s, s); if (b.draw) b.draw(c, b, on); else { c.lineJoin = 'miter'; c.fillStyle = '#000'; c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); c.lineWidth = on ? 3.2 : 2.6; c.strokeStyle = col; c.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); if (b.bite) bite(c, b); I.text(c, b.lab || b.k, 11, 8.5, 18.5, { al: 0.5, w: 2.9, col }); icon(c, i, -b.w / 2 + 19, 0, col, on); } c.restore(); }); c.restore();
    }
    if (u.mode === 'list') { u.L.forEach((s, i) => { const x = 74 + (i % 2) * 276, y = 292 + floor(i / 2) * 31; I.text(c, '* ' + s, x, y, 15.5, { w: 2.1, col: u.sel === i ? I.YELLOW : I.INK }); }); }
    if (u.mode === 'bar') drawBar(c, u);
    if (F.txt && u.mode !== 'list' && u.mode !== 'bar') F.drawText(c, F.txt, 54, 287, 27);
  };
  const icon = (c, i, x, y, col, hide) => { if (hide) return; c.save(); c.translate(x, y); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); if (i === 0) { c.moveTo(-7, 8); c.lineTo(6, -8); c.moveTo(-8, 1); c.lineTo(0, 8); } else if (i === 1) { c.moveTo(-7, -6); c.quadraticCurveTo(0, -11, 7, -6); c.quadraticCurveTo(9, 3, 0, 4); c.lineTo(-5, 9); c.lineTo(-4, 3); c.quadraticCurveTo(-10, 0, -7, -6); } else if (i === 2) { c.arc(0, 2, 7, 0, TAU); c.moveTo(-3, -6); c.lineTo(3, -6); c.moveTo(0, -5); c.lineTo(0, -10); } else { c.moveTo(0, 8); c.bezierCurveTo(-13, -2, -7, -11, 0, -4); c.bezierCurveTo(7, -11, 13, -2, 0, 8); } c.stroke(); c.restore(); };
  const bite = (c, b) => { c.fillStyle = I.PAPER; for (let i = 0; i < b.bite; i++) { const x = b.w / 2 - 6 - i * 24; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x - 9 + k * 7, -b.h / 2 + 2 + (k % 2) * 4, 8, 0, TAU); c.fill(); } } };
  const drawBar = (c, u) => { const b = F.box, x0 = b.x - b.w / 2 + 14, x1 = b.x + b.w / 2 - 14, y = b.y, h = b.h / 2 - 12, w = x1 - x0; c.save(); c.beginPath(); c.rect(x0 - 8, y - h - 6, w + 16, h * 2 + 12); c.clip(); for (let i = 0; i <= 40; i++) { const t = i / 40, q = 1 - abs(t - 0.5) * 2, l = h * (0.2 + 0.75 * q * q); I.line(c, x0 + t * w, y - l, x0 + t * w, y + l, 1 + q * 2.4, { seed: i, a: 0.5, fill: q > 0.9 ? I.RED : I.INK }); } const g = F.minis || (F.minis = new VI.Ge()); g.p = { ...F.boss.face.p }; g.look(u.x * 2 - 1, 0); g.step(0.016); c.globalAlpha = 0.16; g.draw(c, b.x, y, 0.55, 0); c.globalAlpha = 1; for (const q of u.ghost || []) { c.globalAlpha = 0.8; I.rect(c, x0 + q * w - 5, y - h, 10, h * 2, 3, { seed: 4 }); c.globalAlpha = 1; } if (u.hide) c.globalAlpha = 1 - u.hide; const px = x0 + u.x * w; c.fillStyle = I.PAPER; c.fillRect(px - 7, y - h - 2, 14, h * 2 + 4); I.rect(c, px - 5, y - h, 10, h * 2, 3, { seed: 3 }); if (u.go) { c.fillStyle = (floor(I.t * 14) & 1) ? I.RED : I.INK; c.fillRect(px - 5, y - h, 10, h * 2); } c.restore(); };
  const drawBub = (c, q) => { const [x, y, w] = q.at, lh = q.size * 1.42, h = q.lines.length * lh + 20, p = [x, y + 10, x + w * 0.25, y, x + w * 0.7, y + 1, x + w, y + 9, x + w + 2, y + h * 0.5, x + w - 2, y + h - 8, x + w * 0.6, y + h, x + w * 0.2, y + h - 1, x - 1, y + h - 9, x - 3, y + h * 0.5], e = q.me ? null : F.boss.head(); c.lineJoin = 'round'; c.beginPath(); I.curve(c, I.jit(p, 0.7, 500), true); c.fillStyle = I.PAPER; c.fill(); c.lineWidth = 2.8; c.strokeStyle = I.INK; c.stroke(); if (q.tail !== false) { const r = !q.me ? e[0] < x : false, ty = y + min(h * 0.55, 40), tx = r ? x : x + w, d = r ? -1 : 1; if (!q.me) { c.beginPath(); c.moveTo(tx - d * 2, ty - 7); c.lineTo(tx + d * 21, ty + 5 + I.n(7)); c.lineTo(tx - d * 2, ty + 9); c.fillStyle = I.PAPER; c.fill(); c.stroke(); } else { c.beginPath(); c.moveTo(x + 30, y + h - 2); c.lineTo(x + 18, y + h + 22); c.lineTo(x + 50, y + h - 2); c.fillStyle = I.PAPER; c.fill(); c.stroke(); } } F.drawText(c, q, x + 14, y + 12 + q.size, lh); };
  const drawFx = (c) => {
    for (const a of F.fx) { const q = 1 - a.t / a.l; if (a.k === 'ring') { c.beginPath(); c.arc(a.x, a.y, a.r, 0, TAU); c.lineWidth = 4 * q; c.strokeStyle = a.col; c.stroke(); } else if (a.k === 'star') { const s = 1.25 - q * 0.5; for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU + U.hash(i + floor(a.x)) * 0.5, r0 = a.r * 0.42 * s, r1 = a.r * (0.8 + U.hash(i * 3) * 0.6) * s; I.brush(c, [a.x + cos(an) * r0, a.y + sin(an) * r0, a.x + cos(an) * (r0 + r1) / 2, a.y + sin(an) * (r0 + r1) / 2, a.x + cos(an) * r1, a.y + sin(an) * r1], 6 * q + 1, { t0: 1, t1: 0.1, seed: i }); } } else if (a.k === 'tooth') { c.save(); c.translate(a.x, a.y); c.rotate(a.rot); c.beginPath(); I.poly(c, [-4, -6, 4, -6, 3, 6, 0, 8, -3, 6]); c.fillStyle = I.FPAP; c.fill(); c.lineWidth = 1.6; c.strokeStyle = I.FINK; c.stroke(); c.restore(); } else if (a.k === 'txt') { I.text(c, a.s, a.x, a.y, a.r * 6 * (0.7 + 0.3 * q), { al: 0.5, col: a.col, w: a.r * 0.9 }); } else { c.beginPath(); c.ellipse(a.x, a.y, max(0.3, a.r * q * 1.3), max(0.3, a.r * q), a.rot, 0, TAU); c.fillStyle = a.col; c.fill(); } }
    for (const a of F.words) { const q = a.t / a.l, z = a.t < 0.08 ? 1.9 - a.t * 11 : 1; c.save(); c.globalAlpha = min(1, (1 - q) * 4); I.glow(c, a.x, a.y - a.size * 0.5, a.size * 4, a.col, 0.3); I.text(c, a.s, a.x, a.y, a.size * z, { al: 0.5, col: a.col, w: a.size * 0.17, a: 1.1, each: a.each }); c.restore(); }
    for (const a of F.nums) { const s = a.t < 0.1 ? 1.5 - a.t * 5 : 1; I.text(c, a.s, a.x, a.y, a.size * s, { al: 0.5, w: a.size * 0.3, col: I.PAPER, a: 0 }); I.text(c, a.s, a.x, a.y, a.size * s, { al: 0.5, w: a.size * 0.15, col: a.col }); }
  };
  F.draw = (c) => {
    if (F.desk) F.desk(c); else VI.stains.draw(c); for (const f of F.under) f(c); F.boss.lookAt(F.soul.on && F.soul.x ? F.soul.x : 320, F.soul.y); if (!F.bossTop && !F.desk) F.boss.draw(c); F.drawBox(c); const H = F.hz, ck = H.some((b) => b.clip) || F.warns.some((w) => w.clip);
    for (const b of H) if (!b.clip && b.z < 0) F.drawHz(c, b); if (ck) { c.save(); clipBox(c); for (const w of F.warns) if (w.clip) drawWarn(c, w); for (const b of H) if (b.clip) F.drawHz(c, b); c.restore(); } if (F.cover) { c.save(); clipBox(c); F.cover(c); c.restore(); } for (const p of F.plats) I.line(c, p.x - p.w / 2, p.y + 2, p.x + p.w / 2, p.y + 2, 4.5, { seed: floor(p.w), a: 0.8 });
    if (F.strings) for (const q of F.strings) { c.beginPath(); for (let x = F.L(); x <= F.R(); x += 9) x === F.L() ? c.moveTo(x, q.y(x)) : c.lineTo(x, q.y(x)); c.lineWidth = 2.6; c.strokeStyle = I.RED; c.stroke(); }
    F.drawEdge(c); F.drawUI(c); if (F.bossTop) F.boss.draw(c); if (F.ctl || F.menu || F.showSoul) soulPos(c); for (const w of F.warns) if (!w.clip) drawWarn(c, w); for (const b of H) if (!b.clip && b.z >= 0) F.drawHz(c, b); if (!F.desk) F.boss.drawFront(c); if (F.man) F.man.draw(c, { head: { marks: 0, under: (g) => VI.markUnder(g, S.evo), over: (g) => VI.markOver(g, S.evo, true) } }); drawFx(c);
    if (F.bar > 0) { const h = F.boss.head(), x = h[0] - 110, y = max(7, h[1] - 112), al = min(1, F.bar * 3); c.save(); c.globalAlpha = al; c.fillStyle = '#33000a'; c.fillRect(x, y, 220, 12); c.fillStyle = I.RED; c.fillRect(x, y, 220 * ((F.barV - 0) / F.bmax), 12); c.lineWidth = 2; c.strokeStyle = I.INK; c.strokeRect(x, y, 220, 12); c.restore(); }
    if (F.bub) drawBub(c, F.bub); if (F.title) { const t = F.title, n = floor(t.t * 30), al = t.t > 2.1 ? 1 - (t.t - 2.1) * 2 : 1; c.save(); c.globalAlpha = max(0, al); I.text(c, 'THE', 30, 262, 9, { w: 1.5, n }); const L = I.wrap(t.s, 15, max(74, min(185, F.box.tx - F.box.tw / 2 - 44))); L.forEach((l, i) => I.text(c, l, 30, 284 + i * 21, 15, { w: 2.4, n: n - 3, col: I.RED, a: 0.7 })); I.text(c, 'INCIDENT', 30, 284 + L.length * 21 - 4, 9, { w: 1.5, n: n - 8 }); c.restore(); }
    for (const f of F.late) f(c);
  };
  const soulPos = (c) => { for (const s of F.souls) { if (!s.on) continue; if (s.inv > 0 && !s.flash && floor(s.inv * 22) % 2) continue; VI.drawSoul(c, s); if (IN.focus && F.ctl) { c.beginPath(); c.arc(s.x, s.y, RS, 0, TAU); c.fillStyle = I.RED; c.fill(); } } };
  // in menus the head sits next to what you are about to choose
  F.menuSoul = (dt) => { if (!F.menu) return; const u = F.ui, s = F.soul; s.on = u.mode !== 'none'; // while he reads, his head is not in the way
    let x = s.x, y = s.y; if (u.mode === 'menu') { const b = F.btn[u.sel]; x = b.x + b.ox + 19; y = b.y + b.oy + b.h / 2; } else if (u.mode === 'list') { x = 60 + (u.sel % 2) * 276; y = 285 + floor(u.sel / 2) * 31; } s.x = U.damp(s.x, x, 32, dt); s.y = U.damp(s.y, y, 32, dt); s.rot = 0; };
})();
