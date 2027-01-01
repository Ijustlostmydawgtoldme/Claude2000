// The Long Night: one army against wave after wave that comes out of the dark. Between two waves you choose who joins you, or what makes you stronger.
'use strict';
(() => {
  const DW = globalThis.DW, { on, emit, rand, chance, pick, world: W, combat: K, place: P, cine: N, cam: C, hero: H, input: X, ui: U, store: S, tailor: T, map: M } = DW, { min, max, round, PI } = Math, { h, btn, face } = U, A = () => DW.game;
  const E = (DW.night = { wave: 0, phase: '', t: 0, late: 0, queue: [], coming: null, guests: null, all: [], name: '', middle: '', box: null }), here = () => A().plan === E;
  const PURSE = 2000, most = () => (S.cap() > 40 ? 24 : 14), mine = () => W.alive[0].filter((u) => !u.master), room = () => S.cap() - most() - mine().length;
  const cost = (id) => DW.UNITS[id].cost, money = (w) => round(450 * 1.32 ** (w - 1)), ready = (ids) => A().looks(ids).every((id) => T.ready.has(id)), list = (s) => s.split(', ');

  // ---- who comes ---- a name, who may be among them (cheap ones first, the worse ones in later waves), and who fills up the rest
  const KIND = [
    ['The dead', 'risen, boneguard, drowned, count, gravecaller, tallman, reaper', 'boneguard'], ['Raiders', 'levy, bruiser, northman, corsair, gunslinger, feral, ghostofwar', 'northman'], ['The old garrison', 'levy, hoplite, archer, knight, cleric, mage, firstshield, themis', 'hoplite'],
    ['Bare hands', 'bruiser, boxer, nakmuay, grappler, yokozuna, yellowdragon, wanderer, coldfront, hellspear', 'bruiser'], ['Night blades', 'fencer, samurai, shinobi, thehood, breath, threeblade, mooncutter, onewing', 'shinobi'], ['Soldiers without a flag', 'trooper, sapper, gunslinger, onemanarmy, widower, ringsoldier, contract', 'trooper'],
    ['Things with teeth', 'werewolf, voidborn, feral, host, trophyhunter, drowned', 'risen'], ['Steel and wire', 'trooper, endoskeleton, plasmaknight, prototype, ironbaron, lodestone', 'trooper'], ['Forgotten heroes', 'redline, weaver, firstshield, gargoyle, themis, jadewarden, hex, stormking, paragon', 'bruiser'], ['Torn pages', 'looper, hookcorps, breath, alchemist, stormheir, foxvessel, mooncutter, zenkai, standstill', 'shinobi'],
  ];
  // every fifth wave is led by something that does not need an army, but brings one
  const LORD = { stoneguardian: 'hoplite', gravecaller: 'risen, boneguard', count: 'werewolf, risen', tallman: 'drowned, risen', branded: 'northman', reaper: 'boneguard, risen', fury: 'bruiser', blackhelm: 'trooper', onewing: 'samurai, shinobi', colossus: 'risen', apeking: 'feral, werewolf', pitlord: 'risen, werewolf, boneguard', infinite: 'shinobi', equalizer: 'boneguard, voidborn', kaiju: 'voidborn, risen' };
  const fits = (ids, m, n) => { const c = ids.map(cost).filter((x) => x <= m * 0.7); return c.length > 0 && max(...c) * n * 0.75 >= m; };
  const roll = (w) => {
    const led = w % 5 === 0, m = money(w) * (led ? 1.25 : 1), n = w < 3 ? 14 : 32;
    if (led) { const out = [], all = Object.keys(LORD); let left = m; if (S.secret && left > 20000) { out.push('weight'); left -= cost('weight'); } while (out.length < 5) { const fit = all.filter((id) => !out.includes(id) && id !== E.lord && cost(id) <= left * 1.15 && cost(id) >= left * 0.25).sort((a, b) => cost(b) - cost(a)).slice(0, 5); if (!fit.length) break; const id = pick(fit); out.push(id); left -= cost(id); } const g = left > 90 ? P.random(left, { pool: list(LORD[out[out[0] === 'weight' ? 1 : 0]] || 'risen'), n: 14, top: 1, kinds: 2 }) : []; if (out.length) return { ids: out.concat(g), name: DW.UNITS[out[0]].name, lord: out[0] }; }
    const l = KIND.filter(([name, who]) => name !== E.name && fits(list(who), m, n)), [name, who, more] = pick(l.length ? l : KIND), ids = P.random(m, { pool: list(who), n, kinds: 3 }); for (let left = m - ids.reduce((s, id) => s + cost(id), 0); left >= cost(more) && ids.length < n + 4; left -= cost(more)) ids.push(more); return { ids, name, lord: null };
  };

  // ---- help ---- two kinds of fighters and one gift
  const everyone = (f) => { for (const u of mine()) { f(u); W.fx('heal', { u, t: u }); } };
  const GIFT = [
    { icon: 'shield', t: 'Hard as iron', d: 'Everyone who stands now withstands a quarter more.', go: () => everyone((u) => { const k = u.maxHp * 0.25; u.maxHp += k; u.hp += k; }) },
    { icon: 'blade', t: 'Heavier blows', d: 'Everyone who stands now strikes a quarter harder.', go: () => everyone((u) => { u.power *= 1.25; }) },
    { icon: 'next', t: 'Quicker feet', d: 'Everyone who stands now moves and strikes faster.', go: () => everyone((u) => { u.haste *= 1.12; u.speed *= 1.1; }) },
  ], REST = { icon: 'again', t: 'Rest', d: 'Every wound closes and every broken bone is whole again.', go: () => everyone((u) => { K.mend(u); u.hp = u.maxHp; }) };
  const gift = () => { const l = mine(), sick = l.filter((u) => u.hp < u.maxHp * 0.6 || u.broken.some((b) => b)).length; return sick > l.length * 0.4 || chance(sick ? 0.35 : 0) ? REST : pick(GIFT); };
  const deal = () => {
    const v = max(260, money(E.wave + 1) * 0.45), all = DW.ORDER.filter((id) => !DW.UNITS[id].secret && (DW.UNITS[id].size || 1) < 4), free = room(), out = [], card = (id, n) => ({ ids: Array(n).fill(id), t: DW.UNITS[id].name + (n > 1 ? ` × ${n}` : ''), d: DW.UNITS[id].desc || '' });
    const some = all.filter((id) => cost(id) >= v / 7.5 && cost(id) <= v / 1.8), one = all.filter((id) => cost(id) >= v * 0.72 && cost(id) <= v * 1.2), top = all.slice().sort((a, b) => cost(b) - cost(a)).slice(0, 8);
    if (free > 1 && some.length) { const id = pick(some); out.push(card(id, min(free, 7, max(2, round(v / cost(id)))))); } if (free > 0) { const id = pick(one.length ? one : top); out.push(card(id, 1)); }
    const gone = E.all.filter((u) => (u.dead || u.gone || u.team) && !DW.UNITS[u.as[0]].secret).sort((a, b) => cost(b.as[0]) - cost(a.as[0]))[0]; if (free > 0 && gone && cost(gone.as[0]) > v * 0.8 && chance(0.6)) out.push({ ...card(gone.as[0], 1), t: DW.UNITS[gone.as[0]].name + ' returns', d: 'The strongest who fell takes shape again.', again: gone }); else out.push(gift());
    while (out.length < 3) { const g = pick([REST, ...GIFT]); if (!out.includes(g)) out.push(g); } return out;
  };
  const offer = () => {
    E.phase = 'choose'; const L = deal(), n = E.coming, kinds = [...new Set(n.ids)]; T.want(A().looks(L.flatMap((c) => c.ids || [])), true); if (E.auto) { take(E.auto(L)); return; }
    const b = L.map((c) => h('button', { type: 'button', class: 'deal', onclick: () => { emit('click'); take(c); } }, c.ids ? face(c.ids[0]) : h('div', { class: 'face sign' }, U.icon(c.icon)), h('div', {}, h('b', { text: c.t }), h('span', { text: c.d }))));
    E.box = U.dialog(`Wave ${E.wave} is over`, h('div', {}, h('p', { class: 'ask', text: 'Choose one.' }), h('div', { class: 'deals' }, b), h('h3', { text: `Next: ${n.name}` }), h('div', { class: 'foes' }, kinds.slice(0, 7).map((id) => { const q = n.ids.filter((x) => x === id).length; return h('div', {}, face(id), h('span', { text: DW.UNITS[id].name + (q > 1 ? ` × ${q}` : '') })); })), h('div', { class: 'acts' }, btn('End the night', 'back', () => { shut(); A().title(); }))), { fixed: true, wide: true });
    E.box.addEventListener('keydown', (e) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && b[i]) { e.preventDefault(); b[i].click(); } });
  };
  const shut = () => { const d = E.box; E.box = null; if (d && d.open) d.close(); };
  const take = (c) => { shut(); if (here() && H.u && !X.touch) X.lock(); E.phase = 'ready'; E.t = c.ids ? 3 : 2; E.late = 0; if (c.again) c.again.returned = true; if (c.ids) E.guests = c.ids.slice(); else c.go(); E.all = E.all.filter((u) => !u.returned); };

  // ---- coming in ---- ash gathers, and somebody stands there
  const enter = (ids, team, plain) => {
    const l = P.line(ids, team), out = [], far = team ? M.zone[2] - max(...l.map((e) => e.z)) : 0; for (const e of l) { const d = DW.UNITS[e.id], s = d.size || 1, at = P.near(e.x, e.z + max(0, far), s, team) || P.near(rand(-0.7, 0.7) * M.zone[0], (team ? 1 : -1) * rand(M.zone[1], M.zone[2]), s, team); if (!at) continue; const u = W.spawn(d, team, at[0], at[1], team ? PI : 0); u.cd = rand(0.2, 0.9); if (!plain) { u.form = 1.1; u.vanish = 0.999; u.wait = 1.1 + rand(0, 0.3); W.fx('arrive', { t: u }); } out.push(u); } return out;
  };
  const come = (n, plain) => enter(E.queue.splice(0, n), 1, plain);
  const ahead = () => { E.coming = roll(E.wave + 1); const l = A().looks(E.coming.ids); T.want(l); E.hang = l; };
  const begin = (c) => { E.wave++; E.name = c.name; if (c.lord) E.lord = c.lord; E.queue = c.ids.slice(); E.phase = 'fight'; E.middle = `Wave ${E.wave}`; if (E.wave > S.best) { S.best = E.wave; S.keep(); } };
  const next = () => { const c = E.coming; begin(c); W.began = W.hurtAt = W.time; A().tidy([...A().looks(c.ids), ...E.all.map((u) => T.look(u.as[0]))]); const l = come(most()); U.count(); U.word(E.middle, c.name); W.fx('nightbell', { big: !!c.lord }); N.arrive(l.slice(0, 14), c.lord && l.find((u) => u.def.id === c.lord)); ahead(); };
  const quiet = () => { E.phase = 'calm'; E.t = 2.6; for (const u of W.alive[1].slice()) K.vanish(u); C.slow(0.3, 0.6, 0.5); for (const u of mine()) K.heal(u, u.maxHp * 0.25); };
  on('tick', (dt) => {
    if (!here() || A().state !== 'fight' || W.mode !== 'fight' || W.over || DW.record.playing) return;
    if (E.hang && E.hang.length && W.tick % 5 === 0) { const i = E.hang.findIndex((id) => T.ready.has(id)); if (i >= 0) T.hang(E.hang.splice(i, 1)[0]); } // one costume at a time goes to the graphics card
    if (E.phase === 'fight') { const n = W.count(1); if (E.queue.length && n <= most() * 0.55) come(min(6, most() - n)); else if (!n && !E.queue.length) quiet(); return; }
    if (E.phase === 'choose') return; E.t -= dt; if (E.phase === 'calm') { if (E.t <= 0) offer(); return; }
    E.late += dt; if (E.guests) { if (ready(E.guests) || E.late > 12) { const l = enter(E.guests, 0); E.guests = null; E.all.push(...l); E.t = max(E.t, 1.8); U.count(); } return; } if (E.t <= 0 && (ready(E.coming.ids) || E.late > 14)) next();
  });
  // whoever turns back time turns back the night as well
  on('save', (s) => { if (here()) s.extra.night = { wave: E.wave, phase: E.phase, t: E.t, name: E.name, lord: E.lord, middle: E.middle, coming: E.coming, queue: E.queue.slice(), guests: E.guests, all: E.all.slice() }; });
  on('load', (s) => { const o = here() && s.extra && s.extra.night; if (!o) return; shut(); Object.assign(E, o, { queue: o.queue.slice(), all: o.all.slice(), late: 0 }); U.count(); });
  on('fight', () => { if (here() && E.wave === 1) { U.word(E.middle, E.name); W.fx('nightbell', {}); } });

  // ---- the way in and out ----
  const skies = {}, dark = E.dark = () => { // the same place under the moon
    const s = M.def.sky; if (s.sunK < 2.5) return s; return skies[M.id] || (skies[M.id] = { ...s, sun: [s.sun[0], max(26, s.sun[1])], sunCol: 0xb9ccff, sunK: 2.5, top: 0x0a1228, hor: 0x2f3e64, low: 0x10131f, ground: 0x24262f, groundK: 0.6, envK: 1.1, hemi: 0.72, hemiTop: 0x5a72ac, fog: [s.fog[0], s.fog[1], s.fog[2], 0.3], fogCol: 0x27324f, exposure: 1.5, glow: 0.3, disc: 0, cloud: 0x6678a4, cloudS: 0x151b2e, cover: min(0.4, s.cover || 0), stars: 0.9, moon: [0.06, 2.3, 0.32], sat: 1.08, rays: 0.5, grade: { lift: [0.003, 0.005, 0.013], gamma: [1, 1, 1.02], gain: [1.03, 1, 1.02] } });
  };
  E.edit = (l) => { E.wave = 0; E.phase = ''; E.name = ''; E.guests = null; E.queue = []; E.box = null; A().edit(l, { plan: E, mode: 'night', words: { again: 'Begin the night again', edit: 'Change the army' }, sky: dark(), ui: { go: 'Begin', sandbox: false }, rules: { budget: [PURSE, 0], teams: [true, false], cap: S.cap() - most(), alone: true, foe: ['Wave 1', S.best ? `Best: wave ${S.best}` : 'Far side'], text: 'This is your first army. The waves come from the far side and grow. After each one you choose who joins you, or what makes you stronger.' } }); ahead(); };
  E.open = () => A().veil(async () => { const s = S.night || {}; A().loadMap(DW.MAPS[s.map] ? s.map : M.id); const l = s.l && s.l.length ? s.l : P.line(DW.roll('knight:4, archer:4, samurai:3'), 0); await T.need(A().looks(l)); E.edit(l); }, 'The Long Night', 'They come out of the dark until nobody of yours stands.');
  on('army', () => { if (here() && A().state === 'edit') { S.night = { map: M.id, l: P.layout() }; S.keep(); } });
  const start = () => { E.all = W.units.slice(); E.best = S.best; E.wave = 0; W.endless = true; begin(E.coming); come(most(), true); ahead(); A().begin(); };
  E.fight = (quick, wish) => { const a = A(), go = () => { start(); P.wish = wish; if (quick) a.roll(); else N.before(a.roll); emit('battle'); }; if (ready(E.coming.ids)) go(); else a.veil(async () => { await T.need(a.looks(E.coming.ids)); go(); }); };
  E.again = () => { const a = A(); return a.veil(async () => { H.off(true); shut(); W.clear(); E.wave = 0; E.name = ''; E.guests = null; P.set(a.layout, { any: true, cap: a.layout.length }); E.coming = roll(1); await T.need(a.looks(E.coming.ids)); start(); const i = a.layout.findIndex((e) => e.hero); if (i >= 0) P.wish = W.units[i] || null; a.roll(); emit('battle'); }); };
  E.more = (t) => { if (!t) return 0; let s = 0; for (const id of E.queue) { const d = DW.UNITS[id]; s += 20 + d.hp * (1 + Math.sqrt(d.cost || 100) * 0.04); } return s; };
  E.tally = (t, n) => (t ? (E.phase === 'fight' ? `${n + E.queue.length} to go` : ' ') : '');
  E.over = () => { shut(); E.phase = ''; const n = E.wave, a = A(); return { title: 'The night won', text: `You reached wave ${n}. ${n > E.best ? 'No night of yours was longer.' : `Your best is wave ${S.best}.`}`, top: E.all.map(a.who).sort((p, q) => q.dealt + q.kills * 150 - p.dealt - p.kills * 150), acts: [['Try again', 'again', () => a.again(), true], ['Change the army', 'edit', () => a.back()], ['Menu', 'back', () => a.title()]] }; };
})();
