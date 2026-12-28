/* STEEL CITY — танковая аркада в духе Battle City.
   Кампания на 10 уровней, бесконечный режим, кооператив, умения, прокачка. */
(function () {
  'use strict';

  var BC = window.BC;
  var drawText = BC.font.draw;
  var G = BC.gfx;
  var A = BC.audio;
  var STR = BC.STRINGS || { ru: {}, en: {} };
  var P = BC.platform || null;
  var lang = 'ru';

  function t(key) {
    var dict = STR[lang] || STR.ru || {};
    if (dict[key] != null) return dict[key];
    if (STR.en && STR.en[key] != null) return STR.en[key];
    return key;
  }

  function levelName(lvl) {
    if (!lvl) return '';
    return lang === 'ru' && lvl.nameRu ? lvl.nameRu : lvl.name || '';
  }

  function abilityName(id) {
    return t('ab_' + id);
  }

  var CELL = 16;
  var HUD_W = 100;
  var MENU_W = 416;
  var MENU_H = 300;

  var T = {
    EMPTY: 0,
    BRICK: 1,
    STEEL: 2,
    WATER: 3,
    TREE: 4,
    ICE: 5,
    BASE: 6,
    BASE_DEAD: 7
  };

  var DIR = {
    up: { x: 0, y: -1, a: 0 },
    right: { x: 1, y: 0, a: Math.PI / 2 },
    down: { x: 0, y: 1, a: Math.PI },
    left: { x: -1, y: 0, a: -Math.PI / 2 }
  };
  var DIR_LIST = ['up', 'right', 'down', 'left'];
  var CODES = { b: 'basic', f: 'fast', p: 'power', a: 'armor' };

  var ENEMY = {
    basic: { speed: 50, hp: 1, score: 100, fire: 1.0 },
    fast: { speed: 88, hp: 1, score: 200, fire: 0.95 },
    power: { speed: 56, hp: 1, score: 300, fire: 0.62 },
    armor: { speed: 46, hp: 3, score: 400, fire: 0.9 }
  };

  var PLAYER_SPEED = 74;
  var PLAYER_BULLET_SPEED = 250;
  var ENEMY_BULLET_SPEED = 185;

  // Рост танка: 1★ — +1 HP, 2★ — чаще стреляет и держит 2 выстрела в полёте,
  // 3★ — две пули за выстрел и ещё +1 HP.
  var STAR_HP = [0, 1, 1, 2];
  var STAR_COOLDOWN = [0.17, 0.17, 0.11, 0.11];
  var STAR_MAX_BULLETS = [1, 1, 2, 4];
  var STAR_SHOT = [1, 1, 1, 2];

  var ABILITY_ORDER = ['shield', 'base', 'freeze', 'bomb', 'ally'];
  var ABILITY_COLORS = { shield: '#5ad1ff', base: '#8ce06a', freeze: '#c9a5ff', bomb: '#ffb23f', ally: '#6fd3ff' };
  // Умения не накапливаются: у каждого слота максимум один заряд.
  var MAX_CHARGES = 1;

  var DROP_TABLE = [
    'star', 'star', 'star', 'star', 'star', 'star',
    'shield', 'shield', 'shield', 'shield',
    'base', 'base', 'base',
    'freeze', 'freeze', 'freeze',
    'bomb', 'bomb', 'bomb', 'bomb',
    'ally', 'ally', 'ally', 'ally',
    'life', 'life'
  ];

  var UPGRADE_DEFS = [
    { key: 'lives', name: 'EXTRA LIFE', desc: '+1 SPARE TANK AT START', costs: [3, 5, 8], icon: 'life' },
    { key: 'arm', name: 'HULL ARMOR', desc: '+1 HIT POINT FOR YOUR TANK', costs: [4, 7, 10], icon: 'shield' },
    { key: 'ally', name: 'ESCORT', desc: 'START EVERY STAGE WITH AN ALLY', costs: [12], icon: 'ally' }
  ];

  var PROFILE_KEY = 'steelcity.profile.v2';
  var SAVE_KEY = 'save';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  // Текущие размеры поля/холста (меняются для endless).
  var GW = 13;
  var GH = 13;
  var FW = 208;
  var FH = 208;
  var CW = MENU_W;
  var CH = MENU_H;

  var bgCache = {};

  // ---- Состояние ----
  var mode = 'title';
  var sdkLang = null;
  var timer = 0;
  var time = 0;

  var runKind = 'campaign';
  var stageIndex = 0;
  var stageNum = 1;
  var stageTotal = 20;
  var level = null;

  var score = 0;
  var hiScore = 0;
  var lives = 2;
  var earnedCoins = 0;
  var runStars = [0, 0];
  var endlessWave = 1;
  var endlessKills = 0;

  var field = null;
  var players = [];
  var tanks = [];
  var bullets = [];
  var powerups = [];
  var particles = [];
  var effects = [];
  var popups = [];

  var spawnQueue = [];
  var spawnTimer = 0;
  var spawnCount = 0;

  var baseCell = { x: 6, y: 12 };
  var baseWalls = [];
  var baseAlive = true;
  var baseDestroyed = false;
  var playerSpawns = [];
  var spawnPoints = [];

  var freezeTimer = 0;
  var baseShieldTimer = 0;
  var shake = 0;
  var airStrike = null;
  var toast = null;
  var coinFlash = 0;

  var inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };

  var introTitle = '';
  var introSub = '';

  // Меню
  var profile = defaultProfile();
  var menuIndex = 0;
  var levelIndex = 0;
  var upgradeIndex = 0;
  var hitRegions = [];
  var abilitySlots = [];
  var titleStars = [];
  var menuAct = { embers: [], sparks: [], tracers: [], flash: 0 };
  var menuTank = null;
  var menuTankTimer = 1.4;
  var menuScroll = 0;
  var skyline = null;

  // Реклама и облако
  var ad = { active: false, kind: null, overlay: false, needPause: false };
  var pendingAction = null;
  var adPending = false;
  var adCountdown = 0;
  var adTimer = null;
  var bonusOffer = false;
  var adAfter = null;

  // Ввод
  var keysDown = {};
  var dirStacks = [[], []];
  var virtual = { up: false, down: false, left: false, right: false, fire: false };
  var padState = [
    { dir: null, fire: false },
    { dir: null, fire: false }
  ];
  var padPrev = [
    { dir: null, start: false, back: false, abilities: [false, false, false, false, false] },
    { dir: null, start: false, back: false, abilities: [false, false, false, false, false] }
  ];

  var coarsePointer = false;
  var lastFrame = 0;

  // ---- Профиль и прокачка ----

  function defaultProfile() {
    return {
      coins: 0,
      unlocked: 1,
      completed: {},
      bestScore: 0,
      endlessBest: 0,
      upgrades: { lives: 0, arm: 0, ally: 0 },
      players: 1,
      lang: 'ru'
    };
  }

  function applyProfileData(d, keepMissingLang) {
    if (!d || typeof d !== 'object') return false;
    profile = defaultProfile();
    if (typeof d.coins === 'number' && isFinite(d.coins)) profile.coins = Math.max(0, Math.floor(d.coins));
    if (typeof d.unlocked === 'number' && isFinite(d.unlocked)) {
      profile.unlocked = Math.min(BC.MAX_STAGE, Math.max(1, Math.floor(d.unlocked)));
    }
    if (d.completed && typeof d.completed === 'object') profile.completed = d.completed;
    profile.bestScore = Math.max(0, Math.floor(d.bestScore || 0));
    profile.endlessBest = Math.max(0, Math.floor(d.endlessBest || 0));
    if (d.upgrades && typeof d.upgrades === 'object') {
      ['lives', 'arm', 'ally'].forEach(function (k) {
        var max = k === 'ally' ? 1 : 3;
        var v = Math.floor(d.upgrades[k] || 0);
        profile.upgrades[k] = Math.min(max, Math.max(0, v));
      });
    }
    profile.players = d.players === 2 ? 2 : 1;
    if (!keepMissingLang) profile.lang = d.lang === 'en' ? 'en' : 'ru';
    return true;
  }

  function setLang(code) {
    lang = code === 'en' ? 'en' : 'ru';
    profile.lang = lang;
    if (document.documentElement) document.documentElement.lang = lang;
  }

  function detectPlatformLang(code) {
    if (!code) return 'ru';
    code = String(code).toLowerCase();
    if (code.indexOf('ru') === 0 || code.indexOf('be') === 0 || code.indexOf('uk') === 0 ||
        code.indexOf('kk') === 0 || code.indexOf('uz') === 0) {
      return 'ru';
    }
    return 'en';
  }

  function loadLocalProfile() {
    var found = false;
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (raw) found = applyProfileData(JSON.parse(raw), !!sdkLang);
    } catch (e) {
      /* повреждённый профиль — начинаем заново */
    }
    if (!found) {
      try {
        var oldHi = parseInt(localStorage.getItem('steelcity.hi') || '0', 10) || 0;
        if (oldHi > 0) profile.bestScore = oldHi;
      } catch (e) {
        /* старый рекорд не критичен */
      }
    }
    if (sdkLang && !found) {
      profile.lang = detectPlatformLang(sdkLang);
    }
    setLang(profile.lang || 'ru');
    hiScore = profile.bestScore;
    return found;
  }

  /** Офлайн-старт: сначала локальное сохранение, потом подтягивается облако. */
  function loadProfile() {
    profile = defaultProfile();
    loadLocalProfile();
  }

  /** Облачное сохранение важнее локального, если в нём больше прогресса. */
  function mergeCloudProfile(cloud) {
    if (!cloud || typeof cloud !== 'object') return;
    var local = profile;
    var cloudBetter =
      cloud.unlocked > local.unlocked ||
      cloud.bestScore > local.bestScore ||
      cloud.endlessBest > local.endlessBest ||
      cloud.coins > local.coins;
    if (!cloudBetter) return;
    var keepLang = local.lang;
    applyProfileData(cloud, true);
    profile.lang = keepLang;
    hiScore = profile.bestScore;
    saveProfile();
  }

  function syncFromCloud() {
    if (!P || !P.isPlatform()) return;
    P.getData([SAVE_KEY]).then(function (data) {
      if (data && data[SAVE_KEY]) {
        mergeCloudProfile(data[SAVE_KEY]);
        render();
      }
    });
  }

  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (e) {
      /* localStorage может быть недоступен */
    }
    if (P && P.isPlatform()) {
      var snapshot = {};
      for (var k in profile) {
        if (Object.prototype.hasOwnProperty.call(profile, k)) snapshot[k] = profile[k];
      }
      var payload = {};
      payload[SAVE_KEY] = snapshot;
      P.setData(payload);
    }
  }

  function setLanguage(code) {
    if (code !== 'en' && code !== 'ru') return;
    lang = code;
    profile.lang = code;
    saveProfile();
    if (document.documentElement) document.documentElement.lang = code;
    A.menuMove();
  }

  function toggleLanguage() {
    setLanguage(lang === 'ru' ? 'en' : 'ru');
  }

  function upgradeCost(i) {
    var def = UPGRADE_DEFS[i];
    var lvl = profile.upgrades[def.key] || 0;
    if (lvl >= def.costs.length) return null;
    return def.costs[lvl];
  }

  function tryBuyUpgrade(i) {
    if (i < 0 || i >= UPGRADE_DEFS.length) return false;
    var def = UPGRADE_DEFS[i];
    var lvl = profile.upgrades[def.key] || 0;
    if (lvl >= def.costs.length) {
      A.error();
      return false;
    }
    var cost = def.costs[lvl];
    if (profile.coins < cost) {
      A.error();
      return false;
    }
    profile.coins -= cost;
    profile.upgrades[def.key] = lvl + 1;
    saveProfile();
    A.buy();
    return true;
  }

  // ---- Утилиты ----

  function pad(n, len) {
    var s = String(Math.max(0, Math.floor(n)));
    while (s.length < len) s = '0' + s;
    return s;
  }

  function cellIndex(cx, cy) {
    return cy * GW + cx;
  }

  function inField(cx, cy) {
    return cx >= 0 && cy >= 0 && cx < GW && cy < GH;
  }

  function tileAtPixel(px, py) {
    var cx = Math.floor(px / CELL);
    var cy = Math.floor(py / CELL);
    if (!inField(cx, cy)) return T.STEEL;
    return field.type[cellIndex(cx, cy)];
  }

  function isBaseWall(cx, cy) {
    for (var i = 0; i < baseWalls.length; i++) {
      if (baseWalls[i][0] === cx && baseWalls[i][1] === cy) return true;
    }
    return false;
  }

  function solidForTank(t) {
    return t === T.BRICK || t === T.STEEL || t === T.WATER || t === T.BASE || t === T.BASE_DEAD;
  }

  function tankFits(x, y, ignore) {
    if (x < 0 || y < 0 || x + 16 > FW || y + 16 > FH) return false;

    var x0 = Math.floor(x / CELL);
    var x1 = Math.floor((x + 15.999) / CELL);
    var y0 = Math.floor(y / CELL);
    var y1 = Math.floor((y + 15.999) / CELL);

    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (!inField(cx, cy)) return false;
        if (solidForTank(field.type[cellIndex(cx, cy)])) return false;
      }
    }

    for (var i = 0; i < tanks.length; i++) {
      var o = tanks[i];
      if (o === ignore || !o.alive) continue;
      if (x < o.x + 16 && x + 16 > o.x && y < o.y + 16 && y + 16 > o.y) return false;
    }

    return true;
  }

  function tryMove(t, dir, dist) {
    var d = DIR[dir];
    var moved = 0;
    while (moved < dist) {
      var step = Math.min(2, dist - moved);
      var nx = t.x + d.x * step;
      var ny = t.y + d.y * step;
      if (!tankFits(nx, ny, t)) break;
      t.x = nx;
      t.y = ny;
      moved += step;
    }
    return moved;
  }

  function snapTurn(t) {
    if (t.dir === 'up' || t.dir === 'down') {
      var tx = Math.round(t.x / CELL) * CELL;
      if (tx !== t.x && tankFits(tx, t.y, t)) t.x = tx;
    } else {
      var ty = Math.round(t.y / CELL) * CELL;
      if (ty !== t.y && tankFits(t.x, ty, t)) t.y = ty;
    }
  }

  function alignTank(t, dt) {
    var vertical = t.dir === 'up' || t.dir === 'down';
    if (vertical) {
      var tx = Math.round(t.x / CELL) * CELL;
      if (tx !== t.x) {
        var stepX = Math.min(Math.abs(tx - t.x), 90 * dt);
        var nx = t.x + Math.sign(tx - t.x) * stepX;
        if (tankFits(nx, t.y, t)) t.x = nx;
      }
    } else {
      var ty = Math.round(t.y / CELL) * CELL;
      if (ty !== t.y) {
        var stepY = Math.min(Math.abs(ty - t.y), 90 * dt);
        var ny = t.y + Math.sign(ty - t.y) * stepY;
        if (tankFits(t.x, ny, t)) t.y = ny;
      }
    }
  }

  function onIce(t) {
    return tileAtPixel(t.x + 8, t.y + 8) === T.ICE;
  }

  function tankAtCell(cx, cy) {
    for (var i = 0; i < tanks.length; i++) {
      var t = tanks[i];
      if (!t.alive) continue;
      if (t.x < (cx + 1) * 16 && t.x + 16 > cx * 16 && t.y < (cy + 1) * 16 && t.y + 16 > cy * 16) return true;
    }
    return false;
  }

  function countEnemies() {
    var n = 0;
    for (var i = 0; i < tanks.length; i++) {
      if (tanks[i].kind === 'enemy' && tanks[i].alive) n++;
    }
    return n;
  }

  function countAllies() {
    var n = 0;
    for (var i = 0; i < tanks.length; i++) {
      if (tanks[i].kind === 'ally' && tanks[i].alive) n++;
    }
    return n;
  }

  function coopCount() {
    return profile.players === 2 ? 2 : 1;
  }

  // ---- Холст ----

  function setCanvasSize(w, h) {
    CW = w;
    CH = h;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.imageSmoothingEnabled = false;
    fit();
  }

  function fit() {
    var chrome = coarsePointer ? 260 : 160;
    if (document.fullscreenElement) chrome = coarsePointer ? 250 : 70;

    var availW = Math.max(240, window.innerWidth - 40);
    var availH = Math.max(160, window.innerHeight - chrome);
    var s = Math.min(availW / canvas.width, availH / canvas.height);

    if (s >= 3) s = Math.floor(s);
    else if (s >= 2) s = Math.floor(s * 2) / 2;
    else s = Math.max(0.7, Math.round(s * 20) / 20);

    canvas.style.width = Math.round(canvas.width * s) + 'px';
    canvas.style.height = Math.round(canvas.height * s) + 'px';
  }

  function setupCampaignLayout() {
    GW = 13;
    GH = 13;
    FW = 208;
    FH = 208;
    setCanvasSize(FW + HUD_W, FH);
    if (!bgCache.c13) bgCache.c13 = G.makeBackground(208, 208);
    bgCache.current = bgCache.c13;
  }

  function setupEndlessLayout() {
    GW = 25;
    GH = 25;
    FW = 400;
    FH = 400;
    setCanvasSize(FW + HUD_W, FH);
    if (!bgCache.e25) bgCache.e25 = G.makeBackground(400, 400);
    bgCache.current = bgCache.e25;
  }

  function setupMenuLayout() {
    setCanvasSize(MENU_W, MENU_H);
    titleStarsInit();
  }

  // ---- Поле и уровни ----

  function parseField(mapRows, centerBase) {
    field = {
      type: new Uint8Array(GW * GH),
      brick: new Uint8Array(GW * GH)
    };
    for (var y = 0; y < GH; y++) {
      var row = mapRows[y] || '';
      for (var x = 0; x < GW; x++) {
        var ch = row.charAt(x) || '.';
        var i = cellIndex(x, y);
        if (ch === 'b') {
          field.type[i] = T.BRICK;
          field.brick[i] = 15;
        } else if (ch === 's' || ch === 'S') field.type[i] = T.STEEL;
        else if (ch === 'w') field.type[i] = T.WATER;
        else if (ch === 't') field.type[i] = T.TREE;
        else if (ch === 'i') field.type[i] = T.ICE;
        else if (ch === 'E') {
          field.type[i] = T.BASE;
          baseCell = { x: x, y: y };
        }
      }
    }
    if (centerBase) baseCell = centerBase;
  }

  function resetWorldLists() {
    tanks = [];
    bullets = [];
    powerups = [];
    particles = [];
    effects = [];
    popups = [];
    freezeTimer = 0;
    baseShieldTimer = 0;
    shake = 0;
    airStrike = null;
    toast = null;
    coinFlash = 0;
    spawnQueue = [];
    spawnCount = 0;
    spawnTimer = 0.7;
  }

  function loadCampaignStage(n) {
    runKind = 'campaign';
    setupCampaignLayout();

    stageIndex = n;
    stageNum = n + 1;
    level = BC.LEVELS[n];

    baseCell = { x: 6, y: 12 };
    baseWalls = [[5, 11], [6, 11], [7, 11], [5, 12], [7, 12]];
    playerSpawns = [{ x: 4 * 16, y: 12 * 16 }, { x: 8 * 16, y: 12 * 16 }];
    spawnPoints = [{ x: 0, y: 0 }, { x: 96, y: 0 }, { x: 192, y: 0 }];

    resetWorldLists();
    parseField(level.map, baseCell);
    spawnQueue = level.enemies.split('');
    stageTotal = spawnQueue.length;
    spawnTimer = 0.7;

    baseAlive = true;
    baseDestroyed = false;
    makePlayersForStage();
    maybeStartAlly();

    introTitle = t('stage') + ' ' + (n + 1);
    introSub = levelName(level);
    mode = 'stage';
    timer = 2.0;
    A.stageStart();
  }

  function loadEndless() {
    runKind = 'endless';
    setupEndlessLayout();

    stageIndex = 0;
    stageNum = 1;
    level = null;

    baseCell = { x: 12, y: 12 };
    baseWalls = BC.ENDLESS_BASE_WALLS;
    playerSpawns = [{ x: 10 * 16, y: 15 * 16 }, { x: 14 * 16, y: 15 * 16 }];
    spawnPoints = BC.ENDLESS_SPAWNS.map(function (c) {
      return { x: c[0] * 16, y: c[1] * 16 };
    });

    resetWorldLists();
    parseField(BC.ENDLESS_MAP, baseCell);

    endlessWave = 1;
    endlessKills = 0;
    spawnQueue = [];
    stageTotal = 0;
    spawnTimer = 0.8;

    baseAlive = true;
    baseDestroyed = false;
    makePlayersForStage();
    maybeStartAlly();

    introTitle = t('endlessTitle');
    introSub = t('survive');
    mode = 'stage';
    timer = 2.0;
    A.stageStart();
  }

  function startCampaign(fromIndex) {
    fromIndex = Math.max(0, Math.min(BC.MAX_STAGE - 1, fromIndex | 0));
    score = 0;
    earnedCoins = 0;
    lives = 2 + (profile.upgrades.lives || 0);
    runStars = [0, 0];
    inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
    A.unlock();
    loadCampaignStage(fromIndex);
    A.startMusic();
  }

  function startEndless() {
    score = 0;
    earnedCoins = 0;
    lives = 2 + (profile.upgrades.lives || 0);
    runStars = [0, 0];
    inventory = { shield: 0, base: 0, freeze: 0, bomb: 0, ally: 0 };
    A.unlock();
    loadEndless();
    A.startMusic();
  }

  function unlockAfterClear() {
    profile.completed[stageNum] = true;
    if (stageNum < BC.MAX_STAGE) {
      profile.unlocked = Math.max(profile.unlocked, stageNum + 1);
    } else {
      profile.unlocked = BC.MAX_STAGE;
    }
    saveProfile();
  }

  // ---- Танки ----

  function playerMaxHp(p) {
    return 1 + (profile.upgrades.arm || 0) + (STAR_HP[p.star] || 0);
  }

  function createPlayer(index) {
    var sp = playerSpawns[index] || playerSpawns[0];
    var star = runStars[index] || 0;
    var p = {
      kind: 'player',
      side: 'player',
      team: 'good',
      index: index,
      type: index === 0 ? 'player' : 'player2',
      x: sp.x,
      y: sp.y,
      dir: 'up',
      speed: PLAYER_SPEED,
      star: star,
      hp: 1,
      maxHp: 1,
      alive: true,
      out: false,
      respawn: 0,
      fireCd: 0,
      anim: 0,
      shield: 3,
      invuln: 0,
      hitFlash: 0,
      spawn: 0,
      isBonus: false,
      slide: null,
      slideSpeed: 0,
      think: 0,
      blocked: false
    };
    p.maxHp = playerMaxHp(p);
    p.hp = p.maxHp;
    return p;
  }

  function makePlayersForStage() {
    players = [];
    var n = coopCount();
    for (var i = 0; i < n; i++) {
      var p = createPlayer(i);
      players.push(p);
      tanks.push(p);
    }
  }

  function makeEnemy(type, x, y) {
    var stats = ENEMY[type] || ENEMY.basic;
    return {
      kind: 'enemy',
      side: 'enemy',
      team: 'evil',
      type: type,
      x: x,
      y: y,
      dir: 'down',
      speed: stats.speed,
      hp: stats.hp,
      maxHp: stats.hp,
      alive: true,
      fireCd: 0,
      think: 0.3 + Math.random() * 0.4,
      blocked: false,
      anim: 0,
      spawn: 0.85,
      shield: 0,
      invuln: 0,
      hitFlash: 0,
      isBonus: false,
      slide: null,
      slideSpeed: 0,
      out: false,
      respawn: 0
    };
  }

  function makeAlly(x, y) {
    return {
      kind: 'ally',
      side: 'ally',
      team: 'good',
      type: 'ally',
      x: x,
      y: y,
      dir: 'up',
      speed: 64,
      hp: 2,
      maxHp: 2,
      alive: true,
      fireCd: 0,
      think: 0.15,
      blocked: false,
      anim: 0,
      spawn: 0.85,
      shield: 0,
      invuln: 0,
      hitFlash: 0,
      isBonus: false,
      slide: null,
      slideSpeed: 0,
      out: false,
      respawn: 0
    };
  }

  function findFreeSpotNear(cx, cy, maxR) {
    for (var r = 1; r <= maxR; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var x = cx + dx;
          var y = cy + dy;
          if (!inField(x, y)) continue;
          if (solidForTank(field.type[cellIndex(x, y)])) continue;
          if (tankFits(x * 16, y * 16, null)) return { x: x * 16, y: y * 16 };
        }
      }
    }
    return null;
  }

  function spawnAlly() {
    if (countAllies() > 0) return false;

    var anchorX = baseCell.x;
    var anchorY = baseCell.y;
    for (var i = 0; i < players.length; i++) {
      if (players[i] && players[i].alive) {
        anchorX = Math.round(players[i].x / 16);
        anchorY = Math.round(players[i].y / 16);
        break;
      }
    }

    var spot = findFreeSpotNear(anchorX, anchorY, 7);
    if (!spot) spot = findFreeSpotNear(baseCell.x, baseCell.y, 10);
    if (!spot) return false;

    var a = makeAlly(spot.x, spot.y);
    a.shield = 2;
    tanks.push(a);
    return true;
  }

  function maybeStartAlly() {
    if ((profile.upgrades.ally || 0) >= 1) spawnAlly();
  }

  function respawnPlayer(i) {
    var sp = playerSpawns[i] || playerSpawns[0];
    if (!tankFits(sp.x, sp.y, null)) {
      players[i].respawn = 0.3;
      return;
    }
    var p = createPlayer(i);
    p.shield = 3;
    players[i] = p;
    tanks.push(p);
  }

  function playerHitMaxHp(p) {
    return playerMaxHp(p);
  }

  // ---- Ввод ----

  function dirForCode(code) {
    var wasd = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
    if (wasd[code]) return { p: 0, d: wasd[code] };

    // В кооперативе стрелки — второй игрок, в одиночной игре они тоже
    // управляют первым танком (удобная альтернатива WASD).
    var arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (arrows[code]) {
      if (profile.players === 2) return { p: 1, d: arrows[code] };
      return { p: 0, d: arrows[code] };
    }
    return null;
  }

  function pushDirForPlayer(p, d) {
    var a = dirStacks[p];
    var i = a.indexOf(d);
    if (i >= 0) a.splice(i, 1);
    a.push(d);
  }

  function removeDirForPlayer(p, d) {
    var a = dirStacks[p];
    var i = a.indexOf(d);
    if (i >= 0) a.splice(i, 1);
  }

  function isDirHeld(p, d) {
    if (p === 0 && virtual[d]) return true;
    if (padState[p] && padState[p].dir === d) return true;
    for (var code in keysDown) {
      if (!keysDown[code]) continue;
      var m = dirForCode(code);
      if (m && m.p === p && m.d === d) return true;
    }
    return false;
  }

  function getPlayerDir(p) {
    if (padState[p] && padState[p].dir) return padState[p].dir;
    var st = dirStacks[p];
    return st.length ? st[st.length - 1] : null;
  }

  function isFireDown(p) {
    if (p === 0 && virtual.fire) return true;
    if (padState[p] && padState[p].fire) return true;
    if (p === 0) return !!(keysDown.Space || keysDown.KeyJ);
    return !!keysDown.AltRight;
  }

  function pollGamepads() {
    if (!navigator.getGamepads) return;
    var pads;
    try {
      pads = navigator.getGamepads();
    } catch (e) {
      return;
    }
    if (!pads) return;

    for (var pi = 0; pi < 2; pi++) {
      var pad = pads[pi] || null;
      var cur = { dir: null, fire: false, start: false, back: false, abilities: [false, false, false, false, false] };

      if (pad) {
        var b = pad.buttons || [];
        var ax = pad.axes || [];
        if ((b[12] && b[12].pressed) || ax[1] < -0.55) cur.dir = 'up';
        else if ((b[13] && b[13].pressed) || ax[1] > 0.55) cur.dir = 'down';
        else if ((b[14] && b[14].pressed) || ax[0] < -0.55) cur.dir = 'left';
        else if ((b[15] && b[15].pressed) || ax[0] > 0.55) cur.dir = 'right';

        cur.fire = !!(
          (b[0] && b[0].pressed) ||
          (b[2] && b[2].pressed) ||
          (b[7] && b[7].value > 0.5)
        );
        cur.start = !!(b[9] && b[9].pressed);
        cur.back = !!(b[1] && b[1].pressed);
        cur.abilities = [
          !!(b[3] && b[3].pressed),
          !!(b[4] && b[4].pressed),
          !!(b[5] && b[5].pressed),
          !!cur.back,
          !!(b[6] && b[6].pressed)
        ];
      }

      var prev = padPrev[pi];

      if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
        if (pi === 0) {
          if (cur.dir && cur.dir !== prev.dir) menuMoveByDir(cur.dir);
          if (cur.start && !prev.start) menuActivate();
          if (cur.back && !prev.back) menuBack();
        }
      } else if (mode === 'play') {
        if (cur.start && !prev.start) togglePause();
        for (var ai = 0; ai < 5; ai++) {
          if (cur.abilities[ai] && !prev.abilities[ai]) useAbility(ABILITY_ORDER[ai]);
        }
      } else if (mode === 'pause') {
        if ((cur.start && !prev.start) || (cur.back && !prev.back)) togglePause();
      } else if (mode === 'gameover' || mode === 'victory') {
        if (cur.start && !prev.start) leaveToMenu();
      }

      padState[pi].dir = cur.dir;
      padState[pi].fire = cur.fire;
      padPrev[pi] = cur;
    }
  }

  function bindInput() {
    window.addEventListener('keydown', function (e) {
      var code = e.code;
      if (
        code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
        code === 'Space' || code === 'Enter' || code === 'Tab' || code === 'AltRight'
      ) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keysDown[code] = true;
      A.unlock();

      if (code === 'KeyM') {
        toggleMusic();
        return;
      }
      if (code === 'KeyF') {
        toggleFullscreen();
        return;
      }

      if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
        handleMenuKey(code);
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (mode === 'play' || mode === 'pause') togglePause();
        return;
      }

      if (mode === 'pause') {
        if (code === 'KeyQ') {
          leaveToMenu();
          return;
        }
        if (code === 'Enter' || code === 'Space') togglePause();
        return;
      }

      if (mode === 'gameover' || mode === 'victory') {
        if (code === 'Enter' || code === 'Space') leaveToMenu();
        return;
      }

      if (mode !== 'play') return;

      if (code.length === 6 && code.indexOf('Digit') === 0) {
        var d = parseInt(code.charAt(5), 10);
        if (d >= 1 && d <= 5) {
          useAbility(ABILITY_ORDER[d - 1]);
          return;
        }
        if (d === 0) {
          useAbility(ABILITY_ORDER[4]);
          return;
        }
        if (d >= 6 && d <= 9) {
          useAbility(ABILITY_ORDER[d - 6]);
          return;
        }
      }

      var m = dirForCode(code);
      if (m) pushDirForPlayer(m.p, m.d);
    });

    window.addEventListener('keyup', function (e) {
      var code = e.code;
      // Не даём правому Alt открыть меню браузера после отпускания.
      if (code === 'AltRight') e.preventDefault();
      keysDown[code] = false;
      var m = dirForCode(code);
      if (m && !isDirHeld(m.p, m.d)) removeDirForPlayer(m.p, m.d);
    });

    window.addEventListener('blur', function () {
      keysDown = {};
      virtual = { up: false, down: false, left: false, right: false, fire: false };
      dirStacks = [[], []];
    });

    var touchEls = document.querySelectorAll('[data-key]');
    for (var i = 0; i < touchEls.length; i++) bindTouchButton(touchEls[i]);

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      A.unlock();
      var pt = canvasPoint(e);
      handlePointer(pt.x, pt.y);
    });

    var soundBtn = document.getElementById('btnSound');
    if (soundBtn) soundBtn.addEventListener('click', toggleMusic);
    var fullBtn = document.getElementById('btnFull');
    if (fullBtn) fullBtn.addEventListener('click', toggleFullscreen);

    document.addEventListener('fullscreenchange', function () {
      setTimeout(fit, 60);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && mode === 'play') togglePause();
    });

    window.addEventListener('beforeunload', saveProfile);
  }

  function canvasPoint(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height)
    };
  }

  function bindTouchButton(el) {
    var k = el.getAttribute('data-key');

    function down(e) {
      e.preventDefault();
      A.unlock();
      el.classList.add('active');
      if (k === 'fire') {
        virtual.fire = true;
      } else if (k === 'start') {
        primary();
      } else {
        virtual[k] = true;
        pushDirForPlayer(0, k);
      }
    }

    function up(e) {
      if (e) e.preventDefault();
      el.classList.remove('active');
      if (k === 'fire') {
        virtual.fire = false;
      } else if (k !== 'start') {
        virtual[k] = false;
        if (!isDirHeld(0, k)) removeDirForPlayer(0, k);
      }
    }

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', function (e) {
      if (el.classList.contains('active')) up(e);
    });
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
  }

  function primary() {
    A.unlock();
    if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
      menuActivate();
    } else if (mode === 'gameover' || mode === 'victory') {
      leaveToMenu();
    } else if (mode === 'pause') {
      togglePause();
    } else if (mode === 'play') {
      togglePause();
    }
  }

  function togglePause() {
    if (ad.active) return;
    if (mode === 'play') {
      mode = 'pause';
      stopTimerIfAny();
      if (P) P.gameplayStop();
      A.pause();
      A.stopMusic();
    } else if (mode === 'pause') {
      mode = 'play';
      if (P) P.gameplayStart();
      A.startMusic();
    }
  }

  // ---- Реклама, фокус и разметка геймплея ----

  function muteForAd() {
    A.setMuted(true);
  }

  function unmuteAfterAd() {
    A.setMuted(false);
    if (mode === 'play') A.startMusic();
  }

  /** Вызывается при уходе со вкладки и по game_api_pause от платформы. */
  function onFocusLost() {
    keysDown = {};
    virtual = { up: false, down: false, left: false, right: false, fire: false };
    dirStacks = [[], []];
    if (ad.active) return;
    if (mode === 'play') {
      mode = 'pause';
      A.setMuted(true);
      if (P) P.gameplayStop();
    }
  }

  function onFocusGained() {
    if (ad.active) return;
    A.setMuted(false);
  }

  function prepareForAd() {
    ad.active = true;
    ad.overlay = true;
    if (mode === 'play') {
      mode = 'pause';
      ad.needPause = true;
    }
    stopTimerIfAny();
    if (P) P.gameplayStop();
    muteForAd();
    adCountdown = 2;
    adTimer = setInterval(function () {
      adCountdown--;
      if (adCountdown <= 0) {
        clearInterval(adTimer);
        adTimer = null;
      }
    }, 1000);
  }

  function restoreAfterAd() {
    if (!ad.active) return;
    ad.active = false;
    ad.overlay = false;
    if (adTimer) {
      clearInterval(adTimer);
      adTimer = null;
    }
    if (ad.needPause && mode === 'pause') {
      mode = 'play';
      if (P) P.gameplayStart();
    }
    ad.needPause = false;
    unmuteAfterAd();
    adPending = false;
    var action = pendingAction;
    pendingAction = null;
    if (action) action();
    render();
  }

  /** Полноэкранная реклама между забегами: всегда по действию игрока. */
  function maybeShowAd(forced, after) {
    if (!P || !P.isPlatform() || adPending) {
      if (after) after();
      return;
    }
    adPending = true;
    prepareForAd();
    ad.kind = 'fullscreen';
    pendingAction = function () {
      if (after) after();
      render();
    };
    P.showFullscreenAdv({
      onClose: function () {
        restoreAfterAd();
      },
      onError: function () {
        render();
      }
    });
  }

  function isRewardedAvailable() {
    return !!(P && P.isPlatform());
  }

  function watchRewarded(onReward) {
    if (ad.active || adPending) return false;
    if (!isRewardedAvailable()) {
      toast = { text: t('rewardedFailed'), t: 1.4, color: '#ff7a6a' };
      A.error();
      return false;
    }
    adPending = true;
    prepareForAd();
    ad.kind = 'rewarded';
    var got = false;
    pendingAction = function () {
      if (got && onReward) onReward();
      render();
    };
    P.showRewardedVideo({
      onRewarded: function () {
        got = true;
      },
      onClose: function () {
        restoreAfterAd();
        if (!got) toast = { text: t('rewardedFailed'), t: 1.4, color: '#ff7a6a' };
      },
      onError: function () {
        got = false;
        toast = { text: t('rewardedFailed'), t: 1.4, color: '#ff7a6a' };
      }
    });
    return true;
  }

  function grantAdBonus() {
    profile.coins += 3;
    saveProfile();
    A.coin();
    toast = { text: t('adPlusCoins'), t: 1.6, color: '#ffd23f' };
  }

  /** Продолжение после Game Over за просмотр рекламы: +2 жизни и возрождение команды. */
  function grantAdLives() {
    lives += 2;
    baseDestroyed = false;
    var n = coopCount();
    for (var i = 0; i < n; i++) {
      var old = players[i];
      if (!old || !old.alive) {
        var p = createPlayer(i);
        p.shield = 3;
        players[i] = p;
        tanks.push(p);
      }
      if (players[i]) players[i].out = false;
    }
    bonusOffer = false;
    mode = 'play';
    if (P) P.gameplayStart();
    A.startMusic();
    A.extraLife();
    toast = { text: t('adPlusLives'), t: 1.6, color: '#8ce06a' };
  }

  /** Выход в меню; на платформе перед этим показывается полноэкранная реклама. */
  function leaveToMenu() {
    if (ad.active || adPending) return;
    if (P && P.isPlatform()) {
      maybeShowAd(true, goMenu);
    } else {
      goMenu();
    }
  }

  function stopTimerIfAny() {
    if (adTimer) {
      clearInterval(adTimer);
      adTimer = null;
    }
  }

  function toggleMusic() {
    var on = A.toggleMusic();
    A.unlock();
    var btn = document.getElementById('btnSound');
    if (btn) {
      btn.classList.toggle('off', !on);
      btn.title = on ? 'Музыка включена (M)' : 'Музыка выключена (M)';
    }
    if (on && mode === 'play') A.startMusic();
    if (!on) A.stopMusic();
  }

  function toggleFullscreen() {
    var el = document.getElementById('cabinet');
    if (!el) return;
    if (!document.fullscreenElement) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        var r = req.call(el);
        if (r && r.catch) r.catch(function () {});
      }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  }

  // ---- Меню ----

  function titleItems() {
    return [
      { id: 'campaign', label: t('campaign') },
      { id: 'levels', label: t('levels') },
      { id: 'endless', label: t('endless') },
      { id: 'upgrades', label: t('upgrades') },
      { id: 'players', label: t('players') + ': ' + (profile.players === 2 ? '2' : '1') }
    ];
  }

  function goMenu() {
    mode = 'title';
    menuIndex = 0;
    bonusOffer = false;
    A.stopMusic();
    saveProfile();
    setupMenuLayout();
  }

  function menuBack() {
    if (mode === 'levels' || mode === 'upgrades') {
      mode = 'title';
      A.menuMove();
    }
  }

  function menuMoveByDir(dir) {
    A.menuMove();
    if (mode === 'title') {
      var items = titleItems();
      if (dir === 'up') menuIndex = (menuIndex + items.length - 1) % items.length;
      else if (dir === 'down') menuIndex = (menuIndex + 1) % items.length;
      else if (dir === 'left' || dir === 'right') {
        if (items[menuIndex].id === 'players') {
          profile.players = profile.players === 2 ? 1 : 2;
          saveProfile();
        }
      }
    } else if (mode === 'levels') {
      var x = levelIndex % 5;
      var y = Math.floor(levelIndex / 5);
      if (dir === 'left') x = (x + 4) % 5;
      else if (dir === 'right') x = (x + 1) % 5;
      else if (dir === 'up') y = (y + 1) % 2;
      else if (dir === 'down') y = (y + 1) % 2;
      levelIndex = y * 5 + x;
    } else if (mode === 'upgrades') {
      if (dir === 'up') upgradeIndex = (upgradeIndex + UPGRADE_DEFS.length - 1) % UPGRADE_DEFS.length;
      else if (dir === 'down') upgradeIndex = (upgradeIndex + 1) % UPGRADE_DEFS.length;
    }
  }

  function menuActivate() {
    if (mode === 'title') {
      var items = titleItems();
      var it = items[menuIndex % items.length];
      if (!it) return;
      if (it.id === 'campaign') {
        startCampaign(profile.unlocked - 1);
      } else if (it.id === 'levels') {
        mode = 'levels';
        levelIndex = Math.min(9, Math.max(0, profile.unlocked - 1));
      } else if (it.id === 'endless') {
        startEndless();
      } else if (it.id === 'upgrades') {
        mode = 'upgrades';
        upgradeIndex = 0;
      } else if (it.id === 'players') {
        profile.players = profile.players === 2 ? 1 : 2;
        saveProfile();
        A.menuMove();
      }
    } else if (mode === 'levels') {
      if (levelIndex + 1 <= profile.unlocked) {
        startCampaign(levelIndex);
      } else {
        A.error();
        toast = null;
      }
    } else if (mode === 'upgrades') {
      tryBuyUpgrade(upgradeIndex);
    }
  }

  function handleMenuKey(code) {
    if (code === 'KeyL') {
      toggleLanguage();
      return;
    }
    if (code === 'Escape' || code === 'Backspace') {
      menuBack();
      return;
    }
    if (mode === 'title') {
      if (code === 'ArrowUp' || code === 'KeyW') menuMoveByDir('up');
      else if (code === 'ArrowDown' || code === 'KeyS') menuMoveByDir('down');
      else if (code === 'ArrowLeft' || code === 'KeyA') menuMoveByDir('left');
      else if (code === 'ArrowRight' || code === 'KeyD') menuMoveByDir('right');
      else if (code === 'Enter' || code === 'Space') menuActivate();
    } else if (mode === 'levels') {
      if (code === 'ArrowUp' || code === 'KeyW') menuMoveByDir('up');
      else if (code === 'ArrowDown' || code === 'KeyS') menuMoveByDir('down');
      else if (code === 'ArrowLeft' || code === 'KeyA') menuMoveByDir('left');
      else if (code === 'ArrowRight' || code === 'KeyD') menuMoveByDir('right');
      else if (code === 'Enter' || code === 'Space') menuActivate();
    } else if (mode === 'upgrades') {
      if (code === 'ArrowUp' || code === 'KeyW') menuMoveByDir('up');
      else if (code === 'ArrowDown' || code === 'KeyS') menuMoveByDir('down');
      else if (code === 'Enter' || code === 'Space') menuActivate();
    }
  }

  function handlePointer(x, y) {
    if (mode === 'title' || mode === 'levels' || mode === 'upgrades' || mode === 'pause') {
      for (var i = hitRegions.length - 1; i >= 0; i--) {
        var r = hitRegions[i];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          r.action();
          return;
        }
      }
      if (mode === 'pause' && x < FW) {
        // пустой клик по полю на паузе возобновляет игру
        togglePause();
      }
      return;
    }
    if (mode === 'play') {
      for (var j = 0; j < abilitySlots.length; j++) {
        var s = abilitySlots[j];
        if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) {
          useAbility(s.id);
          return;
        }
      }
      return;
    }
    if (mode === 'gameover' || mode === 'victory') {
      // На экране проигрыша может быть кнопка «продолжить за рекламу».
      for (var k = hitRegions.length - 1; k >= 0; k--) {
        var gr = hitRegions[k];
        if (x >= gr.x && x <= gr.x + gr.w && y >= gr.y && y <= gr.y + gr.h) {
          gr.action();
          return;
        }
      }
      leaveToMenu();
    }
  }

  // ---- Умения ----

  function abilityActive(id) {
    if (id === 'shield') {
      for (var i = 0; i < players.length; i++) {
        if (players[i] && players[i].alive && players[i].shield > 0) return true;
      }
      return false;
    }
    if (id === 'base') return baseShieldTimer > 0;
    if (id === 'freeze') return freezeTimer > 0;
    if (id === 'bomb') return !!airStrike;
    if (id === 'ally') return countAllies() > 0;
    return false;
  }

  function giveCharge(id) {
    if (!inventory.hasOwnProperty(id)) return;
    if ((inventory[id] || 0) < MAX_CHARGES) {
      inventory[id]++;
      toast = { text: abilityName(id) + ' +1', t: 1.0, color: ABILITY_COLORS[id] };
    } else {
      addScore(500);
    }
  }

  function useAbility(id) {
    if (mode !== 'play') return false;
    if (!inventory.hasOwnProperty(id)) return false;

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
    if (id === 'bomb' && airStrike) {
      A.error();
      return false;
    }

    if (id === 'shield') {
      for (var i = 0; i < players.length; i++) {
        var p = players[i];
        if (p && p.alive) p.shield = Math.max(p.shield, 10);
      }
      A.shieldOn();
    } else if (id === 'base') {
      applyBaseShield();
      A.baseShield();
    } else if (id === 'freeze') {
      freezeTimer = 8;
      A.freeze();
    } else if (id === 'bomb') {
      startAirStrike();
      A.airstrike();
    } else if (id === 'ally') {
      if (!spawnAlly()) {
        A.error();
        return false;
      }
      A.ally();
    }

    inventory[id]--;
    A.ability();
    toast = { text: abilityName(id), t: 1.0, color: ABILITY_COLORS[id] || '#ffd23f' };
    return true;
  }

  function applyBaseShield() {
    baseShieldTimer = 15;
    for (var i = 0; i < baseWalls.length; i++) {
      var idx = cellIndex(baseWalls[i][0], baseWalls[i][1]);
      if (field.type[idx] !== T.BASE && field.type[idx] !== T.BASE_DEAD) {
        field.type[idx] = T.STEEL;
        field.brick[idx] = 0;
      }
    }
  }

  function revertBaseWalls() {
    for (var i = 0; i < baseWalls.length; i++) {
      var idx = cellIndex(baseWalls[i][0], baseWalls[i][1]);
      if (field.type[idx] !== T.BASE && field.type[idx] !== T.BASE_DEAD) {
        field.type[idx] = T.BRICK;
        field.brick[idx] = 15;
      }
    }
  }

  function startAirStrike() {
    airStrike = {
      t: 0,
      dur: 1.9,
      dir: Math.random() < 0.5 ? 1 : -1,
      y: Math.round(FH * 0.14),
      dropped: false
    };
  }

  function updateAirStrike(dt) {
    if (!airStrike) return;
    airStrike.t += dt;

    if (!airStrike.dropped && airStrike.t >= 0.72) {
      airStrike.dropped = true;

      var enemies = [];
      for (var i = 0; i < tanks.length; i++) {
        if (tanks[i].kind === 'enemy' && tanks[i].alive) enemies.push(tanks[i]);
      }
      for (var j = 0; j < enemies.length; j++) killEnemy(enemies[j]);

      // Взрывы на пустых клетках для красоты
      var spots = [];
      for (var cy = 0; cy < GH; cy++) {
        for (var cx = 0; cx < GW; cx++) {
          var t = field.type[cellIndex(cx, cy)];
          if (t !== T.EMPTY && t !== T.ICE && t !== T.TREE) continue;
          if (tankAtCell(cx, cy)) continue;
          if (Math.abs(cx - baseCell.x) <= 1 && Math.abs(cy - baseCell.y) <= 1) continue;
          spots.push([cx, cy]);
        }
      }
      // перемешиваем
      for (var k = spots.length - 1; k > 0; k--) {
        var r = Math.floor(Math.random() * (k + 1));
        var tmp = spots[k];
        spots[k] = spots[r];
        spots[r] = tmp;
      }
      var num = Math.min(spots.length, 7 + Math.floor(Math.random() * 4));
      for (var s = 0; s < num; s++) {
        explosion(spots[s][0] * 16 + 8, spots[s][1] * 16 + 8, 0.75);
      }
      shake = Math.max(shake, 8);
      A.explode(true);
    }

    if (airStrike.t >= airStrike.dur) airStrike = null;
  }

  // ---- Бонусы ----

  function dropPowerup() {
    if (powerups.length > 0) return;

    var type = DROP_TABLE[Math.floor(Math.random() * DROP_TABLE.length)];
    var spots = [];

    for (var cy = 1; cy < GH; cy++) {
      for (var cx = 0; cx < GW; cx++) {
        if (Math.abs(cx - baseCell.x) <= 1 && Math.abs(cy - baseCell.y) <= 1) continue;
        if (cy >= GH - 3 && Math.abs(cx - baseCell.x) <= 3) continue;
        var t = field.type[cellIndex(cx, cy)];
        if (t !== T.EMPTY && t !== T.ICE && t !== T.TREE) continue;
        if (tankAtCell(cx, cy)) continue;
        spots.push({ x: cx, y: cy });
      }
    }

    var spot = spots.length
      ? spots[Math.floor(Math.random() * spots.length)]
      : { x: Math.max(1, baseCell.x - 2), y: Math.max(1, baseCell.y - 3) };

    powerups.push({
      x: spot.x * 16,
      y: spot.y * 16,
      type: type,
      t: 0,
      life: 24,
      dead: false
    });
  }

  function updatePowerups(dt) {
    for (var i = 0; i < powerups.length; i++) {
      var pu = powerups[i];
      if (pu.dead) continue;
      pu.t += dt;
      pu.life -= dt;
      if (pu.life <= 0) {
        pu.dead = true;
        continue;
      }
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
    for (var k = 0; k < powerups.length; k++) {
      if (!powerups[k].dead) alive.push(powerups[k]);
    }
    powerups = alive;
  }

  function collectPowerup(pu, p) {
    pu.dead = true;
    A.powerup();
    addScore(500, pu.x + 8, pu.y + 6);
    pickupBurst(pu.x + 8, pu.y + 8);

    if (pu.type === 'star') {
      if (p.star < 3) {
        var before = p.maxHp;
        p.star++;
        runStars[p.index] = p.star;
        p.maxHp = playerMaxHp(p);
        p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - before));
      } else {
        addScore(1000, pu.x + 8, pu.y + 6);
      }
    } else if (pu.type === 'life') {
      lives++;
      A.extraLife();
    } else {
      giveCharge(pu.type);
    }
  }

  // ---- Стрельба ----

  function tryFire(t) {
    if (t.fireCd > 0) return;

    var isPlayer = t.kind === 'player';
    var maxBullets = isPlayer ? STAR_MAX_BULLETS[t.star] : 1;
    var count = 0;
    for (var i = 0; i < bullets.length; i++) {
      if (bullets[i].owner === t) count++;
    }
    if (count >= maxBullets) return;

    var shots = isPlayer ? STAR_SHOT[t.star] : 1;
    var d = DIR[t.dir];
    var speed = isPlayer ? PLAYER_BULLET_SPEED : t.kind === 'ally' ? PLAYER_BULLET_SPEED - 25 : ENEMY_BULLET_SPEED;

    for (var s = 0; s < shots; s++) {
      var off = shots === 1 ? 0 : s === 0 ? -4 : 4;
      bullets.push({
        x: t.x + 8 + d.x * 7 + -d.y * off,
        y: t.y + 8 + d.y * 7 + d.x * off,
        dir: t.dir,
        speed: speed,
        side: t.side,
        team: t.team,
        owner: t,
        alive: true
      });
    }

    t.fireCd = isPlayer
      ? STAR_COOLDOWN[t.star]
      : t.kind === 'ally'
      ? 0.55
      : ENEMY[t.type] ? ENEMY[t.type].fire : 1;

    if (isPlayer) A.shoot();
    else if (t.kind === 'ally') A.enemyShoot();
    else A.enemyShoot();
  }

  function updateBullets(dt) {
    for (var i = 0; i < bullets.length; i++) {
      var b = bullets[i];
      if (!b.alive) continue;

      var d = DIR[b.dir];
      var dist = b.speed * dt;
      var steps = Math.max(1, Math.ceil(dist / 3));
      var stepLen = dist / steps;

      for (var s = 0; s < steps && b.alive; s++) {
        b.x += d.x * stepLen;
        b.y += d.y * stepLen;

        if (b.x < 0 || b.y < 0 || b.x > FW || b.y > FH) {
          b.alive = false;
          break;
        }

        if (bulletHitsTile(b)) {
          b.alive = false;
          break;
        }

        if (bulletHitsTank(b)) {
          b.alive = false;
          break;
        }
      }
    }

    collideBullets();

    var alive = [];
    for (var j = 0; j < bullets.length; j++) {
      if (bullets[j].alive) alive.push(bullets[j]);
    }
    bullets = alive;
  }

  function bulletHitsTile(b) {
    var cx = Math.floor(b.x / CELL);
    var cy = Math.floor(b.y / CELL);
    if (!inField(cx, cy)) return true;

    var i = cellIndex(cx, cy);
    var t = field.type[i];

    if (t === T.BRICK) {
      // Союзник не пробивает кирпич: его пули гаснут в стене и не открывают
      // врагам проход к орлу. Игрок и враги кирпич по-прежнему разрушают.
      if (b.side === 'ally') {
        spark(b.x, b.y, '#c9764a', 5);
        A.hit();
        return true;
      }
      var qx = b.x - cx * CELL < 8 ? 0 : 1;
      var qy = b.y - cy * CELL < 8 ? 0 : 1;
      var bit = 1 << (qy * 2 + qx);
      if (!(field.brick[i] & bit)) return false;
      damageBrick(i, b);
      return true;
    }

    if (t === T.STEEL) {
      spark(b.x, b.y, '#cfe0f2', 6);
      A.steel();
      return true;
    }

    if (t === T.BASE) {
      if (baseShieldTimer > 0) {
        spark(b.x, b.y, '#8ce06a', 8);
        A.steel();
      } else if (b.team === 'evil') {
        destroyBase();
      } else {
        spark(b.x, b.y, '#ffd23f', 6);
        A.steel();
      }
      return true;
    }

    if (t === T.BASE_DEAD) return true;

    return false;
  }

  function damageBrick(i, b) {
    var cx = i % GW;
    var cy = Math.floor(i / GW);
    var qx = b ? (b.x - cx * CELL < 8 ? 0 : 1) : 0;
    var qy = b ? (b.y - cy * CELL < 8 ? 0 : 1) : 0;
    var dir = b ? b.dir : 'up';

    var mask;
    if (dir === 'up' || dir === 'down') mask = qy === 0 ? 3 : 12;
    else mask = qx === 0 ? 5 : 10;

    var before = field.brick[i];
    var after = before & ~mask;
    field.brick[i] = after;

    for (var q = 0; q < 4; q++) {
      if ((before & (1 << q)) && !(after & (1 << q))) brickDebris(cx, cy, q);
    }

    if (after === 0) {
      field.type[i] = T.EMPTY;
      field.brick[i] = 0;
    }

    A.brick();
  }

  function bulletHitsTank(b) {
    for (var i = 0; i < tanks.length; i++) {
      var t = tanks[i];
      if (!t.alive || t === b.owner) continue;
      if (t.team === b.team) continue;
      if (t.spawn > 0) continue;

      if (b.x > t.x && b.x < t.x + 16 && b.y > t.y && b.y < t.y + 16) {
        if (t.kind === 'player') bulletHitPlayer(t, b);
        else if (t.kind === 'ally') bulletHitAlly(t, b);
        else hitEnemy(t, b);
        return true;
      }
    }
    return false;
  }

  function bulletHitPlayer(p, b) {
    if (p.shield > 0 || p.invuln > 0) {
      spark(b.x, b.y, '#9ce7ff', 8);
      A.steel();
      return;
    }
    p.hp--;
    p.hitFlash = 0.18;
    p.invuln = 1.1;
    if (p.hp > 0) {
      A.hit();
      spark(b.x, b.y, '#ffd23f', 6);
    } else {
      killPlayer(p);
    }
  }

  function bulletHitAlly(a, b) {
    if (a.shield > 0 || a.invuln > 0) {
      spark(b.x, b.y, '#9ce7ff', 6);
      return;
    }
    a.hp--;
    a.hitFlash = 0.15;
    a.invuln = 0.6;
    if (a.hp > 0) {
      A.hit();
      spark(b.x, b.y, '#bfe4ff', 6);
    } else {
      a.alive = false;
      explosion(a.x + 8, a.y + 8, 1.1);
      A.explode(false);
    }
  }

  function hitEnemy(e, b) {
    e.hp--;
    e.hitFlash = 0.13;
    A.hit();
    if (e.hp > 0) return;
    killEnemy(e);
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    explosion(e.x + 8, e.y + 8, 1);
    A.explode(false);
    addScore(ENEMY[e.type].score, e.x + 8, e.y + 4);
    if (e.isBonus) dropPowerup();

    if (runKind === 'endless') {
      endlessKills++;
      var w = 1 + Math.floor(endlessKills / 8);
      if (w > endlessWave) {
        endlessWave = w;
        A.stageStart();
        toast = { text: t('wave') + ' ' + w, t: 1.6, color: '#ffd23f' };
      }
    }
  }

  function killPlayer(p) {
    if (!p || !p.alive) return;
    p.alive = false;
    p.hp = 0;
    p.star = 0;
    runStars[p.index] = 0;
    explosion(p.x + 8, p.y + 8, 1.4);
    A.explode(true);
    shake = Math.max(shake, 6);

    if (lives > 0) {
      lives--;
      p.respawn = 1.6;
      p.out = false;
    } else {
      p.out = true;
      p.respawn = 0;
    }

    // Если живых и ожидающих возврата не осталось — конец игры.
    var someone = false;
    for (var i = 0; i < players.length; i++) {
      var q = players[i];
      if (q && (q.alive || (!q.out && q.respawn > 0))) someone = true;
    }
    if (!someone && mode === 'play') {
      mode = 'dying';
      timer = 1.4;
    }
  }

  function destroyBase() {
    if (!baseAlive) return;
    if (baseShieldTimer > 0) return;
    baseAlive = false;
    baseDestroyed = true;
    field.type[cellIndex(baseCell.x, baseCell.y)] = T.BASE_DEAD;
    explosion(baseCell.x * 16 + 8, baseCell.y * 16 + 8, 2.4);
    A.explode(true);
    shake = 10;

    for (var i = 0; i < 26; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 30 + Math.random() * 120;
      particles.push({
        x: baseCell.x * 16 + 8,
        y: baseCell.y * 16 + 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.5 + Math.random() * 0.8,
        maxLife: 1.3,
        size: Math.random() < 0.4 ? 2 : 1,
        color: ['#fff3b0', '#ffbb1c', '#ff5a1a', '#8c2a0c'][i % 4],
        g: 90,
        drag: 0.96
      });
    }

    mode = 'basefall';
    timer = 2.1;
  }

  function gameOver() {
    mode = 'gameover';
    if (runKind === 'endless' && score > profile.endlessBest) profile.endlessBest = score;
    saveProfile();
    if (P) P.gameplayStop();
    bonusOffer = !baseDestroyed;
    A.stopMusic();
    A.gameOver();
  }

  function nextStage() {
    var next = stageIndex + 1;
    if (next >= BC.MAX_STAGE) {
      mode = 'victory';
      saveProfile();
      if (P) P.gameplayStop();
      A.stopMusic();
      A.stageClear();
    } else {
      loadCampaignStage(next);
      if (P) P.gameplayStart();
      A.startMusic();
    }
  }

  function stageClear() {
    mode = 'clear';
    timer = 2.6;
    addScore(1000);
    unlockAfterClear();
    if (P) P.gameplayStop();
    A.stopMusic();
    A.stageClear();
  }

  function addScore(n, x, y) {
    if (!n) return;
    score += n;
    if (score > profile.bestScore) {
      profile.bestScore = score;
      hiScore = score;
    }
    if (runKind === 'endless' && score > profile.endlessBest) profile.endlessBest = score;

    var coins = Math.floor(score / 1000);
    if (coins > earnedCoins) {
      profile.coins += coins - earnedCoins;
      earnedCoins = coins;
      coinFlash = 0.8;
      A.coin();
      saveProfile();
    }

    if (x != null) popups.push({ x: x, y: y, text: '+' + n, t: 0 });
  }

  // ---- Обновление ----

  function update(dt) {
    time += dt;
    pollGamepads();

    if (ad.active) {
      adOverlayTick(dt);
      return;
    }

    if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
      updateMenuBackdrop(dt);
      return;
    }

    if (mode !== 'pause') updateFx(dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 12);
    if (coinFlash > 0) coinFlash -= dt;
    if (toast) {
      toast.t -= dt;
      if (toast.t <= 0) toast = null;
    }

    if (mode === 'stage') {
      timer -= dt;
      if (timer <= 0) {
        mode = 'play';
        spawnTimer = Math.min(spawnTimer, 0.5);
        if (P) P.gameplayStart();
        A.startMusic();
      }
      return;
    }

    if (mode === 'pause') return;

    if (mode === 'play') {
      updatePlay(dt);
      return;
    }

    if (mode === 'dying') {
      timer -= dt;
      if (timer <= 0) gameOver();
      return;
    }

    if (mode === 'basefall') {
      timer -= dt;
      if (timer <= 0) gameOver();
      return;
    }

    if (mode === 'clear') {
      timer -= dt;
      if (timer <= 0) nextStage();
    }
  }

  function adOverlayTick() {
    /* заглушка для ясности: во время рекламы мир заморожен */
  }

  function updatePlay(dt) {
    if (freezeTimer > 0) freezeTimer = Math.max(0, freezeTimer - dt);

    if (baseShieldTimer > 0) {
      baseShieldTimer -= dt;
      if (baseShieldTimer <= 0) {
        baseShieldTimer = 0;
        revertBaseWalls();
      }
    }

    // Возврат игроков после гибели
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p && !p.alive && !p.out && p.respawn > 0) {
        p.respawn -= dt;
        if (p.respawn <= 0) {
          p.respawn = 0;
          respawnPlayer(i);
        }
      }
    }

    for (var j = 0; j < players.length; j++) {
      if (players[j] && players[j].alive) updatePlayer(players[j], dt);
    }

    updateAllies(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updatePowerups(dt);
    updateSpawner(dt);
    updateAirStrike(dt);

    if (mode !== 'play') return;

    if (runKind === 'campaign' && countEnemies() === 0 && spawnQueue.length === 0) {
      stageClear();
    }
  }

  function updatePlayer(p, dt) {
    if (!p || !p.alive) return;

    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.spawn > 0) {
      p.spawn -= dt;
      return;
    }

    var dir = getPlayerDir(p.index);

    if (dir) {
      if (dir !== p.dir) {
        p.dir = dir;
        snapTurn(p);
      }
      var want = p.speed * dt;
      var moved = tryMove(p, dir, want);
      if (moved > 0.01) {
        p.anim += dt * 16;
        alignTank(p, dt);
        if (onIce(p)) {
          p.slide = dir;
          p.slideSpeed = p.speed;
        } else {
          p.slide = null;
        }
      }
    } else if (p.slide && onIce(p)) {
      p.slideSpeed *= Math.pow(0.05, dt);
      if (p.slideSpeed > 8) {
        tryMove(p, p.slide, p.slideSpeed * dt);
        p.anim += dt * 8;
      } else {
        p.slide = null;
      }
    } else {
      p.slide = null;
    }

    if (isFireDown(p.index)) tryFire(p);
  }

  function updateEnemies(dt) {
    for (var i = 0; i < tanks.length; i++) {
      var e = tanks[i];
      if (e.kind !== 'enemy' || !e.alive) continue;

      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.spawn > 0) {
        e.spawn -= dt;
        continue;
      }

      if (freezeTimer > 0) continue;

      if (e.fireCd > 0) e.fireCd -= dt;

      e.think -= dt;
      if (e.think <= 0 || e.blocked) {
        chooseEnemyDir(e);
        e.think = 0.35 + Math.random() * 0.8;
        e.blocked = false;
      }

      var want = e.speed * dt;
      var moved = tryMove(e, e.dir, want);
      if (moved < want * 0.5) {
        e.blocked = true;
      } else {
        e.anim += dt * 16;
        alignTank(e, dt);
      }

      if (e.fireCd <= 0) {
        if (enemyDesiresFire(e)) tryFire(e);
        else e.fireCd = 0.22;
      }
    }
  }

  function chooseEnemyDir(e) {
    var tx = baseCell.x * 16 + 8;
    var ty = baseCell.y * 16 + 8;

    var targets = [];
    for (var i = 0; i < players.length; i++) {
      if (players[i] && players[i].alive) targets.push(players[i]);
    }
    for (var j = 0; j < tanks.length; j++) {
      if (tanks[j].kind === 'ally' && tanks[j].alive) targets.push(tanks[j]);
    }
    if (targets.length && Math.random() < 0.45) {
      var tg = targets[Math.floor(Math.random() * targets.length)];
      tx = tg.x + 8;
      ty = tg.y + 8;
    }

    var opts = [];
    if (tx < e.x + 2) opts.push('left');
    if (tx > e.x + 14) opts.push('right');
    if (ty < e.y + 2) opts.push('up');
    if (ty > e.y + 14) opts.push('down');

    var dir;
    if (opts.length && Math.random() < 0.68) dir = opts[Math.floor(Math.random() * opts.length)];
    else dir = DIR_LIST[Math.floor(Math.random() * 4)];

    if (!dirOpen(e, dir)) {
      var alt = DIR_LIST.slice().sort(function () {
        return Math.random() - 0.5;
      });
      for (var k = 0; k < alt.length; k++) {
        if (dirOpen(e, alt[k])) {
          dir = alt[k];
          break;
        }
      }
    }

    e.dir = dir;
    snapTurn(e);
  }

  function dirOpen(t, dir) {
    var d = DIR[dir];
    return tankFits(t.x + d.x * 3, t.y + d.y * 3, t);
  }

  function enemyDesiresFire(e) {
    for (var i = 0; i < bullets.length; i++) {
      if (bullets[i].owner === e && bullets[i].alive) return false;
    }

    var aligned = Math.abs(e.x - baseCell.x * 16) < 10;
    for (var j = 0; j < players.length; j++) {
      var p = players[j];
      if (p && p.alive && (Math.abs(p.x - e.x) < 10 || Math.abs(p.y - e.y) < 10)) aligned = true;
    }
    for (var k = 0; k < tanks.length; k++) {
      var a = tanks[k];
      if (a.kind === 'ally' && a.alive && (Math.abs(a.x - e.x) < 10 || Math.abs(a.y - e.y) < 10)) aligned = true;
    }

    if (aligned) return Math.random() < 0.9;
    return Math.random() < 0.22;
  }

  function updateAllies(dt) {
    for (var i = 0; i < tanks.length; i++) {
      var a = tanks[i];
      if (a.kind !== 'ally' || !a.alive) continue;

      if (a.hitFlash > 0) a.hitFlash -= dt;
      if (a.invuln > 0) a.invuln -= dt;
      if (a.spawn > 0) {
        a.spawn -= dt;
        continue;
      }
      if (a.shield > 0) a.shield = Math.max(0, a.shield - dt);

      a.think -= dt;
      if (a.think <= 0 || a.blocked) {
        chooseAllyDir(a);
        a.think = 0.25 + Math.random() * 0.35;
        a.blocked = false;
      }

      var want = a.speed * dt;
      var moved = tryMove(a, a.dir, want);
      if (moved < want * 0.5) a.blocked = true;
      else {
        a.anim += dt * 16;
        alignTank(a, dt);
      }

      if (a.fireCd > 0) a.fireCd -= dt;
      if (a.fireCd <= 0) {
        if (allyDesiresFire(a)) tryFire(a);
        else a.fireCd = 0.15;
      }
    }
  }

  function chooseAllyDir(a) {
    var target = null;
    var best = 1e9;
    for (var i = 0; i < tanks.length; i++) {
      var e = tanks[i];
      if (e.kind !== 'enemy' || !e.alive) continue;
      var d = Math.abs(e.x - a.x) + Math.abs(e.y - a.y);
      if (d < best) {
        best = d;
        target = e;
      }
    }

    var tx = target ? target.x + 8 : baseCell.x * 16 + 8;
    var ty = target ? target.y + 8 : baseCell.y * 16 + 8;

    var opts = [];
    if (tx < a.x + 2) opts.push('left');
    if (tx > a.x + 14) opts.push('right');
    if (ty < a.y + 2) opts.push('up');
    if (ty > a.y + 14) opts.push('down');

    var dir;
    if (opts.length && Math.random() < 0.75) dir = opts[Math.floor(Math.random() * opts.length)];
    else dir = DIR_LIST[Math.floor(Math.random() * 4)];

    if (!dirOpen(a, dir)) {
      var alt = DIR_LIST.slice().sort(function () {
        return Math.random() - 0.5;
      });
      for (var k = 0; k < alt.length; k++) {
        if (dirOpen(a, alt[k])) {
          dir = alt[k];
          break;
        }
      }
    }

    a.dir = dir;
    snapTurn(a);
  }

  function allyDesiresFire(a) {
    for (var i = 0; i < bullets.length; i++) {
      if (bullets[i].owner === a && bullets[i].alive) return false;
    }
    for (var j = 0; j < tanks.length; j++) {
      var e = tanks[j];
      if (e.kind !== 'enemy' || !e.alive || e.spawn > 0) continue;
      if (Math.abs(e.x - a.x) < 10 || Math.abs(e.y - a.y) < 10) return Math.random() < 0.9;
    }
    return Math.random() < 0.2;
  }

  function updateSpawner(dt) {
    if (runKind === 'endless') {
      spawnTimer -= dt;
      if (spawnTimer > 0) return;

      var maxActive = Math.min(7, 4 + Math.floor(endlessWave / 3));
      if (countEnemies() >= maxActive) return;

      for (var attempt = 0; attempt < 6; attempt++) {
        var pt = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
        if (!tankFits(pt.x, pt.y, null)) continue;
        var e = makeEnemy(endlessEnemyType(), pt.x, pt.y);
        e.isBonus = spawnCount % 4 === 3;
        tanks.push(e);
        A.spawn();
        spawnCount++;
        spawnTimer = Math.max(0.75, 2.1 - endlessWave * 0.11) * (0.75 + Math.random() * 0.5);
        return;
      }
      spawnTimer = 0.25;
      return;
    }

    if (!spawnQueue.length) return;

    spawnTimer -= dt;
    if (spawnTimer > 0) return;

    var maxAct = 4 + Math.floor((stageNum - 1) / 4);
    if (countEnemies() >= maxAct) return;

    for (var n = 0; n < 3; n++) {
      var idx = (spawnCount + n) % spawnPoints.length;
      var ptx = spawnPoints[idx].x;
      var pty = spawnPoints[idx].y;
      if (!tankFits(ptx, pty, null)) continue;

      var code = spawnQueue.shift();
      var type = CODES[code] || 'basic';
      var en = makeEnemy(type, ptx, pty);
      en.isBonus = spawnCount % 4 === 3;
      tanks.push(en);
      spawnCount++;
      A.spawn();
      spawnTimer = Math.max(0.9, 2.4 - stageNum * 0.13);
      return;
    }

    spawnTimer = 0.25;
  }

  function endlessEnemyType() {
    var w = endlessWave;
    var wb = Math.max(14, 62 - w * 8);
    var wf = 24;
    var wp = Math.min(30, 10 + w * 4);
    var wa = Math.min(30, 8 + w * 5);
    var total = wb + wf + wp + wa;
    var r = Math.random() * total;
    if (r < wb) return 'basic';
    if (r < wb + wf) return 'fast';
    if (r < wb + wf + wp) return 'power';
    return 'armor';
  }

  function collideBullets() {
    for (var i = 0; i < bullets.length; i++) {
      var a = bullets[i];
      if (!a.alive) continue;
      for (var j = i + 1; j < bullets.length; j++) {
        var b = bullets[j];
        if (!b.alive || a.team === b.team) continue;
        if (Math.abs(a.x - b.x) < 6 && Math.abs(a.y - b.y) < 6) {
          a.alive = false;
          b.alive = false;
          spark((a.x + b.x) / 2, (a.y + b.y) / 2, '#fff3b0', 6);
          A.hit();
          break;
        }
      }
    }
  }

  // ---- Эффекты ----

  function updateFx(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      if (p.drag) p.vx *= Math.pow(p.drag, dt * 60);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (var j = effects.length - 1; j >= 0; j--) {
      effects[j].t += dt;
      if (effects[j].t >= effects[j].dur) effects.splice(j, 1);
    }

    for (var k = popups.length - 1; k >= 0; k--) {
      popups[k].t += dt;
      popups[k].y -= dt * 18;
      if (popups[k].t > 1.1) popups.splice(k, 1);
    }
  }

  function spawnBurst(x, y, count, colors, spread, gravity) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = Math.random() * (spread || 90);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.25 + Math.random() * 0.45,
        maxLife: 0.7,
        size: Math.random() < 0.4 ? 2 : 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        g: gravity == null ? 20 : gravity,
        drag: 0.94
      });
    }
  }

  function brickDebris(cx, cy, q) {
    var x = cx * 16 + (q & 1) * 8 + 4;
    var y = cy * 16 + ((q >> 1) & 1) * 8 + 4;
    spawnBurst(x, y, 3, ['#c9764a', '#a9522b', '#6f2f14'], 70, 140);
  }

  function spark(x, y, color, count) {
    for (var i = 0; i < (count || 6); i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 20 + Math.random() * 80;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.1 + Math.random() * 0.22,
        maxLife: 0.32,
        size: 1,
        color: color,
        g: 0,
        drag: 0.9
      });
    }
  }

  function pickupBurst(x, y) {
    spawnBurst(x, y, 14, ['#ffe27a', '#ffd23f', '#ffffff', '#ffb020'], 110, -10);
  }

  function explosion(x, y, scale) {
    var s = scale || 1;
    effects.push({ x: x, y: y, t: 0, dur: 0.36 + 0.12 * s, scale: s });
    spawnBurst(x, y, Math.round(9 * s), ['#fff3b0', '#ffbb1c', '#ff5a1a', '#8c2a0c'], 120 * s, 40);
    shake = Math.min(7, shake + 1.6 * s);
  }

  // ---- Отрисовка ----

  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;

    if (mode === 'title' || mode === 'levels' || mode === 'upgrades') {
      hitRegions = [];
      if (mode === 'title') drawTitle();
      else if (mode === 'levels') drawLevelSelect();
      else drawUpgradeMenu();
      return;
    }

    ctx.save();
    if (shake > 0) {
      var m = Math.ceil(shake);
      ctx.translate(Math.round((Math.random() * 2 - 1) * m), Math.round((Math.random() * 2 - 1) * m));
    }
    drawWorld();
    ctx.restore();

    drawHUD();
    drawOverlays();
  }

  function drawWorld() {
    ctx.drawImage(bgCache.current, 0, 0);

    var cx, cy, i, t, x, y;

    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        i = cellIndex(cx, cy);
        if (field.type[i] === T.ICE) G.drawIce(ctx, cx * 16, cy * 16);
      }
    }

    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        i = cellIndex(cx, cy);
        if (field.type[i] === T.WATER) G.drawWater(ctx, cx * 16, cy * 16, time);
      }
    }

    var blinkShield = baseShieldTimer > 0 && baseShieldTimer < 3 && Math.floor(baseShieldTimer * 6) % 2 === 0;

    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        i = cellIndex(cx, cy);
        t = field.type[i];
        x = cx * 16;
        y = cy * 16;

        if (t === T.BRICK) {
          G.drawBrick(ctx, x, y, field.brick[i]);
        } else if (t === T.STEEL) {
          if (blinkShield && isBaseWall(cx, cy)) G.drawBrick(ctx, x, y, 15);
          else G.drawSteel(ctx, x, y);
        } else if (t === T.BASE) {
          G.drawEagle(ctx, x, y, false);
        } else if (t === T.BASE_DEAD) {
          G.drawEagle(ctx, x, y, true);
        }
      }
    }

    for (i = 0; i < powerups.length; i++) {
      var pu = powerups[i];
      if (pu.life < 4 && Math.floor(pu.life * 6) % 2 === 0) continue;
      G.drawPowerup(ctx, pu.type, pu.x, pu.y, pu.t);
    }

    for (i = 0; i < tanks.length; i++) {
      if (tanks[i].kind === 'enemy' || tanks[i].kind === 'ally') drawTank(tanks[i]);
    }
    for (i = 0; i < players.length; i++) drawTank(players[i]);

    // Трава поверх танков
    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        if (field.type[cellIndex(cx, cy)] === T.TREE) {
          ctx.globalAlpha = 0.84;
          G.drawTree(ctx, cx * 16, cy * 16, cx, cy);
          ctx.globalAlpha = 1;
        }
      }
    }

    for (i = 0; i < bullets.length; i++) drawBullet(bullets[i]);

    if (airStrike) {
      var prog = Math.min(1, airStrike.t / airStrike.dur);
      var px = airStrike.dir > 0 ? -30 + (FW + 60) * prog : FW + 4 - (FW + 60) * prog;
      G.drawPlane(ctx, Math.round(px), airStrike.y, airStrike.dir < 0);
    }

    for (i = 0; i < effects.length; i++) drawEffect(effects[i]);

    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.5)));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (i = 0; i < popups.length; i++) {
      var pop = popups[i];
      drawText(ctx, pop.text, pop.x, pop.y, '#ffe27a', 1, {
        align: 'center',
        alpha: Math.max(0, 1 - pop.t / 1.1),
        shadow: '#000000'
      });
    }

    if (baseShieldTimer > 0) {
      drawShieldAt(baseCell.x * 16 + 8, baseCell.y * 16 + 8, time * 0.6);
    }

    if (toast) {
      drawText(ctx, toast.text, FW / 2, 14, toast.color || '#ffd23f', 1, {
        align: 'center',
        alpha: Math.min(1, toast.t * 4),
        shadow: '#000000'
      });
    }
  }

  function drawTank(t) {
    if (!t || !t.alive) return;

    if (t.spawn > 0) {
      drawSpawn(t);
      return;
    }

    var key;
    if (t.kind === 'player') key = t.index === 0 ? 'player' : 'player2';
    else if (t.kind === 'ally') key = 'ally';
    else {
      key = t.type;
      if (t.type === 'armor') key = t.hp >= 3 ? 'armor' : t.hp === 2 ? 'armor2' : 'armor1';
    }

    var set = G.sprites[key] || G.sprites.basic;
    if (freezeTimer > 0 && t.kind === 'enemy') set = G.sprites.frozen;

    var phase = Math.floor(t.anim) % 2;
    var spr = set[phase];

    ctx.save();
    ctx.translate(Math.round(t.x) + 8, Math.round(t.y) + 8);
    ctx.rotate(DIR[t.dir].a);
    ctx.drawImage(spr, -8, -8);

    if (t.hitFlash > 0) {
      ctx.globalAlpha = Math.min(1, t.hitFlash * 7);
      ctx.drawImage(G.sprites.white[phase], -8, -8);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (t.isBonus && Math.floor(time * 6) % 2 === 0) {
      ctx.strokeStyle = '#ff4b3e';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(t.x) + 0.5, Math.round(t.y) + 0.5, 15, 15);
    }

    if (t.shield > 0) drawShieldAt(t.x + 8, t.y + 8, t.shield);
  }

  function drawShieldAt(cx, cy, phase) {
    var r = 11;
    for (var i = 0; i < 8; i++) {
      var a = phase * 4 + (i * Math.PI) / 4;
      var px = Math.round(cx + Math.cos(a) * r);
      var py = Math.round(cy + Math.sin(a) * r);
      ctx.fillStyle = i % 2 === 0 ? '#bff3ff' : '#4fc3f7';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
  }

  function drawSpawn(t) {
    var cx = Math.round(t.x) + 8;
    var cy = Math.round(t.y) + 8;
    var p = 1 - Math.max(0, t.spawn) / 0.85;
    var r = 2 + p * 9;

    for (var i = 0; i < 8; i++) {
      var a = time * 9 + (i * Math.PI) / 4;
      var px = cx + Math.round(Math.cos(a) * r);
      var py = cy + Math.round(Math.sin(a) * r);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffd23f';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }

    var sz = Math.max(2, Math.round((1 - p) * 9));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - (sz >> 1), cy - (sz >> 1), sz, sz);
  }

  function drawBullet(b) {
    var x = Math.round(b.x);
    var y = Math.round(b.y);
    var vertical = b.dir === 'up' || b.dir === 'down';

    if (b.side === 'player') {
      ctx.fillStyle = 'rgba(255, 210, 63, 0.35)';
      ctx.fillRect(x - 2, y - 3, 4, 6);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(vertical ? x - 1 : x - 3, vertical ? y - 3 : y - 1, vertical ? 3 : 6, vertical ? 6 : 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else if (b.side === 'ally') {
      ctx.fillStyle = 'rgba(111, 211, 255, 0.35)';
      ctx.fillRect(x - 2, y - 3, 4, 6);
      ctx.fillStyle = '#6fd3ff';
      ctx.fillRect(vertical ? x - 1 : x - 3, vertical ? y - 3 : y - 1, vertical ? 3 : 6, vertical ? 6 : 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else {
      ctx.fillStyle = 'rgba(255, 90, 60, 0.35)';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#ff6a4d';
      ctx.fillRect(vertical ? x - 1 : x - 3, vertical ? y - 3 : y - 1, vertical ? 3 : 6, vertical ? 6 : 3);
      ctx.fillStyle = '#ffe3d6';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  function drawEffect(e) {
    var p = Math.min(1, e.t / e.dur);
    var maxR = 20 * e.scale;
    var r = 4 + p * maxR;

    var colors = ['#fff7cf', '#ffc21a', '#ff5a1a', '#8c1f0a'];
    for (var i = 0; i < 4; i++) {
      var rr = r * (1 - i * 0.22);
      if (rr <= 0) continue;
      ctx.fillStyle = colors[i];
      var q = Math.round(rr / 2);
      ctx.fillRect(Math.round(e.x) - q, Math.round(e.y) - q, Math.round(rr), Math.round(rr));
    }

    if (p < 0.18) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 3, 6, 6);
    }
  }

  // ---- HUD ----

  function drawHUD() {
    var x0 = FW;
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(x0, 0, HUD_W, CH);
    ctx.fillStyle = '#1a2230';
    ctx.fillRect(x0, 0, 2, CH);
    ctx.fillStyle = '#2c3a4e';
    ctx.fillRect(x0 + 2, 0, 1, CH);

    var hx = x0 + 6;
    var right = x0 + HUD_W - 6;
    var i;

    if (runKind === 'campaign') {
      var remain = spawnQueue.length;
      for (i = 0; i < tanks.length; i++) {
        if (tanks[i].kind === 'enemy' && tanks[i].alive) remain++;
      }
      for (i = 0; i < stageTotal; i++) {
        var col = i % 5;
        var row = Math.floor(i / 5);
        G.drawMiniTank(ctx, hx + col * 9, 8 + row * 9, i < remain ? '#c6cfdb' : '#333c49');
      }
    } else {
      drawText(ctx, t('wave'), hx, 8, '#7d8798', 1);
      drawText(ctx, String(endlessWave), right, 4, '#ffd23f', 2, { align: 'right' });
      drawText(ctx, t('kills') + ' ' + endlessKills, hx, 26, '#93a3ba', 1);
      drawText(ctx, t('best') + ' ' + pad(profile.endlessBest, 6), hx, 36, '#5c6a7d', 1);
    }

    drawText(ctx, t('score'), hx, 50, '#7d8798', 1);
    drawText(ctx, pad(score, 6), right, 60, '#ffd23f', 1, { align: 'right' });

    drawText(ctx, t('hi'), hx, 74, '#7d8798', 1);
    drawText(ctx, pad(profile.bestScore, 6), right, 84, '#e8edf6', 1, { align: 'right' });

    if (runKind === 'campaign') {
      drawText(ctx, t('stage') + ' ' + stageNum + '/' + BC.MAX_STAGE, hx, 98, '#93a3ba', 1);
    } else {
      drawText(ctx, t('endlessShort'), hx, 98, '#93a3ba', 1);
    }

    drawText(ctx, t('lives') + ' ' + Math.max(1, lives + 1), hx, 110, '#e8edf6', 1);

    for (i = 0; i < players.length; i++) {
      var p = players[i];
      var py = 124 + i * 12;
      var col = i === 0 ? '#e2b52f' : '#e0683d';
      G.drawMiniTank(ctx, hx, py, p && (p.alive || p.respawn > 0) ? col : '#48566a');
      drawText(ctx, i === 0 ? t('p1') : t('p2'), hx + 8, py, '#93a3ba', 1);
      var st = p ? p.star || 0 : 0;
      for (var s = 0; s < 3; s++) {
        G.drawStar(ctx, hx + 22 + s * 6, py + 1, s < st ? '#ffd23f' : '#2e3745');
      }
      if (p && p.out) drawText(ctx, t('out'), hx + 44, py, '#ff7a6a', 1);
      else if (p && !p.alive) drawText(ctx, t('wait'), hx + 44, py, '#ff7a6a', 1);
      else if (p) drawText(ctx, t('hp') + Math.max(0, p.hp), hx + 44, py, '#e8edf6', 1);
    }

    drawText(ctx, t('skills'), hx, 148, '#7d8798', 1);

    abilitySlots = [];
    for (i = 0; i < ABILITY_ORDER.length; i++) {
      var id = ABILITY_ORDER[i];
      var sx = hx + i * 18;
      var sy = 157;
      var count = inventory[id] || 0;
      var active = abilityActive(id);

      ctx.fillStyle = '#0b1119';
      ctx.fillRect(sx - 1, sy - 1, 18, 18);

      if (count > 0 || active) {
        ctx.fillStyle = active ? ABILITY_COLORS[id] : '#56657a';
        ctx.fillRect(sx - 1, sy - 1, 18, 1);
        ctx.fillRect(sx - 1, sy + 16, 18, 1);
        ctx.fillRect(sx - 1, sy - 1, 1, 18);
        ctx.fillRect(sx + 16, sy - 1, 1, 18);
      }

      ctx.globalAlpha = count > 0 || active ? 1 : 0.28;
      G.drawPowerup(ctx, id, sx, sy, count > 0 ? time : null);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#05070b';
      ctx.fillRect(sx - 1, sy - 1, 6, 7);
      drawText(ctx, String(i + 1), sx, sy - 1, '#e8edf6', 1);

      drawText(ctx, 'x' + count, sx + 2, sy + 18, count > 0 ? '#e8edf6' : '#5c6a7d', 1);

      abilitySlots.push({ x: sx - 2, y: sy - 2, w: 20, h: 20, id: id });
    }

    var cy2 = 188;
    G.drawCoin(ctx, hx, cy2);
    drawText(ctx, String(profile.coins), hx + 14, cy2 + 1, coinFlash > 0 ? '#fff3a0' : '#ffd23f', 1);
    drawText(ctx, t('coins'), hx + 44, cy2 + 2, '#7d8798', 1);
  }

  // ---- Оверлеи ----

  function drawOverlays() {
    hitRegions = [];
    var ox = FW / 2;

    if (mode === 'stage') {
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, CW, CH);

      var p = 1 - Math.max(0, timer) / 2.0;
      var midY = Math.round(CH / 2);
      drawText(ctx, introTitle, ox, midY - 24, '#e8edf6', 2, { align: 'center' });
      drawText(ctx, introSub || '', ox, midY - 2, '#5ad1ff', 1, { align: 'center' });
      if (p > 0.55) {
        drawText(ctx, t('ready'), ox, midY + 20, '#ffd23f', 1, {
          align: 'center',
          alpha: Math.min(1, (p - 0.55) * 4)
        });
      }
      return;
    }

    if (mode === 'pause') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.64)';
      ctx.fillRect(0, 0, CW, CH);
      var cy = Math.round(CH / 2);
      drawText(ctx, t('paused'), ox, cy - 50, '#ffd23f', 2, { align: 'center', shadow: '#000000' });

      var bw = 74;
      var bh = 18;
      var by = cy + 12;
      var b1 = ox - bw - 6;
      var b2 = ox + 6;
      drawMenuButton(t('resume'), b1, by, bw, bh, function () {
        togglePause();
      }, true);
      drawMenuButton(t('quit'), b2, by, bw, bh, function () {
        leaveToMenu();
      }, false);

      drawText(ctx, coarsePointer ? t('pauseHintTouch') : t('pauseHint'), ox, cy - 28, '#93a3ba', 1, {
        align: 'center'
      });

      if (isRewardedAvailable()) {
        var aw = 154;
        var ah = 18;
        var ax = ox - aw / 2;
        var ay = cy + 34;
        drawMenuButton(t('adCoinsButton'), ax, ay, aw, ah, function () {
          if (!ad.active && !adPending) watchRewarded(grantAdBonus);
        }, false);
        drawText(ctx, t('coins') + ': ' + profile.coins, ox, cy + 58, '#93a3ba', 1, { align: 'center' });
      }
      return;
    }

    if (mode === 'clear') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.5)';
      ctx.fillRect(0, 0, CW, CH);
      drawText(ctx, t('stageClear'), ox, Math.round(CH / 2) - 30, '#8ce06a', 2, { align: 'center', shadow: '#000000' });
      drawText(ctx, t('bonus') + ' 1000', ox, Math.round(CH / 2) - 2, '#ffd23f', 1, { align: 'center' });
      return;
    }

    if (mode === 'gameover') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.74)';
      ctx.fillRect(0, 0, CW, CH);
      var gy = Math.round(CH / 2);
      drawText(ctx, t('gameOver'), ox, gy - 52, '#ff5a4a', 2, { align: 'center', shadow: '#000000' });
      drawText(ctx, (runKind === 'endless' ? t('wave') + ' ' + endlessWave + '   ' : '') + t('score') + ' ' + pad(score, 6), ox, gy - 22, '#e8edf6', 1, {
        align: 'center'
      });
      drawText(ctx, t('hi') + ' ' + pad(profile.bestScore, 6), ox, gy - 10, '#7d8798', 1, { align: 'center' });
      if (Math.floor(time * 2) % 2 === 0) {
        drawText(ctx, coarsePointer ? t('tapContinue') : t('pressEnter'), ox, gy + 16, '#ffd23f', 1, {
          align: 'center'
        });
      }
      if (bonusOffer && isRewardedAvailable()) {
        var gw = 156;
        var gh = 18;
        var gx = ox - gw / 2;
        var gby = gy + 30;
        drawMenuButton(t('adContinue'), gx, gby, gw, gh, function () {
          if (!ad.active && !adPending) watchRewarded(grantAdLives);
        }, true);
        drawText(ctx, t('adPlusLives'), ox, gby + 22, '#8ce06a', 1, { align: 'center' });
      }
      return;
    }

    if (mode === 'victory') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.78)';
      ctx.fillRect(0, 0, CW, CH);
      var vy = Math.round(CH / 2);
      drawText(ctx, t('allClear'), ox, vy - 52, '#8ce06a', 2, { align: 'center', shadow: '#000000' });
      drawText(ctx, t('campaignComplete'), ox, vy - 22, '#5ad1ff', 1, { align: 'center' });
      drawText(ctx, t('score') + ' ' + pad(score, 6), ox, vy - 4, '#e8edf6', 1, { align: 'center' });
      if (Math.floor(time * 2) % 2 === 0) {
        drawText(ctx, coarsePointer ? t('tapContinue') : t('pressEnter'), ox, vy + 22, '#ffd23f', 1, {
          align: 'center'
        });
      }
    }
  }

  function drawMenuButton(label, x, y, w, h, action, primary) {
    ctx.fillStyle = primary ? '#263445' : '#111a26';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = primary ? '#5d7896' : '#3a4b61';
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
    drawText(ctx, label, x + w / 2, y + Math.round((h - 7) / 2), primary ? '#ffd23f' : '#c9d4e4', 1, {
      align: 'center'
    });
    hitRegions.push({ x: x, y: y, w: w, h: h, action: action });
  }

  // ---- Меню: отрисовка ----

  function titleStarsInit() {
    titleStars = [];
    // Три слоя звёзд: дальний почти неподвижен, ближний плывёт быстрее.
    var layers = [
      { n: 34, speed: 1.4, drift: 0.6, size: 1, alpha: 0.22 },
      { n: 26, speed: 4.2, drift: 1.1, size: 1, alpha: 0.42 },
      { n: 12, speed: 8.5, drift: 2.2, size: 2, alpha: 0.62 }
    ];
    for (var L = 0; L < layers.length; L++) {
      var lay = layers[L];
      for (var i = 0; i < lay.n; i++) {
        titleStars.push({
          x: Math.random() * CW,
          y: Math.random() * CH,
          s: lay.size,
          a: lay.alpha * (0.55 + Math.random() * 0.75),
          tw: Math.random() * Math.PI * 2,
          twSpeed: 0.9 + Math.random() * 2.1,
          vx: -lay.speed * (0.75 + Math.random() * 0.6),
          vy: lay.drift * (0.5 + Math.random()),
          layer: L,
          warm: Math.random() < 0.16
        });
      }
    }

    menuAct.embers = [];
    for (var e = 0; e < 16; e++) {
      menuAct.embers.push({
        x: Math.random() * CW,
        y: CH * (0.35 + Math.random() * 0.65),
        vy: -4 - Math.random() * 12,
        vx: (Math.random() - 0.5) * 8,
        life: 1 + Math.random() * 3,
        maxLife: 4,
        size: Math.random() < 0.25 ? 2 : 1,
        hue: Math.random() < 0.5 ? '#ffb23f' : '#ffd23f'
      });
    }
    menuAct.sparks = [];
    menuAct.tracers = [];
    menuAct.flash = 0;
    menuTank = null;
    menuTankTimer = 0.6;
    menuScroll = 0;
    skyline = makeSkyline();
  }

  function makeSkyline() {
    var bands = [{ color: '#070c13', h: 0.16 }, { color: '#0a1119', h: 0.24 }];
    for (var b = 0; b < bands.length; b++) {
      var total = CW * 2;
      var list = [];
      var x = 0;
      while (x < total) {
        var w = 8 + Math.floor(Math.random() * 20);
        var h = Math.floor(bands[b].h * CH * (0.4 + Math.random() * 0.9));
        list.push({
          x: x,
          w: w,
          h: h
        });
        x += w + 2 + Math.floor(Math.random() * 5);
      }
      bands[b].total = total;
      bands[b].list = list;
    }
    return bands;
  }

  function updateMenuBackdrop(dt) {
    if (mode !== 'title' && mode !== 'levels' && mode !== 'upgrades') return;
    if (!titleStars.length) titleStarsInit();

    // Звёзды-частицы
    for (var i = 0; i < titleStars.length; i++) {
      var s = titleStars[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -4) {
        s.x = CW + 4;
        s.y = Math.random() * CH;
      }
      if (s.y > CH + 4) {
        s.y = -4;
        s.x = Math.random() * CW;
      }
      if (s.vy > 0 && s.y > CH * 0.62) s.vy = -s.vy;
      if (s.vy < 0 && s.y < CH * 0.15) s.vy = -s.vy;
    }

    // Угольки от земли
    for (var e = 0; e < menuAct.embers.length; e++) {
      var em = menuAct.embers[e];
      em.x += em.vx * dt + Math.sin(time * 2 + e) * 4 * dt;
      em.y += em.vy * dt;
      em.life -= dt;
      if (em.life <= 0 || em.y < 4) {
        em.x = Math.random() * CW;
        em.y = CH - 2;
        em.life = 2 + Math.random() * 3;
      }
    }

    // Вспышки искр от выстрела
    for (var p = menuAct.sparks.length - 1; p >= 0; p--) {
      var sp = menuAct.sparks[p];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 60 * dt;
      sp.life -= dt;
      if (sp.life <= 0) menuAct.sparks.splice(p, 1);
    }

    // Трассеры снарядов
    for (var t = menuAct.tracers.length - 1; t >= 0; t--) {
      var tr = menuAct.tracers[t];
      tr.x += tr.vx * dt;
      tr.life -= dt;
      if (tr.life <= 0 || tr.x < -20 || tr.x > CW + 20) menuAct.tracers.splice(t, 1);
    }
    if (menuAct.flash > 0) menuAct.flash = Math.max(0, menuAct.flash - dt * 5);

    // Параллакс города
    menuScroll += dt;

    // Проезжающие танки
    if (menuTank) {
      var tk = menuTank;
      tk.x += tk.dir * tk.speed * dt;
      tk.dist += tk.speed * dt;
      tk.phase = Math.floor(tk.dist / 3) % 2;
      tk.recoil = Math.max(0, tk.recoil - dt * 6);
      tk.fire -= dt;
      if (tk.fire <= 0 && tk.x > -30 && tk.x < CW + 30) {
        fireMenuTank(tk);
        tk.fire = 1.05 + Math.random() * 1.5;
      }
      if ((tk.dir > 0 && tk.x > CW + 34) || (tk.dir < 0 && tk.x < -34)) {
        menuTank = null;
        menuTankTimer = 1.0 + Math.random() * 1.8;
      }
    } else {
      menuTankTimer -= dt;
      if (menuTankTimer <= 0) startMenuTank();
    }
  }

  function startMenuTank() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var kinds = ['player', 'player', 'basic', 'fast', 'power'];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var useBack = Math.random() < 0.35 && skyline;
    var lane = useBack ? 0 : 1;
    var yBase = useBack ? CH - 30 : CH - 12;
    var scale = useBack ? 1 : 2;
    menuTank = {
      kind: kind,
      dir: dir,
      x: dir > 0 ? -34 : CW + 34,
      y: yBase - 16 * scale,
      baseY: yBase,
      scale: scale,
      speed: useBack ? 20 + Math.random() * 12 : 34 + Math.random() * 22,
      dist: 0,
      phase: 0,
      fire: 0.6 + Math.random() * 0.9,
      recoil: 0,
      lane: lane,
      tilt: (Math.random() - 0.5) * 0.06
    };
  }

  function fireMenuTank(tk) {
    tk.recoil = 1;
    // Танк повёрнут стволом в сторону движения, поэтому дуло — на горизонтали центра.
    var cx = tk.x - tk.dir * Math.round(tk.recoil * 1.5);
    var muzzleX = cx + tk.dir * 8 * tk.scale;
    var muzzleY = tk.y + 8 * tk.scale;
    menuAct.tracers.push({
      x: muzzleX,
      y: muzzleY,
      vx: tk.dir * (110 + Math.random() * 40),
      life: 1.6,
      color: tk.kind === 'player' ? '#ffe27a' : '#ffb23f',
      scale: tk.scale
    });
    menuAct.flash = 1;
    for (var i = 0; i < 7; i++) {
      menuAct.sparks.push({
        x: muzzleX,
        y: muzzleY,
        vx: tk.dir * (20 + Math.random() * 70),
        vy: (Math.random() - 0.5) * 70,
        life: 0.25 + Math.random() * 0.3,
        color: i % 2 ? '#ffd23f' : '#ff8a3d'
      });
    }
  }

  function drawMenuBackground() {
    var g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#0a1626');
    g.addColorStop(0.55, '#060a11');
    g.addColorStop(1, '#0a0d13');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);

    if (!titleStars.length) titleStarsInit();
    var i;

    // Дальний город (параллакс)
    drawSkyline(0, 0.35, 0);
    // Ближний город (параллакс быстрее)
    drawSkyline(1, 1.0, 1);

    // Звёздная пыль: три слоя со снежным дрейфом и мерцанием
    for (i = 0; i < titleStars.length; i++) {
      var s = titleStars[i];
      var tw = 0.55 + 0.45 * Math.sin(time * s.twSpeed + s.tw);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = s.warm ? '#ffd98a' : s.layer === 2 ? '#bfe8ff' : i % 7 === 0 ? '#9fdcff' : '#cfd8e4';
      if (s.s > 1) {
        // крупные пылинки с «крестом» блика
        ctx.fillRect(s.x, s.y, s.s, s.s);
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(s.x - 1, s.y, 1, 1);
        ctx.fillRect(s.x + s.s, s.y, 1, 1);
        ctx.fillRect(s.x, s.y - 1, 1, 1);
        ctx.fillRect(s.x, s.y + s.s, 1, 1);
      } else {
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
    }

    // Угольки, поднимающиеся от земли
    for (i = 0; i < menuAct.embers.length; i++) {
      var em = menuAct.embers[i];
      var life = Math.max(0, em.life);
      ctx.globalAlpha = Math.min(1, life / 2.2) * 0.75;
      ctx.fillStyle = em.hue;
      ctx.fillRect(Math.round(em.x), Math.round(em.y), em.size, em.size);
    }
    ctx.globalAlpha = 1;

    // Танк в глубине сцены (за градиентом-надписью не важно, но за трассерами)
    if (menuTank && menuTank.lane === 0) drawMenuTank(menuTank);

    // Трассеры и искры
    for (i = 0; i < menuAct.tracers.length; i++) {
      var tr = menuAct.tracers[i];
      var trail = tr.vx > 0 ? -1 : 1;
      ctx.globalAlpha = Math.min(1, tr.life * 2);
      ctx.fillStyle = tr.color;
      ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 3 * tr.scale, 1 * tr.scale);
      ctx.globalAlpha *= 0.45;
      ctx.fillRect(Math.round(tr.x + trail * 4 * tr.scale), Math.round(tr.y), 3 * tr.scale, 1 * tr.scale);
      ctx.fillRect(Math.round(tr.x + trail * 8 * tr.scale), Math.round(tr.y), 2 * tr.scale, 1);
    }
    for (i = 0; i < menuAct.sparks.length; i++) {
      var sp = menuAct.sparks[i];
      ctx.globalAlpha = Math.min(1, sp.life * 4);
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 1, 1);
    }
    ctx.globalAlpha = 1;

    // Земля у нижней кромки меню
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, CH - 8, CW, 8);
    ctx.fillStyle = 'rgba(90, 209, 255, 0.1)';
    ctx.fillRect(0, CH - 2, CW, 1);

    // Передний план: танк, который едет по «дороге» за текстом меню
    if (menuTank && menuTank.lane === 1) drawMenuTank(menuTank);
  }

  function drawSkyline(index, parallax, tone) {
    if (!skyline) skyline = makeSkyline();
    var band = skyline[index];
    var shift = (menuScroll * parallax * 6) % band.total;
    var baseY = CH - (index === 0 ? 34 : 10);
    var i, k;

    ctx.fillStyle = band.color;
    for (i = 0; i < band.list.length; i++) {
      var b = band.list[i];
      var x = b.x - shift;
      if (x + b.w < 0) continue;
      if (x > CW) continue;
      ctx.fillRect(Math.round(x), baseY - b.h, b.w, b.h);
    }

    // свет фар/фонарей за городом
    if (index === 1) {
      ctx.fillStyle = 'rgba(90, 209, 255, 0.07)';
      ctx.fillRect(0, baseY - 1, CW, 1);
    }
    if (tone === 1 && menuAct.flash > 0) {
      ctx.fillStyle = 'rgba(255, 178, 63, ' + (menuAct.flash * 0.05) + ')';
      ctx.fillRect(0, baseY - 30, CW, 32);
    }
  }

  function drawMenuTank(tk) {
    var sprites = G.sprites && G.sprites[tk.kind];
    if (!sprites || !sprites[tk.phase]) return;
    var img = sprites[tk.phase];
    var w = 16 * tk.scale;
    var h = 16 * tk.scale;
    var bob = Math.sin(tk.dist * 0.55) * (tk.scale > 1 ? 1 : 0.4);
    var recoil = tk.recoil * 1.5;
    var drawX = Math.round(tk.x - w / 2) - tk.dir * Math.round(recoil);
    var drawY = Math.round(tk.y + bob);

    // тень под гусеницами
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000000';
    ctx.fillRect(drawX + 2 * tk.scale, drawY + h - 2, w - 4 * tk.scale, 2);
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(drawX + w / 2, drawY + h / 2);
    // Спрайт нарисован стволом вверх — поворачиваем его по направлению движения.
    ctx.rotate((tk.dir > 0 ? Math.PI / 2 : -Math.PI / 2) + tk.tilt);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    // вспышка дульного среза
    if (tk.recoil > 0.35) {
      var fx = drawX + w / 2 + tk.dir * (w / 2 - 1);
      var fy = drawY + h / 2 - 1;
      ctx.globalAlpha = Math.min(1, tk.recoil);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 5 * tk.scale, 4 * tk.scale);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(Math.round(fx), Math.round(fy), 3 * tk.scale, 2 * tk.scale);
      ctx.globalAlpha = 1;
    }
  }

  function drawLangFlag(code, x, y, selected) {
    var w = 16;
    var h = 10;

    ctx.fillStyle = selected ? '#ffd23f' : '#33415a';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

    if (code === 'ru') {
      ctx.fillStyle = '#f2f4f8';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = '#2f5fbf';
      ctx.fillRect(x, y + 4, w, 3);
      ctx.fillStyle = '#cf3b3b';
      ctx.fillRect(x, y + 7, w, 3);
    } else {
      // Упрощённый Union Jack
      ctx.fillStyle = '#2b4f9e';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#f2f4f8';
      for (var i = 0; i < w; i++) {
        var yy = Math.round((i * (h - 1)) / (w - 1));
        ctx.fillRect(x + i, y + yy, 1, 1);
        ctx.fillRect(x + i, y + (h - 1 - yy), 1, 1);
      }
      ctx.fillRect(x + 6, y, 4, h);
      ctx.fillRect(x, y + 3, w, 4);

      ctx.fillStyle = '#cf3b3b';
      ctx.fillRect(x + 7, y, 2, h);
      ctx.fillRect(x, y + 4, w, 2);
    }

    hitRegions.push({
      x: x - 2,
      y: y - 2,
      w: w + 4,
      h: h + 4,
      action: function () {
        setLanguage(code);
      }
    });
  }

  function drawLangFlags() {
    var x = CW - 46;
    drawLangFlag('ru', x, 6, lang === 'ru');
    drawLangFlag('en', x + 22, 6, lang === 'en');
  }

  function drawTitle() {
    drawMenuBackground();
    var cx = CW / 2;
    var items = titleItems();

    drawText(ctx, 'STEEL', cx, 20, '#ffd23f', 4, { align: 'center', shadow: '#4a2c00' });
    drawText(ctx, 'CITY', cx, 52, '#eef4ff', 4, { align: 'center', shadow: '#16324e' });
    drawText(ctx, t('titleSub'), cx, 88, '#5ad1ff', 1, { align: 'center' });

    ctx.fillStyle = '#223148';
    ctx.fillRect(cx - 70, 100, 140, 1);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(cx - 14, 101, 28, 1);

    for (var i = 0; i < items.length; i++) {
      var y = 114 + i * 20;
      var selected = i === menuIndex;
      if (selected) {
        ctx.fillStyle = 'rgba(255, 210, 63, 0.12)';
        ctx.fillRect(cx - 92, y - 3, 184, 17);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(cx - 92, y - 3, 2, 17);
      }
      drawText(ctx, items[i].label, cx, y, selected ? '#ffd23f' : '#c9d4e4', 2, { align: 'center' });
      if (items[i].id === 'players') {
        drawText(ctx, '<', cx - 96, y + 3, selected ? '#93a3ba' : '#42506a', 1, { align: 'center' });
        drawText(ctx, '>', cx + 96, y + 3, selected ? '#93a3ba' : '#42506a', 1, { align: 'center' });
      }

      hitRegions.push(
        (function (idx) {
          return {
            x: cx - 96,
            y: y - 4,
            w: 192,
            h: 18,
            action: function () {
              menuIndex = idx;
              A.menuMove();
              menuActivate();
            }
          };
        })(i)
      );
    }

    // нижняя строка
    var by = 236;
    G.drawCoin(ctx, 18, by);
    drawText(ctx, String(profile.coins), 32, by + 1, '#ffd23f', 1);
    drawText(ctx, t('hi') + ' ' + pad(profile.bestScore, 6), CW - 18, by + 2, '#93a3ba', 1, { align: 'right' });
    drawText(ctx, t('endlessBest') + ' ' + pad(profile.endlessBest, 6), cx, by + 2, '#5c6a7d', 1, { align: 'center' });

    drawText(ctx, t('menuHint'), cx, 268, '#5c6a7d', 1, { align: 'center' });
    drawText(ctx, t('inspired'), cx, 286, '#3f4b5e', 1, { align: 'center' });
    drawLangFlags();
  }

  function drawLevelLock(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y, 5, 2);
    ctx.fillRect(x, y + 2, 1, 3);
    ctx.fillRect(x + 8, y + 2, 1, 3);
    ctx.fillRect(x + 1, y + 4, 7, 1);
    ctx.fillRect(x, y + 5, 9, 6);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(x + 4, y + 7, 1, 2);
    ctx.fillRect(x + 3, y + 7, 3, 1);
  }

  function drawLevelSelect() {
    drawMenuBackground();
    var cx = CW / 2;
    drawText(ctx, t('levelSelect'), cx, 14, '#e8edf6', 2, { align: 'center' });

    drawMenuButton(t('back'), 14, 12, 46, 16, function () {
      mode = 'title';
      A.menuMove();
    }, false);

    G.drawCoin(ctx, CW - 84, 30);
    drawText(ctx, String(profile.coins), CW - 70, 31, '#ffd23f', 1);

    var tileW = 68;
    var tileH = 62;
    var gap = 10;
    var startX = Math.round((CW - (tileW * 5 + gap * 4)) / 2);
    var startY = 58;

    for (var i = 0; i < 10; i++) {
      var col = i % 5;
      var row = Math.floor(i / 5);
      var x = startX + col * (tileW + gap);
      var y = startY + row * (tileH + gap);
      var locked = i + 1 > profile.unlocked;
      var selected = i === levelIndex;
      var done = !!profile.completed[i + 1];

      ctx.fillStyle = locked ? '#0b0f16' : selected ? '#1a2638' : '#101724';
      ctx.fillRect(x, y, tileW, tileH);

      ctx.fillStyle = locked ? '#26303f' : selected ? '#ffd23f' : '#35465e';
      ctx.fillRect(x, y, tileW, 1);
      ctx.fillRect(x, y + tileH - 1, tileW, 1);
      ctx.fillRect(x, y, 1, tileH);
      ctx.fillRect(x + tileW - 1, y, 1, tileH);
      if (selected && !locked) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x + 1, y + 1, tileW - 2, 1);
        ctx.fillRect(x + 1, y + tileH - 2, tileW - 2, 1);
        ctx.fillRect(x + 1, y + 1, 1, tileH - 2);
        ctx.fillRect(x + tileW - 2, y + 1, 1, tileH - 2);
      }

      drawText(ctx, String(i + 1), x + tileW / 2, y + 20, locked ? '#2c3748' : selected ? '#ffd23f' : '#93a3ba', 3, {
        align: 'center'
      });

      if (locked) drawLevelLock(x + tileW / 2 - 4, y + 44, '#414e60');
      else if (done) {
        G.drawStar(ctx, x + tileW - 14, y + 6, '#8ce06a');
        G.drawStar(ctx, x + tileW - 22, y + 6, '#8ce06a');
        G.drawStar(ctx, x + tileW - 30, y + 6, '#8ce06a');
      }

      hitRegions.push(
        (function (idx) {
          return {
            x: x,
            y: y,
            w: tileW,
            h: tileH,
            action: function () {
              levelIndex = idx;
              A.menuMove();
              if (idx + 1 <= profile.unlocked) startCampaign(idx);
              else A.error();
            }
          };
        })(i)
      );
    }

    var lname = levelName(BC.LEVELS[levelIndex]);
    drawText(ctx, lname, cx, 200, '#5ad1ff', 1, { align: 'center' });

    if (levelIndex + 1 > profile.unlocked) {
      drawText(ctx, t('locked'), cx, 222, '#ff7a6a', 1, { align: 'center' });
    } else {
      drawText(ctx, t('enterStart'), cx, 222, '#ffd23f', 1, { align: 'center' });
    }
    drawText(ctx, t('levelHint'), cx, 272, '#5c6a7d', 1, { align: 'center' });
    drawLangFlags();
  }

  function drawUpgradeMenu() {
    drawMenuBackground();
    var cx = CW / 2;
    drawText(ctx, t('upgrades'), cx, 14, '#e8edf6', 2, { align: 'center' });

    drawMenuButton(t('back'), 14, 12, 46, 16, function () {
      mode = 'title';
      A.menuMove();
    }, false);

    G.drawCoin(ctx, CW - 104, 30);
    drawText(ctx, String(profile.coins), CW - 90, 31, '#ffd23f', 1);
    drawText(ctx, t('coins'), CW - 38, 32, '#7d8798', 1);

    for (var i = 0; i < UPGRADE_DEFS.length; i++) {
      var def = UPGRADE_DEFS[i];
      var lvl = profile.upgrades[def.key] || 0;
      var max = def.costs.length;
      var cost = upgradeCost(i);
      var selected = i === upgradeIndex;

      var x = 20;
      var y = 54 + i * 64;
      var w = CW - 40;
      var h = 58;

      ctx.fillStyle = selected ? '#16222f' : '#0c121c';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = selected ? '#ffd23f' : '#2c3a4e';
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y, 1, h);
      ctx.fillRect(x + w - 1, y, 1, h);
      if (selected) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x, y, 2, h);
      }

      G.drawPowerup(ctx, def.icon, x + 10, y + 12, null);

      drawText(ctx, t('u_' + def.key + '_name'), x + 34, y + 7, selected ? '#ffd23f' : '#e8edf6', 1);
      drawText(ctx, t('u_' + def.key + '_desc'), x + 34, y + 19, '#93a3ba', 1);

      // Уровни прокачки
      for (var k = 0; k < max; k++) {
        ctx.fillStyle = k < lvl ? '#8ce06a' : '#26303f';
        ctx.fillRect(x + 34 + k * 13, y + 34, 9, 7);
        ctx.fillStyle = k < lvl ? '#c9f7b8' : '#1a222e';
        ctx.fillRect(x + 34 + k * 13, y + 34, 9, 1);
      }

      var costText;
      var costColor;
      if (cost == null) {
        costText = t('max');
        costColor = '#8ce06a';
      } else {
        costText = t('buy') + ' ' + cost;
        costColor = profile.coins >= cost ? '#ffd23f' : '#ff7a6a';
      }
      drawText(ctx, costText, x + w - 12, y + 20, costColor, 1, { align: 'right' });

      hitRegions.push(
        (function (idx) {
          return {
            x: x,
            y: y,
            w: w,
            h: h,
            action: function () {
              upgradeIndex = idx;
              tryBuyUpgrade(idx);
            }
          };
        })(i)
      );
    }

    drawText(ctx, t('upgradeHint'), cx, 256, '#5c6a7d', 1, { align: 'center' });
    drawText(ctx, t('coinRule'), cx, 274, '#3f4b5e', 1, { align: 'center' });
    drawLangFlags();
  }

  // ---- Инициализация ----

  function init() {
    coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    G.init();
    loadProfile();
    bindInput();
    setupMenuLayout();
    window.addEventListener('resize', fit);

    // ---- Платформа Яндекс Игр (если SDK подключён) ----
    var startApp = function (info) {
      // До ответа SDK успевает отрисоваться кадр: перерисуем после применения языка.
      render();
      if (info && info.platform) {
        sdkLang = info.lang || null;
        if (sdkLang) {
          // Язык платформы: применяем, только если игрок ещё не выбирал вручную.
          var chosen = false;
          try {
            var raw = localStorage.getItem(PROFILE_KEY);
            if (raw) chosen = true;
          } catch (e) {
            /* ignore */
          }
          if (!chosen) {
            setLang(detectPlatformLang(sdkLang));
            profile.lang = lang;
          }
        }
        document.addEventListener('visibilitychange', function () {
          if (document.hidden) {
            onFocusLost();
          } else {
            onFocusGained();
            if (mode !== 'play' && mode !== 'stage' && mode !== 'pause' && mode !== 'clear' &&
                mode !== 'dying' && mode !== 'basefall') {
              syncFromCloud();
            }
          }
        });
        window.addEventListener('focus', onFocusGained);
        window.addEventListener('blur', onFocusLost);
        if (P) P.onPause(onFocusLost);
        syncFromCloud();
      }
      if (P && P.isPlatform()) P.gameReady();
    };

    var gameInitPromise = P ? P.init() : Promise.resolve({ platform: false, lang: null });
    gameInitPromise.then(startApp).catch(function () {
      startApp({ platform: false, lang: null });
    });
    requestAnimationFrame(loop);

    var hash = location.hash;
    if (hash === '#play') {
      startCampaign(0);
      if (mode === 'stage') timer = 0.02;
    } else if (hash === '#endless') {
      startEndless();
      timer = 0.02;
    } else if (/^#stage\d+$/.test(hash)) {
      var n = parseInt(hash.slice(6), 10) - 1;
      if (n >= 0 && n < BC.MAX_STAGE) {
        startCampaign(n);
        timer = 0.02;
      }
    }

  }

  function loop(ts) {
    if (!lastFrame) lastFrame = ts;
    var dt = (ts - lastFrame) / 1000;
    lastFrame = ts;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ---- Отладочный интерфейс ----

  window.STEEL_CITY = {
    get mode() {
      return mode;
    },
    state: function () {
      var st = [];
      for (var i = 0; i < players.length; i++) {
        var p = players[i];
        st.push(
          p
            ? {
                x: Math.round(p.x),
                y: Math.round(p.y),
                dir: p.dir,
                alive: p.alive,
                out: !!p.out,
                respawn: p.respawn,
                star: p.star,
                hp: p.hp,
                maxHp: p.maxHp,
                shield: p.shield,
                invuln: p.invuln
              }
            : null
        );
      }
      return {
        mode: mode,
        runKind: runKind,
        lang: lang,
        platform: !!(P && P.isPlatform()),
        sdkState: P ? P.getState() : 'none',
        bonusOffer: bonusOffer,
        adActive: ad.active,
        stage: stageNum,
        stageIndex: stageIndex,
        score: score,
        hi: profile.bestScore,
        coins: profile.coins,
        lives: lives,
        star: players[0] ? players[0].star : 0,
        player: players[0]
          ? { x: Math.round(players[0].x), y: Math.round(players[0].y), dir: players[0].dir, alive: players[0].alive, shield: players[0].shield }
          : null,
        players: st,
        coop: profile.players === 2,
        tanks: tanks.length,
        enemies: countEnemies(),
        allies: countAllies(),
        bullets: bullets.length,
        queue: spawnQueue.length,
        powerups: powerups.length,
        baseAlive: baseAlive,
        freeze: freezeTimer,
        baseShield: baseShieldTimer,
        airStrike: !!airStrike,
        wave: endlessWave,
        kills: endlessKills,
        inventory: {
          shield: inventory.shield,
          base: inventory.base,
          freeze: inventory.freeze,
          bomb: inventory.bomb,
          ally: inventory.ally
        },
        upgrades: { lives: profile.upgrades.lives, arm: profile.upgrades.arm, ally: profile.upgrades.ally },
        unlocked: profile.unlocked,
        bestScore: profile.bestScore,
        endlessBest: profile.endlessBest
      };
    },
    start: startCampaign,
    startCampaign: startCampaign,
    startEndless: startEndless,
    gotoStage: function (n) {
      startCampaign(n);
      timer = 0.02;
    },
    skipIntro: function () {
      if (mode === 'stage') timer = 0.02;
    },
    tick: function (seconds) {
      var steps = Math.max(1, Math.round((seconds || 0) * 60));
      for (var i = 0; i < steps; i++) update(1 / 60);
      render();
      return mode;
    },
    warp: function (playerIndex, x, y, dir) {
      var p = players[playerIndex || 0];
      if (!p) return;
      p.x = x;
      p.y = y;
      if (dir) p.dir = dir;
    },
    tile: function (cx, cy) {
      if (!inField(cx, cy)) return null;
      var i = cellIndex(cx, cy);
      return { type: field.type[i], brick: field.brick[i] };
    },
    givePowerup: function (type) {
      if (!players[0]) return false;
      powerups.push({
        x: players[0].x,
        y: players[0].y,
        type: type || 'star',
        t: 0,
        life: 10,
        dead: false
      });
      return true;
    },
    giveCharge: function (id, n) {
      inventory[id] = Math.max(0, Math.min(MAX_CHARGES, (inventory[id] || 0) + (n == null ? 1 : n)));
      return inventory[id];
    },
    useAbility: useAbility,
    hurtPlayer: function (i) {
      var p = players[i || 0];
      if (!p || !p.alive) return false;
      p.shield = 0;
      p.invuln = 0;
      p.hp = 1;
      p.hp = 0;
      killPlayer(p);
      return true;
    },
    damagePlayer: function (i) {
      var p = players[i || 0];
      if (!p || !p.alive) return null;
      p.shield = 0;
      p.invuln = 0;
      p.hp--;
      p.hitFlash = 0.18;
      if (p.hp > 0) {
        p.invuln = 1.1;
        A.hit();
      } else {
        killPlayer(p);
      }
      return p.hp;
    },
    hurtBase: function () {
      destroyBase();
      return true;
    },
    addScore: function (n) {
      addScore(n);
      return score;
    },
    addCoins: function (n) {
      profile.coins += n;
      saveProfile();
      return profile.coins;
    },
    fireBullet: function (x, y, dir, side) {
      side = side || 'ally';
      bullets.push({
        x: x,
        y: y,
        dir: dir || 'up',
        speed: side === 'enemy' ? ENEMY_BULLET_SPEED : PLAYER_BULLET_SPEED,
        side: side,
        team: side === 'enemy' ? 'evil' : 'good',
        owner: null,
        alive: true
      });
      return bullets.length;
    },
    finishStage: function () {
      spawnQueue.length = 0;
      for (var i = 0; i < tanks.length; i++) {
        if (tanks[i].kind === 'enemy') tanks[i].alive = false;
      }
      return true;
    },
    setUnlocked: function (n) {
      profile.unlocked = Math.max(1, Math.min(BC.MAX_STAGE, n | 0));
      saveProfile();
      return profile.unlocked;
    },
    setPlayers: function (n) {
      profile.players = n === 2 ? 2 : 1;
      saveProfile();
      return profile.players;
    },
    openPage: function (page) {
      if (page === 'title' || page === 'levels' || page === 'upgrades') {
        mode = page;
        setupMenuLayout();
      }
      return mode;
    },
    menu: function () {
      return { index: menuIndex, levelIndex: levelIndex, upgradeIndex: upgradeIndex };
    },
    menuMove: menuMoveByDir,
    menuActivate: menuActivate,
    menuBack: menuBack,
    buyUpgrade: tryBuyUpgrade,
    backdrop: function () {
      return {
        stars: titleStars.length,
        embers: menuAct.embers.length,
        sparks: menuAct.sparks.length,
        tracers: menuAct.tracers.length,
        star: titleStars[0] ? { x: Math.round(titleStars[0].x * 10) / 10, y: Math.round(titleStars[0].y * 10) / 10 } : null,
        tank: menuTank ? { x: Math.round(menuTank.x), y: Math.round(menuTank.y), lane: menuTank.lane, dir: menuTank.dir, kind: menuTank.kind } : null,
        scroll: Math.round(menuScroll * 10) / 10
      };
    },
    watchAd: function (kind) {
      if (kind === 'lives') return watchRewarded(grantAdLives);
      return watchRewarded(grantAdBonus);
    },
    quitFromPause: function () {
      if (mode === 'pause' || mode === 'gameover' || mode === 'victory') {
        leaveToMenu();
        return true;
      }
      return false;
    },
    platform: P,
    setLanguage: setLanguage,
    saveProfile: saveProfile
  };

  init();
})();
