// Sound playback: one-shots with distance and panning, self-fading loops, the two meme clips and the radio.
'use strict';
(() => {
  const HY = window.HY, { clamp, sat } = HY;
  const A = (HY.audio = { ready: false, station: 0, intensity: 0, track: '', slow: 1 });
  let ctx = null, master, sfxBus, musBus, musDuck, verbSend, comp; const bufs = {}, loops = {}, last = {}; let voices = 0;
  A.STATIONS = [
    { id: 'hellfm', name: 'HELL FM 66.6', sub: 'All metal. No skips. No skin.', file: 'hellfm' }, { id: 'doom', name: 'DOOM RADIO 6.66', sub: 'Slower than your funeral.', file: 'doom' },
    { id: 'bonewave', name: 'BONEWAVE 88', sub: 'Neon, chrome and calcium.', file: 'bonewave' }, { id: 'spooky', name: 'SPOOKY FM', sub: 'Songs to rattle to.', file: 'spooky' }, { id: 'off', name: 'RADIO OFF', sub: 'Just the engine.', file: null },
  ];
  const toBuf = (arr) => { const b = ctx.createBuffer(1, arr.length, HY.dsp.SR); b.copyToChannel(arr, 0); return b; };
  const get = (n) => { if (bufs[n] !== undefined) return bufs[n]; const d = HY.sfx[n]; if (!d) { console.warn('no sound', n); return (bufs[n] = null); } return (bufs[n] = toBuf(d.fn())); };

  A.init = () => {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }); } catch (e) { return; }
    A.ctx = ctx; comp = ctx.createDynamicsCompressor(); comp.threshold.value = -13; comp.knee.value = 10; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.16; master = ctx.createGain(); master.gain.value = 0.9; comp.connect(master); master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(comp); musBus = ctx.createGain(); musDuck = ctx.createGain(); musDuck.connect(musBus); musBus.connect(comp);
    // streets are big and made of stone
    verbSend = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * t); d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1); } } verbSend.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.3; verbSend.connect(vg); vg.connect(sfxBus);
    A.volume(); A.ready = true; if (ctx.state !== 'running') ctx.resume().catch(() => {});
    // synthesise on a worker thread; without workers (double-clicked page) build a few at a time instead
    const all = Object.keys(HY.sfx), names = all.filter((k) => !HY.sfx[k].lazy).concat(all.filter((k) => HY.sfx[k].lazy)); let i = 0; const step = () => { const t = performance.now(); while (i < names.length && performance.now() - t < 6) get(names[i++]); if (i < names.length) setTimeout(step, 40); };
    try { const w = new Worker('js/core/sfxworker.js'); w.onmessage = (e) => { const [n, b] = e.data; if (!bufs[n]) bufs[n] = toBuf(b); if (++i >= names.length) w.terminate(); }; w.onerror = (e) => { e.preventDefault(); step(); }; w.postMessage(names); } catch (e) { step(); }
    loadClips();
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
  A.volume = () => { if (!ctx) return; const o = HY.save.opt; sfxBus.gain.setTargetAtTime(o.sfx * 0.95, ctx.currentTime, 0.05); musBus.gain.setTargetAtTime(o.music * 0.62, ctx.currentTime, 0.05); if (el) el.volume = clamp(o.music * 0.5, 0, 1); };

  // distance and pan for a point in the world
  const place = (x, y, z, ref) => { const c = HY.R.cam, m = c.matrixWorld.elements, dx = x - c.position.x, dy = y - c.position.y, dz = z - c.position.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); return { d, g: ref / (ref + Math.max(0, d - ref * 0.5) * 1.15), p: clamp(((dx * m[0] + dy * m[1] + dz * m[2]) / (d + 1.2)) * 0.8, -0.9, 0.9) }; };
  A.play = (name, o = {}) => {
    if (A.hush && !o.pri) return null; // hundreds of things break at once: only the big bang counts
    if (!A.ready || ctx.state !== 'running') return null; const now = ctx.currentTime; if (now - (last[name] || -1) < (o.gap === undefined ? 0.028 : o.gap)) return null; if (voices > 34 && !o.pri) return null;
    let g = o.vol === undefined ? 1 : o.vol, pan = 0, d = 0; if (o.x !== undefined) { const q = place(o.x, o.y || 0, o.z, o.ref || 11); g *= q.g; pan = q.p; d = q.d; } if (g < 0.012) return null; const b = typeof name === 'string' ? get(name) : name; if (!b) return null; last[name] = now;
    const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.slow === false ? 1 : 0.55 + 0.45 * A.slow); v.gain.value = g; let node = s; if (d > 34) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(15000 - d * 78, 700, 15000); node.connect(f); node = f; } node.connect(v);
    let out = v; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; v.connect(p); out = p; } out.connect(o.bus === 'music' ? musBus : sfxBus); if (o.verb || d > 20) out.connect(verbSend); s.start(now + (o.delay || 0), o.at || 0); voices++; s.onended = () => { voices--; }; return { stop: (t = 0.05) => { try { v.gain.setTargetAtTime(0, ctx.currentTime, t); s.stop(ctx.currentTime + t * 6); } catch (e) { /* already stopped */ } }, src: s, gain: v };
  };
  // pick one of name0..name2
  A.any = (name, o) => A.play(name + ((Math.random() * 3) | 0), o);
  // keep calling this every frame while a loop should sound; it fades by itself when you stop
  A.loop = (id, name, o = {}) => {
    if (!A.ready || ctx.state !== 'running') return; let l = loops[id]; if (l && l.name !== name) { kill(id, 0.05); l = null; }
    let g = o.vol === undefined ? 1 : o.vol, pan = 0; if (o.x !== undefined) { const q = place(o.x, o.y || 0, o.z, o.ref || 11); g *= q.g; pan = q.p; }
    if (!l) { if (g < 0.015) return; const b = get(name); if (!b) return; const s = ctx.createBufferSource(), v = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.buffer = b; s.loop = true; v.gain.value = 0; s.connect(v); if (p) { v.connect(p); p.connect(o.bus === 'music' ? musBus : sfxBus); } else v.connect(sfxBus); s.start(0, Math.random() * (o.sync ? 0 : b.duration)); l = loops[id] = { name, s, v, p, t: 0 }; }
    const t = ctx.currentTime; l.t = t; l.v.gain.setTargetAtTime(g, t, o.att || 0.05); l.s.playbackRate.setTargetAtTime((o.rate || 1) * (0.55 + 0.45 * A.slow), t, 0.05); if (l.p) l.p.pan.setTargetAtTime(pan, t, 0.08);
  };
  const kill = (id, t = 0.12) => { const l = loops[id]; if (!l) return; delete loops[id]; l.v.gain.setTargetAtTime(0, ctx.currentTime, t); try { l.s.stop(ctx.currentTime + t * 6); } catch (e) { /* gone */ } };
  A.stopLoop = kill;
  A.update = (dt, slow) => { if (!A.ready) return; A.slow = slow; const t = ctx.currentTime; for (const id in loops) if (t - loops[id].t > 0.16) kill(id); duck = Math.max(0, duck - dt); musDuck.gain.setTargetAtTime(duck > 0 ? 0.28 : 1, t, 0.12); if (cur && cur.s) cur.s.playbackRate.setTargetAtTime(0.6 + 0.4 * slow, t, 0.08); };
  let duck = 0; A.duck = (s) => { duck = Math.max(duck, s); };

  // ---- files: the user's two clips and the music. fetch() needs http, so a double-clicked page falls back to <audio>. ----
  const clips = {}, FILES = { shield: 'assets/audio/shield-raaah.mp3', fus: 'assets/audio/fus-ro-dah.mp3', yummers: 'assets/audio/yummers.mp3', ack: 'assets/audio/ack.mp3' }; const tags = {};
  const fetchBuf = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const a = await r.arrayBuffer(); return await new Promise((res, rej) => ctx.decodeAudioData(a, res, rej)); };
  const loadClips = () => { for (const k in FILES) fetchBuf(FILES[k]).then((b) => (clips[k] = b)).catch(() => { const e = new Audio(FILES[k]); e.preload = 'auto'; tags[k] = e; }); };
  A.clips = clips;
  A.clip = (k, o = {}) => { A.duck(o.duck || 1.2); if (clips[k]) return A.play(clips[k], { pri: true, gap: 0, slow: false, ref: 16, verb: k === 'fus', ...o }); const e = tags[k]; if (e && A.ready) { let g = o.vol === undefined ? 1 : o.vol; if (o.x !== undefined) g *= place(o.x, o.y || 0, o.z, 16).g; if (g > 0.02) { const c = e.cloneNode(); c.volume = clamp(g * HY.save.opt.sfx, 0, 1); if (o.at) c.currentTime = o.at; c.play().catch(() => {}); return { stop: () => c.pause() }; } } return null; };

  const songs = {}; let cur = null, el = null, want = '';
  const song = (f) => (songs[f] = songs[f] || fetchBuf(`assets/audio/${f}.mp3`).then((b) => { // files carry extra music on both sides of the loop, so any encoder padding is harmless
    const L = (HY.songLen && HY.songLen[f]) || b.duration; return { b, a: L < b.duration ? 0.12 : 0, L }; }).catch((e) => { delete songs[f]; return { tag: `assets/audio/${f}.mp3`, e }; }));
  A.music = (f, o = {}) => {
    if (want === f) return; want = f; A.track = f; if (!A.ready) return; const fadeT = o.fade || 0.5; if (cur) { const c = cur; cur = null; c.v.gain.setTargetAtTime(0, ctx.currentTime, fadeT / 3); try { c.s.stop(ctx.currentTime + fadeT * 2); } catch (e) { /* gone */ } } if (el) { el.pause(); el = null; } if (!f) return;
    song(f).then((g) => { if (want !== f) return; if (g.tag) { el = new Audio(g.tag); el.loop = true; el.volume = clamp(HY.save.opt.music * 0.5, 0, 1); el.play().catch(() => {}); return; } const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = g.b; s.loop = true; s.loopStart = g.a; s.loopEnd = g.a + g.L; v.gain.value = 0; v.gain.setTargetAtTime(o.vol || 1, ctx.currentTime, fadeT / 3); s.connect(v); v.connect(musDuck); s.start(0, g.a + (o.at === undefined ? 0 : o.at % g.L)); cur = { s, v, f }; });
  };
  A.preload = (f) => { if (A.ready) song(f); };
  A.retry = () => { const f = want; want = ''; A.music(f); };
  // browsers only allow sound after a tap, click or key, so the title music waits for the first one
  const wake = () => { if (!A.ready) { A.init(); if (A.ready) A.retry(); } else if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
})();
