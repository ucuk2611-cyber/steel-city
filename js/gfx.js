/* Пиксельная графика 3.0:
   - 4 визуальных уровня танков игроков (0★..3★, на 3★ двойной ствол!)
   - Новые враги: sniper, sapper, heavy, miniboss и 32x32 Босс-Дредноут
   - 5 биомов (city, river, ice, factory, citadel), титан, взрывные бочки, спавн-пады
   - Многокадровые пиксельные взрывы, копоть, турель, иконки перков и апгрейдов */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};

  var THEMES = {
    city:    { bg: '#070a11', bg2: '#090e17', grid: 'rgba(80,130,200,0.045)', brick: '#a9522b', brickHi: '#cf7c4e', brickLo: '#6b2c12', tree: ['#1a4d22','#22602b','#2b7534','#153f1b'], treeHi: '#57a45f' },
    river:   { bg: '#060c14', bg2: '#08111c', grid: 'rgba(70,160,220,0.05)',  brick: '#b2623a', brickHi: '#d98e62', brickLo: '#6e361b', tree: ['#154a2b','#1d5e37','#257343','#103c22'], treeHi: '#5db87a' },
    ice:     { bg: '#09111c', bg2: '#0d1726', grid: 'rgba(150,220,255,0.06)', brick: '#8d6562', brickHi: '#c8d9e6', brickLo: '#533938', tree: ['#1f4d4f','#275d60','#9ccad9','#183d40'], treeHi: '#dff6ff' },
    factory: { bg: '#0b0a0c', bg2: '#110f12', grid: 'rgba(240,170,70,0.045)', brick: '#8f462d', brickHi: '#bd6a42', brickLo: '#522214', tree: ['#2e4722','#3a572a','#486934','#223618'], treeHi: '#8bb85a' },
    citadel: { bg: '#0d0609', bg2: '#14090e', grid: 'rgba(255,80,80,0.055)',  brick: '#8c312b', brickHi: '#ba5047', brickLo: '#4f1613', tree: ['#2d2f24','#3a3d2d','#4c4f38','#1f2118'], treeHi: '#8c9460' }
  };

  var TANK_COLORS = {
    // НАШИ танки: максимально яркие, контрастные (P1 ярко-золотой, P2 ярко-изумрудный, Союзник ярко-голубой)
    player:   { body: '#ffe02e', light: '#fff9a6', dark: '#a67600', tread: '#75663a', treadDark: '#362e16', barrel: '#fff8c4', barrelLight: '#ffffff', trim: '#ffffff' },
    player2:  { body: '#2ee86c', light: '#a8ffc4', dark: '#0e7832', tread: '#3b6e4c', treadDark: '#163320', barrel: '#d8ffe4', barrelLight: '#ffffff', trim: '#ffffff' },
    ally:     { body: '#29c7ff', light: '#c2f2ff', dark: '#0e628f', tread: '#3b6478', treadDark: '#172e3b', barrel: '#e0f8ff', barrelLight: '#ffffff', trim: '#ffffff' },
    // ВРАГИ: единая холодная серо-стальная палитра (отличаются силуэтом и лёгким оттенком серого)
    basic:    { body: '#8d95a1', light: '#c5cdd8', dark: '#484f59', tread: '#555b66', treadDark: '#262a30', barrel: '#d8dfe8', barrelLight: '#f0f4f8' },
    fast:     { body: '#9ca8b5', light: '#d6e1ec', dark: '#4f5a66', tread: '#555f6b', treadDark: '#262c33', barrel: '#e2ebf5', barrelLight: '#ffffff' },
    power:    { body: '#757e8a', light: '#b0b8c4', dark: '#393f47', tread: '#4d535c', treadDark: '#22262b', barrel: '#cfd6e0', barrelLight: '#eef2f7' },
    armor:    { body: '#808791', light: '#bcc3cd', dark: '#41464f', tread: '#525761', treadDark: '#24272e', barrel: '#d2d8e0', barrelLight: '#eef2f7' },
    armor2:   { body: '#73767d', light: '#abaeb5', dark: '#3b3d42', tread: '#4d4f54', treadDark: '#222429', barrel: '#c4c7ce', barrelLight: '#e6e8ed' },
    armor1:   { body: '#666263', light: '#9c9697', dark: '#363233', tread: '#4a4546', treadDark: '#211e1f', barrel: '#b8b2b3', barrelLight: '#ded9da' },
    sniper:   { body: '#6d7482', light: '#a8b0bf', dark: '#343842', tread: '#4a4f5c', treadDark: '#21242b', barrel: '#cfd6e3', barrelLight: '#ffffff' },
    sapper:   { body: '#686d75', light: '#a1a7b0', dark: '#31353b', tread: '#4a4e54', treadDark: '#202326', barrel: '#c7cdd6', barrelLight: '#ebeff5' },
    heavy:    { body: '#626a73', light: '#9aa3ad', dark: '#2e343b', tread: '#474e57', treadDark: '#1f2329', barrel: '#c7cfd9', barrelLight: '#edf2f7' },
    artillery:{ body: '#70767e', light: '#a8afb8', dark: '#353a40', tread: '#4c5159', treadDark: '#222529', barrel: '#cfd5de', barrelLight: '#f0f4f8', trim: '#c74c4c' },
    miniboss: { body: '#5c6470', light: '#9fa9b8', dark: '#282d36', tread: '#454c57', treadDark: '#1d2126', barrel: '#dce3ed', barrelLight: '#ffffff', trim: '#d6dee8' },
    white:    { body: '#ffffff', light: '#ffffff', dark: '#ffffff', tread: '#ffffff', treadDark: '#f2f2f2', barrel: '#ffffff', barrelLight: '#ffffff', trim: '#ffffff' },
    frozen:   { body: '#83cdec', light: '#d9f4ff', dark: '#316f95', tread: '#547f96', treadDark: '#254455', barrel: '#eafbff', barrelLight: '#ffffff' }
  };

  function makeTankSprite(c, phase, variant) {
    var cv = document.createElement('canvas');
    cv.width = 16;
    cv.height = 16;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;

    var twin = variant === 'twin' || variant === 'tier3' || variant === 'heavy' || variant === 'miniboss';
    var tier = variant === 'tier1' ? 1 : variant === 'tier2' ? 2 : variant === 'tier3' ? 3 : 0;

    // Гусеницы
    for (var y = 0; y < 16; y += 2) {
      var alt = (Math.floor(y / 2) + phase) % 2 === 0;
      g.fillStyle = alt ? c.tread : c.treadDark;
      g.fillRect(0, y, 3, 2);
      g.fillRect(13, y, 3, 2);
    }
    g.fillStyle = c.treadDark;
    g.fillRect(3, 0, 1, 16);
    g.fillRect(12, 0, 1, 16);

    // Боковые экраны для 1★+ или тяжёлых
    if (tier >= 1 || variant === 'heavy' || variant === 'miniboss') {
      g.fillStyle = c.dark;
      g.fillRect(2, 3, 1, 11);
      g.fillRect(13, 3, 1, 11);
      g.fillStyle = c.light;
      g.fillRect(2, 4, 1, 3);
      g.fillRect(13, 4, 1, 3);
    }

    // Корпус
    g.fillStyle = c.dark;
    g.fillRect(4, 3, 8, 13);
    g.fillStyle = c.body;
    g.fillRect(5, 4, 6, 11);
    g.fillStyle = c.light;
    g.fillRect(5, 4, 6, 1);
    g.fillRect(5, 4, 1, 11);
    g.fillStyle = c.dark;
    g.fillRect(5, 14, 6, 1);

    // Отвал спереди у подрывника (sapper) — стальной серый
    if (variant === 'sapper') {
      g.fillStyle = '#b6bec9';
      g.fillRect(3, 2, 10, 2);
      g.fillStyle = '#2b3038';
      g.fillRect(4, 2, 2, 1);
      g.fillRect(8, 2, 2, 1);
      g.fillRect(11, 2, 1, 1);
    }

    // Вентиляция кормы
    g.fillStyle = c.treadDark;
    g.fillRect(6, 12, 4, 1);
    g.fillStyle = c.light;
    g.fillRect(6, 11, 4, 1);

    // Золотая окантовка для 3★ / мини-босса
    if ((tier === 3 || variant === 'miniboss') && c.trim) {
      g.fillStyle = c.trim;
      g.fillRect(4, 13, 8, 1);
      g.fillRect(5, 4, 6, 1);
    }

    // Пушки
    if (twin) {
      // Двойной ствол (3★, heavy, miniboss)
      g.fillStyle = c.dark;
      g.fillRect(4, 0, 3, 7);
      g.fillRect(9, 0, 3, 7);
      g.fillStyle = c.barrelLight;
      g.fillRect(5, 0, 1, 6);
      g.fillRect(10, 0, 1, 6);
      g.fillStyle = c.barrel;
      g.fillRect(6, 1, 1, 5);
      g.fillRect(11, 1, 1, 5);
    } else if (variant === 'artillery') {
      // Широкая гаубица / мортира с красным ободком
      g.fillStyle = c.dark;
      g.fillRect(5, 0, 6, 7);
      g.fillStyle = c.barrel;
      g.fillRect(6, 0, 4, 6);
      g.fillStyle = c.barrelLight;
      g.fillRect(7, 0, 2, 5);
      g.fillStyle = '#ff3b3b';
      g.fillRect(5, 1, 6, 1);
      // Упоры отдачи сзади
      g.fillStyle = c.dark;
      g.fillRect(4, 14, 2, 2);
      g.fillRect(10, 14, 2, 2);
    } else if (variant === 'sniper') {
      // Длинный тонкий ствол + красный прицел
      g.fillStyle = c.dark;
      g.fillRect(6, 0, 4, 1);
      g.fillRect(7, 0, 2, 8);
      g.fillStyle = c.barrelLight;
      g.fillRect(7, 0, 1, 7);
      g.fillStyle = '#ff3b5c';
      g.fillRect(8, 1, 1, 2);
    } else {
      // Обычная / усиленная пушка
      g.fillStyle = c.dark;
      g.fillRect(6, 0, 4, tier >= 2 ? 3 : 2);
      g.fillStyle = c.barrelLight;
      g.fillRect(7, 0, 2, 2);
      g.fillStyle = c.dark;
      g.fillRect(6, 3, 4, 5);
      g.fillStyle = c.barrelLight;
      g.fillRect(7, 2, 1, 6);
      g.fillStyle = c.barrel;
      g.fillRect(8, 2, 1, 6);
    }

    // Башня
    g.fillStyle = c.dark;
    g.fillRect(6, 5, 4, 1);
    g.fillRect(5, 6, 6, 4);
    g.fillRect(6, 10, 4, 1);
    g.fillStyle = c.body;
    g.fillRect(6, 5, 4, 6);
    g.fillRect(5, 6, 6, 4);
    g.fillStyle = c.light;
    g.fillRect(6, 5, 4, 1);
    g.fillRect(5, 6, 1, 4);
    g.fillStyle = variant === 'sniper' ? '#ff4a6e' : variant === 'miniboss' ? '#ffd23f' : c.barrel;
    g.fillRect(7, 7, 2, 2);
    g.fillStyle = c.dark;
    g.fillRect(7, 9, 2, 1);

    return cv;
  }

  // 32x32 Босс-Дредноут (фазы 0 = целый, 1 = <50% HP, 'white' = вспышка урона)
  function makeBossSprite(phase, damaged, flash) {
    var cv = document.createElement('canvas');
    cv.width = 32;
    cv.height = 32;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;

    var c = flash
      ? { body: '#ffffff', light: '#ffffff', dark: '#f0f0f0', tread: '#ffffff', treadDark: '#e0e0e0', core: '#ffffff', gun: '#ffffff', trim: '#ffffff' }
      : damaged
      ? { body: '#4b5059', light: '#8a919e', dark: '#21242b', tread: '#3b3e45', treadDark: '#191b1f', core: '#ff4242', gun: '#cfd6e0', trim: '#a6aeb8' }
      : { body: '#5a6370', light: '#9faab8', dark: '#262c36', tread: '#474e59', treadDark: '#1e2229', core: '#ff523b', gun: '#e4ebf5', trim: '#b8c3d1' };

    // Широкие гусеницы (6 px по бокам)
    for (var y = 2; y < 30; y += 3) {
      var alt = (Math.floor(y / 3) + phase) % 2 === 0;
      g.fillStyle = alt ? c.tread : c.treadDark;
      g.fillRect(0, y, 6, 3);
      g.fillRect(26, y, 6, 3);
    }
    g.fillStyle = c.treadDark;
    g.fillRect(6, 2, 1, 28);
    g.fillRect(25, 2, 1, 28);

    // Основная броневая плита корпуса
    g.fillStyle = c.dark;
    g.fillRect(7, 5, 18, 25);
    g.fillStyle = c.body;
    g.fillRect(8, 6, 16, 23);
    g.fillStyle = c.light;
    g.fillRect(8, 6, 16, 2);
    g.fillRect(8, 6, 2, 22);
    g.fillStyle = c.trim;
    g.fillRect(7, 6, 2, 4);
    g.fillRect(23, 6, 2, 4);
    g.fillRect(7, 25, 18, 2);

    // Два главных орудия + центральная пушка
    g.fillStyle = c.dark;
    g.fillRect(9, 0, 4, 13);
    g.fillRect(19, 0, 4, 13);
    g.fillRect(14, 2, 4, 10);
    g.fillStyle = c.gun;
    g.fillRect(10, 0, 2, 11);
    g.fillRect(20, 0, 2, 11);
    g.fillStyle = c.trim;
    g.fillRect(15, 2, 2, 8);

    // Центральная башня и реактор
    g.fillStyle = c.dark;
    g.fillRect(10, 11, 12, 12);
    g.fillStyle = c.body;
    g.fillRect(11, 12, 10, 10);
    g.fillStyle = c.light;
    g.fillRect(11, 12, 10, 1);
    g.fillStyle = c.core;
    g.fillRect(14, 15, 4, 4);
    g.fillStyle = '#ffffff';
    g.fillRect(15, 16, 2, 2);

    // Радиаторы сзади
    g.fillStyle = c.treadDark;
    g.fillRect(10, 27, 12, 2);
    g.fillStyle = c.core;
    g.fillRect(12, 28, 3, 1);
    g.fillRect(17, 28, 3, 1);

    return cv;
  }

  var sprites = {};

  function init() {
    var baseKeys = ['basic', 'fast', 'power', 'armor', 'armor2', 'armor1', 'ally', 'white', 'frozen'];
    baseKeys.forEach(function (k) {
      sprites[k] = [makeTankSprite(TANK_COLORS[k], 0), makeTankSprite(TANK_COLORS[k], 1)];
    });
    sprites.sniper = [makeTankSprite(TANK_COLORS.sniper, 0, 'sniper'), makeTankSprite(TANK_COLORS.sniper, 1, 'sniper')];
    sprites.sapper = [makeTankSprite(TANK_COLORS.sapper, 0, 'sapper'), makeTankSprite(TANK_COLORS.sapper, 1, 'sapper')];
    sprites.heavy = [makeTankSprite(TANK_COLORS.heavy, 0, 'heavy'), makeTankSprite(TANK_COLORS.heavy, 1, 'heavy')];
    sprites.artillery = [makeTankSprite(TANK_COLORS.artillery, 0, 'artillery'), makeTankSprite(TANK_COLORS.artillery, 1, 'artillery')];
    sprites.miniboss = [makeTankSprite(TANK_COLORS.miniboss, 0, 'miniboss'), makeTankSprite(TANK_COLORS.miniboss, 1, 'miniboss')];

    // 4 тира внешнего вида танков игроков (0★..3★)
    var tiers = [null, 'tier1', 'tier2', 'tier3'];
    for (var i = 0; i < 4; i++) {
      sprites['player_' + i] = [makeTankSprite(TANK_COLORS.player, 0, tiers[i]), makeTankSprite(TANK_COLORS.player, 1, tiers[i])];
      sprites['player2_' + i] = [makeTankSprite(TANK_COLORS.player2, 0, tiers[i]), makeTankSprite(TANK_COLORS.player2, 1, tiers[i])];
    }
    sprites.player = sprites.player_0;
    sprites.player2 = sprites.player2_0;

    // 32x32 босс
    sprites.boss = [makeBossSprite(0, false, false), makeBossSprite(1, false, false)];
    sprites.bossLow = [makeBossSprite(0, true, false), makeBossSprite(1, true, false)];
    sprites.bossWhite = [makeBossSprite(0, false, true), makeBossSprite(1, false, true)];
  }

  // ---- Фон поля с биомом ----

  function makeBackground(w, h, themeName) {
    var th = THEMES[themeName] || THEMES.city;
    var seed = 20190401 + (themeName ? themeName.charCodeAt(0) * 997 : 0);
    function rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }

    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var g = cv.getContext('2d');

    g.fillStyle = th.bg;
    g.fillRect(0, 0, w, h);

    var cols = Math.ceil(w / 16);
    var rows = Math.ceil(h / 16);
    for (var cy = 0; cy < rows; cy++) {
      for (var cx = 0; cx < cols; cx++) {
        if ((cx + cy) % 2 === 0) {
          g.fillStyle = th.bg2;
          g.fillRect(cx * 16, cy * 16, 16, 16);
        }
      }
    }

    var count = Math.round((w * h) / 72);
    for (var i = 0; i < count; i++) {
      var px = Math.floor(rnd() * w);
      var py = Math.floor(rnd() * h);
      g.fillStyle = rnd() < 0.55 ? 'rgba(200, 220, 255, 0.045)' : th.grid;
      g.fillRect(px, py, 1, 1);
    }

    g.fillStyle = th.grid;
    for (var n = 0; n <= cols; n++) g.fillRect(n * 16, 0, 1, h);
    for (n = 0; n <= rows; n++) g.fillRect(0, n * 16, w, 1);

    return cv;
  }

  // ---- Тайлы ----

  function drawBrickQuad(g, x, y, th) {
    g.fillStyle = th.brick;
    g.fillRect(x, y, 8, 8);
    g.fillStyle = th.brickHi;
    g.fillRect(x, y, 8, 1);
    g.fillStyle = th.brickLo;
    g.fillRect(x, y + 3, 8, 1);
    g.fillRect(x, y + 7, 8, 1);
    g.fillRect(x + 3, y, 1, 3);
    g.fillRect(x + 6, y + 4, 1, 3);
    g.fillStyle = '#e5aa7a';
    g.fillRect(x + 1, y + 1, 2, 1);
  }

  function drawBrick(g, x, y, mask, themeName) {
    var th = THEMES[themeName] || THEMES.city;
    for (var q = 0; q < 4; q++) {
      if (!(mask & (1 << q))) continue;
      drawBrickQuad(g, x + (q & 1) * 8, y + (q >> 1) * 8, th);
    }
  }

  function steelPlate(g, x, y) {
    g.fillStyle = '#b9c4cf';
    g.fillRect(x, y, 6, 6);
    g.fillStyle = '#eef4f9';
    g.fillRect(x, y, 6, 1);
    g.fillRect(x, y, 1, 6);
    g.fillStyle = '#77828e';
    g.fillRect(x, y + 5, 6, 1);
    g.fillRect(x + 5, y, 1, 6);
    g.fillStyle = '#59636e';
    g.fillRect(x + 2, y + 2, 2, 2);
  }

  function drawSteel(g, x, y) {
    g.fillStyle = '#3d454f';
    g.fillRect(x, y, 16, 16);
    steelPlate(g, x + 1, y + 1);
    steelPlate(g, x + 9, y + 1);
    steelPlate(g, x + 1, y + 9);
    steelPlate(g, x + 9, y + 9);
  }

  // Неразрушимый титан (визуально темнее, массивнее, с золотыми заклёпками)
  function drawTitan(g, x, y) {
    g.fillStyle = '#1e242e';
    g.fillRect(x, y, 16, 16);
    g.fillStyle = '#485466';
    g.fillRect(x + 1, y + 1, 14, 14);
    g.fillStyle = '#6f7f96';
    g.fillRect(x + 1, y + 1, 14, 2);
    g.fillRect(x + 1, y + 1, 2, 14);
    g.fillStyle = '#2a3340';
    g.fillRect(x + 4, y + 4, 8, 8);
    g.fillStyle = '#394554';
    g.fillRect(x + 5, y + 5, 6, 6);
    // Золотые заклёпки по углам
    g.fillStyle = '#d9a938';
    g.fillRect(x + 2, y + 2, 2, 2);
    g.fillRect(x + 12, y + 2, 2, 2);
    g.fillRect(x + 2, y + 12, 2, 2);
    g.fillRect(x + 12, y + 12, 2, 2);
  }

  // Взрывная бочка с топливом
  function drawBarrel(g, x, y, t) {
    g.fillStyle = '#120b0b';
    g.fillRect(x + 3, y + 2, 10, 12);
    g.fillStyle = '#c42e28';
    g.fillRect(x + 4, y + 2, 8, 12);
    g.fillStyle = '#f25749';
    g.fillRect(x + 5, y + 2, 2, 12);
    g.fillStyle = '#7d1814';
    g.fillRect(x + 10, y + 2, 2, 12);
    // Ободки
    g.fillStyle = '#3c4552';
    g.fillRect(x + 3, y + 1, 10, 2);
    g.fillRect(x + 3, y + 13, 10, 2);
    // Пульсирующая жёлтая полоса опасности
    var pulse = t != null && Math.floor(t * 4) % 2 === 0;
    g.fillStyle = pulse ? '#fff08a' : '#ffd23f';
    g.fillRect(x + 4, y + 6, 8, 4);
    g.fillStyle = '#241414';
    g.fillRect(x + 6, y + 7, 1, 2);
    g.fillRect(x + 9, y + 7, 1, 2);
  }

  // Площадка появления врагов (на земле)
  function drawSpawnPad(g, x, y, t, warn) {
    g.fillStyle = warn ? 'rgba(255, 90, 50, 0.22)' : 'rgba(90, 130, 180, 0.1)';
    g.fillRect(x + 1, y + 1, 14, 14);
    var col = warn
      ? (Math.floor(t * 14) % 2 === 0 ? '#ff5a3a' : '#ffd23f')
      : 'rgba(130, 175, 225, 0.28)';
    g.fillStyle = col;
    // Уголки
    g.fillRect(x + 1, y + 1, 4, 1); g.fillRect(x + 1, y + 1, 1, 4);
    g.fillRect(x + 11, y + 1, 4, 1); g.fillRect(x + 14, y + 1, 1, 4);
    g.fillRect(x + 1, y + 14, 4, 1); g.fillRect(x + 1, y + 11, 1, 4);
    g.fillRect(x + 11, y + 14, 4, 1); g.fillRect(x + 14, y + 11, 1, 4);
    if (warn) {
      g.fillRect(x + 7, y + 4, 2, 5);
      g.fillRect(x + 7, y + 10, 2, 2);
    }
  }

  function drawWater(g, x, y, t) {
    g.fillStyle = '#0d2f63';
    g.fillRect(x, y, 16, 16);
    for (var r = 0; r < 3; r++) {
      var base = 3 + r * 5;
      g.fillStyle = r === 0 ? '#3b7fd6' : r === 1 ? '#2a63b8' : '#1d4c97';
      for (var i = 0; i < 16; i += 2) {
        var yy = base + Math.round(Math.sin(x * 0.2 + i * 0.55 + t * 2.1 + r * 1.7) * 1.1);
        g.fillRect(x + i, y + yy, 2, 2);
      }
    }
    var spark = Math.floor((t * 9 + x * 3) % 14);
    g.fillStyle = '#8fc4ff';
    g.fillRect(x + spark, y + 6, 2, 1);
  }

  function drawIce(g, x, y) {
    g.fillStyle = '#c8e4f5';
    g.fillRect(x, y, 16, 16);
    g.fillStyle = '#eaf9ff';
    g.fillRect(x + 2, y + 2, 7, 1);
    g.fillRect(x + 4, y + 3, 6, 1);
    g.fillRect(x + 9, y + 9, 5, 1);
    g.fillRect(x + 1, y + 11, 4, 1);
    g.fillStyle = '#a7cde0';
    g.fillRect(x + 2, y + 6, 5, 1);
    g.fillRect(x + 1, y + 14, 7, 1);
    g.fillStyle = '#84b5ce';
    g.fillRect(x, y + 15, 16, 1);
    g.fillRect(x + 15, y, 1, 16);
  }

  function drawTree(g, x, y, cx, cy, themeName) {
    var th = THEMES[themeName] || THEMES.city;
    var seed = (cx * 928371 + cy * 123457 + 17) % 2147483647;
    function rnd() {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    }
    g.fillStyle = th.tree[3];
    g.fillRect(x, y, 16, 16);
    for (var i = 0; i < 20; i++) {
      var px = Math.floor(rnd() * 13);
      var py = Math.floor(rnd() * 13);
      var s = 2 + Math.floor(rnd() * 3);
      g.fillStyle = th.tree[Math.floor(rnd() * th.tree.length)];
      g.fillRect(x + px, y + py, s, s);
    }
    g.fillStyle = th.treeHi;
    g.fillRect(x + 3, y + 2, 2, 1);
    g.fillRect(x + 10, y + 6, 1, 1);
    g.fillRect(x + 6, y + 12, 2, 1);
  }

  // ---- Автотурель у орла (перк Endless) ----
  function drawTurret(g, x, y, angle) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.fillStyle = '#243142';
    g.fillRect(-5, -5, 10, 10);
    g.fillStyle = '#5ad1ff';
    g.fillRect(-4, -4, 8, 8);
    g.fillStyle = '#1b2636';
    g.fillRect(-3, -3, 6, 6);
    g.rotate(angle);
    g.fillStyle = '#ffd23f';
    g.fillRect(-1, -7, 2, 7);
    g.fillStyle = '#ffffff';
    g.fillRect(-1, -2, 2, 3);
    g.restore();
  }

  // ---- Красный круг артудара (постепенно наливается и сходится к центру перед взрывом!) ----
  function drawArtilleryStrike(g, st, time) {
    var p = Math.max(0, Math.min(1, st.t / st.dur));
    var x = Math.round(st.x);
    var y = Math.round(st.y);
    var r = st.r || 17;

    g.save();
    // Постепенно нарастающая красная заливка зоны поражения
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 38, 38, ' + (0.08 + p * 0.42) + ')';
    g.fill();

    // Внутренний растущий круг прогресса — когда доходит до края, происходит удар!
    g.beginPath();
    g.arc(x, y, Math.max(2, r * p), 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 90, 40, ' + (0.14 + p * 0.36) + ')';
    g.fill();

    // Внешнее кольцо прицела (мигает быстрее в последние 0.35 с)
    var fastBlink = p > 0.72 && Math.floor(time * 24) % 2 === 0;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.lineWidth = p > 0.72 ? 2 : 1;
    g.strokeStyle = fastBlink ? '#fff28a' : 'rgba(255, 65, 55, ' + (0.45 + p * 0.55) + ')';
    g.stroke();

    // Перекрестие в центре
    g.fillStyle = fastBlink ? '#ffffff' : 'rgba(255, 110, 90, ' + (0.5 + p * 0.5) + ')';
    g.fillRect(x - 4, y, 9, 1);
    g.fillRect(x, y - 4, 1, 9);

    // Летящий навесом снаряд (падает сверху в последнюю треть таймера)
    if (p > 0.55) {
      var fp = (p - 0.55) / 0.45;
      var sy = y - Math.round((1 - fp) * 44);
      g.fillStyle = '#ffd23f';
      g.fillRect(x - 1, sy - 3, 3, 5);
      g.fillStyle = '#ffffff';
      g.fillRect(x, sy - 2, 1, 3);
    }
    g.restore();
  }

  // ---- Пиксельные взрывы (органичные облака, не квадраты) ----
  function drawExplosion(g, x, y, p, scale) {
    var cx = Math.round(x);
    var cy = Math.round(y);
    var s = scale || 1;
    var r = (3 + p * 12) * s;

    // Внешнее дымовое кольцо
    if (p > 0.2) {
      g.fillStyle = p > 0.7 ? 'rgba(90, 96, 108, 0.55)' : '#7a2310';
      for (var i = 0; i < 8; i++) {
        var a = i * 0.785 + p * 0.8;
        var ox = Math.round(Math.cos(a) * r * 0.78);
        var oy = Math.round(Math.sin(a) * r * 0.78);
        var sz = Math.max(2, Math.round((1 - p * 0.65) * 6 * s));
        g.fillRect(cx + ox - (sz >> 1), cy + oy - (sz >> 1), sz, sz);
      }
    }

    // Огненное ядро (крест + центр)
    if (p < 0.85) {
      var fr = Math.max(2, Math.round(r * (1 - p * 0.45)));
      g.fillStyle = '#ff651f';
      g.fillRect(cx - fr, cy - (fr >> 1), fr * 2, fr);
      g.fillRect(cx - (fr >> 1), cy - fr, fr, fr * 2);

      var mr = Math.max(1, Math.round(fr * 0.68));
      g.fillStyle = '#ffd23f';
      g.fillRect(cx - mr, cy - (mr >> 1), mr * 2, mr);
      g.fillRect(cx - (mr >> 1), cy - mr, mr, mr * 2);
    }

    // Белая вспышка в начале
    if (p < 0.25) {
      var wr = Math.max(2, Math.round(4 * s));
      g.fillStyle = '#ffffff';
      g.fillRect(cx - wr, cy - wr, wr * 2, wr * 2);
    }
  }

  function drawScorch(g, x, y, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = '#030407';
    g.fillRect(Math.round(x) - 5, Math.round(y) - 3, 10, 6);
    g.fillRect(Math.round(x) - 3, Math.round(y) - 5, 6, 10);
    g.restore();
  }

  // ---- Орёл ----

  var EAGLE_LIVE = [
    '................',
    '.......kk.......',
    '......kwwk......',
    '.....kwwwwk.....',
    '..kkkwwwwwwkkk..',
    '.kwwwwggggwwwwk.',
    '.kwggggggggggwk.',
    '..kggdggggdggk..',
    '...kgdggggdgk...',
    '....kggggggk....',
    '.....kddddk.....',
    '....ssssssss....',
    '...sSSssssSSs...',
    '...ssssssssss...',
    '....SSSSSSSS....',
    '................'
  ];

  var EAGLE_DEAD = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '...k..k..k..k...',
    '..kk.kk..kk.kk..',
    '.kkkkkkkkkkkkkk.',
    '..kkkkkkkkkkkk..',
    '...kkkkkkkkkk...',
    '....kkkkkkkk....',
    '....ssssssss....',
    '...sSSssssSSs...',
    '...ssssssssss...',
    '....SSSSSSSS....',
    '................'
  ];

  function drawEagle(g, x, y, dead) {
    var map = dead ? EAGLE_DEAD : EAGLE_LIVE;
    var palette = dead
      ? { k: '#2b3038', w: '#5b626d', g: '#6f7783', d: '#454b54', s: '#6a737f', S: '#3e454e' }
      : { k: '#3a2a10', w: '#f6e7b8', g: '#e6b93e', d: '#a97c14', s: '#8b95a3', S: '#5a6472' };
    for (var row = 0; row < 16; row++) {
      var line = map[row];
      for (var col = 0; col < 16; col++) {
        var ch = line.charAt(col);
        if (ch === '.') continue;
        g.fillStyle = palette[ch] || '#ffffff';
        g.fillRect(x + col, y + row, 1, 1);
      }
    }
  }

  // ---- Иконки ----

  function drawArt(g, art, pal, x, y) {
    for (var r = 0; r < art.length; r++) {
      var row = art[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === '.' || ch === ' ' || !pal[ch]) continue;
        g.fillStyle = pal[ch];
        g.fillRect(x + c, y + r, 1, 1);
      }
    }
  }

  var ICONS = {
    star: {
      pal: { Y: '#ffd23f' },
      art: [
        '.....YY.....','....YYYY....','....YYYY....','YYYYYYYYYYYY',
        '.YYYYYYYYYY.','..YYYYYYYY..','...YYYYYY...','..YYYYYYYY..',
        '..YYYY..YYYY','.YYY......YY','.YY........Y','............'
      ]
    },
    shield: {
      pal: { C: '#63c7f2' },
      art: [
        '..CCCCCCCC..','.CCCCCCCCCC.','CCCCCCCCCCCC','CCCCCCCCCCCC',
        'CCC..CC..CCC','CCC..CC..CCC','CCCCCCCCCCCC','.CCCCCCCCCC.',
        '..CCCCCCCC..','...CCCCCC...','....CCCC....','.....CC.....'
      ]
    },
    base: {
      pal: { G: '#e6b93e', S: '#8b95a3' },
      art: [
        '.....GG.....','....GGGG....','..GGGGGGGG..','.GGGGGGGGGG.',
        'GGGGGGGGGGGG','GGGGGGGGGGGG','.GGGGGGGGGG.','..GGGGGGGG..',
        '...GGGGGG...','....SSSS....','...SSSSSS...','.....SS.....'
      ]
    },
    freeze: {
      pal: { C: '#c9a5ff' },
      art: [
        '...CCCCCC...','..CC....CC..','.CC..C...CC.','CC...C....CC',
        'CC...C....CC','CC...CC...CC','CC........CC','.CC......CC.',
        '..CC....CC..','...CCCCCC...','............','............'
      ]
    },
    bomb: {
      pal: { W: '#eaf1fa' },
      art: [
        '............','........WW..','.......WWW..','..W...WWWW..',
        '.WWW..WWWW..','WWWWWWWWWWWW','.WWW..WWWW..','..W...WWWW..',
        '.......WWW..','........WW..','............','............'
      ]
    },
    ally: {
      pal: { A: '#9aa7b5', b: '#4f9de8', L: '#c8e8ff' },
      art: [
        '.....AA.....','.....AA.....','..AA.AA.AA..','..AA.AA.AA..',
        '..AAAAAAAA..','..AbbbbbbA..','..AbLLLLbA..','..AbLLLLbA..',
        '..AbbbbbbA..','..AAAAAAAA..','..AA....AA..','..AA....AA..'
      ]
    },
    speed: {
      pal: { Y: '#ffd23f', O: '#ff8a3d' },
      art: [
        '......YYYY..','.....YYYY...','....YYYY....','...YYYYY....',
        '..YYYYYYYYY.','.OOOOOOOOOO.','.....OOOO...','....OOOO....',
        '...OOOO.....','..OOO.......','.OO.........','............'
      ]
    },
    skills: {
      pal: { C: '#5ad1ff', Y: '#ffd23f' },
      art: [
        '..CCCCCCCC..','.CC......CC.','CC.YYYYYY.CC','CC.Y....Y.CC',
        'CC.Y.YY.Y.CC','CC.Y.YY.Y.CC','CC.Y....Y.CC','CC.YYYYYY.CC',
        '.CC......CC.','..CCCCCCCC..','............','............'
      ]
    },
    starKeep: {
      pal: { Y: '#ffd23f', C: '#8ce06a' },
      art: [
        '..CCCCCCCC..','.C...YY...C.','C...YYYY...C','C.YYYYYYYY.C',
        'C..YYYYYY..C','C...YYYY...C','C..YY..YY..C','.C........C.',
        '..CC....CC..','...CC..CC...','....CCCC....','.....CC.....'
      ]
    },
    skull: {
      pal: { R: '#ff5d5d', W: '#ffd6d6' },
      art: [
        '...WWWWWW...','..WWWWWWWW..','.WWWWWWWWWW.','.WW.WWWW.WW.',
        '.WW.WWWW.WW.','.WWWWWWWWWW.','..WWW..WWW..','...WWWWWW...',
        '...W.WW.W...','...W.WW.W...','............','............'
      ]
    }
  };

  function drawIconSymbol(g, type, x, y) {
    if (type === 'life') {
      g.fillStyle = '#8ce06a';
      g.fillRect(x + 2, y + 1, 2, 1);
      g.fillRect(x + 1, y + 2, 2, 1);
      g.fillRect(x + 2, y + 2, 3, 10);
      g.fillRect(x + 1, y + 11, 4, 1);
      g.fillRect(x + 1, y + 12, 6, 1);
      return;
    }
    var def = ICONS[type];
    if (def) drawArt(g, def.art, def.pal, x, y);
  }

  function drawPowerup(g, type, x, y, t) {
    g.fillStyle = '#0b0f16';
    g.fillRect(x, y, 16, 16);
    g.fillStyle = '#eef3fa';
    g.fillRect(x, y, 16, 1);
    g.fillRect(x, y + 15, 16, 1);
    g.fillRect(x, y, 1, 16);
    g.fillRect(x + 15, y, 1, 16);

    g.fillStyle = '#1a2637';
    g.fillRect(x + 2, y + 2, 12, 1);
    g.fillRect(x + 2, y + 13, 12, 1);
    g.fillRect(x + 2, y + 2, 1, 12);
    g.fillRect(x + 13, y + 2, 1, 12);

    drawIconSymbol(g, type, x + 2, y + 2);

    if (t != null && Math.floor(t * 5) % 2 === 0) {
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 16, 1);
      g.fillRect(x, y + 15, 16, 1);
      g.fillRect(x, y, 1, 16);
      g.fillRect(x + 15, y, 1, 16);
    }
  }

  function drawMiniTank(g, x, y, color) {
    g.fillStyle = color;
    g.fillRect(x, y + 1, 1, 4);
    g.fillRect(x + 5, y + 1, 1, 4);
    g.fillRect(x + 1, y, 4, 6);
    g.fillStyle = '#0b0f16';
    g.fillRect(x + 2, y + 2, 2, 2);
  }

  function drawFlag(g, x, y, color) {
    g.fillStyle = '#cfd8e4';
    g.fillRect(x, y, 1, 12);
    g.fillStyle = color || '#e23b3b';
    g.fillRect(x + 1, y, 7, 5);
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    g.fillRect(x + 1, y + 4, 7, 1);
  }

  var STAR = ['..1..', '.111.', '11111', '.111.', '.1.1.'];

  function drawStar(g, x, y, color) {
    g.fillStyle = color;
    for (var row = 0; row < 5; row++) {
      for (var col = 0; col < 5; col++) {
        if (STAR[row].charAt(col) === '1') g.fillRect(x + col, y + row, 1, 1);
      }
    }
  }

  function drawCoin(g, x, y) {
    g.fillStyle = '#7a4e06';
    g.fillRect(x + 2, y, 6, 10);
    g.fillRect(x, y + 2, 10, 6);
    g.fillStyle = '#ffd23f';
    g.fillRect(x + 2, y + 1, 6, 8);
    g.fillRect(x + 1, y + 2, 8, 6);
    g.fillStyle = '#fff2a8';
    g.fillRect(x + 3, y + 2, 2, 1);
    g.fillRect(x + 2, y + 3, 1, 3);
    g.fillStyle = '#c98f12';
    g.fillRect(x + 6, y + 5, 2, 3);
  }

  function drawPlaneBody(g, x, y) {
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    g.fillRect(x + 6, y + 5, 17, 4);
    g.fillRect(x + 12, y + 2, 4, 10);
    g.fillStyle = '#c9d5e3';
    g.fillRect(x + 10, y, 4, 12);
    g.fillStyle = '#9fb0c4';
    g.fillRect(x + 13, y + 1, 1, 10);
    g.fillStyle = '#dbe6f2';
    g.fillRect(x + 3, y + 1, 2, 10);
    g.fillStyle = '#e9f0f8';
    g.fillRect(x + 4, y + 4, 16, 4);
    g.fillStyle = '#b6c4d4';
    g.fillRect(x + 4, y + 7, 16, 1);
    g.fillStyle = '#ffd23f';
    g.fillRect(x + 20, y + 5, 4, 2);
    g.fillStyle = '#8fa0b4';
    g.fillRect(x + 1, y + 5, 3, 2);
    g.fillStyle = '#5ad1ff';
    g.fillRect(x + 15, y + 5, 3, 2);
    g.fillStyle = 'rgba(190, 240, 255, 0.75)';
    g.fillRect(x + 23, y + 3, 1, 6);
  }

  function drawPlane(g, x, y, flip) {
    if (flip) {
      g.save();
      g.translate(x + 24, y);
      g.scale(-1, 1);
      drawPlaneBody(g, 0, 0);
      g.restore();
    } else {
      drawPlaneBody(g, x, y);
    }
  }

  BC.gfx = {
    init: init,
    sprites: sprites,
    themes: THEMES,
    drawBrick: drawBrick,
    drawSteel: drawSteel,
    drawTitan: drawTitan,
    drawBarrel: drawBarrel,
    drawSpawnPad: drawSpawnPad,
    drawWater: drawWater,
    drawIce: drawIce,
    drawTree: drawTree,
    drawTurret: drawTurret,
    drawArtilleryStrike: drawArtilleryStrike,
    drawEagle: drawEagle,
    drawExplosion: drawExplosion,
    drawScorch: drawScorch,
    drawPowerup: drawPowerup,
    drawIconSymbol: drawIconSymbol,
    drawMiniTank: drawMiniTank,
    drawFlag: drawFlag,
    drawStar: drawStar,
    drawCoin: drawCoin,
    drawPlane: drawPlane,
    makeBackground: makeBackground
  };
})(window);
