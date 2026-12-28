/* Карты 13x13. Символы: . пусто, b кирпич, s сталь, w вода, t деревья, i лёд, E орёл.
   Очередь врагов: b basic, f fast, p power, a armor. Ровно 20 на уровень.
   ENDLESS_MAP — арена 25x25 для бесконечного режима, орёл в центре. */
(function (global) {
  'use strict';

  var LEVELS = [
    {
      name: 'OUTSKIRTS',
      nameRu: 'ОКРАИНА',
      map: [
        '.............',
        '..bb.....bb..',
        '..bb..t..bb..',
        '......t......',
        '.bb...t...bb.',
        '.bb.......bb.',
        '.bb..bbb..bb.',
        '.....b.b.....',
        '.bb..bbb..bb.',
        '.bb.......bb.',
        '..bb..s..bb..',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'bbbbfbbbpbbbfbbbpbba'
    },
    {
      name: 'RIVER CROSSING',
      nameRu: 'ПЕРЕПРАВА',
      map: [
        '.............',
        '.ss.......ss.',
        '.s.b.....b.s.',
        '.s.b..b..b.s.',
        '....b.b.b....',
        '..w..b.b..w..',
        '..w.......w..',
        '..ww..b..ww..',
        '...w..b..w...',
        '.bb...b...bb.',
        '.bb.......bb.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'bbfpbbfpbbfpbpbbfbpa'
    },
    {
      name: 'FROZEN DEPOT',
      nameRu: 'МЁРЗЛЫЙ СКЛАД',
      map: [
        '.............',
        '..i...b...i..',
        '..i..bbb..i..',
        '..i...b...i..',
        '.bbb..b..bbb.',
        '......b......',
        '.ttt..b..ttt.',
        '......b......',
        '.bbb.....bbb.',
        '..i..bbb..i..',
        '..i...b...i..',
        '..i..bbb..i..',
        '..b..bEb..b..'
      ],
      enemies: 'bfpbfpbfpabfpabfpaba'
    },
    {
      name: 'IRON FORTRESS',
      nameRu: 'ЖЕЛЕЗНАЯ КРЕПОСТЬ',
      map: [
        '.............',
        '.s.b.b.b.b.s.',
        '.s.b.b.b.b.s.',
        '.s.........s.',
        '.s.bb...bb.s.',
        '....b.t.b....',
        '.ww.b.t.b.ww.',
        '....b.t.b....',
        '.s.bb...bb.s.',
        '.s...bbb...s.',
        '.s.b.....b.s.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'pfapfapbafpafbapbaaa'
    },
    {
      name: 'TWIN TOWERS',
      nameRu: 'БАШНИ-БЛИЗНЕЦЫ',
      map: [
        '.............',
        '.s..b...b..s.',
        '.s..b...b..s.',
        '.s..b...b..s.',
        '..t.b.t.b.t..',
        '..t...t...t..',
        '..t.bbbbb.t..',
        '......t......',
        '.bb...t...bb.',
        '.bb.ttttt.bb.',
        '.bb.......bb.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'bbfpbfpabfpabpabpaaa'
    },
    {
      name: 'CROSSFIRE',
      nameRu: 'ПЕРЕКРЁСТНЫЙ ОГОНЬ',
      map: [
        '.............',
        '.b.b..s..b.b.',
        '.b.b.....b.b.',
        '...b.....b...',
        'www..ttt..www',
        '.....t.t.....',
        '.s...t.t...s.',
        '.....t.t.....',
        'www..ttt..www',
        '...b.....b...',
        '.b.b.....b.b.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'bfpbfapbfpabfpabpaaa'
    },
    {
      name: 'FROSTBITE',
      nameRu: 'ОБМОРОЖЕНИЕ',
      map: [
        '.............',
        '..i.......i..',
        '..i.bb.bb.i..',
        '..i.b...b.i..',
        '....b.t.b....',
        '.bb...t...bb.',
        '.bb.ttttt.bb.',
        '....b.t.b....',
        '..i.b...b.i..',
        '..i.bb.bb.i..',
        '..i.......i..',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'ffpabfpabfpafbpapaba'
    },
    {
      name: 'STEEL YARD',
      nameRu: 'СТАЛЬНОЙ ДВОР',
      map: [
        '.............',
        '.ss.......ss.',
        '.s.b.....b.s.',
        '.s.b..s..b.s.',
        '...b.....b...',
        '..bbb.s.bbb..',
        '......s......',
        '..bbb.s.bbb..',
        '...b.....b...',
        '.s.b.....b.s.',
        '.s.b.....b.s.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'bfpafpabpfapbfapbaaa'
    },
    {
      name: 'RIVER DELTA',
      nameRu: 'ДЕЛЬТА',
      map: [
        '.............',
        '.b..b...b..b.',
        '.b..b.s.b..b.',
        '.b......b..b.',
        '...tt...tt...',
        'ww.tt...tt.ww',
        'ww....s....ww',
        'ww.tt...tt.ww',
        '...tt...tt...',
        '.b..b...b..b.',
        '.b..b.s.b..b.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'pfbapfbapfabpfabpaaa'
    },
    {
      name: 'LAST STAND',
      nameRu: 'ПОСЛЕДНИЙ РУБЕЖ',
      map: [
        '.............',
        '.s.b.b.b.b.s.',
        '.s.b.b.b.b.s.',
        '.s.........s.',
        '.s.bb.s.bb.s.',
        '....b.t.b....',
        '.w..b.t.b..w.',
        '....b.t.b....',
        '.s.bb.s.bb.s.',
        '.s...bbb...s.',
        '.s.bb...bb.s.',
        '.....bbb.....',
        '..b..bEb..b..'
      ],
      enemies: 'afpafpafpafpabapaaaa'
    }
  ];

  var ENDLESS_MAP = [
    '.........................',
    '.........................',
    '..bbb..ssb.....bss..bbb..',
    '..bbb..ssb.....bss..bbb..',
    '..bbb....bww.wwb....bbb..',
    '..........ww.ww..........',
    '...bbb....ww.ww....bbb...',
    '.......iii.....iii.......',
    '....tttiii.....iiittt....',
    '....tttiii.....iiittt....',
    '...........bSb...........',
    '.........b.bbb.b.........',
    '........bb.bEb.bb........',
    '.........b.bbb.b.........',
    '...........bSb...........',
    '....tttii.......iittt....',
    '....tttii.......iittt....',
    '.......iii.....iii.......',
    '...bbb....ww.ww....bbb...',
    '..........ww.ww..........',
    '..bbb....bww.wwb....bbb..',
    '..bbb..ssb.....bss..bbb..',
    '..bbb..ssb.....bss..bbb..',
    '.........................',
    '.........................'
  ];

  /* Точки появления врагов в endless (клетки, по краям арены). */
  var ENDLESS_SPAWNS = [
    [2, 0], [12, 0], [22, 0],
    [2, 24], [12, 24], [22, 24],
    [0, 8], [0, 16],
    [24, 8], [24, 16]
  ];

  /* Клетки-стены вокруг орла в endless. */
  var ENDLESS_BASE_WALLS = [
    [11, 10], [13, 10],
    [11, 11], [12, 11], [13, 11],
    [8, 12], [9, 12], [11, 12], [13, 12], [15, 12], [16, 12],
    [11, 13], [12, 13], [13, 13],
    [11, 14], [13, 14]
  ];

  global.BC = global.BC || {};
  global.BC.LEVELS = LEVELS;
  global.BC.ENDLESS_MAP = ENDLESS_MAP;
  global.BC.ENDLESS_SPAWNS = ENDLESS_SPAWNS;
  global.BC.ENDLESS_BASE_WALLS = ENDLESS_BASE_WALLS;
  global.BC.MAX_STAGE = LEVELS.length;
})(window);
