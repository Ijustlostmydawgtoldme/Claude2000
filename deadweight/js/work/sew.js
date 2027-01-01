// Runs on its own thread: builds costumes, so that the picture never stops while a new fighter is prepared.
'use strict';
(() => {
  const at = '../', files = ['core/util.js', 'body/skeleton.js', 'body/rig.js', 'data/model.js', 'data/fit.js', 'data/balance.js', 'view/model.js', 'sim/physics.js', 'sim/ragdoll.js', 'sim/motor.js', 'sim/moves.js', 'sim/world.js', 'sim/combat.js', 'sim/reach.js', 'sim/shots.js', 'sim/ai.js', 'sim/powers.js', 'view/shape.js', 'view/dress.js', 'units/kit.js', 'units/a_stock.js', 'units/b_arch.js', 'units/c_anime.js', 'units/d_heroes.js', 'units/e_action.js', 'units/f_monsters.js'];
  const list = []; let up = false, busy = false; const say = (m, t) => globalThis.postMessage(m, t || []);
  // pictures on the clothes, four in one
  const paint = (c) => { if (!c.decals.length) return null; const S = 256, cv = new OffscreenCanvas(S * 2, S * 2), g = cv.getContext('2d'), glow = [0, 0, 0, 0]; c.decals.forEach((d, i) => { if (i > 3) return; g.save(); g.beginPath(); g.rect((i & 1) * S, (i >> 1) * S, S, S); g.clip(); g.translate((i & 1) * S, (i >> 1) * S); d.draw(g, S); g.restore(); glow[i] = d.glow || 0; }); return { pic: cv.transferToImageBitmap(), glow }; };
  const next = () => {
    if (!up || busy || !list.length) return; busy = true; const id = list.shift(), DW = globalThis.DW; try { const c = DW.costume(id), o = {}, t = []; for (const k in c) if (k !== 'decals') { o[k] = c[k]; if (ArrayBuffer.isView(c[k])) t.push(c[k].buffer); } o.decals = []; o.art = paint(c); if (o.art) t.push(o.art.pic); DW.sewn.delete(id); say({ id, c: o }, t); } catch (e) { DW.sewn.delete(id); say({ id, bad: String((e && e.message) || e) }); } busy = false; if (list.length) setTimeout(next, 0);
  };
  globalThis.onmessage = (e) => { const { want, first } = e.data; for (const id of want) { const k = list.indexOf(id); if (k >= 0) { if (!first) continue; list.splice(k, 1); } if (first) list.unshift(id); else list.push(id); } next(); };
  try { globalThis.B3 = {}; globalThis.importScripts(...files.map((f) => at + f)); if (typeof OffscreenCanvas === 'undefined') throw new Error('no canvas on this thread'); new OffscreenCanvas(4, 4).getContext('2d').fillRect(0, 0, 1, 1); up = true; say({ up: true }); next(); } catch (e) { say({ dead: String((e && e.message) || e) }); }
})();
