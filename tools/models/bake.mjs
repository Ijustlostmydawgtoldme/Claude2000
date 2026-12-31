// Bakes every sculpted model into js/data/models.js (quantised, 3 levels of detail).
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { surfaceNets, shadeData } from './sdf.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MATERIALS } from './materials.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { createHash } from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = isMainThread ? process.argv : workerData.argv;
const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const outArg = (argv.find((a) => a.startsWith('--out=')) || '').slice(6);
const cacheDir = path.join(process.env.BAKE_CACHE || path.join(here, '.cache'));
fs.mkdirSync(cacheDir, { recursive: true });
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;

const sources = ['bones.mjs', 'gear.mjs', 'vehicles.mjs', 'props.mjs', 'bosses.mjs', 'cat.mjs'].filter((f) => fs.existsSync(path.join(here, f)));
const parts = [];
for (const s of sources) parts.push(...(await import('./' + s)).PARTS);

function compact(pos, idx) {
  const map = new Int32Array(pos.length / 3).fill(-1), out = [];
  const ni = new Uint32Array(idx.length); let n = 0;
  for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) { map[v] = n++; out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } ni[i] = map[v]; }
  return { pos: Float32Array.from(out), idx: ni };
}
function orient(m, sdf, cell) { // make sure triangles face outwards
  let s = 0; const { pos, idx } = m;
  for (let t = 0; t < Math.min(idx.length, 6000); t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    const x = (pos[a] + pos[b] + pos[c]) / 3, y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    s += sdf(x + (nx / l) * cell, y + (ny / l) * cell, z + (nz / l) * cell) - sdf(x - (nx / l) * cell, y - (ny / l) * cell, z - (nz / l) * cell);
  }
  if (s < 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
}

function bakePart(p) {
  const lods = p.tris.map(() => ({ pos: [], nor: [], ao: [], cur: [], mat: [], idx: [] }));
  const totalW = p.groups.reduce((s, g) => s + (g.w || 1), 0);
  for (const g of p.groups) {
    const cell = g.cell || p.cell;
    const [lo, hi] = g.b || p.b;
    const pad = cell * 2;
    const raw = surfaceNets(g.sdf, lo.map((v) => v - pad), hi.map((v) => v + pad), cell);
    if (!raw.idx.length) { console.warn('  empty group', p.name, g.mat); continue; }
    orient(raw, g.sdf, cell);
    let src = raw;
    p.tris.forEach((budget, li) => {
      const target = Math.max(12, Math.round((budget * (g.w || 1)) / totalW)) * 3;
      let m = src;
      if (src.idx.length > target) {
        let [ni] = MeshoptSimplifier.simplify(src.idx, src.pos, 3, target, 1, ['Prune']);
        if (ni.length > target * 1.35) { const [n2] = MeshoptSimplifier.simplifySloppy(src.idx, src.pos, 3, null, target, 1); if (n2.length >= target * 0.3) ni = n2; }
        m = compact(src.pos, ni);
      } else m = { pos: src.pos.slice(), idx: src.idx.slice() };
      const s = shadeData(g.sdf, m.pos, cell, p.ao, p.aoSdf || (p.groups.length > 1 ? (x, y, z) => { let d = 1e9; for (const q of p.groups) d = Math.min(d, q.sdf(x, y, z)); return d; } : g.sdf));
      const L = lods[li], base = L.pos.length / 3, mi = MATERIALS.findIndex((q) => q.name === g.mat);
      if (mi < 0) throw new Error('unknown material ' + g.mat);
      for (let i = 0; i < m.pos.length; i++) { L.pos.push(m.pos[i]); L.nor.push(s.nor[i]); }
      for (let i = 0; i < m.pos.length / 3; i++) { L.ao.push(s.ao[i]); L.cur.push(s.cur[i]); L.mat.push(mi); }
      for (let i = 0; i < m.idx.length; i++) L.idx.push(m.idx[i] + base);
    });
  }
  return lods;
}

// cache key: the shape itself, sampled at scattered points, plus the meshing settings
const keyOf = (p) => {
  const h = createHash('md5').update(JSON.stringify([p.name, p.cell, p.tris, p.ao, p.b, 3]));
  for (const g of p.groups) {
    const [lo, hi] = g.b || p.b, v = new Float32Array(1500);
    for (let i = 0; i < v.length; i++) v[i] = g.sdf(lo[0] + (hi[0] - lo[0]) * ((i * 0.7548776662) % 1), lo[1] + (hi[1] - lo[1]) * ((i * 0.5698402909) % 1), lo[2] + (hi[2] - lo[2]) * ((i * 0.3819660113) % 1));
    h.update(JSON.stringify([g.mat, g.w, g.cell, g.b])).update(Buffer.from(v.buffer));
  }
  return h.digest('hex');
};
const cacheFile = (p) => path.join(cacheDir, `${p.name}-${(p.key ||= keyOf(p))}.json`);
const wanted = parts.filter((p) => !only.length || only.includes(p.name));

if (!isMainThread) {
  parentPort.on('message', (name) => {
    const p = parts.find((q) => q.name === name), t0 = Date.now();
    fs.writeFileSync(cacheFile(p), JSON.stringify(bakePart(p)));
    parentPort.postMessage({ name, ms: Date.now() - t0 });
  });
} else {
  const todo = wanted.filter((p) => !fs.existsSync(cacheFile(p))).sort((a, b) => b.tris[0] - a.tris[0]).map((p) => p.name);
  for (const n of todo) for (const f of fs.readdirSync(cacheDir)) if (f.startsWith(n + '-') && f.length === n.length + 38) fs.unlinkSync(path.join(cacheDir, f));
  await Promise.all(Array.from({ length: Math.min(os.cpus().length, todo.length) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { argv: process.argv } });
    const next = () => { const n = todo.shift(); if (n) w.postMessage(n); else w.terminate().then(done); };
    w.on('message', (m) => { console.log('  baked', m.name, m.ms + 'ms'); next(); }); w.on('error', fail); next();
  })));
  pack();
}

function pack() {
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s; if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); } return [Math.round(x * 127), Math.round(y * 127)]; };

const chunks = []; let off = 0; const manifest = {};
const push = (buf) => { const pad = (4 - (buf.length % 4)) % 4; chunks.push(buf, Buffer.alloc(pad)); const o = off; off += buf.length + pad; return o; };
let T = [0, 0, 0];
for (const p of wanted) {
  const lods = JSON.parse(fs.readFileSync(cacheFile(p)));
  const entry = [];
  lods.forEach((L, li) => {
    if (!L.idx.length) return;
    // reorder for cache + compression
    const vcount = L.pos.length / 3;
    const idx = Uint32Array.from(L.idx);
    const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < vcount; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], L.pos[i * 3 + c]); hi[c] = Math.max(hi[c], L.pos[i * 3 + c]); }
    const pos = new Uint16Array(unique * 3), aux = new Int8Array(unique * 2), sh = new Uint8Array(unique * 3);
    for (let i = 0; i < vcount; i++) {
      const o = remap[i]; if (o === 0xffffffff) continue;
      for (let c = 0; c < 3; c++) pos[o * 3 + c] = Math.round(((L.pos[i * 3 + c] - lo[c]) / (hi[c] - lo[c] || 1)) * 65535);
      const [a, b] = oct(L.nor[i * 3], L.nor[i * 3 + 1], L.nor[i * 3 + 2]); aux[o * 2] = a; aux[o * 2 + 1] = b;
      sh[o * 3] = Math.round(Math.max(0, Math.min(1, L.ao[i])) * 255); sh[o * 3 + 1] = Math.round((L.cur[i] * 0.5 + 0.5) * 255); sh[o * 3 + 2] = L.mat[i];
    }
    const planar = (arr, stride, C) => { const n = arr.length / stride, out = new C(arr.length); for (let c = 0; c < stride; c++) { let prev = 0; for (let i = 0; i < n; i++) { const v = arr[i * stride + c]; out[c * n + i] = v - prev; prev = v; } } return out; };
    const id = new Int32Array(idx.length); let pv = 0; for (let i = 0; i < idx.length; i++) { id[i] = idx[i] - pv; pv = idx[i]; }
    const wide = unique > 32767; const di = wide ? id : Int16Array.from(id);
    const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    // split 16 bit streams into high/low bytes so gzip can squeeze them
    const split16 = (a) => { const b = bytes(a), n = b.length / 2, o = Buffer.alloc(b.length); for (let i = 0; i < n; i++) { o[i] = b[i * 2]; o[n + i] = b[i * 2 + 1]; } return o; };
    entry.push({ v: unique, i: idx.length, lo: lo.map((x) => +x.toFixed(5)), hi: hi.map((x) => +x.toFixed(5)), w: wide ? 1 : 0, p: push(split16(planar(pos, 3, Uint16Array))), n: push(bytes(planar(aux, 2, Int8Array))), s: push(bytes(planar(sh, 3, Uint8Array))), x: push(wide ? bytes(di) : split16(di)) });
    T[li] += idx.length / 3;
  });
  manifest[p.name] = entry;
  console.log(p.name.padEnd(14), entry.map((e) => `${e.i / 3}t/${e.v}v`).join('  '));
}
const bin = Buffer.concat(chunks), gz = zlib.gzipSync(bin, { level: 9 });
const out = outArg || path.join(here, '../../js/data/models.js');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `// Generated by tools/models/bake.mjs - sculpted meshes (gzip + base64). Do not edit by hand.\nwindow.HY_MODELS = {\nmaterials: ${JSON.stringify(MATERIALS)},\nmeshes: ${JSON.stringify(manifest)},\ndata: "${gz.toString('base64')}"\n};\n`);
console.log('total tris per LOD', T, 'raw', (bin.length / 1024) | 0, 'KB, gz', (gz.length / 1024) | 0, 'KB');
}
