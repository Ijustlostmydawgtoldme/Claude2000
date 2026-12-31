// The skeleton: every rigid body part, sculpted from distance fields.
// +Y up, +Z forward, metres. Each part's origin is the joint it rotates around.
import { sphere, ell, cap, box, cyl, torus, plane, curve, U, SUB, INT, mirX, tr, at, scale, rough, cone, smin, bounded, engrave } from './sdf.mjs';
const { sin, cos, PI, atan2 } = Math;

// ------------------------------------------------------------------ skull
const SU = 0.118; // one skull unit in metres
export const SKULL = SU;

const teeth = (list, cx, cz, ax, az) => U(0.012, ...list.map(([ang, y, hw, hh, hd, point]) => {
  const px = cx + ax * sin(ang), pz = cz + az * cos(ang), yaw = atan2(sin(ang) / ax, cos(ang) / az);
  const body = box(0, 0, 0, hw, hh, hd, 0.026);
  const f = point ? U(0.03, body, cone(0, -point * hh * 0.4, 0, 0, -point * hh * 1.75, 0.01, hw * 0.92)) : body;
  return at(f, px, y, pz, 0, yaw, 0);
}));
const both = (arr) => arr.flatMap((t) => [t, [-t[0], ...t.slice(1)]]);

export function skullSDF(o = {}) {
  const { angry = 0.4, sock = 1, sockY = 0, nose = 1, cracks = true } = o;
  let head = U(0.3, ell(0, 0.42, -0.22, 0.8, 0.79, 0.98), ell(0, 0.37, 0.22, 0.69, 0.61, 0.64));
  head = U(0.2, head, ell(0, 0.0, -0.8, 0.46, 0.34, 0.3)); // back of the head
  head = U(0.22, head, ell(0, -0.1, 0.38, 0.63, 0.4, 0.5)); // solid mid-face so the sockets have walls
  head = SUB(0.2, head, mirX(ell(1.06, -0.02, 0.3, 0.29, 0.4, 0.42))); // temples
  head = SUB(0.12, head, box(0, -0.9, -0.36, 1.2, 0.44, 0.5, 0.1));
  head = U(0.16, head, ell(0, -0.42, 0.5, 0.43, 0.36, 0.45));
  // tooth-bearing arch
  const arch = []; for (let i = 0; i <= 6; i++) { const t = (i / 6) * 1.5; arch.push([0.345 * sin(t), -0.64 + 0.05 * (i / 6) ** 2, 0.41 + 0.42 * cos(t), 0.1]); }
  head = U(0.12, head, mirX(curve(arch, 2)));
  // brow: thick, low in the middle, sweeping up and out
  head = U(0.1, head, mirX(curve([[0.0, 0.03, 0.9, 0.1], [0.14, -0.01, 0.96, 0.135], [0.38, 0.1, 0.93, 0.13], [0.62, 0.22, 0.7, 0.115], [0.73, 0.06, 0.53, 0.1], [0.68, -0.18, 0.58, 0.11]], 4)));
  // cheekbone and the arch running back to the ear
  head = U(0.12, head, mirX(curve([[0.34, -0.36, 0.78, 0.13], [0.53, -0.3, 0.74, 0.155], [0.7, -0.24, 0.5, 0.125]], 4)));
  head = U(0.05, head, mirX(curve([[0.7, -0.24, 0.5, 0.115], [0.81, -0.19, 0.2, 0.074], [0.78, -0.13, -0.1, 0.075]], 4)));
  head = SUB(0.12, head, mirX(ell(0.62, -0.62, 0.4, 0.2, 0.22, 0.32))); // hollow cheeks
  // angry eye sockets: an ellipsoid cut off by the sloping brow line
  const socket = INT(0.07, mirX(at(ell(0, 0, 0, 0.255 * sock, 0.225 * sock, 0.46), 0.355, -0.11 + sockY, 0.88, 0, 0.2, 0.2)), mirX(plane(-angry, 1, 0, (-angry * 0.35 + 0.05 + sockY) / Math.hypot(angry, 1))));
  head = SUB(0.045, head, socket);
  // nose: bridge plus the inverted heart opening
  head = U(0.07, head, curve([[0, 0.02, 0.93, 0.08], [0, -0.1, 1.0, 0.075], [0, -0.2, 1.04, 0.055]], 3));
  const nasal = U(0.05, mirX(at(ell(0, 0, 0, 0.088 * nose, 0.15 * nose, 0.4), 0.08, -0.42, 0.95, 0, 0, 0.22)), ell(0, -0.29, 1.0, 0.075 * nose, 0.13, 0.3));
  head = SUB(0.035, head, nasal);
  head = U(0.01, head, box(0, -0.42, 0.72, 0.016, 0.13, 0.13, 0.01));
  for (const a of [0.12, 0.36, 0.62, 0.9]) head = U(0.05, head, mirX(cap(0.38 * sin(a), -0.5, 0.43 + 0.45 * cos(a), 0.375 * sin(a), -0.7, 0.43 + 0.47 * cos(a), 0.034, 0.044)));
  head = SUB(0.03, head, mirX(sphere(0.86, -0.17, -0.2, 0.075)));
  head = rough(head, 0.007, 6);
  if (cracks) head = engrave(head, [0, 0.3, 0], [
    [[0.05, 1.0, 0.45], [0.12, 0.72, 0.68], [0.05, 0.56, 0.8], [0.14, 0.42, 0.86], [0.08, 0.3, 0.9], [0.17, 0.2, 0.95]],
    [[0.05, 0.56, 0.8], [-0.12, 0.6, 0.77], [-0.2, 0.52, 0.8], [-0.33, 0.55, 0.72]],
    [[0.14, 0.42, 0.86], [0.3, 0.46, 0.77], [0.44, 0.38, 0.72], [0.55, 0.45, 0.55]],
    [[-0.6, 0.95, 0.1], [-0.48, 0.76, 0.42], [-0.56, 0.58, 0.5], [-0.42, 0.4, 0.7], [-0.45, 0.28, 0.72]],
    [[0.7, 0.8, -0.2], [0.74, 0.55, 0.1], [0.7, 0.42, 0.3]], [[0.74, 0.55, 0.1], [0.82, 0.3, -0.1], [0.78, 0.15, -0.3]],
    [[0.2, 1.1, -0.5], [0.0, 1.0, -0.7], [0.15, 0.7, -1.0], [0.0, 0.4, -1.2]]], 0.055, 0.045);
  return head;
}
// [angle, y, half width, half height, half depth, pointed?] - corners curl up into a grin
const A = [[0.118, -0.83, 0.05, 0.118, 0.046], [0.365, -0.822, 0.047, 0.11, 0.044], [0.61, -0.805, 0.046, 0.102, 0.05, 1], [0.87, -0.78, 0.046, 0.09, 0.055], [1.13, -0.755, 0.047, 0.082, 0.058], [1.38, -0.735, 0.045, 0.074, 0.056]];
const Bt = [[0.105, -1.012, 0.043, 0.1, 0.04], [0.33, -1.005, 0.043, 0.1, 0.04], [0.56, -0.988, 0.043, 0.098, 0.045, -1], [0.81, -0.965, 0.044, 0.087, 0.05], [1.07, -0.94, 0.046, 0.08, 0.052], [1.33, -0.92, 0.044, 0.072, 0.052]];
export const upperTeeth = teeth(both(A), 0, 0.42, 0.37, 0.46);
export const lowerTeeth = teeth(both(Bt), 0, 0.41, 0.34, 0.415);

export const jawSDF = rough((() => {
  // lower border and tooth arch blended into one solid mandible
  let j = mirX(curve([[0, -1.2, 0.76, 0.12], [0.18, -1.2, 0.72, 0.12], [0.34, -1.15, 0.52, 0.115], [0.47, -1.04, 0.24, 0.115], [0.58, -0.87, 0.0, 0.115], [0.64, -0.62, -0.08, 0.1], [0.67, -0.36, -0.07, 0.07]], 5));
  const arch = []; for (let i = 0; i <= 6; i++) { const t = (i / 6) * 1.5; arch.push([0.335 * sin(t), -1.1 + 0.075 * (i / 6) ** 2, 0.4 + 0.4 * cos(t), 0.082]); }
  j = U(0.13, j, mirX(curve(arch, 2)));
  j = U(0.12, j, mirX(cap(0.4, -0.98, 0.36, 0.6, -0.78, 0.02, 0.075, 0.075)));
  j = U(0.1, j, ell(0, -1.27, 0.8, 0.21, 0.1, 0.12));
  j = U(0.1, j, mirX(curve([[0.6, -0.72, 0.1, 0.07], [0.62, -0.5, 0.15, 0.05], [0.63, -0.36, 0.17, 0.034]], 3)));
  return j;
})(), 0.006, 7);

// ------------------------------------------------------------------ torso
const ribs = (() => {
  const W = [0.082, 0.112, 0.133, 0.147, 0.156, 0.161, 0.16, 0.152, 0.134];
  const D = [0.074, 0.103, 0.122, 0.135, 0.143, 0.146, 0.142, 0.126, 0.1];
  const f = [];
  for (let i = 0; i < 9; i++) {
    const y0 = 0.475 - i * 0.037, drop = 0.035 + i * 0.011, end = i < 7 ? 2.86 : i === 7 ? 2.25 : 1.8;
    const zc = -0.012 - 0.012 * sin((i / 8) * PI), pts = [];
    for (let s = 0; s <= 9; s++) {
      const a = 0.16 + (end - 0.16) * (s / 9);
      const lift = i >= 4 && i < 7 ? Math.max(0, (a - 2.2) / 0.66) ** 2 * (i - 3) * 0.026 : 0; // cartilage curling back up to the sternum
      pts.push([W[i] * sin(a), y0 - drop * (1 - cos(a)) * 0.5 + lift, zc - D[i] * cos(a), 0.0098 + 0.0018 * sin(a)]);
    }
    f.push(curve(pts, 2));
  }
  return mirX((x, y, z) => { let d = 1e9; for (const g of f) { const e = g(x, y, z); if (e < d) d = e; } return d; });
})();
const spineZ = (y) => -0.02 - 0.062 * sin(Math.max(0, Math.min(1, (y - 0.03) / 0.56)) * PI);
const vertebra = (y, s) => {
  const z = spineZ(y);
  return bounded(U(0.012, cyl('y', 0, y, z, 0.0225 * s, 0.0125, 0.006), mirX(cap(0.01, y, z - 0.02, 0.043 * s, y + 0.004, z - 0.034, 0.0075, 0.006)), cap(0, y, z - 0.018, 0, y - 0.018, z - 0.062 * s, 0.0085, 0.0055)), [[0.045, y, z], [-0.045, y, z], [0, y, z + 0.025], [0, y - 0.018, z - 0.07]]);
};
const spine = (() => { const f = []; for (let i = 0; i < 15; i++) f.push(vertebra(0.012 + i * 0.0412, i < 4 ? 1.15 : i > 11 ? 0.82 : 1)); const core = curve([0.0, 0.15, 0.3, 0.45, 0.6].map((y) => [0, y, spineZ(y) - 0.004, 0.0125]), 3); return U(0.006, core, ...f); })();
export const torsoSDF = rough((() => {
  let t = U(0.012, spine, ribs);
  const sternum = U(0.02, curve([[0, 0.452, 0.066, 0.0165], [0, 0.4, 0.094, 0.0135], [0, 0.33, 0.122, 0.0145], [0, 0.27, 0.132, 0.011], [0, 0.235, 0.13, 0.006]], 3), mirX(ell(0.012, 0.452, 0.066, 0.022, 0.016, 0.01)));
  t = U(0.014, t, sternum);
  t = U(0.01, t, mirX(curve([[0.018, 0.462, 0.066, 0.0125], [0.08, 0.492, 0.072, 0.0108], [0.15, 0.505, 0.036, 0.0108], [0.215, 0.497, -0.012, 0.014]], 4)));
  const blade = INT(0.008, at(ell(0, 0, 0, 0.078, 0.108, 0.0085), 0.122, 0.37, -0.122, 0.12, -0.42, 0.18), plane(1, -0.42, 0, 0.055));
  t = U(0.01, t, mirX(blade), mirX(curve([[0.062, 0.405, -0.148, 0.0085], [0.135, 0.452, -0.13, 0.0115], [0.205, 0.492, -0.058, 0.0135], [0.232, 0.497, -0.022, 0.0135]], 4)), mirX(sphere(0.222, 0.462, -0.03, 0.0225)));
  return t;
})(), 0.0009, 70);

// ------------------------------------------------------------------ pelvis
export const pelvisSDF = rough((() => {
  const wing = SUB(0.012, at(ell(0, 0, 0, 0.088, 0.092, 0.02), 0.088, 0.05, -0.012, 0.18, -0.95, 0.1), sphere(0.07, 0.07, 0.09, 0.075));
  let p = U(0.02, mirX(wing), mirX(curve([[0.028, 0.075, -0.075, 0.013], [0.07, 0.122, -0.066, 0.0135], [0.122, 0.128, -0.022, 0.0135], [0.147, 0.098, 0.028, 0.0135], [0.138, 0.058, 0.052, 0.012]], 4)));
  p = U(0.018, p, curve([[0, 0.1, -0.035, 0.036], [0, 0.045, -0.062, 0.032], [0, -0.01, -0.082, 0.02], [0, -0.05, -0.07, 0.01]], 3));
  p = U(0.014, p, mirX(sphere(0.1, 0.002, 0.0, 0.037)));
  p = U(0.014, p, mirX(curve([[0.095, 0.0, 0.025, 0.017], [0.05, -0.022, 0.056, 0.0125], [0.0, -0.035, 0.06, 0.017]], 3)), mirX(curve([[0.097, -0.02, -0.018, 0.02], [0.078, -0.082, -0.022, 0.019], [0.04, -0.07, 0.022, 0.0105], [0.0, -0.045, 0.055, 0.0125]], 3)));
  return p;
})(), 0.0009, 60);

// ------------------------------------------------------------------ limbs
export const upperArmSDF = rough(U(0.018,
  curve([[0.004, -0.015, 0, 0.019], [0.002, -0.06, 0, 0.0158], [0, -0.16, 0.003, 0.0138], [0, -0.26, 0, 0.0145], [0, -0.3, 0, 0.0185]], 4),
  sphere(0, 0, 0, 0.0275), sphere(0.014, -0.012, 0.012, 0.0165),
  cap(-0.027, -0.316, 0, 0.027, -0.316, 0, 0.0165), sphere(-0.03, -0.305, -0.002, 0.012), sphere(0.03, -0.305, -0.002, 0.012)), 0.0009, 60);
export const forearmSDF = rough(U(0.007,
  curve([[-0.011, 0.022, -0.02, 0.0125], [-0.012, 0.0, -0.013, 0.0165], [-0.014, -0.06, -0.006, 0.0105], [-0.02, -0.16, -0.004, 0.0088], [-0.014, -0.262, 0, 0.0105]], 4),
  curve([[0.013, -0.016, 0.002, 0.0135], [0.015, -0.05, 0.004, 0.0092], [0.023, -0.15, 0.005, 0.0102], [0.016, -0.25, 0.002, 0.0142], [0.012, -0.272, 0, 0.016]], 4)), 0.0008, 70);
export const thighSDF = rough(U(0.02,
  curve([[0, -0.012, 0, 0.022], [0.006, -0.06, 0, 0.0208], [0.004, -0.2, 0.008, 0.0178], [0.0, -0.34, 0.004, 0.0186], [0, -0.41, 0, 0.026]], 4),
  sphere(0, 0, 0, 0.0285), sphere(0.02, -0.02, -0.008, 0.02), mirX(ell(0.022, -0.432, -0.004, 0.0215, 0.025, 0.031)), ell(0, -0.426, 0.036, 0.02, 0.023, 0.0125)), 0.001, 55);
export const shinSDF = rough(U(0.012,
  curve([[0, -0.012, -0.002, 0.034], [0, -0.045, 0.004, 0.0235], [0.002, -0.16, 0.008, 0.0168], [0, -0.3, 0.003, 0.0138], [0, -0.385, 0, 0.0195]], 4),
  mirX(ell(0.02, -0.014, -0.002, 0.024, 0.0165, 0.027)), sphere(0, -0.055, 0.022, 0.0145), sphere(-0.02, -0.398, 0, 0.0135),
  curve([[0.036, -0.045, -0.012, 0.0125], [0.034, -0.15, -0.01, 0.0072], [0.03, -0.3, -0.006, 0.0072], [0.025, -0.4, -0.002, 0.0132]], 4)), 0.0009, 60);
export const footSDF = rough((() => {
  let f = U(0.02, ell(0, -0.03, 0.0, 0.03, 0.028, 0.035), ell(0, -0.057, -0.046, 0.026, 0.031, 0.036), ell(0.002, -0.042, 0.045, 0.034, 0.022, 0.034));
  const X = [-0.032, -0.0145, 0.002, 0.018, 0.033];
  X.forEach((x, i) => {
    const l = [0.128, 0.134, 0.128, 0.119, 0.108][i], r = i === 0 ? 0.0118 : 0.0088;
    f = U(0.007, f, curve([[x * 0.55, -0.045, 0.052, r], [x * 0.9, -0.058, 0.09, r * 0.82], [x * 1.05, -0.074, l, r * 1.15]], 3), curve([[x * 1.08, -0.074, l + 0.007, r * 1.02], [x * 1.14, -0.074, l + 0.03, r * 0.8], [x * 1.16, -0.081, l + 0.05, r * 0.7]], 2));
  });
  return f;
})(), 0.0008, 70);

// ------------------------------------------------------------------ hands
// Built for the LEFT side (+X), hanging down: fingers toward -Y, palm toward -X, thumb toward +Z.
// curl = [thumb, index, middle, ring, little] in 0..1
const finger = (z0, len, curl, r, splay = 0) => {
  // rotate successive joints toward the palm (-X)
  const L = [0.052, 0.043, 0.03, 0.024].map((v) => v * len), pts = [];
  let x = 0, y = -0.018, a = 0;
  const parts = [cap(0.002, -0.012, z0 * 0.55, 0.003, -0.018 - L[0], z0, r * 0.95, r * 1.05)];
  x = 0.003; y = -0.018 - L[0]; let z = z0;
  for (let j = 1; j < 4; j++) {
    a += curl * (j === 1 ? 1.45 : j === 2 ? 1.75 : 1.05) + 0.04;
    const nx = x - sin(a) * L[j], ny = y - cos(a) * L[j], nz = z + splay * L[j] * cos(a);
    parts.push(U(0.004, sphere(x, y, z, r * 1.22), cap(x, y, z, nx, ny, nz, r * 0.98, r * (j === 3 ? 0.62 : 0.86))));
    x = nx; y = ny; z = nz;
  }
  return U(0.003, ...parts);
};
export const handSDF = (curl, splay = 0.12) => rough((() => {
  let h = U(0.012, ell(0.001, -0.008, 0.0, 0.0125, 0.017, 0.027), ell(0.002, -0.02, 0.004, 0.0105, 0.013, 0.026));
  const Z = [0.0285, 0.0095, -0.0095, -0.027], Ln = [1, 1.08, 1.0, 0.84];
  Z.forEach((z, i) => { h = U(0.006, h, finger(z, Ln[i], curl[i + 1], 0.0077 - i * 0.0003, (1.2 - i * 0.8) * splay)); });
  // thumb
  const c = curl[0];
  const p0 = [0.0, -0.012, 0.026], p1 = [-0.012 - c * 0.012, -0.04, 0.05 - c * 0.008], p2 = [-0.02 - c * 0.032, -0.07 + c * 0.004, 0.06 - c * 0.024], p3 = [-0.024 - c * 0.05, -0.094 + c * 0.018, 0.063 - c * 0.046];
  h = U(0.005, h, cap(...p0, ...p1, 0.0098, 0.0088), sphere(...p1, 0.0108), cap(...p1, ...p2, 0.0086, 0.0078), sphere(...p2, 0.0096), cap(...p2, ...p3, 0.0078, 0.0055));
  return h;
})(), 0.0006, 90);

const box3 = (a, b) => [a, b];
export const skullAO = scale(U(0, skullSDF(), upperTeeth, lowerTeeth, jawSDF), SU);

export const PARTS = [
  { name: 'skull', cell: 0.0021, tris: [9000, 1900, 420], ao: 0.07, aoSdf: skullAO, b: box3([-0.112, -0.112, -0.16], [0.112, 0.15, 0.138]), groups: [{ mat: 'bone', sdf: scale(skullSDF(), SU), w: 0.76 }, { mat: 'teeth', sdf: scale(upperTeeth, SU), w: 0.24, cell: 0.0015 }] },
  { name: 'jaw', cell: 0.0019, tris: [3200, 800, 190], ao: 0.06, aoSdf: skullAO, b: box3([-0.095, -0.172, -0.032], [0.095, -0.022, 0.118]), groups: [{ mat: 'bone', sdf: scale(jawSDF, SU), w: 0.55 }, { mat: 'teeth', sdf: scale(lowerTeeth, SU), w: 0.45, cell: 0.0015 }] },
  { name: 'torso', cell: 0.0034, tris: [11000, 3400, 900], ao: 0.13, b: box3([-0.27, -0.02, -0.19], [0.27, 0.64, 0.17]), groups: [{ mat: 'bone', sdf: torsoSDF, w: 1 }] },
  { name: 'pelvis', cell: 0.003, tris: [2600, 700, 200], ao: 0.1, b: box3([-0.18, -0.125, -0.13], [0.18, 0.165, 0.1]), groups: [{ mat: 'bone', sdf: pelvisSDF, w: 1 }] },
  { name: 'upperArm', cell: 0.0026, tris: [900, 260, 70], ao: 0.05, b: box3([-0.06, -0.35, -0.045], [0.06, 0.045, 0.045]), groups: [{ mat: 'bone', sdf: upperArmSDF, w: 1 }] },
  { name: 'forearm', cell: 0.0024, tris: [1200, 340, 90], ao: 0.05, b: box3([-0.055, -0.3, -0.05], [0.055, 0.045, 0.04]), groups: [{ mat: 'bone', sdf: forearmSDF, w: 1 }] },
  { name: 'thigh', cell: 0.003, tris: [1000, 280, 70], ao: 0.06, b: box3([-0.065, -0.475, -0.055], [0.065, 0.05, 0.065]), groups: [{ mat: 'bone', sdf: thighSDF, w: 1 }] },
  { name: 'shin', cell: 0.0028, tris: [1300, 360, 90], ao: 0.06, b: box3([-0.06, -0.425, -0.05], [0.06, 0.04, 0.055]), groups: [{ mat: 'bone', sdf: shinSDF, w: 1 }] },
  { name: 'foot', cell: 0.0024, tris: [1500, 380, 90], ao: 0.05, b: box3([-0.055, -0.1, -0.095], [0.055, 0.015, 0.2]), groups: [{ mat: 'bone', sdf: footSDF, w: 1 }] },
  { name: 'handGrip', cell: 0.0018, tris: [2000, 460, 100], ao: 0.045, b: box3([-0.105, -0.15, -0.055], [0.03, 0.02, 0.085]), groups: [{ mat: 'bone', sdf: handSDF([0.9, 0.86, 0.9, 0.92, 0.95], 0), w: 1 }] },
  { name: 'handOpen', cell: 0.0018, tris: [2200, 520, 110], ao: 0.045, b: box3([-0.1, -0.2, -0.075], [0.03, 0.02, 0.1]), groups: [{ mat: 'bone', sdf: handSDF([0.1, 0.12, 0.1, 0.14, 0.2], 0.22), w: 1 }] },
  { name: 'handHorns', cell: 0.0018, tris: [2100, 480, 100], ao: 0.045, b: box3([-0.105, -0.195, -0.07], [0.03, 0.02, 0.085]), groups: [{ mat: 'bone', sdf: handSDF([0.95, 0.03, 0.95, 0.95, 0.03], 0.18), w: 1 }] },
  { name: 'handPoint', cell: 0.0018, tris: [2000, 460, 100], ao: 0.045, b: box3([-0.105, -0.195, -0.07], [0.03, 0.02, 0.085]), groups: [{ mat: 'bone', sdf: handSDF([0.92, 0.0, 0.97, 0.98, 0.98], 0.04), w: 1 }] },
];
