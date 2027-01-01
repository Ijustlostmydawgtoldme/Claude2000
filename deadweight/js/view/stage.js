// Links the battle to what is drawn: gives every fighter a row in the army, smooths movement between simulation steps, shows wounds and states.
'use strict';
(() => {
  const DW = globalThis.DW, { V, Q, body, army: A, world: W, ragdoll: R, clamp, damp, lerp, on } = DW, { NB, P, part: PI_, org: ORG, B } = body, NP = body.NP;
  const S = (DW.stage = { team: [[0.80, 0.16, 0.09], [0.07, 0.24, 0.56]], alpha: 1, units: new Set() });
  const KEY = P.findIndex((p) => p.b === undefined) < 0 ? NP : NP, LAST = P.map((p) => p.b); void KEY;
  const mainPart = B.map((b, i) => P.findIndex((p) => p.b === i && p.hand === undefined)); S.mainPart = mainPart;
  // joint part that is cut when body i comes off -> which visible parts hang on it
  const CUT = B.map((b, i) => [mainPart[i]]);

  const attach = (u) => {
    const e = A.add(u.look2 || u.def.look || u.def.id, { team: u.def.tone || S.team[u.team] }); if (!e) return; u.e = e; u.p0 = u.p.slice(); u.q0 = u.q.slice(); u.w0 = [[0, 0, 0, 1], [0, 0, 0, 1]]; u.w1 = [[0, 0, 0, 1], [0, 0, 0, 1]]; u.s = { p: u.p.slice(), q: u.q.slice(), size: u.size, wrist: [[0, 0, 0, 1], [0, 0, 0, 1]], gripQ: u.gripQ, on: u.on, part: u.part, scale: u.scaleK || null }; u.woundS = -1; S.units.add(u); if (DW.cape) DW.cape.add(u);
  };
  on('spawn', attach); on('remove', (u) => { if (u.e) { A.drop(u.e); u.e = null; } S.units.delete(u); if (DW.cape) DW.cape.drop(u); });
  on('clear', () => { for (const u of S.units) if (u.e) { A.drop(u.e); u.e = null; } S.units.clear(); if (DW.cape) DW.cape.clear(); });
  S.relook = (u, look) => { if (!u.e || u.look2 === look) return; u.look2 = look; A.drop(u.e); if (DW.cape) DW.cape.drop(u); const p0 = u.p0, q0 = u.q0; attach(u); if (u.e) { u.p0 = p0; u.q0 = q0; } }; on('look', S.relook);
  on('defect', (u) => { if (u.e) u.e.team = u.def.tone || S.team[u.team]; });
  on('place', (u) => { if (!u.e) return; u.p0.set(u.p); u.q0.set(u.q); if (DW.cape) DW.cape.jump(u); });
  // remembers where everyone was one step ago
  S.remember = () => { for (const u of W.units) { if (!u.e) continue; u.p0.set(u.p); u.q0.set(u.q); for (const k of [0, 1]) Q.copy(u.w0[k], u.w1[k]); } for (const t of W.things) if (t.body) { if (!t.p0) { t.p0 = t.p.slice(); t.q0 = t.q.slice(); } else { V.copy(t.p0, t.p); Q.copy(t.q0, t.q); } } };
  on('tick', () => { for (const u of W.units) if (u.e && u.wrist) { Q.copy(u.w1[0], u.wrist[0]); Q.copy(u.w1[1], u.wrist[1]); } });

  const HIT = [1, 0.9, 0.8];
  S.update = (k, dt, rdt = dt) => { // k: how far between the last two steps; rdt: real seconds
    S.alpha = k; for (const u of S.units) {
      const e = u.e, s = u.s; if (!e || !u.bodies.length) continue; const { p, q, p0, q0 } = u; for (let i = 0; i < NB * 3; i++) s.p[i] = p0[i] + (p[i] - p0[i]) * k; for (let i = 0; i < NB * 4; i += 4) { const g = q0[i] * q[i] + q0[i + 1] * q[i + 1] + q0[i + 2] * q[i + 2] + q0[i + 3] * q[i + 3] < 0 ? -1 : 1; let a = q0[i] + (q[i] * g - q0[i]) * k, b = q0[i + 1] + (q[i + 1] * g - q0[i + 1]) * k, c = q0[i + 2] + (q[i + 2] * g - q0[i + 2]) * k, d = q0[i + 3] + (q[i + 3] * g - q0[i + 3]) * k; const l = 1 / Math.sqrt(a * a + b * b + c * c + d * d); s.q[i] = a * l; s.q[i + 1] = b * l; s.q[i + 2] = c * l; s.q[i + 3] = d * l; }
      s.scale = u.scaleK || null; for (const h of [0, 1]) Q.slerp(s.wrist[h], u.w0[h], u.w1[h], k);
      if (u.woundS !== u.woundV) { u.woundS = u.woundV; e.wounds = S.blood === false ? [] : u.wounds.map((w) => { const i = mainPart[w.b], o = ORG[i], pin = P[i].pin; return [o[0] + w.p[0] - pin[0], o[1] + w.p[1] - pin[1], o[2] + w.p[2] - pin[2], w.r]; }); let c = 0; for (let b = 1; b < NB; b++) if (!u.on[b]) c |= 1 << mainPart[b]; e.cut = c; }
      // states
      e.flash = Math.max(0, e.flash - Math.max(dt, rdt * 0.6) * 7); e.ice = u.stone > 0 ? -u.stone : damp(Math.max(0, e.ice), u.st.ice > 0 || (u.mode === 'frozen' && !u.cue) ? 1 : 0, 5, dt); if (u.st.burn > 0) u.charK = Math.min(0.75, (u.charK || 0) + dt * 0.12); e.char = u.charK || 0; const gh = u.hidden && !u.revealed ? 0.86 : 0; e.ghost = damp(e.ghost, gh, 6, dt); if (u.dead && u.fade > 0 && u.fade < 1.4) e.dissolve = clamp(1 - u.fade / 1.4, 0, 1); else if (u.vanish) e.dissolve = u.vanish;
      e.openR = damp(e.openR, u.dead ? (u.armed[0] ? 0 : 0.5) : 1 - u.grip[0], 11, dt); e.openL = damp(e.openL, u.dead ? (u.armed[1] || u.shield ? 0 : 0.5) : u.shield ? 0 : 1 - u.grip[1], 11, dt);
      const w = u.part; w[18 * 4] = 1; A.pose(e, s); const d = A.data, o = e.o; if (!u.armed[0] || (u.away && u.away[0])) d[o + 18 * 12 + 3] = 0; if ((!u.armed[1] && !u.shield) || (u.away && u.away[1])) d[o + 19 * 12 + 3] = 0; if (u.shield && (u.broken[DW.body.UAL] || u.broken[DW.body.LAL])) { /* the shield stays strapped to the arm */ }
    }
  };
})();
