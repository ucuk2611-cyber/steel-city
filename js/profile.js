/* Профиль игрока, магазин прокачки (6 апгрейдов) и хранение пользовательских карт. */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};
  var PROFILE_KEY = 'steelcity.profile.v3';
  var OLD_KEY = 'steelcity.profile.v2';

  var UPGRADE_DEFS = [
    { key: 'lives',    costs: [6, 12],   icon: 'life' },
    { key: 'arm',      costs: [8, 16],   icon: 'shield' },
    { key: 'speed',    costs: [7, 14],   icon: 'speed' },
    { key: 'skills',   costs: [10, 20],  icon: 'skills' },
    { key: 'starKeep', costs: [18],      icon: 'starKeep' },
    { key: 'ally',     costs: [16],      icon: 'ally' }
  ];

  var data = defaultProfile();

  function defaultProfile() {
    return {
      coins: 0,
      unlocked: 1,
      completed: {}, // { stageNum: stars (1..3) }
      bestScore: 0,
      endlessBest: 0,
      endlessBestWave: 1,
      upgrades: { lives: 0, arm: 0, speed: 0, skills: 0, starKeep: 0, ally: 0 },
      players: 1,
      lang: 'ru',
      musicOn: true,
      sfxOn: true,
      customMaps: [null, null, null, null, null, null]
    };
  }

  function applyRaw(raw) {
    if (!raw || typeof raw !== 'object') return false;
    var p = defaultProfile();
    if (typeof raw.coins === 'number' && isFinite(raw.coins)) p.coins = Math.max(0, Math.floor(raw.coins));
    var maxSt = BC.MAX_STAGE || 50;
    if (typeof raw.unlocked === 'number' && isFinite(raw.unlocked)) {
      p.unlocked = Math.min(maxSt, Math.max(1, Math.floor(raw.unlocked)));
    }
    if (raw.completed && typeof raw.completed === 'object') {
      Object.keys(raw.completed).forEach(function (k) {
        var v = raw.completed[k];
        p.completed[k] = typeof v === 'number' ? Math.max(1, Math.min(3, v | 0)) : v ? 3 : 0;
      });
    }
    p.bestScore = Math.max(0, Math.floor(raw.bestScore || 0));
    p.endlessBest = Math.max(0, Math.floor(raw.endlessBest || 0));
    p.endlessBestWave = Math.max(1, Math.floor(raw.endlessBestWave || 1));
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      UPGRADE_DEFS.forEach(function (def) {
        var v = Math.floor(raw.upgrades[def.key] || 0);
        p.upgrades[def.key] = Math.min(def.costs.length, Math.max(0, v));
      });
    }
    p.players = raw.players === 2 ? 2 : 1;
    p.lang = raw.lang === 'en' ? 'en' : 'ru';
    p.musicOn = raw.musicOn !== false;
    p.sfxOn = raw.sfxOn !== false;
    if (Array.isArray(raw.customMaps)) {
      for (var i = 0; i < 6; i++) p.customMaps[i] = raw.customMaps[i] || null;
    }
    data = p;
    return true;
  }

  function load() {
    data = defaultProfile();
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (raw && applyRaw(JSON.parse(raw))) return data;
      // Мягкая миграция из v2
      var old = localStorage.getItem(OLD_KEY);
      if (old && applyRaw(JSON.parse(old))) {
        save();
        return data;
      }
    } catch (e) {}
    return data;
  }

  function save() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function get() {
    return data;
  }

  function upgradeCost(i) {
    var def = UPGRADE_DEFS[i];
    if (!def) return null;
    var lvl = data.upgrades[def.key] || 0;
    if (lvl >= def.costs.length) return null;
    return def.costs[lvl];
  }

  function buyUpgrade(i) {
    var def = UPGRADE_DEFS[i];
    if (!def) return false;
    var lvl = data.upgrades[def.key] || 0;
    if (lvl >= def.costs.length) return false;
    var cost = def.costs[lvl];
    if (data.coins < cost) return false;
    data.coins -= cost;
    data.upgrades[def.key] = lvl + 1;
    save();
    return true;
  }

  function maxCharges() {
    return (data.upgrades.skills || 0) >= 2 ? 2 : 1;
  }

  function skillDurationMult() {
    return 1 + (data.upgrades.skills || 0) * 0.25;
  }

  function speedMult() {
    return 1 + (data.upgrades.speed || 0) * 0.10;
  }

  function bulletSpeedMult() {
    return 1 + (data.upgrades.speed || 0) * 0.12;
  }

  function saveCustomMap(slot, mapObj) {
    if (slot < 0 || slot >= 6) return;
    data.customMaps[slot] = mapObj;
    save();
  }

  function loadCustomMap(slot) {
    return (data.customMaps && data.customMaps[slot]) || null;
  }

  BC.profile = {
    DEFS: UPGRADE_DEFS,
    load: load,
    save: save,
    get: get,
    upgradeCost: upgradeCost,
    buyUpgrade: buyUpgrade,
    maxCharges: maxCharges,
    skillDurationMult: skillDurationMult,
    speedMult: speedMult,
    bulletSpeedMult: bulletSpeedMult,
    saveCustomMap: saveCustomMap,
    loadCustomMap: loadCustomMap
  };
})(window);
