// The bigger half of omnipotence (sandbox only): be anywhere, walk through walls, make everybody obey you, turn anybody into anything,
// and pull the black moon out of the sky. Whatever it breaks can be put back (O.mend).
'use strict';
(() => {
  const HY = window.HY, { clamp, sat, rand, pick, chance, lerp, smooth, damp } = HY, { sin, cos, hypot, atan2, abs, min, max, PI, floor, sqrt, exp, log } = Math, P = HY.player, S = HY.sandbox, H = HY.hellfire, BS = HY.boss, I = HY.input, Po = HY.poses, J = HY.J;
  const O = (HY.omni = { list: [], grow: [], moons: [], pool: [], fallen: [], back: 0 }), C = () => H.C();
  const no = (t) => { HY.audio.play('denied', { vol: 0.4, gap: 0.3 }); if (t) HY.hud.hint(t, 2.5); };
  const puff = (x, y, z, k) => { H.column(x, y, z, 1.1 * min(k, 6), min(k, 4)); HY.fx.ring(x, y + 0.1 * k, z, 3.2 * min(k, 14), 0.45, C().mid, [0, 1, 0], 0.9); H.light(x, y + k, z, 60, 0.4, 16 + 4 * min(k, 10)); };

  // ---------------------------------------------------------------- TELEPORT: look somewhere, be there
  const LAVA = -1.95, spot = () => { // [x, y, z, hanging in the air?]
    const e = S.eye(), W = HY.world, s = P.s, L = HY.place, R = L.id === 'city' ? 1180 : 580, t = W.ray(e.x, e.y, e.z, e.dx, e.dy, e.dz, 700); let { x, y, z, nx, ny, nz, box } = W.r, up = false;
    if (y < LAVA && e.dy < -1e-4) { const k = (LAVA - e.y) / e.dy; x = e.x + e.dx * k; z = e.z + e.dz * k; y = LAVA; } // on the lava, not under it
    else if (t >= 699) { x = e.x + e.dx * 150; y = e.y + e.dy * 150; z = e.z + e.dz * 150; up = true; }
    else if (box && ny < 0.5) { const q = 0.6 * s + 0.3; x += nx * q; z += nz * q; if (ny < -0.5) y -= 2 * s; const g = W.ground(x, z, y + 0.2, 0.3); if (y - g > 4 * max(1, s)) { up = true; y -= s; } else y = g; } // in front of the wall
    else y = W.ground(x, z, y + 0.3, 0.6);
    const dx = x - L.x, dz = z - L.z, d = hypot(dx, dz); if (d > R) { x = L.x + (dx * R) / d; z = L.z + (dz * R) / d; if (!up) y = W.ground(x, z, y + 2, 2); } return [x, max(y, LAVA), z, up];
  };
  O.tele = () => {
    if (P.dead || P.st === 'cut') return; const [x, y, z, up] = spot(); puff(P.x, P.y, P.z, P.s); HY.audio.play('portal', { vol: 0.9, rate: 1.5 }); HY.audio.play('ignite', { vol: 0.7, rate: 1.4 });
    if (P.car) { const c = P.car; c.wake(); c.x = x; c.y = y + c.spec.cg + 0.4; c.z = z; c.vx = c.vy = c.vz = c.wx = c.wy = c.wz = 0; c.basis(); } else if (P.dragon) { const D = HY.dragon; D.x = x; D.y = y + 4; D.z = z; for (const p of D.trail) { p[0] = x; p[1] = D.y; p[2] = z; } }
    else { if (P.st !== 'free') { P.cancel(); P.tq.identity(); P.set('free'); } P.vx = P.vy = P.vz = 0; P.onG = !up; P.air = 0; H.flying = up; H.gesture('one', 0.3); } P.x = x; P.y = y; P.z = z; HY.cam.snap = true; puff(x, y, z, P.s);
  };
  O.ghost = () => { const on = !S.opt.ghost; S.set('ghost', on); puff(P.x, P.y, P.z, P.s); HY.audio.play('soul', { vol: 0.8, rate: on ? 1.3 : 0.8 }); HY.hud.hint(on ? 'Walls are only a suggestion now.' : 'Walls are walls again.', 2.5); };

  // ---------------------------------------------------------------- EVERYBODY OBEYS ME
  const YES = ['Yes, boss!', 'At your service!', 'My bones are yours!', 'Finally, a real job!', 'Who do you want gone?', 'I never liked them anyway.', 'My king!'], BYE = ['Free again. Prepare to die.', 'What did I just do?!', 'I was hypnotised!', 'You will pay for that!'];
  const STRONG = { speed: 6.5, dmg: 70, reach: 2.6, cool: 1.1 };
  // take a boss out of the boss fight (he goes on as somebody normal, or as something else)
  const unboss = (B) => { B.end(); const i = BS.more.indexOf(B); if (i >= 0) BS.more.splice(i, 1); else if (BS.cur === B) { BS.cur = BS.more.pop() || null; HY.hud.boss(BS.cur ? BS.cur.f : null); } if (HY.frozen) HY.frozen = 0; HY.game.music(); };
  const serve = (f) => {
    if (!f || f.dead || f.friendly || f.mini || f.dummy || f.st === 'dust') return false; const B = f.B, c = C().core, q = max(c[0], c[1], c[2]); f.old = { eye: f.look.eye, eyeA: f.look.eyeA, k: f.k, keep: f.keep }; f.cancelTaunt(); if (S.held && S.held.o === f) S.held = null;
    if (B) { if (B.throne) B.throne.on = false; unboss(B); B.loyal = true; f.brain = f.customPose = null; f.ghost = false; f.k = { ...f.k, ...STRONG }; } else { f.maxHp *= 4; f.hp *= 4; } /* whoever fights for you is worth four */ f.friendly = f.tame = f.keep = f.aggro = true; f.prey = null; f.shouted = false; if (!['free', 'rise', 'fling', 'getup'].includes(f.st)) f.set('free');
    f.look.eye = [c[0] / q, c[1] / q, c[2] / q]; f.look.eyeA = 2; O.list.push(f); H.column(f.x, f.y, f.z, 0.9 * f.s, 0.7); HY.fx.ring(f.x, f.y + 0.1, f.z, 2.6 * f.s, 0.4, C().mid, [0, 1, 0], 0.9); return true;
  };
  const release = (f) => { const o = f.old, i = O.list.indexOf(f); if (i >= 0) O.list.splice(i, 1); f.friendly = f.tame = false; f.prey = null; f.look.eye = o.eye; f.look.eyeA = o.eyeA; f.k = o.k; f.keep = o.keep; if (!f.B) { f.maxHp /= 4; f.hp /= 4; return; } const k = f.B.kit, { x, z, hp } = f; f.alive = false; f.dead = true; if (k.center) k.center(x, z + (k.throne ? 22.6 : 0)); BS.summon(k, x, z, { hp, quick: 'free', more: true }); };
  const link = (f) => { const h = P.rig.point(J.handR, 0, -0.12, 0, [0, 0, 0]); BS.beam(h[0], h[1], h[2], f.x, f.y + 1.5 * f.s, f.z, 0.16 * max(1, sqrt(P.s)), C().mid, 0.18); };
  O.obey = () => {
    if (P.dead) return; let T = S.target(120), f = T && T.o; H.gesture('one', 0.5); HY.audio.play('charge', { vol: 0.5, rate: 1.7 });
    if (T && T.kind === 'car') { if (!f.driver) T = null; else { f = HY.vehicles.eject(f); if (!f) return no(); } }
    if (!T) { const n = O.all(35 * max(1, P.s * 0.4)); if (!n) no('Nobody is here. Make somebody first, or look at one of them.'); return; }
    if (f.friendly) { release(f); HY.audio.play('soul', { x: f.x, y: f.y + 1, z: f.z, vol: 0.8, rate: 0.7 }); if (f.alive) HY.hud.say(f, pick(BYE), 2.2); return; } if (!serve(f)) return no(f.dummy ? 'He is made of wood. He does not listen to anybody.' : ''); link(f); HY.audio.play('soul', { x: f.x, y: f.y + 1, z: f.z, vol: 0.9, rate: 1.2 }); HY.hud.say(f, pick(YES), 2.2);
  };
  // everybody within r metres (or everybody there is)
  O.all = (r = 1e9) => { let n = 0; const l = HY.foes.filter((f) => hypot(f.x - P.x, f.z - P.z) < r); for (const f of l) if (serve(f)) { if (n++ < 10) link(f); if (n === 1) HY.hud.say(f, pick(YES), 2.2); } if (n) { HY.audio.play('soul', { vol: 1, rate: 0.9 }); HY.fx.ring(P.x, P.y + 0.1, P.z, min(r, 60), 0.7, C().mid, [0, 1, 0], 0.8); HY.yeah(n > 1 ? `${n} NEW FRIENDS` : 'A NEW FRIEND', 6 + n); } return n; };
  // who fights whom
  let ht = 0; const hunt = (dt) => {
    for (let i = O.list.length - 1; i >= 0; i--) if (O.list[i].dead || !O.list[i].alive) O.list.splice(i, 1); for (const f of HY.foes) if (f.prey && (f.prey.dead || !f.prey.alive || f.prey.st === 'dust' || f.prey.friendly === f.friendly)) f.prey = null;
    for (const f of O.list) { if (f.B && f.B.arm) BS.KITS.skin.rest(f.B, dt); if (f.D < 45 && chance(0.4)) H.lick(f.x, f.y + 2.15 * f.s, f.z, 0.42 * f.s, 0, 1, 0); } if (!O.list.length || (ht -= dt) > 0) return; ht = 0.35; const foes = HY.foes.filter((f) => !f.dead && !f.friendly && !f.dummy && f.st !== 'dust' && f.st !== 'rise');
    for (const f of O.list) { let b = null, bd = 45; for (const e of foes) { const d = hypot(e.x - f.x, e.z - f.z) * (f.prey === e ? 0.7 : 1); if (d < bd && abs(e.y - f.y) < 12) { bd = d; b = e; } } f.prey = b; if (!b && f.D > 70 && f.st === 'free') { const p = HY.spawner.spot(8, 16); if (p) { f.x = p.x; f.y = p.y; f.z = p.z; f.vx = f.vz = 0; puff(f.x, f.y, f.z, 0.8); } } }
    for (const e of foes) { if (e.boss || e.mini) continue; let b = null, bd = min(16, e.D); for (const f of O.list) { const d = hypot(e.x - f.x, e.z - f.z); if (d < bd) { bd = d; b = f; } } e.prey = b; if (b && !e.aggro && !S.opt.calm) e.alert(true); }
  };

  // ---------------------------------------------------------------- TURN ANYBODY INTO ANYTHING
  O.KINDS = { random: 'SURPRISE ME', shake: 'MILKSHAKE', cat: 'CAT', cone: 'TRAFFIC CONE', barrel: 'EXPLOSIVE BARREL', tiny: 'TINY', giant: 'GIANT' };
  const WHAT = { shake: 'He is delicious now', cat: 'He is a cat now', cone: 'He directs the traffic now', barrel: 'Do not shoot him. Or do', tiny: 'So small. So angry', giant: 'That may have been a mistake' };
  const cat = (x, y, z, s) => { // harmless, a little creepy, and very impressed by you
    const f = new HY.Foe('grunt', x, z, { y, s, look: { ...JSON.parse(JSON.stringify(HY.cat.look)), gear: rand(1) < 0.5 ? ['shades'] : [], seed: rand(9), dis: 0 } }); f.look.weapon = f.look.off = null; f.rig.fore = null; f.friendly = f.tame = f.keep = f.cat = true; f.beat = rand(1); f.brain = (dt, D, dx, dz) => { f.steer(dt, 0, 0, 30); f.face(atan2(dx, dz), 5, dt); return true; };
    f.customPose = (r, t, dt) => { Po.idle(r, f.time, 0); f.beat += dt * 1.5; if (f.beat > 1) { f.beat -= 1; if (f.D < 30) HY.audio.any('clap', { x: f.x, y: f.y + 1, z: f.z, vol: 0.5 * min(1.5, s), rate: rand(0.9, 1.1) / sqrt(s), gap: 0.05 }); } Po.clapAt(r, f.beat, 0.5 + 0.5 * cos(f.beat * PI * 2), 0); r.jaw(0.12); return 18; }; return f;
  };
  const vanish = (T) => { const o = T.o; if (S.held && S.held.o === o) S.held = null; if (T.kind === 'car') return HY.vehicles.shake(o); if (o.dummy) return o.shake(P); o.cancelTaunt(); if (o.B && !o.B.loyal) unboss(o.B); o.dead = o.shook = true; o.alive = false; };
  const into = (T, kind) => {
    const o = T.o, car = T.kind === 'car', s = car ? 2 : o.s, { x, z } = o, y = car ? o.y - o.spec.cg : o.y; if (kind === 'tiny' || kind === 'giant') { if (car) return false; const k = kind === 'giant' ? 4 : 0.25; O.grow = O.grow.filter((g) => g.f !== o); O.grow.push({ f: o, to: clamp(o.s * k, 0.12, 14) }); if (k > 1 && !o.dummy) { o.hp *= 4; o.maxHp *= 4; } HY.audio.play(k > 1 ? 'roar' : 'eek', { x, y: y + 1, z, vol: 1, rate: k > 1 ? 0.6 : 1.6 }); return true; }
    vanish(T); if (kind === 'shake') { const n = car ? 3 : o.boss || s > 1.4 ? 2 : 1; HY.shakes.add(x, y, z, n, HY.shakes.flavour(floor(rand(7))), n === 3 ? 4.8 : n === 2 ? 2.7 * min(1.9, max(1, s / 1.5)) : 1.25); } else if (kind === 'cat') { cat(x, y, z, clamp(s, 0.4, 6)); HY.audio.play('meow', { x, y: y + 1, z, vol: 1, rate: rand(0.9, 1.2) }); } else { HY.props.add(kind, x, y, z, rand(6), kind === 'cone' ? max(1, s * 1.5) : max(1, s)).made = true; HY.props.dirty = true; } return true;
  };
  O.turn = () => {
    if (P.dead) return; const T = S.target(120); if (!T) return no('Look at somebody (or at a car) first'); const car = T.kind === 'car', all = Object.keys(O.KINDS).slice(1); let k = S.opt.turn; if (k === 'random' || (car && (k === 'tiny' || k === 'giant'))) k = pick(car ? all.slice(0, 4) : all); H.gesture('one', 0.4); const o = T.o, x = o.x, y = o.y + (car ? 0 : o.s), z = o.z, s = car ? 2 : o.s, h = P.rig.point(J.handR, 0, -0.12, 0, [0, 0, 0]);
    BS.beam(h[0], h[1], h[2], x, y, z, 0.2 * max(1, sqrt(P.s)), C().core, 0.15); if (!into(T, k)) return no(); HY.audio.play('portal', { x, y, z, vol: 0.9, rate: 1.8, ref: 16 }); HY.fx.ring(x, y, z, 2.6 * s, 0.35, C().core, [0, 1, 0], 0.9); for (let i = 0; i < 10; i++) H.lick(x + rand(-0.4, 0.4) * s, y + rand(-0.8, 0.8) * s, z + rand(-0.4, 0.4) * s, 0.9 * s, rand(-2, 2), 2, rand(-2, 2)); HY.yeah(O.KINDS[k], 8, { sub: car ? 'It used to be a car' : WHAT[k] });
  };

  // ---------------------------------------------------------------- DROP THE MOON
  const MR = 47, BLAST = 90, FALL = 2.6, sky = () => HY.sky.u.uMoon; let geo = null;
  const rock = () => { // up close it is an old, cracked, cratered thing
    geo = new THREE.SphereGeometry(MR, 96, 64); const p = geo.attributes.position, pits = []; for (let i = 0; i < 46; i++) { const a = rand(6.28), u = rand(-1, 1), q = sqrt(1 - u * u); pits.push([cos(a) * q, u, sin(a) * q, rand(0.06, i < 6 ? 0.5 : 0.24)]); }
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / MR, y = p.getY(i) / MR, z = p.getZ(i) / MR; let h = 0.012 * (sin(x * 9 + y * 4) + sin(y * 11 - z * 7) + sin(z * 13 + x * 5)); for (const c of pits) { const d = hypot(x - c[0], y - c[1], z - c[2]) / c[3]; if (d < 1.35) h += c[3] * 0.16 * (d < 1 ? d * d * 1.3 - 1 : 0.3 * (1.35 - d) / 0.35); } const k = MR * (1 + h); p.setXYZ(i, x * k, y * k, z * k); } geo.computeVertexNormals();
  };
  O.ready = () => { if (!geo) rock(); }; // carve it before anybody needs it
  const moon = () => { // from the pool, or a new one
    O.ready(); let m = O.pool.pop(); if (!m) { const mat = new THREE.ShaderMaterial({ uniforms: { uNoise: HY.uniforms.uNoise, uTime: HY.uniforms.uTime, heat: { value: 0 }, dis: { value: 0 }, sun: { value: HY.sunDir } },
      vertexShader: 'varying vec3 vN, vP, vW; void main(){ vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vP, vW; uniform sampler2D uNoise; uniform float uTime, heat, dis; uniform vec3 sun;
        void main(){ vec3 q = vP / 47., a = pow(abs(normalize(vP)), vec3(4.)); a /= a.x + a.y + a.z;
          vec2 n = (texture2D(uNoise, q.yz * .8).rg * a.x + texture2D(uNoise, q.zx * .8).rg * a.y + texture2D(uNoise, q.xy * .8).rg * a.z), m = (texture2D(uNoise, q.yz * 3.7).rg * a.x + texture2D(uNoise, q.zx * 3.7).rg * a.y + texture2D(uNoise, q.xy * 3.7).rg * a.z);
          float g = n.r * .6 + m.r * .4, e = dis * 1.25; if (dis > 0. && g < e) discard; vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
          vec3 c = (vec3(.05, .042, .045) + .13 * m.g) * (.22 + max(dot(N, sun), 0.) * vec3(2.6, 1.5, .8) + max(-N.y, 0.) * vec3(1.9, .5, .12));
          float k = smoothstep(.05, 0., abs(n.g - .5)) * smoothstep(.2, .75, m.r + .15); c += mix(vec3(3.2, .55, .05), vec3(7., 3.2, .8), k * k) * k * (.12 + heat) * (.75 + .25 * sin(uTime * 5. + q.y * 11.));
          c += vec3(3., 1., .22) * pow(1. - max(dot(N, V), 0.), 3.) * (.12 + heat); if (dis > 0.) c += vec3(9., 3., .5) * smoothstep(.09, 0., g - e); gl_FragColor = vec4(c, 1.); }` }); m = { mesh: new THREE.Mesh(geo, mat) }; m.mesh.frustumCulled = false; HY.R.scene.add(m.mesh); } m.mesh.visible = true; return m;
  };
  O.drop = () => {
    if (P.dead) return; if (O.moons.length >= 5) return no('Leave some moons for tomorrow.'); const e = S.eye(), W = HY.world; W.ray(e.x, e.y, e.z, e.dx, e.dy, e.dz, 600); let { x, z } = W.r; if (e.dy > -0.01 && !W.r.box) { x = P.x + e.dx * 130; z = P.z + e.dz * 130; } else if (W.r.y < LAVA) { const k = (LAVA - e.y) / e.dy; x = e.x + e.dx * k; z = e.z + e.dz * k; }
    const c = HY.R.cam.position, d = HY.sunDir, m = moon(); Object.assign(m, { t: 0, hit: false, tick: 0, ax: c.x + d.x * 700, ay: c.y + d.y * 700, az: c.z + d.z * 700, bx: x, by: max(HY.terrain(x, z), LAVA) + 26, bz: z, spin: rand(6.28) }); m.x = m.ax; m.y = m.ay; m.z = m.az; m.mesh.material.uniforms.dis.value = 0; O.moons.push(m);
    if (O.moons.length === 1 && !HY.cam.shot) HY.cam.play(FALL + 0.25, (t, a) => { const X = m.x - a.x, Z = m.z - a.z, g = HY.cam.yaw + clamp(HY.wrap(atan2(X, Z) - HY.cam.yaw), -0.8, 0.8), p = clamp(atan2(m.y - a.y, hypot(X, Z)), -0.3, 0.8); a.tx = a.x + sin(g) * cos(p) * 20; a.ty = a.y + sin(p) * 20; a.tz = a.z + cos(g) * cos(p) * 20; a.fov += 14; }, { blend: 0.7, id: 'moon' }); // the eyes follow the first one down
    sky().value = 0; O.back = 40; H.gesture('up', 1.2); HY.audio.play('moonfall', { vol: 1.3, rate: 0.75, pri: true }); HY.audio.play('charge', { vol: 0.8, rate: 0.6 }); HY.hud.caption('You pulled the moon out of the sky.', 2.4);
  };
  const impact = (m) => {
    const { bx: x, bz: z } = m, F = HY.fx, W = HY.world, y = max(HY.terrain(x, z), LAVA); m.hit = true; for (const [r, d] of [[0.3, 0], [0.45, 0.1], [0.7, 0.3]]) HY.audio.play('boom', { vol: 1.6, rate: r, delay: d, pri: true }); HY.audio.play('thunder', { vol: 1, delay: 0.25 });
    F.explode(x, y + 5, z, 9); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = rand(38, 62); HY.later(0.05 + i * 0.05, () => { const X = x + cos(a) * r, Z = z + sin(a) * r; F.explode(X, max(HY.terrain(X, Z), LAVA) + 1.5, Z, rand(2.5, 4), { clean: i % 2 }); }); } for (const [r, t, c] of [[70, 0.7, [9, 5, 2]], [125, 1.2, [6, 2.2, 0.5]], [190, 1.9, [2.4, 0.7, 0.16]]]) F.ring(x, y + 1.2, z, r, t, c, [0, 1, 0], 1); F.dust(x, y + 1, z, 22, 14); F.quake(P.x, P.y, P.z, 1.6);
    HY.sky.light(x, y + 24, z, 0xff8a30, 1500, 2.4, 240); if (HY.save.opt.flash) { HY.R.flashCol.setRGB(1, 0.72, 0.4); HY.R.fx.flash = max(HY.R.fx.flash, 0.75 * sat(1.4 - hypot(P.x - x, P.z - z) / 420)); } HY.slowmo(0.3, 0.8); F.decal(x, max(y, 0) + 0.02, z, 120, 120, rand(6), 0);
    // nothing is left standing there
    HY.audio.hush = true; let n = 0; const inside = (o, r = 0) => hypot(o.x - x, o.z - z) < BLAST + r; for (const f of [...HY.foes]) { if (f.dead || f.st === 'dust' || !inside(f, f.r)) continue; const dx = f.x - x, dz = f.z - z, l = hypot(dx, dz) || 1, h = { src: P, type: 'blast', dx: dx / l, dz: dz / l, knock: 22 }; if (!f.friendly) n++; if (f.B && !f.B.loyal) f.B.finale(h); else f.kill('blast', h); }
    let k = 0; for (const c of HY.cars) if (!c.gone && !c.dead && c !== P.car && inside(c)) { if (k++ < 10) c.hurt(1e7, P); else { c.dead = c.gone = true; F.shards(c.x, c.y, c.z, 6, 0, 8, 0); } n++; } for (const h of HY.city.air) if (!h.dead && inside(h, 40)) h.hurt(1e7, P); k = 0; HY.props.each(x, z, BLAST, (p) => { if (k++ < 40) { const dx = p.x - x, dz = p.z - z, l = hypot(dx, dz) || 1; HY.props.smash(p, (dx / l) * 22, rand(6, 16), (dz / l) * 22, P); } else { p.on = false; p.respawn = 45; HY.props.dead.push(p); HY.props.dirty = true; } });
    HY.audio.hush = false; const b = crush(x, z, BLAST * 0.85, 1e9, true); if (!P.god && inside(P, -20)) P.hurt(90, { type: 'blast', src: P, dx: (P.x - x) / 50, dz: (P.z - z) / 50, knock: 20 }); HY.yeah('THE MOON IS DOWN', 60 + n * 3, { money: 1000 + n * 50, sub: b ? `${b} houses, ${n} skeletons and cars` : n ? `${n} skeletons and cars` : 'And nobody was there to see it' });
  };
  const fall = (dt, rdt) => {
    for (let i = O.moons.length - 1; i >= 0; i--) {
      const m = O.moons[i], u = m.mesh.material.uniforms, F = HY.fx; m.t += m.hit ? dt : max(dt, rdt * 0.8); const k = sat(m.t / FALL), q = k * k * (0.35 + 0.65 * k); if (!m.hit && k >= 1) { m.t = 0; impact(m); }
      if (!m.hit) { m.x = lerp(m.ax, m.bx, q); m.y = lerp(m.ay, m.by, q); m.z = lerp(m.az, m.bz, q); u.heat.value = smooth(0.35, 1, k) * 1.2; const L = hypot(m.bx - m.ax, m.by - m.ay, m.bz - m.az), dx = (m.ax - m.bx) / L, dy = (m.ay - m.by) / L, dz = (m.az - m.bz) / L; if (k > 0.3) for (let j = 0; j < F.n(6); j++) { const a = rand(6.28), r = rand(20, MR); F.p(m.x + cos(a) * r + dx * 30, m.y + rand(-30, 30), m.z + sin(a) * r + dz * 30, dx * 60, dy * 60, dz * 60, { size: rand(14, 26), size1: 3, life: rand(0.4, 0.9), color: [5, 1.7, 0.3], color1: [0.8, 0.08, 0], alpha: 0.8, frame: F.F.fire2, spin: rand(-1, 1) }); }
        if ((m.tick -= rdt) < 0) { m.tick = 0.32; F.ring(m.bx, m.by - 25, m.bz, BLAST * (0.35 + 0.65 * k), 0.5, [5, 0.8 + k * 2, 0.1], [0, 1, 0], 0.9); F.quake(P.x, P.y, P.z, 0.1 + 0.35 * k); } }
      else { const s = m.t; m.y -= dt * (s < 0.5 ? 16 : 5); u.heat.value = max(0.25, 1.4 - s * 0.35); u.dis.value = sat((s - 1.6) / 2.6); if (chance(0.7)) { const a = rand(6.28), r = MR * rand(0.8, 1.3); F.smoke(m.bx + cos(a) * r, m.by - 22, m.bz + sin(a) * r, 7, 0.55); } if (s > 4.3) { m.mesh.visible = false; O.pool.push(m); O.moons.splice(i, 1); continue; } }
      m.mesh.position.set(m.x, m.y, m.z); m.mesh.rotation.set(m.spin + m.t * (m.hit ? 0 : 0.35), m.spin * 2, 0); if (m.hit) m.mesh.rotation.x = m.spin + FALL * 0.35;
    }
    if (O.back > 0 && !O.moons.length && (O.back -= dt) <= 0) O.rise = true; if (O.rise) { const v = sky(); v.value = min(1, v.value + rdt * 0.25); if (v.value >= 1) O.rise = false; } // a new one comes up
  };

  // ---------------------------------------------------------------- flattening houses, and putting them back
  const STATUE = [0, 15, 7, 7, 17], rnd = (x, y, z) => { const s = sin(x * 12.9898 + z * 78.233 + floor(y * 2) * 37.719) * 43758.5453; return s - floor(s); };
  const crush = (O.crush = (x, z, r, tall, quiet) => { // every house touching the circle that is lower than `tall`
    const V = HY.city; if (HY.place.id !== 'city') return 0; const L = []; for (const b of [...V.buildings, STATUE]) { if (b.off || b[4] >= tall) continue; const dx = max(0, abs(x - b[0]) - b[2] / 2), dz = max(0, abs(z - b[1]) - b[3] / 2); if (dx * dx + dz * dz <= r * r) L.push(b); } if (!L.length) return 0;
    const on = (b, X, Z, e) => abs(X - b[0]) < b[2] / 2 + e && abs(Z - b[1]) < b[3] / 2 + e, find = (X, Z, e) => { for (const b of L) if (on(b, X, Z, e)) return b; return null; };
    for (const m of V.meshes) {
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const q = g.boundingBox, near = L.filter((b) => b[0] + b[2] / 2 + 2 > q.min.x && b[0] - b[2] / 2 - 2 < q.max.x && b[1] + b[3] / 2 + 2 > q.min.z && b[1] - b[3] / 2 - 2 < q.max.z); if (!near.length) continue; const A = ['position', 'normal', 'aB', 'aC'].map((n) => g.attributes[n]); if (!m.whole) m.whole = A.map((a) => a.array.slice());
      const [p, nn, ab, ac] = A.map((a) => a.array); for (let i = 0, n = A[0].count; i < n; i++) { const X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2]; if (Y < 0.3) continue; let b = null; for (const w of near) if (on(w, X, Z, 1.4)) { b = w; break; } if (!b) continue; const s = rnd(X, Y, Z), t = rnd(Z, Y + 3, X); p[i * 3] = X + (t - 0.5) * 2.4; p[i * 3 + 1] = 0.2 + s * s * min(3.4, 0.7 + 0.05 * b[4]); p[i * 3 + 2] = Z + (rnd(X + 5, Y, Z) - 0.5) * 2.4; const a = (s - 0.5) * 1.2, c = (t - 0.5) * 1.2, l = 127 / hypot(a, 1, c); nn[i * 4] = a * l; nn[i * 4 + 1] = l; nn[i * 4 + 2] = c * l; ab[i * 4 + 2] = 1.12 + 0.3 * t; ab[i * 4 + 3] = 0; for (let j = 0; j < 3; j++) ac[i * 4 + j] *= 0.45; }
      for (const a of A) a.needsUpdate = true;
    }
    const cols = HY.world.boxes.filter((c) => c.y1 > 0.45 && find(c.cx, c.cz, 0.8)); HY.world.drop(cols); const hush = (k) => { const out = V[k].filter((g) => find(g[0], g[2], 2)); if (out.length) { V[k] = V[k].filter((g) => !out.includes(g)); (O.lost = O.lost || {})[k] = [...(O.lost[k] || []), ...out]; } }; hush('glows'); hush('smoke');
    const am = V.adMesh; if (am) { const p = am.geometry.attributes.position; let hit = false; am.ads.forEach((a, i) => { if (!find(a.x, a.z, 2.5)) return; if (!am.whole) am.whole = p.array.slice(); for (let j = 0; j < 4; j++) p.array[(i * 4 + j) * 3 + 1] = -60; hit = true; }); if (hit) p.needsUpdate = true; } let bones = false; for (const b of V.bones) if (!b.off && find(b.x, b.z, 2)) b.off = bones = true; if (bones) for (const f of V.refill) f();
    for (const b of L) { b.off = true; if (b === STATUE) HY.statue.off = true; } O.fallen.push({ L, cols });
    const F = HY.fx; L.slice(0, 12).forEach((b) => { const w = min(14, max(b[2], b[3]) * 0.4); F.dust(b[0], 1.5, b[1], 7, w * 0.55); for (let i = 0; i < 5; i++) F.smoke(b[0] + rand(-0.5, 0.5) * b[2], rand(0.5, 3), b[1] + rand(-0.5, 0.5) * b[3], w * 0.6, 0.6); F.shards(b[0], 3, b[1], 10, 0, 9, 0, [0.4, 0.3, 0.28]); }); if (!quiet) { const b = L[0]; HY.audio.play('boom', { x: b[0], y: 4, z: b[1], vol: 1.2, rate: 0.5, ref: 40 }); HY.yeah(L.length > 2 ? 'URBAN RENEWAL' : 'DEMOLITION', 12 * L.length, { money: 200 * L.length }); } return L.length;
  });
  O.mend = () => {
    const V = HY.city; if (!O.fallen.length) return; for (const m of V.meshes) if (m.whole) { ['position', 'normal', 'aB', 'aC'].forEach((n, i) => { const a = m.geometry.attributes[n]; a.array.set(m.whole[i]); a.needsUpdate = true; }); m.whole = null; } for (const f of O.fallen) { for (const b of f.L) b.off = false; HY.world.back(f.cols); } O.fallen.length = 0; HY.statue.off = false; const am = V.adMesh; if (am && am.whole) { am.geometry.attributes.position.array.set(am.whole); am.geometry.attributes.position.needsUpdate = true; am.whole = null; }
    let bones = false; for (const b of V.bones) if (b.off) { b.off = false; bones = true; } if (bones) for (const f of V.refill) f(); for (const k in O.lost || {}) V[k] = V[k].concat(O.lost[k]); O.lost = null;
  };

  // ---------------------------------------------------------------- they also sit in the row of hellfire powers
  H.POWERS.push(
    { id: 'tele', name: 'TELEPORT', tip: 'Look somewhere and be there', once: true, tap() { H.cd = 0.15; O.tele(); } },
    { id: 'obey', name: 'OBEY ME', tip: 'Whoever you point at fights for you. Point at nobody: everybody around you', once: true, tap() { H.cd = 0.3; O.obey(); } },
    { id: 'turn', name: 'TRANSFORM', tip: 'Turns whoever you point at into something else', once: true, tap() { H.cd = 0.3; O.turn(); } },
    { id: 'moon', name: 'DROP THE MOON', tip: 'Right where you point. Nothing is left standing there', once: true, tap() { H.cd = 0.6; O.drop(); } });
  O.tick = (dt, rdt) => {
    if (!S.on) return; hunt(dt); for (let i = O.grow.length - 1; i >= 0; i--) { const g = O.grow[i], q = log(g.to / g.f.s); if (g.f.dead || abs(q) < 0.01) { if (!g.f.dead) g.f.s = g.to; O.grow.splice(i, 1); } else g.f.s *= exp(q * (1 - exp(-7 * rdt))); }
    if (O.moons.length || O.back > 0 || O.rise) fall(dt, rdt); if (S.opt.ghost && P.thru && !P.car && !P.dragon && !P.dead && !HY.cam.near && chance(0.5)) { const p = P.rig.point(pick([J.torso, J.head, J.handL, J.handR, J.footL, J.footR]), 0, 0, 0, [0, 0, 0]); H.lick(p[0], p[1], p[2], 0.35 * min(P.s, 10), 0, 1.2, 0, 0.1); }
  };
  O.draw = () => { if (S.on && P.weapon === 'hellfire' && H.now().id === 'tele' && !P.car && !P.dragon && !P.dead && !S.fair()) { const [x, y, z] = spot(), c = C().mid; HY.marker(x, y + 0.04, z, 0.9 * max(1, sqrt(P.s)), [c[0] * 0.8 + 0.1, c[1] * 0.8 + 0.1, c[2] * 0.8 + 0.1], 3 * max(1, sqrt(P.s))); } };
  O.clear = () => { for (const m of O.moons.splice(0)) { m.mesh.visible = false; O.pool.push(m); } O.back = 0; O.rise = false; sky().value = 1; O.mend(); O.list.length = O.grow.length = 0; for (const f of HY.foes) { f.prey = null; if (f.friendly) { f.cancelTaunt(); f.alive = false; } } };
})();
