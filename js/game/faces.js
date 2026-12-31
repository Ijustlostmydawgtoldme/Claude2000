// The ten faces of Johnny Marrow, canny (1) to uncanny (10).
'use strict';
(() => {
  const HY = window.HY, img = new Image(); img.src = 'assets/img/uncanny.webp';
  HY.faces = { img, names: ['', 'CANNY', 'FINE. PROBABLY.', 'HMM', 'UNSETTLING', 'UNCANNY', 'VERY UNCANNY', 'PLEASE STOP', 'NO', 'THE LIGHTS WENT OUT', 'HE HAS SKIN'], draw(g, p, w, h) { if (!img.complete || !img.naturalWidth) return false; const c = img.naturalWidth / 5, i = Math.max(1, Math.min(10, p)) - 1; g.drawImage(img, (i % 5) * c, Math.floor(i / 5) * c, c, c, 0, 0, w, h); return true; } };
})();
