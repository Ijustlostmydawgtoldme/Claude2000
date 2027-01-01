// Puts the fighter model (ALS Ragdoll by samllea1, CC BY 4.0) into a script, byte for byte, so the game also runs from a double-clicked page.
// node tools/pack-model.mjs path/to/als_ragdoll.glb
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = process.argv[2] || path.join(root, 'assets/als_ragdoll.glb'), b = fs.readFileSync(src);
if (b.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a GLB');
fs.writeFileSync(path.join(root, 'js/data/model.js'), `// "ALS Ragdoll" by samllea1 (https://sketchfab.com/samllea1), CC BY 4.0, https://sketchfab.com/3d-models/als-ragdoll-85749f3faba94585a4e2a8fcd2e73dbe\n// The original GLB, unchanged, as base64. Made by tools/pack-model.mjs\n'use strict';\n(globalThis.DW = globalThis.DW || {}).GLB = '${b.toString('base64')}';\n`);
console.log('js/data/model.js', fs.statSync(path.join(root, 'js/data/model.js')).size);
