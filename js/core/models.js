// Unpacks the sculpted meshes baked by tools/models/bake.mjs into three.js geometries.
'use strict';
(() => {
  const HY = window.HY, cache = {};
  let buf = null;
  const src = window.HY_MODELS;

  const undelta16 = (off, count, stride) => {
    const b = new Uint8Array(buf, off, count * stride * 2), half = count * stride, out = new Uint16Array(half);
    for (let c = 0; c < stride; c++) { let p = 0; for (let i = 0, k = c * count; i < count; i++, k++) { p = (p + (b[k] | (b[half + k] << 8))) & 65535; out[i * stride + c] = p; } }
    return out;
  };
  const undelta8 = (off, count, stride, signed) => {
    const b = new Uint8Array(buf, off, count * stride), out = signed ? new Int8Array(count * stride) : new Uint8Array(count * stride);
    for (let c = 0; c < stride; c++) { let p = 0; for (let i = 0, k = c * count; i < count; i++, k++) { p = (p + b[k]) & 255; out[i * stride + c] = p; } }
    return out;
  };

  function build(name, e) {
    const g = new THREE.BufferGeometry(), n = e.v;
    const q = undelta16(e.p, n, 3), P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = e.lo[c] + (q[i * 3 + c] / 65535) * (e.hi[c] - e.lo[c]);
    const o = undelta8(e.n, n, 2, true), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x = o[i * 2] / 127, y = o[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
    }
    const s = undelta8(e.s, n, 3, false), S = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { S[i * 4] = s[i * 3]; S[i * 4 + 1] = s[i * 3 + 1]; S[i * 4 + 2] = s[i * 3 + 2]; }
    let I;
    if (e.w) { const d = new Int32Array(buf.slice(e.x, e.x + e.i * 4)); I = new Uint32Array(e.i); let p = 0; for (let i = 0; i < e.i; i++) I[i] = p += d[i]; }
    else { const b = new Uint8Array(buf, e.x, e.i * 2); I = new Uint16Array(e.i); let p = 0; for (let i = 0; i < e.i; i++) I[i] = p = (p + (b[i] | (b[e.i + i] << 8))) & 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('shade', new THREE.BufferAttribute(S, 4, false));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.name = name;
    return g;
  }

  HY.models = {
    materials: src.materials,
    names: Object.keys(src.meshes),
    async load() {
      const s = atob(src.data), b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      src.data = null;
      buf = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    },
    has: (name) => !!src.meshes[name],
    lods: (name) => src.meshes[name].length,
    size(name) { const e = src.meshes[name][0]; return { lo: e.lo, hi: e.hi }; },
    // one shared geometry per mesh and detail level
    geo(name, lod = 0) {
      const list = src.meshes[name]; if (!list) throw new Error('no model ' + name);
      lod = Math.min(lod, list.length - 1);
      return (cache[name + lod] = cache[name + lod] || build(name, list[lod]));
    },
    // mirrored copy (left hand -> right hand)
    mirrored(name, lod = 0) {
      const key = name + lod + 'm'; if (cache[key]) return cache[key];
      const g = this.geo(name, lod).clone(), P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array;
      for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; }
      for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
      return (cache[key] = g);
    },
  };
})();
