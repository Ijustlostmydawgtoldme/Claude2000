// Things the bosses bring to a fight, and what you take home when you beat them on Hell.
import { sphere, ell, cap, box, cyl, torus, plane, curve, U, SUB, INT, mirX, tr, at, scale, rough, cone, shell, offset, ring, smax, noise3 } from './sdf.mjs';
import { skullSDF, upperTeeth, handSDF, SKULL } from './bones.mjs';
import { fleshSDF, fleshLips, fleshTeeth } from './gear.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2 } = Math;
const P = [];
const add = (name, cell, tris, b, groups, extra = {}) => P.push({ name, cell, tris, ao: 0.08, b, groups: groups.map(([mat, sdf, w = 1, o = {}]) => ({ mat, sdf, w, ...o })), ...extra });
const miniSkull = (s) => scale(U(0.02, skullSDF({ cracks: false }), upperTeeth), SKULL * s);

// ------------------------------------------------------------ THE MAD TIBIA: a golden gauntlet for six kidney stones (left hand, back of the hand toward +X)
add('gauntCuff', 0.0036, [1500, 460, 140], [[-0.1, -0.292, -0.1], [0.104, -0.035, 0.1]], [
  ['gold', (() => {
    const R = (y) => 0.047 + 0.034 * max(0, (y + 0.27) / 0.22) ** 1.6; const tube = (x, y, z) => max(abs(hypot(x, z) - R(y) - 0.0016 * cos(atan2(z, x) * 10)) - 0.0048, abs(y + 0.165) - 0.105) * 0.85;
    return U(0.004, tube, torus('y', 0, -0.062, 0, 0.081, 0.0085), torus('y', 0, -0.268, 0, 0.048, 0.0075), torus('y', 0, -0.215, 0, 0.052, 0.005), torus('y', 0, -0.125, 0, 0.062, 0.0055));
  })(), 1.5],
  ['bone', at(miniSkull(0.36), 0.071, -0.098, 0, 0, PI / 2, 0), 1],
]);
add('gauntHand', 0.0024, [1300, 420, 130], [[-0.042, -0.098, -0.055], [0.042, 0.026, 0.066]], [
  ['gold', (() => {
    const plate = (x, y, z) => { const w = 0.03 + 0.008 * max(0, min(1, -y / 0.07)), c = 0.0165 - 2.4 * z * z; return max(abs(x - c) - 0.0052, smax(abs(z) - w, abs(y + 0.03) - 0.043, 0.012)) * 0.85; };
    const wrist = (x, y, z) => max(abs(hypot(x * 1.15, z) - 0.034) - 0.0045, abs(y - 0.006) - 0.011) * 0.85;
    const cups = [0.0285, 0.0095, -0.0095, -0.027].map((z) => torus('x', 0.0205, -0.066, z, 0.0088, 0.0034)); return U(0.003, plate, wrist, ...cups, torus('x', 0.0225, -0.027, 0, 0.0165, 0.0042), torus('x', 0.012, -0.034, 0.046, 0.0085, 0.0034), cap(0.012, -0.022, 0.03, 0.006, -0.036, 0.047, 0.007, 0.006));
  })(), 1],
]);
add('gem', 0.0011, [380, 130, 50], [[-0.012, -0.016, -0.012], [0.012, 0.016, 0.012]], [ // a kidney stone. An actual one
  ['shake', SUB(0.007, ell(0, 0, 0, 0.0085, 0.0135, 0.0092), sphere(0, 0.0, 0.0135, 0.0088)), 1],
]);

// ------------------------------------------------------------ KING KALCIUM: spikes, cookies, lances, arrows, a throne and a shield
add('spike', 0.02, [620, 210, 80], [[-0.34, -0.3, -0.34], [0.36, 1.02, 0.34]], [
  ['bone', rough(U(0.05, curve([[0, -0.3, 0, 0.17], [0.0, 0.1, 0.01, 0.135], [0.03, 0.55, 0.0, 0.075], [0.09, 0.98, -0.02, 0.006]], 5), curve([[0.06, -0.25, 0.08, 0.1], [0.2, 0.05, 0.16, 0.06], [0.28, 0.42, 0.2, 0.006]], 4), curve([[-0.08, -0.25, -0.05, 0.1], [-0.2, 0.02, -0.12, 0.055], [-0.26, 0.32, -0.2, 0.006]], 4)), 0.008, 14), 1],
]);
add('cookie', 0.02, [1500, 460, 150], [[-1.05, -0.02, -1.05], [1.05, 0.26, 1.05]], [
  ['bone', (() => { const f = (x, y, z) => { const r = hypot(x, z), a = atan2(z, x), R = 0.97 + 0.025 * sin(a * 5 + 1) + 0.014 * sin(a * 11), top = 0.15 + 0.035 * cos(min(1, r) * 1.5) + 0.016 * noise3(x * 4.5, 3, z * 4.5); return smax(smax(r - R, y - top, 0.09), -y, 0.03) * 0.8; }; return SUB(0.03, f, sphere(1.02, 0.1, 0.12, 0.2), sphere(0.93, 0.1, -0.2, 0.17)); })(), 1.4],
  ['black', U(0.004, ...[[0.1, 0.12], [-0.42, 0.3], [0.45, 0.45], [-0.18, -0.38], [0.34, -0.36], [-0.68, -0.12], [0.02, 0.68], [-0.5, -0.6], [0.12, -0.75], [-0.38, 0.75], [0.66, 0.05], [-0.12, 0.35], [0.62, -0.56], [0.7, 0.4]].map(([x, z], i) => at(cone(0, -0.02, 0, 0.01, 0.075, 0, 0.062 + (i % 3) * 0.008), x, 0.165 - 0.03 * hypot(x, z), z, 0.2 * sin(i * 2), 0, 0.25 * cos(i * 3)))), 0.7],
]);
add('lance', 0.0085, [760, 240, 80], [[-0.13, -0.13, -0.75], [0.13, 0.13, 2.45]], [
  ['steel', (x, y, z) => { const r = hypot(x, y), t = (z - 0.2) / 2.2; return max(r - 0.066 * (1 - t) - 0.004 - 0.004 * sin(atan2(y, x) * 3 + z * 9), 0.2 - z, z - 2.42) * 0.8; }, 1],
  ['gold', INT(0.004, shell((x, y, z) => hypot(x, y) - 0.05 - 0.36 * (z - 0.02), 0.007), plane(0, 0, 1, 0.21), plane(0, 0, -1, 0.0)), 0.7],
  ['wood', cap(0, 0, -0.7, 0, 0, 0.2, 0.027, 0.03), 0.5],
]);
add('arrow', 0.005, [260, 90, 40], [[-0.05, -0.05, -0.62], [0.05, 0.05, 0.4]], [
  ['bone', U(0.003, cap(0, 0, -0.55, 0, 0, 0.28, 0.0085), INT(0.002, cone(0, 0, 0.24, 0, 0, 0.39, 0.036), (x, y) => abs(x) - 0.011)), 0.7],
  ['redcloth', U(0, (x, y, z) => max(abs(x) - 0.0035, abs(y) - 0.036 + 0.1 * max(0, z + 0.44), abs(z + 0.48) - 0.1) * 0.8, (x, y, z) => max(abs(y) - 0.0035, abs(x) - 0.036 + 0.1 * max(0, z + 0.44), abs(z + 0.48) - 0.1) * 0.8), 0.3],
]);
add('throne', 0.0125, [5200, 1500, 420], [[-0.68, -0.02, -0.62], [0.68, 2.36, 0.56]], [
  ['bone', rough(U(0.02, box(0, 0.24, -0.02, 0.4, 0.2, 0.34, 0.05), mirX(U(0.03, cap(0.37, 0.02, 0.28, 0.37, 0.72, 0.3, 0.07, 0.052), cap(0.37, 0.02, -0.34, 0.4, 1.35, -0.4, 0.075, 0.055), cap(0.37, 0.74, 0.32, 0.4, 0.74, -0.36, 0.048))),
    ...[0, 1, 2, 3, 4].map((i) => mirX(curve([[0.03, 0.82 + i * 0.24, -0.34, 0.036], [0.26 + 0.02 * i, 0.98 + i * 0.25, -0.29, 0.036], [0.46 + 0.035 * i, 1.18 + i * 0.24, -0.36, 0.024], [0.52 + 0.04 * i, 1.34 + i * 0.22, -0.42, 0.007]], 4))), curve([[0, 0.4, -0.36, 0.075], [0, 1.2, -0.4, 0.07], [0, 1.9, -0.42, 0.055]], 3)), 0.004, 20), 3],
  ['bone', U(0.004, mirX(at(miniSkull(1.15), 0.37, 0.83, 0.33, 0, 0, 0)), at(miniSkull(2.1), 0, 2.08, -0.34, 0.12, 0, 0)), 1.8, { cell: 0.009 }],
  ['redcloth', U(0.03, box(0, 0.485, 0, 0.33, 0.05, 0.31, 0.045), box(0, 0.95, -0.3, 0.2, 0.36, 0.03, 0.03)), 0.6],
  ['gold', U(0.004, ...[[-0.13, 0.05], [0, 0.11], [0.13, 0.05]].map(([x, h]) => cone(x * 0.75, 2.2, -0.36, x * 1.15, 2.26 + h, -0.36, 0.034)), box(0, 0.435, 0.33, 0.36, 0.022, 0.012, 0.01), mirX(torus('y', 0.37, 0.68, 0.3, 0.056, 0.011)), mirX(torus('y', 0.37, 0.12, 0.285, 0.07, 0.012))), 0.6],
]);
add('kingShield', 0.0066, [3600, 980, 260], [[-0.57, -0.57, -0.06], [0.57, 0.57, 0.21]], [
  ['gold', (() => { const dish = (x, y, z) => { const r = hypot(x, y); return z - 0.09 * (1 - (r / 0.5) ** 2); }; const rim = U(0.01, torus('z', 0, 0, 0.004, 0.475, 0.026), torus('z', 0, 0, 0.066, 0.26, 0.015)); const rays = ring(8, (a) => { const c = cos(a), s = sin(a); return (x, y, z) => { const u = x * c + y * s, v = -x * s + y * c; return max(abs(v) - 0.03 * (1 - (u - 0.26) / 0.3), 0.25 - u, u - 0.47, abs(dish(x, y, z) - 0.008) - 0.012) * 0.75; }; }); const spikes = ring(12, (a) => cone(cos(a) * 0.48, sin(a) * 0.48, 0.004, cos(a) * 0.56, sin(a) * 0.56, 0.004, 0.022)); return U(0.004, rim, rays, spikes); })(), 1.6],
  ['darksteel', (x, y, z) => { const r = hypot(x, y); return max(abs(z - 0.09 * (1 - (r / 0.5) ** 2)) - 0.0075, r - 0.47) * 0.85; }, 0.5],
  ['bone', at(miniSkull(1.18), 0, -0.02, 0.055, 0, 0, 0), 1.3, { cell: 0.0045 }],
  ['ember', ring(8, (a) => sphere(cos(a + PI / 8) * 0.37, sin(a + PI / 8) * 0.37, 0.048, 0.017)), 0.3],
]);

// ------------------------------------------------------------ MR. SKIN: rubber arms, hands and teeth
add('skinSeg', 0.026, [460, 160, 60], [[-0.62, -1.56, -0.62], [0.62, 0.56, 0.62]], [ // one metre of arm along -Y, radius about a half
  ['skin', (x, y, z) => { const c = cap(0, 0, 0, 0, -1, 0, 0.47, 0.47)(x, y, z), a = atan2(z, x); return (c + 0.022 * sin(y * 19 + 1.6 * sin(a + y * 2)) + 0.03 * noise3(x * 2.6, y * 3.2, z * 2.6)) * 0.8; }, 1],
]);
const fat = (curl, splay) => rough(offset(handSDF(curl, splay), 0.0062), 0.0009, 60);
add('skinHand', 0.0026, [2100, 620, 170], [[-0.115, -0.215, -0.085], [0.04, 0.03, 0.115]], [['skin', fat([0.3, 0.3, 0.26, 0.3, 0.36], 0.3), 1]]);
add('skinFist', 0.0026, [1700, 520, 150], [[-0.12, -0.165, -0.07], [0.04, 0.03, 0.1]], [['skin', fat([0.9, 0.86, 0.9, 0.92, 0.95], 0), 1]]);
add('tooth', 0.0042, [300, 110, 40], [[-0.07, -0.1, -0.06], [0.07, 0.09, 0.06]], [
  ['teeth', U(0.02, SUB(0.012, box(0, 0.035, 0, 0.05, 0.04, 0.044, 0.026), sphere(0, 0.093, 0, 0.022)), mirX(cap(0.024, 0.01, 0, 0.034, -0.085, 0, 0.026, 0.008))), 1],
]);
// his face, cut off and laced up at the back. Bones wear it over the skull
{
  const S = SKULL, front = (x, y, z) => 0.02 + 0.2 * abs(y + 0.2) - z, hollow = SUB(0.03, fleshSDF, offset(fleshSDF, -0.075)), eyes = mirX(ell(0.35, -0.02, 0.95, 0.2, 0.13, 0.4)), mouth = (x, y, z) => max(abs(y + 0.72 - 0.62 * x * x) - 0.1 * (1 - (x / 0.5) ** 2 * 0.75), abs(x) - 0.47, 0.4 - z);
  const stitch = U(0.004, ...[-0.62, -0.3, 0.04, 0.38, 0.7].map((y) => mirX((x, yy, z) => { const e = z - (0.1 + 0.2 * abs(yy + 0.2)); return max(abs(fleshSDF(x, yy, z)) - 0.045, abs(yy - y - e * 0.25) - 0.026, abs(e) - 0.13) * 0.7; })));
  add('skinMask', 0.0027, [4200, 1250, 330], [[-0.128, -0.17, -0.13], [0.128, 0.15, 0.17]], [
    ['skin', scale(INT(0.03, SUB(0.03, hollow, eyes, mouth), front, (x, y) => -y - 1.22), S), 3], ['lips', scale(INT(0.01, fleshLips, (x, y, z) => 0.3 - z), S), 0.6], ['teeth', scale(fleshTeeth, S), 0.7], ['black', scale(stitch, S), 0.5],
    ['leather', scale((x, y, z) => { const r = hypot(x / 0.97, (z + 0.16) / 1.1); return max(abs(r - 1.03) - 0.032, abs(y - 0.12) - 0.1, z - 0.2) * 0.8; }, S), 0.7],
  ]);
}
export const PARTS = P;
