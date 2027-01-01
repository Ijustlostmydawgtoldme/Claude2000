// What is remembered in this browser: settings, progress and armies. Works without storage too.
'use strict';
(() => {
  const DW = globalThis.DW, KEY = 'deadweight.v1';
  const D = { set: { quality: 'auto', blood: true, calm: false, moves: true, intro: true, final: true, story: true, music: 0.6, sound: 0.9, sens: 1, cam: 'director' }, done: {}, best: 0, secret: false, last: {}, slots: [null, null, null, null], night: {}, story: { at: 0, loops: 0, tries: {}, l: {}, seen: {}, all: false }, seen: {} };
  const S = (DW.store = JSON.parse(JSON.stringify(D)));
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') for (const k in D) if (o[k] !== undefined) S[k] = D[k] && typeof D[k] === 'object' && !Array.isArray(D[k]) ? { ...D[k], ...o[k] } : o[k]; } catch (e) { /* no storage */ }
  let t = 0; S.keep = () => { clearTimeout(t); t = setTimeout(S.now, 300); };
  S.now = () => { const o = {}; for (const k in D) o[k] = S[k]; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* no storage */ } };
  // settings that other parts of the game read
  S.apply = () => { const s = S.set; DW.fx.blood = DW.stage.blood = s.blood; DW.cam.calm = DW.fx.calm = s.calm; DW.cam.sens = s.sens; DW.cine.moves = s.moves; DW.cine.intro = s.intro; DW.cine.final = s.final; for (const u of DW.world.units) u.woundS = -1; if (DW.sound && DW.sound.mix) DW.sound.mix(s.sound, s.music); };
  S.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  S.tier = () => { const q = S.set.quality; if (q !== 'auto') return q; if (S.seen.tier) return S.seen.tier; return S.touch ? 'low' : 'high'; };
  S.cap = () => ({ high: 60, mid: 60, low: 40 })[DW.gfx.tier || 'high'];
})();
