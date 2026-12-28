/* Пиксельная графика: танки, тайлы, орёл, бонусы и умения, самолётик. Всё рисуется кодом. */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};

  var TANK_COLORS = {
    player: { body: '#e2b52f', light: '#ffe27a', dark: '#8d6a0e', tread: '#6a6253', treadDark: '#383329', barrel: '#fff5c8', barrelLight: '#ffffff' },
    player2: { body: '#e0683d', light: '#ffb58c', dark: '#8a3417', tread: '#6a5a4d', treadDark: '#382c24', barrel: '#ffe0c8', barrelLight: '#ffffff' },
    basic: { body: '#9aa1ad', light: '#d9e0ea', dark: '#535a66', tread: '#5a606b', treadDark: '#2b3038', barrel: '#e9eef6', barrelLight: '#ffffff' },
    fast: { body: '#57c3d8', light: '#a9edf8', dark: '#276f7f', tread: '#465861', treadDark: '#223038', barrel: '#d9fbff', barrelLight: '#ffffff' },
    power: { body: '#64c24b', light: '#aae990', dark: '#2e6d25', tread: '#485844', treadDark: '#202c1c', barrel: '#dbffcc', barrelLight: '#ffffff' },
    armor: { body: '#d99a3c', light: '#ffd47c', dark: '#87580f', tread: '#6a5a44', treadDark: '#322a1f', barrel: '#ffe9b5', barrelLight: '#ffffff' },
    armor2: { body: '#dc7a35', light: '#ffb46e', dark: '#864312', tread: '#6a5038', treadDark: '#322318', barrel: '#ffd7a8', barrelLight: '#ffffff' },
    armor1: { body: '#c45530', light: '#f58e63', dark: '#6f2410', tread: '#62453a', treadDark: '#2d1d17', barrel: '#ffc4a8', barrelLight: '#ffffff' },
    ally: { body: '#4f9de8', light: '#bfe4ff', dark: '#1f4c86', tread: '#4a5c6a', treadDark: '#24313c', barrel: '#e0f4ff', barrelLight: '#ffffff' },
    white: { body: '#ffffff', light: '#ffffff', dark: '#ffffff', tread: '#ffffff', treadDark: '#f2f2f2', barrel: '#ffffff', barrelLight: '#ffffff' },
    frozen: { body: '#83cdec', light: '#d9f4ff', dark: '#316f95', tread: '#547f96', treadDark: '#254455', barrel: '#eafbff', barrelLight: '#ffffff' }
  };

  function makeTankSprite(c, phase) {
    var cv = document.createElement('canvas');
    cv.width = 16;
    cv.height = 16;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;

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

    // Кормовые вентиляционные щели
    g.fillStyle = c.treadDark;
    g.fillRect(6, 12, 4, 1);
    g.fillStyle = c.light;
    g.fillRect(6, 11, 4, 1);

    // Пушка поверх корпуса: узкий ствол с утолщённым дульным тормозом
    g.fillStyle = c.dark;
    g.fillRect(6, 0, 4, 2);
    g.fillStyle = c.barrelLight;
    g.fillRect(7, 0, 2, 2);
    g.fillStyle = c.dark;
    g.fillRect(6, 2, 1, 1);
    g.fillRect(9, 2, 1, 1);
    g.fillStyle = c.dark;
    g.fillRect(6, 3, 4, 5);
    g.fillStyle = c.barrelLight;
    g.fillRect(7, 2, 1, 6);
    g.fillStyle = c.barrel;
    g.fillRect(8, 2, 1, 6);

    // Башня — скруглённая, с люком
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
    g.fillStyle = c.barrel;
    g.fillRect(7, 7, 2, 2);
    g.fillStyle = c.dark;
    g.fillRect(7, 9, 2, 1);

    return cv;
  }

  var sprites = {
    player: [],
    player2: [],
    basic: [],
    fast: [],
    power: [],
    armor: [],
    armor2: [],
    armor1: [],
    ally: [],
    white: [],
    frozen: []
  };

  function init() {
    Object.keys(sprites).forEach(function (key) {
      sprites[key] = [makeTankSprite(TANK_COLORS[key], 0), makeTankSprite(TANK_COLORS[key], 1)];
    });
  }

  // ---- Фон поля ----

  function makeBackground(w, h) {
    var seed = 20190401;
    function rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }

    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var g = cv.getContext('2d');

    g.fillStyle = '#070a11';
    g.fillRect(0, 0, w, h);

    var cols = Math.ceil(w / 16);
    var rows = Math.ceil(h / 16);
    for (var cy = 0; cy < rows; cy++) {
      for (var cx = 0; cx < cols; cx++) {
        if ((cx + cy) % 2 === 0) {
          g.fillStyle = '#090d16';
          g.fillRect(cx * 16, cy * 16, 16, 16);
        }
      }
    }

    var count = Math.round((w * h) / 77);
    for (var i = 0; i < count; i++) {
      var px = Math.floor(rnd() * w);
      var py = Math.floor(rnd() * h);
      g.fillStyle = rnd() < 0.55 ? 'rgba(200, 220, 255, 0.05)' : 'rgba(90, 150, 230, 0.06)';
      g.fillRect(px, py, 1, 1);
    }

    g.fillStyle = 'rgba(80, 130, 200, 0.045)';
    for (var n = 0; n <= cols; n++) g.fillRect(n * 16, 0, 1, h);
    for (n = 0; n <= rows; n++) g.fillRect(0, n * 16, w, 1);

    return cv;
  }

  // ---- Тайлы ----

  function drawBrickQuad(g, x, y) {
    g.fillStyle = '#a9522b';
    g.fillRect(x, y, 8, 8);

    g.fillStyle = '#c97a4c';
    g.fillRect(x, y, 8, 1);

    g.fillStyle = '#6f2f14';
    g.fillRect(x, y + 3, 8, 1);
    g.fillRect(x, y + 7, 8, 1);
    g.fillRect(x + 3, y, 1, 3);
    g.fillRect(x + 6, y + 4, 1, 3);

    g.fillStyle = '#d99a68';
    g.fillRect(x + 1, y + 1, 2, 1);
    g.fillRect(x + 4, y + 4, 1, 1);
  }

  function drawBrick(g, x, y, mask) {
    g.fillStyle = '#23120c';
    g.fillRect(x, y, 16, 16);
    for (var q = 0; q < 4; q++) {
      if (!(mask & (1 << q))) continue;
      drawBrickQuad(g, x + (q & 1) * 8, y + (q >> 1) * 8);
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

  function drawWater(g, x, y, t) {
    g.fillStyle = '#0d2f63';
    g.fillRect(x, y, 16, 16);

    for (var r = 0; r < 3; r++) {
      var base = 3 + r * 5;
      g.fillStyle = r === 0 ? '#3b7fd6' : r === 1 ? '#2a63b8' : '#1d4c97';
      for (var i = 0; i < 16; i++) {
        var yy = base + Math.round(Math.sin(x * 0.2 + i * 0.55 + t * 2.1 + r * 1.7) * 1.2);
        g.fillRect(x + i, y + yy, 1, 2);
      }
    }

    var spark = Math.floor((t * 9 + x * 3) % 14);
    g.fillStyle = '#8fc4ff';
    g.fillRect(x + spark, y + 6, 2, 1);
    g.fillRect(x + ((spark + 7) % 14), y + 12, 1, 1);
  }

  function drawIce(g, x, y) {
    g.fillStyle = '#cfe8f6';
    g.fillRect(x, y, 16, 16);

    g.fillStyle = '#eaf9ff';
    g.fillRect(x + 2, y + 2, 7, 1);
    g.fillRect(x + 4, y + 3, 6, 1);
    g.fillRect(x + 9, y + 9, 5, 1);
    g.fillRect(x + 8, y + 10, 4, 1);
    g.fillRect(x + 1, y + 11, 4, 1);

    g.fillStyle = '#b6d9ea';
    g.fillRect(x + 2, y + 6, 5, 1);
    g.fillRect(x + 11, y + 4, 2, 1);
    g.fillRect(x + 1, y + 14, 7, 1);

    g.fillStyle = '#8fbdd4';
    g.fillRect(x, y + 15, 16, 1);
    g.fillRect(x + 15, y, 1, 16);
    g.fillRect(x, y, 1, 16);
    g.fillRect(x, y, 16, 1);
  }

  function drawTree(g, x, y, cx, cy) {
    var seed = (cx * 928371 + cy * 123457 + 17) % 2147483647;
    function rnd() {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    }

    g.fillStyle = '#0d2a13';
    g.fillRect(x, y, 16, 16);

    for (var i = 0; i < 22; i++) {
      var px = Math.floor(rnd() * 13);
      var py = Math.floor(rnd() * 13);
      var s = 2 + Math.floor(rnd() * 3);
      var shades = ['#1a4d22', '#22602b', '#2b7534', '#153f1b'];
      g.fillStyle = shades[Math.floor(rnd() * shades.length)];
      g.fillRect(x + px, y + py, s, s);
    }

    g.fillStyle = '#57a45f';
    g.fillRect(x + 3, y + 2, 1, 1);
    g.fillRect(x + 10, y + 6, 1, 1);
    g.fillRect(x + 6, y + 12, 1, 1);
  }

  // ---- Орёл-база ----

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

  // ---- Иконки бонусов и умений ----

  function drawArt(g, art, pal, x, y) {
    for (var r = 0; r < art.length; r++) {
      var row = art[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === '.' || ch === ' ') continue;
        if (!pal[ch]) continue;
        g.fillStyle = pal[ch];
        g.fillRect(x + c, y + r, 1, 1);
      }
    }
  }

  var ICONS = {
    star: {
      pal: { Y: '#ffd23f' },
      art: [
        '.....YY.....',
        '....YYYY....',
        '....YYYY....',
        'YYYYYYYYYYYY',
        '.YYYYYYYYYY.',
        '..YYYYYYYY..',
        '...YYYYYY...',
        '..YYYYYYYY..',
        '..YYYY..YYYY',
        '.YYY......YY',
        '.YY........Y',
        '............'
      ]
    },
    shield: {
      pal: { C: '#63c7f2' },
      art: [
        '..CCCCCCCC..',
        '.CCCCCCCCCC.',
        'CCCCCCCCCCCC',
        'CCCCCCCCCCCC',
        'CCC..CC..CCC',
        'CCC..CC..CCC',
        'CCCCCCCCCCCC',
        '.CCCCCCCCCC.',
        '..CCCCCCCC..',
        '...CCCCCC...',
        '....CCCC....',
        '.....CC.....'
      ]
    },
    base: {
      pal: { G: '#e6b93e', S: '#8b95a3' },
      art: [
        '.....GG.....',
        '....GGGG....',
        '..GGGGGGGG..',
        '.GGGGGGGGGG.',
        'GGGGGGGGGGGG',
        'GGGGGGGGGGGG',
        '.GGGGGGGGGG.',
        '..GGGGGGGG..',
        '...GGGGGG...',
        '....SSSS....',
        '...SSSSSS...',
        '.....SS.....'
      ]
    },
    freeze: {
      pal: { C: '#c9a5ff' },
      art: [
        '...CCCCCC...',
        '..CC....CC..',
        '.CC..C...CC.',
        'CC...C....CC',
        'CC...C....CC',
        'CC...CC...CC',
        'CC........CC',
        '.CC......CC.',
        '..CC....CC..',
        '...CCCCCC...',
        '............',
        '............'
      ]
    },
    bomb: {
      pal: { W: '#eaf1fa' },
      art: [
        '............',
        '........WW..',
        '.......WWW..',
        '..W...WWWW..',
        '.WWW..WWWW..',
        'WWWWWWWWWWWW',
        '.WWW..WWWW..',
        '..W...WWWW..',
        '.......WWW..',
        '........WW..',
        '............',
        '............'
      ]
    },
    ally: {
      pal: { A: '#9aa7b5', b: '#4f9de8', L: '#c8e8ff' },
      art: [
        '.....AA.....',
        '.....AA.....',
        '..AA.AA.AA..',
        '..AA.AA.AA..',
        '..AAAAAAAA..',
        '..AbbbbbbA..',
        '..AbLLLLbA..',
        '..AbLLLLbA..',
        '..AbbbbbbA..',
        '..AAAAAAAA..',
        '..AA....AA..',
        '..AA....AA..'
      ]
    }
  };

  function drawIconSymbol(g, type, x, y) {
    if (type === 'life') {
      g.fillStyle = '#8ce06a';
      // Крупная пиксельная единица
      g.fillRect(x + 2, y + 1, 2, 1);
      g.fillRect(x + 1, y + 2, 2, 1);
      g.fillRect(x + 2, y + 2, 3, 10);
      g.fillRect(x + 1, y + 11, 4, 1);
      g.fillRect(x + 1, y + 12, 6, 1);
      return;
    }
    var def = ICONS[type];
    if (!def) return;
    drawArt(g, def.art, def.pal, x, y);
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

  // ---- Мелкие элементы интерфейса ----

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
    g.fillStyle = '#8f1d1d';
    g.fillRect(x + 1, y, 1, 5);
  }

  var STAR = [
    '..1..',
    '.111.',
    '11111',
    '.111.',
    '.1.1.'
  ];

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
    g.fillRect(x + 5, y + 6, 1, 1);
  }

  // ---- Самолётик для авиаудара (вид сверху, нос вправо) ----

  function drawPlaneBody(g, x, y) {
    // тень
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    g.fillRect(x + 6, y + 5, 17, 4);
    g.fillRect(x + 12, y + 2, 4, 10);

    // крылья
    g.fillStyle = '#c9d5e3';
    g.fillRect(x + 10, y, 4, 12);
    g.fillStyle = '#9fb0c4';
    g.fillRect(x + 13, y + 1, 1, 10);
    g.fillStyle = '#dbe6f2';
    g.fillRect(x + 3, y + 1, 2, 10);
    g.fillStyle = '#9fb0c4';
    g.fillRect(x + 4, y + 2, 1, 8);

    // фюзеляж
    g.fillStyle = '#e9f0f8';
    g.fillRect(x + 4, y + 4, 16, 4);
    g.fillStyle = '#b6c4d4';
    g.fillRect(x + 4, y + 7, 16, 1);
    // нос
    g.fillStyle = '#ffd23f';
    g.fillRect(x + 20, y + 5, 4, 2);
    // хвост
    g.fillStyle = '#8fa0b4';
    g.fillRect(x + 1, y + 5, 3, 2);
    // кабина
    g.fillStyle = '#5ad1ff';
    g.fillRect(x + 15, y + 5, 3, 2);
    // винт
    g.fillStyle = 'rgba(190, 240, 255, 0.7)';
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
    drawBrick: drawBrick,
    drawSteel: drawSteel,
    drawWater: drawWater,
    drawIce: drawIce,
    drawTree: drawTree,
    drawEagle: drawEagle,
    drawPowerup: drawPowerup,
    drawMiniTank: drawMiniTank,
    drawFlag: drawFlag,
    drawStar: drawStar,
    drawCoin: drawCoin,
    drawPlane: drawPlane,
    makeBackground: makeBackground,
    powerupTypes: ['star', 'life', 'shield', 'base', 'freeze', 'bomb', 'ally']
  };
})(window);
