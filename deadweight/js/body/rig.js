// From physics bodies to visible parts: where each of the 20 parts of a fighter is. Works on a live fighter and on a recorded one.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body } = DW, { P, NP, grip } = body;
  const G = (DW.rig = { STRIDE: 12 }); // 3 texels per part: [x y z size] [turn] [stretch, blood, burn, glow]
  const HR = body.part.handR, HL = body.part.handL, WR = body.part.weaponR, WL = body.part.weaponL;
  const a = [0, 0, 0, 1], b = [0, 0, 0, 1], t = [0, 0, 0], rel = P.map((p) => (p.at ? Q.mul([], Q.conj([], body.B[p.b].q), p.q) : null)), plain = P.map((p, i) => rel[i] && Math.abs(rel[i][3]) > 0.99999);

  // s: { p, q, size, wrist: [right, left], gripQ: [right, left] or null, on, part: Float32Array(NP * 4) with stretch/blood/burn/glow }
  G.write = (s, out, o) => {
    const { p, q, size } = s, fx = s.part;
    for (let i = 0; i < NP; i++, o += 12) {
      const d = P[i]; let k;
      if (d.hold !== undefined) { // a weapon sits in the closed fist
        const h = o + ((d.hold ? HL : HR) - i) * 12; b[0] = out[h + 4]; b[1] = out[h + 5]; b[2] = out[h + 6]; b[3] = out[h + 7]; Q.rot(t, b, grip[d.hold]); out[o] = out[h] + t[0] * size; out[o + 1] = out[h + 1] + t[1] * size; out[o + 2] = out[h + 2] + t[2] * size; if (s.gripQ && s.gripQ[d.hold]) Q.mul(b, b, s.gripQ[d.hold]);
      } else {
        k = d.b * 4; a[0] = q[k]; a[1] = q[k + 1]; a[2] = q[k + 2]; a[3] = q[k + 3]; Q.rot(t, a, d.pin); const l = d.b * 3; out[o] = p[l] + t[0] * size; out[o + 1] = p[l + 1] + t[1] * size; out[o + 2] = p[l + 2] + t[2] * size; if (d.hand !== undefined && fx && fx[(i - 1) * 4] !== 1) { const e = (fx[(i - 1) * 4] - 1) * body.armF * size; t[0] = 0; t[1] = -e; t[2] = 0; Q.rot(t, a, t); out[o] += t[0]; out[o + 1] += t[1]; out[o + 2] += t[2]; }
        if (d.mix !== undefined && s.on[d.mix]) { k = d.mix * 4; b[0] = q[k]; b[1] = q[k + 1]; b[2] = q[k + 2]; b[3] = q[k + 3]; Q.slerp(b, a, b, 0.5); } else if (d.hand !== undefined) Q.mul(b, a, s.wrist[d.hand ? 1 : 0]); else if (plain[i]) Q.copy(b, a); else Q.mul(b, a, rel[i]);
      }
      out[o + 3] = s.scale ? size * s.scale[i] : size; out[o + 4] = b[0]; out[o + 5] = b[1]; out[o + 6] = b[2]; out[o + 7] = b[3];
      if (fx) { const f = i * 4; out[o + 8] = fx[f]; out[o + 9] = fx[f + 1]; out[o + 10] = fx[f + 2]; out[o + 11] = fx[f + 3]; } else { out[o + 8] = 1; out[o + 9] = out[o + 10] = out[o + 11] = 0; }
    }
  };
  // one point of one part, written in the part's own axes
  G.point = (buf, o, i, v, res) => { o += i * 12; const z = buf[o + 3]; a[0] = buf[o + 4]; a[1] = buf[o + 5]; a[2] = buf[o + 6]; a[3] = buf[o + 7]; Q.rot(res, a, v); res[0] = buf[o] + res[0] * z; res[1] = buf[o + 1] + res[1] * z; res[2] = buf[o + 2] + res[2] * z; return res; };
})();
