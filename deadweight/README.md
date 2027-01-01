# Deadweight

A 3D battle simulator with physical fighters, for the browser. Two armies, every fighter a full ragdoll that keeps its balance, staggers, braces, holds its wounds and falls by physics alone.

Open `index.html` through any web server (for example `npx serve`). There is no build step: every file is a plain script.

## Where things are

| Folder | What it does |
| --- | --- |
| `js/core`, `js/body` | Maths, the skeleton, how parts follow each other |
| `js/sim` | Physics, muscles, blows, shots, powers, the minds of the fighters, the recorder. Knows nothing about pictures |
| `js/view` | Drawing: costumes, light, effects, cameras, film scenes |
| `js/map` | Surfaces, building set, breakable things, and the maps (`m_*.js`) |
| `js/units` | The fighters: costumes, weapons, powers |
| `js/game` | Title, placing armies, the campaign and its story scenes, the endless night, controlling a fighter, settings, start-up |
| `js/work` | Builds costumes on a second thread |
| `js/data` | The body model, measurements, balance, names, ready battles, the story of the campaign (`story.js`), and `aim.js`: where every strike of every fighter lands at five heights |
| `js/sound` | The sound player, which event makes which sound, and the music player (notes in `js/data/score.js`) |
| `assets/sound` | All sounds and instruments, made by `tools/make-sounds.py` from five short MP3 files and calculated sounds |
| `tools` | Scripts that made `js/vendor`, `js/data/model.js`, `js/data/aim.js` and the sounds. Run `node tools/aim.cjs` again after changing a strike, a weapon or a body size |

## Credits

- Body: “ALS Ragdoll” by samllea1, <https://sketchfab.com/3d-models/als-ragdoll-85749f3faba94585a4e2a8fcd2e73dbe>, CC BY 4.0. Cut into parts, given fists, and dressed for this game.
- Physics: Box3D by Erin Catto (MIT), web version `@endel/box3d` by Endel Dreyer (MIT).
- Drawing: three.js (MIT). Typeface: Archivo by Omnibus-Type (Open Font License).
- Sounds: made from five recordings supplied by the owner of this project, and by the game itself.
- Many fighters are parodies. This is a fan work without any link to the owners of the originals.
