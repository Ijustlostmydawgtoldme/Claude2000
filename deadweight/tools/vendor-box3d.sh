#!/bin/sh
# Rebuilds js/vendor/box3d.bundle.js: Box3D (Erin Catto, MIT) from the npm package @endel/box3d, as one classic
# script with the WebAssembly inside, so the game also runs from a double-clicked index.html.
set -e
OUT="$(cd "$(dirname "$0")/.." && pwd)/js/vendor/box3d.bundle.js"
cd "$(mktemp -d)" && npm init -y >/dev/null && npm i @endel/box3d@0.2.0 esbuild@0.25.0 >/dev/null
cat > build.mjs <<'JS'
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const dist = path.resolve('node_modules/@endel/box3d/dist');
fs.writeFileSync('entry.js', `
import wasm from ${JSON.stringify(dist + '/wasm/box3d-simd.wasm')};
import { init as load } from ${JSON.stringify(dist + '/runtime.js')};
export * from ${JSON.stringify(dist + '/raw.js')};
export { readTransforms, saveWorld, loadWorld } from ${JSON.stringify(dist + '/extras.js')};
export { M, f32, u8, dv, mem, memory, takeSnapshot, restoreSnapshot, malloc, free, allocArray } from ${JSON.stringify(dist + '/runtime.js')};
export const init = () => load({ instantiateWasm: (imports, done) => { WebAssembly.instantiate(wasm, imports).then((r) => done(r.instance, r.module)); return {}; } });
`);
await build({ entryPoints: ['entry.js'], bundle: true, minify: true, format: 'iife', globalName: 'B3', platform: 'browser', legalComments: 'none', outfile: process.argv[2],
  loader: { '.wasm': 'binary' }, define: { 'import.meta.url': '"file:///"' }, external: ['node:*', 'module', 'fs', 'path', 'url'],
  banner: { js: '/* Box3D (c) Erin Catto, MIT. WebAssembly build: @endel/box3d 0.2.0 (c) Endel Dreyer, MIT. Built by tools/vendor-box3d.sh */' },
  plugins: [{ name: 'simd-only', setup(b) { b.onLoad({ filter: /runtime\.js$/ }, (a) => { let t = fs.readFileSync(a.path, 'utf8');
    t = t.replace('const moduleArgs = options.locateFile ? { locateFile: options.locateFile } : {};', 'const moduleArgs = options;').replace('(await import("./wasm/box3d.mjs")).default(moduleArgs)', '{ throw new Error("no SIMD"); }');
    if (!t.includes('const moduleArgs = options;')) throw new Error('runtime.js changed'); return { contents: t, loader: 'js' }; }); } }] });
JS
node build.mjs "$OUT"; ls -la "$OUT"
