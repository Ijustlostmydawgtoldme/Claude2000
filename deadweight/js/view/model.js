// Reads the GLB and cuts it into the 18 visible body parts, each in its own axes (see body/skeleton.js). Also bakes a closed fist for both hands.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body, DEG } = DW;
  const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  // which visible part a bone belongs to
  const partOf = (bone) => {
    const s = /_l(_|$)/.test(bone) ? 'L' : 'R'; if (/^pelvis/.test(bone)) return 'pelvis'; if (/^spine_01/.test(bone)) return 'belly'; if (/^spine_02/.test(bone)) return 'waist'; if (/^(spine_03|clavicle)/.test(bone)) return 'chest'; if (/^neck/.test(bone)) return 'neck'; if (/^head/.test(bone)) return 'head';
    if (/^upperarm/.test(bone)) return 'upperArm' + s; if (/^lowerarm/.test(bone)) return 'foreArm' + s; if (/^(hand|index|middle|ring|pinky|thumb)/.test(bone)) return 'hand' + s; if (/^thigh/.test(bone)) return 'thigh' + s; if (/^calf/.test(bone)) return 'calf' + s; return 'foot' + s;
  };
  const mat = (n) => { // node matrix, column-major
    if (n.matrix) return n.matrix.slice(); const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, t[0], t[1], t[2], 1];
  };
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const apply = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
  const turnModel = (p) => [-p[2], p[1], p[0]]; // the GLB looks along +x, the game along +z

  // the body of the GLB. Costumes are sewn on a second thread, so both threads read it for themselves, each only once
  let model = null; DW.theModel = () => model || (model = DW.model = DW.readModel(DW.GLB));

  // returns { parts: [{ name, pos, nor, fistPos, fistNor, eye, idx }] } in the order of body.P
  DW.readModel = (base64) => {
    const bin = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)), dv = new DataView(bin.buffer), jl = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(bin.subarray(20, 20 + jl))), base = 20 + jl + 8;
    const acc = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], st = v.byteStride || T.BYTES_PER_ELEMENT * n, o = base + (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * n); if (st === T.BYTES_PER_ELEMENT * n) out.set(new T(bin.buffer.slice(o, o + a.count * st))); else for (let k = 0; k < a.count; k++) out.set(new T(bin.buffer.slice(o + k * st, o + k * st + T.BYTES_PER_ELEMENT * n)), k * n); return out; };
    const up = {}; g.nodes.forEach((n, i) => (n.children || []).forEach((c) => (up[c] = i))); const world = (i) => { let m = mat(g.nodes[i]); while (up[i] !== undefined) { i = up[i]; m = mul(mat(g.nodes[i]), m); } return m; };
    const skin = g.skins[0], ibm = acc(skin.inverseBindMatrices), bones = skin.joints.map((j, k) => { const w = world(j); return { name: g.nodes[j].name, m: mul(w, Array.from(ibm.subarray(k * 16, k * 16 + 16))), at: turnModel([w[12], w[13], w[14]]) }; }), boneAt = {}; for (const b of bones) boneAt[b.name.replace(/_0?\d+$/, '')] = b.at;
    const raw = {}; for (const p of body.P) if (p.at) raw[p.n] = { pos: [], nor: [], bone: [], eye: [], idx: [] };
    for (const mesh of g.meshes) for (const pr of mesh.primitives) {
      const pos = acc(pr.attributes.POSITION), nor = acc(pr.attributes.NORMAL), jo = acc(pr.attributes.JOINTS_0), we = acc(pr.attributes.WEIGHTS_0), ix = acc(pr.indices), eye = /Default/.test(g.materials[pr.material].name) ? 1 : 0, map = new Int32Array(pos.length / 3), home = [];
      for (let i = 0; i < map.length; i++) { let k = 0; for (let c = 1; c < 4; c++) if (we[i * 4 + c] > we[i * 4 + k]) k = c; const b = bones[jo[i * 4 + k]], r = raw[partOf(b.name)], P = turnModel(apply(b.m, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1)), N = V.norm([], turnModel(apply(b.m, nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], 0))); map[i] = r.pos.length; home[i] = r; r.pos.push(P); r.nor.push(N); r.bone.push(b.name); r.eye.push(eye); }
      for (let i = 0; i < ix.length; i += 3) home[ix[i]].idx.push(map[ix[i]], map[ix[i + 1]], map[ix[i + 2]]);
    }
    const parts = body.P.filter((p) => p.at).map((p) => {
      const r = raw[p.n], n = r.pos.length, o = { name: p.n, n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), eye: Uint8Array.from(r.eye), idx: Uint32Array.from(r.idx) };
      for (let i = 0; i < n; i++) { o.pos.set(Q.unrot([], p.q, V.sub([], r.pos[i], p.at)), i * 3); o.nor.set(Q.unrot([], p.q, r.nor[i]), i * 3); }
      if (/^hand/.test(p.n)) fist(o, p, r.bone, boneAt); return o;
    });
    return { parts, by: Object.fromEntries(parts.map((p) => [p.name, p])) };
  };

  // Closes the hand around a handle of 2.8 cm: the fingers wrap around the grip point (body.grip), the thumb folds over them.
  const fist = (o, p, bone, boneAt) => {
    const s = p.hand ? 'l' : 'r', m = p.hand ? -1 : 1, loc = (n) => Q.unrot([], p.q, V.sub([], boneAt[n], p.at)); o.fistPos = o.pos.slice(); o.fistNor = o.nor.slice();
    const curl = [67, 129, 199], thumb = [[0.0213, -0.0486, 0.0256], [0.042, -0.067, 0.052], [0.073, -0.085, 0.036], [0.08, -0.099, 0.004]], rig = {};
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      const j = [1, 2, 3].map((k) => loc(`${f}_0${k}_${s}`)), R = [], at = [j[0]];
      for (let k = 0; k < 3; k++) { if (f === 'thumb') { const from = V.norm([], V.sub([], k < 2 ? j[k + 1] : j[2], k < 2 ? j[k] : j[1])), to = V.norm([], V.sub([], thumb[k + 1], thumb[k])); R[k] = Q.between([], from, [to[0] * m, to[1], to[2]]); } else { const fan = { index: -6, middle: 3, ring: 9, pinky: 13 }[f]; R[k] = Q.mul([], Q.axis([], 0, 0, 1, curl[k] * DEG * m), Q.axis([], 1, 0, 0, -fan * DEG)); } if (k < 2) at[k + 1] = V.add([], at[k], Q.rot([], R[k], V.sub([], j[k + 1], j[k]))); }
      rig[f] = { j, R, at };
    }
    for (let i = 0; i < o.n; i++) { const b = /^(index|middle|ring|pinky|thumb)_0(\d)/.exec(bone[i]); if (!b) continue; const g = rig[b[1]], k = +b[2] - 1, v = Array.from(o.pos.subarray(i * 3, i * 3 + 3)), n = Array.from(o.nor.subarray(i * 3, i * 3 + 3)); V.sub(v, v, g.j[k]); Q.rot(v, g.R[k], v); V.add(v, v, g.at[k]); Q.rot(n, g.R[k], n); o.fistPos.set(v, i * 3); o.fistNor.set(n, i * 3); }
  };
})();
