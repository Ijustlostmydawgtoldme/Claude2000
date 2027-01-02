# The VOID Incident

An extreme boss fight in the style of Undertale hell fangames. You are Trollface. VOID Trollge is what is left of
you after everybody stopped laughing.

**Play:** open `index.html` in a browser. Nothing to install, nothing to build.

| | Keyboard | Phone or tablet |
|---|---|---|
| Move | Arrows or WASD | Drag anywhere |
| Choose, hit, continue | Z, Enter or Space | Tap |
| Back, and slow exact steps while moving | X or Shift | |
| Pause | Escape or P | The two lines, top right |

White always hurts. Blue hurts if you move, orange hurts if you stand still. Green heals. Yellow is for you.

**Dying** puts you back at the attack that killed you, with full HP and all your items, and your head adapts to the thing that killed you
and keeps that. There are ten causes of death and three steps for each. The title page remembers that place too
("Continue"). Attacks you have met can be practised in the training room.

<details><summary>Spoilers: phases and endings</summary>

1. Turns, like they should be.
2. He attacks the menu and eats the buttons.
3. The game "crashes". It is his computer now.
4. No more turns. Grab the pieces of the buttons to hit him.
5. Everything that is left. Then one decision.

Endings: hit him one last time (1), make him laugh three times during the fight and spare him (2), stop (3, also after
eight deaths on the death screen), or put `TROLLGE.EXE` into the recycle bin three times (4).
</details>

**How it is built.** Plain JavaScript in one global, `VI`; no libraries. `index.html` lists the files in order.

- `ink`, `screen`, `core`: letters and lines, the shader picture, the loop, input, save
- `trollge`, `trollface`, `body`: the faces (traced from two pictures) and how they bend
- `fight`, `kit`: box, soul, hazards, damage, menus, and the parts attacks are made of
- `attacks-*`, `phases*`, `desktop`, `endings`: the fight itself, in order
- `evo`, `death`, `menu`: adaptation, dying, title, training room, pause
- `sfx`, `audio`, `assets/audio`: sounds made in code, and the original soundtrack

**Soundtrack.** `soundtrack/` is the music as an album by John Troll, two MP3s with their covers inside: the boss fight as one
song (all five stages, 5:05), and "PROBLEMA?", the melodies of the same five stages played by a bossa nova band (3:55).
To make them again: `node tools/render-covers.mjs`, then `node tools/render-album.mjs`.

**If the graphics chip gives up** (the browser would show an empty white page), a second canvas that does not need it takes
over with a simple look, and the full look comes back by itself when the browser allows it. See `js/screen.js`.

**Too hard, too easy?** Two numbers at the top of `js/fight.js` change the whole fight: `F.PACE` is how fast his attacks
are, `F.EARLY` is how much longer every warning shows than it was first written.

**Credits.** Trollface was drawn by Carlos Ramirez (Whynne) in 2008. Trollge was made by people on the internet. Inspired
by UNDERTALE by Toby Fox and by every hell fangame. Music, sounds and code here are original.
