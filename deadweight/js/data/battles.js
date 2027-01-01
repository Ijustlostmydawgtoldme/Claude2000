// Battles that stand ready in the sandbox. a, b: 'id:count, ...'
'use strict';
(() => {
  const DW = globalThis.DW;
  DW.BATTLES = [
    { name: 'The oldest argument', text: 'Steel and shields against axes and hunger.', map: 'field', a: 'knight:5, hoplite:4, archer:4, cleric:1', b: 'northman:8, levy:8, corsair:2, mage:1' },
    { name: 'Two kinds of strong', text: 'One of them never stopped training. The other never had to start.', map: 'field', a: 'zenkai', b: 'paragon' },
    { name: 'Thunder and arithmetic', text: 'The Storm King and his friends against the one who counts.', map: 'field', a: 'stormking, ironbaron, firstshield, redline, hex', b: 'equalizer, pitlord:1, boneguard:8' },
    { name: 'Four storeys tall', text: 'Seven soldiers on ropes. One wall with a face.', map: 'city', a: 'hookcorps:7', b: 'colossus' },
    { name: 'The sea went quiet', text: 'Something comes out of the harbour, and the city sends what it has.', map: 'city', a: 'prototype:2, jadewarden, ironbaron, trooper:10', b: 'kaiju' },
    { name: 'One blow', text: 'Forty against a man who has lost interest.', map: 'city', a: 'singlestrike', b: 'bruiser:10, trooper:8, boxer:5, nakmuay:5, samurai:5, shinobi:4, grappler:3' },
    { name: 'He inherits battles', text: 'Every one of yours that falls gets up on the other side.', map: 'field', a: 'silverhunter, cleric:2, gladiator:4, hoplite:5, archer:4', b: 'gravecaller:2, risen:16, boneguard:5' },
    { name: 'Three ways to hold a sword', text: 'Moon, water and no sense of direction.', map: 'field', a: 'mooncutter, breath, threeblade', b: 'onewing' },
    { name: 'The gate is open', text: 'Hell sends its best. He is already inside.', map: 'city', a: 'hellwalker, ghostofwar', b: 'pitlord, hellspear, werewolf:2, risen:12' },
    { name: 'Nine seconds', text: 'Two men who can stop the world, and one who always sees it coming.', map: 'city', a: 'standstill, looper', b: 'infinite, notary' },
    { name: 'Late in the forest', text: 'It is better not to look at any of them.', map: 'field', a: 'widower, contract, trophyhunter, thehood', b: 'tallman, lakeslasher, drowned, voidborn:2, host' },
    { name: 'The games go on', text: 'Nobody is left in the seats. They fight anyway.', map: 'arena', a: 'gladiator:6, hoplite:4, archer:3', b: 'stoneguardian, werewolf' },
    { name: 'No belts, no bells', text: 'Every school sent its best. Only the sand keeps score.', map: 'arena', a: 'wanderer, boxer:2, nakmuay, fencer', b: 'hellspear, grappler, bruiser:3, shinobi' },
    { name: 'Ten thousand spears', text: 'A god stepped into the arena. Someone said yes.', map: 'arena', a: 'branded, themis', b: 'stormking' },
    { name: 'The narrow place', text: 'If it crosses here, there is nothing behind them to stop it.', map: 'bridge', a: 'mage:4, knight:8, cleric:2, archer:4', b: 'pitlord' },
    { name: 'The teacher and the mistake', text: 'Two of the old order against the one who hunted the rest.', map: 'bridge', a: 'plasmaknight:2', b: 'blackhelm' },
    { name: 'One man, one bridge', text: 'The dead want to cross. He has not moved since morning.', map: 'bridge', a: 'branded', b: 'boneguard:12, risen:12, werewolf' },
    { name: 'Seven shadows too many', text: 'The guards heard nothing. The gravel did.', map: 'court', a: 'samurai:6', b: 'shinobi:7' },
    { name: 'They grew up together', text: 'Two friends who ran out of words.', map: 'court', a: 'foxvessel', b: 'stormheir' },
    { name: 'Uninvited', text: 'Three strangers walked through the outer gate. The house is awake.', map: 'court', a: 'wanderer, yellowdragon, fencer', b: 'samurai:3, shinobi:2, yokozuna' },
    { name: 'Last one standing', text: 'Eight masters, no rules, rain.', map: 'city', a: 'hellspear, wanderer, yellowdragon, gargoyle', b: 'coldfront, stormheir, blackhelm, feral' },
  ];
  // 'id:n, id:n' -> [id, id, ...]
  DW.roll = (s) => { const o = []; for (const e of s.split(',')) { const [id, n] = e.trim().split(':'); for (let i = 0; i < (+n || 1); i++) o.push(id); } return o; };
})();
