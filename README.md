# HELL YEAH!!!

An epic 3D free-roam game in the browser. You are Johnny Marrow, a badass evil skeleton in **Los Huesos**, a burning town full of other evil badass skeletons who all want to break your bones.

No install, no build step. Open `index.html` in Chrome, Edge, Firefox or Safari (or serve the folder with any static web server).

## What you can do

- **Free roam** a hellfire city: Skull Square, the lava canal, Gravewood, Brimstone Docks, Hell's Playground, the Ribcage arena, and a volcano with a highway that ends in a mega ramp.
- **Steal anything with wheels**: muscle cars, hearses, choppers, monster trucks, police cars, a tank. Nitro, drifting, flips, rings of fire, slow-motion stunt jumps.
- **Fight** with fists, sword and shield (block just in time to parry), guns, rockets and skull grenades. Skeletons burst into real flying bones.
- **Meme powers and emotes**
  - *Skeleton Banging Shield*: the RAAAAAH emote is timed to every bang in the clip. The locals do it too, and so does a 14 metre golden statue.
  - *FUS RO DAH*: the blast lands exactly on "DAH". It measures how far you fling people.
  - *I don't feel so good*: THE SNAP sends a golden wave over the whole city. Half of everyone turns to dust, drivers and gunship included, and the streets stay half empty for a while.
  - *Yummers*: poke somebody and he becomes a milkshake, right when his scream gets cut off. Works on brutes, on cars (driver included) and as the final blow on bosses. Carry up to 12, throw them (slippery puddle) or drink them to heal.
  - *Gucci*: the BONUCCI outfit in the Skin Shop has an immense aura. Triple damage, and it soaks up every hit until it breaks.
  - *Becoming Uncanny*: ten original skull faces. Your HUD portrait gets more uncanny as you get hurt.
- **Three bosses that fight nothing like you.** Every attack is painted on the floor before it lands, and the difficulty decides which moves they use:
  - *Mr. Skin*: a stalker who only moves while Johnny is not facing him, then a creature with arms that never end.
  - *The Mad Tibia*: a golden gauntlet with six kidney stones. The stone that glows tells you what comes next. He throws you across town, stops time and drops the moon.
  - *King Kalcium*: first his army (bodyguards, archers, knights on choppers, a battering ram), then the giant himself, with spike gardens, belly flops and boiling milk with cookies to stand on.
  - Chill uses a few slow moves and tells you what to do. Hell uses all of them, with hardly any warning, and switches off the aura, the poke, the Snap, emote protection, cars and the dragon.
  - The **BOSS GUIDE** in the menu explains every move, its warning and the answer to it, and has a FIGHT button for every boss you have met. Lost? Try again at once. Beating a boss on Hell wins a trophy to wear.
- **Three difficulties**: Chill, Normal and Hell. The game asks once on the first PLAY; change it any time in Settings. It never gets harder on its own.
- **Crime life**: 7 story missions, wanted skulls (cops, SWAT, gunship, tank), shops, skins, hats, 20 golden femurs, a race and a survival arena.
- **Clavicles**, a rideable fire-breathing bone dragon, and a jetpack.
- **HELL YEAH mode**: epic things fill the meter. When it is full, unleash it.

## New Year's event

Runs by itself from 30 December to 2 January, with a countdown to midnight on *your* clock. In the last minute a giant flaming skull drops down the tower in Skull Square, then the year explodes across the sky and everyone stops fighting to dance for a minute. Firework cannon, sparkler sword and champagne shotgun are waiting in the square.

Any other day: **NEW YEAR'S PARTY** in the menu starts it with midnight 75 seconds away.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move / look | WASD / mouse | left thumb / right thumb |
| Attack / aim or block | left / right mouse | HIT / BLOCK |
| Jump, jetpack | Space, hold in the air | JUMP, hold in the air |
| Sprint, nitro | Shift | push the stick all the way, NITRO |
| FUS RO DAH / Snap | Q / X | FUS / SNAP |
| Yummers poke | T | YUM |
| Milkshake in hand | left mouse throws, right mouse drinks (0 to equip) | THROW / DRINK |
| Emotes / dragon / HELL YEAH | B / V / H | EMOTE / DRAGON / HELL YEAH |
| Vehicle / talk / grenade | F / E / G | ENTER / USE / BOMB |
| Weapons / radio / map | 1-9 or wheel / R / M | WEAPON / RADIO / MAP |

While you emote, everybody stops to watch and nothing can hurt you (except in boss fights on Hell).

In the air, let go of the gas and tap W/S to flip, A/D to roll.

## How it is made

Plain scripts, loaded in order by `index.html`. Everything visible and audible is made in code, apart from four sound clips and two billboard pictures supplied by the owner.

| Folder | What is in it |
|---|---|
| `js/core` | renderer (HDR, bloom, grading), materials, input, audio, sound synthesis, settings and saving |
| `js/world` | town generator, collision and navigation, sky and lava, props, painted textures |
| `js/actors` | skeleton rig, poses, instanced drawing |
| `js/game` | player, combat, enemies, vehicles, police, dragon, emotes, missions, shops, New Year's event, HUD, menus. Boss fights: `zones.js` (warnings on the floor), `bosses.js` (rules per difficulty, move scripts, retry), `boss-*.js` (one file per boss, with the guide texts next to the moves) |
| `js/data` | generated: sculpted meshes, song lengths, embedded pictures |
| `tools` | generators: `models/bake.mjs` (sculpts), `render-music.mjs` (soundtrack), `render-faces.cjs` (uncanny faces), `vendor-three.sh` |

To change a sculpt, edit `tools/models/*.mjs`, run `npm i meshoptimizer` in `tools/models`, then `node bake.mjs`. To change a song, edit `tools/render-music.mjs` and run it with Node (needs ffmpeg).

### Design decisions

- Look: hellfire (cracked brown bone, orange eyes, burning sky). Language stays mild.
- Tuned for gaming PCs and phones; quality is picked automatically and the resolution adapts to keep the frame rate up.
- No paid asset services were used.
- The New Year's event has no boss, on purpose.
- Difficulty is a setting and never ramps up by itself.
- Boss moves are switched on by difficulty. On Hell every single move has an answer, but together they are nearly too much: a test robot that knows every answer and reacts in 0.2 seconds wins about one fight in seven.
- The boss tutorial is text, on purpose.
- The milkshake swap has no visual effects, on purpose. One moment he is there, the next he is a milkshake.
- The designer outfit uses a made-up brand.

## Credits

three.js (MIT). Fonts: Metal Mania, New Rocker, Anton, Barlow Condensed (SIL Open Font License). *Auld Lang Syne* is traditional. The shield, FUS RO DAH, Yummers and Ack clips and the two billboard pictures were provided by the owner and belong to their respective rights holders.
