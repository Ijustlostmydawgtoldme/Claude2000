// Plays the notes of data/score.js a moment ahead of time. The fight sets the heat, and the heat decides which instruments play.
'use strict';
(() => {
  const DW = globalThis.DW, { sound: Z, world: W, on, clamp, smooth, rand, damp } = DW, { min, max, floor, exp, sqrt, pow, random } = Math;
  const M = (Z.score = { heat: 0, hot: 0, force: null, floor: 0, now: null, ahead: 0.36 }), none = () => null; if (!DW.SOUNDS || !DW.SCORE) { M.tick = M.cue = none; return; }

  // ---- reading the notes ----
  const KEY = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, num = (s) => KEY[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s[s.length - 1] + 1); M.num = num;
  const FORMS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], sus: [0, 5, 7] }, chord = (s) => { const m = /^([A-G][#b]?)(.*)$/.exec(s); return { root: num(m[1] + '0') % 12, t: FORMS[m[2]] || FORMS[''] }; };
  const up = (pc, from) => from + ((((pc - from) % 12) + 12) % 12), voice = (c, from, n) => c.t.map((i) => up((c.root + i) % 12, from)).concat(c.t.map((i) => up((c.root + i) % 12, from) + 12)).sort((a, b) => a - b).slice(0, n);
  const fam = {}; for (const k in DW.SOUNDS.score) { if (k.endsWith('_')) continue; const m = /^(str|spi|bra|stb|cho|bell|pia|syn|org)[A-G]\d$/.exec(k), f = m ? m[1] : k; (fam[f] = fam[f] || []).push([k, DW.SOUNDS.score[k + '_'] || 50]); } fam.pluck = fam.pluck3 = [['pluck3', 50], ['pluck', 62]]; M.fam = fam;
  const DRUM = new Set(['taiko1', 'taiko2', 'rim', 'snare', 'hat', 'kick', 'crash', 'swell', 'boomlow']), LOUD = { X: 1, x: 0.7, o: 0.4 }, ready = {};
  const prep = (M.prep = (id) => {
    if (ready[id]) return ready[id]; const s = DW.SCORE[id], n = s.steps || 16, S = { id, bpm: s.bpm, n, dt: 15 / s.bpm, once: !!s.once, scale: s.scale || [0, 2, 3, 5, 7, 8, 10], order: [...s.order].map((c) => c.charCodeAt(0) - 65) };
    S.form = s.form.map((f) => f.split(' ').map((b) => b.split('/').map(chord))); S.parts = s.parts.map((p) => { const q = { a: 0.3, r: 0.5, w: 0.3, ...p }; if (p.as === 'tune') q.notes = p.t.map((t) => (t ? t.split('|').map((b) => { let at = 0; const l = []; for (const e of b.trim().split(/\s+/)) { const [x, d] = e.split(':'); if (x !== '-') l.push({ at, n: num(x), d: +d }); at += +d; } l.len = at; return l; }) : null)); if (p.as === 'hit' && typeof p.p === 'string') q.p = [p.p]; return q; }); return (ready[id] = S);
  });

  // ---- one note ----
  const near = (on, n) => { let b = null, d = 1e9; for (const e of fam[on] || []) { const x = Math.abs(e[1] - n) + (e[1] < n ? 0 : 0.1); if (x < d) { d = x; b = e; } } return b; }, held = [];
  const strike = (b, on, n, T, dur, v) => {
    const e = n === null ? (fam[on] || [])[0] : near(on, n), s = e && Z.bank[e[0]]; if (!s) return; const c = Z.ctx, src = c.createBufferSource(), g = c.createGain(), q = b.p, loop = s.b > 0, t = T + (q.a > 0 && !loop ? random() * 0.008 : 0), r = (n === null ? 1 : pow(2, (n - e[1]) / 12)) * rand(0.998, 1.002); src.buffer = s.buf; src.playbackRate.value = r; src.connect(g); g.connect(b.in);
    if (loop) { src.loop = true; src.loopStart = s.a; src.loopEnd = s.b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + min(q.a, dur * 0.7)); g.gain.setValueAtTime(v, t + max(dur, q.a + 0.01)); g.gain.setTargetAtTime(0, t + max(dur, q.a + 0.01), q.r / 3); src.start(t, s.a + random() * (s.b - s.a) * 0.8); const end = t + dur + q.r * 2; src.stop(end); held.push({ g, src, end }); }
    else { g.gain.setValueAtTime(v, t); const L = s.len / r; if (dur && dur < L - 0.1 && (on === 'bra' || on === 'stb')) { g.gain.setTargetAtTime(0, t + dur * 0.94, 0.07); src.start(t, s.at, min(s.len, (dur + 0.5) * r)); } else src.start(t, s.at, s.len); if (L > 0.9) held.push({ g, src, end: t + L }); }
  };
  const hush = (tau, t = Z.now()) => { for (const h of held) { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, tau); try { h.src.stop(t + tau * 6); } catch (e) { /* ended */ } } held.length = 0; };

  // ---- a piece that runs ----
  const level = (p, h, few) => { if (p.last) return few ? 1 : 0; if (few && DRUM.has(p.on)) return 0; const r = p.h; return r ? smooth(r[0] - 0.03, r[0] + 0.05, h) * (r[1] === undefined ? 1 : 1 - smooth(r[1] - 0.03, r[1] + 0.05, h)) : 1; };
  const hall = () => { const N = Z.desk, c = Z.ctx; if (N.hall) return; const t = DW.store && DW.store.touch ? 1.5 : 2.5, n = (c.sampleRate * t) | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = (c.sampleRate * (0.014 + k * 0.006)) | 0; i < n; i++) { const f = i / n; y += ((random() * 2 - 1) * exp(-6.2 * f) - y) * 0.42 * (1 - 0.65 * f); d[i] = y; } } N.hall = c.createConvolver(); N.hall.buffer = b; const g = c.createGain(); g.gain.value = 0.55; N.hall.connect(g); g.connect(N.score); };
  const leave = (P, tau) => { if (!P) return; const t = Z.now(); for (const b of P.buses) b.out.gain.setTargetAtTime(0, t, tau); setTimeout(() => { for (const b of P.buses) { b.out.disconnect(); if (b.send) b.send.disconnect(); } }, (tau * 7 + 3) * 1000); };
  M.start = (id, tau = 0.4) => {
    hall(); const S = prep(id), c = Z.ctx, N = Z.desk, t = Z.now(), old = M.now; if (old) { hush(max(0.12, tau)); leave(old, tau); } const few = false;
    M.now = { S, id, T: t + (old ? 0.12 : 0.05), step: 0, bar: 0, sec: 0, all: 0, done: false, buses: S.parts.map((p) => { const v = level(p, M.heat, few), b = { p, in: c.createGain(), out: null, lv: v }; let e = b.in; b.out = b.in; b.in.gain.value = v * p.v; if (p.pan && c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = p.pan; e.connect(s); e = s; } e.connect(N.score); if (p.w) { b.send = c.createGain(); b.send.gain.value = p.w; e.connect(b.send); b.send.connect(N.hall); } return b; }) };
  };
  const beat = (P) => { // everything that begins on this step
    const S = P.S, f = S.form[S.order[P.sec]], ch = f[P.bar], k = floor((P.step * ch.length) / S.n), c = ch[k], first = P.step === (k * S.n) / ch.length, T = P.T, len = (S.n / ch.length) * S.dt, sec = S.order[P.sec];
    for (const b of P.buses) {
      const p = b.p; if (b.lv < 0.04 || (p.bars && !p.bars.includes(P.bar))) continue;
      if (p.as === 'pad') { if (first) for (const n of voice(c, p.from, p.n)) strike(b, p.on, n, T, len, rand(0.9, 1.05)); }
      else if (p.as === 'bass') { if (p.stay) { if (!P.step && (P.bar === 0 || b.fresh)) { strike(b, p.on, p.stay, T, (f.length - P.bar) * S.n * S.dt, 1); b.fresh = false; } } else if (first) strike(b, p.on, up(c.root, p.from), T, len, 1); }
      else if (p.as === 'arp') { const q = p.p[P.step]; if (q !== '.') { const i = +q; let n; if (p.scale) n = up(2, p.from) + S.scale[(i - 1) % S.scale.length] + 12 * floor((i - 1) / S.scale.length); else { const r = up(c.root, p.from); n = r + (i === 1 ? 0 : i === 8 ? 12 : i === 5 ? 7 : (c.t.length > 2 ? c.t[1] : 7) + (i === 0 ? 12 : 0)); } strike(b, p.on, n, T, 0, (p.acc ? LOUD[p.acc[P.step]] || 0.5 : 1) * rand(0.88, 1.06)); } }
      else if (p.as === 'hit') { const q = p.p[P.all % p.p.length][P.step]; if (LOUD[q]) strike(b, p.on, null, T, 0, LOUD[q] * rand(0.88, 1.06)); }
      else if (p.as === 'rise') { if (!P.step) { const L = Z.bank.swell ? Z.bank.swell.len : 2.2, B = S.n * S.dt; strike(b, p.on, null, T + max(0, B - L), 0, 1); } }
      else if (p.as === 'tune') { const l = p.notes[sec] && p.notes[sec][P.bar]; if (l) for (const e of l) if (e.at === P.step) strike(b, p.on, e.n, T, e.d * S.dt, rand(0.92, 1.04)); }
    }
    P.step++; P.T += S.dt; if (P.step >= S.n) { P.step = 0; P.bar++; P.all++; if (P.bar >= f.length) { P.bar = 0; P.sec++; if (P.sec >= S.order.length) { P.sec = 0; if (S.once) P.done = true; } } }
  };
  // the music begins again on its first beat, now
  M.down = (loud) => { const P = M.now; if (!P) return; hush(0.12); const t = Z.now(); P.T = t + 0.03; P.step = P.bar = P.sec = P.all = 0; if (loud) for (const [n, v] of [['crash', 0.34], ['taiko1', 0.9], ['boomlow', 0.55]]) strike(P.hitbus || (P.hitbus = bus(1)), n, null, t + 0.03, 0, v); };
  const bus = (v) => { const g = Z.ctx.createGain(); g.gain.value = v; g.connect(Z.desk.score); const s = Z.ctx.createGain(); s.gain.value = 0.35; g.connect(s); s.connect(Z.desk.hall); return { p: { a: 0, r: 0.4 }, in: g, out: g, send: s }; };
  // win or lose: heard once over everything else
  M.cue = (id) => { if (!Z.desk || !Z.on || !Z.music) return; M.start(id, 0.22); M.hot = 0; };

  // ---- how hot is it? ----
  let replay = false, began = 0; const H = { hit: (o) => 0.006 + (o.share || 0) * 0.07, ult: () => 0.3, boom: (o) => min(0.16, (o.r || 2) * 0.025), die: () => 0.1, sever: () => 0.07, crumble: () => 0.06, bolt: (o) => (o.big ? 0.1 : 0.01), thud: (o) => (o.big ? 0.08 : 0.004), raise: () => 0.03, timestop: () => 0.1 };
  on('fx', (k, o) => { const f = H[k]; if (!f || replay || W.mode !== 'fight' || W.over) return; const n = W.alive[0].length + W.alive[1].length; M.hot = min(1, M.hot + ((f(o) * 1.5) / sqrt(max(2, n))) * (1.15 - M.hot)); });
  on('fight', () => { const A = DW.game; if (!A || A.state !== 'fight') return; began = W.alive[0].length + W.alive[1].length; M.hot = 0.42; M.heat = max(M.heat, 0.6); if (Z.on && Z.music) { M.pick(); M.down(true); } }); on('replay', (v) => { replay = v; }); on('clear', () => { M.hot = 0; if (M.now && M.now.S.once) M.now.done = true; }); on('paused', (v) => Z.muffle(v ? 420 : 0, 0.2));
  on('ended', (r) => { const A = DW.game, mine = A && (A.mode !== 'sandbox' || A.was) ? (A.side === undefined ? 0 : A.side) : r.team; M.cue(r.team >= 0 && r.team === mine ? 'win' : 'lose'); });
  M.want = () => { const A = DW.game, s = A ? A.state : 'title'; return M.force || (s === 'title' || s === 'load' ? 'title' : (DW.map && DW.map.def && DW.map.def.music) || 'field'); }; M.pick = () => { const id = M.want(); if (!DW.SCORE[id]) return; if (!M.now || M.now.id !== id) M.start(id, M.now ? 0.5 : 0.1); };
  M.tick = (rdt) => {
    if (!Z.on || !Z.desk || !Z.bank.strD3) return; if (!Z.music) { if (M.now) { hush(0.2); leave(M.now, 0.2); M.now = null; } return; } const A = DW.game, st = A ? A.state : 'title', fight = st === 'fight' && W.mode === 'fight', n = fight ? W.alive[0].length + W.alive[1].length : 0, few = fight && !W.over && began >= 8 && n <= 3 && !W.endless; M.few = few; M.hot *= exp(-rdt / 5.5);
    let h = st === 'title' ? 0.3 : st === 'fight' ? (fight ? 0.36 + 0.1 * min(1, n / 24) + M.hot * 0.58 : 0.22) : 0.03; if (fight && W.over) h = 0.1; else if (few) h = min(h, 0.32); else if (fight) h = max(h, M.floor); if (M.fixed !== undefined && M.fixed !== null) h = M.fixed; M.heat = damp(M.heat, h, h > M.heat ? 2.2 : 0.7, rdt);
    if (!M.now || (M.now.S.once ? M.now.done && Z.now() > M.now.T + 0.4 : true)) M.pick(); const P = M.now; if (!P) return; const t = Z.now(); for (const b of P.buses) { const v = P.S.once ? 1 : level(b.p, M.heat, few); if (Math.abs(v - b.lv) > 0.02 || (v === 0) !== (b.lv === 0)) { if (b.lv < 0.04 && v >= 0.04) b.fresh = true; b.lv = v; b.out.gain.setTargetAtTime(v * b.p.v, t, v > 0.5 ? 0.12 : 0.5); } }
    if (P.T < t - 0.03) P.T = t + 0.03; let i = 0; while (!P.done && P.T < t + M.ahead && i++ < 64) beat(P); if (held.length > 40) for (let k = held.length - 1; k >= 0; k--) if (held[k].end < t) held.splice(k, 1);
  };
  // before something takes long: write the notes of the next seconds already
  M.on = (t) => { const a = M.ahead; M.ahead = t; M.tick(0); M.ahead = a; };
  void clamp;
})();
