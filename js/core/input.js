// Keyboard + mouse and touch, turned into the same set of actions.
'use strict';
(() => {
  const HY = window.HY, { clamp } = HY;
  const I = (HY.input = { mx: 0, my: 0, dx: 0, dy: 0, hold: {}, hit: {}, wheel: 0, slot: 0, locked: false, enabled: false, lastLook: 0, lastTouch: HY.isTouch && HY.touch });
  const KEYS = { ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyQ: 'shout', KeyX: 'snap', KeyF: 'enter', Enter: 'enter', KeyE: 'use', KeyG: 'grenade', KeyB: 'emote', KeyT: 'yum', KeyY: 'yum', KeyV: 'dragon', KeyH: 'hell', KeyR: 'radio', KeyM: 'map', KeyC: 'crouch', KeyO: 'omni', KeyZ: 'grip', KeyN: 'again', KeyJ: 'tele', KeyK: 'obey', KeyU: 'turn', KeyL: 'moon', KeyI: 'ghost' }; // never Ctrl: Ctrl+W closes the tab
  const down = {}, press = (a) => { if (!I.hold[a]) I.hit[a] = true; I.hold[a] = true; }, release = (a) => { I.hold[a] = false; };
  I.press = press; I.release = release; I.down = down;
  const typing = (e) => e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range';

  addEventListener('keydown', (e) => {
    if (typing(e)) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) HY.emit('pausekey'); return; }
    if (!I.enabled) { if (!e.repeat) HY.emit('uikey', e.code); return; }
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote'].includes(e.code) || (e.ctrlKey && 'SDWR'.includes(e.key.toUpperCase()))) e.preventDefault();
    down[e.code] = true; I.lastTouch = false; if (KEYS[e.code] && !e.repeat) press(KEYS[e.code]); if (/^Digit[0-9]$/.test(e.code) && !e.repeat) { I.slot = +e.code[5] || 10; } if (e.code === 'Minus') I.slot = 11; if (e.code === 'Equal') I.slot = 12;
  });
  addEventListener('keyup', (e) => { down[e.code] = false; if (KEYS[e.code]) release(KEYS[e.code]); });
  addEventListener('blur', () => I.clear());
  I.clear = () => { for (const k in down) down[k] = false; for (const k in I.hold) I.hold[k] = false; I.hit = {}; stick.id = -1; look.id = -1; I.sx = I.sy = 0; I.mx = I.my = 0; HY.emit('stick', 0, 0, false); };

  // ---- mouse ----
  let canvas = null, denied = 0, ever = false, tries = 0, viaPromise = false, own = false;
  I.attach = (c) => {
    canvas = c;
    c.addEventListener('mousedown', (e) => { if (!I.enabled || I.lastTouch) return; if (!I.locked && (ever || denied < 3)) I.lock(); if (e.button === 0 && (I.locked || denied >= 3 || I.freeLook)) press('fire'); if (e.button === 2) press('aim'); if (e.button === 1) { press('shout'); e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) release('fire'); if (e.button === 2) release('aim'); if (e.button === 1) release('shout'); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (!I.enabled || I.lastTouch) return; if (I.locked || I.freeLook) { const m = 160; I.dx += clamp(e.movementX || 0, -m, m); I.dy += clamp(e.movementY || 0, -m, m); I.lastLook = performance.now(); I.cx = e.clientX; } });
    addEventListener('wheel', (e) => { if (I.enabled) I.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = I.locked, mine = own; own = false; I.locked = document.pointerLockElement === canvas; if (I.locked) { denied = 0; ever = true; I.freeLook = false; } else if (was && I.enabled) { if (mine) I.lock(); else HY.emit('lostlock'); } }); // a menu let go of the mouse and play already goes on: take it back, do not pause
    document.addEventListener('pointerlockerror', () => { if (!viaPromise) refused(); });
    // ---- touch ----
    const T = document.getElementById('touch');
    T.addEventListener('touchstart', (e) => { if (!I.enabled) return; I.lastTouch = true; for (const t of e.changedTouches) { if (t.target.closest && t.target.closest('[data-act]')) continue; if (t.clientX < innerWidth * 0.45 && stick.id < 0) { stick.id = t.identifier; stick.x = t.clientX; stick.y = t.clientY; I.sx = I.sy = 0; HY.emit('stick', stick.x, stick.y, true, 0, 0); } else if (look.id < 0) { look.id = t.identifier; look.x = t.clientX; look.y = t.clientY; } } e.preventDefault(); }, { passive: false });
    T.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { const R = Math.min(64, innerWidth * 0.14); let x = t.clientX - stick.x, y = t.clientY - stick.y; const d = Math.hypot(x, y); if (d > R) { stick.x += x * (1 - R / d) * 0.35; stick.y += y * (1 - R / d) * 0.35; x *= R / d; y *= R / d; } I.sx = x / R; I.sy = -y / R; HY.emit('stick', stick.x, stick.y, true, x, y); } else if (t.identifier === look.id) { const k = 2.3; I.dx += (t.clientX - look.x) * k; I.dy += (t.clientY - look.y) * k; look.x = t.clientX; look.y = t.clientY; I.lastLook = performance.now(); } } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = -1; I.sx = I.sy = 0; HY.emit('stick', 0, 0, false); } if (t.identifier === look.id) look.id = -1; } };
    T.addEventListener('touchend', end); T.addEventListener('touchcancel', end);
    // on-screen buttons; the fire button doubles as a look pad so you can aim while shooting
    for (const b of T.querySelectorAll('[data-act]')) {
      const a = b.dataset.act; let id = -1, lx = 0, ly = 0;
      b.addEventListener('touchstart', (e) => { if (!I.enabled && a !== 'pause') return; const t = e.changedTouches[0]; id = t.identifier; lx = t.clientX; ly = t.clientY; I.lastTouch = true; b.classList.add('on'); if (a === 'pause') HY.emit('pausekey'); else press(a); e.preventDefault(); e.stopPropagation(); }, { passive: false });
      b.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === id && (a === 'fire' || a === 'jump')) { I.dx += (t.clientX - lx) * 1.9; I.dy += (t.clientY - ly) * 1.9; lx = t.clientX; ly = t.clientY; I.lastLook = performance.now(); } e.preventDefault(); e.stopPropagation(); }, { passive: false });
      const up = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = -1; b.classList.remove('on'); release(a); } e.stopPropagation(); }; b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
    }
  };
  // Browsers refuse to recapture the mouse for about a second after Esc, so keep asking for a moment. Until it works
  // (or for good, where capture is not allowed at all) plain mouse movement turns the camera.
  const refused = () => { I.freeLook = true; if (!ever) { denied++; return; } if (tries++ < 8) setTimeout(() => { if (I.enabled && !I.locked && !I.lastTouch) ask(); }, 300); };
  const ask = () => { try { const p = canvas.requestPointerLock(); viaPromise = !!(p && p.catch); if (viaPromise) p.catch(refused); } catch (e) { refused(); } };
  I.lock = () => { if (I.lastTouch || !canvas.requestPointerLock) return; tries = 0; ask(); };
  I.unlock = () => { if (document.pointerLockElement) { own = true; document.exitPointerLock(); } };
  const stick = { id: -1, x: 0, y: 0 }, look = { id: -1, x: 0, y: 0 };

  I.begin = (dt) => {
    let x = (down.KeyD || down.ArrowRight ? 1 : 0) - (down.KeyA || down.ArrowLeft ? 1 : 0), y = (down.KeyW || down.ArrowUp ? 1 : 0) - (down.KeyS || down.ArrowDown ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (I.lastTouch) { x = I.sx || 0; y = I.sy || 0; const m = Math.hypot(x, y); if (m < 0.14) x = y = 0; I.hold.sprint = I.vehicle ? I.hold.sprint : m > 0.93; }
    // no pointer lock (sandboxed frame): keep turning while the cursor rests on the edge
    if (I.freeLook && !I.locked && !I.lastTouch && I.cx !== undefined) { const w = innerWidth; if (I.cx < 24) I.dx -= 900 * dt; else if (I.cx > w - 24) I.dx += 900 * dt; }
    I.mx = x; I.my = y;
  };
  I.end = () => { I.hit = {}; I.dx = I.dy = 0; I.wheel = 0; I.slot = 0; };
})();
