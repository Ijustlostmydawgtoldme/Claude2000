// Quality tiers, device detection and saved progress.
'use strict';
(() => {
  const HY = window.HY;
  const coarse = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  HY.touch = coarse && !matchMedia('(any-pointer: fine)').matches;
  HY.isTouch = coarse;

  const TIERS = {
    // phones
    low: { name: 'low', maxPix: 0.95e6, pbr: false, hq: false, pr: 1.0, prMin: 0.6, msaa: 0, shadows: false, shadowSize: 0, bloom: 3, bloomDiv: 4, tex: 256, detail: 256, lodBias: 1, instCaps: [10, 60], parts: 700, debris: 90, enemies: 11, traffic: 5, dragLights: 0, far: 900, fog: 0.0027, near0: 9, skyHQ: false, embers: 90, signs: 1024 },
    medium: { name: 'medium', maxPix: 1.8e6, pbr: false, hq: true, pr: 1.35, prMin: 0.7, msaa: 0, shadows: true, shadowSize: 1024, bloom: 4, bloomDiv: 2, tex: 256, detail: 512, lodBias: 1, instCaps: [14, 80], parts: 1300, debris: 160, enemies: 16, traffic: 8, dragLights: 2, far: 1300, fog: 0.0020, near0: 13, skyHQ: false, embers: 160, signs: 1024 },
    high: { name: 'high', maxPix: 3.7e6, pbr: true, hq: true, pr: 1.5, prMin: 0.65, msaa: 4, shadows: true, shadowSize: 2048, bloom: 5, bloomDiv: 2, tex: 512, detail: 512, lodBias: 0, instCaps: [18, 90], parts: 2600, debris: 300, enemies: 24, traffic: 13, dragLights: 4, far: 1900, fog: 0.00155, near0: 16, skyHQ: true, embers: 320, signs: 2048 },
    ultra: { name: 'ultra', maxPix: 8.4e6, pbr: true, hq: true, pr: 2, prMin: 0.8, msaa: 4, shadows: true, shadowSize: 4096, bloom: 6, bloomDiv: 2, tex: 512, detail: 512, lodBias: 0, instCaps: [30, 110], parts: 4000, debris: 420, enemies: 34, traffic: 18, dragLights: 6, far: 2200, fog: 0.00135, near0: 26, skyHQ: true, embers: 500, signs: 2048 },
  };
  HY.TIERS = TIERS;

  // How nasty the town is. The player picks one and it never changes on its own.
  // dmg/carDmg/fall: hurt less or more. cap: how many skeletons. close: how many come looking for you at once, near: how many may be angry around you.
  // melee/shoot: attackers at the same time. aim/slow/rest: gunner spread, reaction time and pauses. cars: 0 polite, 1 brake for you, 2 hunt you.
  // mix: share of brutes, bombers, bangers and gunners. regen: [seconds without a hit, up to this health, per second].
  HY.LEVELS = {
    chill: { name: 'CHILL', line: 'Few enemies, terrible aim, polite drivers. For your first day as a skeleton.', dmg: 0.3, carDmg: 0.3, fall: 0.4, knock: 0.45, grace: 1.6, cap: 0.42, close: 1, near: 3, melee: 1, shoot: 1, aim: 2.6, slow: 2, rest: 2.3, wait: 2.6, aggro: 0.3, sight: 0.55, hp: 0.75, boss: 0.6, cars: 0, mix: [0.008, 0.03, 0.15, 0.08], heat: 0.45, lose: 0.55, cops: 1, regen: [2.5, 100, 14], fee: 0, waves: 0.6, front: 2 },
    normal: { name: 'NORMAL', line: 'A fair fight, if you can call it that.', dmg: 0.65, carDmg: 0.65, fall: 0.8, knock: 0.8, grace: 0.8, cap: 0.75, close: 3, near: 7, melee: 2, shoot: 2, aim: 1.6, slow: 1.3, rest: 1.35, wait: 1.3, aggro: 0.7, sight: 0.85, hp: 1, boss: 0.85, cars: 1, mix: [0.03, 0.09, 0.24, 0.16], heat: 0.8, lose: 0.85, cops: 3, regen: [4, 70, 10], fee: 0.5, waves: 1, front: 1 },
    hell: { name: 'HELL', line: 'Everyone wants your bones. All of them. At once.', dmg: 1.1, carDmg: 1, fall: 1, knock: 1, grace: 0.3, cap: 1.15, close: 5, near: 99, melee: 4, shoot: 5, aim: 1, slow: 1, rest: 1, wait: 0.8, aggro: 0.95, sight: 1.15, hp: 1.15, boss: 1.1, cars: 2, mix: [0.055, 0.16, 0.28, 0.27], heat: 1.15, lose: 1.1, cops: 4, regen: [6, 40, 7], fee: 1, waves: 1.25, front: 0 },
  };
  Object.defineProperty(HY, 'LV', { get: () => (HY.might.on && HY.might.LV) || HY.LEVELS[HY.save.opt.level] || HY.LEVELS.normal }); // down in Hell it is always Hell, whatever you picked

  const KEY = 'hell-yeah-save-v1';
  const fresh = () => ({
    v: 1, money: 500, done: {}, unlocked: { snap: false, dragon: true, jetpack: true }, weapons: { fists: 1, sword: 1 }, ammo: { shotgun: 0, rifle: 0, minigun: 0, launcher: 0, grenade: 3, fireworkGun: 0, champagne: 0 },
    look: { bone: 'classic', hat: 'none', fit: 'none', owned: ['classic', 'none'], trophies: {} }, bosses: {}, might: { seen: 0, at: 0, best: 0, wins: 0, gifts: {} }, hellfire: 'blue', femurs: [], stats: { kills: 0, best: 0, flips: 0, fling: 0, busted: 0, boned: 0, snaps: 0, time: 0 }, nye: {}, armor: 0, tips: {}, shakes: [],
    opt: { level: '', tier: 'auto', music: 0.7, sfx: 0.9, sens: 1, invert: false, shake: 1, flash: true, assist: true },
  });
  const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; return a; };
  let save = fresh(), kept = null; // kept: the real progress, set aside while the sandbox plays with a copy
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) save = merge(fresh(), s); } catch (e) { /* private mode: play without saving */ }
  // when a new version of the published page loads itself, carry the running game's progress across
  const hot = window.claude && window.claude.hot; try { if (hot && hot.data && hot.data.save && hot.data.save.v === 1) save = merge(fresh(), hot.data.save); if (hot && hot.snapshot) hot.snapshot(() => ({ save: kept || HY.save })); } catch (e) { /* not running on claude.ai */ }
  HY.save = save;
  let timer = 0;
  HY.store = () => { clearTimeout(timer); timer = setTimeout(() => { if (kept) kept.opt = { ...HY.save.opt, level: kept.opt.level }; try { localStorage.setItem(KEY, JSON.stringify(kept || HY.save)); } catch (e) { /* storage blocked */ } }, 400); };
  // true: from now on only a copy changes. false: throw the copy away, everything is as it was (settings like the volume stay)
  HY.isolate = (on) => { if (on === !!kept) return; if (on) { kept = JSON.parse(JSON.stringify(HY.save)); return; } const back = kept, opt = { ...HY.save.opt, level: kept.opt.level }; kept = null; for (const k in HY.save) delete HY.save[k]; Object.assign(HY.save, back, { opt }); HY.store(); };
  HY.resetSave = () => { const o = HY.save.opt; for (const k in HY.save) delete HY.save[k]; Object.assign(HY.save, fresh(), { opt: o }); HY.store(); };

  // the graphics chip's name says more than anything else about how fast this machine is
  const gpuName = (g) => { try { const e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch (e) { return ''; } };
  const guess = (g, ua, cores, mem, phone) => {
    if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(g)) return 'low';
    if (phone || /iPhone|iPad|Android/i.test(ua)) { const ios = /(?:iPhone|iPad).*? OS (\d+)_/.exec(ua) || (/Macintosh/.test(ua) ? [0, 17] : null); return (ios ? +ios[1] >= 16 : cores >= 6 && mem >= 6) ? 'medium' : 'low'; }
    if (/nvidia|geforce|quadro|\b[rg]tx\b|radeon (rx|pro)|\barc\b/i.test(g)) return 'high';
    if (/intel|radeon|amd|mali|adreno|powervr/i.test(g)) return 'medium'; // built into the processor
    return cores >= 4 && mem >= 4 ? 'high' : 'medium';
  };
  HY.guessTier = guess;
  HY.pickTier = (gl) => { // gl: the game's own context, so no second one is ever opened
    const t = save.opt.tier; if (TIERS[t]) return { ...TIERS[t] }; const g = (HY.gpu = gpuName(gl)), a = save.auto;
    return { ...TIERS[a && a.gpu === g && TIERS[a.tier] ? a.tier : guess(g, navigator.userAgent, navigator.hardwareConcurrency || 4, navigator.deviceMemory || 8, HY.touch)] };
  };
})();
