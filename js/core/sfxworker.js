// Synthesises the sound effects on a background thread so the game never hitches.
importScripts('sfx.js');
onmessage = (e) => { for (const n of e.data) { const b = HY.sfx[n].fn(); postMessage([n, b], [b.buffer]); } };
