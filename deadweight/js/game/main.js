// Ties everything together: starting up, the clock, and the way from the title to a battle and back.
'use strict';
(() => {
  const DW = globalThis.DW, { V, on, emit, attempt, clamp, damp, gfx: G, world: W, cam: C, cine: N, place: P, hero: H, input: X, ui: U, store: S, tailor: T, map: M, sound: Z } = DW, { min, max, abs, floor } = Math, $ = (id) => document.getElementById(id);
  const A = (DW.game = { up: false, state: 'load', mode: 'sandbox', paused: false, speed: 1, busy: false, layout: [], words: {} }), curtain = $('curtain'), cardT = document.createElement('h2'), cardP = document.createElement('p'), card = document.createElement('div'); card.className = 'card'; card.append(cardT, cardP); curtain.append(card);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 120); });
  const WORDS = { sandbox: { again: 'Restart the battle', edit: 'Change armies' } };

  // ---- behind the curtain ---- the picture goes black, something heavy happens, the picture comes back
  A.veil = async (job, name, text) => { if (A.busy) return false; A.busy = true; if (Z && Z.score && Z.score.on) Z.score.on(3.2); curtain.classList.toggle('named', !!name); cardT.textContent = name || ''; cardP.textContent = text || ''; curtain.classList.add('on'); await sleep(A.up ? 320 : 0); await frame(); const t = performance.now(); try { await job(); } catch (e) { DW.slip(e, 'scene change'); } if (A.up && !A.stop) { DW.attempt('first picture', draw, 0.001); acc = 0; } if (name) await sleep(max(0, 900 - (performance.now() - t))); await frame(); await frame(); last = performance.now(); curtain.classList.remove('on'); A.busy = false; return true; };
  const loadMap = (id) => { if (M.id !== id) M.load(DW.MAPS[id] ? id : DW.MAPORDER[0]); }, looks = (l) => { const s = new Set(), add = (id) => { const k = T.look(id); s.add(k); if (DW.LOOKS[k + '2']) s.add(k + '2'); }; for (const e of l) { const id = typeof e === 'string' ? e : e.id, d = DW.UNITS[id]; add(id); if (d && d.calls) d.calls.forEach(add); } return [...s]; }; // with the second clothes and with whom they call
  // only the costumes that may be needed stay on the graphics card
  const tidy = (more = []) => { if (DW.army.types.size > 40) { const s = new Set(more); for (const u of W.units) if (u.e) { s.add(u.e.id); s.add(u.e.id + '2'); } DW.army.forget(s); } }; A.tidy = tidy;

  // ---- title ---- two champions in the evening light, again and again
  const PAIRS = [['stormking', 'blackhelm'], ['paragon', 'pitlord'], ['samurai', 'knight'], ['jadewarden', 'ironbaron'], ['zenkai', 'fury'], ['ghostofwar', 'reaper'], ['mooncutter', 'onewing'], ['gargoyle', 'wildcard']]; let duel = 0, demo = null;
  // looks for a place with an open view, the evening sun behind the two if possible
  const stage = (z, big) => { const sun = ((DW.sky.now && DW.sky.now.sun ? DW.sky.now.sun[0] : 90) * Math.PI) / 180, sx = Math.sin(sun), asp = innerWidth / innerHeight, r = asp < 1 ? (z + 0.95 * big) / (0.296 * Math.min(1.75, 1.25 / asp) * asp) : (4.9 + z) * big ** 0.8; let best = null, low = 1e9; for (const [x, c] of [[0, 0], [6, 0], [-6, 0], [11, 2], [-11, -2], [3, 6], [-3, -6], [15, 0], [-15, 0], [8, 7], [-8, -7]]) { if (P.spot(x, c - z, big) === null || P.spot(x, c + z, big) === null) continue; const y = W.ground(x, c, 40) || 0; for (const s of [1, -1]) { const q = [x, y + 1.1 * big, c], e = [[r, 0.5, -1.6], [r * 0.92, 0.6, 0], [r * 0.84, 0.72, 1.5]].map(([a, h, b]) => { const p = [x + s * a, 0, c + b]; p[1] = C.floor(p[0], p[2], y + 2) + h; return p; }); let k = 0.35 * (1 + sx * s) + 0.02 * abs(x); for (const p of e) { k += C.hidden(p, q) + C.hidden(p, [x, q[1], c - z]) + C.hidden(p, [x, q[1], c + z]); if (abs(p[1] - y) > 1.6) k += 2; } if (k < low) { low = k; best = { x, c, y, a: e[0], b: e[2] }; } } } return best || { x: 0, c: 0, y: 0, a: [r, 0.5, -1.6], b: [r, 0.7, 1.5] }; };
  const act = () => {
    const [a, b] = PAIRS[duel++ % PAIRS.length]; W.clear(); C.noBars = true; N.moves = false; const big = max(DW.UNITS[a].size || 1, DW.UNITS[b].size || 1), z = innerWidth < innerHeight ? 1.5 * big : M.zone[1] * 0.3, o = stage(z, big); W.spawn(DW.UNITS[a], 0, o.x, o.c - z, 0); W.spawn(DW.UNITS[b], 1, o.x, o.c + z, Math.PI); demo = { t: 0, go: false, end: 0, o }; T.want(looks(PAIRS[duel % PAIRS.length]), true);
    C.toFree(); C.play([{ ...C.glide({ p: o.a, to: [o.x, o.y + 1.18 * big, o.c + 0.2] }, { p: o.b, to: [o.x, o.y + 1.14 * big, o.c - 0.1] }, { time: 9, fov: 33, blur: 0.4, ease: 0 }), bars: 0 }], { name: 'title', fixed: true, back: false, done: () => { if (A.state !== 'title') return; demo.go = true; W.start(); C.director(); } });
  };
  const show = (dt) => { if (!demo) return; demo.t += dt; const f = G.fx; if (demo.end) { f.fade = clamp(f.fade + dt * 1.1, 0, 1); if (f.fade >= 1) { const n = looks(PAIRS[duel % PAIRS.length]); if (n.every((id) => T.ready.has(id))) { f.fade = 1; act(); } } } else { f.fade = max(0, f.fade - dt * 1.2); if (demo.go && ((W.over && W.time - W.over.at > 4) || demo.t > 75)) demo.end = 1; } };
  const items = () => [['The Long Night', S.best ? `Your best: wave ${S.best}` : 'One army, wave after wave', () => DW.night.open()], ['Sandbox', 'Any army against any army', () => A.sandbox()], ['Settings', '', () => U.settings(), true], ['Credits', '', () => U.credits(), true]]; A.items = items;
  const titleNow = () => { H.off(true); X.unlock(); P.on = false; P.border(false); P.rules = null; A.plan = null; W.endless = false; A.mode = 'title'; A.state = 'title'; A.paused = false; A.speed = 1; loadMap('field'); M.mood(); G.fx.fade = 0; act(); U.title(A.items()); };
  A.title = () => A.veil(async () => { W.clear(); await T.need(looks(PAIRS[duel % PAIRS.length])); titleNow(); });
  const leaveTitle = () => { demo = null; G.fx.fade = 0; C.noBars = false; S.apply(); };

  // ---- sandbox ----
  const army = (b) => (b.l ? b.l : P.line(DW.roll(b.a), 0).concat(P.line(DW.roll(b.b), 1)));
  // o: another way to play than the sandbox (see game/night.js): its plan, words, rules, light
  const editNow = (l, o = {}) => { leaveTitle(); H.off(true); X.unlock(); A.plan = o.plan || null; A.mode = o.mode || 'sandbox'; A.words = o.words || WORDS.sandbox; P.rules = o.rules || null; A.state = 'edit'; A.paused = false; W.endless = false; M.mood(o.sky); W.clear(); tidy(); P.on = true; P.set(l); P.border(true); C.normal(); C.toFree(); C.home(0); U.edit(o.ui); }; A.edit = editNow; const reopen = (l) => (A.plan ? A.plan.edit(l) : editNow(l));
  A.sandbox = () => { const s = S.last.l && S.last.l.length ? S.last : DW.BATTLES[0]; return A.battle(s); };
  // b: a saved or ready battle
  A.battle = (b) => { const id = DW.MAPS[b.map] ? b.map : M.id, far = M.id !== id || A.state === 'title', m = DW.MAPS[id]; return A.veil(async () => { loadMap(id); const l = army(b); await T.need(looks(l)); editNow(l); }, far ? m.name : '', far ? m.text : ''); };
  A.travel = (id) => { const l = P.layout(), m = DW.MAPS[id]; return A.veil(() => { loadMap(id); reopen(l); }, m.name, m.text); };
  A.random = (money) => { const l = P.line(P.random(money, { n: min(16, S.cap() / 2) }), 0).concat(P.line(P.random(money, { n: min(16, S.cap() / 2) }), 1)); return A.veil(async () => { await T.need(looks(l)); P.hist.length = 0; P.set(l); }); };
  on('army', () => { if (A.state === 'edit' && A.mode === 'sandbox') { S.last = { map: M.id, l: P.layout() }; S.keep(); } });

  // ---- a battle ----
  let cast = []; const begin = () => { A.state = 'fight'; A.paused = false; P.on = false; P.at = null; P.border(false); cast = W.units.slice(); A.cast = cast; T.want(looks(cast.map((u) => u.def.id)), true); X.reset(); U.fight(); };
  const roll = () => { const u = P.wish && !P.wish.gone ? P.wish : null; W.start(); if (u) { if (!X.touch && X.locked === false) X.lock(); H.on(u); } else if (S.set.cam === 'director') C.director(); else C.toFree(); U.marks(); };
  A.fight = (quick) => { if (A.state !== 'edit' || A.busy) return; const alone = P.rules && P.rules.alone; if (!W.count(0) || (!W.count(1) && !alone)) { U.say(alone ? 'Your side needs a fighter' : 'Both sides need a fighter'); return; } if (P.picked) P.pick(null); const w = P.wish; A.layout = P.layout().map((e) => e); if (w) { const k = W.units.filter((u) => !u.master && !u.dead).indexOf(w); if (A.layout[k]) A.layout[k].hero = 1; } if (A.plan && A.plan.fight) { A.plan.fight(quick, w); return; } begin(); P.wish = w; if (quick) roll(); else N.before(roll); emit('battle'); };
  A.pause = (v) => { if (A.state !== 'fight' && A.state !== 'over') return; A.paused = v === undefined ? !A.paused : v; if (A.paused) X.reset(); U.marks(); emit('paused', A.paused); };
  A.again = () => A.plan && A.plan.again ? A.plan.again() : A.veil(() => { H.off(true); W.clear(); P.set(A.layout, { any: true, cap: A.layout.length }); begin(); const l = A.layout.findIndex((e) => e.hero); if (l >= 0) P.wish = W.units[l] || null; roll(); emit('battle'); });
  A.back = () => A.veil(() => { reopen(A.layout); });
  on('finished', (r) => { if (A.state !== 'fight' || A.mode === 'title') return; const p = A.plan; if (p && p.ended && p.ended(r, cast) === false) return; A.end(r, p && p.over ? p.over(r) : {}); });
  A.who = (u) => ({ id: u.as[0], team: u.as[1], kills: u.kills, dealt: u.dealt, stands: !u.dead && !u.gone && u.team === u.as[1] }); // as what and for whom he came: the dead may have been raised by the other side
  A.best = () => cast.concat(W.units.filter((u) => !u.master && !cast.includes(u))).map(A.who).sort((a, b) => b.dealt + b.kills * 150 - a.dealt - a.kills * 150);
  A.end = (r, o = {}) => { A.state = 'over'; const was = H.u; A.was = !!was; A.side = was ? was.team : 0; H.off(true); X.unlock(); A.speed = 1; if (C.mode !== 'free' || was) C.director(); U.over(r, { top: A.best(), ...o }); emit('ended', r); };
  A.quality = () => { const t = S.tier(); if (t === G.tier) return; const redo = () => { const id = M.id, st = A.state, l = st === 'edit' ? P.layout() : A.layout; G.setTier(t); G.scale = 1; M.load(M.retier || id); if (st === 'title') titleNow(); else reopen(l); DW.stage.update(1, 0.016); DW.army.flush(); warm(); }; if (A.state === 'fight') U.say('The new quality begins after this battle'); A.veil(redo); };

  // ---- the clock ----
  let last = performance.now(), acc = 0, cost = 3; const now = C.now, far = [0, 0, 0];
  const lens = () => { const c = G.cam, w = G.w, h = G.h, t = A.state === 'title', k = t ? w + 'x' + h : ''; if (A.lens === k) return; A.lens = k; if (!t) c.clearViewOffset(); else if (w > h) c.setViewOffset(w, h, -0.2 * w, -0.05 * h, w, h); else c.setViewOffset(w, h, 0, 0.07 * h, w, h); };
  const light = () => { let d, r; if (C.mode === 'free' && !C.scene) { V.sub(far, now.to, now.p); V.norm(far, far); const up = now.p[1] - C.floor(now.p[0], now.p[2], now.p[1]); d = clamp(up / max(0.12, -far[1]), 5, 42); } else { V.sub(far, now.to, now.p); d = clamp(V.len(far), 1, 50); V.norm(far, far); } r = clamp(d * 0.9, 12, 40); DW.sky.shadow(now.p[0] + far[0] * d, now.p[1] + far[1] * d, now.p[2] + far[2] * d, r); };
  // one step of the battle. Only if the engine itself gives up again and again is there nothing left to go on with
  let fell = 0; const step = () => { try { W.step(W.DT); fell = 0; } catch (e) { DW.slip(e, 'engine'); if (++fell > 12) A.lost('The battle broke off', 'The physics stopped working.'); } attempt('cloth', DW.cape.step, W.DT); };
  // every part of a picture is done for itself: if one of them fails, the others go on
  const draw = (rdt) => {
    attempt('input', X.poll, rdt); const run = A.paused ? 0 : 1, c = attempt('clock', C.time, rdt * run), k = (c >= 0 ? c : 1) * (C.scene ? 1 : A.speed) * run; attempt('scenes', N.tick, rdt * run); let dt = rdt * k, a;
    if (N.film) { const d = attempt('film', N.step, rdt * run); if (d === undefined) C.stop(); dt = d || 0; a = N.alpha; } else { acc += dt; const lim = clamp(floor(24 / cost), 1, 5); let n = 0; while (acc >= W.DT && n < lim) { attempt('remember', DW.stage.remember); const t = performance.now(); step(); cost += (min(40, performance.now() - t) - cost) * 0.05; acc -= W.DT; n++; if (N.film) break; } if (acc > W.DT) acc = min(acc, W.DT * 0.99); a = acc / W.DT; }
    if (A.state === 'title') attempt('title', show, rdt); attempt('fighters', DW.stage.update, a, dt, rdt); attempt('pieces', DW.breaks.draw, a); attempt('camera', C.update, rdt, dt); lens(); attempt('cloth', DW.cape.write, a); attempt('effects', DW.magic.draw, dt, rdt, a); attempt('places', P.draw, rdt); attempt('light', light); attempt('army', DW.army.flush); G.render(W.time, dt); attempt('words', U.tick, rdt); if (Z && Z.frame) attempt('sound', Z.frame, rdt, N.film ? C.k : k, C.k);
  }; A.draw = draw;
  // everything that a battle may show is drawn once behind the curtain. Otherwise the graphics card would stop to prepare it in the middle of a fight.
  // Two pictures, because the shadows of the first one are still made without knowing the lights
  const warm = () => attempt('getting ready', () => { const F = DW.fx, c = G.cam, e = c.matrixWorld.elements, p = [c.position.x - e[8] * 3, c.position.y - e[9] * 3, c.position.z - e[10] * 3], rest = DW.army.warm(); G.render(W.time, 0.016); F.begin(0); F.sample(p); F.end(0); DW.cape.warm(); G.render(W.time, 0.016); G.warm(); rest(); F.clear(); F.wipe(); });
  A.lost = (title, why) => { if (A.stop) return; A.stop = true; S.now(); U.dialog(title, U.h('div', {}, U.h('p', { text: why + ' Your armies are saved.' }), U.btn('Start again', 'again', () => location.reload())), { fixed: true }); };
  // long pauses in a fight are written down with what happened just before (see the report in the settings)
  const trace = []; A.pauses = []; let fresh = 0; on('fx', (kind) => { if (trace[trace.length - 1] !== kind) { trace.push(kind); if (trace.length > 5) trace.shift(); } }); document.addEventListener('visibilitychange', () => { fresh = 0; });
  const pause = (ms) => { if (A.state !== 'fight' || A.paused) fresh = 0; else if (++fresh > 20 && ms > 250 && A.pauses.length < 40) A.pauses.push(`${W.time.toFixed(1)} s: ${Math.round(ms)} ms${C.scene ? ' scene ' + (C.scene.o.name || '') : ''}${N.film ? ' replay' : ''}, after ${trace.join(', ')}`); };
  let dark = 0; const loop = (t) => { requestAnimationFrame(loop); if (A.stop) return; const ms = t - last; if (ms < 4) return; last = t; if (A.busy) { fresh = 0; if (Z && Z.score) Z.score.tick(ms / 1000); return; } try { draw(clamp(ms / 1000, 0.001, 0.1)); dark = 0; } catch (e) { DW.slip(e, 'picture'); if (++dark > 90) A.lost('The picture was lost', 'This device stopped drawing.'); } pause(ms); G.watch(ms, !document.hidden && !A.busy); if (A.up && S.set.quality === 'auto') slowly(); };
  // still too slow with a small picture: one step down next time, and after this battle
  let poor = 0; const slowly = () => { if (G.avg > 27 && G.scale <= 0.56) poor++; else poor = max(0, poor - 2); if (poor > 240 && G.tier !== 'low') { poor = 0; S.seen.tier = G.tier === 'high' ? 'mid' : 'low'; S.keep(); A.slower = true; } if (A.slower && (A.state === 'edit' || A.state === 'title') && !A.busy && !document.querySelector('dialog[open]')) { A.slower = false; A.quality(); } };

  // ---- starting up ----
  const measure = async () => { // how fast is this graphics card?
    if (S.set.quality !== 'auto' || S.seen.tier) return; const gl = G.r.getContext(), px = new Uint8Array(4), one = () => { const t = performance.now(); G.render(W.time, 0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; for (;;) { one(); await frame(); let b = one(); if (b < 500) { await frame(); b = (one() + one() + one()) / 3; } A.ms = b; if (b < 24 || G.tier === 'low') break; G.setTier(b > 70 ? 'low' : G.tier === 'high' ? 'mid' : 'low'); M.load(M.retier); W.clear(); DW.stage.update(1, 0.016); warm(); } S.seen.tier = G.tier; S.keep();
  };
  const boot = async () => {
    const load = window.loading; try {
      load(0.62, 'Lighting the sky'); await frame(); G.init($('view'), S.tier()); await DW.phys.init(); DW.army.init(); DW.fx.init(); S.apply(); X.init($('view')); const first = looks(PAIRS[0]); T.want(first, true); load(0.68, DW.MAPS.field.name); await frame(); M.load('field'); load(0.84, 'Dressing the fighters'); await T.need(first, (k, n) => load(0.84 + (0.1 * k) / n)); load(0.95, 'Measuring this device'); await frame(); G.resize(); for (const id of first) T.hang(id); C.put([6, 1.2, -2], [0, 1.1, 0]); C.update(0.016, 0.016); light(); DW.army.flush(); DW.theModel(); warm(); await measure(); load(1, 'Ready');
      A.busy = false; titleNow(); A.up = true; last = performance.now(); requestAnimationFrame(loop); await frame(); await frame(); curtain.classList.remove('on'); setTimeout(() => $('opening').remove(), 900); T.want(looks(army(S.last.l && S.last.l.length ? S.last : DW.BATTLES[0]))); if (Z) Z.load(); emit('ready');
    } catch (e) { console.error(e); window.failed(window.WebGL2RenderingContext ? 'The game could not start: ' + String((e && e.message) || e).slice(0, 140) : 'The game needs a browser with WebGL 2. Please try another browser.'); }
  };
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); A.lost('The picture was lost', 'The graphics card stopped drawing.'); });
  addEventListener('pagehide', () => S.now()); A.sleep = sleep; A.looks = looks; A.loadMap = loadMap; A.army = army; A.leaveTitle = leaveTitle; A.begin = begin; A.roll = roll; void abs; void damp;
  // when a newer version of the page arrives, go on where the player was
  const hot = window.claude && window.claude.hot, start = (d) => { boot().then(() => { if (A.up && d && d.at === 'sandbox') A.sandbox(); }); }; if (hot && hot.snapshot) hot.snapshot(() => ({ at: A.state === 'title' || A.state === 'load' ? '' : A.mode })); if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
