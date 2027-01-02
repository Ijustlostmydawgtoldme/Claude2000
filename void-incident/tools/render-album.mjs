// The album by "John Troll": the boss fight as one long mix, and the same five stages played by a bossa nova band (bossa.mjs).
// Usage: node tools/render-album.mjs [fight] [bossa]   (needs ffmpeg). Writes soundtrack/*.mp3 with the covers inside.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { SR, PRE, SONGS, Song, once, kit, reseed, hz, bq, low, riff, drums, chip, piano, box, choir, mix, wav } from './render-music.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'soundtrack'), { floor, max, min, abs, pow, round } = Math;

// ---- the last stage has no end in the game, it only repeats. Here it gets one: everybody at once, and then the music box from the title page ----
const finale = (s) => {
  const t = s.bar(48); riff(s, 'g', t, '0o' + ' _'.repeat(55), 0.25, { bass: false }); low(s, 48, ['E2'], 'x_______________'); drums(s, 48, 1, 'k x--------------- c x--------------- 3 x---------------');
  s.put('ld', chip(hz('E6'), 4.4, { slide: 1, hold: 0.35 }), t, 0.9); s.put('ld2', chip(hz('E5'), 4.6, { pw: 0.5, hold: 0.5 }), t, 0.8); for (const n of ['E4', 'B4', 'E5', 'G5']) s.put('chr', choir(hz(n), 4.6), t, 0.6); for (const n of ['E2', 'E3', 'B3', 'E4', 'G4', 'B4']) s.put('pn', piano(hz(n), 3.2, 0.9), t, 0.8);
};
const laugh = () => { const s = new Song(168, 3); [['E5', 0], ['G5', 3], ['A#5', 6], ['A5', 9], ['G5', 12.2], ['E5', 14.6]].forEach(([n, k]) => s.put('bx', box(hz(n), 1), k * 0.165, 1)); return mix(s, {}, { room: [2.6, 0.5, 3000] }); };

// ---- putting the stages together ----
const mix5 = (P) => {
  const at = [], gap = 12 * P[1].q / 4; let t = 0; P.forEach((p, i) => { at.push(t); t += p.len + (i === 1 ? gap : 0); }); const total = t + 7.6, n = round((total + PRE) * SR), L = new Float32Array(n), R = new Float32Array(n), O = [L, R];
  const lay = (p, c, t0, from, to, g = () => 1) => { const b = p.ch[c], o = O[c], s0 = round(t0 * SR), a = round((from + PRE) * SR), z = min(b.length, round((to + PRE) * SR)); for (let i = max(0, a); i < z; i++) { const j = s0 + i; if (j >= 0 && j < n) o[j] += b[i] * g((i - a) / SR); } };
  for (const c of [0, 1]) {
    lay(P[0], c, at[0], -PRE, 99);
    // the computer freezes: the last sixteenth again and again, then it is dead
    lay(P[1], c, at[1], -PRE, P[1].len); const q = P[1].q / 4, b = P[1].ch[c], s1 = round((P[1].len - q + PRE) * SR), m = round(q * SR), a = round((at[1] + P[1].len + PRE) * SR); for (let i = 0; i < m * 12; i++) { const k = i % m; O[c][a + i] += b[s1 + k] * min(1, k / 60, (m - k) / 60) * (i < m * 11 ? 0.88 : 0.88 * (1 - (i - m * 11) / m)); }
    // the hold music dies like a tape, and something breathes in
    const p = P[2], stop = 2 * p.q, D = stop * 1.02; lay(p, c, at[2], 0, p.len - stop); { const x = p.ch[c], s0 = round((p.len - stop + PRE) * SR), o0 = round((at[2] + p.len - stop + PRE) * SR); let r = s0; for (let i = 0; i < D * SR; i++) { const k = i / (D * SR); r += pow(1 - k, 0.8); const j = floor(r), u = r - j; O[c][o0 + i] += (x[j] * (1 - u) + x[j + 1] * u) * (1 - k * k); } }
    const v = P[3].ch[c], e = round((at[3] + PRE) * SR), w = round(1.9 * SR), v0 = round((PRE + 0.03) * SR); for (let i = 1; i < w; i++) { const k = 1 - i / w; O[c][e - i] += v[v0 + i] * pow(k, 2.6) * 0.85; }
    lay(P[3], c, at[3], -PRE, 99); const E = P[4].len; lay(P[4], c, at[4], -PRE, 99, (t) => pow(max(0, 1 - max(0, t - E - 0.9) / 3.9), 1.6)); lay({ ch: P[4].box }, c, at[4] + E + 2.9, -0.05, 99, () => 0.2);
  }
  return { L, R, at, total };
};
// nothing louder than the ceiling, without cracking: looks 5 ms ahead
const limit = (L, R, top = 0.86) => { const n = L.length, w = round(0.005 * SR), need = new Float32Array(n + w).fill(1); for (let i = 0; i < n; i++) { const x = max(abs(L[i]), abs(R[i])); need[i] = x > top ? top / x : 1; } const q = new Int32Array(n + w); let a = 0, z = 0, g = 1, sum = w, hit = 0; const held = new Float32Array(w).fill(1), rel = 1 - Math.exp(-1 / (0.09 * SR)); for (let i = 0; i < n + w; i++) { while (z > a && need[q[z - 1]] >= need[i]) z--; q[z++] = i; while (q[a] <= i - w) a++; const m = need[q[a]]; g = m < g ? m : g + (m - g) * rel; sum += g - held[i % w]; held[i % w] = g; if (i >= w) { const k = sum / w; if (k < 0.98) hit++; L[i - w] *= k; R[i - w] *= k; } } return hit / n; };
const fade = (L, R, a, z) => { for (let i = round(a * SR); i < L.length; i++) { const k = max(0, 1 - (i / SR - a) / (z - a)); L[i] *= k * k; R[i] *= k * k; } };
const level = (file) => { const r = execFileSync('bash', ['-c', `ffmpeg -hide_banner -nostats -i "$1" -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|LRA|Peak):" | tr -s ' \\n' ' '`, '_', file]).toString(); return r.trim(); };

// ---- writing the MP3: title, artist, chapters, cover ----
const mp3 = (name, [L, R], tags, chapters, cover) => {
  fs.mkdirSync(OUT, { recursive: true }); const tmp = path.join(process.env.TMPDIR || '/tmp', `album-${process.pid}`), w = tmp + '.wav', m = tmp + '.txt', file = path.join(OUT, name + '.mp3'), esc = (s) => String(s).replace(/([=;#\\\n])/g, '\\$1'), ms = (t) => round(t * 1000);
  fs.writeFileSync(w, wav(L, R)); fs.writeFileSync(m, ';FFMETADATA1\n' + Object.entries(tags).map(([k, v]) => `${k}=${esc(v)}\n`).join('') + chapters.map(([t, z, n]) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${ms(t)}\nEND=${ms(z)}\ntitle=${esc(n)}\n`).join(''));
  const pic = cover && fs.existsSync(cover); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-i', m, ...(pic ? ['-i', cover] : []), '-map', '0:a', ...(pic ? ['-map', '2:v', '-filter:v', 'scale=1500:1500:flags=lanczos', '-c:v', 'mjpeg', '-q:v', '3', '-pix_fmt:v', 'yuvj444p', '-disposition:v', 'attached_pic', '-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)'] : []), '-map_metadata', '1', '-map_chapters', '1', '-codec:a', 'libmp3lame', '-b:a', '256k', '-ar', '44100', '-id3v2_version', '3', file]); fs.unlinkSync(w); fs.unlinkSync(m);
  console.log(`${path.relative(ROOT, file)}  ${(L.length / SR / 60) | 0}:${String(round(L.length / SR) % 60).padStart(2, '0')}  ${(fs.statSync(file).size / 1048576).toFixed(1)} MB  cover ${pic ? 'in' : 'MISSING'}  ${level(file)}`);
};
const job = (data) => new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: data }); w.on('message', res); w.on('error', rej); });

if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2), all = !want.length;
  if (all || want.includes('fight')) {
    const P = await Promise.all(['p1', 'p2', 'p3', 'p4', 'p5'].map((n) => job({ stage: n }))), { L, R, at, total } = mix5(P); for (const b of [L, R]) bq(b, 'hp', 22); const hit = limit(L, R); for (const b of [L, R]) for (let i = 0; i < b.length; i++) b[i] *= 0.84; fade(L, R, total - 1, total + PRE); const N = ['Problem?', 'Stain', 'Please hold', 'Void', 'Everything he has left'];
    console.log('stages start at ' + at.map((t) => `${(t / 60) | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`).join('  ') + `  limiter busy ${(hit * 100).toFixed(2)}%`);
    mp3('The VOID Incident (Boss Fight)', [L, R], { title: 'The VOID Incident (Boss Fight)', artist: 'John Troll', album_artist: 'John Troll', album: 'The VOID Incident', track: '1/2', genre: 'Soundtrack', date: '2027' }, at.map((t, i) => [t + PRE, i < 4 ? at[i + 1] + PRE : total + PRE, `Stage ${i + 1}: ${N[i]}`]), path.join(OUT, 'cover-boss-fight.jpg'));
  }
  if (all || want.includes('bossa')) await (await import('./bossa.mjs')).make({ job, mp3, limit, OUT });
} else if (workerData && workerData.stage) {
  const n = workerData.stage; once(8); kit(); reseed(4242 + n.length * 97 + n.charCodeAt(n.length - 1)); if (n === 'p5') Song.ending = finale; const [s, ch] = SONGS[n](); Song.ending = null; const bx = n === 'p5' ? laugh() : []; parentPort.postMessage({ len: s.L, q: s.q, ch, box: bx }, [...ch, ...bx].map((b) => b.buffer));
} else if (workerData && workerData.stem) { const { play } = await import('./bossa.mjs'); const r = play(workerData.stem, workerData); parentPort.postMessage(r, r.bufs.map((b) => b.buffer)); }
