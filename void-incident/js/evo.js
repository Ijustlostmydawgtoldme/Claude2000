// Adaptation: whatever destroys you teaches your body an answer. Three steps per cause, and every step shows on your face.
'use strict';
(() => {
  const VI = window.VI, I = VI.ink, S = VI.save, { sin, cos, PI } = Math;
  VI.FAM = {
    blood: { by: 'BLOOD', name: 'GILLS', txt: ['You can breathe in blood. Standing in it does nothing to you anymore.', 'Small drops bounce off your skin. Only the big ones still count.', 'You started to like the taste. Standing in blood heals you.'] },
    hands: { by: 'HIS HANDS', name: 'SLIPPERY SKIN', txt: ['The first hand that grabs you in every attack slides right off.', 'The first two hands slide off.', 'The first three hands slide off. He hates touching you.'] },
    teeth: { by: 'HIS TEETH', name: 'HARD TO CHEW', txt: ['He broke a tooth on you. The gap between his teeth is wider now.', 'He broke two more. The gap is twice as wide.', 'He can barely close his mouth on you.'] },
    throw: { by: 'THE FALL', name: 'FEET', txt: ['Your head grew feet. You can jump once more in the air.', 'Better feet. Hold jump to float.', 'Too many feet. You can jump three times.'] },
    time: { by: 'STOPPED TIME', name: 'CLOCK EYE', txt: ['One eye still ticks when time stops. You can crawl through stopped time.', 'Two clocks in there. You can walk through stopped time.', 'Time is a suggestion. You move at full speed while it stands still.'] },
    dark: { by: 'THE DARK', name: 'NIGHT GRIN', txt: ['Your teeth glow. You see further in the dark.', 'Your grin is a lamp now.', 'The dark moves out of your way.'] },
    void: { by: 'THE VOID', name: 'STILL HERE', txt: ['You can exist where nothing exists. For half a second.', 'You can stay in nothing for more than a second.', 'Nothing got used to you. Three seconds.'] },
    mind: { by: 'YOUR OWN HEAD', name: 'TOO STUPID TO BREAK', txt: ['Nothing in there to break. Confusion ends twice as fast, and you may crawl while he stares.', 'You see which things are not real, and you may walk while he stares.', 'You stare back. His eyes and his tricks do nothing to you.'] },
    cuts: { by: 'A SHARP EDGE', name: 'STITCHES', txt: ['You learned where it hurts. You see every cut a little earlier.', 'You see every cut much earlier.', 'The first cut of every attack just opens the old stitches.'] },
    code: { by: 'AN ERROR', name: 'FIREWALL', txt: ['Your head runs a firewall. It blocks the first hit of every attack by the machine.', 'It blocks the first two.', 'It blocks the first three. It also shows ads.'] },
  };
  VI.FAMS = Object.keys(VI.FAM);
  VI.lv = (f) => S.evo[f] || 0;
  VI.level = () => 1 + VI.FAMS.reduce((a, f) => a + VI.lv(f), 0);
  VI.maxHp = () => 20 + Math.floor((VI.level() - 1) * 0.8);
  VI.resist = (f) => [1, 0.7, 0.5, 0.35][VI.lv(f)];
  VI.power = () => 1 + (VI.level() - 1) * 0.05;
  // learn from a death. Returns what changed
  VI.adapt = (f) => { let k = f, lv = VI.lv(k), spill = false; if (lv >= 3) { const o = VI.FAMS.filter((x) => VI.lv(x) < 3 && S.met && (S.cause[x] || VI.lv(x) === 0)); spill = true; if (!o.length) return null; k = o.sort((a, b) => VI.lv(a) - VI.lv(b) || (S.cause[b] || 0) - (S.cause[a] || 0))[0]; lv = VI.lv(k); } S.evo[k] = lv + 1; return { fam: k, lv: lv + 1, spill, ...VI.FAM[k], text: VI.FAM[k].txt[lv] }; };

  // ---- what it does to your face. big: portrait; otherwise the soul ----
  const spiral = (c, x, y, r, n = 2.6) => { c.beginPath(); for (let a = 0; a < n * 6.283; a += 0.35) { const q = (r * a) / (n * 6.283); a ? c.lineTo(x + cos(a + I.t * 2) * q, y + sin(a + I.t * 2) * q) : c.moveTo(x, y); } c.stroke(); };
  VI.markUnder = (c, L) => { const v = L.void || 0; if (v) { c.fillStyle = I.FINK; c.beginPath(); const e = [-62, -38, -10][v - 1]; c.moveTo(-130, -120); for (let y = -120; y <= 110; y += 14) c.lineTo(e + I.n(y) * 6, y); c.lineTo(-130, 110); c.closePath(); c.fill(); } };
  VI.markOver = (c, L, big = true) => {
    const ink = I.FINK, pap = I.FPAP, w = big ? 3 : 8; c.lineCap = c.lineJoin = 'round';
    if (L.void) { const e = [-62, -38, -10][L.void - 1]; c.save(); c.beginPath(); c.rect(-130, -130, 130 + e, 260); c.clip(); c.strokeStyle = pap; c.lineWidth = big ? 2.4 : 7; c.beginPath(); I.poly(c, VI.trollMini[0], true); c.stroke(); c.beginPath(); c.arc(-42, -36, big ? 9 : 13, 0, 7); c.fillStyle = pap; c.fill(); c.restore(); }
    if (L.blood) { c.strokeStyle = I.RED; c.lineWidth = w + 1; for (let i = 0; i < L.blood; i++) { c.beginPath(); c.moveTo(-88 + i * 12, 22); c.quadraticCurveTo(-96 + i * 12, 38, -84 + i * 12, 54); c.stroke(); } }
    if (L.teeth) { c.fillStyle = pap; c.strokeStyle = ink; c.lineWidth = w; for (let i = 0; i < L.teeth * 2; i++) { const x = -52 + i * 19, y = 44 - i * 4.4; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + 1, y + 27 + (i % 2) * 9); c.lineTo(x + 9, y - 2); c.closePath(); c.fill(); c.stroke(); } }
    if (L.dark) { c.fillStyle = ink; for (const [x, y, r] of [[20, -38, 15], [-43, -36, 11]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.fillStyle = pap; for (const [x, y] of [[20, -38], [-43, -36]]) { c.beginPath(); c.arc(x, y, (big ? 3 : 4) + L.dark * 1.6, 0, 7); c.fill(); } }
    if (L.time) { for (let i = 0; i < (L.time > 1 ? 2 : 1); i++) { const x = i ? -43 : 21, y = -38, r = i ? 15 : 19; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = pap; c.fill(); c.lineWidth = w; c.strokeStyle = ink; c.stroke(); const a = I.t * 1.5 * (i ? -1 : 1); c.beginPath(); c.moveTo(x + cos(a) * r * 0.8, y + sin(a) * r * 0.8); c.lineTo(x, y); c.lineTo(x + cos(a * 12) * r * 0.5, y + sin(a * 12) * r * 0.5); c.stroke(); } }
    if (L.mind) { c.strokeStyle = ink; c.lineWidth = big ? 2.6 : 6; spiral(c, -6, -62, 9 + L.mind * 4); if (L.mind > 1) { c.beginPath(); c.ellipse(-8, -62, 15, 9, 0, 0, 7); c.fillStyle = pap; c.fill(); c.stroke(); c.beginPath(); c.arc(-8, -62, 4.5, 0, 7); c.fillStyle = ink; c.fill(); } }
    if (L.cuts) { c.strokeStyle = ink; c.lineWidth = w; const C = [[40, -72, 74, -12], [-70, 60, -14, 66], [-20, -78, -74, -30]]; for (let i = 0; i < L.cuts; i++) { const [x0, y0, x1, y1] = C[i], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); for (let k = 1; k < 5; k++) { const t = k / 5, x = x0 + dx * t, y = y0 + dy * t; c.moveTo(x - (dy / d) * 7, y + (dx / d) * 7); c.lineTo(x + (dy / d) * 7, y - (dx / d) * 7); } c.stroke(); } }
    if (L.code) { const n = 2 + L.code * 2; for (let i = 0; i < n; i++) for (let k = 0; k < n - i; k++) { const s = 11, h = VI.u.hash(i * 7 + k * 13 + Math.floor(I.t * 3)); c.fillStyle = h > 0.5 ? ink : pap; c.fillRect(99 - i * s, -80 + k * s, -s, s); } }
    if (L.hands) { c.fillStyle = pap; c.strokeStyle = ink; c.lineWidth = w * 0.8; for (let i = 0; i < L.hands; i++) { const x = [64, -80, 40][i], y = [44, -4, 66][i], l = 12 + 5 * sin(I.t * 3 + i * 2); c.beginPath(); c.moveTo(x, y - 9); c.quadraticCurveTo(x - 9, y + l * 0.6, x, y + l); c.quadraticCurveTo(x + 9, y + l * 0.6, x, y - 9); c.fill(); c.stroke(); } }
  };
  // little legs, drawn before the head
  VI.feet = (c, n, run = 0) => { c.lineCap = c.lineJoin = 'round'; const k = n * 2; for (const [w, col] of [[22, '#d3daf0'], [9, '#07070b']]) { c.beginPath(); for (let i = 0; i < k; i++) { const x = k === 2 ? [-34, 30][i] : -56 + (112 * i) / (k - 1), a = run ? sin(I.t * 22 + i * 2.2) * 18 : 0; c.moveTo(x, 62); c.lineTo(x + a * 0.5, 92); c.lineTo(x + a, 112); c.lineTo(x + a + 20, 112); } c.lineWidth = w; c.strokeStyle = col; c.stroke(); } };
  VI.drawTroll = (c, t, x, y, s, r = 0, o = {}) => { const L = o.evo || S.evo; t.draw(c, x, y, s, r, { ...o, feet: L.throw, under: (g) => VI.markUnder(g, L), over: (g) => { VI.markOver(g, L, true); if (o.extra) o.extra(g); } }); };
  // the small one in the box
  VI.drawSoul = (c, s, o = {}) => {
    const L = o.evo || S.evo, k = 0.128 * (s.size || 1); const halo = o.halo || (s.mode === 'heavy' ? '#3d6bff' : s.mode === 'string' ? I.PURPLE : s.mode === 'bite' ? I.GREEN : I.RED); I.glow(c, s.x, s.y, 34 * (s.size || 1), halo, 0.6); c.save(); c.translate(s.x, s.y); c.rotate((s.rot || 0) + (s.lean || 0)); c.scale(k * (s.sqx || 1), k * (s.sqy || 1)); c.lineJoin = 'round';
    if (s.half) { c.beginPath(); c.rect(s.half < 0 ? -140 : 0, -140, 140, 280); c.clip(); }
    if (L.throw || s.mode === 'heavy') VI.feet(c, Math.max(1, L.throw || 0), s.ground && Math.abs(s.vx) + Math.abs(s.vy) > 20);
    c.beginPath(); I.poly(c, VI.trollHead, true); c.lineWidth = 30; c.strokeStyle = halo; c.stroke(); c.lineWidth = 13; c.strokeStyle = I.FINK; c.stroke(); c.fillStyle = s.flash ? I.RED : I.FPAP; c.fill(); c.save(); c.clip(); VI.markUnder(c, L); c.restore(); c.beginPath(); for (const p of VI.trollMini) I.poly(c, p, true); c.fillStyle = I.FINK; c.fill('evenodd'); VI.markOver(c, L, false); if (s.half) { c.strokeStyle = I.RED; c.lineWidth = 12; c.beginPath(); c.moveTo(0, -90); c.lineTo(0, 90); c.stroke(); } c.restore();
  };
})();
