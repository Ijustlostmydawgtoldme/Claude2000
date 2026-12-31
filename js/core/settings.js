// Quality tiers, device detection and saved progress.
'use strict';
(() => {
  const HY = window.HY;
  const coarse = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  HY.touch = coarse && !matchMedia('(any-pointer: fine)').matches;
  HY.isTouch = coarse;

  const TIERS = {
    // phones
    low: { name: 'low', pbr: false, hq: false, pr: 1.0, prMin: 0.6, msaa: 0, shadows: false, shadowSize: 0, bloom: 3, bloomDiv: 4, tex: 256, detail: 256, lodBias: 1, instCaps: [10, 60], parts: 700, debris: 90, enemies: 11, traffic: 5, dragLights: 0, far: 900, fog: 0.0027, near0: 9, skyHQ: false, embers: 90, signs: 1024 },
    medium: { name: 'medium', pbr: false, hq: true, pr: 1.35, prMin: 0.7, msaa: 0, shadows: true, shadowSize: 1024, bloom: 4, bloomDiv: 2, tex: 256, detail: 512, lodBias: 1, instCaps: [14, 80], parts: 1300, debris: 160, enemies: 16, traffic: 8, dragLights: 2, far: 1300, fog: 0.0020, near0: 13, skyHQ: false, embers: 160, signs: 1024 },
    high: { name: 'high', pbr: true, hq: true, pr: 1.5, prMin: 0.65, msaa: 4, shadows: true, shadowSize: 2048, bloom: 5, bloomDiv: 2, tex: 512, detail: 512, lodBias: 0, instCaps: [18, 90], parts: 2600, debris: 300, enemies: 24, traffic: 13, dragLights: 4, far: 1900, fog: 0.00155, near0: 16, skyHQ: true, embers: 320, signs: 2048 },
    ultra: { name: 'ultra', pbr: true, hq: true, pr: 2, prMin: 0.8, msaa: 4, shadows: true, shadowSize: 4096, bloom: 6, bloomDiv: 2, tex: 512, detail: 512, lodBias: 0, instCaps: [30, 110], parts: 4000, debris: 420, enemies: 34, traffic: 18, dragLights: 6, far: 2200, fog: 0.00135, near0: 26, skyHQ: true, embers: 500, signs: 2048 },
  };
  HY.TIERS = TIERS;

  const KEY = 'hell-yeah-save-v1';
  const fresh = () => ({
    v: 1, money: 500, done: {}, unlocked: { snap: false, dragon: true, jetpack: true }, weapons: { fists: 1, sword: 1 }, ammo: { shotgun: 0, rifle: 0, minigun: 0, launcher: 0, grenade: 3, fireworkGun: 0, champagne: 0 },
    look: { bone: 'classic', hat: 'none', owned: ['classic', 'none'] }, femurs: [], stats: { kills: 0, best: 0, flips: 0, fling: 0, busted: 0, boned: 0, snaps: 0, time: 0 }, nye: {}, armor: 0, tips: {},
    opt: { tier: 'auto', music: 0.7, sfx: 0.9, sens: 1, invert: false, shake: 1, flash: true, assist: true },
  });
  const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; return a; };
  let save = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) save = merge(fresh(), s); } catch (e) { /* private mode: play without saving */ }
  // when a new version of the published page loads itself, carry the running game's progress across
  const hot = window.claude && window.claude.hot; try { if (hot && hot.data && hot.data.save && hot.data.save.v === 1) save = merge(fresh(), hot.data.save); if (hot && hot.snapshot) hot.snapshot(() => ({ save: HY.save })); } catch (e) { /* not running on claude.ai */ }
  HY.save = save;
  let timer = 0;
  HY.store = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(HY.save)); } catch (e) { /* storage blocked */ } }, 400); };
  HY.resetSave = () => { const o = HY.save.opt; for (const k in HY.save) delete HY.save[k]; Object.assign(HY.save, fresh(), { opt: o }); HY.store(); };

  HY.pickTier = () => {
    const t = save.opt.tier; if (TIERS[t]) return TIERS[t];
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    if (HY.touch || /iPhone|iPad|Android/i.test(navigator.userAgent)) return cores >= 6 && mem >= 6 ? TIERS.medium : TIERS.low;
    return cores >= 8 && mem >= 8 ? TIERS.high : cores >= 4 ? TIERS.high : TIERS.medium;
  };
})();
