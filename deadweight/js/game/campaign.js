// The campaign: twelve battles in four chapters, told by the Looper. Whoever is beaten joins. Whoever loses is taken back to the moment before the battle.
'use strict';
(() => {
  const DW = globalThis.DW, { on, emit, world: W, place: P, cine: N, cam: C, hero: H, input: X, ui: U, store: S, tailor: T, map: M, scene: F, story: Y } = DW, { min, max, round } = Math, B = Y.battles, A = () => DW.game;
  const Q = (DW.campaign = { i: 0, foe: null, shown: false, won: null }), st = () => S.story, here = () => A().plan === Q, at = () => min(st().at || 0, B.length), cost = (l) => l.reduce((s, e) => s + DW.UNITS[e.id].cost, 0);
  const WORDS = ['no time', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times', 'ten times', 'eleven times', 'twelve times'], times = (n) => WORDS[n] || `${n} times`; Q.times = times;

  // ---- what you have ---- whoever was beaten walks with you. After every defeat the Looper remembers a bit more
  const pool = (Q.pool = (i) => { const n = max(i, at()), s = new Set(Y.first); B.slice(0, n).forEach((b) => b.joins.forEach((id) => s.add(id))); for (const [k, id] of Y.later) if (n >= k) s.add(id); return DW.ORDER.filter((id) => s.has(id)); });
  const purse = (Q.purse = (i) => round((B[i].budget * (1 + 0.05 * min(10, st().tries[i] || 0))) / 10) * 10);
  const foes = (Q.foes = (i) => { const b = B[i]; return P.line(DW.roll(b.foes), 1).map((e) => (b.at && b.at[e.id] ? { ...e, x: b.at[e.id][0], z: b.at[e.id][1] } : { ...e, z: e.z + (b.back || 0) })); });
  const mates = (i) => { const l = []; for (let k = min(i, B.length) - 1; k >= 0 && l.length < 2; k--) for (const id of B[k].joins) if (l.length < 2 && (DW.UNITS[id].size || 1) < 1.3) l.push(id); for (const id of Y.first) if (l.length < 2) l.push(id); return l; }; // two who stand beside the Looper

  // ---- story scenes ---- s: { map, sky, cast, write }, o: { done, hold, name, text, ms, level }
  const quiet = (state) => { const a = A(); a.leaveTitle(); H.off(true); X.unlock(); a.plan = Q; a.mode = 'campaign'; a.words = Y.words; a.state = state; a.paused = false; a.speed = 1; W.endless = false; P.on = false; P.border(false); P.rules = null; };
  Y.words = { again: 'Begin this battle again', edit: 'Change the army', camp: 'Back to the camp' };
  Q.film = (s, o = {}) => A().veil(async () => { const a = A(); quiet('film'); a.loadMap(s.map); M.mood(s.sky && s.sky()); W.clear(); a.tidy(); await T.need(a.looks(s.cast)); U.film(); F.play(s.write, { hold: true, ...o }); }, o.name, o.text, o.ms);

  // ---- a battle ---- chapter card, the evening at the fire, the other side, then the field is yours
  Q.start = (i, o = {}) => {
    const b = B[i], c = Math.floor(i / 3), ch = Y.chapters[c], first = i % 3 === 0, s = st(), story = S.set.story; Q.i = i; Q.shown = false; Q.foe = null;
    const card = first ? { name: ch.name, text: ch.text, ms: 2400 } : { name: b.name, text: '', ms: 1500 }, fire = Y.fires[c];
    if (story && first && fire && !s.seen['fire' + c]) { s.seen['fire' + c] = true; S.keep(); Q.film(fire, { done: () => Q.start(i), level: 0.35 }); return; }
    const need = () => A().looks([...DW.roll(b.foes), 'looper', ...mates(i), ...b.joins]);
    A().veil(async () => {
      const a = A(); quiet('film'); a.loadMap(b.map); M.mood(b.sky && b.sky()); await T.need(need()); Q.foe = foes(i); if (!story || o.quick) { Q.edit(); return; }
      P.set(Q.foe, { any: true }); const all = W.units.slice(); for (const u of all) F.cast(u, { h: u.homeH }); const z0 = M.zone[1], who = mates(i), put = (id, x, z) => { const q = P.near(x, z, DW.UNITS[id].size || 1, 0) || [x, z]; return F.actor(id, 0, q[0], q[1], 0); }, x = { all, S: N.front(1), L: put('looper', 0.4, -z0 + 1.6), m: [], one: (id) => all.find((u) => u.def.id === id) || all[0] };
      x.m = [put(who[0], -1.7, -z0 + 0.5), put(who[1], 2.3, -z0 + 0.3)]; F.settle(70); U.film(); F.play((cut) => b.before(cut, x), { hold: true, level: 0.4, done: () => { Q.shown = true; A().veil(() => Q.edit()); } });
    }, card.name, card.text, card.ms);
  };
  // the army you had in this battle before, otherwise the one you came with
  const mine = (i) => { const l = st().l, own = l[i] || l.now, id = new Set(pool(i)); if (!own || !own.length) return P.line(DW.roll(B[i].start || B[0].start), 0); let left = purse(i); const out = []; for (const e of own) if (id.has(e.id) && DW.UNITS[e.id].cost <= left) { left -= DW.UNITS[e.id].cost; out.push({ ...e, t: 0 }); } return out; };
  Q.edit = (l) => {
    const i = Q.i, b = B[i], tries = st().tries[i] || 0, own = l ? l.filter((e) => !e.t) : mine(i); if (!Q.foe) Q.foe = foes(i); const n = Q.foe.length, more = round(5 * min(10, tries)); quiet('edit');
    A().edit([...own, ...Q.foe], { plan: Q, mode: 'campaign', words: Y.words, sky: b.sky && b.sky(), ui: { go: 'Fight', sandbox: false, map: false, back: 'Camp', leave: () => Q.camp() }, rules: { budget: [purse(i), 0], teams: [true, false], pool: pool(i), cap: min(S.cap(), n + 32), foe: [DW.num(cost(Q.foe)), n === 1 ? '1 fighter' : `${n} fighters`], text: tries ? `${b.hint} You have ${more} percent more than at first, because he remembers.` : i ? `${b.name}. Choose who stands with you and where. Whoever you beat joins you.` : 'Choose who stands with you, then click or tap your side of the field. Whoever you beat joins you.' } }); T.want(ends(b));
  };
  const ends = (b) => A().looks(['looper', ...b.joins, ...(b.cast ? b.cast(S.cap() < 60) : [])]); // who is needed after this battle
  on('army', () => { if (here() && A().state === 'edit') { const l = P.layout(0); st().l[Q.i] = l; st().l.now = l; S.keep(); } });

  // ---- how it ends ----
  const lying = (id, took) => { const g = (u) => W.ground(u.p[0], u.p[2], u.p[1] + 1.5), l = W.units.filter((u) => u.dead && !u.gone && u.as[0] === id && u.as[1] === 1 && !took.has(u)).map((u) => { const y = g(u); return [y === null || u.p[1] - y > 1.4 * u.size || u.p[1] < y - 0.6 ? 99 : Math.hypot(u.p[0], u.p[2] * 0.6), u]; }).sort((a, b) => a[0] - b[0]); return l.length && l[0][0] < 60 ? l[0][1] : null; };
  const after = (b, r) => {
    const a = A(), took = new Set(), ours = W.units.filter((u) => !u.dead && !u.gone && !u.master && u.team === 0); H.off(true); X.unlock(); a.state = 'film'; a.speed = 1; a.paused = false; for (const u of W.units.slice()) if (u.master && !u.dead) W.remove(u);
    for (const u of ours) F.cast(u, { h: u.h }); const up = b.joins.map((id, i) => { const d = b.lost ? null : lying(id, took); if (d) { took.add(d); return F.again(d); } const z = DW.UNITS[id].size || 1, q = P.near(-1.2 + 2.2 * (i % 3), 1.5 + 1.8 * Math.floor(i / 3), z, 1) || [0, 2]; return F.actor(id, 1, q[0], q[1], i * 2, { y: (W.ground(q[0], q[1]) || 0) + 0.7 * z, limp: true, stone: b.lost ? 1 : 0 }); });
    const f = up[0] ? up[0].p : [0, 0, 0], q = P.near(f[0] + 1.5, f[2] - 0.7, 1, f[2] - 0.7 > 0 ? 1 : 0) || [1.5, -1.5], L = F.actor('looper', 0, q[0], q[1], Math.atan2(f[0] - q[0], f[2] - q[1]), {}); if (up[0]) { L.role.look = up[0]; for (const u of ours) { u.role.look = up[0]; u.role.face = Math.atan2(f[0] - u.p[0], f[2] - u.p[2]); } }
    F.settle(b.lost ? 40 : 8); U.film(); F.play((cut) => b.after(cut, { up, L, stay: ours, dead: W.units.find((u) => u.dead && u.def.id === DW.roll(b.foes)[0]) }), { level: 0.4, done: () => a.end(r, Q.over(r)) });
  };
  Q.ended = (r) => {
    const i = Q.i, b = B[i], s = st(); if (r.team !== 0) { s.loops++; s.tries[i] = (s.tries[i] || 0) + 1; S.now(); const a = A(), n = s.tries[i], text = b.last && n === 1 ? 'I said that I would not turn back. I could not watch it.' : `I have seen this go wrong ${times(n)}.`; H.off(true); X.unlock(); a.state = 'film'; Q.shown = true; N.back(() => a.veil(() => Q.edit(a.layout), 'Again', text, 2000)); return false; }
    Q.won = { fresh: i >= at(), joins: b.joins.filter((id) => i >= at()) }; if (i >= at()) { s.at = i + 1; if (b.last) { s.all = true; S.secret = true; } } S.now(); if (!S.set.story || !b.after) return true; if (ends(b).every((id) => T.ready.has(id))) { after(b, r); return false; } if (!b.last) return true; const a = A(); H.off(true); X.unlock(); a.state = 'film'; a.veil(async () => { await T.need(ends(b)); after(b, r); }); return false;
  };
  Q.over = (r) => {
    const i = Q.i, b = B[i], w = Q.won || { joins: [] }, a = A(), name = (id) => DW.UNITS[id].name, next = i + 1 < B.length; if (r.team !== 0) return {}; const n = st().loops;
    return { title: b.last ? 'The end' : 'Victory', join: w.joins, text: b.last ? `The Looper turned back ${n ? times(n) : 'not a single time'}. In the sandbox you can now call the Weight and fight in the Mute Place.${w.fresh ? ' The Weight also comes into the long night.' : ''}` : w.joins.length ? `${['', 'One more walks', 'Two more walk', 'Three more walk', 'Four more walk', 'Five more walk', 'Six more walk', 'Seven more walk'][w.joins.length]} with you.` : 'They fell once more.', acts: [next ? ['Go on', 'next', () => Q.start(i + 1), true] : ['To the fire', 'next', () => Q.camp(), true], ['Fight again', 'again', () => a.again()], ['Camp', 'back', () => Q.camp()]] }; void name;
  };

  // ---- the camp ---- everybody sits at the fire, and you choose where to go
  const faces = () => { const l = pool(at()).filter((id) => !Y.first.includes(id) && id !== 'looper' && (DW.UNITS[id].size || 1) < 1.45 && id !== (at() < 9 ? Y.stoneMan : '')), big = l.filter((id) => (DW.UNITS[id].size || 1) < 1.25).sort(() => Math.random() - 0.5), few = S.cap() < 60, sit = [...big, ...Y.first].slice(0, few ? 3 : 4); return { sit, stand: l.filter((id) => !sit.includes(id)).sort(() => Math.random() - 0.5).slice(0, few ? 1 : 4) }; };
  const SPIN = { p: [[-37.1, 1.55, -27.2], [-32.9, 0.95, -20.2]], q: [[-29.6, 1.35, -27.4], [-33, 0.95, -20.2]] };
  const campNow = (who) => {
    quiet('camp'); C.noBars = true; A().loadMap('mute'); M.mood(Y.dusk()); W.clear(); A().tidy(); const { L } = Y.around(who.sit, who.stand); if (at() < 9) F.actor(Y.stoneMan, 0, Y.STONE[0], Y.STONE[1], at() < 6 ? 0.7 : 2.3, { stone: 1, still: true }); L.role.look = null; F.settle(80); U.camp(Q);
    C.toFree(); C.play([{ time: 1e9, blur: 0.2, bars: 0, at: (k, age) => { const e = 0.5 - 0.5 * Math.cos(age * 0.045), n = C.now; for (let i = 0; i < 3; i++) { n.p[i] = SPIN.p[0][i] + (SPIN.q[0][i] - SPIN.p[0][i]) * e; n.to[i] = SPIN.p[1][i] + (SPIN.q[1][i] - SPIN.p[1][i]) * e; } n.fov = 44; n.focus = 6.6; } }], { name: 'camp', fixed: true, back: false }); const z = DW.sound && DW.sound.score; if (z) { z.force = 'story'; z.fixed = 0.3; }
  };
  Q.campNow = () => campNow(Q.who || (Q.who = faces())); Q.camp = () => A().veil(async () => { Q.who = faces(); await T.need(A().looks([...Q.who.sit, ...Q.who.stand, 'looper', Y.stoneMan])); Q.campNow(); });
  on('scened', (s) => { const z = DW.sound && DW.sound.score; if (s.o.name === 'camp' && z) { z.force = null; z.fixed = null; } });
  Q.watch = () => Q.film(Y.opening, { done: () => Q.camp() });
  Q.open = () => { const s = st(); if (s.seen.opening || !S.set.story) { if (s.at || s.seen.opening) Q.camp(); else Q.start(0); return; } s.seen.opening = true; S.keep(); Q.film(Y.opening, { done: () => Q.start(0) }); };
  Q.at = at; Q.item = () => { const n = at(); return ['Campaign', n >= B.length ? 'Every name stands again' : n || st().seen.opening ? `Next: ${B[n].name}` : 'Twelve battles, one story', () => Q.open()]; };
  void emit;
})();
