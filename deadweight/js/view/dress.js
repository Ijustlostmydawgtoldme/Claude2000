// The tailor. Takes the GLB body in the tailor's pose and dresses it: paints it, cuts shells out of its own surface, sews cloth around it
// using the measured body (data/fit.js), and sets things on it exactly where its surface is. So every costume fits by construction.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body, clamp, sat, lerp, smooth, shape: S, TAU, DEG } = DW, { Geo } = S, { part: PI_, org: ORG } = body, { sin, cos, max, min, abs, PI, floor, round, hypot, sqrt } = Math;

  // ---- surfaces ---- r roughness, m metal, p which fine pattern the shader adds
  const MAT = (DW.MAT = { clay: { r: 0.58, m: 0, p: 4 }, cloth: { r: 0.93, m: 0, p: 1 }, silk: { r: 0.48, m: 0, p: 1 }, leather: { r: 0.52, m: 0, p: 2 }, steel: { r: 0.3, m: 1, p: 3 }, iron: { r: 0.5, m: 0.9, p: 3 }, chrome: { r: 0.12, m: 1, p: 0 }, paint: { r: 0.3, m: 0.45, p: 3 }, chain: { r: 0.42, m: 0.9, p: 6 }, hair: { r: 0.5, m: 0, p: 5 }, wood: { r: 0.68, m: 0, p: 7 }, rock: { r: 0.92, m: 0, p: 8 }, fur: { r: 0.95, m: 0, p: 9 }, rubber: { r: 0.42, m: 0, p: 0 }, gloss: { r: 0.1, m: 0.2, p: 0 }, bone: { r: 0.62, m: 0, p: 11 }, flesh: { r: 0.4, m: 0, p: 10 }, matte: { r: 0.85, m: 0, p: 0 }, glow: { r: 0.5, m: 0, p: 0, e: 1 } });
  DW.glow = (e) => ({ r: 0.5, m: 0, p: 0, e }); // glowing by itself, e is the strength (1 to 12)

  // ---- measurements ----
  let model = null, FIT = null; const u16 = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Uint16Array(a.buffer); };
  const ready = () => { if (model) return; model = DW.readModel(DW.GLB); DW.model = model; FIT = {}; for (const k in DW.FIT) { const f = DW.FIT[k]; FIT[k] = { ...f, r: u16(f.r) }; } };
  const table = (f, j, i) => f.r[clamp(j, 0, f.ny - 1) * f.na + (((i % f.na) + f.na) % f.na)] * 1e-4;
  const sample = (f, v, t) => { const j = clamp(v, 0, 1) * (f.ny - 1), i = (t / TAU) * f.na, j0 = floor(j), i0 = floor(i), a = j - j0, b = i - i0; return lerp(lerp(table(f, j0, i0), table(f, j0, i0 + 1), b), lerp(table(f, j0 + 1, i0), table(f, j0 + 1, i0 + 1), b), a); };
  // distance from the middle line to the body's surface at height y in direction t (0 front, 90° left)
  const fit = { torso: (y, t) => { const f = FIT.torso; return sample(f, (y - f.y0) / (f.y1 - f.y0), t); }, torsoZ: (y) => { const f = FIT.torso, j = clamp((y - f.y0) / (f.y1 - f.y0), 0, 1) * (f.ny - 1), k = floor(j); return lerp(f.z[k], f.z[min(f.ny - 1, k + 1)], j - k); }, arm: (y, t) => { const f = FIT.arm; return sample(f, (y - f.y0) / (f.y1 - f.y0), t); }, leg: (y, t) => { const f = FIT.leg; return sample(f, (y - f.y0) / (f.y1 - f.y0), t); }, head: (t, e) => sample(FIT.head, e / PI + 0.5, t) };

  const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  const SIDE = { L: 1, R: -1 };
  // which bodies carry a point of the torso at height y: [part, part, weight of the second]
  const spine = (y) => (y < 1.0 ? [PI_.pelvis, PI_.belly, 0] : y < 1.15 ? [PI_.pelvis, PI_.belly, smooth(1, 1.15, y)] : y < 1.2 ? [PI_.belly, PI_.chest, 0] : [PI_.belly, PI_.chest, smooth(1.2, 1.34, y)]);
  const limb = (a, b, yJ, r = 0.055) => (y) => [PI_[a], PI_[b], smooth(yJ + r, yJ - r, y)];

  class Dress {
    constructor() {
      ready(); this.out = []; this.piece = {}; this.capes = []; this.decals = []; this.worn = { torso: null, arm: null, leg: null, chest: 0 };
      for (const p of model.parts) { const o = ORG[PI_[p.name]], g = new Geo(Array.from(p.pos), Array.from(p.idx), Array.from(p.nor)); g.move(...o); const e = { g, eye: p.eye }; if (p.fistPos) { e.fp = Array.from(p.fistPos); for (let k = 0; k < e.fp.length; k += 3) { e.fp[k] += o[0]; e.fp[k + 1] += o[1]; e.fp[k + 2] += o[2]; } e.fn = Array.from(p.fistNor); } this.piece[p.name] = [{ ...e, col: [1, 1, 1], mat: MAT.clay, tint: 1 }]; }
      this.eyes(0x120d0b);
    }
    names(l) { const a = Array.isArray(l) ? l : l.split(/[ ,]+/), o = []; for (const n of a) { if (n === 'arms') o.push('upperArmL', 'upperArmR', 'foreArmL', 'foreArmR'); else if (n === 'legs') o.push('thighL', 'thighR', 'calfL', 'calfR'); else if (n === 'torso') o.push('pelvis', 'belly', 'waist', 'chest'); else if (n === 'all') o.push(...model.parts.map((p) => p.name)); else if (this.piece[n]) o.push(n); else if (this.piece[n + 'L']) o.push(n + 'L', n + 'R'); else throw new Error('no part ' + n); } return o; }
    // planes may be given for the left side; the right side gets the mirrored ones
    side(pls, n) { return /R$/.test(n) ? pls.map((p) => [-p[0], p[1], p[2], p[3]]) : pls; }
    col(c) { return c === 'team' ? { col: [1, 1, 1], tint: 1 } : c === 'teamDark' ? { col: [0.42, 0.42, 0.42], tint: 1 } : Array.isArray(c) && c.length === 2 ? { col: hex(c[0]), tint: c[1] } : Array.isArray(c) ? { col: c, tint: 0 } : { col: hex(c), tint: 0 }; }

    // recolours the body itself, all of it or only what lies inside the planes
    paint(l, c, mat = MAT.cloth, pls) { const C = this.col(c); for (const n of this.names(l)) { const next = []; for (const e of this.piece[n]) { if (e.eye && e.fixedEye) { next.push(e); continue; } if (!pls || e.fp) { next.push({ ...e, ...C, mat }); continue; } const P = this.side(pls, n), a = e.g.keep(...P), b = e.g.cut(...P); if (a.i.length) next.push({ g: a, ...C, mat }); if (b.i.length) next.push({ ...e, g: b }); } this.piece[n] = next; } return this; }
    eyes(c, mat) { const p = model.by.head, e = this.piece.head, g = new Geo(Array.from(p.pos), Array.from(p.idx), Array.from(p.nor)).move(...ORG[PI_.head]); const on = [], off = []; for (let k = 0; k < p.idx.length; k += 3) (p.eye[p.idx[k]] ? on : off).push(p.idx[k], p.idx[k + 1], p.idx[k + 2]); if (!this.eyeDone) { this.eyeDone = true; this.piece.head = e.map((x) => (x.eye ? { ...x, g: new Geo(x.g.p, off, x.g.n), eye: null } : x)); } this.piece.head = this.piece.head.filter((x) => !x.isEye); if (c !== null) this.piece.head.push({ g: new Geo(g.p, on, g.n), isEye: true, ...this.col(c), mat: mat || MAT.gloss }); return this; }
    hide(l, pls, but) { for (const n of this.names(l)) { if (!pls) { this.piece[n] = []; continue; } const P = this.side(pls, n); this.piece[n] = this.piece[n].map((e) => { if (e.fp) return e; const g = e.g.cut(...P); if (but) { let inside = e.g.keep(...P); for (const c of but) { g.add(inside.keep(...c)); inside = inside.cut(...c); } } return { ...e, g }; }).filter((e) => e.g.i.length); } return this; }

    // ---- armour and tight clothes: the body's own surface, moved outward ---- o: { keep: planes, cut: [planes, ...], bare: leave the body under it, hem }
    shell(l, off, c, mat = MAT.cloth, o = {}) {
      for (const n of this.names(l)) { const p = model.by[n]; let g = new Geo(Array.from(p.pos), p.eye.some((x) => x) ? Array.from(p.idx).filter((_, k, a) => !p.eye[a[k - (k % 3)]]) : Array.from(p.idx), Array.from(p.nor)).move(...ORG[PI_[n]]); const keep = o.keep ? this.side(o.keep, n) : null, cuts = (o.cut || []).map((c2) => this.side(c2, n)); if (p.fistPos) { this.glove(n, off, c, mat); continue; } if (n === 'chest') { const b = this.worn.chest; if (b) { const f = off; off = (q) => max(typeof f === 'function' ? f(q) : f, b + 0.005); } this.worn.chest = max(b + (b ? 0.005 : 0), typeof off === 'function' ? off([0, 1.45, 0]) : off); }
        if (keep) g = g.keep(...keep); for (const c2 of cuts) g = g.cut(...c2); if (!g.i.length) continue; g.puff(off); if (o.map) { const nn = g.n; g.map(o.map); g.n = o.keepNormals ? nn : null; g.finish(50); } if (o.hem !== 0) g.hem(typeof off === 'function' ? 0.01 : (o.hem || 1) * off * 0.95); this.out.push({ g, a: PI_[n], ...this.col(c), mat, tag: o.tag, s: /R$/.test(n) ? 'R' : 'L' });
        if (!o.bare) { const m = 0.006, KK = keep ? keep.map((x) => [x[0], x[1], x[2], x[3] - m]) : []; this.piece[n] = this.piece[n].map((e) => { let inside = KK.length ? e.g.keep(...KK) : e.g, rest = KK.length ? e.g.cut(...KK) : new Geo([], [], []); if (cuts.length) { let covered = inside; for (const c2 of cuts) { const big = c2.map((x) => [x[0], x[1], x[2], x[3] + m]); rest.add(covered.keep(...big)); covered = covered.cut(...big); } } return { ...e, g: rest }; }).filter((e) => e.g.i.length); } } return this;
    }
    glove(n, off, c, mat) { const p = model.by[n], o = ORG[PI_[n]], G = (pos, nor) => { const a = Array.from(pos); for (let k = 0; k < a.length; k += 3) { a[k] += o[0] + nor[k] * off; a[k + 1] += o[1] + nor[k + 1] * off; a[k + 2] += o[2] + nor[k + 2] * off; } return a; }; this.piece[n] = [{ g: new Geo(G(p.pos, p.nor), Array.from(p.idx), Array.from(p.nor)), fp: G(p.fistPos, p.fistNor), fn: Array.from(p.fistNor), ...this.col(c), mat }]; return this; }

    // ---- layers ---- whatever goes on later lies on top of what is already worn there. over(kind, y, t): how far out the clothes reach by now
    over(kind, y, t) { const f = this.worn[kind]; return f ? f(y, t) : 0; }
    wear(kind, y0, y1, off) { const old = this.worn[kind], f = typeof off === 'function' ? off : () => off; this.worn[kind] = (y, t) => { const a = old ? old(y, t) : 0; return y > y0 - 0.012 && y < y1 + 0.012 ? max(a, f(y, t)) : a; }; }
    // the body's outline at a height, with its hollows filled in the way cloth would
    girth(kind, y, t) { const R = fit[kind]; let r = 0; if (kind === 'torso') { const w = 0.055 * (1 - smooth(1.34, 1.44, y)); for (let e = -2; e <= 2; e++) r = max(r, R(y + (e / 2) * w, t)); return max(r, (R(y, t - 0.12) + R(y, t + 0.12)) / 2); } for (let e = -1; e <= 1; e++) r = max(r, R(y + e * 0.03, t)); return r; }

    // ---- cloth ---- a tube around torso, arm or leg that follows the measured body
    // o: { y0, y1 (bottom, top), off, rows, seg, flare(y, t) extra width, cut: [planes...], t0, t1 (open front), keepBody }
    wrap(kind, c, mat, o) {
      const L = kind === 'torso' ? [null] : o.only ? [o.only] : ['L', 'R']; for (const s of L) {
        const k = s ? SIDE[s] : 1, base = kind === 'torso' ? null : ORG[PI_[(kind === 'arm' ? 'upperArm' : 'thigh') + s]], yJ = base ? base[1] - (kind === 'arm' ? body.armU : body.legU) : 0, W = kind === 'torso' ? spine : limb((kind === 'arm' ? 'upperArm' : 'thigh') + s, (kind === 'arm' ? 'foreArm' : 'calf') + s, yJ), y0 = o.y0, y1 = o.y1, rows = (o.rows || Math.max(4, round((y1 - y0) / 0.032))) + (kind !== 'torso' && y1 > base[1] + 0.01 ? 4 : 0), seg = o.seg || (kind === 'torso' ? 36 : 18), given = o.off === undefined ? 0.01 : o.off, under = this.worn[kind], off = under ? (y, t) => max(typeof given === 'function' ? given(y, t) : given, under(y, t) + (o.lay || 0.005)) : given, fl = o.flare || (() => 0), t0 = o.t0 || 0, t1 = o.t1 === undefined ? TAU : o.t1, R = fit[kind];
        const rad = (y, t) => { let r = 0; if (kind === 'torso') { const w = 0.055 * (1 - smooth(1.34, 1.44, y)) * (o.dil === undefined ? 1 : o.dil); for (let e = -2; e <= 2; e++) r = max(r, R(y + (e / 2) * w, t)); const r2 = (R(y, t - 0.12) + R(y, t + 0.12)) / 2; r = max(r, r2); } else { const w = 0.03, top = base[1] + (kind === 'arm' ? -0.005 : 0.0); for (let e = -1; e <= 1; e++) r = max(r, R(min(y + e * w, top), t)); } return r; };
        const ys = [], yb = base ? base[1] : 9, lid = base && y1 > yb + 0.01 ? 4 : 0; for (let j = 0; j <= rows; j++) { const v = j / rows; if (lid && j > rows - lid) { ys.push(yb + (min(y1, yb + 0.034 + 0.012) - yb) * sin(((j - rows + lid) / lid) * PI * 0.5)); } else ys.push(lerp(y0, lid ? yb : y1, lid ? j / (rows - lid) : v)); } const g = S.grid(seg, rows, (u, v) => { const y = ys[round(v * rows)], t = lerp(t0, t1, u), o0 = typeof off === 'function' ? off(y, t) : off, dome = base && y > base[1] ? sqrt(max(0.0001, 1 - ((y - base[1]) / (0.034 + o0)) ** 2)) : 1, r = max(0.003, (rad(y, t) + o0 + fl(y, t)) * dome); return base ? [base[0] + k * sin(t) * r, y, base[2] + cos(t) * r] : [sin(t) * r, y, fit.torsoZ(y) + cos(t) * r]; }); if (k < 0) g.flip(); let q = g; q.finish(75); for (const c2 of o.cut || []) q = q.cut(...(s ? this.side(c2, s) : c2)); if (o.hem !== 0) q.hem(o.hem || 0.008); this.out.push({ g: q, w: W, ...this.col(c), mat, tag: o.tag, s: s || 'L' });
        if (!o.keepBody) { const m = o.margin === undefined ? 0.025 : o.margin; if (kind === 'torso') { if (!(o.t1 || o.t0)) { let P = [[0, -1, 0, -(y0 + m)], [0, 1, 0, y1 - m]]; if (o.cut) { /* an open collar shows the body under it */ for (const n of ['pelvis', 'belly', 'waist', 'chest']) this.piece[n] = this.piece[n].map((e) => { let inside = e.g.keep(...P), rest = e.g.cut(...P); for (const c2 of o.cut) { const big = c2.map((x) => [x[0], x[1], x[2], x[3] + 0.012]); rest.add(inside.keep(...big)); inside = inside.cut(...big); } return { ...e, g: rest }; }).filter((e) => e.g.i.length); } else this.hide('pelvis belly waist chest', P); } } else for (const n of kind === 'arm' ? ['upperArm', 'foreArm'] : ['thigh', 'calf']) this.hide([n + s], [[0, -1, 0, -(y0 + m)]]); }
      } if (o.wear !== false) { const g = o.off === undefined ? 0.01 : o.off, u = this.worn[kind], fl = o.flare || (() => 0); this.wear(kind, o.y0, o.y1, (y, t) => max(typeof g === 'function' ? g(y, t) : g, u ? u(y, t) + (o.lay || 0.005) : 0) + fl(y, t)); } return this;
    }
    // recolours whatever carries this tag inside the planes. The seam is cut exactly, so nothing overlaps
    dye(tag, pls, c, mat) { const C = this.col(c), next = []; for (const e of this.out) { if (!e.tag || !(tag === true || e.tag === tag || (tag.has && tag.has(e.tag)))) { next.push(e); continue; } const P = this.side(pls, e.s), a = e.g.keep(...P), b = e.g.cut(...P); if (a.i.length) next.push({ ...e, g: a, ...C, mat: mat || e.mat }); if (b.i.length) next.push({ ...e, g: b }); } this.out = next; return this; }

    // ---- ready-made clothes ----
    // a shirt, jacket or robe top. o: { y0 hem, sleeve: height where sleeves end (none if left out), off, neck: [height of a V opening, width], collar, flare, sleeveFlare }
    shirt(c, mat, o = {}) {
      const b0 = o.off === undefined ? 0.013 : o.off, off = (y) => b0 + (y < 1.06 ? 0.013 * smooth(1.06, 0.95, y) : 0), y0 = o.y0 === undefined ? 0.94 : o.y0, v = o.neck, V3 = v ? [[v[1], -1, 0, -v[0]], [-v[1], -1, 0, -v[0]], [0, 0, -1, 0.03]] : null, cut = V3 ? [V3] : undefined;
      this.wrap('torso', c, mat, { y0, y1: 1.43, off, flare: o.flare, cut, hem: o.hem, tag: o.tag }); this.shell('chest', b0 + 0.0005, c, mat, { keep: [[0, -1, 0, -1.424]], cut, hem: o.hem === undefined ? 1 : o.hem, tag: o.tag }); this.hide('chest waist', [[0, -1, 0, -1.37], [0, 1, 0, 1.46]], cut && cut.map((k) => k.map((q) => [q[0], q[1], q[2], q[3] + 0.012])));
      if (o.sleeve !== undefined) { const b = ORG[PI_.upperArmL][1]; this.wrap('arm', o.sleeveCol || c, mat, { y0: o.sleeve, y1: b + 0.046, off: o.sleeveOff === undefined ? b0 : o.sleeveOff, flare: o.sleeveFlare, tag: o.tag }); } return this;
    }
    // trousers. o: { y0: where the legs end, off, flare(y, t) }
    pants(c, mat, o = {}) { const off = o.off === undefined ? 0.007 : o.off; this.shell('pelvis', off, c, mat, { hem: 0, tag: o.tag }); return this.wrap('leg', c, mat, { tag: o.tag, y0: o.y0 === undefined ? 0.16 : o.y0, y1: ORG[PI_.thighL][1] + 0.046, off, flare: o.flare, hem: o.hem }); }
    // boots: foot and shin up to height h
    boots(c, mat, o = {}) { const off = o.off === undefined ? 0.011 : o.off, h = o.h === undefined ? 0.36 : o.h; this.shell('foot', o.foot === undefined ? off : o.foot, c, mat, { hem: 0 }); if (h > 0.14) this.wrap('leg', c, mat, { y0: 0.115, y1: h, off: o.shaft === undefined ? off + 0.004 : o.shaft, flare: o.flare, keepBody: true }); if (o.sole !== undefined) { const g = S.prism([[-0.046, -0.085], [0.04, -0.085], [0.05, 0], [0.052, 0.12], [0.03, 0.235], [-0.01, 0.255], [-0.048, 0.2], [-0.054, 0.05]], 0.022, 0.004).rx(PI / 2); this.pair('foot', g.move(ORG[PI_.footL][0] + 0.005, ORG[PI_.footL][1] - 0.136, ORG[PI_.footL][2] - 0.0), o.sole, MAT.rubber); } return this; }
    belt(y, h, c, mat = MAT.leather, o = {}) { const lie = max(o.off || 0.018, this.over('torso', y + h / 2, 0) + 0.006); this.wrap('torso', c, mat, { y0: y, y1: y + h, off: lie, rows: 2, keepBody: true, hem: 0.014, lay: 0.006 }); if (o.buckle !== undefined) { const at = { p: [0, y + h / 2, fit.torsoZ(y + h / 2) + this.girth('torso', y + h / 2, 0) + lie + 0.004] }; this.put(y < 1.06 ? 'pelvis' : 'belly', S.box(h * (o.bw || 1.35), h * 1.25, 0.012, 0.004).move(at.p[0], at.p[1], at.p[2]), o.buckle, o.bmat || MAT.steel); } return this; }
    // a tube round a limb: cuffs, bracers, greaves, knee pads, arm bands
    ring(kind, y0, y1, off, c, mat = MAT.leather, o = {}) { return this.wrap(kind, c, mat, { y0, y1, off, keepBody: true, rows: o.rows || 3, hem: off + 0.004, ...o }); }
    // a skirt, robe or coat tail: hangs from the hips and follows both legs. o: { y0 bottom, y1 top, r0 width below, off, t0, t1, seg, rows, wave, legs: hide legs under it }
    skirt(c, mat, o) {
      const y0 = o.y0, y1 = o.y1 === undefined ? 1.03 : o.y1, rows = o.rows || max(3, round((y1 - y0) / 0.07)), seg = o.seg || 36, t0 = o.t0 || 0, t1 = o.t1 === undefined ? TAU : o.t1, off = max(o.off === undefined ? 0.014 : o.off, this.over('torso', 1.0, 1.2) + 0.006), r0 = o.r0 === undefined ? 0.26 : o.r0, kn = ORG[PI_.calfL][1];
      const g = S.grid(seg, rows, (u, v) => { const y = lerp(y0, y1, v), t = lerp(t0, t1, u), hip = max(fit.torso(max(y, 0.9), t), fit.torso(0.95, t), fit.torso(1.0, t)) + off, k = sat((0.97 - y) / max(0.01, 0.97 - y0)), leg = sqrt((0.2 * sin(t)) ** 2 + (0.13 * cos(t)) ** 2), wv = o.wave ? sin(t * o.wave) * 0.018 * k : 0, r = lerp(hip, max(r0 * (0.86 + 0.14 * abs(sin(t))), leg), k ** (o.pow || 0.8)) + wv; return [sin(t) * r, y, fit.torsoZ(y) + cos(t) * r * (o.flat || 0.86)]; }); g.finish(70); if (o.cutout) for (const c2 of o.cutout) { const q = g.cut(...c2); g.p = q.p; g.i = q.i; g.n = q.n; } g.hem(0.008);
      const W = (y, x) => { const k = smooth(0.98, 0.72, y) * smooth(0.0, 0.1, abs(x)) * (o.follow === undefined ? 0.85 : o.follow), s = x > 0 ? 'L' : 'R'; return y > 0.995 ? [PI_.pelvis, PI_.belly, smooth(1, 1.15, y)] : [PI_.pelvis, PI_[(y < kn ? 'calf' : 'thigh') + s], k]; }; this.out.push({ g, w: W, ...this.col(c), mat });
      this.wear('torso', 0.9, y1, off + 0.004); if (o.legs !== false && !(o.t1 || o.t0)) { this.hide('thigh', [[0, -1, 0, -(y0 + 0.05)]]); if (y0 < kn) this.hide('calf', [[0, -1, 0, -(y0 + 0.06)]]); } return this;
    }

    // ---- things ---- geometry in tailor's pose coordinates, fixed to one part
    put(n, g, c, mat = MAT.leather, o = {}) { const l = Array.isArray(g) ? g : [g]; for (const q of l) { if (!q.n) q.finish(o.crease || 38); this.out.push({ g: q, a: PI_[n], ...this.col(c), mat }); } return this; }
    // the same on both sides; n without L/R
    pair(n, g, c, mat, o) { this.put(PI_[n + 'L'] !== undefined ? n + 'L' : n, g.clone(), c, mat, o); return this.put(PI_[n + 'R'] !== undefined ? n + 'R' : n, g.finish((o && o.crease) || 38).mirror(), c, mat, o); }
    // places: points on the surface, `off` away from it. Each returns { p, n }
    onTorso(tDeg, y, off = 0) { const t = tDeg * DEG, f = (a, b) => { const r = fit.torso(b, a) + off; return [sin(a) * r, b, fit.torsoZ(b) + cos(a) * r]; }; const p = f(t, y), du = V.sub([], f(t + 0.06, y), f(t - 0.06, y)), dv = V.sub([], f(t, y + 0.015), f(t, y - 0.015)), n = V.norm([], V.cross([], du, dv)); return { p, n }; }
    onHead(tDeg, eDeg, off = 0) { const t = tDeg * DEG, e = eDeg * DEG, c = FIT.head.c, f = (a, b) => { const r = fit.head(a, b) + off; return [c[0] + sin(a) * cos(b) * r, c[1] + sin(b) * r, c[2] + cos(a) * cos(b) * r]; }; const p = f(t, e), du = V.sub([], f(t + 0.08, e), f(t - 0.08, e)), dv = V.sub([], f(t, min(1.5, e + 0.08)), f(t, e - 0.08)), n = V.norm([], V.cross([], du, dv)); return { p, n }; }
    onLimb(kind, s, tDeg, y, off = 0) { const b = ORG[PI_[(kind === 'arm' ? 'upperArm' : 'thigh') + s]], t = tDeg * DEG, k = SIDE[s], r = fit[kind](y, t) + off, n = [k * sin(t), 0, cos(t)]; return { p: [b[0] + n[0] * r, y, b[2] + n[2] * r], n }; }
    // sets a shape on a surface point: its y axis points away from the body
    stick(n, at, g, c, mat, twist = 0, o) { return this.put(n, g.aim(at.n, twist).move(...at.p), c, mat, o); }
    // the width of the head at a height, as a ring for hats and bands: f(t) -> [x, z]
    headRing(y, off = 0) { const c = FIT.head.c; return (t) => { let lo = -1.4, hi = 1.5, r = 0; for (let k = 0; k < 14; k++) { const e = (lo + hi) / 2, d = fit.head(t, e), yy = c[1] + sin(e) * d; if (yy < y) lo = e; else hi = e; r = cos(e) * d; } return [c[0] + sin(t) * (r + off), c[2] + cos(t) * (r + off)]; }; }
    band(y0, y1, off, c, mat, o = {}) { const a = this.headRing(y0, off), b = this.headRing(y1, off), g = S.grid(28, 1, (u, v) => { const t = u * TAU, q = v < 0.5 ? a(t) : b(t); return [q[0], lerp(y0, y1, v) + (o.tilt ? o.tilt * cos(t) : 0), q[1]]; }).finish(70); g.hem(off + 0.006); return this.put('head', g, c, mat); }

    weapon(k, l) { for (const [g, c, mat] of l) this.put(k ? 'weaponL' : 'weaponR', g, c, mat || MAT.steel); return this; }
    cape(o) { this.capes.push(o); return this; }
    // where the body's back is at a height, sideways x away from the middle
    backZ(x, y) { let z = -0.1; for (let k = 0; k <= 60; k++) { const t = (100 + (k * 160) / 60) * DEG, r = fit.torso(y, t), xx = sin(t) * r; if (abs(xx - x) < 0.012) z = min(z, fit.torsoZ(y) + cos(t) * r); } return z; }
    // a cloak from shoulder to shoulder. o: { y, span, n, drop, off } and everything a cape takes
    cloak(o = {}) { const n = o.n || 7, sp = o.span || 0.175, y0 = o.y || 1.52, top = []; for (let i = 0; i < n; i++) { const f = (i / (n - 1) - 0.5) * 2, x = f * sp, y = y0 - abs(f) ** 1.6 * (o.drop === undefined ? 0.035 : o.drop); top.push([x, y, this.backZ(x, y) - max(o.off || 0.026, this.worn.chest + 0.014) + abs(f) ** 3 * 0.03]); } return this.cape({ len: 1.15, wide: 0.95, col: 'team', ...o, top }); }
    // a picture on the body: where is 'front', 'back' (flat, straight on) or 'face' (bent round the head). y: height of its middle, w, h: size in metres
    // (for 'face' w is in degrees), x: moves it sideways, glow, draw(ctx, size)
    decal(where, o) { const d = { where, x: 0, w: 0.2, h: 0.2, ...o }; d.on = new Set((o.parts ? this.names(o.parts) : where === 'face' ? ['head'] : ['pelvis', 'belly', 'waist', 'chest']).map((n) => PI_[n])); this.decals.push(d); return this; }
    stamp(out, k, part, x, y, z, nz) { for (let i = 0; i < this.decals.length && i < 4; i++) { const d = this.decals[i]; if (!d.on.has(part)) continue; let u; if (d.where === 'face') { const c = FIT.head.c; if (z < c[2] - 0.05) continue; u = 0.5 + Math.atan2(x - d.x, z - c[2] + 0.02) / (d.w * DEG); } else if (d.where === 'front' ? nz < -0.05 : nz > 0.05) continue; else u = 0.5 + ((x - d.x) * (d.where === 'front' ? 1 : -1)) / d.w; const v = 0.5 - (y - d.y) / d.h; if (u < -0.6 || u > 1.6 || v < -0.6 || v > 1.6) continue; out[k] = u; out[k + 1] = v; out[k + 2] = i + 1; return; } }

    // ---- packing for the graphics card ----
    pack() {
      const L = []; for (const n in this.piece) for (const e of this.piece[n]) if (e.g.i.length) L.push({ ...e, a: PI_[n] }); L.push(...this.out); let nv = 0, ni = 0; for (const e of L) { if (!e.g.n) e.g.finish(); nv += e.g.p.length / 3; ni += e.g.i.length; }
      const o = { n: nv, pos: new Float32Array(nv * 3), nor: new Int8Array(nv * 4), morph: new Int16Array(nv * 4), mnor: new Int8Array(nv * 4), dec: new Float32Array(nv * 3), part: new Uint8Array(nv * 4), col: new Uint8Array(nv * 4), surf: new Uint8Array(nv * 4), idx: new Uint32Array(ni) }; let v = 0, t = 0;
      for (const e of L) { const { p, n, i } = e.g, c = p.length / 3, m = e.mat, tint = round((e.tint || 0) * 255), glow = round(min(1, (m.e || 0) / 12) * 255); for (let k = 0; k < c; k++) { const a = k * 3, q = v + k; o.pos[q * 3] = p[a]; o.pos[q * 3 + 1] = p[a + 1]; o.pos[q * 3 + 2] = p[a + 2]; o.nor[q * 4] = round(n[a] * 127); o.nor[q * 4 + 1] = round(n[a + 1] * 127); o.nor[q * 4 + 2] = round(n[a + 2] * 127); if (e.fp) { for (let z = 0; z < 3; z++) o.morph[q * 4 + z] = round(clamp((e.fp[a + z] - p[a + z]) * 4, -1, 1) * 32767); for (let z = 0; z < 3; z++) o.mnor[q * 4 + z] = round(clamp(e.fn[a + z] - n[a + z], -2, 2) * 63); } const w = e.w ? e.w(p[a + 1], p[a]) : [e.a, e.a, 0]; if (!e.plain) this.stamp(o.dec, q * 3, w[2] > 0.5 ? w[1] : w[0], p[a], p[a + 1], p[a + 2], n[a + 2]); o.part[q * 4] = w[0]; o.part[q * 4 + 1] = w[1]; o.part[q * 4 + 2] = round(w[2] * 255); o.part[q * 4 + 3] = e.fp ? (e.a === PI_.handR ? 1 : 2) : 0; o.col[q * 4] = round(e.col[0] * 255); o.col[q * 4 + 1] = round(e.col[1] * 255); o.col[q * 4 + 2] = round(e.col[2] * 255); o.col[q * 4 + 3] = tint; o.surf[q * 4] = round(m.r * 255); o.surf[q * 4 + 1] = round(m.m * 255); o.surf[q * 4 + 2] = glow; o.surf[q * 4 + 3] = m.p; } for (let k = 0; k < i.length; k++) o.idx[t + k] = i[k] + v; v += c; t += i.length; }
      o.far = simplify(o, 0.034); o.mid = simplify(o, 0.0125); o.capes = this.capes; o.decals = this.decals; return o;
    }
  }
  // a cheaper index list for fighters far away: points inside the same small cell become one
  const simplify = (o, cell) => {
    const rep = new Int32Array(o.n), m = new Map(); for (let v = 0; v < o.n; v++) { const c = o.part[v * 4 + 3] ? cell * 1.1 : cell, k = o.part[v * 4] + '|' + o.col[v * 4] + ',' + o.col[v * 4 + 1] + ',' + o.col[v * 4 + 2] + '|' + o.surf[v * 4 + 3] + '|' + round(o.pos[v * 3] / c) + ',' + round(o.pos[v * 3 + 1] / c) + ',' + round(o.pos[v * 3 + 2] / c) + (o.part[v * 4] >= 18 ? ',' + v : ''); const r = m.get(k); if (r === undefined) { m.set(k, v); rep[v] = v; } else rep[v] = r; }
    const out = [], seen = new Set(); for (let k = 0; k < o.idx.length; k += 3) { const a = rep[o.idx[k]], b = rep[o.idx[k + 1]], c = rep[o.idx[k + 2]]; if (a === b || b === c || a === c) continue; const s = a < b ? (a < c ? [a, b, c] : [c, a, b]) : b < c ? [b, c, a] : [c, a, b], key = s[0] * 4294967296 + s[1] * 65536 + s[2]; if (seen.has(key)) continue; seen.add(key); out.push(a, b, c); } return Uint32Array.from(out);
  };
  DW.Dress = Dress; DW.fitOf = fit; DW.LOOKS = DW.LOOKS || {};
  DW.look = (id, f) => { DW.LOOKS[id] = f; };
  const cache = new Map(); // finished costumes
  DW.costume = (id) => { let c = cache.get(id); if (!c) { const d = new Dress(); (DW.LOOKS[id] || (() => {}))(d, S, MAT); c = d.pack(); c.id = id; cache.set(id, c); } return c; };
})();
