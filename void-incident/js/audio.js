// Playback: sound effects, and music that can be slowed, muffled, stuttered and stopped dead.
'use strict';
(() => {
  const VI = window.VI, U = VI.u, O = VI.save.opt; let ctx = null, out, sB, mB, filt, duck; const bufs = {}, last = {}; let voices = 0;
  const get = (n) => { if (bufs[n] !== undefined) return bufs[n]; if (!VI.sfxFn[n]) { console.warn('no sound', n); return (bufs[n] = null); } const d = VI.sfxMake(n), b = ctx.createBuffer(1, d.length, VI.sfxSR); b.copyToChannel(d, 0); return (bufs[n] = b); };
  const M = (VI.mus = { name: '', bpm: 120, rate: 1, step: () => {}, want: null });
  VI.audioOn = () => {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }); } catch (e) { return; } VI.actx = ctx;
    out = ctx.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 6; out.attack.value = 0.004; out.release.value = 0.14; out.connect(ctx.destination); sB = ctx.createGain(); sB.connect(out); mB = ctx.createGain(); duck = ctx.createGain(); filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 20000; filt.connect(duck); duck.connect(mB); mB.connect(out); VI.volume();
    const names = Object.keys(VI.sfxFn); let i = 0; const step = () => { const t = performance.now(); while (i < names.length && performance.now() - t < 7) get(names[i++]); if (i < names.length) setTimeout(step, 24); }; step(); if (M.want) { const w = M.want; M.name = ''; M.play(w[0], w[1]); }
  };
  VI.volume = () => { if (!ctx) return; sB.gain.setTargetAtTime(O.sfx * 0.85, ctx.currentTime, 0.03); mB.gain.setTargetAtTime(O.mus * 0.72, ctx.currentTime, 0.03); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => VI.audioOn(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
  // v volume, r pitch, p pan, gap: shortest time between two of the same sound
  VI.snd = (n, o = {}) => { if (!ctx || ctx.state !== 'running' || voices > 30) return; const t = ctx.currentTime; if (t - (last[n] || -1) < (o.gap === undefined ? 0.03 : o.gap)) return; const b = get(n); if (!b) return; last[n] = t; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = (o.r || 1) * (o.j === 0 ? 1 : 1 + U.rnd(-0.04, 0.04)); g.gain.value = o.v === undefined ? 0.8 : o.v; s.connect(g); let q = g; if (o.p && ctx.createStereoPanner) { q = ctx.createStereoPanner(); q.pan.value = U.clamp(o.p, -1, 1); g.connect(q); } q.connect(sB); s.start(t + (o.d || 0)); voices++; s.onended = () => voices--; return s; };

  // ---- music: files carry a little extra on both sides of the loop, so the seam is inaudible ----
  const songs = {}; let cur = null, tag = null;
  const keep = []; // the last four songs stay in memory: unpacked, each of them takes more than 20 MB
  const load = (f) => { const i = keep.indexOf(f); if (i >= 0) keep.splice(i, 1); keep.push(f); if (keep.length > 4) delete songs[keep.shift()]; return (songs[f] = songs[f] || fetch(`assets/audio/${f}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).catch((e) => { delete songs[f]; return null; })); };
  const info = (f) => (VI.songs && VI.songs[f]) || { bpm: 120, len: 0 };
  M.load = (f) => { if (ctx) load(f); };
  M.play = (f, o = {}) => {
    M.want = [f, o]; if (M.name === f && !o.force) return; M.name = f; M.bpm = info(f).bpm; M.t0 = null; if (!ctx) return; M.cut(o.out === undefined ? 0.25 : o.out); if (!f) return; M.rate = 1; M.muffle(0, 0.01);
    load(f).then((b) => { if (M.name !== f) return; if (!b) { tag = new Audio(`assets/audio/${f}.mp3`); tag.loop = true; tag.volume = O.mus * 0.5; tag.play().catch(() => {}); return; } const s = ctx.createBufferSource(), g = ctx.createGain(), I = info(f), a = I.len && I.len < b.duration ? 0.12 : 0; s.buffer = b; s.loop = !o.once; if (I.len) { s.loopStart = a; s.loopEnd = a + I.len; } g.gain.value = 0; g.gain.setTargetAtTime(o.v || 1, ctx.currentTime, (o.fade || 0.02) / 3 + 0.001); s.connect(g); g.connect(filt); s.start(0, a + (o.at || 0)); cur = { s, g, f }; M.t0 = ctx.currentTime - (o.at || 0); });
  };
  M.cut = (fade = 0.05) => { if (tag) { tag.pause(); tag = null; } if (!cur) return; const q = cur; cur = null; try { q.g.gain.cancelScheduledValues(ctx.currentTime); q.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3 + 0.001); q.s.stop(ctx.currentTime + fade * 2 + 0.02); } catch (e) { /* gone */ } };
  M.stop = (fade = 0.3) => { M.want = null; M.name = ''; if (ctx) M.cut(fade); };
  M.speed = (r, t = 0.1) => { M.rate = r; if (cur) cur.s.playbackRate.setTargetAtTime(Math.max(0.001, r), ctx.currentTime, t / 3 + 0.001); };
  M.muffle = (k, t = 0.15) => { if (ctx) filt.frequency.setTargetAtTime(k <= 0 ? 20000 : 20000 * Math.pow(0.012, k), ctx.currentTime, t / 3 + 0.001); };
  M.duck = (k, t = 0.1) => { if (ctx) duck.gain.setTargetAtTime(k, ctx.currentTime, t / 3 + 0.001); };
  // the crash: the song gets stuck on a tiny piece of itself
  M.stutter = (len = 0.11) => { if (!cur || !ctx) return; const b = cur.s.buffer, at = ((ctx.currentTime - (M.t0 || 0)) % Math.max(1, b.duration - 1)) + 0.1; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = at; s.loopEnd = at + len; g.gain.value = 0.9; s.connect(g); g.connect(filt); M.cut(0.005); s.start(0, at); cur = { s, g, f: 'stuck' }; M.name = 'stuck'; };
  // seconds until the next beat (or group of beats), so attacks can land on the music
  M.next = (n = 1) => { const L = (60 / M.bpm) * n; if (!ctx || M.t0 === null || M.t0 === undefined || M.rate !== 1) return 0; const t = (ctx.currentTime - M.t0) % L; return L - t; };
})();
