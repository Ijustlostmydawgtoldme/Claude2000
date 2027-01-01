// Plays the sounds: loads them, places each one around the camera, keeps their number small, and bends everything when time slows down.
'use strict';
(() => {
  const DW = globalThis.DW, { on, clamp, rand, lerp } = DW, { min, max, abs, pow, hypot, exp, random } = Math;
  const Z = (DW.sound = { ctx: null, on: false, sound: 0.9, music: 0.6, pk: 1, back: 1, most: 34, live: [], bank: {}, clock: null, space: null, sky: null, heard: null });
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext, OC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, bank = Z.bank, live = Z.live, none = () => null;
  Z.play = Z.loop = Z.tick = Z.duck = Z.room = Z.air = Z.wake = Z.load = none; Z.mix = (s, m) => { Z.sound = s; Z.music = m; }; if (!AC || !OC) return;
  const now = (Z.now = () => (Z.clock === null ? Z.ctx.currentTime : Z.clock)), soft = (p, v, tau = 0.03, t = now()) => p.setTargetAtTime(v, t, tau), loud = (v) => pow(clamp(v, 0, 1), 1.6);

  // ---- loading ---- the files are read while the title is on the screen; the first tick in each tells how far the decoder moved it
  const read = async (name) => {
    const raw = await (await fetch('assets/sound/' + name + '.mp3')).arrayBuffer(), dec = (rate) => new Promise((ok, no) => { const p = new OC(1, 1, rate).decodeAudioData(raw.slice(0), ok, no); if (p && p.catch) p.catch(no); });
    let b; try { b = await dec(DW.store && DW.store.touch ? 32000 : 44100); } catch (e) { b = await dec(44100); } const d = b.getChannelData(0), n = (b.sampleRate * 0.2) | 0; let m = 0, k = 0; for (let i = 0; i < n; i++) if (abs(d[i]) > m) { m = abs(d[i]); k = i; } const off = k / b.sampleRate - 0.0505, L = DW.SOUNDS[name];
    for (const q in L) if (Array.isArray(L[q])) { const [a, l, x, y] = L[q]; bank[q] = { buf: b, at: max(0, a + off), len: l, a: x === undefined ? 0 : x + off, b: y === undefined ? 0 : y + off, note: L[q + '_'] || 0 }; }
  };
  Z.load = async () => { for (const l of [['hits', 'score'], ['arms', 'blast'], ['power']]) await Promise.all(l.map((n) => read(n).catch((e) => console.warn('sound', n, e)))); Z.full = true; };

  // ---- the desk ---- world sounds go through one filter that closes in slow motion; music has its own
  let N = null; const gain = (v, to) => { const g = Z.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filt = (type, f, to, q = 0.5) => { const b = Z.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  Z.build = (ctx) => {
    Z.ctx = ctx; N = Z.desk = {}; const c = ctx.createDynamicsCompressor(); c.threshold.value = -11; c.knee.value = 8; c.ratio.value = 7; c.attack.value = 0.003; c.release.value = 0.2; c.connect(gain(0.8, ctx.destination)); const low = filt('lowshelf', 75, c); low.gain.value = -6; N.out = low; if (DW.store && DW.store.touch) Z.most = 20;
    N.sound = gain(loud(Z.sound), N.out); N.ui = gain(0.8, N.sound); N.slow = filt('lowpass', 20000, N.sound); N.world = gain(1, N.slow); N.air = gain(1, N.sound); N.back = gain(0.3, N.slow); N.conv = ctx.createConvolver(); N.conv.connect(N.back); N.send = gain(1, N.conv);
    N.music = gain(loud(Z.music), N.out); N.duck = gain(1, N.music); N.score = filt('lowpass', 20000, N.duck); Z.room(Z.space || { t: 1, wet: 0.2, hi: 0.5 }); if (Z.sky) { const s = Z.sky; Z.sky = null; Z.air(s); }
  };
  Z.mix = (s, m) => { Z.sound = s; Z.music = m; if (N) { soft(N.sound.gain, loud(s)); soft(N.music.gain, loud(m)); } };
  // browsers let sound begin only after a touch, a click or a key
  Z.wake = () => { if (!Z.ctx) { try { Z.build(new AC({ latencyHint: 'interactive' })); } catch (e) { return; } } if (Z.clock === null && Z.ctx.state !== 'running' && !document.hidden) { const p = Z.ctx.resume(); if (p && p.catch) p.catch(none); } Z.on = true; };
  if (typeof document !== 'undefined') { for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, Z.wake, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (!Z.ctx || Z.clock !== null) return; if (document.hidden) Z.ctx.suspend().catch(none); else if (Z.on) Z.ctx.resume().catch(none); }); }

  // the echo of a place: t seconds long, wet, hi = how bright; slap = single echoes [[seconds, loudness]]
  Z.room = (o) => {
    Z.space = o; if (!N) return; const c = Z.ctx, t = min(o.t, DW.store && DW.store.touch ? 1.4 : 4), n = max(64, (c.sampleRate * t) | 0), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const f = i / n; y += ((random() * 2 - 1) * exp(-6.9 * f) - y) * (o.hi || 0.5) * (1 - 0.72 * f); d[i] = y * (i < c.sampleRate * 0.006 ? 0.3 : 1); } for (const [s, g] of o.slap || []) { const j = (c.sampleRate * (s + k * 0.007)) | 0; for (let i = 0; i < 900 && j + i < n; i++) d[j + i] += (random() * 2 - 1) * g * exp(-i / 220); } }
    N.conv.buffer = b; soft(N.back.gain, o.wet * Z.back, 0.1);
  };

  // ---- where the camera hears from ----
  const ear = { p: [0, 2, 0], x: -1, z: 0, ref: 8 }, at = { g: 1, pan: 0, cut: 0 };
  const listen = () => { const C = DW.cam; if (!C || !C.now) return; const a = C.now.p, b = C.now.to, fx = b[0] - a[0], fz = b[2] - a[2], l = hypot(fx, fz) || 1; ear.p[0] = a[0]; ear.p[1] = a[1]; ear.p[2] = a[2]; ear.x = -fz / l; ear.z = fx / l; ear.ref = clamp(hypot(fx, b[1] - a[1], fz) * 0.75, 5.5, 24); };
  const place = (p, far) => { const x = p[0] - ear.p[0], y = p[1] - ear.p[1], z = p[2] - ear.p[2], d = hypot(x, y, z), q = d / (ear.ref * far); at.d = d; at.g = 1 / (1 + 0.85 * q * q); at.pan = clamp((x * ear.x + z * ear.z) / (d + 1.5), -1, 1) * 0.78; at.cut = d > 16 ? 17000 / (1 + (d - 16) / (22 * far)) : 0; return at; };
  Z.near = (p, far = 1) => place(p, far).g; Z.ear = ear;

  // ---- one sound ---- o: p place (with: it moves along), v loudness, r pitch, far carries farther, gap and key limit repeats, ui, when = seconds from now, wet
  const last = new Map();
  const start = (name, o, loop) => {
    const s = bank[name]; if (!s || !Z.on || (Z.clock === null && Z.ctx.state !== 'running')) return null; const t = now(), key = o.key || name, gap = o.gap === undefined ? 0.03 : o.gap; if (gap && t - (last.has(key) ? last.get(key) : -9) < gap) return null;
    let v = o.v === undefined ? 1 : o.v, pan = o.pan || 0, cut = o.cut || 0; if (o.p) { place(o.p, o.far || 1); v *= at.g; pan = at.pan; cut = cut ? min(cut, at.cut || 2e4) : at.cut; } if (!(v >= 0.014) && !loop) return null;
    if (live.length >= Z.most && !o.ui) { let w = null, m = v * (loop ? 3 : 1); for (const x of live) if (!x.ui && !x.loop && x.v < m) { m = x.v; w = x; } if (!w) return null; drop(w, 0.02); }
    last.set(key, t); const c = Z.ctx, src = c.createBufferSource(), g = c.createGain(), base = (o.r || 1) * (o.still ? 1 : rand(0.965, 1.035)), rate = max(0.03, base * (o.ui ? 1 : Z.pk)), x = { name, src, g, base, v, v0: o.v === undefined ? 1 : o.v, p: o.p ? (o.with ? o.p : o.p.slice()) : null, far: o.far || 1, ui: o.ui, loop, left: loop ? 1e9 : s.len / base + 0.05 + (o.when || 0), pan: null, f: null }, T = t + (o.when || 0);
    src.buffer = s.buf; src.playbackRate.value = rate; let n = src; if (cut) { x.f = filt('lowpass', cut, null); n.connect(x.f); n = x.f; } n.connect(g); g.gain.value = loop ? 0 : v; let e = g; if (c.createStereoPanner && (pan || o.p)) { x.pan = c.createStereoPanner(); x.pan.pan.value = pan; g.connect(x.pan); e = x.pan; } e.connect(o.ui ? N.ui : o.air ? N.air : N.world); if (!o.ui && !o.dry) { if (o.wet) { const w = gain(o.wet, N.send); e.connect(w); } else e.connect(N.send); }
    if (loop) { src.loop = true; src.loopStart = s.a; src.loopEnd = s.b; src.start(T, s.a + random() * (s.b - s.a) * 0.9); soft(g.gain, v, o.rise || 0.06, T); } else src.start(T, s.at, s.len); live.push(x); return x;
  };
  const drop = (x, fade = 0.05) => { const i = live.indexOf(x); if (i >= 0) live.splice(i, 1); if (x.gone) return; x.gone = true; const t = now(); soft(x.g.gain, 0, fade, t); try { x.src.stop(t + fade * 6); } catch (e) { /* has ended */ } };
  Z.play = (name, o = {}) => start(name, o, false); Z.loop = (name, o = {}) => start(name, { gap: 0, ...o }, true); Z.stop = (x, fade) => { if (x) drop(x, fade); };
  Z.quiet = (fade = 0.2) => { for (const x of live.slice()) drop(x, fade); };
  // music steps back for a moment
  Z.duck = (k, hold = 0.5, back = 0.4) => { if (!N) return; const t = now(); N.duck.gain.cancelScheduledValues(t); soft(N.duck.gain, 1 - k, 0.03, t); soft(N.duck.gain, 1, back, t + hold); };

  // ---- once a picture ---- k: how fast the world runs (0 = stands still)
  let turn = 0, dim = 1; Z.tick = (rdt, k) => {
    if (!Z.on || !N) return; listen(); turn++; const t = now(), pk = k <= 0 ? 0 : k < 1 ? pow(k, 0.5) : pow(k, 0.22); if (abs(pk - Z.pk) > 0.012 || (pk === 0) !== (Z.pk === 0)) { Z.pk = pk; for (const x of live) if (!x.ui) soft(x.src.playbackRate, max(0.0001, x.base * pk), 0.03, t); soft(N.slow.frequency, k >= 1 ? 20000 : 700 + 17000 * pow(k, 0.75), 0.05, t); }
    const w = pk === 0 ? 0 : Z.back; if (w !== dim) { dim = w; soft(N.world.gain, w, 0.04, t); soft(N.back.gain, w * (Z.space ? Z.space.wet : 0.2), 0.05, t); }
    for (let i = live.length - 1; i >= 0; i--) { const x = live[i]; if (x.loop) continue; x.left -= rdt * (x.ui ? 1 : pk); if (x.left <= 0) { x.gone = true; live.splice(i, 1); } }
    if (turn % 3 === 0) for (const x of live) if (x.p && (x.loop || x.left > 0.25)) { place(x.p, x.far); x.v = x.v0 * at.g; soft(x.g.gain, x.v, 0.05, t); if (x.pan) soft(x.pan.pan, at.pan, 0.05, t); if (x.f) soft(x.f.frequency, at.cut || 17000, 0.05, t); }
  };
  Z.muffle = (f, tau = 0.15) => { if (N) soft(N.score.frequency, f || 20000, tau); };

  // ---- the air of a place ---- o: wind [Hz, loudness, gusts], whistle, rain, night (insects), hum
  const made = {}; const noise = (kind) => {
    if (made[kind]) return made[kind]; const sr = 32000, n = sr * (kind === 'night' ? 5 : 4), b = Z.ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let y = 0, y2 = 0;
    if (kind === 'night') { for (let c = 0; c < 6; c++) { const t0 = c * 0.83 + random() * 0.12, f = 4250 + random() * 260, m = 3 + ((random() * 3) | 0); for (let p = 0; p < m; p++) { const s = ((t0 + p * 0.031) * sr) | 0; for (let i = 0; i < 0.017 * sr && s + i < n; i++) d[s + i] += Math.sin((6.2832 * f * i) / sr) * Math.sin((3.1416 * i) / (0.017 * sr)) * 0.5; } } }
    else { for (let i = 0; i < n; i++) { const w = random() * 2 - 1; if (kind === 'brown') { y = (y + 0.02 * w) / 1.02; d[i] = y * 3.2; } else if (kind === 'pink') { y = 0.985 * y + w * 0.11; y2 = 0.86 * y2 + w * 0.28; d[i] = (y + y2 + w * 0.1) * 0.5; } else d[i] = w * 0.25; } if (kind === 'rain') for (let q = 0; q < 1500; q++) { const s = (random() * (n - 400)) | 0, f = 1400 + random() * 4200, g = random() ** 3 * 0.9, l = 60 + random() * 160; for (let i = 0; i < l * 3 && s + i < n; i++) d[s + i] += Math.sin((6.2832 * f * i) / sr) * exp(-i / l) * g; } const m = (sr * 0.2) | 0; for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * k + d[n - m + i] * (1 - k); } } // the end fits the beginning
    return (made[kind] = { b, n, sr });
  };
  let blow = []; Z.air = (o) => {
    Z.sky = o; if (!N) return; const t = now(), c = Z.ctx; for (const x of blow) { soft(x.g.gain, 0, 0.35, t); for (const s of x.s) try { s.stop(t + 2.5); } catch (e) { /* ended */ } } blow = []; if (!o) return;
    const bed = (kind, v, chain, sway) => { const z = noise(kind), s = c.createBufferSource(), g = gain(0, N.air), x = { g, s: [s] }; s.buffer = z.b; s.loop = true; if (kind !== 'night') s.loopEnd = (z.n - z.sr * 0.2) / z.sr; let n = s; for (const f of chain) { n.connect(f); n = f; } const m = gain(1); n.connect(m); m.connect(g); if (sway) { const l = c.createOscillator(), a = gain(sway[1], m.gain), l2 = c.createOscillator(), a2 = gain(sway[1] * 0.6, m.gain); l.frequency.value = sway[0]; l2.frequency.value = sway[0] * 2.37; l.connect(a); l2.connect(a2); l.start(t); l2.start(t); x.s.push(l, l2); } s.start(t, random() * 3); soft(g.gain, v, 0.8, t); blow.push(x); return s; };
    if (o.wind) bed('pink', o.wind[1], [filt('bandpass', o.wind[0], null, 0.5)], [o.wind[2] || 0.07, 0.42]); if (o.whistle) bed('pink', o.whistle[1], [filt('bandpass', o.whistle[0], null, 7)], [0.11, 0.6]); if (o.rain) { bed('rain', o.rain, [filt('highpass', 700)]); bed('brown', o.rain * 0.8, [filt('lowpass', 240)]); } if (o.hum) bed('brown', o.hum, [filt('lowpass', 110)], [0.05, 0.3]); if (o.night) { bed('night', o.night, [filt('highpass', 2500)]); bed('night', o.night * 0.6, [filt('highpass', 2500)]).playbackRate.value = 0.91; }
  };
  void lerp; void on;
})();
