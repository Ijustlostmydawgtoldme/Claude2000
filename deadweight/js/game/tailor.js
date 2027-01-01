// Orders costumes from the sewing thread (js/work/sew.js). Without such a thread they are made here, one at a time between two pictures.
'use strict';
(() => {
  const DW = globalThis.DW, { emit } = DW, B = (DW.tailor = { ready: new Set(), asked: new Set(), failed: false }); let w = null, up = false, last = 0; const local = [], waits = [];
  const sewHere = (id) => { try { DW.costume(id); } catch (e) { DW.slip(e, 'costume ' + id); const c = [...DW.sewn.values()][0]; if (c) DW.sewn.set(id, { ...c, id }); } }; // at worst he wears somebody else's
  const look = (id) => { const d = DW.UNITS[id]; return (d && d.look) || id; }; B.look = look;
  const done = (id) => { B.ready.add(id); B.asked.delete(id); for (let i = waits.length - 1; i >= 0; i--) { const q = waits[i]; if (q.ids.delete(id)) q.tick(q.n - q.ids.size, q.n); if (!q.ids.size) { waits.splice(i, 1); q.go(); } } emit('sewn', id); };
  const fail = (why) => { if (B.failed) return; B.failed = true; B.why = why; if (w) { try { w.terminate(); } catch (e) { /* gone */ } w = null; } for (const id of B.asked) local.push(id); pump(); };
  try { w = new Worker('js/work/sew.js'); w.onmessage = (e) => { const m = e.data; last = performance.now(); if (m.up) { up = true; return; } if (m.dead) { fail(m.dead); return; } if (m.bad) { console.warn('costume', m.id, m.bad); sewHere(m.id); done(m.id); return; } if (!B.ready.has(m.id)) { if (!DW.sewn.has(m.id)) { m.c.id = m.id; DW.sewn.set(m.id, m.c); } done(m.id); } }; w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); fail('no thread'); }; } catch (e) { fail(String(e)); }
  // ids: names of looks. first: these before everything else
  B.want = (ids, first) => { const l = [...new Set(ids)].filter((id) => DW.LOOKS[id] && !B.ready.has(id) && (first || !B.asked.has(id))); if (!l.length) return; for (const id of l) B.asked.add(id); if (w) w.postMessage({ want: first ? l.reverse() : l, first: !!first }); else for (const id of l) { const k = local.indexOf(id); if (k >= 0) local.splice(k, 1); if (first) local.unshift(id); else local.push(id); } pump(); };
  // waits until all of them hang ready; tick(done, all) tells how far it is
  B.need = (ids, tick = () => {}) => new Promise((go) => { const set = new Set(ids.filter((id) => DW.LOOKS[id] && !B.ready.has(id))); if (!set.size) { go(); return; } waits.push({ ids: set, n: set.size, tick, go }); B.want([...set], true); last = performance.now(); watch(); });
  const watch = () => { if (!w || !waits.length) return; if (performance.now() - last > (up ? 15000 : 30000)) { fail('silent'); return; } setTimeout(watch, 1000); };
  // the slow way, if there is no thread: one costume, then a few pictures of rest
  let busy = false; const pump = () => { if (busy || w) return; busy = true; const step = () => { const id = local.shift(); if (id === undefined) { busy = false; return; } if (!B.ready.has(id)) { sewHere(id); done(id); } setTimeout(step, waits.length ? 0 : 140); }; setTimeout(step, 0); };
  B.hang = (id) => { if (B.ready.has(id)) DW.army.type(id); };
  void up;
})();
