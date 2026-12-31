/* STEEL CITY 3.0 — Ядро игры:
   - Кампания на 50 тактических уровней 15×15 (5 биомов, мини-боссы и 32×32 боссы)
   - Бесконечный Roguelite-режим 25×25 с перками между волнами и автотурелью
   - Встроенный редактор карт 15×15 (сохранение в 6 слотов + экспорт/импорт кода)
   - Исправлены все баги v2: очистка мёртвых танков, 8px коллизия четвертей кирпича,
     выталкивание при защите базы, 3★ пробитие стали, взрывные бочки, телеграф спавна,
     отдача/вспышки/hit-stop, кооп-статистика и горизонтальный мобильный режим */
(function () {
  'use strict';

  var BC = window.BC;
  var G = BC.gfx;
  var A = BC.audio;
  var AI = BC.ai;
  var INP = BC.input;
  var PROF = BC.profile;
  var UI = BC.ui;
  var STR = BC.STRINGS || { ru: {}, en: {} };

  var lang = 'ru';
  function t(key) {
    var d = STR[lang] || STR.ru || {};
    return d[key] != null ? d[key] : (STR.en && STR.en[key] != null ? STR.en[key] : key);
  }
  function levelName(lvl) {
    if (!lvl) return '';
    return lang === 'ru' && lvl.nameRu ? lvl.nameRu : (lvl.name || '');
  }
  function abilityName(id) { return t('ab_' + id); }

  var CELL = 16;
  var HUD_W = 108;
  var MENU_W = 432;
  var MENU_H = 316;

  var T = { EMPTY: 0, BRICK: 1, STEEL: 2, WATER: 3, TREE: 4, ICE: 5, BASE: 6, BASE_DEAD: 7, TITAN: 8, BARREL: 9 };
  var DIR = {
    up:    { x: 0, y: -1, a: 0 },
    right: { x: 1, y: 0,  a: Math.PI / 2 },
    down:  { x: 0, y: 1,  a: Math.PI },
    left:  { x: -1, y: 0, a: -Math.PI / 2 }
  };

  var CODES = { b: 'basic', f: 'fast', p: 'power', a: 'armor', s: 'sniper', d: 'sapper', h: 'heavy', r: 'artillery', M: 'miniboss', B: 'boss' };
  var ENEMY = {
    basic:     { speed: 52, hp: 1, score: 100, fire: 1.05, size: 16 },
    fast:      { speed: 94, hp: 1, score: 200, fire: 0.95, size: 16 },
    power:     { speed: 60, hp: 1, score: 300, fire: 0.62, size: 16 },
    armor:     { speed: 48, hp: 3, score: 400, fire: 0.90, size: 16 },
    sniper:    { speed: 48, hp: 1, score: 450, fire: 1.70, size: 16 },
    sapper:    { speed: 58, hp: 2, score: 350, fire: 0.72, size: 16 },
    heavy:     { speed: 44, hp: 4, score: 600, fire: 0.95, size: 16 },
    artillery: { speed: 38, hp: 2, score: 550, fire: 3.30, size: 16 },
    miniboss:  { speed: 52, hp: 10, score: 1500, fire: 0.75, size: 16 },
    boss:      { speed: 36, hp: 20, score: 3000, fire: 0.88, size: 32 }
  };

  var PLAYER_SPEED = 78;
  var PLAYER_BULLET_SPEED = 260;
  var ENEMY_BULLET_SPEED = 185;

  // Звёзды: 1★ +1 HP и быстрые пули, 2★ быстрая стрельба + 2 в полёте, 3★ двойной залп + ПРОБИТИЕ СТАЛИ!
  var STAR_HP = [0, 1, 1, 1];
  var STAR_COOLDOWN = [0.17, 0.16, 0.11, 0.11];
  var STAR_MAX_BULLETS = [1, 1, 2, 4];
  var STAR_SHOT = [1, 1, 1, 2];

  var ABILITY_ORDER = ['shield', 'base', 'freeze', 'bomb', 'ally'];
  var ABILITY_COLORS = { shield: '#5ad1ff', base: '#8ce06a', freeze: '#c9a5ff', bomb: '#ffb23f', ally: '#6fd3ff' };
  var DROP_TABLE = [
    'star', 'star', 'star', 'star', 'star', 'star',
    'shield', 'shield', 'shield',
    'base', 'base', 'base',
    'freeze', 'freeze', 'freeze',
    'bomb', 'bomb', 'bomb',
    'ally', 'ally', 'ally',
    'life', 'life'
  ];

  var PERK_POOL = [
    { id: 'repair',    icon: 'base' },
    { id: 'ricochet',  icon: 'star' },
    { id: 'overclock', icon: 'speed' },
    { id: 'plating',   icon: 'shield' },
    { id: 'scavenger', icon: 'skills' },
    { id: 'turret',    icon: 'ally' },
    { id: 'reserve',   icon: 'life' },
    { id: 'vampire',   icon: 'starKeep' }
  ];

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var GW = 15, GH = 15, FW = 240, FH = 240, CW = MENU_W, CH = MENU_H;
  var bgCache = {};
  var bgCurrent = null;

  var mode = 'title'; // title | levels | upgrades | editor | stage | play | pause | perk | clear | dying | basefall | gameover | victory
  var runKind = 'campaign'; // campaign | endless | custom
  var timer = 0, time = 0, hitStop = 0;
  var stageIndex = 0, stageNum = 1, stageTotal = 14, level = null, currentTheme = 'city';
  var customPlayMap = null;

  var score = 0, lives = 2, earnedCoins = 0, runStars = [0, 0];
  var endlessWave = 1, endlessKills = 0, endlessPerks = {}, perkChoices = [], perkIndex = 0, perkLock = 0;
  var vampKills = 0, runBonusHp = 0;

  var field = null;
  var players = [], tanks = [], bullets = [], powerups = [], particles = [], effects = [], popups = [];
  var scorches = [], tracks = [], artilleryStrikes = [];
  var spawnQueue = [], spawnWarnings = [], spawnTimer = 0, spawnCount = 0, squadCounter = 0;
  var baseCell = { x: 7, y: 14 }, baseWalls = [], baseAlive = true, baseDestroyed = false, baseWallsDamaged = false;
  var playerSpawns = [], spawnPoints = [];
  var freezeTimer = 0, freezeMax = 8, baseShieldTimer = 0, baseShieldMax = 15, shieldMax = 10;
  var shake = 0, airStrike = null, toast = null, coinFlash = 0, tutorialTimer = 0;
  var baseTurret = null;
  var stageDeaths = 0;
  var stageStats = resetStageStats();
  var stageStars = 3;

  var inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
  var introTitle = '', introSub = '';

  var profile = null;
  var menuIndex = 0, levelChapter = 0, levelIndex = 0, upgradeIndex = 0;
  var hitRegions = [], abilitySlots = [];
  var coarsePointer = false, forceTouch = false, lastFrame = 0;

  // Редактор карт 15×15
  var editor = {
    grid: [],
    brush: 'b',
    mirror: true,
    slot: 0
  };

  function resetStageStats() {
    return { byType: {}, ptsByType: {}, pKills: [0, 0], clearBonus: 1000, mvp: -1 };
  }

  // ---- Размеры и адаптивный масштаб (включая горизонтальный мобильный режим!) ----

  function setCanvasSize(w, h) {
    CW = w; CH = h;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    ctx.imageSmoothingEnabled = false;
    fit();
  }

  function isMobileLandscape() {
    return window.innerWidth > window.innerHeight && (coarsePointer || forceTouch || window.innerHeight <= 540);
  }

  function fit() {
    var availW, availH;
    var touchActive = coarsePointer || forceTouch || window.innerWidth <= 720;

    if (isMobileLandscape()) {
      // Горизонтальный телефон: крылья слева и справа по ~148px, по высоте весь 100dvh!
      var sideWings = Math.min(320, Math.max(276, window.innerWidth * 0.34));
      availW = Math.max(200, window.innerWidth - sideWings - 20);
      availH = Math.max(180, window.innerHeight - 14);
    } else if (touchActive) {
      // Портретный телефон: панель управления снизу ~210px + верхняя полоска ~48px
      availW = Math.max(220, window.innerWidth - 22);
      availH = Math.max(180, window.innerHeight - 275);
    } else if (document.fullscreenElement) {
      availW = Math.max(240, window.innerWidth - 28);
      availH = Math.max(180, window.innerHeight - 28);
    } else {
      availW = Math.max(240, window.innerWidth - 48);
      availH = Math.max(180, window.innerHeight - 165);
    }

    var s = Math.min(availW / canvas.width, availH / canvas.height);
    if (!touchActive && s >= 3) s = Math.floor(s);
    else if (!touchActive && s >= 2) s = Math.floor(s * 2) / 2;
    else s = Math.max(0.5, Math.round(s * 40) / 40);

    canvas.style.width = Math.round(canvas.width * s) + 'px';
    canvas.style.height = Math.round(canvas.height * s) + 'px';
  }

  function ensureBg(w, h, theme) {
    var key = w + 'x' + h + '_' + theme;
    if (!bgCache[key]) bgCache[key] = G.makeBackground(w, h, theme);
    bgCurrent = bgCache[key];
  }

  function setupMenuLayout() {
    setCanvasSize(MENU_W, MENU_H);
    UI.initBackdrop(MENU_W, MENU_H);
  }

  function setupCampaignLayout(theme) {
    GW = 15; GH = 15; FW = 240; FH = 240;
    setCanvasSize(FW + HUD_W, FH);
    ensureBg(FW, FH, theme || 'city');
  }

  function setupEndlessLayout() {
    GW = 25; GH = 25; FW = 400; FH = 400;
    setCanvasSize(FW + HUD_W, FH);
    ensureBg(FW, FH, 'citadel');
  }

  // ---- Поле и коллизии (с реальной проверкой 4 четвертей кирпича!) ----

  function cellIndex(cx, cy) { return cy * GW + cx; }
  function inField(cx, cy) { return cx >= 0 && cy >= 0 && cx < GW && cy < GH; }
  function tileAtPixel(px, py) {
    var cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
    if (!inField(cx, cy)) return T.TITAN;
    return field.type[cellIndex(cx, cy)];
  }
  function isBaseWall(cx, cy) {
    for (var i = 0; i < baseWalls.length; i++) {
      if (baseWalls[i][0] === cx && baseWalls[i][1] === cy) return true;
    }
    return false;
  }

  function solidTileForTank(t) {
    return t === T.STEEL || t === T.TITAN || t === T.WATER || t === T.BARREL || t === T.BASE || t === T.BASE_DEAD;
  }

  // Проверка AABB танка (16×16 или 32×32 Босса) с учётом четвертей кирпича (8×8)!
  function tankFits(x, y, ignore, sizeOverride) {
    var sz = sizeOverride || (ignore && ignore.size) || 16;
    if (x < 0 || y < 0 || x + sz > FW || y + sz > FH) return false;

    var x0 = Math.floor(x / CELL);
    var x1 = Math.floor((x + sz - 0.001) / CELL);
    var y0 = Math.floor(y / CELL);
    var y1 = Math.floor((y + sz - 0.001) / CELL);

    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (!inField(cx, cy)) return false;
        var idx = cellIndex(cx, cy);
        var tl = field.type[idx];
        if (solidTileForTank(tl)) return false;
        if (tl === T.BRICK) {
          var mask = field.brick[idx];
          for (var q = 0; q < 4; q++) {
            if (!(mask & (1 << q))) continue;
            var qx = cx * 16 + (q & 1) * 8;
            var qy = cy * 16 + (q >> 1) * 8;
            if (x < qx + 8 && x + sz > qx && y < qy + 8 && y + sz > qy) return false;
          }
        }
      }
    }

    for (var i = 0; i < tanks.length; i++) {
      var o = tanks[i];
      if (o === ignore || !o.alive) continue;
      var osz = o.size || 16;
      if (x < o.x + osz && x + sz > o.x && y < o.y + osz && y + sz > o.y) return false;
    }
    return true;
  }

  function tryMove(tk, dir, dist) {
    var d = DIR[dir];
    var moved = 0;
    while (moved < dist) {
      var step = Math.min(2, dist - moved);
      var nx = tk.x + d.x * step;
      var ny = tk.y + d.y * step;
      if (!tankFits(nx, ny, tk)) break;
      tk.x = nx; tk.y = ny;
      moved += step;
    }
    if (moved > 0.2) {
      tk.trackAcc = (tk.trackAcc || 0) + moved;
      if (tk.trackAcc >= 6) {
        tk.trackAcc = 0;
        addTrack(tk);
      }
    }
    return moved;
  }

  function addTrack(tk) {
    if (tracks.length > 110) tracks.shift();
    var sz = tk.size || 16;
    var vert = tk.dir === 'up' || tk.dir === 'down';
    if (vert) {
      tracks.push({ x: tk.x + 1, y: tk.y + sz / 2, w: 2, h: 3, alpha: 0.9 });
      tracks.push({ x: tk.x + sz - 3, y: tk.y + sz / 2, w: 2, h: 3, alpha: 0.9 });
    } else {
      tracks.push({ x: tk.x + sz / 2, y: tk.y + 1, w: 3, h: 2, alpha: 0.9 });
      tracks.push({ x: tk.x + sz / 2, y: tk.y + sz - 3, w: 3, h: 2, alpha: 0.9 });
    }
  }

  // Плавное прилипание к полуклетке (8 px) при поворотах — классический отзывчивый Battle City!
  function snapTurn(tk) {
    var grid = tk.isBoss ? 16 : 8;
    if (tk.dir === 'up' || tk.dir === 'down') {
      var tx = Math.round(tk.x / grid) * grid;
      if (Math.abs(tx - tk.x) <= 5 && tankFits(tx, tk.y, tk)) tk.x = tx;
    } else {
      var ty = Math.round(tk.y / grid) * grid;
      if (Math.abs(ty - tk.y) <= 5 && tankFits(tk.x, ty, tk)) tk.y = ty;
    }
  }

  function alignTank(tk, dt) {
    var grid = tk.isBoss ? 16 : 8;
    if (tk.dir === 'up' || tk.dir === 'down') {
      var tx = Math.round(tk.x / grid) * grid;
      if (tx !== tk.x) {
        var nx = tk.x + Math.sign(tx - tk.x) * Math.min(Math.abs(tx - tk.x), 95 * dt);
        if (tankFits(nx, tk.y, tk)) tk.x = nx;
      }
    } else {
      var ty = Math.round(tk.y / grid) * grid;
      if (ty !== tk.y) {
        var ny = tk.y + Math.sign(ty - tk.y) * Math.min(Math.abs(ty - tk.y), 95 * dt);
        if (tankFits(tk.x, ny, tk)) tk.y = ny;
      }
    }
  }

  function dirOpen(tk, dir) {
    var d = DIR[dir];
    return tankFits(tk.x + d.x * 3, tk.y + d.y * 3, tk);
  }

  function onIce(tk) {
    var half = (tk.size || 16) / 2;
    return tileAtPixel(tk.x + half, tk.y + half) === T.ICE;
  }

  function tankAtCell(cx, cy) {
    for (var i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (!tk.alive) continue;
      var sz = tk.size || 16;
      if (tk.x < (cx + 1) * 16 && tk.x + sz > cx * 16 && tk.y < (cy + 1) * 16 && tk.y + sz > cy * 16) return true;
    }
    return false;
  }

  function countEnemies() {
    var n = 0;
    for (var i = 0; i < tanks.length; i++) if (tanks[i].kind === 'enemy' && tanks[i].alive) n++;
    return n;
  }
  function countAllies() {
    var n = 0;
    for (var i = 0; i < tanks.length; i++) if (tanks[i].kind === 'ally' && tanks[i].alive) n++;
    return n;
  }
  function getActiveBoss() {
    for (var i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (tk.alive && (tk.isBoss || tk.type === 'miniboss')) return tk;
    }
    return null;
  }
  function coopCount() { return profile.players === 2 ? 2 : 1; }

  // ---- Загрузка карт ----

  function parseField(mapRows, centerBase) {
    field = { type: new Uint8Array(GW * GH), brick: new Uint8Array(GW * GH) };
    for (var y = 0; y < GH; y++) {
      var row = mapRows[y] || '';
      for (var x = 0; x < GW; x++) {
        var ch = row.charAt(x) || '.';
        var i = cellIndex(x, y);
        if (ch === 'b') { field.type[i] = T.BRICK; field.brick[i] = 15; }
        else if (ch === 's') field.type[i] = T.STEEL;
        else if (ch === 'T') field.type[i] = T.TITAN;
        else if (ch === 'w') field.type[i] = T.WATER;
        else if (ch === 't') field.type[i] = T.TREE;
        else if (ch === 'i') field.type[i] = T.ICE;
        else if (ch === 'x') field.type[i] = T.BARREL;
        else if (ch === 'E') { field.type[i] = T.BASE; baseCell = { x: x, y: y }; }
      }
    }
    if (centerBase) baseCell = centerBase;
    AI.reset();
  }

  function resetWorldLists() {
    tanks = []; bullets = []; powerups = []; particles = []; effects = []; popups = [];
    scorches = []; tracks = []; artilleryStrikes = []; spawnQueue = []; spawnWarnings = [];
    freezeTimer = 0; baseShieldTimer = 0; shake = 0; airStrike = null; toast = null; coinFlash = 0;
    spawnCount = 0; squadCounter = 0; spawnTimer = 0.35; hitStop = 0;
    baseWallsDamaged = false; stageDeaths = 0; stageStats = resetStageStats();
    baseTurret = null;
  }

  function loadCampaignStage(n) {
    runKind = 'campaign';
    stageIndex = n;
    stageNum = n + 1;
    level = BC.LEVELS[n];
    currentTheme = level.theme || 'city';
    setupCampaignLayout(currentTheme);

    baseCell = { x: 7, y: 14 };
    baseWalls = [[6, 13], [7, 13], [8, 13], [6, 14], [8, 14]];
    playerSpawns = [{ x: 5 * 16, y: 14 * 16 }, { x: 9 * 16, y: 14 * 16 }];
    spawnPoints = level.spawns.map(function (c) { return { x: c[0] * 16, y: c[1] * 16 }; });

    resetWorldLists();
    parseField(level.map, baseCell);

    // В кооперативе +20% врагов в очереди (но не дублируем босса)
    spawnQueue = level.enemies.split('');
    if (coopCount() === 2) {
      var extra = Math.max(2, Math.floor(spawnQueue.length * 0.2));
      var lastCh = spawnQueue[spawnQueue.length - 1];
      var isEndBoss = lastCh === 'B' || lastCh === 'M';
      for (var ex = 0; ex < extra; ex++) {
        var addCode = n < 10 ? 'p' : n < 25 ? 'a' : 'd';
        if (isEndBoss) spawnQueue.splice(spawnQueue.length - 1, 0, addCode);
        else spawnQueue.push(addCode);
      }
    }
    stageTotal = spawnQueue.length;
    baseAlive = true; baseDestroyed = false;
    makePlayersForStage();
    maybeStartAlly();

    tutorialTimer = stageNum === 1 ? 14 : 0;
    introTitle = t('stage') + ' ' + stageNum;
    introSub = levelName(level);
    mode = 'stage';
    timer = 2.0;
    A.stageStart();
  }

  function loadCustomStage(mapObj) {
    runKind = 'custom';
    customPlayMap = mapObj;
    stageIndex = 0; stageNum = 1;
    currentTheme = 'city';
    setupCampaignLayout('city');
    level = {
      chapter: 1, theme: 'city', name: 'CUSTOM MAP', nameRu: 'СВОЯ КАРТА',
      maxActive: 5, spawnRate: 1.85, bossName: null
    };
    baseCell = { x: 7, y: 14 };
    baseWalls = [[6, 13], [7, 13], [8, 13], [6, 14], [8, 14]];
    playerSpawns = [{ x: 5 * 16, y: 14 * 16 }, { x: 9 * 16, y: 14 * 16 }];
    spawnPoints = (mapObj.spawns && mapObj.spawns.length ? mapObj.spawns : [[1, 0], [7, 0], [13, 0]])
      .map(function (c) { return { x: c[0] * 16, y: c[1] * 16 }; });

    resetWorldLists();
    parseField(mapObj.map, baseCell);
    spawnQueue = 'bbfpabfpabspdfpabpaf'.split('');
    stageTotal = spawnQueue.length;
    baseAlive = true; baseDestroyed = false;
    makePlayersForStage();
    maybeStartAlly();

    introTitle = t('customShort');
    introSub = t('ready');
    mode = 'stage';
    timer = 1.6;
    A.stageStart();
  }

  function loadEndless() {
    runKind = 'endless';
    currentTheme = 'citadel';
    setupEndlessLayout();
    stageIndex = 0; stageNum = 1; level = null;

    baseCell = { x: 12, y: 12 };
    baseWalls = BC.ENDLESS_BASE_WALLS;
    playerSpawns = [{ x: 10 * 16, y: 15 * 16 }, { x: 14 * 16, y: 15 * 16 }];
    spawnPoints = BC.ENDLESS_SPAWNS.map(function (c) { return { x: c[0] * 16, y: c[1] * 16 }; });

    resetWorldLists();
    parseField(BC.ENDLESS_MAP, baseCell);

    endlessWave = 1; endlessKills = 0; endlessPerks = {}; vampKills = 0; runBonusHp = 0;
    spawnQueue = []; stageTotal = 0; spawnTimer = 0.8;
    baseAlive = true; baseDestroyed = false;
    makePlayersForStage();
    maybeStartAlly();

    introTitle = t('endlessTitle');
    introSub = t('survive');
    mode = 'stage';
    timer = 1.9;
    A.stageStart();
  }

  function startCampaign(fromIndex) {
    fromIndex = Math.max(0, Math.min(BC.MAX_STAGE - 1, fromIndex | 0));
    score = 0; earnedCoins = 0;
    lives = 2 + (profile.upgrades.lives || 0);
    runStars = [0, 0]; runBonusHp = 0;
    inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
    A.unlock();
    loadCampaignStage(fromIndex);
  }

  function startEndless() {
    score = 0; earnedCoins = 0;
    lives = 2 + (profile.upgrades.lives || 0);
    runStars = [0, 0]; runBonusHp = 0;
    inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
    A.unlock();
    loadEndless();
  }

  function startCustom(mapObj) {
    score = 0; earnedCoins = 0;
    lives = 2 + (profile.upgrades.lives || 0);
    runStars = [0, 0]; runBonusHp = 0;
    inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
    A.unlock();
    loadCustomStage(mapObj);
  }

  function restartRun() {
    if (runKind === 'endless') startEndless();
    else if (runKind === 'custom' && customPlayMap) startCustom(customPlayMap);
    else startCampaign(stageIndex);
  }

  // ---- Танки ----

  function playerMaxHp(p) {
    return 1 + (profile.upgrades.arm || 0) + (STAR_HP[p.star] || 0) + runBonusHp;
  }

  function createPlayer(index) {
    var sp = playerSpawns[index] || playerSpawns[0];
    var star = runStars[index] || 0;
    var p = {
      kind: 'player', side: 'player', team: 'good', index: index,
      type: index === 0 ? 'player' : 'player2',
      x: sp.x, y: sp.y, dir: 'up', size: 16,
      speed: PLAYER_SPEED * PROF.speedMult(),
      star: star, hp: 1, maxHp: 1, alive: true, out: false, respawn: 0,
      fireCd: 0, anim: 0, shield: 3, invuln: 0, hitFlash: 0, spawn: 0,
      recoil: 0, muzzle: 0, isBonus: false, slide: null, slideSpeed: 0
    };
    p.maxHp = playerMaxHp(p);
    p.hp = p.maxHp;
    return p;
  }

  function makePlayersForStage() {
    players = [];
    for (var i = 0; i < coopCount(); i++) {
      var p = createPlayer(i);
      players.push(p);
      tanks.push(p);
    }
  }

  function makeEnemy(type, x, y) {
    var stats = ENEMY[type] || ENEMY.basic;
    var isBoss = type === 'boss';
    var hp = stats.hp;
    if ((isBoss || type === 'miniboss') && level && level.bossHp) hp = level.bossHp;
    if (runKind === 'endless' && isBoss) hp = 14 + endlessWave * 2;
    if (coopCount() === 2 && (isBoss || type === 'miniboss')) hp = Math.round(hp * 1.35);

    return {
      kind: 'enemy', side: 'enemy', team: 'evil', type: type, isBoss: isBoss,
      x: x, y: y, dir: 'down', size: stats.size || 16,
      speed: stats.speed, hp: hp, maxHp: hp, alive: true,
      fireCd: 0.35, think: 0.2 + Math.random() * 0.3, blocked: false,
      anim: 0, spawn: isBoss ? 0.9 : 0.55, shield: isBoss ? 1.1 : 0.7, invuln: 0, hitFlash: 0,
      recoil: 0, muzzle: 0, isBonus: false, aimTimer: 0, aimLine: null, phase2: false
    };
  }

  function makeAlly(x, y) {
    return {
      kind: 'ally', side: 'ally', team: 'good', type: 'ally',
      x: x, y: y, dir: 'up', size: 16,
      speed: 68, hp: 3, maxHp: 3, alive: true,
      fireCd: 0, think: 0.15, blocked: false, anim: 0, spawn: 0.85,
      shield: 2.5, invuln: 0, hitFlash: 0, recoil: 0, muzzle: 0
    };
  }

  function findFreeSpotNear(cx, cy, maxR) {
    for (var r = 1; r <= maxR; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var x = cx + dx, y = cy + dy;
          if (!inField(x, y)) continue;
          if (tankFits(x * 16, y * 16, null, 16)) return { x: x * 16, y: y * 16 };
        }
      }
    }
    return null;
  }

  function spawnAlly() {
    if (countAllies() > 0) return false;
    var ax = baseCell.x, ay = baseCell.y;
    for (var i = 0; i < players.length; i++) {
      if (players[i] && players[i].alive) {
        ax = Math.round(players[i].x / 16); ay = Math.round(players[i].y / 16); break;
      }
    }
    var spot = findFreeSpotNear(ax, ay, 7) || findFreeSpotNear(baseCell.x, baseCell.y, 10);
    if (!spot) return false;
    tanks.push(makeAlly(spot.x, spot.y));
    return true;
  }

  function maybeStartAlly() {
    if ((profile.upgrades.ally || 0) >= 1) spawnAlly();
  }

  function respawnPlayer(i) {
    var sp = playerSpawns[i] || playerSpawns[0];
    if (!tankFits(sp.x, sp.y, null, 16)) {
      players[i].respawn = 0.25;
      return;
    }
    var p = createPlayer(i);
    p.shield = 3;
    players[i] = p;
    tanks.push(p);
  }

  // ---- Умения ----

  function abilityActive(id) {
    if (id === 'shield') {
      for (var i = 0; i < players.length; i++) if (players[i] && players[i].alive && players[i].shield > 0) return true;
      return false;
    }
    if (id === 'base') return baseShieldTimer > 0;
    if (id === 'freeze') return freezeTimer > 0;
    if (id === 'bomb') return !!airStrike;
    if (id === 'ally') return countAllies() > 0;
    return false;
  }

  function abilityFrac(id) {
    if (id === 'shield') {
      var best = 0;
      for (var i = 0; i < players.length; i++) if (players[i] && players[i].alive) best = Math.max(best, players[i].shield);
      return Math.min(1, best / Math.max(1, shieldMax));
    }
    if (id === 'base') return Math.min(1, baseShieldTimer / Math.max(1, baseShieldMax));
    if (id === 'freeze') return Math.min(1, freezeTimer / Math.max(1, freezeMax));
    if (id === 'bomb' && airStrike) return Math.max(0, 1 - airStrike.t / airStrike.dur);
    return 0;
  }

  function giveCharge(id) {
    if (!inventory.hasOwnProperty(id)) return;
    var maxC = PROF.maxCharges();
    if ((inventory[id] || 0) < maxC) {
      inventory[id]++;
      toast = { text: abilityName(id) + ' +1', t: 1.1, color: ABILITY_COLORS[id] };
    } else {
      addScore(500);
    }
  }

  function useAbility(id) {
    if (mode !== 'play' || !inventory.hasOwnProperty(id)) return false;
    if ((inventory[id] || 0) <= 0) {
      A.error();
      toast = { text: t('noAbility'), t: 0.9, color: '#ff7a6a' };
      return false;
    }
    if (id === 'ally' && countAllies() > 0) {
      A.error();
      toast = { text: t('allyActive'), t: 1.0, color: '#ff7a6a' };
      return false;
    }
    if (id === 'bomb' && airStrike) { A.error(); return false; }

    var mult = PROF.skillDurationMult();
    if (id === 'shield') {
      shieldMax = 10 * mult;
      for (var i = 0; i < players.length; i++) {
        if (players[i] && players[i].alive) players[i].shield = Math.max(players[i].shield, shieldMax);
      }
      A.shieldOn();
    } else if (id === 'base') {
      applyBaseShield(15 * mult);
      A.baseShield();
    } else if (id === 'freeze') {
      freezeMax = 8 * mult;
      freezeTimer = freezeMax;
      A.freeze();
    } else if (id === 'bomb') {
      startAirStrike();
      A.airstrike();
    } else if (id === 'ally') {
      if (!spawnAlly()) { A.error(); return false; }
      A.ally();
    }

    inventory[id]--;
    A.ability();
    toast = { text: abilityName(id), t: 1.0, color: ABILITY_COLORS[id] || '#ffd23f' };
    return true;
  }

  // Безопасная защита базы: выталкивает любой танк из восстанавливаемых клеток (нет софтлока!)
  function pushTanksOutOfWall(cx, cy) {
    var wx = cx * 16, wy = cy * 16;
    for (var i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (!tk.alive) continue;
      var sz = tk.size || 16;
      if (tk.x < wx + 16 && tk.x + sz > wx && tk.y < wy + 16 && tk.y + sz > wy) {
        var spot = findFreeSpotNear(cx, cy, 4);
        if (spot) { tk.x = spot.x; tk.y = spot.y; }
      }
    }
  }

  function applyBaseShield(dur) {
    baseShieldMax = dur || 15;
    baseShieldTimer = Math.max(baseShieldTimer, baseShieldMax);
    for (var i = 0; i < baseWalls.length; i++) {
      var cx = baseWalls[i][0], cy = baseWalls[i][1];
      var idx = cellIndex(cx, cy);
      if (field.type[idx] !== T.BASE && field.type[idx] !== T.BASE_DEAD) {
        field.type[idx] = T.TITAN;
        field.brick[idx] = 0;
        pushTanksOutOfWall(cx, cy);
      }
    }
    AI.markDirty();
  }

  function revertBaseWalls() {
    for (var i = 0; i < baseWalls.length; i++) {
      var cx = baseWalls[i][0], cy = baseWalls[i][1];
      var idx = cellIndex(cx, cy);
      if (field.type[idx] !== T.BASE && field.type[idx] !== T.BASE_DEAD) {
        field.type[idx] = T.BRICK;
        field.brick[idx] = 15;
        pushTanksOutOfWall(cx, cy);
      }
    }
    AI.markDirty();
  }

  // Диагональный пролёт звена из 3 самолётов с каскадными взрывами!
  function startAirStrike() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var targets = [];
    for (var i = 0; i < tanks.length; i++) {
      var e = tanks[i];
      if (e.kind === 'enemy' && e.alive) {
        var normX = dir > 0 ? e.x / FW : (FW - e.x) / FW;
        targets.push({ enemy: e, trigger: 0.22 + normX * 0.58, hit: false });
      }
    }
    // Декоративные каскадные взрывы по траектории
    var blasts = [];
    for (var k = 0; k < 8; k++) {
      blasts.push({
        trigger: 0.18 + k * 0.085,
        x: Math.round(24 + Math.random() * (FW - 48)),
        y: Math.round(24 + Math.random() * (FH - 48)),
        hit: false
      });
    }
    airStrike = {
      t: 0, dur: 1.85, dir: dir,
      y0: Math.round(FH * (0.18 + Math.random() * 0.16)),
      y1: Math.round(FH * (0.45 + Math.random() * 0.2)),
      targets: targets, blasts: blasts
    };
  }

  function updateAirStrike(dt) {
    if (!airStrike) return;
    airStrike.t += dt;
    var prog = airStrike.t / airStrike.dur;

    for (var i = 0; i < airStrike.targets.length; i++) {
      var tg = airStrike.targets[i];
      if (!tg.hit && prog >= tg.trigger) {
        tg.hit = true;
        var e = tg.enemy;
        if (e && e.alive) {
          if (e.isBoss || e.type === 'miniboss') {
            // Боссу авиаудар наносит мощный урон (6 HP), а не мгновенный ваншот!
            e.hp -= 6;
            e.hitFlash = 0.25;
            explosion(e.x + (e.size || 16) / 2, e.y + (e.size || 16) / 2, 1.5);
            if (e.hp <= 0) killEnemy(e, 0);
          } else {
            killEnemy(e, 0);
          }
        }
      }
    }
    for (var b = 0; b < airStrike.blasts.length; b++) {
      var bl = airStrike.blasts[b];
      if (!bl.hit && prog >= bl.trigger) {
        bl.hit = true;
        explosion(bl.x, bl.y, 0.85);
        A.explode(false);
      }
    }
    if (airStrike.t >= airStrike.dur) airStrike = null;
  }

  // ---- Взрывные бочки с цепной детонацией! ----

  function detonateBarrel(cx, cy, killerIdx) {
    var idx = cellIndex(cx, cy);
    if (field.type[idx] !== T.BARREL) return;
    field.type[idx] = T.EMPTY;
    var px = cx * 16 + 8, py = cy * 16 + 8;
    explosion(px, py, 1.85);
    addScorch(px, py);
    A.barrel();
    shake = Math.max(shake, 7);
    AI.markDirty();

    // Урон кирпичам и цепная детонация соседних бочек в радиусе 1 клетки
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        var nx = cx + dx, ny = cy + dy;
        if (!inField(nx, ny)) continue;
        var ni = cellIndex(nx, ny);
        if (field.type[ni] === T.BARREL) {
          detonateBarrel(nx, ny, killerIdx);
        } else if (field.type[ni] === T.BRICK && !isBaseWall(nx, ny)) {
          field.type[ni] = T.EMPTY; field.brick[ni] = 0;
          brickDebris(nx, ny, 0); brickDebris(nx, ny, 3);
        }
      }
    }

    // Урон всем танкам в радиусе 32px
    for (var i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (!tk.alive || tk.spawn > 0) continue;
      var half = (tk.size || 16) / 2;
      var dist = Math.hypot((tk.x + half) - px, (tk.y + half) - py);
      if (dist <= 34 + half * 0.5) {
        if (tk.kind === 'enemy') {
          tk.hp -= 3;
          tk.hitFlash = 0.2;
          if (tk.hp <= 0) killEnemy(tk, killerIdx);
        } else if (tk.kind === 'player' && tk.shield <= 0 && tk.invuln <= 0) {
          bulletHitPlayer(tk, { x: px, y: py });
        }
      }
    }
  }

  // ---- Бонусы (до 3 на поле + корректная зона спавна в Endless!) ----

  function dropPowerup() {
    if (powerups.length >= 3) powerups.shift();
    var type = DROP_TABLE[Math.floor(Math.random() * DROP_TABLE.length)];
    var spots = [];
    for (var cy = 1; cy < GH - 1; cy++) {
      for (var cx = 1; cx < GW - 1; cx++) {
        if (Math.abs(cx - baseCell.x) <= 2 && Math.abs(cy - baseCell.y) <= 2) continue;
        var tl = field.type[cellIndex(cx, cy)];
        if (tl !== T.EMPTY && tl !== T.ICE && tl !== T.TREE) continue;
        if (tankAtCell(cx, cy)) continue;
        spots.push({ x: cx, y: cy });
      }
    }
    var spot = spots.length ? spots[Math.floor(Math.random() * spots.length)] : { x: 2, y: 2 };
    powerups.push({ x: spot.x * 16, y: spot.y * 16, type: type, t: 0, life: 24, dead: false });
  }

  function updatePowerups(dt) {
    for (var i = 0; i < powerups.length; i++) {
      var pu = powerups[i];
      if (pu.dead) continue;
      pu.t += dt; pu.life -= dt;
      if (pu.life <= 0) { pu.dead = true; continue; }
      for (var j = 0; j < players.length; j++) {
        var p = players[j];
        if (!p || !p.alive) continue;
        if (p.x < pu.x + 16 && p.x + 16 > pu.x && p.y < pu.y + 16 && p.y + 16 > pu.y) {
          collectPowerup(pu, p);
          break;
        }
      }
    }
    var alive = [];
    for (var k = 0; k < powerups.length; k++) if (!powerups[k].dead) alive.push(powerups[k]);
    powerups = alive;
  }

  function collectPowerup(pu, p) {
    pu.dead = true;
    addScore(500, pu.x + 8, pu.y + 6);
    pickupBurst(pu.x + 8, pu.y + 8);
    if (pu.type === 'star') {
      if (p.star < 3) {
        var before = p.maxHp;
        p.star++;
        runStars[p.index] = p.star;
        p.maxHp = playerMaxHp(p);
        p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - before));
        A.starUp();
        if (p.star === 3) toast = { text: t('steelPierce'), t: 2.0, color: '#ffd23f' };
      } else {
        A.powerup();
        addScore(1000, pu.x + 8, pu.y + 6);
      }
    } else if (pu.type === 'life') {
      lives++;
      A.extraLife();
    } else {
      A.powerup();
      giveCharge(pu.type);
    }
  }

  // ---- Стрельба, рикошет и пробитие стали ----

  function fireTank(tk, opts) {
    opts = opts || {};
    if (tk.fireCd > 0 && !opts.sniper) return;

    var isPlayer = tk.kind === 'player';
    var maxB = isPlayer ? STAR_MAX_BULLETS[tk.star] : (tk.isBoss ? 6 : tk.type === 'heavy' || tk.type === 'miniboss' ? 3 : 1);
    var activeCnt = 0;
    for (var i = 0; i < bullets.length; i++) if (bullets[i].owner === tk) activeCnt++;
    if (activeCnt >= maxB && !opts.sniper) return;

    var d = DIR[tk.dir];
    var half = (tk.size || 16) / 2;
    var ocMult = isPlayer && endlessPerks.overclock ? (1 + 0.2 * endlessPerks.overclock) : 1;
    var speed = isPlayer
      ? PLAYER_BULLET_SPEED * PROF.bulletSpeedMult() * (tk.star >= 1 ? 1.12 : 1) * ocMult
      : opts.sniper ? 320
      : tk.kind === 'ally' ? 235
      : tk.isBoss ? 215 : ENEMY_BULLET_SPEED;

    var pierce = (isPlayer && tk.star >= 3) || !!tk.isBoss;
    var bounces = isPlayer && endlessPerks.ricochet ? endlessPerks.ricochet : 0;

    if (tk.isBoss) {
      // Босс стреляет из 2 главных стволов (+ 3-й по центру во 2-й фазе!)
      var offs = tk.phase2 ? [-8, 0, 8] : [-7, 7];
      for (var bi = 0; bi < offs.length; bi++) {
        bullets.push({
          x: tk.x + half + d.x * (half - 1) - d.y * offs[bi],
          y: tk.y + half + d.y * (half - 1) + d.x * offs[bi],
          dir: tk.dir, speed: speed, side: 'enemy', team: 'evil', owner: tk,
          pierce: true, bounces: 0, sniper: false, alive: true, pIdx: -1
        });
      }
      A.explode(false);
    } else {
      var shots = isPlayer ? STAR_SHOT[tk.star] : (tk.type === 'heavy' || tk.type === 'miniboss' ? 2 : 1);
      for (var s = 0; s < shots; s++) {
        var off = shots === 1 ? 0 : (s === 0 ? -4 : 4);
        bullets.push({
          x: tk.x + half + d.x * 7 - d.y * off,
          y: tk.y + half + d.y * 7 + d.x * off,
          dir: tk.dir, speed: speed, side: tk.side, team: tk.team, owner: tk,
          pierce: pierce, bounces: bounces, sniper: !!opts.sniper, alive: true,
          pIdx: isPlayer ? tk.index : -1
        });
      }
      if (isPlayer) { A.shoot(); INP.rumble(tk.index, 0.14, 0.06, 45); }
      else if (opts.sniper) A.sniperShot();
      else A.enemyShoot();
    }

    tk.recoil = 1;
    tk.muzzle = 0.08;
    tk.fireCd = isPlayer
      ? STAR_COOLDOWN[tk.star] / ocMult
      : tk.kind === 'ally' ? 0.5
      : tk.isBoss ? (tk.phase2 ? 0.65 : 0.9)
      : (ENEMY[tk.type] ? ENEMY[tk.type].fire : 1.0);
  }

  function updateBullets(dt) {
    for (var i = 0; i < bullets.length; i++) {
      var b = bullets[i];
      if (!b.alive) continue;
      var dist = b.speed * dt;
      var steps = Math.max(1, Math.ceil(dist / 3));
      var stepLen = dist / steps;
      var vx = b.vx != null ? b.vx : DIR[b.dir].x;
      var vy = b.vy != null ? b.vy : DIR[b.dir].y;

      for (var s = 0; s < steps && b.alive; s++) {
        b.x += vx * stepLen;
        b.y += vy * stepLen;
        if (b.x < 0 || b.y < 0 || b.x > FW || b.y > FH) { b.alive = false; break; }
        if (!b.overWalls && bulletHitsTile(b)) {
          if (b.alive) { vx = DIR[b.dir].x; vy = DIR[b.dir].y; continue; } // рикошет!
          break;
        }
        if (bulletHitsTank(b)) { b.alive = false; break; }
      }
    }
    collideBullets();
    var alive = [];
    for (var j = 0; j < bullets.length; j++) if (bullets[j].alive) alive.push(bullets[j]);
    bullets = alive;
  }

  var OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function bulletHitsTile(b) {
    var cx = Math.floor(b.x / CELL), cy = Math.floor(b.y / CELL);
    if (!inField(cx, cy)) { b.alive = false; return true; }
    var idx = cellIndex(cx, cy);
    var tl = field.type[idx];

    if (tl === T.BRICK) {
      if (b.side === 'ally') {
        spark(b.x, b.y, '#c9764a', 5);
        A.hit();
        b.alive = false;
        return true;
      }
      var qx = b.x - cx * CELL < 8 ? 0 : 1;
      var qy = b.y - cy * CELL < 8 ? 0 : 1;
      var bit = 1 << (qy * 2 + qx);
      if (!(field.brick[idx] & bit)) return false;
      damageBrick(idx, b);
      b.alive = false;
      return true;
    }

    if (tl === T.BARREL) {
      b.alive = false;
      detonateBarrel(cx, cy, b.pIdx);
      return true;
    }

    if (tl === T.STEEL) {
      if (b.pierce) {
        field.type[idx] = T.EMPTY;
        spawnBurst(cx * 16 + 8, cy * 16 + 8, 10, ['#d9e4f0', '#96a5b5', '#ffd23f'], 90, 90);
        A.steelBreak();
        AI.markDirty();
        b.alive = false;
        return true;
      }
      if (b.bounces > 0) {
        b.bounces--;
        b.dir = OPP[b.dir];
        b.x += DIR[b.dir].x * 4;
        b.y += DIR[b.dir].y * 4;
        spark(b.x, b.y, '#ffd23f', 6);
        A.steel();
        return true; // alive=true -> рикошет!
      }
      spark(b.x, b.y, '#cfe0f2', 6);
      A.steel();
      b.alive = false;
      return true;
    }

    if (tl === T.TITAN) {
      if (b.bounces > 0) {
        b.bounces--;
        b.dir = OPP[b.dir];
        b.x += DIR[b.dir].x * 4;
        b.y += DIR[b.dir].y * 4;
        spark(b.x, b.y, '#ffd23f', 6);
        A.steel();
        return true;
      }
      spark(b.x, b.y, '#ffd23f', 7);
      A.steel();
      b.alive = false;
      return true;
    }

    if (tl === T.BASE) {
      b.alive = false;
      if (baseShieldTimer > 0) { spark(b.x, b.y, '#8ce06a', 8); A.steel(); }
      else if (b.team === 'evil') destroyBase();
      else { spark(b.x, b.y, '#ffd23f', 6); A.steel(); }
      return true;
    }

    if (tl === T.BASE_DEAD) { b.alive = false; return true; }
    return false;
  }

  function damageBrick(idx, b) {
    var cx = idx % GW, cy = Math.floor(idx / GW);
    if (isBaseWall(cx, cy)) baseWallsDamaged = true;
    var qx = b.x - cx * CELL < 8 ? 0 : 1;
    var qy = b.y - cy * CELL < 8 ? 0 : 1;
    var mask = (b.dir === 'up' || b.dir === 'down') ? (qy === 0 ? 3 : 12) : (qx === 0 ? 5 : 10);
    var before = field.brick[idx];
    var after = before & ~mask;
    field.brick[idx] = after;
    for (var q = 0; q < 4; q++) if ((before & (1 << q)) && !(after & (1 << q))) brickDebris(cx, cy, q);
    if (after === 0) {
      field.type[idx] = T.EMPTY;
      field.brick[idx] = 0;
      AI.markDirty();
    }
    A.brick();
  }

  function bulletHitsTank(b) {
    for (var i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (!tk.alive || tk === b.owner || tk.team === b.team || tk.spawn > 0) continue;
      var sz = tk.size || 16;
      if (b.x > tk.x && b.x < tk.x + sz && b.y > tk.y && b.y < tk.y + sz) {
        if (tk.kind === 'player') bulletHitPlayer(tk, b);
        else if (tk.kind === 'ally') bulletHitAlly(tk, b);
        else hitEnemy(tk, b);
        return true;
      }
    }
    return false;
  }

  function bulletHitPlayer(p, b) {
    if (p.shield > 0 || p.invuln > 0) { spark(b.x, b.y, '#9ce7ff', 8); A.steel(); return; }
    p.hp--;
    p.hitFlash = 0.2;
    p.invuln = 1.1;
    if (p.hp > 0) { A.hit(); spark(b.x, b.y, '#ffd23f', 7); shake = Math.max(shake, 2.5); INP.rumble(p.index, 0.45, 0.55, 130); }
    else killPlayer(p);
  }

  function bulletHitAlly(a, b) {
    if (a.shield > 0 || a.invuln > 0) { spark(b.x, b.y, '#9ce7ff', 6); return; }
    a.hp--; a.hitFlash = 0.15; a.invuln = 0.6;
    if (a.hp > 0) { A.hit(); spark(b.x, b.y, '#bfe4ff', 6); }
    else { a.alive = false; explosion(a.x + 8, a.y + 8, 1.1); A.explode(false); }
  }

  function hitEnemy(e, b) {
    if (e.shield > 0) { spark(b.x, b.y, '#9ce7ff', 6); A.steel(); return; }
    e.hp--;
    e.hitFlash = 0.14;
    A.hit();
    // Мини-босс получает короткий щит на 1.2с на половине HP
    if (e.type === 'miniboss' && !e.phase2 && e.hp <= Math.ceil(e.maxHp / 2)) {
      e.phase2 = true;
      e.shield = 1.3;
      A.bossPhase();
    }
    if (e.hp > 0) return;
    killEnemy(e, b.pIdx);
  }

  function killEnemy(e, killerIdx) {
    if (!e.alive) return;
    e.alive = false;
    var sz = e.size || 16;
    var cx = e.x + sz / 2, cy = e.y + sz / 2;
    explosion(cx, cy, e.isBoss ? 2.4 : e.type === 'miniboss' ? 1.5 : 1.05);
    addScorch(cx, cy);
    A.explode(e.isBoss || e.type === 'miniboss');
    hitStop = Math.max(hitStop, e.isBoss ? 0.09 : 0.028);

    var pts = (ENEMY[e.type] ? ENEMY[e.type].score : 100);
    addScore(pts, cx, cy - 4);
    stageStats.byType[e.type] = (stageStats.byType[e.type] || 0) + 1;
    stageStats.ptsByType[e.type] = (stageStats.ptsByType[e.type] || 0) + pts;
    if (killerIdx === 0 || killerIdx === 1) stageStats.pKills[killerIdx]++;

    if (e.isBoss) {
      profile.coins += 3;
      coinFlash = 1.0;
      A.coin();
      PROF.save();
      popups.push({ x: cx, y: cy - 12, text: '+3 COINS', t: 0, color: '#ffd23f' });
    }
    if (e.isBonus) dropPowerup();

    // Перк Вампиризм в Endless
    if (runKind === 'endless' && endlessPerks.vampire) {
      vampKills++;
      if (vampKills >= 10) {
        vampKills = 0;
        for (var p = 0; p < players.length; p++) {
          if (players[p] && players[p].alive && players[p].hp < players[p].maxHp) {
            players[p].hp++;
            popups.push({ x: players[p].x + 8, y: players[p].y, text: '+1 HP', t: 0, color: '#8ce06a' });
          }
        }
      }
    }

    if (runKind === 'endless') {
      endlessKills++;
      var nextW = 1 + Math.floor(endlessKills / 8);
      if (nextW > endlessWave) {
        endlessWave = nextW;
        if (endlessWave > profile.endlessBestWave) {
          profile.endlessBestWave = endlessWave;
          PROF.save();
        }
        openEndlessPerkPicker();
      }
    }
  }

  function killPlayer(p) {
    if (!p || !p.alive) return;
    p.alive = false; p.hp = 0;
    stageDeaths++;
    // Страховка звёзд (апгрейд): теряется 1★ вместо всех!
    p.star = (profile.upgrades.starKeep || 0) >= 1 ? Math.max(0, p.star - 1) : 0;
    runStars[p.index] = p.star;
    explosion(p.x + 8, p.y + 8, 1.45);
    addScorch(p.x + 8, p.y + 8);
    A.explode(true);
    shake = Math.max(shake, 6);
    hitStop = Math.max(hitStop, 0.05);
    INP.rumble(p.index, 0.8, 0.95, 280);

    if (lives > 0) { lives--; p.respawn = 1.6; p.out = false; }
    else { p.out = true; p.respawn = 0; }

    var someone = false;
    for (var i = 0; i < players.length; i++) {
      if (players[i] && (players[i].alive || (!players[i].out && players[i].respawn > 0))) someone = true;
    }
    if (!someone && mode === 'play') { mode = 'dying'; timer = 1.3; }
  }

  function destroyBase() {
    if (!baseAlive || baseShieldTimer > 0) return;
    baseAlive = false; baseDestroyed = true;
    field.type[cellIndex(baseCell.x, baseCell.y)] = T.BASE_DEAD;
    explosion(baseCell.x * 16 + 8, baseCell.y * 16 + 8, 2.5);
    A.explode(true); shake = 10; hitStop = 0.08;
    INP.rumble(-1, 0.9, 1.0, 380);
    mode = 'basefall'; timer = 2.0;
  }

  function addScore(n, x, y) {
    if (!n) return;
    score += n;
    if (score > profile.bestScore) profile.bestScore = score;
    if (runKind === 'endless' && score > profile.endlessBest) profile.endlessBest = score;
    var coins = Math.floor(score / 1000);
    if (coins > earnedCoins) {
      profile.coins += coins - earnedCoins;
      earnedCoins = coins;
      coinFlash = 0.8;
      A.coin();
      PROF.save();
    }
    if (x != null) popups.push({ x: x, y: y, text: '+' + n, t: 0 });
  }

  // ---- Endless Roguelite Перки & Автотурель ----

  function openEndlessPerkPicker() {
    var pool = PERK_POOL.slice().sort(function () { return Math.random() - 0.5; });
    perkChoices = pool.slice(0, 3);
    perkIndex = 0;
    perkLock = 2.0;
    mode = 'perk';
    A.perk();
  }

  function applyPerk(idx) {
    if (perkLock > 0) return;
    var pk = perkChoices[idx];
    if (!pk) return;
    endlessPerks[pk.id] = (endlessPerks[pk.id] || 0) + 1;

    if (pk.id === 'repair') {
      applyBaseShield(10);
    } else if (pk.id === 'plating') {
      runBonusHp++;
      for (var i = 0; i < players.length; i++) {
        if (players[i] && players[i].alive) {
          players[i].maxHp = playerMaxHp(players[i]);
          players[i].hp = players[i].maxHp;
        }
      }
    } else if (pk.id === 'scavenger') {
      for (var c = 0; c < 2; c++) giveCharge(ABILITY_ORDER[Math.floor(Math.random() * 5)]);
    } else if (pk.id === 'turret') {
      baseTurret = { x: baseCell.x * 16 + 8, y: baseCell.y * 16 + 8, angle: 0, cd: 0.4 };
    } else if (pk.id === 'reserve') {
      lives++;
      A.extraLife();
    }

    A.buy();
    mode = 'play';
    toast = { text: t('wave') + ' ' + endlessWave + ' — ' + t('pk_' + pk.id + '_n'), t: 1.8, color: '#8ce06a' };

    // Каждые 5 волн в Endless появляется Босс-Дредноут!
    if (endlessWave % 5 === 0) {
      queueSpawn(12 * 16 - 8, 0, 'boss', true);
      A.bossWarn();
      toast = { text: t('bossIncoming'), t: 2.2, color: '#ff5d5d' };
    }
  }

  // ---- Навесные удары танка Артиллерия (красный круг -> смертельный взрыв!) ----

  function fireArtillery(e, tx, ty) {
    e.recoil = 1;
    e.muzzle = 0.12;
    A.enemyShoot();
    // Ограничиваем цель пределами поля
    tx = Math.max(12, Math.min(FW - 12, tx));
    ty = Math.max(12, Math.min(FH - 12, ty));
    artilleryStrikes.push({ x: tx, y: ty, r: 17, t: 0, dur: 1.55, owner: e });
  }

  function updateArtilleryStrikes(dt) {
    for (var i = artilleryStrikes.length - 1; i >= 0; i--) {
      var st = artilleryStrikes[i];
      st.t += dt;
      if (st.t < st.dur) continue;

      artilleryStrikes.splice(i, 1);
      explosion(st.x, st.y, 1.85);
      addScorch(st.x, st.y);
      A.barrel();
      shake = Math.max(shake, 6);

      // Если танк игрока или союзника стоит внутри красного круга — он мгновенно умирает (если нет щита/invuln)!
      for (var tIdx = 0; tIdx < tanks.length; tIdx++) {
        var tk = tanks[tIdx];
        if (!tk.alive || tk.spawn > 0 || tk.team !== 'good') continue;
        var dist = Math.hypot((tk.x + 8) - st.x, (tk.y + 8) - st.y);
        if (dist <= st.r + 5) {
          if (tk.shield > 0 || tk.invuln > 0) {
            spark(tk.x + 8, tk.y + 8, '#9ce7ff', 10);
            A.steel();
          } else if (tk.kind === 'player') {
            killPlayer(tk);
          } else if (tk.kind === 'ally') {
            tk.alive = false;
            explosion(tk.x + 8, tk.y + 8, 1.2);
          }
        }
      }

      // Детонируем взрывную бочку, если удар пришёлся рядом с ней (орла не трогаем!)
      var gcx = Math.floor(st.x / 16), gcy = Math.floor(st.y / 16);
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          var nx = gcx + dx, ny = gcy + dy;
          if (inField(nx, ny) && field.type[cellIndex(nx, ny)] === T.BARREL) {
            detonateBarrel(nx, ny, -1);
          }
        }
      }
    }
  }

  function updateBaseTurret(dt) {
    if (!baseTurret || !baseAlive) return;
    baseTurret.cd -= dt;
    var best = null, bestD = 235;
    for (var i = 0; i < tanks.length; i++) {
      var e = tanks[i];
      if (e.kind !== 'enemy' || !e.alive || e.spawn > 0) continue;
      var half = (e.size || 16) / 2;
      var d = Math.hypot((e.x + half) - baseTurret.x, (e.y + half) - baseTurret.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    var bHalf = (best.size || 16) / 2;
    var dx = (best.x + bHalf) - baseTurret.x;
    var dy = (best.y + bHalf) - baseTurret.y;
    var len = Math.max(1, Math.hypot(dx, dy));
    baseTurret.angle = Math.atan2(dy, dx) + Math.PI / 2;
    if (baseTurret.cd <= 0) {
      // Турель на форте стреляет поверх своих кирпичных стен (overWalls: true) по точному 360° вектору!
      bullets.push({
        x: baseTurret.x + (dx / len) * 10, y: baseTurret.y + (dy / len) * 10,
        dir: 'up', vx: dx / len, vy: dy / len, overWalls: true,
        speed: 295, side: 'ally', team: 'good', owner: baseTurret,
        pierce: false, bounces: 0, sniper: false, alive: true, pIdx: 0
      });
      A.shoot();
      baseTurret.cd = Math.max(0.38, 1.0 - (endlessPerks.turret || 1) * 0.18);
    }
  }

  // ---- Проработанная анти-кемп механика спавна (быстрее + фланговые ворота + залпы по 2!) ----

  function queueSpawn(x, y, type, isBonus) {
    spawnWarnings.push({ x: x, y: y, type: type, isBonus: !!isBonus, t: type === 'boss' ? 1.15 : 0.6 });
  }

  function pickSmartSpawnPoint(isBoss) {
    if (isBoss) {
      var bx = Math.floor(GW / 2) * 16 - 16;
      if (tankFits(bx, 0, null, 32)) return { x: bx, y: 0 };
      if (tankFits(Math.floor(GW / 2) * 16, 0, null, 32)) return { x: Math.floor(GW / 2) * 16, y: 0 };
      return null;
    }
    var free = [];
    for (var i = 0; i < spawnPoints.length; i++) {
      var pt = spawnPoints[i];
      var taken = false;
      for (var w = 0; w < spawnWarnings.length; w++) {
        if (spawnWarnings[w].x === pt.x && spawnWarnings[w].y === pt.y) taken = true;
      }
      if (taken || !tankFits(pt.x, pt.y, null, 16)) continue;
      var minPlayerDist = 9999;
      for (var p = 0; p < players.length; p++) {
        if (players[p] && players[p].alive) {
          minPlayerDist = Math.min(minPlayerDist, Math.hypot(players[p].x - pt.x, players[p].y - pt.y));
        }
      }
      free.push({ pt: pt, dist: minPlayerDist });
    }
    if (!free.length) return null;
    // Сортируем ворота от самых дальних от игроков к ближайшим — нельзя кемпить спавн!
    free.sort(function (a, b) { return b.dist - a.dist; });
    var topK = Math.min(free.length, Math.max(2, Math.ceil(free.length * 0.6)));
    return free[Math.floor(Math.random() * topK)].pt;
  }

  function updateSpawner(dt) {
    for (var i = spawnWarnings.length - 1; i >= 0; i--) {
      var sw = spawnWarnings[i];
      sw.t -= dt;
      if (sw.t <= 0) {
        var sz = sw.type === 'boss' ? 32 : 16;
        if (tankFits(sw.x, sw.y, null, sz)) {
          var en = makeEnemy(sw.type, sw.x, sw.y);
          en.isBonus = sw.isBonus;
          tanks.push(en);
          A.spawn();
          spawnWarnings.splice(i, 1);
        } else {
          sw.t = 0.2;
        }
      }
    }

    var activeAll = countEnemies() + spawnWarnings.length;

    if (runKind === 'endless') {
      spawnTimer -= dt;
      if (spawnTimer > 0) return;
      var maxActE = Math.min(8, 4 + Math.floor(endlessWave / 2) + (coopCount() === 2 ? 1 : 0));
      if (activeAll >= maxActE) return;
      var burstE = activeAll <= 1 ? 2 : 1;
      for (var be = 0; be < burstE; be++) {
        var pt = pickSmartSpawnPoint(false);
        if (!pt) break;
        queueSpawn(pt.x, pt.y, endlessEnemyType(), spawnCount % 4 === 3);
        spawnCount++;
      }
      spawnTimer = Math.max(0.75, 1.95 - endlessWave * 0.08) * (0.82 + Math.random() * 0.38);
      return;
    }

    if (!spawnQueue.length) return;
    spawnTimer -= dt;
    if (spawnTimer > 0) return;

    var maxAct = (level ? level.maxActive : 4) + (coopCount() === 2 ? 1 : 0);
    if (activeAll >= maxAct) return;

    // Залп по 2 танка только если поле почти пустое (<= 1 врага), дальше — по одному с разных ворот
    var burst = (spawnQueue.length >= 2 && spawnQueue[0] !== 'B' && spawnQueue[1] !== 'B' && activeAll <= 1) ? 2 : 1;
    var spawnedAny = false;

    for (var bIdx = 0; bIdx < burst; bIdx++) {
      if (!spawnQueue.length) break;
      var nextCode = spawnQueue[0];
      var isBoss = nextCode === 'B';
      if (isBoss && (countEnemies() + spawnWarnings.length) > 2) break;

      var spot = pickSmartSpawnPoint(isBoss);
      if (!spot) break;

      spawnQueue.shift();
      var type = CODES[nextCode] || 'basic';
      var isBonus = !isBoss && (spawnCount % 4 === 3 || type === 'miniboss');
      queueSpawn(spot.x, spot.y, type, isBonus);
      spawnCount++;
      squadCounter++;
      spawnedAny = true;

      if (isBoss) {
        A.bossWarn();
        toast = { text: t('bossIncoming'), t: 2.2, color: '#ff5d5d' };
        A.startMusic('boss');
        break;
      }
    }

    if (!spawnedAny) { spawnTimer = 0.25; return; }

    var baseRate = (level ? level.spawnRate : 1.6) * (coopCount() === 2 ? 0.9 : 1.0);
    if (squadCounter >= 6 && spawnQueue.length > 0) {
      squadCounter = 0;
      spawnTimer = baseRate + 0.95;
    } else {
      spawnTimer = baseRate * (0.8 + Math.random() * 0.4);
    }
  }

  function endlessEnemyType() {
    var w = endlessWave;
    var pool = ['basic', 'fast', 'power'];
    if (w >= 2) pool.push('armor', 'sniper', 'artillery');
    if (w >= 3) pool.push('sapper', 'fast', 'artillery');
    if (w >= 4) pool.push('heavy', 'armor', 'sniper', 'artillery');
    if (w >= 6) pool.push('heavy', 'sapper', 'power', 'artillery');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function onBossPhase2(boss) {
    A.bossPhase();
    shake = Math.max(shake, 6);
    toast = { text: t('waveIncoming'), t: 1.6, color: '#ff5d5d' };
    // Призыв 2 быстрых/штурмовых охранников по флангам
    for (var i = 0; i < 2; i++) {
      var pt = pickSmartSpawnPoint(false);
      if (pt) queueSpawn(pt.x, pt.y, i === 0 ? 'fast' : 'power', i === 1);
    }
  }

  // ---- Завершение этапа / игры ----

  function stageClear() {
    mode = 'clear';
    timer = 0.5; // минимальная защита от случайного пропуска
    var clearBonus = (level && level.bossName) ? 2500 : 1000;
    stageStats.clearBonus = clearBonus;
    addScore(clearBonus);

    // MVP-бонус в кооперативе
    if (players.length > 1 && stageStats.pKills[0] !== stageStats.pKills[1]) {
      stageStats.mvp = stageStats.pKills[0] > stageStats.pKills[1] ? 0 : 1;
      addScore(1000);
    }

    // Звёздный рейтинг этапа (1..3★)
    stageStars = (!baseWallsDamaged && stageDeaths === 0) ? 3 : (stageDeaths <= 1 ? 2 : 1);

    if (runKind === 'campaign') {
      profile.completed[stageNum] = Math.max(profile.completed[stageNum] || 0, stageStars);
      if (stageNum < BC.MAX_STAGE) profile.unlocked = Math.max(profile.unlocked, stageNum + 1);
      else profile.unlocked = BC.MAX_STAGE;
      PROF.save();
    }
    A.stopMusic();
    A.stageClear();
  }

  function continueAfterClear() {
    if (mode !== 'clear' || timer > 0) return;
    if (runKind === 'custom') {
      openEditor();
      return;
    }
    var next = stageIndex + 1;
    if (next >= BC.MAX_STAGE) {
      mode = 'victory';
      PROF.save();
      A.stopMusic();
      A.stageClear();
    } else {
      loadCampaignStage(next);
    }
  }

  function gameOver() {
    mode = 'gameover';
    if (runKind === 'endless' && score > profile.endlessBest) profile.endlessBest = score;
    PROF.save();
    A.stopMusic();
    A.gameOver();
  }

  function collideBullets() {
    for (var i = 0; i < bullets.length; i++) {
      var a = bullets[i]; if (!a.alive) continue;
      for (var j = i + 1; j < bullets.length; j++) {
        var b = bullets[j]; if (!b.alive || a.team === b.team) continue;
        if (Math.abs(a.x - b.x) < 6 && Math.abs(a.y - b.y) < 6) {
          a.alive = false; b.alive = false;
          spark((a.x + b.x) / 2, (a.y + b.y) / 2, '#fff3b0', 6);
          A.hit();
          break;
        }
      }
    }
  }

  // ---- Эффекты ----

  function updateFx(dt) {
    var i;
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      if (p.drag) p.vx *= Math.pow(p.drag, dt * 60);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (i = effects.length - 1; i >= 0; i--) {
      effects[i].t += dt;
      if (effects[i].t >= effects[i].dur) effects.splice(i, 1);
    }
    for (i = popups.length - 1; i >= 0; i--) {
      popups[i].t += dt; popups[i].y -= dt * 18;
      if (popups[i].t > 1.1) popups.splice(i, 1);
    }
    for (i = scorches.length - 1; i >= 0; i--) {
      scorches[i].life -= dt;
      if (scorches[i].life <= 0) scorches.splice(i, 1);
    }
    for (i = tracks.length - 1; i >= 0; i--) {
      tracks[i].alpha -= dt * 0.22;
      if (tracks[i].alpha <= 0) tracks.splice(i, 1);
    }
  }

  function addScorch(x, y) {
    if (scorches.length > 35) scorches.shift();
    scorches.push({ x: x, y: y, life: 12 });
  }

  function spawnBurst(x, y, count, colors, spread, gravity) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = Math.random() * (spread || 90);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.25 + Math.random() * 0.45, maxLife: 0.7,
        size: Math.random() < 0.4 ? 2 : 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        g: gravity == null ? 20 : gravity, drag: 0.94
      });
    }
  }
  function brickDebris(cx, cy, q) {
    spawnBurst(cx * 16 + (q & 1) * 8 + 4, cy * 16 + ((q >> 1) & 1) * 8 + 4, 3, ['#c9764a', '#a9522b', '#6f2f14'], 70, 140);
  }
  function spark(x, y, color, count) {
    for (var i = 0; i < (count || 6); i++) {
      var a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 80;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.12 + Math.random() * 0.2, maxLife: 0.32, size: 1, color: color, g: 0, drag: 0.9 });
    }
  }
  function pickupBurst(x, y) { spawnBurst(x, y, 14, ['#ffe27a', '#ffd23f', '#ffffff', '#ffb020'], 110, -10); }
  function explosion(x, y, scale) {
    var s = scale || 1;
    effects.push({ x: x, y: y, t: 0, dur: 0.34 + 0.12 * s, scale: s });
    spawnBurst(x, y, Math.round(9 * s), ['#fff3b0', '#ffbb1c', '#ff5a1a', '#8c2a0c'], 120 * s, 40);
    shake = Math.min(8, shake + 1.5 * s);
  }

  // ---- Обновление симуляции ----

  function update(dt) {
    time += dt;
    INP.pollGamepads();

    if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
      UI.updateMenuBackdrop(dt, CW, CH, time);
      if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
      A.setEngineActive(false);
      return;
    }
    if (mode === 'editor' || mode === 'pause' || mode === 'perk') {
      if (mode === 'perk' && perkLock > 0) perkLock = Math.max(0, perkLock - dt);
      if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
      A.setEngineActive(false);
      return;
    }

    // Короткий hit-stop для сочности взрывов
    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - dt);
      return;
    }

    updateFx(dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 13);
    if (coinFlash > 0) coinFlash -= dt;
    if (tutorialTimer > 0 && mode === 'play') tutorialTimer -= dt;
    if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }

    if (mode === 'stage') {
      timer -= dt;
      if (timer <= 0) {
        mode = 'play';
        var trk = runKind === 'endless' ? 'boss' : (level ? BC.CHAPTERS[level.chapter - 1].music : 'battle');
        A.startMusic(trk);
      }
      return;
    }

    if (mode === 'clear') {
      if (timer > 0) timer -= dt;
      A.setEngineActive(false);
      return;
    }
    if (mode === 'dying' || mode === 'basefall') {
      timer -= dt;
      A.setEngineActive(false);
      if (timer <= 0) gameOver();
      return;
    }
    if (mode === 'play') updatePlay(dt);
  }

  function buildAiWorld() {
    return {
      GW: GW, GH: GH, T: T, field: field, baseCell: baseCell,
      players: players, tanks: tanks, audio: A,
      dirOpen: dirOpen, tryMove: tryMove, snapTurn: snapTurn, alignTank: alignTank,
      fireTank: fireTank, fireArtillery: fireArtillery, onBossPhase2: onBossPhase2
    };
  }

  function updatePlay(dt) {
    if (freezeTimer > 0) freezeTimer = Math.max(0, freezeTimer - dt);
    if (baseShieldTimer > 0) {
      baseShieldTimer -= dt;
      if (baseShieldTimer <= 0) { baseShieldTimer = 0; revertBaseWalls(); }
    }

    // Респаун игроков
    var i;
    for (i = 0; i < players.length; i++) {
      var p = players[i];
      if (p && !p.alive && !p.out && p.respawn > 0) {
        p.respawn -= dt;
        if (p.respawn <= 0) { p.respawn = 0; respawnPlayer(i); }
      }
    }

    var anyPlayerMoving = false;
    for (i = 0; i < players.length; i++) {
      if (players[i] && players[i].alive) {
        if (updatePlayer(players[i], dt)) anyPlayerMoving = true;
      }
    }
    A.setEngineActive(anyPlayerMoving);

    // ИИ врагов и союзников
    var aiW = buildAiWorld();
    AI.ensureFlows(aiW, dt);

    for (i = 0; i < tanks.length; i++) {
      var tk = tanks[i];
      if (!tk.alive || tk.kind === 'player') continue;
      if (tk.hitFlash > 0) tk.hitFlash -= dt;
      if (tk.invuln > 0) tk.invuln -= dt;
      if (tk.recoil > 0) tk.recoil = Math.max(0, tk.recoil - dt * 7);
      if (tk.muzzle > 0) tk.muzzle = Math.max(0, tk.muzzle - dt);
      if (tk.shield > 0) tk.shield = Math.max(0, tk.shield - dt);

      // Дым из подбитых бронетанков / боссов
      if (tk.maxHp >= 3 && tk.hp === 1 && Math.random() < dt * 7) {
        particles.push({
          x: tk.x + (tk.size || 16) / 2 + (Math.random() - 0.5) * 6,
          y: tk.y + (tk.size || 16) / 2,
          vx: (Math.random() - 0.5) * 8, vy: -12 - Math.random() * 8,
          life: 0.45, maxLife: 0.45, size: 2, color: '#6b7280', g: -8, drag: 0.96
        });
      }

      if (tk.spawn > 0) { tk.spawn -= dt; continue; }
      if (tk.kind === 'ally') AI.updateAlly(aiW, tk, dt);
      else if (freezeTimer <= 0) AI.updateEnemy(aiW, tk, dt);
    }

    updateBaseTurret(dt);
    updateArtilleryStrikes(dt);
    updateBullets(dt);
    updatePowerups(dt);
    updateSpawner(dt);
    updateAirStrike(dt);

    // КРИТИЧНЫЙ ФИКС: очистка мёртвых танков (предотвращает утечку памяти в Endless!)
    var aliveTanks = [];
    for (i = 0; i < tanks.length; i++) {
      if (tanks[i].alive) aliveTanks.push(tanks[i]);
    }
    tanks = aliveTanks;

    // Синхронизация мобильных кнопок умений
    INP.syncTouchSkills(inventory, {
      shield: abilityActive('shield'), base: abilityActive('base'),
      freeze: abilityActive('freeze'), bomb: abilityActive('bomb'), ally: abilityActive('ally')
    });

    if (mode !== 'play') return;
    if ((runKind === 'campaign' || runKind === 'custom') && countEnemies() === 0 && spawnQueue.length === 0 && spawnWarnings.length === 0) {
      stageClear();
    }
  }

  function updatePlayer(p, dt) {
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 8);
    if (p.muzzle > 0) p.muzzle = Math.max(0, p.muzzle - dt);
    if (p.spawn > 0) { p.spawn -= dt; return false; }

    var moving = false;
    var dir = INP.getPlayerDir(p.index);
    if (dir) {
      if (dir !== p.dir) { p.dir = dir; snapTurn(p); }
      var moved = tryMove(p, dir, p.speed * dt);
      if (moved > 0.01) {
        moving = true;
        p.anim += dt * 16;
        alignTank(p, dt);
        if (onIce(p)) { p.slide = dir; p.slideSpeed = p.speed; }
        else p.slide = null;
      }
    } else if (p.slide && onIce(p)) {
      p.slideSpeed *= Math.pow(0.05, dt);
      if (p.slideSpeed > 8) { tryMove(p, p.slide, p.slideSpeed * dt); p.anim += dt * 8; }
      else p.slide = null;
    } else {
      p.slide = null;
    }

    if (INP.isFireDown(p.index)) fireTank(p);
    return moving;
  }

  // ---- Меню, Редактор карт и Модалка кода ----

  function titleItems() {
    return [
      { id: 'campaign', label: t('campaign') + ' (' + profile.unlocked + '/50)' },
      { id: 'levels',   label: t('levels') },
      { id: 'endless',  label: t('endless') },
      { id: 'upgrades', label: t('upgrades') },
      { id: 'editor',   label: t('editor') },
      { id: 'players',  label: t('players') + ': ' + (profile.players === 2 ? '2' : '1') }
    ];
  }

  function goMenu() {
    mode = 'title'; menuIndex = 0;
    A.stopMusic();
    PROF.save();
    setupMenuLayout();
  }

  function initEditorGrid(mapObj) {
    editor.grid = [];
    for (var y = 0; y < 15; y++) {
      var row = [];
      for (var x = 0; x < 15; x++) row.push(mapObj && mapObj.map && mapObj.map[y] ? mapObj.map[y].charAt(x) || '.' : '.');
      editor.grid.push(row);
    }
    if (mapObj && mapObj.spawns) {
      mapObj.spawns.forEach(function (c) {
        if (c[1] >= 0 && c[1] < 15 && c[0] >= 0 && c[0] < 15) editor.grid[c[1]][c[0]] = 'S';
      });
    } else {
      editor.grid[0][1] = 'S'; editor.grid[0][7] = 'S'; editor.grid[0][13] = 'S';
    }
    enforceEditorBase();
  }

  function enforceEditorBase() {
    editor.grid[14][7] = 'E';
    var walls = [[6, 13], [7, 13], [8, 13], [6, 14], [8, 14]];
    walls.forEach(function (c) {
      if (editor.grid[c[1]][c[0]] === '.') editor.grid[c[1]][c[0]] = 'b';
    });
    [[5, 14], [5, 13], [9, 14], [9, 13]].forEach(function (c) { editor.grid[c[1]][c[0]] = '.'; });
  }

  function exportEditorMap() {
    enforceEditorBase();
    var map = [], spawns = [];
    for (var y = 0; y < 15; y++) {
      var line = '';
      for (var x = 0; x < 15; x++) {
        var ch = editor.grid[y][x];
        if (ch === 'S') { spawns.push([x, y]); line += '.'; }
        else line += ch;
      }
      map.push(line);
    }
    if (!spawns.length) spawns = [[1, 0], [7, 0], [13, 0]];
    return { map: map, spawns: spawns };
  }

  function encodeMapCode(obj) {
    var rows = obj.map.map(function (r) { return r.split(''); });
    (obj.spawns || []).forEach(function (c) { if (rows[c[1]]) rows[c[1]][c[0]] = 'S'; });
    var raw = rows.map(function (r) { return r.join(''); }).join('');
    try { return 'SC3:' + btoa(raw); } catch (e) { return 'SC3RAW:' + raw; }
  }

  function decodeMapCode(str) {
    str = String(str || '').trim();
    var raw = '';
    if (str.indexOf('SC3:') === 0) {
      try { raw = atob(str.slice(4)); } catch (e) { return null; }
    } else if (str.indexOf('SC3RAW:') === 0) {
      raw = str.slice(7);
    } else return null;
    if (raw.length !== 225) return null;
    var map = [], spawns = [];
    for (var y = 0; y < 15; y++) {
      var line = '';
      for (var x = 0; x < 15; x++) {
        var ch = raw.charAt(y * 15 + x);
        if ('.bsTwitxES'.indexOf(ch) < 0) return null;
        if (ch === 'S') { spawns.push([x, y]); line += '.'; }
        else line += ch;
      }
      map.push(line);
    }
    return { map: map, spawns: spawns.length ? spawns : [[1, 0], [7, 0], [13, 0]] };
  }

  function openEditor() {
    mode = 'editor';
    A.stopMusic();
    setupMenuLayout();
    var saved = PROF.loadCustomMap(editor.slot);
    if (!editor.grid.length) initEditorGrid(saved);
  }

  function paintEditorAt(px, py, rightClick) {
    var gx = Math.floor((px - 12) / 16);
    var gy = Math.floor((py - 28) / 16);
    if (gx < 0 || gy < 0 || gx >= 15 || gy >= 15) return;
    // Защита орла и слотов спавна игроков
    if (gy === 14 && (gx === 7 || gx === 5 || gx === 9)) return;
    if (gy === 13 && (gx === 5 || gx === 9)) return;
    var ch = rightClick ? '.' : editor.brush;
    editor.grid[gy][gx] = ch;
    if (editor.mirror) {
      var mx = 14 - gx;
      if (!(gy >= 13 && (mx === 5 || mx === 7 || mx === 9))) editor.grid[gy][mx] = ch;
    }
    enforceEditorBase();
    A.paint();
  }

  function openCodeModal() {
    var modal = document.getElementById('codeModal');
    var text = document.getElementById('codeModalText');
    var msg = document.getElementById('codeModalMsg');
    if (!modal || !text) return;
    text.value = encodeMapCode(exportEditorMap());
    if (msg) msg.textContent = '';
    modal.hidden = false;
    text.focus(); text.select();
  }

  function closeCodeModal() {
    var modal = document.getElementById('codeModal');
    if (modal) modal.hidden = true;
  }

  function setLanguage(code) {
    lang = code === 'en' ? 'en' : 'ru';
    profile.lang = lang;
    PROF.save();
    BC.syncDomLang(lang);
    A.menuMove();
  }

  function toggleMusic() {
    var on = A.toggleMusic();
    profile.musicOn = on;
    PROF.save();
    var btn = document.getElementById('btnMusic');
    if (btn) btn.classList.toggle('off', !on);
  }

  function toggleSfx() {
    var on = A.toggleSfx();
    profile.sfxOn = on;
    PROF.save();
    var btn = document.getElementById('btnSfx');
    if (btn) btn.classList.toggle('off', !on);
  }

  function toggleTouchMode() {
    forceTouch = !forceTouch;
    document.body.classList.toggle('touch-on', forceTouch);
    var btn = document.getElementById('btnTouch');
    if (btn) btn.classList.toggle('on', forceTouch);
    fit();
  }

  function toggleFullscreen() {
    var el = document.getElementById('cabinet');
    if (!el) return;
    if (!document.fullscreenElement) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { var r = req.call(el); if (r && r.catch) r.catch(function () {}); }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  }

  function togglePause() {
    if (mode === 'play') { mode = 'pause'; A.pause(); A.stopMusic(); }
    else if (mode === 'pause') {
      mode = 'play';
      var trk = runKind === 'endless' ? 'boss' : (level ? BC.CHAPTERS[level.chapter - 1].music : 'battle');
      A.startMusic(trk);
    }
  }

  // ---- Навигация по меню ----

  function menuBack() {
    if (mode === 'levels' || mode === 'upgrades' || mode === 'editor') {
      mode = 'title'; A.menuMove();
    }
  }

  function menuMoveByDir(dir) {
    A.menuMove();
    if (mode === 'title') {
      var len = titleItems().length;
      if (dir === 'up') menuIndex = (menuIndex + len - 1) % len;
      else if (dir === 'down') menuIndex = (menuIndex + 1) % len;
      else if ((dir === 'left' || dir === 'right') && titleItems()[menuIndex].id === 'players') {
        profile.players = profile.players === 2 ? 1 : 2; PROF.save();
      }
    } else if (mode === 'levels') {
      var local = levelIndex % 10;
      var x = local % 5, y = Math.floor(local / 5);
      if (dir === 'left') x = (x + 4) % 5;
      else if (dir === 'right') x = (x + 1) % 5;
      else if (dir === 'up' || dir === 'down') y = (y + 1) % 2;
      levelIndex = levelChapter * 10 + y * 5 + x;
    } else if (mode === 'upgrades') {
      var cols = 2, n = PROF.DEFS.length;
      var ux = upgradeIndex % cols, uy = Math.floor(upgradeIndex / cols);
      if (dir === 'left' || dir === 'right') ux = 1 - ux;
      else if (dir === 'up') uy = (uy + 2) % 3;
      else if (dir === 'down') uy = (uy + 1) % 3;
      upgradeIndex = Math.min(n - 1, uy * cols + ux);
    }
  }

  function menuActivate() {
    if (mode === 'title') {
      var it = titleItems()[menuIndex];
      if (!it) return;
      if (it.id === 'campaign') startCampaign(profile.unlocked - 1);
      else if (it.id === 'levels') {
        mode = 'levels';
        levelIndex = Math.min(BC.MAX_STAGE - 1, Math.max(0, profile.unlocked - 1));
        levelChapter = Math.floor(levelIndex / 10);
      }
      else if (it.id === 'endless') startEndless();
      else if (it.id === 'upgrades') { mode = 'upgrades'; upgradeIndex = 0; }
      else if (it.id === 'editor') openEditor();
      else if (it.id === 'players') { profile.players = profile.players === 2 ? 1 : 2; PROF.save(); A.menuMove(); }
    } else if (mode === 'levels') {
      if (levelIndex + 1 <= profile.unlocked) startCampaign(levelIndex);
      else A.error();
    } else if (mode === 'upgrades') {
      if (PROF.buyUpgrade(upgradeIndex)) A.buy(); else A.error();
    }
  }

  // ---- Сборка объекта состояния для UI ----

  var actions = {
    setLanguage: setLanguage,
    menuBack: menuBack,
    togglePause: togglePause,
    restartRun: restartRun,
    goMenu: goMenu,
    continueClear: continueAfterClear,
    pickPerk: applyPerk,
    menuPick: function (idx) { menuIndex = idx; A.menuMove(); menuActivate(); },
    setChapter: function (ci) { levelChapter = ci; levelIndex = ci * 10; A.menuMove(); },
    pickLevel: function (idx) {
      levelIndex = idx;
      if (idx + 1 <= profile.unlocked) startCampaign(idx); else A.error();
    },
    buyUpgrade: function (idx) {
      upgradeIndex = idx;
      if (PROF.buyUpgrade(idx)) A.buy(); else A.error();
    },
    editorBrush: function (ch) { editor.brush = ch; A.menuMove(); },
    editorMirror: function () { editor.mirror = !editor.mirror; A.menuMove(); },
    editorClear: function () { initEditorGrid(null); A.menuMove(); },
    editorSelectSlot: function (si) {
      editor.slot = si;
      var m = PROF.loadCustomMap(si);
      if (m) { initEditorGrid(m); toast = { text: t('ed_loaded'), t: 1.2, color: '#5ad1ff' }; }
      A.menuMove();
    },
    editorSave: function () {
      PROF.saveCustomMap(editor.slot, exportEditorMap());
      toast = { text: t('ed_saved'), t: 1.4, color: '#8ce06a' };
      A.buy();
    },
    editorCode: openCodeModal,
    editorPlay: function () { startCustom(exportEditorMap()); },
    swapPads: function () {
      INP.swapGamepads();
      toast = { text: t('padSwap'), t: 1.6, color: '#5ad1ff' };
      A.menuMove();
    }
  };

  function renderFrame() {
    UI.render(ctx, {
      mode: mode, time: time, timer: timer, lang: lang,
      CW: CW, CH: CH, FW: FW, FH: FH, GW: GW, GH: GH, HUD_W: HUD_W, T: T, DIR: DIR,
      runKind: runKind, stageNum: stageNum, maxStage: BC.MAX_STAGE, stageTotal: stageTotal,
      level: level, theme: currentTheme, bgCurrent: bgCurrent,
      score: score, lives: lives, players: players, tanks: tanks, bullets: bullets,
      powerups: powerups, particles: particles, effects: effects, popups: popups,
      scorches: scorches, tracks: tracks, artilleryStrikes: artilleryStrikes, field: field, baseCell: baseCell, baseAlive: baseAlive,
      baseShieldTimer: baseShieldTimer, freezeTimer: freezeTimer, airStrike: airStrike,
      spawnPoints: spawnPoints, spawnQueue: spawnQueue, spawnWarnings: spawnWarnings,
      enemiesAlive: countEnemies(), activeBoss: getActiveBoss(), baseTurret: baseTurret,
      toast: toast, coinFlash: coinFlash, shake: shake, tutorialTimer: tutorialTimer,
      inventory: inventory, abilityOrder: ABILITY_ORDER, abilityColors: ABILITY_COLORS,
      abilityActive: abilityActive, abilityFrac: abilityFrac, isBaseWall: isBaseWall,
      endlessWave: endlessWave, endlessKills: endlessKills, endlessPerks: endlessPerks,
      perkChoices: perkChoices, perkIndex: perkIndex, perkLock: perkLock,
      stageStats: stageStats, stageStars: stageStars,
      introTitle: introTitle, introSub: introSub,
      titleItems: titleItems(), menuIndex: menuIndex,
      levelChapter: levelChapter, levelIndex: levelIndex, upgradeIndex: upgradeIndex,
      editor: editor, profile: profile, coarsePointer: coarsePointer || forceTouch,
      pads: INP.getConnectedPads(),
      t: t, levelName: levelName, hitRegions: hitRegions, abilitySlots: abilitySlots,
      actions: actions
    });
  }

  // ---- Инициализация ----

  function init() {
    coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    G.init();
    profile = PROF.load();
    lang = profile.lang || 'ru';
    BC.syncDomLang(lang);
    A.setMusicOn(profile.musicOn);
    A.setSfxOn(profile.sfxOn);

    var bm = document.getElementById('btnMusic'); if (bm) bm.classList.toggle('off', !profile.musicOn);
    var bs = document.getElementById('btnSfx'); if (bs) bs.classList.toggle('off', !profile.sfxOn);

    setupMenuLayout();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () { setTimeout(fit, 120); });
    document.addEventListener('fullscreenchange', function () { setTimeout(fit, 60); });

    // Модалка кода карты
    var cClose = document.getElementById('codeModalClose');
    if (cClose) cClose.addEventListener('click', closeCodeModal);
    var cCopy = document.getElementById('codeModalCopy');
    if (cCopy) cCopy.addEventListener('click', function () {
      var ta = document.getElementById('codeModalText');
      if (ta && navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function () {});
      var m = document.getElementById('codeModalMsg'); if (m) m.textContent = t('ed_copied');
    });
    var cApply = document.getElementById('codeModalApply');
    if (cApply) cApply.addEventListener('click', function () {
      var ta = document.getElementById('codeModalText');
      var decoded = ta ? decodeMapCode(ta.value) : null;
      if (decoded) { initEditorGrid(decoded); closeCodeModal(); toast = { text: t('ed_loaded'), t: 1.4, color: '#8ce06a' }; A.buy(); }
      else { var m = document.getElementById('codeModalMsg'); if (m) m.textContent = t('ed_badCode'); A.error(); }
    });

    INP.init(canvas, {
      getMode: function () { return mode; },
      isMenuMode: function () { return mode === 'title' || mode === 'levels' || mode === 'upgrades'; },
      isCoop: function () { return profile.players === 2; },
      unlockAudio: function () { A.unlock(); },
      onToggleMusic: toggleMusic,
      onToggleSfx: toggleSfx,
      onToggleFullscreen: toggleFullscreen,
      onToggleTouch: toggleTouchMode,
      onTogglePause: togglePause,
      onRestart: restartRun,
      onGoMenu: goMenu,
      onCloseModal: closeCodeModal,
      onBlur: function () {
        A.setMuted(true);
        if (mode === 'play') mode = 'pause';
      },
      onFocus: function () { A.setMuted(false); },
      onMenuDir: menuMoveByDir,
      onMenuActivate: menuActivate,
      onMenuBack: menuBack,
      onChapterStep: function (delta) {
        levelChapter = (levelChapter + delta + 5) % 5;
        levelIndex = levelChapter * 10;
        A.menuMove();
      },
      onEnableCoop: function () {
        if (profile.players !== 2) {
          profile.players = 2;
          PROF.save();
          toast = { text: t('pad2On'), t: 1.8, color: '#8ce06a' };
          A.buy();
        }
      },
      onPadSwapped: function () {
        toast = { text: t('padSwap'), t: 1.6, color: '#5ad1ff' };
        A.menuMove();
      },
      onPadChange: function (slot, connected) {
        if (connected) {
          if (slot === 1 && profile.players !== 2 && (mode === 'title' || mode === 'levels' || mode === 'upgrades')) {
            profile.players = 2;
            PROF.save();
          }
          toast = { text: t(slot === 0 ? 'pad1On' : 'pad2On'), t: 2.0, color: '#8ce06a' };
          INP.rumble(slot, 0.35, 0.25, 110);
          A.powerup();
        } else {
          toast = { text: t('padOff'), t: 1.5, color: '#ff7a6a' };
        }
      },
      onMenuKey: function (code) {
        if (code === 'KeyL') { setLanguage(lang === 'ru' ? 'en' : 'ru'); return; }
        if (code === 'Escape' || code === 'Backspace') { menuBack(); return; }
        if (mode === 'levels') {
          if (code === 'KeyQ') { levelChapter = (levelChapter + 4) % 5; levelIndex = levelChapter * 10; A.menuMove(); return; }
          if (code === 'KeyE') { levelChapter = (levelChapter + 1) % 5; levelIndex = levelChapter * 10; A.menuMove(); return; }
        }
        if (code === 'ArrowUp' || code === 'KeyW') menuMoveByDir('up');
        else if (code === 'ArrowDown' || code === 'KeyS') menuMoveByDir('down');
        else if (code === 'ArrowLeft' || code === 'KeyA') menuMoveByDir('left');
        else if (code === 'ArrowRight' || code === 'KeyD') menuMoveByDir('right');
        else if (code === 'Enter' || code === 'Space') menuActivate();
      },
      onEditorKey: function (code) {
        if (code === 'Escape') menuBack();
        else if (code === 'KeyM') actions.editorMirror();
        else if (code === 'Enter') actions.editorPlay();
      },
      onPerkDir: function (dir) {
        if (dir === 'left' || dir === 'up') perkIndex = (perkIndex + perkChoices.length - 1) % perkChoices.length;
        else if (dir === 'right' || dir === 'down') perkIndex = (perkIndex + 1) % perkChoices.length;
        A.menuMove();
      },
      onPerkConfirm: function () { applyPerk(perkIndex); },
      onPerkKey: function (code) {
        if (code === 'Digit1') applyPerk(0);
        else if (code === 'Digit2') applyPerk(1);
        else if (code === 'Digit3') applyPerk(2);
        else if (code === 'ArrowLeft' || code === 'KeyA') { perkIndex = (perkIndex + 2) % 3; A.menuMove(); }
        else if (code === 'ArrowRight' || code === 'KeyD') { perkIndex = (perkIndex + 1) % 3; A.menuMove(); }
        else if (code === 'Enter' || code === 'Space') applyPerk(perkIndex);
      },
      onAbilityIndex: function (idx) { useAbility(ABILITY_ORDER[idx]); },
      onAbilityId: function (id) { useAbility(id); },
      onPrimary: function () {
        if (mode === 'title' || mode === 'levels' || mode === 'upgrades') menuActivate();
        else if (mode === 'clear') continueAfterClear();
        else if (mode === 'gameover' || mode === 'victory') goMenu();
        else if (mode === 'play' || mode === 'pause') togglePause();
      },
      onCanvasDown: function (x, y, button) {
        for (var i = hitRegions.length - 1; i >= 0; i--) {
          var r = hitRegions[i];
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { r.action(); return; }
        }
        if (mode === 'editor') { paintEditorAt(x, y, button === 2); return; }
        if (mode === 'play') {
          for (var j = 0; j < abilitySlots.length; j++) {
            var s = abilitySlots[j];
            if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) { useAbility(s.id); return; }
          }
        } else if (mode === 'pause' && x < FW) {
          togglePause();
        } else if (mode === 'clear') {
          continueAfterClear();
        }
      },
      onCanvasDrag: function (x, y, button) {
        if (mode === 'editor') paintEditorAt(x, y, button === 2);
      }
    });

    // Быстрый вход по хэшу (#play, #stage25, #endless, #editor)
    function handleHash() {
      var hash = location.hash;
      if (hash === '#play') { startCampaign(0); timer = 0.02; }
      else if (hash === '#endless') { startEndless(); timer = 0.02; }
      else if (hash === '#editor') { openEditor(); }
      else if (/^#stage\d+$/.test(hash)) {
        var sn = parseInt(hash.slice(6), 10) - 1;
        if (sn >= 0 && sn < BC.MAX_STAGE) { startCampaign(sn); timer = 0.02; }
      }
    }
    window.addEventListener('hashchange', handleHash);
    handleHash();

    requestAnimationFrame(loop);
  }

  function loop(ts) {
    if (!lastFrame) lastFrame = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastFrame) / 1000));
    lastFrame = ts;
    update(dt);
    renderFrame();
    requestAnimationFrame(loop);
  }

  // API для тестирования и отладки
  window.STEEL_CITY = {
    get mode() { return mode; },
    state: function () {
      return {
        mode: mode, runKind: runKind, lang: lang, stage: stageNum, maxStage: BC.MAX_STAGE,
        score: score, coins: profile.coins, lives: lives, unlocked: profile.unlocked,
        tanks: tanks.length, enemies: countEnemies(), allies: countAllies(),
        queue: spawnQueue.length, warnings: spawnWarnings.length,
        wave: endlessWave, kills: endlessKills, perks: endlessPerks,
        inventory: inventory, baseAlive: baseAlive, activeBoss: !!getActiveBoss(),
        players: players.map(function (p) { return p ? { x: Math.round(p.x), y: Math.round(p.y), hp: p.hp, star: p.star, alive: p.alive } : null; })
      };
    },
    startCampaign: startCampaign,
    startEndless: startEndless,
    openEditor: openEditor,
    gotoStage: function (n) { startCampaign(n); timer = 0.02; },
    tick: function (sec) {
      var steps = Math.max(1, Math.round((sec || 0) * 60));
      for (var i = 0; i < steps; i++) update(1 / 60);
      renderFrame();
      return mode;
    },
    giveCharge: giveCharge,
    useAbility: useAbility,
    addCoins: function (n) { profile.coins += n; PROF.save(); return profile.coins; },
    setUnlocked: function (n) { profile.unlocked = Math.max(1, Math.min(BC.MAX_STAGE, n | 0)); PROF.save(); return profile.unlocked; },
    finishStage: function () {
      spawnQueue.length = 0; spawnWarnings.length = 0;
      for (var i = 0; i < tanks.length; i++) if (tanks[i].kind === 'enemy') tanks[i].alive = false;
      return true;
    },
    setLanguage: setLanguage,
    encodeMapCode: encodeMapCode,
    decodeMapCode: decodeMapCode
  };

  init();
})();
