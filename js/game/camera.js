// Third-person camera: shoulder view, car chase, flight, cinematic shots, shake and slow motion framing.
'use strict';
(() => {
  const HY = window.HY, { clamp, lerp, damp, dampAngle, wrap, sat } = HY, { sin, cos, max, min, abs, PI } = Math;
  const C = (HY.cam = { yaw: PI, pitch: -0.12, dist: 5, fov: 62, side: 0.55, tx: 0, ty: 2, tz: 0, shot: null, look: 0, kick: 0, fx: 0, fy: 0, fz: 1, wall: 1 });
  const V = new THREE.Vector3(), T = new THREE.Vector3(); let idle = 0;
  C.reset = (yaw) => { C.yaw = yaw; C.pitch = -0.1; C.snap = true; C.shot = null; };
  // run a scripted shot: fn(t, cam, target) positions the camera; ends after dur seconds of real time
  C.play = (dur, fn, o = {}) => { if (C.shot && C.shot.id === 'drop' && o.id !== 'nye') return;  C.shot = { t: 0, dur, fn, blend: o.blend === undefined ? 0.35 : o.blend, id: o.id || '' }; C.sx = HY.R.cam.position.x; C.sy = HY.R.cam.position.y; C.sz = HY.R.cam.position.z; };
  C.stop = (id) => { if (C.shot && (!id || C.shot.id === id)) C.shot = null; };

  C.update = (dt, rdt) => { // dt = game time, rdt = real time
    const I = HY.input, P = HY.player, cam = HY.R.cam, o = HY.save.opt; if (!P) return; const car = P.car, drag = P.dragon, aim = P.aiming && !car;
    const s = 0.00215 * o.sens * (aim ? 0.62 : 1) * (I.lastTouch ? 1.15 : 1); if (I.dx || I.dy) idle = 0; else idle += rdt;
    C.yaw = wrap(C.yaw - I.dx * s); C.pitch = clamp(C.pitch - I.dy * s * (o.invert ? -1 : 1), -1.25, 1.15);
    let dist, up, side, fov = 62, tx = P.x, ty = P.y, tz = P.z, stiff = 16;
    if (car) {
      const v = car.speed, big = car.spec.cam || 6.8; dist = big + min(v, 60) * 0.028; up = car.spec.camUp || 1.55; side = 0; fov = 64 + min(v, 75) * 0.32 + (car.nitroOn ? 9 : 0); tx = car.x; ty = car.y; tz = car.z; stiff = 26;
      if (idle > (I.lastTouch ? 0.5 : 1.1) && !I.hold.fire) { const h = v > 3 ? (car.rev ? car.yaw : Math.atan2(car.vx, car.vz)) : car.yaw; const k = car.air > 0.25 ? 0.6 : 3.1; C.yaw = dampAngle(C.yaw, h, k, rdt); C.pitch = damp(C.pitch, car.air > 0.4 ? -0.24 : -0.17, 2, rdt); }
    } else if (drag) { dist = 15; up = 2.6; side = 0; fov = 68 + min(P.dragon.speed, 60) * 0.25; tx = drag.x; ty = drag.y; tz = drag.z; stiff = 14; }
    else { const hf = HY.hellfire.flying, fly = P.jetting || hf ? 1 : 0; dist = aim ? 2.35 : 4.5 + fly * 1.4 + (P.sprinting ? 0.5 : 0) + (hf ? min(3, P.speed * 0.06) : 0); up = 1.66 * P.s + (aim ? 0.02 : 0.12); side = aim ? 0.62 : 0.5; if (P.s !== 1) { const k = P.s > 1 ? 1 + (P.s - 1) * 0.55 : Math.pow(P.s, 0.92); dist *= k; side *= k; up = 1.66 * P.s + (aim ? 0.02 : 0.12) * k; } if (HY.boss.cur) { dist += (aim ? 0.3 : 0.95) * min(1, P.s); up += (aim ? 0 : 0.22) * min(1, P.s); } fov = aim ? (P.weapon === 'launcher' || P.weapon === 'rifle' ? 40 : 46) : 63 + (P.sprinting ? 5 : 0) + fly * 6 + (hf ? min(16, P.speed * 0.3) : 0); }
    if (HY.R.w < HY.R.h) { fov += 12; side *= 0.45; if (!aim) dist *= 1.12; }
    const k = C.snap ? 1 : 1 - Math.exp(-stiff * rdt); C.tx += (tx - C.tx) * k; C.tz += (tz - C.tz) * k; C.ty += (ty + up - C.ty) * (C.snap ? 1 : 1 - Math.exp(-(car || drag ? 14 : P.onG ? 11 : 20) * rdt)); C.dist = C.snap ? dist : damp(C.dist, dist, 7, rdt); C.side = C.snap ? side : damp(C.side, side, 9, rdt); C.fov = C.snap ? fov : damp(C.fov, fov, 7, rdt); C.snap = false;
    const cp = cos(C.pitch), fx = sin(C.yaw) * cp, fy = sin(C.pitch), fz = cos(C.yaw) * cp; C.fx = fx; C.fy = fy; C.fz = fz; const rx = -cos(C.yaw), rz = sin(C.yaw);
    // shoulder offset, then pull back, stopping at walls
    let px = C.tx + rx * C.side, py = C.ty, pz = C.tz + rz * C.side; if (!car && !drag && !P.thru && C.side > 0.1) { const t = HY.world.ray(C.tx, C.ty, C.tz, rx, 0, rz, C.side + 0.25, true); if (t < C.side + 0.25) { const q = max(0, t - 0.25); px = C.tx + rx * q; pz = C.tz + rz * q; } }
    let d = C.dist; const sm = min(1, P.s), mg = 0.35 * sm, hit = P.thru && !car ? 1e9 : HY.world.ray(px, py, pz, -fx, -fy, -fz, d + mg); if (hit < d + mg) d = max(0.5 * sm, hit - mg); C.wall = d < C.dist * C.wall ? d / C.dist : damp(C.wall, d / C.dist, 5, rdt); d = C.dist * C.wall; V.set(px - fx * d, py - fy * d, pz - fz * d); const g = HY.terrain(V.x, V.z); const floor = (g < -2 ? HY.map.LAVA : g) + 0.35 * sm; if (V.y < floor) V.y = floor;
    T.set(V.x + fx * 20, V.y + fy * 20, V.z + fz * 20); C.near = d < 1.05 * sm && !car && !drag; // hide the player when squeezed into a wall
    let f2 = C.fov;
    const S = C.shot; if (S) { S.t += rdt; if (S.t >= S.dur) { C.shot = null; } else { const a = { x: V.x, y: V.y, z: V.z, tx: T.x, ty: T.y, tz: T.z, fov: f2 }; S.fn(S.t, a, S.t / S.dur); const b = S.blend > 0 ? min(sat(S.t / S.blend), sat((S.dur - S.t) / S.blend)) : 1, e = b * b * (3 - 2 * b); V.set(lerp(V.x, a.x, e), lerp(V.y, a.y, e), lerp(V.z, a.z, e)); T.set(lerp(T.x, a.tx, e), lerp(T.y, a.ty, e), lerp(T.z, a.tz, e)); f2 = lerp(f2, a.fov, e); if (!a.free) { const gg = HY.terrain(V.x, V.z) + 0.2; if (V.y < gg) V.y = gg; } } }
    cam.position.copy(V); cam.lookAt(T); C.kick = damp(C.kick, 0, 12, rdt); if (C.kick) cam.rotateX(C.kick);
    const q = HY.fx.shake, t = performance.now() * 0.001; if (q > 0.001) { const a = q * q * 0.9; cam.position.x += sin(t * 71) * a * 0.32 * sm; cam.position.y += sin(t * 83 + 1) * a * 0.32 * sm; cam.position.z += sin(t * 67 + 2) * a * 0.32 * sm; cam.rotateZ(sin(t * 59) * a * 0.045); cam.rotateX(sin(t * 77 + 3) * a * 0.025); }
    const nr = max(0.008, 0.12 * Math.sqrt(min(1, sm))); if (abs(cam.fov - f2) > 0.02 || abs(cam.near - nr) > 1e-4) { cam.fov = f2; cam.near = nr; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const R = HY.R.fx, sp = car ? sat((car.speed - 26) / 48) : drag ? sat((drag.speed - 22) / 50) * 0.7 : HY.hellfire.flying || P.st === 'comet' ? sat((P.speed - 18) / 40) * 0.6 : P.sprinting ? 0.1 : 0; C.rad = damp(C.rad || 0, sp * 0.75 + (car && car.nitroOn ? 0.55 : 0) + (C.burst || 0), 6, rdt); C.burst = max(0, (C.burst || 0) - rdt * 1.8); R.radial = C.rad; R.ca = damp(R.ca, q * 0.012 + sp * 0.003 + (C.burst || 0) * 0.01, 10, rdt);
  };
  // in close-ups nobody gets to stand between the camera and Johnny
  const CLOSE = { yum: 1, emote: 1, snap: 1, hell: 1 }; C.blocks = (x, z, r) => { const S = C.shot; if (!S || !CLOSE[S.id]) return false; const c = HY.R.cam.position, P = HY.player, dx = P.x - c.x, dz = P.z - c.z, l2 = dx * dx + dz * dz || 1, u = ((x - c.x) * dx + (z - c.z) * dz) / l2; if (u > 0.86 || u < -0.2) return false; return Math.hypot(x - c.x - dx * u, z - c.z - dz * u) < r + 0.55; };
  // project a world point to the screen (for labels); false when behind the camera
  const pj = new THREE.Vector3(); C.project = (x, y, z, out) => { pj.set(x, y, z).applyMatrix4(HY.R.cam.matrixWorldInverse); if (pj.z > -0.2) return false; out.d = -pj.z; pj.applyMatrix4(HY.R.cam.projectionMatrix); out.x = (pj.x * 0.5 + 0.5) * HY.R.w; out.y = (-pj.y * 0.5 + 0.5) * HY.R.h; return true; };
})();
