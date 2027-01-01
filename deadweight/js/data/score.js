// The music, written as notes. Everything hangs on one falling line: A, F, E, D. Each piece is a list of parts that come in when the battle gets hotter.
// form: chords, one word for each bar (two with a slash: half a bar each). Parts: on = instrument, as = how it reads its notes:
//   pad   holds the chord: n notes upward from `from`            bass  holds the deepest note of the chord, not below `from`
//   arp   p: 1 3 5 8 0 = notes of the chord, or of `scale`       hit   p: X loud, x normal, o soft
//   tune  t: one line for each part of the form, note:length, bars parted by |
// h: [from, to] = the heat in which the part is heard. bars: only in these bars of the form. last / low: the end of a battle.
'use strict';
(() => {
  const DW = globalThis.DW;
  const end = (v = 0.52) => [{ on: 'crash', as: 'hit', p: 'X...............', bars: [0], h: [0.52], v, w: 0.3 }, { on: 'swell', as: 'rise', bars: [7], h: [0.46], v: v * 0.75, w: 0.3 }];
  const MOTIF = { a: 'A4:8 F4:4 E4:4 | D4:16 | -:16 | -:16 | C5:8 A4:4 G4:4 | E4:16 | -:16 | -:16', b: 'Bb4:8 A4:4 G4:4 | D4:16 | -:16 | -:16 | A4:8 G4:4 E4:4 | C#4:16 | -:16 | -:16' };
  // when only few are left standing: no more drums, one high held note and a slow heart
  const LAST = [{ on: 'str', as: 'tune', t: ['D4:16 | D4:16 | D4:16 | D4:16 | D4:16 | D4:16 | D4:16 | D4:16'], v: 0.52, last: 1, pan: 0.3, w: 0.6 }, { on: 'taiko1', as: 'hit', p: 'X.x.............', v: 0.46, last: 1, w: 0.5 }, { on: 'boomlow', as: 'hit', p: 'X...............', bars: [0, 4], v: 0.3, last: 1 }];
  DW.SCORE = {
    title: {
      bpm: 58, order: 'AB', form: ['Dm Bb Gm A Dm Bb F C', 'Gm Dm Bb A Dm Bb Gm/A Dm'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.25, w: 0.2 }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.28, a: 1.1, r: 1.6, w: 0.7 }, { on: 'str', as: 'pad', from: 45, n: 3, v: 0.25, a: 0.9, r: 1.3, pan: -0.25, w: 0.5 }, { on: 'str', as: 'bass', from: 34, v: 0.39, a: 0.6, r: 1, pan: 0.2, w: 0.3 },
        { on: 'pia', as: 'tune', v: 1.01, w: 0.6, pan: 0.08, t: ['A4:8 F4:4 E4:4 | D4:12 -:4 | Bb4:8 A4:4 G4:4 | A4:6 G4:2 E4:8 | D5:8 A4:4 F4:4 | F4:12 G4:4 | A4:8 C5:8 | G4:12 E4:4', 'Bb4:8 A4:4 G4:4 | F4:8 D4:8 | D4:8 F4:8 | E4:12 -:4 | A4:8 F4:4 E4:4 | D4:16 | G4:8 E4:8 | D4:16'] },
        { on: 'str', as: 'tune', v: 0.5, w: 0.6, a: 0.7, r: 0.9, pan: 0.35, t: ['', 'D4:8 G4:8 | F4:16 | F4:8 D4:8 | E4:8 C#4:8 | F4:16 | F4:8 D4:8 | D4:8 C#4:8 | D4:16'] },
        { on: 'pia', as: 'arp', p: '1.......5.......', from: 34, v: 0.3, w: 0.4, pan: -0.1 }, { on: 'bell', as: 'hit', p: 'X...............', bars: [0], v: 0.35, w: 0.7, pan: 0.3 }, { on: 'boomlow', as: 'hit', p: 'X...............', bars: [0, 4], v: 0.51, w: 0.5 },
      ],
    },
    story: {
      bpm: 62, order: 'A', form: ['Dm Bb F C Gm Dm A A'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.24 }, { on: 'str', as: 'pad', from: 45, n: 3, v: 0.26, a: 0.9, r: 1.3, w: 0.6, pan: -0.2 }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.24, a: 1.2, r: 1.6, h: [0.3], w: 0.8 }, { on: 'pia', as: 'arp', p: '1...5...8...5...', from: 36, v: 0.27, w: 0.5, pan: -0.1 },
        { on: 'pia', as: 'tune', v: 0.57, w: 0.6, t: ['A4:8 F4:4 E4:4 | D4:16 | C5:8 A4:4 G4:4 | E4:16 | Bb4:8 A4:4 G4:4 | F4:16 | E4:8 A4:8 | C#4:16'] },
      ],
    },
    // steel and grass: marching drums, low strings, horns
    field: {
      bpm: 104, order: 'AABA', form: ['Dm Dm Bb Bb F C Dm Dm', 'Gm Gm Bb Bb A A Dm C'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.21 }, { on: 'pia', as: 'tune', v: 0.49, h: [-1, 0.16], w: 0.7, t: [MOTIF.a, MOTIF.b] }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.21, h: [-1, 0.34], a: 1, r: 1.3, w: 0.8 },
        { on: 'spi', as: 'arp', p: '1.1.1.1.1.1.1.1.', acc: 'X.o.x.o.X.o.x.o.', from: 34, v: 0.67, h: [0.13], pan: 0.12, w: 0.25 }, { on: 'taiko2', as: 'hit', p: 'x..x..x.x..x..x.', v: 0.74, h: [0.18], w: 0.3, pan: -0.2 }, { on: 'spi', as: 'arp', p: '1.113.115.113.11', acc: 'X.oox.oox.oox.oo', from: 45, v: 0.94, h: [0.34], pan: -0.35, w: 0.3 }, { on: 'spi', as: 'arp', p: '8.5.3.5.8.5.3.5.', acc: 'x.o.o.o.x.o.o.o.', from: 50, v: 0.85, h: [0.62], pan: 0.4, w: 0.4 },
        { on: 'str', as: 'pad', from: 45, n: 3, v: 0.29, h: [0.28], a: 0.25, r: 0.5, pan: -0.15, w: 0.4 }, { on: 'str', as: 'bass', from: 34, v: 0.43, h: [0.3], a: 0.12, r: 0.3, pan: 0.15 }, { on: 'taiko1', as: 'hit', p: ['X.......X.....x.', 'X.....x.X...x.x.', 'X.......X.....x.', 'X..x..X.x.x.xxxx'], v: 0.65, h: [0.43], w: 0.25 }, { on: 'snare', as: 'hit', p: '....x..x....x.xo', v: 0.81, h: [0.72], w: 0.3, pan: 0.2 },
        { on: 'bra', as: 'tune', v: 0.95, h: [0.55], w: 0.4, t: ['A3:8 F3:4 E3:4 | D3:12 D3:2 E3:2 | F3:8 D3:4 C3:4 | Bb2:12 C3:2 D3:2 | C4:8 A3:4 G3:4 | G3:8 E3:4 D3:4 | A3:8 F3:4 E3:4 | D3:16', 'D4:6 Bb3:6 A3:4 | G3:16 | D4:6 C4:2 Bb3:8 | F3:8 Bb3:8 | A3:8 C#4:8 | E3:8 A3:4 G3:4 | F3:8 E3:4 D3:4 | C3:8 E3:4 G3:4'] },
        { on: 'stb', as: 'arp', p: '1...........1...', from: 34, v: 0.52, h: [0.68], w: 0.3 }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.5, h: [0.74], a: 0.2, r: 0.5, w: 0.5 }, ...end(), ...LAST,
      ],
    },
    // rain and neon: a machine that keeps on walking
    city: {
      bpm: 112, order: 'AABA', form: ['Dm Dm F Gm Bb Bb Gm A', 'Bb C Dm Dm Bb C A A'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.2 }, { on: 'pia', as: 'tune', v: 0.46, h: [-1, 0.24], w: 0.8, t: ['A4:6 F4:6 E4:4 | D4:16 | C5:6 A4:6 G4:4 | D4:16 | F4:6 D4:6 C4:4 | D4:16 | Bb4:6 A4:6 G4:4 | E4:8 C#4:8', 'F4:16 | G4:16 | A4:6 F4:6 E4:4 | D4:16 | F4:16 | G4:16 | A4:8 G4:8 | E4:16'] },
        { on: 'syn', as: 'arp', p: '1.11.11.1.11.11.', acc: 'X.ox.ox.X.ox.ox.', from: 34, v: 0.45, h: [0.1], w: 0.05 }, { on: 'kick', as: 'hit', p: 'X...X...X...X...', v: 0.62, h: [0.28] }, { on: 'hat', as: 'hit', p: '..x...x...x...x.', v: 0.54, h: [0.4], pan: 0.3 }, { on: 'hat', as: 'hit', p: 'xoooxoooxoooxooo', v: 0.28, h: [0.68], pan: -0.3 }, { on: 'snare', as: 'hit', p: '....X.......X...', v: 0.42, h: [0.5], w: 0.35 },
        { on: 'taiko1', as: 'hit', p: ['X.........X.....', 'X.........X...x.'], v: 0.5, h: [0.6], w: 0.2 }, { on: 'pluck', as: 'tune', v: 0.75, h: [0.32], w: 0.5, pan: 0.25, t: ['A4:6 F4:6 E4:4 | D4:16 | C5:6 A4:6 G4:4 | D4:16 | F4:6 D4:6 C4:4 | D4:16 | Bb4:6 A4:6 G4:4 | E4:8 C#4:8', ''] },
        { on: 'str', as: 'pad', from: 50, n: 3, v: 0.3, h: [0.3], a: 0.3, r: 0.6, pan: -0.25, w: 0.5 }, { on: 'spi', as: 'arp', p: '1358135813581358', acc: 'x.o.x.o.x.o.x.o.', from: 50, v: 0.62, h: [0.58], pan: 0.3, w: 0.35 }, { on: 'stb', as: 'arp', p: '1.....1.....1...', from: 34, v: 0.56, h: [0.62], w: 0.3 },
        { on: 'bra', as: 'tune', v: 0.9, h: [0.52], w: 0.4, t: ['', 'F3:12 G3:4 | G3:16 | A3:12 F3:4 | D3:16 | F3:12 G3:4 | G3:8 E3:8 | E3:16 | C#3:8 A2:8'] }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.47, h: [0.75], a: 0.2, r: 0.5, w: 0.5 }, ...end(0.46), ...LAST,
      ],
    },
    // sand: hand drums and a scale with a sting in it
    arena: {
      bpm: 108, order: 'AABA', scale: [0, 1, 4, 5, 7, 8, 10], form: ['D D Eb D D D Cm D', 'Gm Gm D D Eb Eb D D'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.21 }, { on: 'pluck3', as: 'tune', v: 0.76, h: [-1, 0.52], w: 0.5, pan: 0.15, t: ['A3:6 Bb3:2 A3:4 G3:4 | F#3:10 Eb3:2 D3:4 | G3:6 A3:2 G3:4 F#3:2 Eb3:2 | D3:16 | A3:4 C4:4 Bb3:4 A3:4 | F#3:4 G3:4 F#3:4 Eb3:4 | G3:6 F#3:2 Eb3:8 | D3:16', 'Bb3:6 A3:2 G3:8 | D4:8 Bb3:4 G3:4 | A3:6 G3:2 F#3:8 | D3:16 | G3:6 Bb3:2 G3:8 | Eb3:8 G3:8 | F#3:4 Eb3:4 D3:8 | D3:16'] },
        { on: 'taiko2', as: 'hit', p: 'X.x...x.X...x...', v: 0.56, h: [0.12], w: 0.25, pan: -0.2 }, { on: 'rim', as: 'hit', p: '..x.xo.x..x.xoxo', v: 0.67, h: [0.26], w: 0.3, pan: 0.35 }, { on: 'taiko1', as: 'hit', p: ['X.......X.X.....', 'X.......X...x.x.', 'X.......X.X.....', 'X..x..X.X.x.x.xx'], v: 0.65, h: [0.42], w: 0.25 }, { on: 'spi', as: 'arp', scale: 1, p: '1.123.321.123.21', acc: 'X.oox.oox.oox.oo', from: 50, v: 0.84, h: [0.32], pan: -0.3, w: 0.3 }, { on: 'spi', as: 'arp', p: '1.1.1.1.1.1.1.1.', acc: 'X.o.x.o.X.o.x.o.', from: 34, v: 0.69, h: [0.2], pan: 0.15, w: 0.2 },
        { on: 'str', as: 'pad', from: 45, n: 3, v: 0.27, h: [0.3], a: 0.25, r: 0.5, pan: 0.2, w: 0.4 }, { on: 'bra', as: 'tune', v: 0.96, h: [0.54], w: 0.4, t: ['A3:8 Bb3:4 A3:4 | F#3:12 Eb3:4 | G3:8 F#3:4 Eb3:4 | D3:16 | A3:8 C4:4 Bb3:4 | A3:16 | G3:8 Eb3:8 | D3:16', 'Bb3:8 A3:4 G3:4 | D4:16 | A3:8 G3:4 F#3:4 | D3:16 | G3:8 Bb3:8 | G3:12 F#3:4 | F#3:8 A3:8 | D3:16'] },
        { on: 'stb', as: 'arp', p: '1.......1.1.....', from: 34, v: 0.5, h: [0.66], w: 0.3 }, { on: 'snare', as: 'hit', p: 'x.oox.ooo.oox.xx', v: 0.48, h: [0.7], w: 0.3 }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.46, h: [0.74], a: 0.2, r: 0.5, w: 0.5 }, ...end(), ...LAST,
      ],
    },
    // ice over a deep gap: a slow swinging six, many voices
    bridge: {
      bpm: 96, steps: 12, order: 'AABA', form: ['Dm Bb F C Gm Dm Bb C', 'Bb F C Dm Bb F A A'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.2 }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.32, a: 0.8, r: 1, w: 0.8 }, { on: 'pia', as: 'tune', v: 0.47, h: [-1, 0.2], w: 0.8, t: ['A4:6 F4:4 E4:2 | D4:12 | C5:6 A4:4 G4:2 | E4:12 | Bb4:6 A4:4 G4:2 | F4:12 | D4:6 F4:6 | E4:12', 'F4:12 | A4:12 | G4:6 E4:6 | D4:12 | D4:6 F4:6 | A4:6 C5:6 | E4:12 | C#4:12'] },
        { on: 'spi', as: 'arp', p: '1.5.8.0.8.5.', acc: 'x.o.x.o.o.o.', from: 45, v: 1.07, h: [0.18], pan: -0.3, w: 0.4 }, { on: 'spi', as: 'arp', p: '1..1..1..1..', acc: 'X..o..x..o..', from: 34, v: 0.74, h: [0.32], pan: 0.15, w: 0.25 }, { on: 'taiko2', as: 'hit', p: 'x.....x.x.x.', v: 0.74, h: [0.16], w: 0.35, pan: -0.15 }, { on: 'taiko1', as: 'hit', p: ['X.....X.....', 'X.....X..X.x', 'X.....X.....', 'X..X..X.xxxx'], v: 0.65, h: [0.42], w: 0.3 }, { on: 'snare', as: 'hit', p: 'x.oox.x.ooxo', v: 0.75, h: [0.68], w: 0.4, pan: 0.2 },
        { on: 'str', as: 'bass', from: 34, v: 0.29, h: [0.24], a: 0.15, r: 0.4 }, { on: 'str', as: 'tune', v: 0.66, h: [0.34], a: 0.2, r: 0.3, w: 0.6, pan: 0.35, t: ['A4:6 F4:4 E4:2 | D4:12 | C4:6 A4:4 G4:2 | G4:6 E4:6 | Bb4:6 A4:4 G4:2 | A4:6 F4:6 | D4:6 F4:4 D4:2 | E4:6 G4:6', ''] }, { on: 'bra', as: 'tune', v: 1., h: [0.54], w: 0.5, t: ['A3:6 F3:4 E3:2 | D3:12 | C4:6 A3:4 G3:2 | G3:6 E3:6 | Bb3:6 A3:4 G3:2 | A3:6 F3:6 | D3:6 F3:4 D3:2 | E3:6 G3:6', 'F3:6 D3:4 F3:2 | A3:12 | G3:6 E3:4 G3:2 | A3:12 | D4:6 C4:4 Bb3:2 | A3:6 C4:6 | C#4:6 A3:6 | E3:12'] },
        { on: 'cho', as: 'pad', from: 62, n: 2, v: 0.54, h: [0.72], a: 0.2, r: 0.5, w: 0.5 }, { on: 'crash', as: 'hit', p: 'X...........', bars: [0], h: [0.52], v: 0.47, w: 0.3 }, { on: 'swell', as: 'rise', bars: [7], h: [0.46], v: 0.36, w: 0.3 }, { on: 'str', as: 'tune', t: ['D4:12 | D4:12 | D4:12 | D4:12 | D4:12 | D4:12 | D4:12 | D4:12'], v: 0.33, last: 1, w: 0.6 }, { on: 'taiko1', as: 'hit', p: 'X.x.........', v: 0.48, last: 1, w: 0.5 },
      ],
    },
    // moonlight: a few plucked strings and a lot of silence, then all the drums
    court: {
      bpm: 88, order: 'AABA', scale: [0, 1, 5, 7, 8], form: ['D5 D5 Eb D5 Gm Gm Eb D5', 'Gm Eb D5 D5 Cm Eb D5 D5'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.21 }, { on: 'pluck', as: 'tune', v: 0.97, h: [-1, 0.7], w: 0.6, pan: 0.12, t: ['A4:6 Bb4:2 A4:4 G4:4 | Eb4:4 D4:12 | G4:4 A4:2 Bb4:2 G4:8 | A4:16 | D5:6 Bb4:2 A4:4 G4:4 | Bb4:4 A4:4 G4:8 | Eb4:6 G4:2 Bb4:8 | A4:4 G4:2 Eb4:2 D4:8', 'G4:8 Bb4:8 | Bb4:4 A4:4 G4:8 | A4:16 | D4:8 Eb4:4 D4:4 | G4:8 Eb4:8 | G4:4 Eb4:4 G4:4 Bb4:4 | A4:16 | D4:16'] },
        { on: 'pluck3', as: 'arp', scale: 1, p: '1..11.1.1..11.2.', acc: 'X..ox.o.X..ox.o.', from: 50, v: 0.63, h: [0.34], w: 0.3, pan: -0.3 }, { on: 'rim', as: 'hit', p: 'x.oox.o.x.oox.o.', v: 0.72, h: [0.46], w: 0.35, pan: 0.35 }, { on: 'taiko2', as: 'hit', p: ['X.....x...X.x...', 'X.....x.x.X.x.xx'], v: 0.54, h: [0.14], w: 0.4, pan: -0.15 }, { on: 'taiko1', as: 'hit', p: ['X...............', 'X.......X...X...'], v: 0.73, h: [0.36], w: 0.4 },
        { on: 'str', as: 'pad', from: 45, n: 3, v: 0.27, h: [0.3], a: 0.5, r: 0.7, w: 0.5, pan: -0.2 }, { on: 'spi', as: 'arp', scale: 1, p: '6666666666666666', acc: 'xoooxoooxoooxooo', from: 50, v: 0.45, h: [0.6], pan: 0.4, w: 0.5 }, { on: 'spi', as: 'arp', p: '1.1.1.1.1.1.1.1.', acc: 'X.o.x.o.X.o.x.o.', from: 34, v: 0.7, h: [0.52], pan: 0.1, w: 0.2 },
        { on: 'bra', as: 'tune', v: 0.66, h: [0.64], w: 0.4, t: ['A3:12 G3:4 | Eb3:4 D3:12 | G3:8 Bb3:8 | A3:16 | D4:8 Bb3:8 | Bb3:8 G3:8 | Eb3:8 G3:8 | A3:4 G3:4 D3:8', 'G3:8 Bb3:8 | G3:16 | A3:16 | D3:16 | G3:8 Eb3:8 | G3:8 Bb3:8 | A3:16 | D3:16'] }, { on: 'cho', as: 'pad', from: 57, n: 3, v: 0.44, h: [0.76], a: 0.3, r: 0.6, w: 0.5 }, { on: 'bell', as: 'hit', p: 'X...............', bars: [0], v: 0.23, w: 0.7 }, ...end(0.46), ...LAST,
      ],
    },
    // the last place: organ, voices, and drums as heavy as doors
    final: {
      bpm: 76, order: 'AB', form: ['Dm Bb Gm A Dm C Bb A', 'Bb C Dm Dm Gm Bb A A'], parts: [
        { on: 'drone', as: 'bass', stay: 38, v: 0.2 }, { on: 'org', as: 'pad', from: 50, n: 3, v: 0.18, a: 0.1, r: 0.35, w: 0.7 }, { on: 'org', as: 'bass', from: 34, v: 0.29, a: 0.08, r: 0.3, h: [0.16], w: 0.4 },
        { on: 'cho', as: 'tune', v: 0.85, a: 0.16, r: 0.35, h: [0.08], w: 0.7, t: ['A4:8 F4:4 E4:4 | F4:12 D4:4 | G4:8 Bb4:4 A4:4 | A4:8 E4:8 | F4:8 E4:4 D4:4 | E4:8 G4:8 | F4:8 D4:8 | C#4:8 E4:8', 'D4:8 F4:8 | E4:8 G4:8 | A4:16 | F4:16 | G4:8 Bb4:8 | F4:8 D4:8 | E4:16 | C#4:16'] },
        { on: 'taiko1', as: 'hit', p: ['X.......X.......', 'X.......X...X.X.'], v: 0.71, h: [0.28], w: 0.35 }, { on: 'taiko2', as: 'hit', p: 'x..x..x.x..x..x.', v: 0.76, h: [0.4], w: 0.3, pan: -0.2 }, { on: 'spi', as: 'arp', p: '1.111.111.111.11', acc: 'X.oox.oox.oox.oo', from: 34, v: 0.88, h: [0.34], pan: 0.15, w: 0.25 }, { on: 'spi', as: 'arp', p: '1.113.115.113.11', acc: 'X.oox.oox.oox.oo', from: 50, v: 0.83, h: [0.55], pan: -0.35, w: 0.35 },
        { on: 'bra', as: 'tune', v: 0.62, h: [0.46], w: 0.45, t: ['D3:16 | Bb2:16 | D3:16 | C#3:8 E3:8 | A3:8 F3:4 E3:4 | G3:8 E3:4 D3:4 | F3:8 D3:4 C3:4 | A2:8 C#3:8', 'F3:16 | G3:16 | A3:8 F3:4 E3:4 | D3:16 | Bb3:16 | D4:8 Bb3:8 | C#4:16 | A3:8 E3:8'] }, { on: 'str', as: 'pad', from: 45, n: 3, v: 0.28, h: [0.3], a: 0.2, r: 0.5, w: 0.4, pan: -0.2 }, { on: 'stb', as: 'arp', p: '1.......1.......', from: 34, v: 0.63, h: [0.6], w: 0.35 }, { on: 'snare', as: 'hit', p: 'x..ox.o.x..ox.oo', v: 0.56, h: [0.7], w: 0.35 }, { on: 'bell', as: 'hit', p: 'X...............', bars: [0, 4], v: 0.19, w: 0.7 }, ...end(0.54), ...LAST,
      ],
    },
    // ---- heard once at the end ----
    win: {
      bpm: 92, once: 1, order: 'A', form: ['Bb C D D'], parts: [
        { on: 'bra', as: 'tune', v: 0.95, w: 0.5, t: ['D3:4 F3:4 Bb3:8 | E3:4 G3:4 C4:8 | D4:32 | -:16'] }, { on: 'bra', as: 'tune', v: 0.6, w: 0.5, pan: -0.3, t: ['Bb2:16 | C3:16 | A3:32 | -:16'] }, { on: 'str', as: 'pad', from: 50, n: 3, v: 0.36, a: 0.15, r: 1.2, w: 0.5 }, { on: 'str', as: 'bass', from: 34, v: 0.45, a: 0.1, r: 1 }, { on: 'cho', as: 'pad', from: 62, n: 3, v: 0.55, a: 0.25, r: 1.6, w: 0.7 },
        { on: 'taiko1', as: 'hit', p: ['X...x.x.X...x.x.', 'X...x.x.X.x.xxxx', 'X...............', '................'], v: 0.55, w: 0.35 }, { on: 'snare', as: 'hit', p: ['................', '........ooooxxxx', '................', '................'], v: 0.75, w: 0.3 }, { on: 'crash', as: 'hit', p: 'X...............', bars: [0, 2], v: 0.6, w: 0.4 }, { on: 'bell', as: 'hit', p: 'X...............', bars: [2], v: 0.3, w: 0.7 },
      ],
    },
    lose: {
      bpm: 60, once: 1, order: 'A', form: ['Dm Dm Gm Dm'], parts: [
        { on: 'boomlow', as: 'hit', p: 'X...............', bars: [0], v: 0.5, w: 0.5 }, { on: 'drone', as: 'bass', stay: 38, v: 0.3, r: 2 }, { on: 'str', as: 'pad', from: 45, n: 3, v: 0.27, a: 1, r: 1.6, w: 0.6 }, { on: 'pia', as: 'tune', v: 0.75, w: 0.7, t: ['-:16 | A4:8 F4:4 E4:4 | D4:8 Bb3:8 | A3:8 D3:8'] }, { on: 'cho', as: 'pad', from: 57, n: 2, v: 0.13, a: 1.4, r: 2, w: 0.8, bars: [2, 3] },
      ],
    },
  };
})();
