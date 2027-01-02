// Saving, controls, coroutines and the main loop.
'use strict';
(() => {
  const VI = window.VI, U = VI.u, { hypot, min, max, abs } = Math;

  // ---- what he remembers about you (this browser only) ----
  const KEY = 'void-incident.v1', DEF = () => ({ deaths: 0, runs: 0, evo: {}, cause: {}, met: {}, ends: {}, tips: {}, last: null, cp: null, seen: 0, left: 0, far: 0, seenIntro: 0, lastEvo: 0, time: 0, hits: 0, opt: { mus: 0.8, sfx: 0.9, calm: null } });
  const S = (VI.save = DEF()); try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in S) if (d[k] !== undefined) S[k] = typeof S[k] === 'object' && S[k] && d[k] ? { ...S[k], ...d[k] } : d[k]; } catch (e) { /* private window: he forgets you when you leave */ }
  if (!S.tips.cp) { S.tips.cp = 1; if (!S.cp && S.far > 1 && !Object.keys(S.ends).length) S.cp = { p: S.far }; } // whoever got further before there were save points starts there
  VI.store = () => { try { S.seen = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* fine */ } };
  VI.forget = () => { const o = S.opt; Object.assign(S, DEF()); S.opt = o; VI.store(); };

  // ---- controls ----
  const IN = (VI.input = { ax: 0, ay: 0, focus: false, ok: false, no: false, up: false, down: false, left: false, right: false, pause: false, hold: {}, taps: [], drag: null, any: false });
  const MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyZ: 'ok', KeyY: 'ok', Enter: 'ok', Space: 'ok', KeyX: 'no', ShiftLeft: 'no', ShiftRight: 'no', Escape: 'pause', KeyP: 'pause', Backspace: 'no' };
  const edge = {}, keys = {}; VI.touch = false; try { VI.touch = matchMedia('(pointer: coarse)').matches; } catch (e) { /* fine */ }
  addEventListener('keydown', (e) => { const k = MAP[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (VI.touch) { VI.touch = false; VI.page.size && VI.page.size(); } if (!e.repeat) { edge[k] = true; edge.any = true; } keys[e.code] = k; });
  addEventListener('keyup', (e) => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; IN.drag = null; });
  const taps = []; let moved = 0;
  const pt = (e) => VI.page.toStage(e.clientX, e.clientY);
  IN.bind = (el) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse' && !VI.touch) { VI.touch = true; VI.page.size(); } const p = pt(e); IN.px = p[0]; IN.py = p[1]; if (!IN.drag) { IN.drag = { id: e.pointerId, x: p[0], y: p[1], ox: p[0], oy: p[1], dx: 0, dy: 0, t: performance.now(), mouse: e.pointerType === 'mouse' }; moved = 0; } edge.any = true; try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    el.addEventListener('pointermove', (e) => { const p = pt(e); IN.px = p[0]; IN.py = p[1]; IN.mouseT = performance.now(); const d = IN.drag; if (!d || d.id !== e.pointerId) return; const mx = p[0] - d.x, my = p[1] - d.y; moved += abs(mx) + abs(my); d.dx += mx * 1.25; d.dy += my * 1.25; d.x = p[0]; d.y = p[1]; });
    const up = (e) => { const d = IN.drag; if (!d || d.id !== e.pointerId) return; if (moved < 14 && performance.now() - d.t < 450) taps.push({ x: d.x, y: d.y }); if (moved > 26 && performance.now() - d.t < 400) { const X = d.x - d.ox, Y = d.y - d.oy; edge[abs(X) > abs(Y) ? (X > 0 ? 'sright' : 'sleft') : Y > 0 ? 'sdown' : 'sup'] = true; } IN.drag = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => (IN.drag = null)); el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  // called once per simulation step; "first" = first step of a frame, the only one that sees new presses
  IN.read = (first) => {
    const h = (IN.hold = {}); for (const c in keys) h[keys[c]] = true; if (VI.bot) VI.bot(IN, h); let x = (h.right ? 1 : 0) - (h.left ? 1 : 0), y = (h.down ? 1 : 0) - (h.up ? 1 : 0); const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } IN.ax = x; IN.ay = y; IN.focus = !!h.no;
    for (const k of ['ok', 'no', 'up', 'down', 'left', 'right', 'pause', 'any', 'sup', 'sdown', 'sleft', 'sright']) IN[k] = first ? !!edge[k] : false; IN.taps = first ? taps.splice(0) : []; if (first) for (const k in edge) delete edge[k];
  };
  IN.press = (k) => { edge[k] = true; edge.any = true; };
  IN.tapIn = (x, y, w, h) => { for (const t of IN.taps) if (t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h) return true; return false; };

  // ---- coroutines: "yield 0.5" waits, "yield () => test" waits until true, "yield other()" runs another one first ----
  class Co {
    constructor(g, tag) { this.g = g; this.tag = tag; this.w = 0; this.fn = null; this.sub = null; this.done = false; this.ret = undefined; }
    kill() { this.done = true; }
    step(dt) {
      let b = dt; for (let i = 0; i < 200; i++) {
        if (this.done) return true; if (this.sub) { if (!this.sub.step(b)) return false; b = this.sub.over || 0; this.back = this.sub.ret; this.sub = null; } else if (this.fn) { if (!this.fn()) return false; this.fn = null; b = 0; } else if (this.w > 0) { this.w -= b; if (this.w > 1e-9) return false; b = -this.w; this.w = 0; }
        const r = this.g.next(this.back); this.back = undefined; if (r.done) { this.done = true; this.ret = r.value; this.over = b; return true; } const v = r.value; if (v === undefined || v === null) { this.w = 1e-6; return false; } if (typeof v === 'number') this.w = v; else if (typeof v === 'function') this.fn = v; else if (v instanceof Co) this.fn = () => v.done; else if (v.next) this.sub = new Co(v);
      } return false;
    }
  }
  VI.Co = Co;

  // ---- scenes and loop ----
  const scenes = (VI.scenes = {}); let cur = null, acc = 0, last = 0, drawn = 0; const STEP = 1 / 120; VI.STEP = STEP;
  VI.go = (name, a) => { if (cur && cur.leave) cur.leave(); cur = scenes[name]; VI.sceneName = name; VI.halt = false; IN.taps = []; for (const k in edge) delete edge[k]; if (cur.enter) cur.enter(a); };
  VI.advance = (dt, first = true) => { IN.read(first); if (!VI.halt) { VI.ink.tick(dt); VI.cam.step(dt); } cur.step(dt); };
  VI.render = () => { if (VI.halt) return; const c = VI.page.begin(); cur.draw(c); VI.page.end(); };
  const frame = (ts) => {
    requestAnimationFrame(frame); if (VI.testing === 'manual' || !cur) { last = ts; return; } const P = VI.page, ms = ts - last; last = ts; P.watch(ms); P.mend(); if (P.note > 0) P.note -= ms / 1000;
    // hold: the picture just broke or came back, the fight waits for a moment
    if (P.hold > 0) { P.hold -= min(0.1, ms / 1000); acc = 0; } else { acc += min(0.1, ms / 1000); let first = true; while (acc >= STEP) { acc -= STEP; VI.advance(STEP, first); first = false; } }
    if (ts - drawn > 9 || ts < drawn) { drawn = ts; VI.render(); } /* a 144 Hz screen does not need 144 pictures */ if (VI.mus) VI.mus.step(ms / 1000);
  };
  VI.boot = (canvas) => { VI.page.init(canvas); VI.stains.init(); IN.bind(canvas); requestAnimationFrame((t) => { last = t; frame(t); }); };
})();
