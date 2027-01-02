// Start.
'use strict';
(() => {
  const VI = window.VI, S = VI.save, cv = document.getElementById('game');
  VI.boot(cv); VI.page.calm = !!S.opt.calm; VI.go('title'); cv.focus();
  // leaving in the middle of the fight: he notices
  addEventListener('pagehide', () => { if (VI.sceneName === 'fight' && !VI.testing) S.left = 1; VI.store(); });
  let t = 0; addEventListener('pointermove', () => { t = Date.now(); cv.className = 'point'; }, { passive: true }); setInterval(() => { if (Date.now() - t > 2200) cv.className = 'hide'; }, 800);
  if (VI.onReady) VI.onReady();
})();
