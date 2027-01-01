// The names of all powers, in the order in which each fighter has them, and the six groups of fighters.
'use strict';
(() => {
  const DW = globalThis.DW;
  DW.GROUPS = { stock: 'Soldiers', arch: 'Fighters', anime: 'Anime', hero: 'Heroes and villains', action: 'Action', monster: 'Monsters' };
  const N = {
    corsair: 'Pistol shot', trooper: 'Grenade', samurai: 'Drawn cut', shinobi: 'Throwing stars, Smoke', mage: 'Push', cleric: 'Heal, Blinding light', gladiator: 'Net', boxer: 'Combination', nakmuay: 'Flying knee', grappler: 'Throw', fencer: 'Lunge', yokozuna: 'Charge, Ground stomp',
    wanderer: 'Surge, Rising dragon, Cyclone kick', hellspear: 'Chained spear, Hellfire, Gate', coldfront: 'Freeze, Ice slide, Frozen floor',
    zenkai: 'Ascend, Star wave, Ki volley, Flash step', singlestrike: 'Serious punch', foxvessel: 'Shadow clones, Spiral sphere, Fox cloak, Claw', stormheir: 'Lightning hand, Black blaze, Heaven falls', threeblade: 'Ogre cut, Pound cannon, Black storm', stretch: 'Gatling fists, Giant fist', hookcorps: 'Hook gear', colossus: 'Steam, Sweep', standstill: 'Stop time, Rush, Knives',
    looper: 'I have seen this, Unseen hand', notary: 'Write the name', infinite: 'Hollow, Blue, Red, Step', branded: 'Arm cannon, Beast armour', alchemist: 'Spikes, Pillar, Lance', mooncutter: 'Moon fang, Step, Mask', breath: 'Water wheel, River dragon, Sun dance',
    jadewarden: 'Hammer, Fist, Press', ironbaron: 'Missiles, Core beam, Quake', prototype: 'Swarm, Full beam, Dive', paragon: 'Gaze, Flight, Cold breath, Thunder clap', gargoyle: 'Counter, Wings, Smoke, Hook', fury: 'Grab, Leap, Thunder clap, Hurl', stormking: 'Hammer throw, Call the storm, Ground slam, Fall', redline: 'Streak, Vortex',
    weaver: 'Snare, Swing kick, Yank', firstshield: 'Shield throw, Charge', lodestone: 'Take their steel, Crush, Steel storm', equalizer: 'The snap, Power beam, Fallen moon, Step through', mirrormage: 'Doors, Mirrors, Whip, Prism', feral: 'Pounce, Berserk', host: 'Tendrils, Bite, Pounce', themis: 'Lasso, Bracers, Dive', hex: 'Lift, Mind, Chaos',
    contract: 'Two pistols, Blink, Grenade', wildcard: 'Cards, Gas, Bombs', widower: 'Close quarters, Clear the room, Knife', onemanarmy: 'Launcher, Knife, Rage', endoskeleton: 'Throat, Salvo', hellwalker: 'Glory kill, Meat hook, Rockets, Plasma sun', ghostofwar: 'Finish, Chained blades, Leap, Rage', ringsoldier: 'Plasma grenade, Lunge, Rockets', plasmaknight: 'Push, Leap, Sabre throw, Be still',
    blackhelm: 'Choke, Sabre throw, Pull, Let it fall', thehood: 'Counter, Leap, Knives, Veil', anomaly: 'Counter, Flight, From the inside, Slow time', trophyhunter: 'Shoulder caster, Net, Disc', yellowdragon: 'One inch, Flying kick, Counter, Hundred fists', silverhunter: 'Gust, Flame, Trap, Whirl', onewing: 'Eight cuts, Pin, Falling star',
    gravecaller: 'Raise the dead, Grave hands, Drain', count: 'Mist, Drink, Swarm', werewolf: 'Pounce, Maul, Howl', lakeslasher: 'Behind you, Lift, Hurl', tallman: 'There, Arms, Do not look', reaper: 'Phase, Reap the field, Toll', kaiju: 'Atomic breath, Tail, Roar', stoneguardian: 'Quake, Boulder, Stand', pitlord: 'Lash, Lava wave, The pit', apeking: 'Grab, Boulder, Leap, War drum',
    drowned: 'Seven days, Crawl, The well', assembled: 'Lift, Spark', voidborn: 'Drop, Tail, Inner jaw, Hide', weight: 'Pull, Hands, Gather, Statues',
  };
  N.yellowdragon = 'Counter, One inch, Flying kick, Hundred fists';
  DW.powerName = (id, i) => { const l = N[id]; const s = l && l.split(', ')[i]; if (s) return s; const u = DW.UNITS[id], p = u && u.powers && u.powers[i]; return p ? p.id[0].toUpperCase() + p.id.slice(1) : ''; };
  DW.num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
})();
