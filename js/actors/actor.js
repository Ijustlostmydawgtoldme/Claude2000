// Anything with legs: movement, gravity, walls, being thrown around, drawing.
'use strict';
(() => {
  const HY = window.HY, { clamp, sat, wrap, dampAngle } = HY, { sin, cos, sqrt, abs, max, min, hypot } = Math;
  HY.GRAV = 22; const dq = new THREE.Quaternion(), ID = new THREE.Quaternion();
  class Actor {
    constructor(o = {}) {
      this.rig = new HY.Rig(); this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; this.vx = this.vy = this.vz = 0; this.yaw = o.yaw || 0; this.s = o.s || 1; this.hp = this.maxHp = o.hp || 100;
      this.look = { tint: [1, 1, 1], eye: [1, 0.42, 0.06], eyeA: 1, gear: [], cloth: [1, 1, 1], seed: Math.random() * 9, heat: 0, dis: 0, flash: 0, glow: 0, weapon: null, off: null, ...o.look };
      this.st = 'free'; this.t = 0; this.ph = Math.random() * 6; this.onG = true; this.air = 0; this.tq = new THREE.Quaternion(); this.twx = this.twy = this.twz = 0; this.time = Math.random() * 20; this.alpha = 14; this.dead = false; this.alive = true;
    }
    get r() { return 0.36 * this.s; }
    set(st) { this.st = st; this.t = 0; }
    // accelerate toward a desired horizontal velocity
    steer(dt, wx, wz, acc) { const dx = wx - this.vx, dz = wz - this.vz, d = hypot(dx, dz), m = acc * dt; if (d <= m || d < 1e-4) { this.vx = wx; this.vz = wz; } else { this.vx += (dx / d) * m; this.vz += (dz / d) * m; } }
    physics(dt, step = 0.6) {
      const W = HY.world; if (this.s < 0.5) step = max(0.2, step * this.s * 2); this.vy -= HY.GRAV * dt; if (this.vy < -60) this.vy = -60; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; this.hitWall = false;
      if (!this.thru && W.push(this, this.r, 1.8 * this.s, step)) { const n = W.n, d = this.vx * n.x + this.vz * n.z; if (d < 0) { this.vx -= d * n.x; this.vz -= d * n.z; if (d < -2) this.hitWall = true; } this.wallV = -d; }
      const g = W.ground(this.x, this.z, this.y, step), was = this.onG;
      if (this.y <= g || (was && this.vy <= 0 && this.y - g < 0.45)) { if (!was && this.y <= g + 0.05) this.landed(-this.vy); this.y = g; this.vy = 0; this.onG = true; this.air = 0; } else { this.onG = false; this.air += dt; }
      if (this.y < -1.7 && HY.terrain(this.x, this.z) < -1.7) this.lava(dt);
    }
    landed() {}
    lava() { this.kill('lava'); }
    // thrown through the air, tumbling
    fling(vx, vy, vz, spin = 6) { if (this.dead) return; this.vx = vx; this.vy = vy; this.vz = vz; this.onG = false; this.set('fling'); this.flew = 0; this.fx0 = this.x; this.fz0 = this.z; const s = Math.sign(vx * cos(this.yaw) - vz * sin(this.yaw)) || 1; this.twx = (vz * 0.35 + (Math.random() - 0.5) * spin); this.twz = -(vx * 0.35 + (Math.random() - 0.5) * spin); this.twy = (Math.random() - 0.5) * spin * s; }
    tumble(dt) { // returns impact speed on touch-down
      const W = HY.world; this.vy -= HY.GRAV * dt; const sp = hypot(this.vx, this.vy, this.vz); this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; const h = dt * 0.5; dq.set(this.twx * h, this.twy * h, this.twz * h, 1).normalize(); this.tq.premultiply(dq); let hit = 0;
      if (W.push(this, this.r * 1.3, 1.2 * this.s, 0.3)) { const n = W.n, d = this.vx * n.x + this.vz * n.z; if (d < 0) { this.vx -= 1.45 * d * n.x; this.vz -= 1.45 * d * n.z; hit = -d; } }
      const g = W.ground(this.x, this.z, this.y + 0.2, 0.4); if (this.y <= g) { this.y = g; if (this.vy < 0) { hit = max(hit, -this.vy + sp * 0.25); this.vy = this.vy < -4 ? -this.vy * 0.36 : 0; } const f = max(0, 1 - 4.5 * dt); this.vx *= f * 0.97; this.vz *= f * 0.97; this.twx *= 0.8; this.twy *= 0.8; this.twz *= 0.8; this.onG = true; } else this.onG = false;
      if (this.y < -1.7 && HY.terrain(this.x, this.z) < -1.7) this.lava(dt); return hit;
    }
    get speed() { return hypot(this.vx, this.vz); }
    face(yaw, k, dt) { this.yaw = dampAngle(this.yaw, yaw, k, dt); }
    walkCycle(dt, v) { this.ph += dt * v * (v < 3 ? 3.5 : v < 7.5 ? 2.05 : 1.62) / this.s; }
    pose(dt, a) { const t = this.st === 'fling' || this.st === 'getup' ? this.tq : null; this.rig.place(this.x, this.y, this.z, this.yaw, this.s, t); this.rig.solve(1 - Math.exp(-(a || this.alpha) * dt)); }
    settle(dt) { this.tq.slerp(ID, 1 - Math.exp(-9 * dt)); }
    draw() { const c = HY.R.cam.position, d = (this.x - c.x) ** 2 + (this.y + 1 - c.y) ** 2 + (this.z - c.z) ** 2, q = HY.R.q; HY.sk.draw(this.rig, this.look, d < q.near0 * q.near0 * this.s * this.s ? 0 : 1); if (HY.fx.blobM && d < 3600) HY.fx.blob(this.x, HY.world.g.h > this.y ? this.y : HY.world.ground(this.x, this.z, this.y), this.z, 0.55 * this.s); }
    kill() { this.dead = true; }
    center(o) { o.x = this.x; o.y = this.y + 1.05 * this.s; o.z = this.z; return o; }
  }
  HY.Actor = Actor;
})();
