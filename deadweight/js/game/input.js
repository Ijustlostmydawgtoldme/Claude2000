// Mouse, keyboard and fingers. Sends them to the camera, the army being placed, or the fighter you control.
'use strict';
(() => {
  const DW = globalThis.DW, { cam: C, place: P, hero: H, world: W, on, emit, clamp } = DW, { hypot, abs, max, min, sign } = Math;
  const N = (DW.input = { keys: {}, locked: false, mouse: [0, 0], over: false, stick: null, touch: false }), K = N.keys, game = () => DW.game; let el = null;
  const fx = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
  const editing = () => game().state === 'edit', playing = () => !!H.u && !game().paused && !C.scene;
  // the point on the ground under the pointer
  const under = (e) => { const [x, y] = fx(e), g = C.ground(x, y); return g && g.n[1] > 0.5 ? g.p : null; }, man = (e, wide) => { const [x, y] = fx(e); return C.pick(x, y, wide); };

  // ---- pointers ---- what: 'paint' | 'look' | 'erase' | 'none'
  const fingers = new Map(); let main = null, hold = 0, pinch = null, lastPaint = null;
  const dab = (e, first) => { if (P.erase) { const u = man(e, 1.3); if (u) P.take(u); return; } const p = under(e); if (!p) return; P.at = p; const d = DW.UNITS[P.card]; if (!d) return; const gap = 1.02 * (d.size || 1); if (!first && lastPaint && hypot(p[0] - lastPaint[0], p[2] - lastPaint[2]) < gap) return; if (P.put(P.card, p[0], p[2], !first)) lastPaint = p; };
  const start = (e, touch) => { main.what = 'paint'; lastPaint = null; P.begin(); dab(e, true); void touch; }, stop = () => { if (main && main.what === 'paint') { P.end(); } clearTimeout(hold); };
  const click = (e) => { // a short press without moving
    if (C.scene) { C.skip(); return; } const s = game().state; if (s === 'edit') { const u = man(e, N.touch ? 1.5 : 1); if (P.erase) { if (u) P.take(u); return; } if (u && !(P.card && !u.lay)) { P.pick(P.picked === u ? null : u); return; } if (P.card) { const p = under(e); if (p) { P.at = p; P.put(P.card, p[0], p[2]); } return; } P.pick(null); return; }
    if (s === 'fight' || s === 'over') { if (H.u) return; const u = man(e, N.touch ? 1.7 : 1.3); if (u) { C.follow(u, { auto: true }); emit('follow', u); } }
  };
  const down = (e) => {
    N.touch = e.pointerType === 'touch'; emit('wake'); if (e.target !== el) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
    if (C.scene) { main = { id: e.pointerId, what: 'none', moved: 0 }; return; }
    if (playing()) { if (N.touch) { touchHero(e); return; } if (!N.locked) { lock(); } if (e.button === 0) H.fire = true; else if (e.button === 2) H.guard = true; return; }
    if (fingers.size === 2) { if (main && main.what === 'paint') { P.end(); P.undo(); P.redo.pop(); } main = { what: 'two' }; clearTimeout(hold); const [a, b] = [...fingers.values()]; pinch = { d: hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (fingers.size > 2) return;
    main = { id: e.pointerId, button: e.button, what: '', moved: 0 }; if (editing() && e.button === 0 && !N.touch && (P.card || P.erase)) { const u = P.erase ? null : man(e, 1); if (!u) start(e); } else if (editing() && N.touch && (P.card || P.erase)) { const E = e; hold = setTimeout(() => { if (main && main.id === E.pointerId && main.what === '' && main.moved < 9) { const f = fingers.get(E.pointerId); start({ clientX: f.x, clientY: f.y }, true); emit('buzz'); } }, 260); }
  };
  const move = (e) => {
    if (e.pointerType !== 'touch') { N.mouse = [e.clientX, e.clientY]; N.over = e.target === el || N.locked; if (e.movementX || e.movementY) emit('wake'); } if (N.locked && playing()) { C.turn(e.movementX, e.movementY); return; } const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (f.hero) { heroMove(f, dx, dy); return; } if (playing() && !N.touch) { C.turn(dx, dy); return; } if (!main) return; if (main.what === 'two') { const l = [...fingers.values()]; if (l.length < 2) return; const d = hypot(l[0].x - l[1].x, l[0].y - l[1].y), x = (l[0].x + l[1].x) / 2, y = (l[0].y + l[1].y) / 2; if (C.mode === 'free') { C.pan(-(x - pinch.x) * 1.5, (y - pinch.y) * 1.5); C.zoom((d - pinch.d) * 0.035); } else C.zoom((d - pinch.d) * 0.02); pinch = { d, x, y }; return; }
    if (main.id !== e.pointerId) return; main.moved += abs(dx) + abs(dy); if (main.what === 'paint') { dab(e); return; } if (main.what === '' && main.moved > (N.touch ? 9 : 4)) { main.what = main.button === 1 ? 'pan' : 'look'; clearTimeout(hold); dir1(); } if (main.what === 'look') C.turn(dx * (N.touch ? 1.35 : 1), dy * (N.touch ? 1.35 : 1)); else if (main.what === 'pan') C.pan(-dx * 1.4, dy * 1.4);
  };
  const dir1 = () => { if (C.mode === 'director') { C.toFree(); emit('freed'); } };
  const up = (e) => {
    const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f && f.hero) { heroUp(f); return; } if (playing() && !N.touch) { if (e.button === 0) H.fire = false; else if (e.button === 2) H.guard = false; return; } H.fire = H.guard = false; if (!main) return; if (main.what === 'two') { if (!fingers.size) main = null; return; } if (main.id !== e.pointerId) return; const quick = main.moved < (N.touch ? 9 : 5); if (main.what === 'paint') stop(); else { clearTimeout(hold); if (quick && e.type === 'pointerup') { if (main.button === 2 && editing()) { const u = man(e, 1.2); if (u) P.take(u); else if (P.card) { P.card = null; emit('card', null); } } else if (main.button !== 1) click(e); } } main = null;
  };

  // ---- fingers while controlling a fighter ---- left side: where to go, right side: where to look
  const touchHero = (e) => { const f = fingers.get(e.pointerId); f.hero = e.clientX < innerWidth * 0.42 ? 'go' : 'look'; if (f.hero === 'go') { N.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; emit('stick', N.stick); } };
  const heroMove = (f, dx, dy) => { if (f.hero === 'look') { C.turn(dx * 1.5, dy * 1.5); return; } const s = N.stick; if (!s) return; const R = 58; let x = f.x - s.x, y = f.y - s.y; const l = hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } s.dx = x; s.dy = y; emit('stick', s); }, heroUp = (f) => { if (f.hero === 'go') { N.stick = null; emit('stick', null); } };

  // ---- the mouse disappears and steers the view ----
  const lock = () => { try { const p = el.requestPointerLock && el.requestPointerLock(); if (p && p.catch) p.catch(() => { N.nolock = true; }); } catch (e) { N.nolock = true; } }; N.lock = lock; N.unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };

  // ---- keys ----
  const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '');
  const key = (e) => {
    if (typing(e)) return; const c = e.code, s = game().state; if (e.ctrlKey || e.metaKey) { if (c === 'KeyZ' && s === 'edit') { e.preventDefault(); if (e.shiftKey) P.again(); else P.undo(); } if (c === 'KeyY' && s === 'edit') { e.preventDefault(); P.again(); } if (!(H.u && !e.metaKey)) return; } if (/^(Space|Arrow|Tab)/.test(c) && !(c === 'Tab' && document.querySelector('dialog[open]'))) { if (s !== 'title' || c === 'Space') { if (!document.querySelector('dialog[open]')) e.preventDefault(); } }
    if (c === 'Escape' && !document.querySelector('dialog[open]')) e.preventDefault(); if (e.repeat) return; emit('wake'); K[c] = true; if (C.scene && /^(Space|Escape|Enter)$/.test(c)) { C.skip(c === 'Escape'); K[c] = false; return; } if (DW.ui && DW.ui.key && DW.ui.key(c, e)) { K[c] = false; return; }
    if (playing()) { const n = /^Digit([1-6])$/.exec(c); if (n) H.want = +n[1] - 1; else if (c === 'KeyQ') H.want = 0; else if (c === 'KeyE') H.want = 1; else if (c === 'KeyR') H.want = 2; else if (c === 'KeyF') H.want = 3; else if (c === 'Space') H.hop = true; else if (c === 'Tab') H.next(); else if (c === 'KeyC') H.off(); return; }
    emit('key', c, e);
  };
  const poll = (dt) => { // once a picture
    const ax = (a, b, c, d) => (K[a] || K[c] ? 1 : 0) - (K[b] || K[d] ? 1 : 0), f = ax('KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'), r = ax('KeyD', 'KeyA', 'ArrowRight', 'ArrowLeft'), dlg = document.querySelector('dialog[open]'); if (H.u) { C.wish.f = C.wish.r = C.wish.u = 0; if (N.stick) { const k = 1 / 58; H.move[0] = N.stick.dx * k; H.move[1] = -N.stick.dy * k; H.run = hypot(N.stick.dx, N.stick.dy) > 50; } else { H.move[0] = dlg ? 0 : r; H.move[1] = dlg ? 0 : f; H.run = !!(K.ShiftLeft || K.ShiftRight); } if (!N.touch || !N.up) H.up = (K.Space ? 1 : 0) - (K.ControlLeft || K.KeyX ? 1 : 0); else H.up = N.up; } else { C.wish.f = dlg ? 0 : f; C.wish.r = dlg ? 0 : r; C.wish.u = dlg ? 0 : (K.KeyE || K.PageUp ? 1 : 0) - (K.KeyQ || K.PageDown ? 1 : 0); C.wish.fast = !!(K.ShiftLeft || K.ShiftRight); if ((f || r || C.wish.u) && C.mode === 'director' && !C.scene && !dlg && game().state !== 'title') dir1(); }
    if (editing() && !N.touch && N.over && !(main && main.what === 'look')) { const e = { clientX: N.mouse[0], clientY: N.mouse[1] }; P.at = P.card || P.erase ? under(e) : null; } else if (!main || main.what !== 'paint') P.at = null; void dt;
  }; N.poll = poll;
  N.reset = () => { for (const k in K) K[k] = false; fingers.clear(); main = null; N.stick = null; H.fire = H.guard = false; H.move[0] = H.move[1] = 0; };
  N.init = (canvas) => {
    el = canvas; addEventListener('pointerdown', down, { passive: false }); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('wheel', (e) => { e.preventDefault(); emit('wake'); const k = -sign(e.deltaY) * min(3, max(0.6, abs(e.deltaY) / 60)); if (C.mode === 'director') { dir1(); } C.zoom(k); }, { passive: false }); addEventListener('keydown', key); addEventListener('keyup', (e) => { K[e.code] = false; }); addEventListener('blur', N.reset);
    document.addEventListener('pointerlockchange', () => { const was = N.locked; N.locked = document.pointerLockElement === el; if (was && !N.locked) { H.fire = H.guard = false; if (H.u && game().state === 'fight') emit('unlocked'); } }); document.addEventListener('visibilitychange', () => { if (document.hidden) N.reset(); });
  };
  on('hero', (u) => { if (!u) N.unlock(); }); void clamp; void W;
})();
