// The Mute Place: a grey plain of ash where everyone lands whose story is over. Only for the story, so it is not in the list of places.
// Two stages: the open plain around the middle, and a fire behind a dune at FIRE.
'use strict';
(() => {
  const DW = globalThis.DW, { shape: S, rand, pick, chance, lerp, clamp, noise2, fbm2, Q, V, smooth } = DW, { sin, cos, abs, PI, max, min, hypot } = Math, TAU = PI * 2;
  const FIRE = [-33, -21], LOGS = [[-35.75, -21.5], [-30.25, -21.7], [-33.7, -18.25]].map(([x, z]) => [x, z, Math.atan2(FIRE[0] - x, FIRE[1] - z)]), dune = (x, z) => { const d = min(hypot(x, z) / 1.15, hypot(x - FIRE[0], z - FIRE[1]) * 1.9), k = smooth(8, 26, d); return k * (fbm2(x * 0.03 + 7, z * 0.03 + 3, 3) * 7.5 - 2.1) + 0.1 * (noise2(x * 0.35, z * 0.5 + 4) - 0.5) + smooth(60, 300, hypot(x, z)) * 7 * fbm2(x * 0.008, z * 0.008 + 9, 2); };
  const WHO = ['knight', 'samurai', 'paragon', 'stormking', 'hoplite', 'firstshield'];
  DW.addMap('mute', {
    name: 'The Mute Place', text: 'Where everyone lands whose story is over.', hidden: true, seed: 61, half: [66, 66], grid: [64, 64], zone: [9, 6, 22], cam: 64, top: 36, border: false, h: dune, sunR: 50, wind: [0.5, -1, 0.3, 1], floor: 'sand', music: 'story', low: 0, needs: WHO, fire: FIRE, seats: LOGS.flatMap(([x, z, a]) => [-0.56, 0.56].map((d) => [x + cos(a) * d, z - sin(a) * d, a])), // six places to sit around the fire
    sound: { room: { t: 2.6, wet: 0.2, hi: 0.18, slap: [[0.3, 0.3]] }, air: { wind: [260, 0.07, 0.12], hum: 0.02 } }, view: [[-7, 2.4, -14], [1, 2, 6]], dust: [0.5, 0.48, 0.46], rock: [0.42, 0.41, 0.4],
    sky: { sun: [22, 19], sunCol: 0xf3e6d2, sunK: 3.1, top: 0x5f646c, hor: 0xbcb4a8, low: 0x8b857d, ground: 0x7b766f, groundK: 0.7, envK: 0.75, hemi: 0.72, hemiTop: 0x9aa2b0, fog: [0.0165, 0.05, 0, 0.5], fogCol: 0x98938c, exposure: 1.06, glow: 0.9, disc: 14, cloud: 0xd8cfc2, cloudS: 0x7c7a7a, cover: 0.82, puff: 0.5, soft: 0.7, curve: 0.6, sat: 0.96, rays: 0.8, grade: { lift: [0.004, 0.004, 0.006], gamma: [1, 1, 1], gain: [1, 0.99, 0.97] } },
    weather: [{ kind: 'ash', n: 1.3 }],
    build(k) {
      const { L, P } = k, ash = { tex: 'plain', a: 0x9b958d, b: 0x5d5953, r: 0.95, cover: 0.9, size: 2 }, raw = { tex: 'rubble', a: 0x8d8880, b: 0x4f4b46 }; k.K.cover(0x8f8a84, 1, 0.3, 0.75, 1);
      k.ground({ cell: 1, area: 132, layers: [{ tex: 'sand', a: 0xa29c93, b: 0x6d6862, r: 1 }, { tex: 'dirt', a: 0x7d7771, b: 0x43403c, r: 1 }, { tex: 'gravel', a: 0x8f8981, b: 0x4b4844, r: 1 }, { tex: 'dirt', a: 0x2c2826, b: 0x0f0d0c, r: 1 }],
        mix: (g) => { const spot = (x, z, r, c, a) => { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); }; for (let i = 0; i < 90; i++) spot(rand(-62, 62), rand(-62, 62), rand(1, 7), chance(0.5) ? '255,0,0' : '0,255,0', rand(0.15, 0.6)); spot(FIRE[0], FIRE[1], 2.3, '0,0,255', 1); } });
      // ---- those who were forgotten ---- sunk to the knee, to the chest, or only a hand is left
      const cut = new Map(), figure = (id, fine) => { const key = id + fine; if (!cut.has(key)) { const q = P.pose(id); if (!q) return null; const g = new S.Geo(Array.from(q.p), Array.from(fine > 2 ? q.i : q.far), Array.from(q.n)); cut.set(key, fine > 1 ? g : S.coarse(g, fine ? 0.058 : 0.105).finish(60)); } return cut.get(key).clone(); };
      const body = (id, x, z, ry, size, sink, tilt, fine) => { const g = figure(id, fine); if (!g) return; const t = Q.mul([], Q.axis([], cos(tilt[1]), 0, sin(tilt[1]), tilt[0]), Q.yaw([], ry)); k.add(g, { ...ash, shift: rand(9) }, { p: [x, dune(x, z) - sink * size, z], q: t, s: size }); };
      const clear = (x, z) => hypot(x, z) < 7.5 || (abs(x - z * 0.1) < 3.4 && z < 6 && z > -22) || hypot(x - FIRE[0], z - FIRE[1]) < 4.6; let n = 0; const many = DW.gfx.q.detail ? 120 : 60;
      for (let i = 0; i < 900 && n < many; i++) { const a = rand(TAU), r = 8 + 52 * rand(1) ** 0.62, x = sin(a) * r, z = cos(a) * r; if (clear(x, z)) continue; const sink = pick([0.05, 0.35, 0.5, 0.9, 1.15, 1.4]); body(pick(WHO), x, z, rand(TAU), rand(0.95, 1.35), sink, [rand(0.05, 0.42), rand(TAU)], r < 13 ? 2 : r < 24 ? 1 : 0); n++; }
      // some who stand close to the two stages, so that the camera finds them
      for (const [id, x, z, ry, s, sink, a, b] of [['knight', 5.4, 9.6, 3.5, 1.15, 0.3, 0.12, 1], ['samurai', -6.6, 8.4, 2.7, 1.1, 0.52, 0.2, 4], ['hoplite', 9.4, 3.2, 4.4, 1.2, 0.06, 0.1, 2.4], ['firstshield', -9, 1.4, 1.5, 1.1, 0.95, 0.25, 0.6], ['knight', -28, -16.6, 3.9, 1.1, 0.4, 0.15, 2], ['samurai', -38.4, -15.2, 2.5, 1.15, 0.62, 0.2, 5]]) body(id, x, z, ry, s, sink, [a, b], 3);
      // and three who were so great that their heads still look over the dunes
      for (const [id, x, z, ry, s, sink, a, b] of [['knight', 30, 46, 3.6, 15, 0.62, 0.16, 1.2], ['stormking', -26, 52, 2.8, 19, 0.98, 0.22, 4.4], ['hoplite', -58, 8, 1.7, 17, 0.8, 0.28, 2.6]]) body(id, x, z, ry, s, sink, [a, b], 2);
      for (let i = 0; i < 26; i++) { const a = rand(TAU), r = rand(7, 44), x = sin(a) * r, z = cos(a) * r; if (clear(x, z)) continue; if (chance(0.5)) k.rock([x, dune(x, z) - 0.1, z], rand(0.25, 0.9), { ...raw, cover: 0.9 }); else k.debris(x, z, rand(0.8, 2), 10, raw, { s: 0.13 }); }
      // ---- what is left of their places ---- a gate, a road sign without words, a broken column
      const col = { tex: 'plain', a: 0xa09a90, b: 0x66615a, r: 0.95, cover: 0.9 }; for (const [x, z, h, t] of [[14, 19, 4.2, 0.1], [17.6, 20.4, 2.6, 0.34], [-16, 24, 5.1, 0.2], [24, -9, 3.4, 0.16]]) { k.add(S.cyl(0.52, 0.46, h, 20, 0.03), { ...col, crease: 45 }, { p: [x, dune(x, z) - 0.5, z], q: Q.axis([], cos(x), 0, sin(x), t) }); }
      // the hall at the end of the ash, far away in the fog: two towers and one window that still has light
      const far = { tex: 'plain', a: 0x6c6a6a, b: 0x565454, r: 1, cover: 0, dry: true }, home = [7, 0, 232], turn = Q.yaw([], 0.05), there = (g, x, y, z, look = far) => { const o = Q.rot([], turn, [x, y, z]); k.add(g, look, { p: [home[0] + o[0], o[1], home[2] + o[2]], q: turn }); };
      there(S.box(25, 52, 66), 0, 16, 34); there(S.prism([[-14.5, 0], [14.5, 0], [0, 19]], 64), 0, 42, 34); for (const s of [-1, 1]) { there(S.box(12, 78, 12), s * 17, 24, 3); there(S.spike(9, 33, 0, 4).ry(PI / 4), s * 17, 63, 3); for (const t of [-1, 1]) { there(S.spike(1.6, 8, 0, 4).ry(PI / 4), s * 17 + t * 5.2, 63, -2.4); } for (let i = 0; i < 4; i++) there(S.box(5, 30, 2.4), s * 15.5, 4, 14 + i * 14); }
      there(S.cyl(5.4, 5.4, 0.6, 32).rx(-PI / 2), 0, 33, 0.4, { tex: 'plain', a: 0xffe9c0, b: 0xffe9c0, e: 26, cover: 0, dry: true });
      // ---- the fire ---- burned wood in a ring of stones
      const fy = dune(FIRE[0], FIRE[1]), coal = { tex: 'bark', a: 0x2a211b, b: 0x0c0907, r: 1, cover: 0 }; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rand(-0.1, 0.1), x = FIRE[0] + sin(a) * 0.82, z = FIRE[1] + cos(a) * 0.82; k.add(k.stone(rand(0.15, 0.22), [1, 0.7, 0.9], 0.25, 10), { ...raw, tex: 'plain', cover: 0.3 }, { p: [x, dune(x, z) + 0.06, z], q: Q.yaw([], rand(TAU)) }); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; k.add(S.cyl(0.055, 0.04, 0.95, 8, 0.01), { ...coal, shift: i }, { p: [FIRE[0] + sin(a) * 0.5, fy + 0.02, FIRE[1] + cos(a) * 0.5], q: Q.mul([], Q.yaw([], a + PI), Q.axis([], 1, 0, 0, 0.92)) }); }
      k.fire([FIRE[0], fy + 0.12, FIRE[1]], { r: 0.42, k: 30, reach: 15, smoke: 0.7 });
      for (const [x, z, a] of LOGS) k.add(S.cyl(0.24, 0.2, 2.2, 14, 0.02).move(0, -1.1, 0), { tex: 'bark', a: 0x6b6259, b: 0x38322d, cover: 0.5, crease: 50 }, { p: [x, dune(x, z) + 0.17, z], q: Q.mul([], Q.yaw([], a + PI / 2), Q.axis([], 1, 0, 0, PI / 2)) });
      void V; void lerp; void clamp; void max; void L;
    },
  });
})();
