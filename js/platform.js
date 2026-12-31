/* Лёгкий локальный адаптер (без внешних SDK и рекламы).
   Все сохранения хранятся локально в localStorage. */
(function (global) {
  'use strict';

  global.BC = global.BC || {};
  global.BC.platform = {
    init: function () { return Promise.resolve({ platform: false, lang: null }); },
    isPlatform: function () { return false; },
    isReady: function () { return true; },
    getState: function () { return 'local'; },
    gameReady: function () {},
    gameplayStart: function () {},
    gameplayStop: function () {},
    getData: function () { return Promise.resolve({}); },
    setData: function () { return Promise.resolve(); },
    onPause: function () {}
  };
})(window);
