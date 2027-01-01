// The campaign: who stands where, in which light, what is told, and in which pictures. The one who tells it is the Looper, in his thoughts.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, rand, clamp, smooth, world: W, cam: C, cine: N, scene: F, place: X, phys: P, body } = DW, { sin, cos, atan2, hypot, PI, max, min } = Math, { NB, HEA, CHE } = body, now = C.now, THREE = globalThis.THREE;
  const T = (DW.story = {}), chest = (u) => C.at(u, CHE, 0, []), head = (u) => W.headAt(u, []), ground = (x, z) => W.ground(x, z, 30) || 0;

  // ---- light ---- the same places at another hour. air: the weather, if it is not the usual one
  const skies = {}, hour = (id, map, o) => () => skies[id] || (skies[id] = { ...DW.MAPS[map].sky, ...o });
  const dusk = (T.dusk = hour('dusk', 'mute', { sun: [212, 7], sunCol: 0xff9a5c, sunK: 1.5, top: 0x1b2136, hor: 0x6c5552, low: 0x26232a, ground: 0x302c2c, hemi: 0.62, hemiTop: 0x56638c, envK: 0.8, fog: [0.0125, 0.05, 0, 0.3], fogCol: 0x3c3a44, exposure: 1.34, glow: 0.5, disc: 10, cloud: 0x8d6f68, cloudS: 0x2a2a38, cover: 0.55, stars: 0.5, sat: 1.05, rays: 0.3 }));
  const SKY = {
    grey: hour('grey', 'field', { sun: [60, 15], sunCol: 0xdfe3e6, sunK: 1.5, top: 0x76828f, hor: 0xb4b8b8, low: 0x6f7470, ground: 0x5b5d4c, envK: 0.95, hemi: 0.85, hemiTop: 0xa6b2c0, fog: [0.021, 0.07, 0, 0.35], fogCol: 0x9aa1a3, exposure: 1.04, glow: 0.3, disc: 3, cloud: 0xc8cccd, cloudS: 0x858c94, cover: 0.9, soft: 0.7, sat: 0.84, grade: { lift: [0.004, 0.006, 0.008], gamma: [1, 1, 1.02], gain: [0.99, 1, 1.02] } }),
    dawn: hour('dawn', 'court', { sun: [-62, 9], sunCol: 0xffab7c, sunK: 4.4, top: 0x35518a, hor: 0xf2b596, low: 0x6a5560, ground: 0x6a5a58, groundK: 0.7, envK: 0.9, hemi: 0.55, hemiTop: 0x90a0cc, fog: [0.0085, 0.06, 0, 0.6], fogCol: 0xc29c96, exposure: 1.05, glow: 0.8, disc: 14, cloud: 0xffcdb4, cloudS: 0x7f7596, cover: 0.45, stars: 0, moon: null, sat: 1.06, rays: 0.9, grade: { lift: [0.005, 0.002, 0.008], gamma: [1, 1, 1], gain: [1.03, 0.99, 1] } }),
    blue: hour('blue', 'city', { sun: [205, 20], sunCol: 0xa9c4ff, sunK: 1.5, top: 0x27407a, hor: 0x8793bd, low: 0x1c2030, ground: 0x2a2f3c, envK: 1.15, hemi: 0.85, hemiTop: 0x7790cc, fog: [0.0135, 0.05, 0, 0.1], fogCol: 0x5a6a92, exposure: 1.3, cloud: 0x8793b8, cloudS: 0x3b4560, cover: 0.7, sat: 1.02 }),
    storm: hour('storm', 'arena', { sun: [-38, 30], sunCol: 0xc4d4ec, sunK: 2.5, top: 0x1c222c, hor: 0x59636b, low: 0x2f3030, ground: 0x4a4339, groundK: 0.6, envK: 0.95, hemi: 0.75, hemiTop: 0x6c7c94, fog: [0.0095, 0.05, 0, 0.1], fogCol: 0x4c5560, exposure: 1.62, glow: 0.1, disc: 0, cloud: 0x6a737e, cloudS: 0x1b1f27, cover: 0.97, puff: 1.4, soft: 0.5, sat: 0.88, rays: 0, air: [{ kind: 'rain', n: 1.1 }], grade: { lift: [0.003, 0.005, 0.01], gamma: [1, 1, 1.02], gain: [0.98, 1, 1.04] } }),
    burn: hour('burn', 'field', { sun: [84, 6], sunCol: 0xff8a48, sunK: 4.4, top: 0x0e0f1a, hor: 0x6b3a26, low: 0x1c1412, ground: 0x2c211b, groundK: 0.7, envK: 0.75, hemi: 0.6, hemiTop: 0x5a5470, fog: [0.0095, 0.06, 0, 0.55], fogCol: 0x33211f, exposure: 1.3, glow: 0.8, disc: 7, cloud: 0x7a4634, cloudS: 0x15131c, cover: 0.78, puff: 1.2, sat: 0.98, rays: 0.6, air: [{ kind: 'embers', n: 1.4 }, { kind: 'ash', n: 0.8 }], grade: { lift: [0.008, 0.002, 0.003], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.97] } }),
    names: hour('names', 'hall', { vol: [0.0042, 64, 0.8], exposure: 1.16 }),
    after: hour('after', 'hall', { vol: [0.005, 64, 0.8], exposure: 1.42, hemi: 1.15, sunK: 10 }),
    night: () => DW.night.dark(),
  }, Z = () => DW.sound && DW.sound.score;

  // the soft light that a film crew would carry along: colour and strength, only where it is dark
  const KEYS = { court: [1, 0.8, 0.58, 5], city: [0.8, 0.88, 1, 4.5], hall: [1, 0.82, 0.58, 4], bridge: [0.72, 0.82, 1, 4.5] }; T.key = () => { const m = DW.map.id, s = DW.sky.now; return m === 'mute' || m === 'field' || m === 'arena' || s === SKY.dawn() || (m === 'bridge' && s !== SKY.night()) ? null : KEYS[m]; };

  // ---- words on metal ---- letters that begin to glow
  let signs = []; const sign = (text, p, h, w, size = 120) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 256; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${size}px Archivo, sans-serif`; while (size > 20 && g.measureText(text).width > 960) { size -= 4; g.font = `600 ${size}px Archivo, sans-serif`; } g.fillText(text, 512, 132); const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: t }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform float k; void main(){ float a = texture2D(t, v).a; gl_FragColor = vec4(vec3(2.6, 1.55, .62) * a * k, 1.); }' })); m.position.set(...p); m.rotation.y = h; m.renderOrder = 3; m.userData.noMirror = true; DW.gfx.scene.add(m); signs.push(m); return (k) => { m.material.uniforms.k.value = k; };
  };
  DW.on('clear', () => { for (const m of signs) { DW.gfx.scene.remove(m); m.geometry.dispose(); m.material.uniforms.t.value.dispose(); m.material.dispose(); } signs = []; });

  // ---- pictures that are needed again and again ----
  const sunAt = () => ((DW.sky.now && DW.sky.now.sun ? DW.sky.now.sun[0] : 0) * PI) / 180, dir = (a) => [sin(a), 0, cos(a)];
  const row = (S, way, say, o = {}) => { const z = S.size, w = max(1.3, (S.hi - S.lo) / 2 + 0.3), m = (S.lo + S.hi) / 2, a = m - w * way, b = m + w * way, r = 3.2 * z; return { from: [N.spot(S, r, a, 1.25 * z), N.spot(S, 0, a + way * z, 1.36 * z), 34], to: [N.spot(S, r * 0.86, b, 1.42 * z), N.spot(S, 0, b - 0.5 * way * z, 1.38 * z), 33], ease: 0, blur: 0.36, t: 3.6, say, ...o }; }; // along their front row
  const near = (u, say, o = {}) => ({ blur: 0.9, say, ...o, on: { u, a: [0.52, 0.26], r: [1.6, 1.28], y: [-0.1, -0.05], off: [0, -0.07, 0], fov: [33, 30], ...o.on } });
  const low = (u, say, o = {}) => { const on = { u, part: CHE, up: 0.12, a: [0.62, 0.34], r: [2.7, 2.25], y: [-0.82, -0.76], fov: [39, 35], ...o.on }; return { blur: 0.6, say, ...o, on }; };
  const behind = (u, to, say, o = {}) => { const at = (d, s, y) => () => { const h = head(u), t = typeof to === 'function' ? to() : to, a = atan2(t[0] - h[0], t[2] - h[2]), f = dir(a), l = [f[2], 0, -f[0]], z = u.size, p = [h[0] - f[0] * d * z + l[0] * s * z, h[1] + y * z, h[2] - f[2] * d * z + l[2] * s * z]; p[1] = max(p[1], C.floor(p[0], p[2], h[1] + 2) + 0.2); return [p, t, o.fov || 36]; }; return { from: at(2, 0.72, 0.1), to: at(1.62, 0.5, 0.06), blur: 0.5, say, ...o }; }; // over somebody's shoulder
  // where the camera sees somebody who lies there, and sees him still when he stands
  const free = (u, r = 2.5, y = 0.45) => { const c = chest(u), g = C.floor(c[0], c[2], c[1] + 1), q = [c[0], g + 1, c[2]], l = [], s = sunAt(), q9 = [u.q[CHE * 4], u.q[CHE * 4 + 1], u.q[CHE * 4 + 2], u.q[CHE * 4 + 3]], up = atan2(u.p[HEA * 3] - u.p[0], u.p[HEA * 3 + 2] - u.p[2]) + (Q.rot([], q9, [0, 0, 1])[1] > 0 ? PI : 0); /* who lies on the belly gets up towards his head, who lies on the back towards his feet */ for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, p = N.around(q, a, r * u.size, y * u.size); p.cost = 0.3 * (1 + cos(a - s + PI)) * 0.5 + 0.45 * (1 - cos(a - up)) + 0.7 * C.hidden(p, c, u) + 0.5 * C.hidden(p, [c[0], g + 1.7 * u.size, c[2]], u); for (const o of W.units) if (o !== u && o.role && o.role.limp) { const dx = p[0] - c[0], dz = p[2] - c[2], t = clamp(((o.p[0] - c[0]) * dx + (o.p[2] - c[2]) * dz) / (dx * dx + dz * dz), 0, 1.5), d = hypot(o.p[0] - c[0] - dx * t, o.p[2] - c[2] - dz * t) / o.size; if (t > 0.15 && d < 0.9) p.cost += 3 * (1 - d / 1.2); } l.push(p); } return C.best(l, q, u).a; };
  const apart = (u, a) => { const c = u.p; let i = 0; for (const w of W.units) { if (w === u || w.dead || w.gone || !w.cue || w.role.limp) continue; const dx = w.p[0] - c[0], dz = w.p[2] - c[2], d = hypot(dx, dz), f = dx * sin(a) + dz * cos(a), s = Math.abs(dx * cos(a) - dz * sin(a)); if (!(d < 1.5 + 0.5 * w.size || (f > 0 && f < 4.5 * u.size && s < 1.3 * w.size))) continue; const b = a + PI + (i % 2 ? 1 : -1) * (0.35 + 0.42 * Math.floor(i / 2)), r = 2.5 + 0.7 * (i % 3) + w.size - 1, q = [c[0] + sin(b) * r, c[2] + cos(b) * r], t = X.near(q[0], q[1], w.size, q[1] > 0 ? 1 : 0) || q; i++; const h = atan2(c[0] - t[0], c[2] - t[1]); W.place(w, t[0], ground(t[0], t[1]), t[1], h); w.role.face = h; } }; // the others make room, and stand behind him
  const rise = (u, say, o = {}) => { const a = free(u), t0 = o.at || 0.5; return { begin: () => apart(u, a + 0.15), blur: 0.5, t: 6.4, wait: 0.9, say, ...o, on: { u, part: CHE, up: [0, 0.17], abs: true, a: [a, a + 0.3], r: [2.6, 2.4], y: [0.42, 0.12], go: 4.6, fov: [40, 37], ...o.on }, do: [[t0, () => F.join(u, 2.4)], [t0 + 1.7, () => { F.wake(u, 0.1); u.role.face = a + 0.15 + (rand(0, 1) < 0.5 ? -0.3 : 0.3); }], ...(o.do || [])] }; }; // the colour comes back, and he gets up
  // everybody in one picture, where there is room for it
  const group = (list, say, o = {}) => {
    const n = list.length, big = max(...list.map((u) => u.size)), R = (2.5 + 0.48 * n) * big ** 0.6, h0 = o.h === undefined ? sunAt() + 1.15 : o.h, slot = (c, h, i) => { const f = dir(h), k = i - (n - 1) / 2, d = 1.02 * max(1, list[i].size); return [c[0] + f[2] * k * d - f[0] * 0.3 * Math.abs(k), c[2] - f[0] * k * d - f[2] * 0.3 * Math.abs(k)]; };
    let h = h0, c = o.c || [0, 0, -2]; if (!o.c) { let low = 1e9; for (let i = 0; i < 26; i++) for (const e of [0, 0.5, -0.5]) { const r = 1.5 * Math.sqrt(i), a = i * 2.4, q = [cos(a) * r, 0, sin(a) * r - 2], f = dir(h0 + e); let s = 0.05 * r + 0.2 * Math.abs(e); for (let k = 0; k < n; k++) { const p = slot(q, h0 + e, k); if (X.spot(p[0], p[1], list[k].size) === null) s += 1; } for (const d of [0.5, 1]) if (X.spot(q[0] + f[0] * R * d, q[2] + f[2] * R * d, 1) === null) s += 0.8; if (s < low) { low = s; h = h0 + e; c = q; } } }
    const f = dir(h), l = [f[2], 0, -f[0]], place = () => { const rest = W.units.filter((u) => !list.includes(u) && !u.dead && !u.gone && u.cue && u.mode !== 'dead').sort((a, b) => a.size - b.size); rest.forEach((u, i) => { const r = Math.floor(i / 7), k = (i % 7) - 3, d = 2.1 + 1.15 * r + 1.1 * (u.size - 1), s = X.near(c[0] - f[0] * d + l[0] * (k * 1.25 + (r % 2) * 0.6), c[2] - f[2] * d + l[2] * (k * 1.25 + (r % 2) * 0.6), u.size, c[2] - f[2] * d > 0 ? 1 : 0); const ok = s && (s[0] - c[0]) * f[0] + (s[1] - c[2]) * f[2] < -1.2, t = ok ? s : X.near(c[0] + f[0] * (R + 5 + i * 0.4), c[2] + f[2] * (R + 5 + i * 0.4), u.size, c[2] + f[2] * (R + 5) > 0 ? 1 : 0); if (t) W.place(u, t[0], ground(t[0], t[1]), t[1], h); u.role = { face: h, look: o.look || 'eye' }; }); /* the others stand behind them, or behind the camera */ list.forEach((u, i) => { const [x, z] = slot(c, h, i), s = X.spot(x, z, u.size) !== null ? [x, z] : X.near(x, z, u.size, z > 0 ? 1 : 0) || [x, z], a = o.face === undefined ? h : o.face; if (u.mode === 'dead' && !u.dead) F.wake(u, 0); u.stone = 0; if (u.team) { W.defect(u, 0); u.as[1] = 0; } W.place(u, s[0], ground(s[0], s[1]), s[1], a + rand(-0.15, 0.15)); u.role = { face: a, look: o.look || 'eye' }; }); };
    const at = (d, s, y) => { const p = [c[0] + f[0] * d + l[0] * s, 0, c[2] + f[2] * d + l[2] * s]; p[1] = C.floor(p[0], p[2], ground(c[0], c[2]) + 3) + y; return p; }, t = [c[0], ground(c[0], c[2]) + 1.12 * big ** 0.5, c[2]]; return { from: [at(R * 1.12, 1.3, 1.25), t, 40], to: [at(R * 0.94, -0.6, 1.4), t, 39], blur: 0.18, t: 4.4, key: 1.6, say, ...o, begin: () => { place(); if (o.begin) o.begin(); } };
  };
  const over = (say, o = {}) => { const d = W.units.filter((u) => u.dead && !u.gone && u.p[1] > ground(0, 0) - 3), l = d.length ? d : W.units, m = [0, 0, 0]; for (const u of l) for (let i = 0; i < 3; i++) m[i] += u.p[i] / l.length; m[1] = ground(m[0], m[2]); const a = o.a === undefined ? sunAt() + 2.3 : o.a, H = DW.map.def.half || [30, 30], p = (r, y, t) => { const q = N.around(m, a + t, r, y); q[0] = clamp(q[0], 4.8 - H[0], H[0] - 4.8); q[2] = clamp(q[2], 4.8 - H[1], H[1] - 4.8); q[1] = max(q[1], C.floor(q[0], q[2], q[1] + 2) + 0.5); return q; }; return { from: [p(9, 1.3, 0.16), [m[0], m[1] + 0.6, m[2]], 46], to: [p(7.6, 4.4, -0.16), m, 46], t: 5, wait: 0.8, slow: 0.7, say, ...o }; }; // what is left of the battle

  // ---- the beginning ---- the Mute Place
  // puts somebody into the air above a place, already falling
  const fall = (u, x, y, z, v) => { const d = [x - u.p[0], y - u.p[1], z - u.p[2]]; for (let i = 0; i < NB; i++) { const k = i * 3, j = i * 4; P.place(u.bodies[i], [u.p[k] + d[0], u.p[k + 1] + d[1], u.p[k + 2] + d[2]], [u.q[j], u.q[j + 1], u.q[j + 2], u.q[j + 3]]); P.setV(u.bodies[i], 0, v, 0); } DW.ragdoll.read([u]); DW.emit('place', u); u.role.drop = true; };
  T.opening = {
    map: 'mute', cast: ['looper', 'levy', 'archer', 'bruiser', 'knight', 'boneguard', 'northman', 'hoplite', 'branded', 'count'],
    write: (cut) => {
      const L = F.actor('looper', 0, 0.2, 0, 2.6, { y: 1, limp: true }), lie = [['levy', -3.3, 2.5, 1], ['archer', 3.1, 3.3, 4], ['bruiser', -0.9, 5.4, 2.2]].map(([id, x, z, h]) => F.actor(id, 0, x, z, h, { y: 0.9, limp: true, stone: 1 }));
      const line = ['boneguard', 'knight', 'northman', 'count', 'branded', 'hoplite', 'boneguard'].map((id, i) => F.actor(id, 1, (i - 3) * 2.1 + rand(-0.3, 0.3), 25 + rand(-0.4, 0.4), PI, { look: [0, 1, 0] })); F.settle(80); fall(L, 0.2, 17, 0, -1);
      cut({ from: [[2.5, 0.35, -3.9], [0.1, 9, 0.6], 34], t: 5.2, slow: 0.24, fade: [2.6, 0], wait: 1.6, say: 'Every story ends somewhere.', also: () => { const c = chest(L); V.copy(now.to, c); now.focus = V.dist(now.p, c); } });
      cut({ from: [[-3.7, 0.42, -2.2], [0, 1.15, 0.2], 40], to: [[-3.1, 0.38, -1.9], [0, 0.55, 0.2], 36], t: 4.6, wait: 0.5, slow: () => (L.role.drop ? 0.42 : 0.6), say: 'And its hero has to land somewhere.', begin: () => fall(L, 0.2, 7.4, 0, -9) });
      cut({ from: [[-2.6, 1, -6.4], [0.6, 1.7, 6], 46], to: [[-3.4, 6.4, -17], [2.5, 4.6, 40], 47], t: 6.2, wait: 1.2, say: 'This is where.' });
      cut({ on: { u: L, part: CHE, abs: true, a: [3.7, 3.25], r: [2.3, 2.5], y: [0.15, 0.3], up: 0.1, go: 4, fov: [34, 38] }, t: 5.6, say: 'Nobody here has a voice. We lost it with the last page.', do: [[0.7, () => F.wake(L, 0.15)]] });
      cut({ on: { u: L, abs: true, a: [3.0, 3.5], r: [3.6, 3], y: [0.3, 0.05], go: 3.5, fov: 40, off: [0, -0.15, 0] }, t: 6, say: 'Most of us stop moving after a while. Then we turn to stone.', begin: () => { L.role.look = null; L.role.go = [-5.5, 7.1]; L.role.speed = 1.15; L.role.then = (u) => { u.role.face = -0.7; u.role.look = [-6.6, 1.5, 8.4]; }; } });
      cut({ on: { u: L, a: [0.5, 0.12], r: [1.5, 1.02], y: [-0.06, -0.02], go: 9, fov: [34, 30] }, blur: 0.9, say: ['But I have been here before.', 'And every time, you were here too.'], begin: () => { W.place(L, -4.7, W.ground(-4.7, 6.2, 9), 6.2, 2.7); L.role.go = null; L.role.face = 2.7; L.role.look = null; }, do: [[1.5, () => { L.role.look = 'eye'; }]] });
      cut({ on: { u: lie[0], part: CHE, up: 0.04, abs: true, a: [2.5, 2.75], r: [2.9, 2.5], y: [0.75, 0.2], go: 3, fov: [42, 38] }, say: ['You look at one of us, and we get up.', 'I don\'t know why. I stopped asking.'], do: [[1.2, () => { F.stone(lie[0], 0, 1.5); }], [2, () => { F.wake(lie[0], 0.1); lie[0].role.look = 'eye'; }], [3.2, () => { for (const u of lie.slice(1)) { F.stone(u, 0, 1.6); F.wake(u, 0.6); } }]] });
      cut({ from: [[1.4, 0.7, 5.5], [0.3, 3.1, 25], 23], to: [[0.6, 0.8, 7.5], [0, 3.3, 25], 20], ease: 0, blur: 0.4, focus: [0, 3, 25], say: ['Nobody looked at the others.', 'Something heavier found them first.'] });
      cut({ on: { u: line[3], a: [-0.45, -0.25], r: [1.7, 1.35], y: [-0.25, -0.2], fov: [32, 30] }, blur: 0.9, say: 'It wants only one thing: that nobody stands.' });
      cut({ from: [[0.4, 1.5, -6.2], [0.9, 2, 8], 46], to: [[0.9, 3.4, -9.6], [3.4, 9.5, 60], 44], t: 8, wait: 0.6, fade: [0, 1.6], rest: 1.5, say: ['At the end of the ash there is a hall. They say all our names are in it.', 'Walk with me. If it goes wrong, I turn back, and we try again.'], begin: () => { [[L, 0.3, 0], [lie[0], -1.7, -0.5], [lie[1], 2.1, -0.4], [lie[2], -3.4, 0.5]].forEach(([u, x, z], i) => { u.stone = 0; W.place(u, x, W.ground(x, z, 9) || 0, z, 0); u.role = { face: 0, look: [3, 12, 90] }; if (i > 0) return; u.role.go = [0.45, 1.6]; u.role.speed = 0.8; }); for (const u of line) W.remove(u); } });
    },
  };

  // ---- the fire ---- before every new chapter they sit together. One who turned to stone long ago stands beside them
  const FIRE = () => DW.MAPS.mute.fire, SEATS = () => DW.MAPS.mute.seats, STONE = [-30.95, -18.75], stoneMan = 'gunslinger';
  // ids: the first is the Looper's neighbour. The Looper always has the same place
  const around = (ids, stand = []) => { const [fx, fz] = FIRE(), s = SEATS(), L = F.actor('looper', 0, s[4][0], s[4][1], s[4][2], { seat: 1, look: [fx, 0.7, fz] }), order = [1, 2, 0, 3], sit = ids.slice(0, 4).map((id, i) => { const [x, z, a] = s[order[i]]; return F.actor(id, 0, x, z, a, { seat: 1 }); }), up = stand.map((id, i) => { const a = [-1.35, 2.45, -0.8, 1.95, -2.35, 2.9][i], r = 3.5 + 0.5 * (i % 2) + 0.7 * ((DW.UNITS[id].size || 1) - 1), x = fx + sin(a) * r, z = fz + cos(a) * r; return F.actor(id, 0, x, z, atan2(fx - x, fz - z), { look: i % 2 ? null : [fx, 0.5, fz] }); }); return { L, sit, up }; };
  T.around = around; T.STONE = STONE; T.stoneMan = stoneMan;
  const evening = (say, o = {}) => ({ from: [[-36.9, 1.5, -27.4], [-32.8, 0.95, -20], 46], to: [[-34.6, 1.15, -25.6], [-32.9, 0.85, -20], 44], t: 6, fade: [1.4, 0], wait: 1, blur: 0.25, say, ...o });
  T.fires = [null, {
    map: 'mute', sky: dusk, cast: ['looper', 'levy', 'knight', 'branded', 'cleric', 'northman', stoneMan],
    write: (cut) => {
      const { L, sit } = around(['knight', 'levy', 'branded', 'cleric'], ['northman']), G = F.actor(stoneMan, 0, STONE[0], STONE[1], 0.7, { stone: 1, still: true, look: [-24, 2, -8] }), b = sit[2]; b.role.look = [-60, 1.4, -44]; F.settle(90);
      cut(evening('At night we sit down. Nobody needs to. It is what people do in stories.'));
      cut(near(b, 'The one with the big sword keeps looking back at the bridge. I think he remembers a face.', { on: { a: [-0.75, -0.5], r: [1.7, 1.5] }, t: 5 }));
      cut({ ...low(G, 'That one stood here before I came. I talk to him sometimes.', { on: { a: [2.5, 2.2], r: [3, 2.6] }, t: 5 }) });
      cut(near(L, ['I have never fought in here myself. I only turned back.', 'From tomorrow on, I fight too.'], { on: { a: [0.5, 0.2] }, do: [[3.6, () => { L.role.look = 'eye'; }]], fade: [0, 0.8], rest: 1 }));
    },
  }, {
    map: 'mute', sky: dusk, cast: ['looper', 'samurai', 'wanderer', 'branded', 'gladiator', 'onewing', 'yokozuna', 'knight', stoneMan],
    write: (cut) => {
      const { L } = around(['samurai', 'wanderer', 'branded', 'gladiator'], ['onewing', 'yokozuna', 'knight']), G = F.actor(stoneMan, 0, STONE[0], STONE[1], 0.7, { stone: 1, still: true, look: [-24, 2, -8] }); L.role.look = G; F.settle(90);
      cut(evening('More of us tonight.'));
      cut({ on: { u: G, abs: true, a: [3.3, 3.1], r: [1.9, 1.55], y: [-0.08, -0.05], off: [0, -0.05, 0], fov: [34, 30] }, blur: 0.8, t: 6, say: ['Look at him. Yesterday he looked the other way.'], begin: () => { G.role.still = false; G.role.look = [-33, 1.2, -21]; G.role.face = 2.3; } });
      cut(behind(L, () => head(G), 'Stone does not come back, I thought.', { t: 4 }));
      cut(near(L, 'Maybe I was wrong about more than that.', { on: { a: [0.5, 0.2] }, do: [[0.8, () => { L.role.look = 'eye'; }]], fade: [0, 0.8], rest: 1 }));
    },
  }, {
    map: 'mute', sky: dusk, cast: ['looper', 'firstshield', 'weaver', 'branded', 'samurai', 'paragon', 'onewing', 'gargoyle', 'endoskeleton', stoneMan, 'weight'],
    write: (cut) => {
      const { L } = around(['firstshield', 'samurai', 'branded', 'weaver'], ['paragon', 'gargoyle', 'onewing', 'endoskeleton']), s = SEATS()[5], G = F.actor(stoneMan, 0, s[0], s[1], s[2], { seat: 1, look: [FIRE()[0], 0.5, FIRE()[1]] }), B = F.actor('weight', 1, 4, 20, -2.3, { still: true }); F.settle(90);
      cut(evening('I have never seen so many of us at one fire.'));
      cut(near(G, 'He sat down tonight. Just like that.', { on: { a: [-0.6, -0.35] }, t: 4.4, do: [[1.4, () => { G.role.look = L; }]] }));
      cut({ from: [[-31.5, 1.7, -24.5], [4, 6.4, 20], 21], to: [[-31.5, 1.7, -24.5], [3.2, 6.6, 20], 18], ease: 0, blur: 0.2, focus: [4, 6, 20], t: 7, wait: 1, say: ['It knows that we are coming.'], do: [[0.2, () => { B.role.look = L; }], [3.6, () => { B.role.still = false; B.role.look = null; B.role.go = [24, 40]; B.role.speed = 0.9; }]] });
      cut(near(L, ['There is a field between here and the hall.', 'I have never got past it.'], { on: { a: [0.5, 0.18] }, do: [[2.6, () => { L.role.look = 'eye'; }]], fade: [0, 0.9], rest: 1.1 }));
    },
  }];

  // ---- the chapters ----
  T.chapters = [{ name: 'Ash', text: 'The first chapter' }, { name: 'Sand and Paper', text: 'The second chapter' }, { name: 'Rain', text: 'The third chapter' }, { name: 'Names', text: 'The last chapter' }];
  T.first = ['levy', 'archer', 'bruiser']; T.later = [[3, 'looper'], [9, stoneMan]]; // who walks along from the start, and who joins at the fire
  // before(cut, x): x.S their front row, x.L the Looper, x.m two who came along, x.one(id) somebody of the other side
  // after(cut, x): x.up who joins, still lying there, x.L the Looper, x.stay who of ours still stands
  T.battles = [
    {
      name: 'A War Nobody Won', map: 'field', foes: 'risen:11, boneguard:2', budget: 620, start: 'levy:4, archer:2', joins: ['hoplite', 'northman'], lost: ['hoplite', 'northman'], hint: 'They are slow and clumsy. Bruisers break through them while levies keep them busy.',
      before: (cut, x) => {
        cut({ from: [[-11, 0.85, 7.2], [1, 1.5, 9.8], 40], to: [[-9.4, 1.05, 6.6], [1.5, 1.45, 9.8], 38], ease: 0, blur: 0.3, t: 5, fade: [1.2, 0], wait: 1, say: 'This field was the end of a war. Nobody won it.' });
        cut(row(x.S, 1, 'They still stand in line. They don\'t know that it is over.'));
        cut(behind(x.L, [0, 1.1, 9], ['When they fall, it lets go of them.', 'That is all we can do for them.'], { fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('The first time you see them fall, it looks like winning.'));
        cut(rise(x.up[0], ['These two were lying under the grass.', 'They had waited longer than the others.'], { do: [[1.6, () => { F.join(x.up[1], 2.4); }], [3.4, () => F.wake(x.up[1], 0.2)]] }));
        cut(group([x.up[1], x.L, x.up[0]], 'Whoever it lets go of can walk with us.'));
      },
    }, {
      name: 'A Gate Without a King', map: 'field', sky: SKY.grey, foes: 'levy:5, archer:4, knight:4, hoplite:2, cleric', budget: 2150, joins: ['knight', 'cleric', 'mage'], hint: 'The cleric heals them. Send somebody who gets there quickly.',
      before: (cut, x) => {
        cut({ from: [[-7, 0.9, -5], [0, 1.6, 9], 42], to: [[-5.4, 1.15, -2.5], [0.3, 1.6, 9], 40], t: 5.4, fade: [1.2, 0], wait: 1, blur: 0.25, say: 'A garrison. Their king left in the first chapter. They kept the gate.' });
        cut(row(x.S, -1, 'Nobody ever came back to tell them that they can stop.'));
        cut(low(x.one('knight'), ['We have to get past them.', 'I\'m sorry. I always am.'], { fade: [0, 0.6], do: [[0.9, () => F.act(x.one('knight'), 'raise', 0.6)]] }));
      },
      after: (cut, x) => {
        cut(over('He fell with his face to the road. He was still waiting for somebody.'));
        cut(rise(x.up[0], ['Nobody is coming, I told him.', 'But we are going somewhere.']));
        cut(group([x.up[1], x.up[0], x.L, x.up[2]], 'He looked back at the gate once. Then he walked in front.'));
      },
    }, {
      name: 'The Man on the Bridge', map: 'bridge', foes: 'branded, boneguard:6, corsair:2, northman:2', budget: 2300, joins: ['branded', 'corsair'], at: { branded: [0, 8.2] }, back: 2.1, hint: 'Archers and mages help most. When his armor closes, hold out: it eats him too.',
      before: (cut, x) => {
        cut({ from: [[6.5, 2.2, -12], [0, 2.2, 9], 46], to: [[3.6, 1.5, -6], [0, 1.9, 9], 42], t: 5.6, fade: [1.2, 0], wait: 1, blur: 0.2, say: 'He held this bridge for somebody. He forgot who.' });
        cut(low(x.one('branded'), 'He did not forget how.'));
        cut(behind(x.L, () => chest(x.one('branded')), 'The ones behind him wanted to cross once. Now they help him.', { fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('It took all of us.'));
        cut(rise(x.up[0], ['He had put the sword down.', 'Then he picked it up again, on our side.'], { on: { r: [2.9, 2.6] } }));
        cut(group([x.up[1], x.up[0], x.L], 'He still looks back at the other end of the bridge.', { look: [0, 1.2, 40] }));
      },
    }, {
      name: 'Empty Seats', map: 'arena', foes: 'gladiator:3, boxer, nakmuay, grappler, yokozuna, wanderer, hellspear', budget: 2500, joins: ['gladiator', 'boxer', 'nakmuay', 'grappler', 'yokozuna', 'wanderer', 'hellspear'], hint: 'They all fight with their hands up close. Spears, bows and magic reach further.',
      before: (cut, x) => {
        cut({ from: [[10, 2.2, -19], [-2, 4.2, 9], 52], to: [[7, 3.4, -15], [-2, 5.2, 12], 50], t: 5.4, fade: [1.2, 0], wait: 1, say: ['Forty thousand seats.', 'Nobody ever came.'] });
        cut(row(x.S, 1, 'They fought anyway. Every day, as hard as they could.'));
        cut(low(x.one('gladiator'), 'For people like them, an empty seat is worse than a sword.', { fade: [0, 0.6], do: [[0.5, () => { x.one('gladiator').role.look = [0, 14, -30]; F.act(x.one('gladiator'), 'raise', 0.55); }]] }));
      },
      after: (cut, x) => {
        cut(over('You were the first one who watched to the end.'));
        cut(rise(x.up[4], 'He greeted you. Not us.', { on: { r: [3, 2.7] }, t: 7.4, do: [[5.2, () => F.act(x.up[4], 'raise', 0.6)]] }));
        cut(group([x.up[1], x.up[0], x.up[4], x.L, x.up[5], x.up[6]], 'I think they only wanted somebody to sit down and look.'));
      },
    }, {
      name: 'One Page Short', map: 'court', foes: 'samurai:4, shinobi:3, hookcorps, breath, threeblade', budget: 4400, joins: ['samurai', 'shinobi', 'hookcorps', 'breath', 'threeblade'], hint: 'The ones in black jump over your front row. Leave somebody strong at the back.',
      before: (cut, x) => {
        cut({ from: [[2.6, 1.5, -15], [-0.8, 4, 8], 48], to: [[1.2, 1.25, -10.8], [-0.5, 3, 9], 44], t: 5.4, fade: [1.2, 0], wait: 1, blur: 0.2, say: 'Drawn with ink, in a court of paper.' });
        cut(row(x.S, -1, ['They are one page short of an ending.', 'They have read it a thousand times. It always stops here.']));
        cut(low(x.one('shinobi'), 'Watch the ones in black. They never come from the front.', { fade: [0, 0.6], on: { a: [-0.7, -0.4] } }));
      },
      after: (cut, x) => {
        cut(over('They wanted to know how it ends.'));
        cut(rise(x.up[0], 'So do I.'));
        cut(group([x.up[2], x.up[0], x.L, x.up[4], x.up[3]], 'We will have to write that page ourselves.'));
      },
    }, {
      name: 'One Wing', map: 'court', sky: SKY.dawn, foes: 'onewing, mooncutter, shinobi:3', budget: 4700, joins: ['onewing', 'mooncutter'], at: { onewing: [0, 8], mooncutter: [3.6, 11.5] }, back: 2, hint: 'He is fast and he cuts deep. Many bodies keep him busy, one strong one brings him down.',
      before: (cut, x) => {
        const o = x.one('onewing'); cut({ from: [[-4.4, 0.8, -2.6], [0, 1.7, 9], 40], to: [[-3.3, 0.75, 0.6], [0, 1.6, 8.6], 37], t: 5.8, fade: [1.2, 0], wait: 1, blur: 0.4, focus: () => chest(o), begin: () => { W.place(o, o.p[0], ground(o.p[0], o.p[2]), o.p[2], 0.2); o.role = { face: 0.2, look: [3, 9, 40] }; }, say: 'He waited until the others had fallen. He always waits.' });
        cut(low(o, ['His story ended with a question.', 'He has been looking for a worthy answer since.'], { t: 5, on: { abs: true, a: [3.75, 3.45] }, do: [[0.5, () => { o.role = { face: PI, look: null }; }]] }));
        cut(behind(x.L, () => chest(o), 'I have been his answer eleven times. I was not worthy.', { fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('The sun came up. I had never seen that here.'));
        cut(rise(x.up[0], 'He looked at the sky for a long time.', { on: { r: [2.7, 2.5] }, t: 7.2, do: [[3.4, () => { x.up[0].role.look = [x.up[0].p[0] + 12, 16, x.up[0].p[2] + 20]; }]] }));
        cut(group([x.up[1], x.L, x.up[0]], 'Then he stood next to us, as if he had always been there.'));
      },
    }, {
      name: 'Old Orders', map: 'city', foes: 'trooper:3, sapper, ringsoldier, endoskeleton, plasmaknight', budget: 6800, joins: ['trooper', 'sapper', 'ringsoldier', 'endoskeleton', 'plasmaknight'], hint: 'They shoot from far away and win every duel at a distance. Send those who are suddenly close, and shields ahead of them.',
      before: (cut, x) => {
        cut({ from: [[-5, 2.5, -13.5], [0.6, 2.9, 9], 46], to: [[-2.9, 1.7, -7.6], [0.5, 1.8, 9.4], 42], t: 5.4, fade: [1.2, 0], wait: 1, blur: 0.2, say: 'Nobody told the machines that the war was over.' });
        cut(row(x.S, 1, 'Nobody told the soldiers either. That is worse.', { begin: () => { for (const u of x.all) u.role.still = true; }, do: [[2.4, () => { for (const u of x.all) u.role.look = 'eye'; }]] }));
        cut(low(x.one('endoskeleton'), 'They see us. Stay behind something.', { fade: [0, 0.6], begin: () => { for (const u of x.all) u.role.look = x.L; } }));
      },
      after: (cut, x) => {
        cut(over('I asked them who they had been fighting.'));
        cut(rise(x.up[0], 'None of them knew.', { t: 6 }));
        cut(group([x.up[3], x.up[0], x.L, x.up[2], x.up[4]], 'They walk in step. Maybe they will lose that too, some day.'));
      },
    }, {
      name: 'Nobody Left to Save', map: 'city', sky: SKY.blue, foes: 'weaver, redline, gargoyle, widower, jadewarden, firstshield', budget: 7900, joins: ['weaver', 'redline', 'gargoyle', 'widower', 'jadewarden', 'firstshield'], hint: 'Six heroes, each one strong alone. Bring down one after the other.',
      before: (cut, x) => {
        cut({ from: [[5.5, 0.8, -8], [0, 2.2, 9], 44], to: [[3.6, 0.95, -3.4], [0, 1.9, 9], 42], t: 5.2, fade: [1.2, 0], wait: 1, blur: 0.25, say: 'They save people. That is all they are.' });
        cut(row(x.S, -1, 'There is nobody left here to save. It broke them.'));
        cut(low(x.one('firstshield'), 'He still holds the shield in front of an empty street.', { fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('We stood there, and nobody knew what to say. We can\'t say anything anyway.'));
        cut(rise(x.up[5], ['You gave them somebody to save.', 'Us.']));
        cut(group([x.up[1], x.up[0], x.up[5], x.L, x.up[2], x.up[4], x.up[3]], 'He put his shield in front of the smallest of us.'));
      },
    }, {
      name: 'The Best of Us', map: 'arena', sky: SKY.storm, foes: 'paragon, fury, stormking', budget: 8200, joins: ['paragon', 'fury', 'stormking'], at: { paragon: [0, 8.6], fury: [-5, 11.4], stormking: [5, 11.4] }, hint: 'Three against many. Whoever can hold, freeze or bind one of them wins time for the rest.',
      before: (cut, x) => {
        const p = x.one('paragon'); cut({ from: [[-9, 1.2, -9], [0, 3, 10], 48], to: [[-6, 1.1, -4], [0, 2.4, 10], 44], t: 5.4, fade: [1.2, 0], wait: 1, blur: 0.2, say: 'I have lost here more often than anywhere else.' });
        cut(low(p, 'He is the best of us. So it holds him the tightest.', { on: { r: [3, 2.5] } }));
        cut(near(x.L, ['When he gave up, I gave up too.', 'It took me four hundred turns to come back here.'], { on: { a: [-0.5, -0.22] }, do: [[3.4, () => { x.L.role.look = 'eye'; }]], fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('He asked me something with his hands.'));
        cut(rise(x.up[0], ['I think it was: is there still time?', 'I said: that is the only thing I have.'], { on: { r: [2.9, 2.6] } }));
        cut(group([x.up[1], x.up[0], x.L, x.up[2]], 'The rain stopped when he stood up. Maybe that was only the weather.', { begin: () => { DW.fx.weather(null, 0); } }));
      },
    }, {
      name: 'Somebody Has to Be the Monster', map: 'bridge', sky: SKY.night, foes: 'count, werewolf:2, tallman, reaper, gravecaller, drowned', budget: 10000, joins: ['count', 'werewolf', 'tallman', 'reaper', 'gravecaller', 'drowned'], hint: 'The gravecaller raises the dead. Bring that one down first.',
      before: (cut, x) => {
        cut({ from: [[-6, 2, -10.5], [0, 2, 9], 46], to: [[-3.4, 1.2, -4.5], [0, 1.8, 9], 42], t: 5.6, fade: [1.2, 0], wait: 1, blur: 0.25, say: 'Somebody has to be the monster. They were good at it.' });
        cut(row(x.S, 1, 'They were always beaten in the end. That was their whole part.'));
        cut(low(x.one('reaper'), ['Even they are afraid of something.', 'It stands at the end of this road.'], { fade: [0, 0.6], on: { r: [3, 2.5] } }));
      },
      after: (cut, x) => {
        cut(over('Nobody ever asked a monster to stay until the end.'));
        cut(rise(x.up[1], 'You just did.', { on: { r: [2.9, 2.6] } }));
        cut(group([x.up[0], x.up[1], x.L, x.up[5], x.up[3]], 'They are careful with us. As if we could break.'));
      },
    }, {
      name: 'The First Field Again', map: 'field', sky: SKY.burn, foes: 'kaiju, pitlord, risen:11, boneguard:2', budget: 10200, joins: ['kaiju', 'pitlord'], at: { kaiju: [3.5, 17], pitlord: [-4.5, 10.5] }, hint: 'The big one is slow to turn. Flyers and archers reach its head, and it breaks like everybody else.',
      before: (cut, x) => {
        const k = x.one('kaiju'); cut({ from: [[-12, 0.9, -6], [1, 3.4, 14], 50], to: [[-9, 1, -3.4], [1.6, 4, 14], 48], t: 5.4, fade: [1.2, 0], wait: 1, blur: 0.15, say: 'We are back on the first field. Every road to the hall goes through it.' });
        cut(low(k, 'This is where it always ends.', { on: { r: [2.5, 2.3], a: [0.5, 0.3], y: [-0.72, -0.7] }, do: [[0.7, () => F.act(k, 'roar', 0.5)]] }));
        cut(behind(x.L, () => chest(k), ['I have never got past it.', 'Not once.'], { fade: [0, 0.6] }));
      },
      after: (cut, x) => {
        cut(over('I waited for the moment when I have to turn back.'));
        cut(near(x.L, ['It did not come.', 'I don\'t know what happens next. I have never been here before.'], { on: { a: [0.5, 0.2] }, begin: () => { x.L.role.look = null; }, do: [[3, () => { x.L.role.look = 'eye'; }]] }));
        const k = x.up[0], a = free(k); cut(rise(x.up[1], 'Even those two got up.', { on: { r: [2.9, 2.7] }, do: [[1.1, () => F.join(k, 2.4)], [2.8, () => { F.wake(k, 0.1); k.role.face = a + 0.3; }]] }));
        cut(low(k, 'Now there is only the hall.', { on: { abs: true, a: [a, a + 0.22], r: [2.5, 2.3], y: [-0.72, -0.7] }, t: 4.8, fade: [0, 0.6], do: [[1.6, () => F.act(k, 'roar', 0.5)]] }));
      },
    }, {
      name: 'The Weight', map: 'hall', sky: SKY.names, foes: 'weight', budget: 12500, joins: [], at: { weight: [0, 15] }, last: true, hint: 'It calls down stones and raises those who fall. Nobody can stop it alone, and it can be hurt from every side.',
      before: (cut, x) => {
        const B = x.one('weight'), S = (z) => [9.02, 1.9, z]; cut({ from: [[-3.4, 1.5, -25], [0.6, 7.5, 16], 56], to: [[-2, 2.6, -19], [0.4, 6.4, 16], 52], t: 6, fade: [1.4, 0], wait: 1.2, say: 'I told you that all our names are in this hall.' });
        cut({ from: [[6.9, 0.95, -9.3], [8.6, 0.72, -8], 38], to: [[6.2, 1.5, -6.6], [9, 1.7, -8], 42], t: 4.4, wait: 0.5, blur: 0.4, fix: true, focus: [8.5, 0.72, -8], say: 'Look at the plates.' }); void S;
        cut(low(B, ['It ate them. All of them.', 'This is what names weigh.'], { on: { r: [2.6, 2.3], a: [0.45, 0.25], y: [-0.74, -0.72] }, do: [[1.4, () => F.act(B, 'roar', 0.4)]] }));
        cut(near(x.L, 'This time I will not turn back.', { on: { a: [-0.45, -0.2] }, do: [[0.9, () => { x.L.role.look = 'eye'; }]], fade: [0, 0.7], rest: 0.8 }));
      },
      // ---- the ending ---- what it carried comes back
      cast: (few) => ['samurai', 'knight', 'hoplite', 'levy', 'branded', T.stoneMan, 'zenkai', 'mirrormage', 'onemanarmy', 'foxvessel', 'silverhunter', 'assembled', ...(few ? [] : ['alchemist', 'ironbaron', 'hellwalker', 'stormheir', 'notary', 'lodestone', 'standstill', 'feral', 'apeking', 'kaiju', 'paragon', 'onewing', 'count', 'wanderer'])],
      after: (cut, x) => {
        const few = DW.store.cap() < 60, all = T.battles[11].cast(few), L = x.L, fx = DW.fx, M = DW.map, K = DW.breaks, n = DW.store.story.loops, B = x.dead || (() => { const u = F.actor('weight', 1, 0, 8, PI, { y: 1.5, limp: true }); F.settle(90); return u; })();
        for (const u of x.stay) { const a = atan2(B.p[0] - u.p[0], B.p[2] - u.p[2]); u.role.look = B; u.role.face = a; } { const c = chest(B), q = X.near(c[0] * 0.5, c[2] - 3.6, 1, c[2] - 3.6 > 0 ? 1 : 0) || [0, -2]; W.place(L, q[0], ground(q[0], q[1]), q[1], atan2(c[0] - q[0], c[2] - q[1])); L.role = { face: atan2(c[0] - q[0], c[2] - q[1]), look: B }; }
        // gold dust that rises out of somebody
        const gold = [2.9, 1.75, 0.62], dim = [1.5, 0.62, 0.16], rising = (u, rate, dt) => { for (let i = fx.rate(rate, dt); i > 0; i--) { const b = Math.floor(Math.random() * NB), k = b * 3, r = 0.16 * u.size; const s = 0.5 + 0.1 * u.size, big = Math.random() < 0.12; fx.emit(u.p[k] + rand(-r, r), u.p[k + 1] + rand(-r, r), u.p[k + 2] + rand(-r, r), rand(-0.35, 0.35), rand(0.7, 3.2), rand(-0.35, 0.35), rand(3.5, 7.5), (big ? rand(0.3, 0.55) : rand(0.08, 0.2)) * s, 0.03, fx.id.glow + 1024 + 256, big ? dim : gold, dim, 0, 0.3, -0.5); } };
        const a0 = free(B, 1.5, 0.3), c0 = chest(B), spot = C.best([0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1].map((d) => { const p = N.around(c0, a0 + d, 9.4, 0); p[0] = clamp(p[0], -6.6, 6.6); p[2] = clamp(p[2], -26, 24); p[1] = C.floor(p[0], p[2], 2) + 0.9; p.cost = max(0, 7.5 - hypot(p[0] - c0[0], p[2] - c0[2])); return p; }), [c0[0], c0[1] + 2, c0[2]], B); let ash = 0;
        cut({ on: { u: B, part: CHE, abs: true, a: [a0, a0 + 0.22], r: [1.75, 1.5], y: [0.34, 0.2], go: 3, fov: [48, 44] }, t: 6, fade: [1.8, 0], wait: 1.6, blur: 0.3, say: 'It was never evil.', do: [[2, () => F.stone(B, 1, 2.6)]] });
        cut({ from: [spot, [c0[0], c0[1] + 1.1, c0[2]], 48], to: [[spot[0], spot[1] + 0.7, spot[2]], [c0[0] * 0.9, c0[1] + 5.6, c0[2]], 56], fix: true, t: 8.4, wait: 1.4, blur: 0.15, say: 'It was only heavy.', begin: () => { B.stone = 1; F.tween(5.2, (k) => { B.vanish = min(0.999, k); ash = k > 0 && k < 0.97 ? 1 : 0; }); W.fx('crumble', { p: c0, r: 3, stuff: 'stone', kg: 4000 }); }, also: (k, age, dt) => { if (dt && ash) rising(B, 520, dt); fx.lamp([c0[0], c0[1] + 1.6 + 1.3 * age, c0[2]], gold, 34 * smooth(0, 1.5, age) * (1 - 0.6 * smooth(5.5, 8.4, age)), 20); }, end: () => { B.vanish = 0.999; } });
        // ---- the hall is whole again, and under the stone are people
        const at = [], who = { '-1': ['knight', all[6], 'assembled', 'knight', 'mirrormage', few ? 'levy' : 'ironbaron', 'knight'], 1: ['onemanarmy', 'hoplite', 'samurai', few ? 'silverhunter' : 'alchemist', 'hoplite', 'samurai', 'foxvessel'] }, free2 = [], lit = [], ready = (id) => DW.tailor.ready.has(DW.tailor.look(id));
        const open = (e, fast) => { const p = e.p; if (e.u) return e.u; K.shed(p.figure, [p.at[0], 2.4, p.at[2]]); const u = F.actor(ready(e.id) ? e.id : 'levy', 0, p.at[0], p.at[2], e.h, { y: 1.26, stone: 1, empty: e.hero }); e.u = u; F.stone(u, 0, fast ? 1.1 : 2.1); free2.push(u); W.fx('crumble', { p: [p.at[0], 2.3, p.at[2]], r: 0.7, stuff: 'stone', kg: 300 }); u.role.look = [0, 1.4, p.at[2] * 0.6]; return u; };
        const write = (e, text, t = 1.4) => { const s = Math.sign(e.p.at[0]), put = sign(text, [s * 8.3, 0.775, e.p.at[2]], -s * PI / 2, 0.78, 118); F.tween(t, (k) => { put(k * (1 + 0.5 * sin(k * PI))); }); lit.push(e); }, shine = () => { for (const e of lit) fx.lamp([e.p.at[0] - Math.sign(e.p.at[0]) * 1.1, 0.95, e.p.at[2]], gold, 1.5, 4); };
        const crowd = []; let hero = null;
        const whole = () => {
          const shown = new Set([...who[-1], ...who[1]].filter((id) => !['knight', 'samurai', 'hoplite', 'levy'].includes(id))), fallen = W.units.filter((u) => u.dead && !u.gone), names = fallen.filter((u) => u.as[1] === 0 && u.as[0] !== 'raised' && u !== B).map((u) => u.as[0]); for (const u of fallen) W.remove(u); fx.wipe(); fx.clear(); K.heal(); M.mood(SKY.after()); const room = (few ? 26 : 46) - x.stay.length - 15, l = [...names, ...all.filter((id) => !shown.has(id) && !names.includes(id) && !x.stay.some((u) => u.def.id === id)), 'levy', 'archer', 'bruiser'].filter((id, i, a) => ready(id) && (names.includes(id) || a.indexOf(id) === i)).slice(0, max(0, room));
          for (const u of x.stay) { if (u.mode === 'dead') F.wake(u, 0); crowd.push(u); } for (const id of l) crowd.push(F.actor(id, 0, 0, -3, 0)); crowd.sort((a, b) => a.size - b.size); crowd.forEach((u, i) => { const big = u.size > 1.5, r = Math.floor(i / 5), k = (i % 5) - 2, z0 = big ? 13 + 1.4 * u.size : 9 - r * 2, s = X.near(big ? (i % 2 ? 1 : -1) * (4.6 + 0.2 * u.size) : k * 1.15 + (r % 2) * 0.5, z0, u.size, z0 > 0 ? 1 : 0) || [k * 1.2, z0]; W.place(u, s[0], ground(s[0], s[1]), s[1], 0); u.role = { face: 0, look: null }; });
          for (const p of K.props) if (p.figure && Math.abs(Math.abs(p.at[0]) - 9.02) < 0.1) { const s = Math.sign(p.at[0]), i = Math.round((p.at[2] + 24) / 8), e = { p, h: -s * PI / 2, id: who[s][i], hero: s > 0 && i === 2 }; at.push(e); if (e.hero) hero = e; } at.sort((a, b) => a.p.at[2] - b.p.at[2]); W.place(L, 0.6, 0, 20, 0); L.role = { face: 0, look: [0, 4.5, 31] }; void X;
        };
        const name = (e) => DW.UNITS[e.id].name, hands = (u) => { const a = C.at(u, DW.body.LAL, -0.2, []), b = C.at(u, DW.body.LAR, -0.2, []); return V.lerp([], a, b, 0.5); };
        cut({ from: [[6.9, 0.95, -9.3], [8.6, 0.72, -8], 38], to: [[6.5, 1.02, -8.8], [8.6, 0.8, -8], 32], t: 5.4, wait: 0.5, blur: 0.4, fix: true, focus: [8.4, 0.77, -8], say: 'Look at the plates.', begin: whole, do: [[1.5, () => write(hero, name(hero), 1.8)]], also: shine });
        cut({ from: [[6.1, 1.95, -9.9], [8.9, 2.55, -8], 40], to: [[6.5, 2.2, -9.3], [8.9, 2.62, -8], 34], t: 8.2, wait: 1.5, blur: 0.5, fix: true, focus: () => [9, 2.5, -8], say: 'Everything it had carried came back.', do: [[0.9, () => open(hero)], [3, () => { hero.u.role.look = hands; F.act(hero.u, 'behold', 0.9); }], [6.6, () => { hero.u.role.look = [2, 4.5, 30]; }]], also: (k, age, dt) => { shine(); if (dt && hero.u && age < 4) rising(hero.u, 26, dt); fx.lamp([6.9, 3.5, -9.6], [1, 0.8, 0.55], 5, 7); } });
        const wake = (s, z, t) => [t, () => { const e = at.find((q) => q.p.at[0] * s > 0 && Math.abs(q.p.at[2] - z) < 1); if (!e) return; if (!lit.includes(e)) write(e, name(e), 0.8); open(e, true); }];
        cut({ from: [[-5.9, 1.7, -28.6], [-9.3, 2, -23.4], 47], to: [[-5.9, 1.9, 3], [-9.3, 2.15, 8.2], 47], t: 8.6, wait: 2.2, ease: 0, blur: 0.2, fix: true, say: 'One after the other.', begin: () => { if (Z()) Z().fixed = 0.7; }, do: [-24, -16, -8, 0, 8, 16, 24].map((z, i) => wake(-1, z, 0.25 + i * 1.32)), also: shine });
        cut({ from: [[1.6, 10.5, 27.5], [1.2, 1.2, 2], 46], to: [[1.1, 5.4, 24.4], [1, 1.5, 1], 43], t: 7.4, wait: 1.6, blur: 0.1, fix: true, say: 'Even the ones I had forgotten.', begin: () => { let i = 0; for (const u of crowd) if (u.size > 1.5) { const s = X.near((i++ % 2 ? 1 : -1) * 4.2, -18, u.size, 0); if (s) W.place(u, s[0], ground(s[0], s[1]), s[1], 0); } }, do: [-24, -16, 0, 8, 16, 24].map((z, i) => wake(1, z, 0.5 + i * 0.55)), also: shine });
        cut({ from: [[2.3, 0.75, 17.1], [0.5, 3.9, 27.5], 52], to: [[1.9, 0.9, 17.6], [0.45, 3.6, 27.5], 48], t: 6, blur: 0.15, fix: true, focus: [0.6, 1.4, 20], say: ['I could turn back now.', 'I could see them all again, from the first day.'] });
        cut(near(L, [n ? `I turned back ${DW.campaign.times(n)}. Each time you were here.` : 'I never had to turn back. Not once.', 'This time I stay.'], { on: { a: [0.5, 0.16] }, begin: () => { L.role.look = null; }, do: [[2.4, () => { L.role.look = 'eye'; }]] }));
        let last = null; cut({ from: [[1.5, 1.15, 23.4], [0.1, 1.36, 27.6], 36], to: [[0.5, 1.22, 24.6], [0, 1.33, 27.6], 32], t: 10.4, wait: 0.9, blur: 0.25, fix: true, focus: [0, 1.3, 27.6], begin: () => { W.place(L, -4.6, 0, 21, 0.3); L.role = { face: 0.5, look: [0, 1.6, 27] }; last = sign('The one who looked', [0, 1.3, 27.575], PI, 2.72, 118); }, say: ['One plate was still empty.', 'We never knew your name. So we wrote down what you did.'], do: [[3.1, () => F.tween(2.6, (k) => last(1.1 * k))]], also: () => { shine(); } });
        // ---- you stand on the plinth, and all of them look up at you
        const stand = () => {
          for (const e of at) { const u = open(e, true); u.stone = 0; u.away = [0, 0]; } const l = [...crowd, ...free2].filter((u) => !u.gone).sort((a, b) => (a.size > 1.5 ? a.size : 0) - (b.size > 1.5 ? b.size : 0) || b.def.cost - a.def.cost + rand(-900, 900)); let i = 0, z = 21.3, w = 0; W.place(L, 0, 0, 23, 0); L.role = { face: 0, look: 'eye' };
          while (i < l.length) { const s = l[i].size, big = s > 1.5, m = big ? 2 : w % 2 ? 6 : 7, step = big ? 2.3 * s : 1.28 * max(1, s); for (let k = 0; k < m && i < l.length; k++, i++) { const u = l[i], q = X.near((k - (m - 1) / 2) * step * (big ? 1.3 : 1) + rand(-0.15, 0.15), z + rand(-0.2, 0.2) - (big ? s : 0), u.size, z > 1.4 ? 1 : 0) || [0, 4]; if (u.mode === 'dead') F.wake(u, 0); W.place(u, q[0], ground(q[0], q[1]), q[1], atan2(-q[0], 30 - q[1])); u.role = { face: atan2(-q[0], 30 - q[1]), look: 'eye' }; } z -= big ? 2.2 * s : 1.75; w++; }
          F.settle(30);
        };
        cut({ from: [[0, 2.72, 30.4], [0, 1.9, 23], 48], to: [[0, 3.75, 29.2], [0, 1.55, 17], 52], t: 11.5, wait: 2.2, blur: 0.12, fix: true, fade: [0.9, 2.6], rest: 3.4, begin: () => { stand(); if (Z()) Z().fixed = 0.85; }, say: ['Every legend falls.', 'But somebody saw them stand.'], do: [[5.6, () => { for (const u of W.units) if (!u.dead && u.cue) DW.fx.later.push([DW.fx.now + rand(0, 1.1), () => F.act(u, 'raise', rand(0.45, 0.6))]); }]] });
      },
    }];

})();
