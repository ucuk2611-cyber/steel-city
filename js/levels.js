/* 50 тактических карт кампании 15x15 (5 глав / биомов) + арена Endless 25x25.
   Символы карты:
     . пусто         b кирпич (4 четверти)     s сталь (пробивается 3★ и боссом)
     T титан (неразр.) w вода (пули летят)     t лес (скрывает танки)
     i лёд (скольжение) x бочка с топливом     E орёл (база)
   Коды врагов:
     b basic, f fast, p power, a armor, s sniper, d sapper, h heavy, M miniboss, B boss. */
(function (global) {
  'use strict';

  var CHAPTERS = [
    { id: 1, theme: 'city', nameKey: 'ch_1', color: '#e08b46', music: 'battle' },
    { id: 2, theme: 'river', nameKey: 'ch_2', color: '#4da6ff', music: 'battle' },
    { id: 3, theme: 'ice', nameKey: 'ch_3', color: '#9ee4ff', music: 'fortress' },
    { id: 4, theme: 'factory', nameKey: 'ch_4', color: '#f2b84b', music: 'fortress' },
    { id: 5, theme: 'citadel', nameKey: 'ch_5', color: '#ff5d5d', music: 'boss' }
  ];

  // Помощник сборки уровня с параметрами спавна, дополнительными фланговыми точками и сложностью
  function L(ch, name, nameRu, map, enemies, opts) {
    opts = opts || {};
    var theme = CHAPTERS[ch - 1].theme;
    // Копируем базовые точки спавна и автоматически добавляем фланговые ворота (слева/справа и сверху),
    // чтобы игроки не могли стоять на одной линии и абузить респавн!
    var spawns = (opts.spawns || [[1, 0], [7, 0], [13, 0]]).map(function (c) { return [c[0], c[1]]; });
    function hasSpawn(x, y) {
      for (var i = 0; i < spawns.length; i++) if (spawns[i][0] === x && spawns[i][1] === y) return true;
      return false;
    }
    function isOpen(x, y) {
      if (y < 0 || y >= map.length || x < 0 || x >= map[y].length) return false;
      var c = map[y].charAt(x);
      return c === '.' || c === 'i' || c === 't';
    }
    // Добавляем дополнительные точки: 2 боковых фланга (x=0 и x=14, y=2..8) + доп. верхние
    var flankCandidates = [
      [0, 3], [14, 3], [0, 5], [14, 5], [0, 7], [14, 7],
      [0, 2], [14, 2], [0, 4], [14, 4], [0, 6], [14, 6],
      [4, 0], [10, 0], [2, 0], [12, 0]
    ];
    var addedLeft = false, addedRight = false;
    for (var s = 0; s < spawns.length; s++) {
      if (spawns[s][0] === 0 && spawns[s][1] >= 2) addedLeft = true;
      if (spawns[s][0] === 14 && spawns[s][1] >= 2) addedRight = true;
    }
    for (var fi = 0; fi < flankCandidates.length && spawns.length < 6; fi++) {
      var fx = flankCandidates[fi][0], fy = flankCandidates[fi][1];
      if (hasSpawn(fx, fy) || !isOpen(fx, fy)) continue;
      if (fx === 0 && fy >= 2) {
        if (addedLeft && spawns.length >= 5) continue;
        addedLeft = true;
      }
      if (fx === 14 && fy >= 2) {
        if (addedRight && spawns.length >= 5) continue;
        addedRight = true;
      }
      spawns.push([fx, fy]);
    }

    // Автоматически добавляем танк Артиллерия ('r') начиная со 2-й половины 1-й главы и дальше!
    var enStr = enemies;
    var hasBossEnd = enStr.charAt(enStr.length - 1) === 'B' || enStr.charAt(enStr.length - 1) === 'M';
    var artCount = ch === 1 ? (enStr.length >= 17 ? 1 : 0) : (ch === 2 ? 2 : ch === 3 ? 2 : ch === 4 ? 3 : 3);
    if (artCount > 0 && enStr.indexOf('r') < 0) {
      var arr = enStr.split('');
      var tail = hasBossEnd ? arr.pop() : null;
      for (var ai = 0; ai < artCount; ai++) {
        var pos = Math.min(arr.length, Math.floor((arr.length / (artCount + 1)) * (ai + 1)));
        arr.splice(pos, 0, 'r');
      }
      if (tail) arr.push(tail);
      enStr = arr.join('');
    }

    return {
      chapter: ch,
      theme: opts.theme || theme,
      name: name,
      nameRu: nameRu,
      map: map,
      enemies: enStr,
      spawns: spawns,
      maxActive: (opts.maxActive || (3 + Math.min(4, Math.floor(ch * 0.9)))) + 1,
      spawnRate: Math.max(0.7, (opts.spawnRate || Math.max(1.05, 2.35 - ch * 0.22)) * 0.68),
      bossName: opts.bossName || null,
      bossNameRu: opts.bossNameRu || null,
      bossHp: opts.bossHp || 0
    };
  }

  var LEVELS = [
    // =========================================================================
    // ГЛАВА 1 (1–10): ГОРОДСКАЯ ОКРАИНА (city)
    // =========================================================================
    L(1, 'FIRST AVENUE', 'ПЕРВЫЙ ПРОСПЕКТ', [
      '...............',
      '..bb..bbb..bb..',
      '..bb..b.b..bb..',
      '...............',
      '.bbb..ttt..bbb.',
      '.b.b..ttt..b.b.',
      '.....b...b.....',
      '..bb.b.x.b.bb..',
      '..bb.......bb..',
      '....bb...bb....',
      '.bb..b...b..bb.',
      '.bb.........bb.',
      '....b.sss.b....',
      '......bbb......',
      '......bEb......'
    ], 'bbbbffbbbpbbba', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 3, spawnRate: 2.3 }),

    L(1, 'OLD COURTYARD', 'СТАРЫЙ ДВОР', [
      '...............',
      '.bbbb......bb..',
      '.b..b..bb..bb..',
      '.b..b..bx......',
      '....b..bb..sss.',
      '.tt....b.......',
      '.tt.bbbb..bbb..',
      '....b..x..b.b..',
      '.ss.b.....b....',
      '....bb...bb.tt.',
      '.bb....b....tt.',
      '.bb.bb.b.bb....',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'bbbbfbbpbbbfbbpa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 4, spawnRate: 2.2 }),

    L(1, 'FUEL DEPOT', 'СКЛАД ТОПЛИВА', [
      '...............',
      '..bb.b...b.bb..',
      '..bx.b.s.b.xb..',
      '..bb.......bb..',
      '.....bbxbb.....',
      '.ss..b...b..ss.',
      '.....b...b.....',
      '.bbb..x.x..bbb.',
      '.b.b.......b.b.',
      '....bb.b.bb....',
      '..t..b.b.b..t..',
      '..t.........t..',
      '...bb.....bb...',
      '......bbb......',
      '......bEb......'
    ], 'bbfbbpbfbbpbfbba', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 4, spawnRate: 2.15 }),

    L(1, 'CENTRAL PARK', 'ЦЕНТРАЛЬНЫЙ ПАРК', [
      '...............',
      '.bb..ttttt..bb.',
      '.bb..ttttt..bb.',
      '.....ttbtt.....',
      '.bbb.ttxtt.bbb.',
      '.....ttbtt.....',
      '..s..ttttt..s..',
      '..bb.......bb..',
      '..bb.bbbbb.bb..',
      '.....b...b.....',
      '.bbb.b.s.b.bbb.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'bffbpbfbpbfpbbpa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 4, spawnRate: 2.1 }),

    L(1, 'CHECKPOINT ALPHA', 'БЛОКПОСТ АЛЬФА', [
      '...............',
      '.ss..bbbbb..ss.',
      '.s...b.x.b...s.',
      '....bb...bb....',
      '.bb...sss...bb.',
      '.bb.........bb.',
      '...bb.b.b.bb...',
      '..x...b.b...x..',
      '...bb.b.b.bb...',
      '.bb.........bb.',
      '.bb.bb...bb.bb.',
      '....b.....b....',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'bbfpbfpabfpabpM', {
      spawns: [[2, 0], [7, 0], [12, 0]],
      maxActive: 4,
      spawnRate: 2.0,
      bossName: 'WARDEN SCOUT',
      bossNameRu: 'КОМАНДИР ДОЗОРА',
      bossHp: 8
    }),

    L(1, 'MARKET ALLEYS', 'ТОРГОВЫЕ РЯДЫ', [
      '...............',
      '.bb.bbb....ss..',
      '.bb.b.b.bb.s...',
      '........bx.....',
      '.sss.bb.bb.bbb.',
      '.....bb....b.b.',
      '.bb....bbb.....',
      '.bx.tt.b.b.ss..',
      '.bb.tt.....bb..',
      '......bbbb.bb..',
      '.bb.s....b.....',
      '.bb....b...bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'bbfpbfpbafpbfpbba', { spawns: [[0, 0], [5, 0], [9, 0], [14, 0]], maxActive: 4, spawnRate: 2.0 }),

    L(1, 'RAIL YARD', 'ЖЕЛЕЗНОДОРОЖНЫЙ ДВОР', [
      '...............',
      '..s..b...b..s..',
      '..s..b.x.b..s..',
      '..s..b...b..s..',
      '...............',
      '.bbb.s...s.bbb.',
      '.b.b.s.b.s.b.b.',
      '.....s.b.s.....',
      '.bbb...b...bbb.',
      '.....b.x.b.....',
      '..bb.b...b.bb..',
      '..bb.......bb..',
      '....s.....s....',
      '......bbb......',
      '......bEb......'
    ], 'bfpbfpabfpabfpbpaa', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 4, spawnRate: 1.95 }),

    L(1, 'CROSSROAD SIEGE', 'ОСАДА ПЕРЕКРЁСТКА', [
      '...............',
      '...bbb...ss....',
      '...b.b....s.bb.',
      '.b....bbb...bb.',
      '.b.bb.bxb......',
      '....b.....bbb..',
      '..ss..tt..b.b..',
      '.....ttt...x...',
      '.bb..ttt.ss....',
      '.bb.b......bb..',
      '....b.bbbb.bb..',
      '.s..b..........',
      '..........bb...',
      '......bbb......',
      '......bEb......'
    ], 'bfpfpabfpabfpabpaa', { spawns: [[0, 0], [7, 0], [14, 0], [0, 5]], maxActive: 5, spawnRate: 1.95 }),

    L(1, 'CONVOY AMBUSH', 'ЗАСАДА НА КОНВОЙ', [
      '...............',
      '.tt.bbb.bbb.tt.',
      '.tt.b.....b.tt.',
      '....b.x.x.b....',
      '.bb...sss...bb.',
      '.bb.t.....t.bb.',
      '....t.bbb.t....',
      '.ss.t.bxb.t.ss.',
      '....t.bbb.t....',
      '.bb.........bb.',
      '.bb.bb...bb.bb.',
      '....b.....b....',
      '..b.........b..',
      '......bbb......',
      '......bEb......'
    ], 'ffpabfpabfpabpabpaa', { spawns: [[1, 0], [7, 0], [13, 0], [14, 5]], maxActive: 5, spawnRate: 1.85 }),

    L(1, 'IRON WARDEN', 'ЖЕЛЕЗНЫЙ СТРАЖ', [
      '...............',
      '..s.........s..',
      '..s.........s..',
      '....bb...bb....',
      '.bb.bx...xb.bb.',
      '.bb.........bb.',
      '....s.bbb.s....',
      '.tt...b.b...tt.',
      '.tt.b.....b.tt.',
      '....b.s.s.b....',
      '.bb.........bb.',
      '.bb.bb...bb.bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'bfpabfpabfpabB', {
      spawns: [[1, 0], [7, 0], [13, 0]],
      maxActive: 4,
      spawnRate: 1.9,
      bossName: 'IRON WARDEN',
      bossNameRu: 'ЖЕЛЕЗНЫЙ СТРАЖ',
      bossHp: 16
    }),

    // =========================================================================
    // ГЛАВА 2 (11–20): РЕЧНОЙ РУБЕЖ (river) — вводятся Снайперы (s) и мосты
    // =========================================================================
    L(2, 'TWIN BRIDGES', 'ДВА МОСТА', [
      '...............',
      '..bb...s...bb..',
      '..bb.......bb..',
      '...............',
      'www..wwwww..www',
      'www..wwwww..www',
      '....b..x..b....',
      '.bb.b.....b.bb.',
      '.bb...bbb...bb.',
      '.....b...b.....',
      '.ttt.b.s.b.ttt.',
      '.ttt.......ttt.',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'bbfspbfspbfspabpaa', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 4, spawnRate: 2.0 }),

    L(2, 'RIVER ISLAND', 'РЕЧНОЙ ОСТРОВ', [
      '...............',
      '.bbb.......ss..',
      '.b.b.www...s...',
      '.....w.w..bbb..',
      '..w..w.w..bxb..',
      '..w....w..bbb..',
      '..wwwwww.......',
      '......b..www...',
      '.bb.b.b..w.w.t.',
      '.bb.b.x..w...t.',
      '....b.sss....t.',
      '.ss......bb....',
      '.........bb....',
      '......bbb......',
      '......bEb......'
    ], 'bfspbfspabfspabpaa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 4, spawnRate: 1.95 }),

    L(2, 'SNIPER CANAL', 'СНАЙПЕРСКИЙ КАНАЛ', [
      '...............',
      '..s..bbbbb..s..',
      '.....b...b.....',
      '.bb..w...w..bb.',
      '.bb..w.x.w..bb.',
      '.....w...w.....',
      '.tt.ww...ww.tt.',
      '.tt.........tt.',
      '...bbb...bbb...',
      '...b.b.s.b.b...',
      '..b.........b..',
      '..bb.b...b.bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'sbpfspbfspabspafpaa', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 5, spawnRate: 1.9 }),

    L(2, 'HARBOR DOCKS', 'ПОРТОВЫЕ ДОКИ', [
      '...............',
      '.www..bbb......',
      '.www..bxb..ss..',
      '......bbb..s...',
      '.bb.ww.....bb..',
      '.bb.ww.sss.bb..',
      '....ww.....x...',
      '.s.....wwwww...',
      '...bbb.wwwww...',
      '.b.b.b.....bb..',
      '.b.x...tt..bb..',
      '....ss.tt......',
      '..bb...........',
      '......bbb......',
      '......bEb......'
    ], 'bfspabfpbfspabspaa', { spawns: [[4, 0], [9, 0], [14, 0]], maxActive: 5, spawnRate: 1.85 }),

    L(2, 'PONTOON ASSAULT', 'ПОНТОННЫЙ ШТУРМ', [
      '...............',
      '..bb.b...b.bb..',
      '..bb.b.s.b.bb..',
      '...............',
      'ww..www.www..ww',
      'ww..www.www..ww',
      '....b..x..b....',
      '.s..b.bbb.b..s.',
      '......b.b......',
      '.bb.b.....b.bb.',
      '.bb.b.sss.b.bb.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'bfspabspbfspabpaM', {
      spawns: [[1, 0], [7, 0], [13, 0]],
      maxActive: 5,
      spawnRate: 1.85,
      bossName: 'RIVER COMMANDER',
      bossNameRu: 'КОМАНДИР ПЕРЕПРАВЫ',
      bossHp: 10
    }),

    L(2, 'LOCK GATES', 'ШЛЮЗЫ КАНАЛА', [
      '...............',
      '.s...bb.bb...s.',
      '.s...b...b...s.',
      '...www...www...',
      '.b.w.b.x.b.w.b.',
      '.b...b...b...b.',
      '...www.s.www...',
      '.tt.........tt.',
      '.tt.bb...bb.tt.',
      '....bb.b.bb....',
      '.bb....b....bb.',
      '.bb.s.....s.bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'bfspabfspabfspabpaa', { spawns: [[2, 0], [7, 0], [12, 0]], maxActive: 5, spawnRate: 1.8 }),

    L(2, 'DELTA MARSH', 'БОЛОТА ДЕЛЬТЫ', [
      '...............',
      '..tt..bbb..tt..',
      '..tt..bxb..tt..',
      '.w..tt...tt..w.',
      '.w..tt.w.tt..w.',
      '....b..w..b....',
      '.bb.b.www.b.bb.',
      '.bb.........bb.',
      '....t.sss.t....',
      '.ww.t.....t.ww.',
      '....b.bbb.b....',
      '.bb.........bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'ffspbfspabspbfspabpa', { spawns: [[0, 0], [7, 0], [14, 0], [0, 7]], maxActive: 5, spawnRate: 1.8 }),

    L(2, 'FLOODED MILL', 'ЗАТОПЛЕННАЯ МЕЛЬНИЦА', [
      '...............',
      '..bb..www..ss..',
      '..bb..www..s...',
      '......w...bbb..',
      '.ss.b...x.b.b..',
      '....b.ww.......',
      '.ww.b.ww.bbb...',
      '.ww......bxb.t.',
      '....sss..bbb.t.',
      '.bb.....ww...t.',
      '.bb.bb..ww.bb..',
      '....bb.....bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'spbfspabfspabspafpaa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 5, spawnRate: 1.75 }),

    L(2, 'DAM DEFENCE', 'ОБОРОНА ДАМБЫ', [
      '...............',
      '..s..b...b..s..',
      '.....b.x.b.....',
      'www.ss...ss.www',
      'www.........www',
      '....bb.b.bb....',
      '.bb.b..b..b.bb.',
      '.bb...sss...bb.',
      '....b.....b....',
      '.tt.b.x.x.b.tt.',
      '.tt.........tt.',
      '..bb.b...b.bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'afspbfspabfspabspabpa', { spawns: [[1, 0], [7, 0], [13, 0], [14, 5]], maxActive: 5, spawnRate: 1.75 }),

    L(2, 'HYDRO TITAN', 'ГИДРО-ТИТАН', [
      '...............',
      '.ww.........ww.',
      '.ww.........ww.',
      '....bb...bb....',
      '.s..bx...xb..s.',
      '...............',
      '..ww.s...s.ww..',
      '..ww.b...b.ww..',
      '.....b.b.b.....',
      '.bb..b...b..bb.',
      '.bb...sss...bb.',
      '...............',
      '..tt.......tt..',
      '......bbb......',
      '......bEb......'
    ], 'bfspabfspabfspabB', {
      spawns: [[3, 0], [7, 0], [11, 0]],
      maxActive: 5,
      spawnRate: 1.8,
      bossName: 'HYDRO TITAN',
      bossNameRu: 'ГИДРО-ТИТАН',
      bossHp: 20
    }),

    // =========================================================================
    // ГЛАВА 3 (21–30): ЛЕДЯНОЙ СЕКТОР (ice) — вводятся Подрывники (d) и лёд
    // =========================================================================
    L(3, 'FROST HIGHWAY', 'ЛЕДЯНАЯ ТРАССА', [
      '...............',
      '..i..bbbbb..i..',
      '..i..b...b..i..',
      '..i....x....i..',
      '..i.bb...bb.i..',
      '..i.bb.s.bb.i..',
      '....i..s..i....',
      '.tt.i.....i.tt.',
      '.tt.i.bbb.i.tt.',
      '..i...b.b...i..',
      '..i.bb...bb.i..',
      '..i.........i..',
      '...s.......s...',
      '......bbb......',
      '......bEb......'
    ], 'bfdpbfdpabfdpbfspaa', { spawns: [[2, 0], [7, 0], [12, 0]], maxActive: 5, spawnRate: 1.8 }),

    L(3, 'FROZEN LAKE', 'ЗАМЁРЗШЕЕ ОЗЕРО', [
      '...............',
      '.bb..iiiii..bb.',
      '.bb.iiwwwii.bb.',
      '....iw...wi....',
      '.s..i..x..i..s.',
      '....iw...wi....',
      '.bb.iiwwwii.bb.',
      '.bb..iiiii..bb.',
      '....b.sss.b....',
      '.tt.b.....b.tt.',
      '.tt..bb.bb..tt.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'dbfpbfdpabspdfpabpaa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 5, spawnRate: 1.75 }),

    L(3, 'ARCTIC DEPOT', 'АРКТИЧЕСКИЙ СКЛАД', [
      '...............',
      '.iii.bbb...ss..',
      '.iii.bxb.i.s...',
      '.....bbb.i.bb..',
      '.ss..ii..i.bb..',
      '....bii..i.....',
      '.bb.b..x.iii...',
      '.bb.s....iii.t.',
      '.....bbb..i..t.',
      '.ii..bxb..i.bb.',
      '.ii..bbb....bb.',
      '....s.....s....',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'dfpabfdpbfspabdpabpa', { spawns: [[1, 0], [7, 0], [13, 0], [0, 6]], maxActive: 5, spawnRate: 1.75 }),

    L(3, 'SNOWY PINES', 'ЗАСНЕЖЕННЫЙ БОР', [
      '...............',
      '.tt.ii...ii.tt.',
      '.tt.i.bbb.i.tt.',
      '....i.bxb.i....',
      '.bb.tt...tt.bb.',
      '.bb.tt.s.tt.bb.',
      '....tt...tt....',
      '.ii.bb...bb.ii.',
      '.ii.b..x..b.ii.',
      '....b.ttt.b....',
      '.ss...ttt...ss.',
      '..bb.......bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'ffdpbfspabdpbfspabpa', { spawns: [[0, 0], [5, 0], [9, 0], [14, 0]], maxActive: 5, spawnRate: 1.7 }),

    L(3, 'GLACIER BASTION', 'ЛЕДНИКОВЫЙ БАСТИОН', [
      '...............',
      '..s..iiiii..s..',
      '..s..i.b.i..s..',
      '....bb.x.bb....',
      '.ii.b.sss.b.ii.',
      '.ii.........ii.',
      '...bbb...bbb...',
      '...b.b.i.b.b...',
      '.s.....i.....s.',
      '...bb..i..bb...',
      '.ii.b.....b.ii.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'dfpabfdpbfspabdpabM', {
      spawns: [[1, 0], [7, 0], [13, 0]],
      maxActive: 5,
      spawnRate: 1.7,
      bossName: 'GLACIER KNIGHT',
      bossNameRu: 'ЛЕДНИКОВЫЙ РЫЦАРЬ',
      bossHp: 12
    }),

    L(3, 'ICEBREAKER PASS', 'ПРОХОД ЛЕДОКОЛА', [
      '...............',
      '.ww.ii...ii.ww.',
      '.ww.i.bbb.i.ww.',
      '....i.....i....',
      '.bb.s.i.i.s.bb.',
      '.bb...ixi...bb.',
      '....b.i.i.b....',
      '.ii.b..s..b.ii.',
      '.ii.........ii.',
      '...bbb...bbb...',
      '.tt.b.....b.tt.',
      '.tt...b.b...tt.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'dfspabfdpbfspabdpabpa', { spawns: [[3, 0], [7, 0], [11, 0]], maxActive: 6, spawnRate: 1.65 }),

    L(3, 'BLIZZARD RING', 'КОЛЬЦО БУРАНА', [
      '...............',
      '..iiiiiiiiiii..',
      '..i.bb...bb.i..',
      '..i.bx.s.xb.i..',
      '..i....s....i..',
      '..i.s.....s.i..',
      '..i...bbb...i..',
      '..i...b.b...i..',
      '..i.s.....s.i..',
      '..i.bb...bb.i..',
      '..iiiiiiiiiii..',
      '...............',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'ffdpabfdpbfspabdpabpa', { spawns: [[0, 0], [7, 0], [14, 0], [0, 5], [14, 5]], maxActive: 6, spawnRate: 1.65 }),

    L(3, 'PERMAFROST LAB', 'СТАНЦИЯ МЕРЗЛОТА', [
      '...............',
      '.ss..iiii..bb..',
      '.s...i..i..bx..',
      '....bi.si..bb..',
      '.tt.bi..i......',
      '.tt..ix.i.sss..',
      '.....iiii......',
      '.bb.s.....bbb..',
      '.bb...bb..bxb..',
      '....i.bb..bbb..',
      '.ss.i...tt.....',
      '....i...tt.bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'spdfpabfdpbfspabdpabpa', { spawns: [[2, 0], [7, 0], [12, 0]], maxActive: 6, spawnRate: 1.6 }),

    L(3, 'WHITE OUTPOST', 'БЕЛЫЙ ФОРПОСТ', [
      '...............',
      '.i..bbb.bbb..i.',
      '.i..b.b.b.b..i.',
      '.i....x.x....i.',
      '...ss.iii.ss...',
      '.bb...iii...bb.',
      '.bb.t.sss.t.bb.',
      '....t.....t....',
      '.ii.bb...bb.ii.',
      '.ii.b..x..b.ii.',
      '....b.b.b.b....',
      '.ss.........ss.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'adfpbfspabdpbfspabdpab', { spawns: [[0, 0], [7, 0], [14, 0], [0, 6], [14, 6]], maxActive: 6, spawnRate: 1.55 }),

    L(3, 'FROST JUGGERNAUT', 'ЛЕДЯНОЙ ДЖАГГЕРНАУТ', [
      '...............',
      '.ii.........ii.',
      '.ii.........ii.',
      '....ii...ii....',
      '.s..bx...xb..s.',
      '.s..bb...bb..s.',
      '....ii.s.ii....',
      '.bb.ii...ii.bb.',
      '.bb.........bb.',
      '....s.bbb.s....',
      '.ii...b.b...ii.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'dfspabfdpbfspabdpB', {
      spawns: [[1, 0], [7, 0], [13, 0]],
      maxActive: 5,
      spawnRate: 1.65,
      bossName: 'FROST JUGGERNAUT',
      bossNameRu: 'ЛЕДЯНОЙ ДЖАГГЕРНАУТ',
      bossHp: 24
    }),

    // =========================================================================
    // ГЛАВА 4 (31–40): СТАЛЬНОЙ ЗАВОД (factory) — вводятся Тяжёлые (h) и Титан (T)
    // =========================================================================
    L(4, 'SMELTER GATE', 'ВОРОТА ПЛАВИЛЬНИ', [
      '...............',
      '.ss..b...b..ss.',
      '.s...b.x.b...s.',
      '....ss...ss....',
      '.bb...TTT...bb.',
      '.bb.........bb.',
      '...ss.bbb.ss...',
      '..x...b.b...x..',
      '...bb.s.s.bb...',
      '.s....b.b....s.',
      '.bb.bb...bb.bb.',
      '...............',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'hbfdpbfshabdpbfshabpa', { spawns: [[1, 0], [7, 0], [13, 0]], maxActive: 6, spawnRate: 1.6 }),

    L(4, 'ASSEMBLY LINE', 'КОНВЕЙЕРНАЯ ЛИНИЯ', [
      '...............',
      '..s.b..s..b.s..',
      '..s.b..x..b.s..',
      '..s....s....s..',
      '....bb...bb....',
      '.TT.bx...xb.TT.',
      '....bb...bb....',
      '..s...sss...s..',
      '..s.b.....b.s..',
      '....b.bbb.b....',
      '.bb.........bb.',
      '.bb.s.....s.bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hfdpabshbfdpabshbfpaa', { spawns: [[0, 0], [4, 0], [10, 0], [14, 0]], maxActive: 6, spawnRate: 1.55 }),

    L(4, 'BLAST FURNACE', 'ДОМЕННАЯ ПЕЧЬ', [
      '...............',
      '.bb...sss...bb.',
      '.bx...s.s...xb.',
      '.bb..b...b..bb.',
      '....sb.x.bs....',
      '.T..s..T..s..T.',
      '....sb.x.bs....',
      '.bb..b...b..bb.',
      '.bb...sss...bb.',
      '....b.....b....',
      '.ss.b.bbb.b.ss.',
      '...............',
      '..bb.......bb..',
      '......bbb......',
      '......bEb......'
    ], 'hfspabdhbfspabdhbfspa', { spawns: [[1, 0], [7, 0], [13, 0], [0, 6]], maxActive: 6, spawnRate: 1.55 }),

    L(4, 'SCRAP LABYRINTH', 'ЛАБИРИНТ МЕТАЛЛА', [
      '...............',
      '..s.bbb....TT..',
      '..s.bxb.s..T...',
      '....bbb.s.bbb..',
      '.TT.....s.b.b..',
      '....sss...x....',
      '.bb.s...TT.ss..',
      '.bx.s.bbb......',
      '.bb...b.b.bbb..',
      '....s.bxb.b.b..',
      '.ss.s.....b....',
      '.......ss..bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'dhfspabdhfspabdhfspaa', { spawns: [[0, 0], [7, 0], [14, 0], [14, 5]], maxActive: 6, spawnRate: 1.5 }),

    L(4, 'REACTOR CORE', 'ЯДРО РЕАКТОРА', [
      '...............',
      '.ss...bbb...ss.',
      '.s....b.b....s.',
      '...TT..x..TT...',
      '.b.T..sss..T.b.',
      '.b...s.x.s...b.',
      '...T..sss..T...',
      '.bb...b.b...bb.',
      '.bb.b.....b.bb.',
      '....b.s.s.b....',
      '.ss.........ss.',
      '..bb.......bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hfdpabshdfpabshdfpM', {
      spawns: [[1, 0], [7, 0], [13, 0]],
      maxActive: 6,
      spawnRate: 1.5,
      bossName: 'CORE GUARDIAN',
      bossNameRu: 'СТРАЖ РЕАКТОРА',
      bossHp: 14
    }),

    L(4, 'COOLING VATS', 'ОХЛАЖДАЮЩИЕ ВАННЫ', [
      '...............',
      '..ww..sss..ww..',
      '..ww..bxb..ww..',
      '....b.....b....',
      '.ss.b.www.b.ss.',
      '......wTw......',
      '.bb.s.www.s.bb.',
      '.bb...b.b...bb.',
      '....x.b.b.x....',
      '.TT.b.....b.TT.',
      '....b.sss.b....',
      '.bb.........bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'shfdpabshfdpabshfdpaa', { spawns: [[0, 0], [7, 0], [14, 0]], maxActive: 6, spawnRate: 1.5 }),

    L(4, 'CARGO CRANES', 'ПОРТАЛЬНЫЕ КРАНЫ', [
      '...............',
      '.T..bbb.bbb..T.',
      '.T..b.x.x.b..T.',
      '....s.....s....',
      '.bb.s.TTT.s.bb.',
      '.bb.........bb.',
      '....bb.s.bb....',
      '.ss.b..x..b.ss.',
      '....b.sss.b....',
      '.bb.........bb.',
      '.bb.bb...bb.bb.',
      '....b.....b....',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'hfspabdhfspabdhfspabpa', { spawns: [[2, 0], [7, 0], [12, 0], [0, 5], [14, 5]], maxActive: 7, spawnRate: 1.45 }),

    L(4, 'TURBINE HALL', 'ТУРБИННЫЙ ЗАЛ', [
      '...............',
      '.TT..b...s.bb..',
      '.T...b.x.s.bb..',
      '....ss...s.....',
      '.bb..bbb...TT..',
      '.bb..bxb.s.T...',
      '.....bbb.s.....',
      '.ss..T...s.bb..',
      '....b..x...bx..',
      '.bb.b.sss..bb..',
      '.bb.b..........',
      '.......bb..ss..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'dhfspabdhfspabdhfspabpa', { spawns: [[0, 0], [7, 0], [14, 0], [0, 6]], maxActive: 7, spawnRate: 1.45 }),

    L(4, 'STEEL GAUNTLET', 'СТАЛЬНОЙ КОРИДОР', [
      '...............',
      '.s..s..b..s..s.',
      '.s..s.bxb.s..s.',
      '....b.....b....',
      '.TT.b.sss.b.TT.',
      '......b.b......',
      '.bb.s.bxb.s.bb.',
      '.bb.s.....s.bb.',
      '....b.TTT.b....',
      '.s..b.....b..s.',
      '.bb...bbb...bb.',
      '...............',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'hhfdpabshfdpabshfdpabpa', { spawns: [[2, 0], [7, 0], [12, 0], [0, 5], [14, 5]], maxActive: 7, spawnRate: 1.4 }),

    L(4, 'FORGE OVERLORD', 'ВЛАДЫКА КУЗНИЦЫ', [
      '...............',
      '.TT.........TT.',
      '.T...........T.',
      '....ss...ss....',
      '.b..bx...xb..b.',
      '.b...........b.',
      '...ss.TTT.ss...',
      '.bb.........bb.',
      '.bb.b.x.x.b.bb.',
      '....b.sss.b....',
      '.ss.........ss.',
      '..bb.......bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hfspabdhfspabdhfspB', {
      spawns: [[3, 0], [7, 0], [11, 0]],
      maxActive: 6,
      spawnRate: 1.5,
      bossName: 'FORGE OVERLORD',
      bossNameRu: 'ВЛАДЫКА КУЗНИЦЫ',
      bossHp: 28
    }),

    // =========================================================================
    // ГЛАВА 5 (41–50): ЖЕЛЕЗНАЯ ЦИТАДЕЛЬ (citadel) — комбинированный штурм и Финал
    // =========================================================================
    L(5, 'OUTER WALL', 'ВНЕШНЯЯ СТЕНА', [
      '...............',
      '.TT.bb...bb.TT.',
      '....bx.s.xb....',
      '.ss.bb...bb.ss.',
      '......TTT......',
      '.bb.s.....s.bb.',
      '.bb.b.bxb.b.bb.',
      '....b.sss.b....',
      '.tt.........tt.',
      '.tt.bb...bb.tt.',
      '.s..b.....b..s.',
      '..bb.s...s.bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hdspabhdspabhdspabhdpa', { spawns: [[2, 0], [7, 0], [12, 0], [0, 4], [14, 4]], maxActive: 7, spawnRate: 1.4 }),

    L(5, 'CRIMSON MOAT', 'БАГРОВЫЙ РОВ', [
      '...............',
      '..s..bbbbb..s..',
      '.....b.x.b.....',
      'www..TT.TT..www',
      'www.........www',
      '....s.bbb.s....',
      '.bb.b.bxb.b.bb.',
      '.bb...sss...bb.',
      '....w.....w....',
      '.TT.w.bbb.w.TT.',
      '......b.b......',
      '.bb.s.....s.bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'shfdpabshfdpabshfdpabpa', { spawns: [[0, 0], [7, 0], [14, 0], [0, 5], [14, 5]], maxActive: 7, spawnRate: 1.38 }),

    L(5, 'FROZEN BASTION', 'ЛЕДЯНОЙ РЕДУТ', [
      '...............',
      '.ii.TT...TT.ii.',
      '.ii..b.x.b..ii.',
      '....sb...bs....',
      '.bb..iiiii..bb.',
      '.bb.is.T.si.bb.',
      '....i..x..i....',
      '.ss.i.bbb.i.ss.',
      '....i.b.b.i....',
      '.TT..bb.bb..TT.',
      '..ii.......ii..',
      '..bb.s...s.bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hdspfhbdspahbdspfhbdpa', { spawns: [[1, 0], [7, 0], [13, 0], [0, 6], [14, 6]], maxActive: 7, spawnRate: 1.35 }),

    L(5, 'KILLZONE', 'ЗОНА ОГНЯ', [
      '...............',
      '..b.s..T..s.b..',
      '..b.x.....x.b..',
      '....s.bbb.s....',
      '.TT...bxb...TT.',
      '....b.sss.b....',
      '.tt.b.....b.tt.',
      '.tt.s.bxb.s.tt.',
      '....b.b.b.b....',
      '.ss...sss...ss.',
      '.bb.b.....b.bb.',
      '....b.....b....',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'shfdpabhfdspabhfdspabhpa', { spawns: [[0, 0], [5, 0], [9, 0], [14, 0], [0, 5], [14, 5]], maxActive: 7, spawnRate: 1.32 }),

    L(5, 'INNER GATEHOUSE', 'ВНУТРЕННИЕ ВОРОТА', [
      '...............',
      '.TT..bbbbb..TT.',
      '.T...b.x.b...T.',
      '....ss...ss....',
      '.bb..T.s.T..bb.',
      '.bb....x....bb.',
      '...ss.bbb.ss...',
      '.s....b.b....s.',
      '...bb.s.s.bb...',
      '.TT.........TT.',
      '..bb.bb.bb.bb..',
      '...............',
      '..s.........s..',
      '......bbb......',
      '......bEb......'
    ], 'hdspabhfdspabhfdspabM', {
      spawns: [[2, 0], [7, 0], [12, 0], [0, 5], [14, 5]],
      maxActive: 7,
      spawnRate: 1.35,
      bossName: 'CITADEL MARSHAL',
      bossNameRu: 'МАРШАЛ ЦИТАДЕЛИ',
      bossHp: 16
    }),

    L(5, 'TWIN CITADELS', 'ДВОЙНАЯ ЦИТАДЕЛЬ', [
      '...............',
      '.bb.TT...TT.bb.',
      '.bx.T.b.b.T.xb.',
      '.bb...b.b...bb.',
      '....s.x.x.s....',
      '.TT.s.bbb.s.TT.',
      '......b.b......',
      '.ww.b.sss.b.ww.',
      '.ww.b.....b.ww.',
      '....s.bxb.s....',
      '.bb...bbb...bb.',
      '.bb.s.....s.bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hhdspabfshdpabhhdspabfshd', { spawns: [[0, 0], [7, 0], [14, 0], [0, 4], [14, 4]], maxActive: 7, spawnRate: 1.3 }),

    L(5, 'BLACK ARSENAL', 'ЧЁРНЫЙ АРСЕНАЛ', [
      '...............',
      '.TT.bx....s.bb.',
      '....bb.T..s.bx.',
      '.ss....T....bb.',
      '....b.sss......',
      '.bb.b.x...TT...',
      '.bb.s.bbb.T.ss.',
      '....s.bxb......',
      '.TT...bbb.bbb..',
      '....s..x..b.b..',
      '.bb.s.sss......',
      '.bb........bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'shfdphbdspahfdspbhfdspahd', { spawns: [[0, 0], [4, 0], [10, 0], [14, 0], [0, 6], [14, 6]], maxActive: 8, spawnRate: 1.28 }),

    L(5, 'IRON VORTEX', 'ЖЕЛЕЗНЫЙ ВИХРЬ', [
      '...............',
      '..s.ii...ii.s..',
      '..s.i.TTT.i.s..',
      '....i.bxb.i....',
      '.bb.s.....s.bb.',
      '.bx...sss...xb.',
      '.bb.s.bxb.s.bb.',
      '....i.....i....',
      '.TT.i.bbb.i.TT.',
      '....i.b.b.i....',
      '.ss...sss...ss.',
      '..bb.......bb..',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hhdspbfshdpahhdspbfshdpah', { spawns: [[0, 0], [7, 0], [14, 0], [0, 5], [14, 5]], maxActive: 8, spawnRate: 1.25 }),

    L(5, 'ROYAL GUARD', 'ГВАРДИЯ ЦИТАДЕЛИ', [
      '...............',
      '.TT.s..b..s.TT.',
      '....s.bxb.s....',
      '.bb...TTT...bb.',
      '.bb.b.....b.bb.',
      '....b.sxs.b....',
      '.s..s.bbb.s..s.',
      '......b.b......',
      '.TT.b.sss.b.TT.',
      '....b..x..b....',
      '.bb.s.....s.bb.',
      '.bb..bb.bb..bb.',
      '...............',
      '......bbb......',
      '......bEb......'
    ], 'hhdspabhfdspahhdspabhfdspahd', { spawns: [[2, 0], [7, 0], [12, 0], [0, 4], [14, 4]], maxActive: 8, spawnRate: 1.22 }),

    L(5, 'OMEGA DREADNOUGHT', 'ОМЕГА ДРЕДНОУТ', [
      '...............',
      '.TT.........TT.',
      '.T...........T.',
      '....s.....s....',
      '.bb.bx...xb.bb.',
      '.bb.........bb.',
      '...TT.bbb.TT...',
      '.s....bxb....s.',
      '....b.sss.b....',
      '.bb.b.....b.bb.',
      '.bb...s.s...bb.',
      '...............',
      '..T.........T..',
      '......bbb......',
      '......bEb......'
    ], 'hhdspabhfdspahhdspabB', {
      spawns: [[3, 0], [7, 0], [11, 0], [0, 5], [14, 5]],
      maxActive: 7,
      spawnRate: 1.35,
      bossName: 'OMEGA DREADNOUGHT',
      bossNameRu: 'ОМЕГА ДРЕДНОУТ',
      bossHp: 34
    })
  ];

  // Бесконечная арена 25x25: укреплённый форт в центре с титановой крышей/полом,
  // бочками-ловушками на подходах и 4 направлениями атаки.
  var ENDLESS_MAP = [
    '.........................',
    '.........................',
    '..bbb..ssb.....bss..bbb..',
    '..bxb..ssb.....bss..bxb..',
    '..bbb....bww.wwb....bbb..',
    '..........ww.ww..........',
    '...bbb....ww.ww....bbb...',
    '.......iii..x..iii.......',
    '....tttiii.....iiittt....',
    '....tttiii.....iiittt....',
    '...........bTb...........',
    '.........b.bbb.b.........',
    '.......xbb.bEb.bbx.......',
    '.........b.bbb.b.........',
    '...........bTb...........',
    '....tttii.......iittt....',
    '....tttii.......iittt....',
    '.......iii..x..iii.......',
    '...bbb....ww.ww....bbb...',
    '..........ww.ww..........',
    '..bbb....bww.wwb....bbb..',
    '..bxb..ssb.....bss..bxb..',
    '..bbb..ssb.....bss..bbb..',
    '.........................',
    '.........................'
  ];

  var ENDLESS_SPAWNS = [
    [2, 0], [12, 0], [22, 0],
    [2, 24], [12, 24], [22, 24],
    [0, 7], [0, 17],
    [24, 7], [24, 17]
  ];

  var ENDLESS_BASE_WALLS = [
    [11, 10], [13, 10],
    [11, 11], [12, 11], [13, 11],
    [8, 12], [9, 12], [11, 12], [13, 12], [15, 12], [16, 12],
    [11, 13], [12, 13], [13, 13],
    [11, 14], [13, 14]
  ];

  global.BC = global.BC || {};
  global.BC.CHAPTERS = CHAPTERS;
  global.BC.LEVELS = LEVELS;
  global.BC.ENDLESS_MAP = ENDLESS_MAP;
  global.BC.ENDLESS_SPAWNS = ENDLESS_SPAWNS;
  global.BC.ENDLESS_BASE_WALLS = ENDLESS_BASE_WALLS;
  global.BC.MAX_STAGE = LEVELS.length;
})(window);
