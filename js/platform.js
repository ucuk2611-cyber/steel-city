/* Мост к платформе Яндекс Игр.
   Если SDK нет (локальное открытие файла, GitHub Pages, обычный сайт) — всё работает
   в «кастомном» режиме: прогресс только в localStorage, рекламы нет, звук глушится сам. */
(function (global) {
  'use strict';

  var ysdk = null;
  var player = null;
  var playerPromise = Promise.resolve(null);
  var ready = false;
  var state = 'idle'; // idle | loading | ready | failed
  var gameplay = false;
  var customUrl = '';

  var adListeners = { open: [], close: [] };
  var pauseListeners = [];

  function log() {
    if (global.console && console.info) {
      var args = Array.prototype.slice.call(arguments);
      args.unshift('[platform]');
      console.info.apply(console, args);
    }
  }

  function safe(fn) {
    try {
      return fn();
    } catch (e) {
      log('error', e && e.message);
      return null;
    }
  }

  function emitAd(kind, phase) {
    var list = adListeners[phase] || [];
    for (var i = 0; i < list.length; i++) {
      safe(function () {
        list[i](kind);
      });
    }
  }

  /**
   * Инициализация. Результат: { platform: boolean, lang: string|null }.
   * Никогда не бросает исключение и не висит: если SDK не отвечает за 5 секунд — играем без него.
   */
  function init(onError) {
    if (onError) adListeners.error = onError;
    if (!global.YaGames) {
      state = 'failed';
      log('SDK not found, custom mode');
      return Promise.resolve({ platform: false, lang: null });
    }

    var timer = null;
    var timeout = new Promise(function (resolve) {
      timer = global.setTimeout(function () {
        log('SDK init timeout');
        resolve(null);
      }, 5000);
    });

    var attempt = global.YaGames.init()
      .then(function (sdk) {
        ysdk = sdk;
        return sdk;
      })
      .catch(function (e) {
        log('YaGames.init failed', e && e.message);
        return null;
      });

    return Promise.race([attempt, timeout]).then(function (sdk) {
      if (timer) global.clearTimeout(timer);
      if (!sdk) {
        state = 'failed';
        return { platform: false, lang: null };
      }
      state = 'ready';

      playerPromise = Promise.resolve()
        .then(function () {
          return sdk.getPlayer();
        })
        .then(function (p) {
          player = p;
          return p;
        })
        .catch(function () {
          player = null;
          return null;
        });

      try {
        if (sdk.on) {
          sdk.on('game_api_pause', function () {
            for (var i = 0; i < pauseListeners.length; i++) {
              safe(function () {
                pauseListeners[i]();
              });
            }
          });
        }
      } catch (e) {
        log('on(game_api_pause) failed');
      }

      // Игрок мог начать бой, пока SDK ещё инициализировался.
      if (gameplay) {
        safe(function () {
          if (sdk.features && sdk.features.GameplayAPI && sdk.features.GameplayAPI.start) {
            sdk.features.GameplayAPI.start();
          }
        });
      }

      var lang = null;
      safe(function () {
        lang = sdk.environment && sdk.environment.i18n && sdk.environment.i18n.lang;
      });
      return { platform: true, lang: lang || null };
    });
  }

  function setCustomUrl(url) {
    customUrl = url || '';
  }

  function isPlatform() {
    return state === 'ready' && !!ysdk;
  }

  function isReady() {
    return ready;
  }

  /** Сообщаем платформе, что игра загрузилась, когда игрок может действовать. */
  function gameReady() {
    if (ready) return;
    ready = true;
    // Для локального сервера/разработки — небольшая подсказка в консоль.
    if (customUrl) log('custom save url:', customUrl);
    if (!ysdk) return;
    safe(function () {
      if (ysdk.features && ysdk.features.LoadingAPI && ysdk.features.LoadingAPI.ready) {
        ysdk.features.LoadingAPI.ready();
      }
    });
  }

  function gameplayStart() {
    if (gameplay) return;
    gameplay = true;
    if (!ysdk) return;
    safe(function () {
      if (ysdk.features && ysdk.features.GameplayAPI && ysdk.features.GameplayAPI.start) {
        ysdk.features.GameplayAPI.start();
      }
    });
  }

  function gameplayStop() {
    if (!gameplay) return;
    gameplay = false;
    if (!ysdk) return;
    safe(function () {
      if (ysdk.features && ysdk.features.GameplayAPI && ysdk.features.GameplayAPI.stop) {
        ysdk.features.GameplayAPI.stop();
      }
    });
  }

  function getData(keys) {
    return playerPromise.then(function (p) {
      if (!p) return {};
      return p.getData(keys);
    }).catch(function () {
      return {};
    });
  }

  function setData(obj) {
    return playerPromise.then(function (p) {
      if (!p) return undefined;
      return p.setData(obj, true);
    }).catch(function () {
      return undefined;
    });
  }

  function setLoading(on) {
    if (on) state = 'loading';
  }

  function getState() {
    return state;
  }

  function isAuthorized() {
    return !!(player && safe(function () {
      return player.isAuthorized();
    }));
  }

  /** Авторизация только по явному нажатию кнопки игроком. */
  function requestAuth() {
    log('auth requested (widget not configured)');
    return Promise.resolve(false);
  }

  function onAd(fn) {
    if (!fn) return;
    adListeners.open.push(fn.open);
    adListeners.close.push(fn.close);
  }

  function onPause(fn) {
    if (typeof fn === 'function') pauseListeners.push(fn);
  }

  function showFullscreenAdv(cb) {
    cb = cb || {};
    if (!ysdk) {
      // Без платформы считаем, что рекламы не было, и сразу продолжаем.
      if (cb.onClose) global.setTimeout(function () {
        cb.onClose(false);
      }, 0);
      return;
    }
    safe(function () {
      ysdk.adv.showFullscreenAdv({
        callbacks: {
          onOpen: function () {
            emitAd('fullscreen', 'open');
            if (cb.onOpen) cb.onOpen();
          },
          onClose: function (wasShown) {
            emitAd('fullscreen', 'close');
            if (cb.onClose) cb.onClose(wasShown);
          },
          onError: function (e) {
            if (cb.onError) cb.onError(e);
            if (cb.onClose) cb.onClose(false);
          }
        }
      });
    });
  }

  function showRewardedVideo(cb) {
    cb = cb || {};
    if (!ysdk && cb.onUnavailable) cb.onUnavailable();
    if (!ysdk) return;
    safe(function () {
      ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: function () {
            emitAd('rewarded', 'open');
            if (cb.onOpen) cb.onOpen();
          },
          onRewarded: function () {
            if (cb.onRewarded) cb.onRewarded();
          },
          onClose: function () {
            emitAd('rewarded', 'close');
            if (cb.onClose) cb.onClose();
          },
          onError: function (e) {
            if (adListeners.error) adListeners.error(e);
            if (cb.onError) cb.onError(e);
            // Некоторые версии SDK не вызывают onClose после ошибки —
            // возвращаем игру из рекламного состояния сами.
            if (cb.onClose) cb.onClose();
          }
        }
      });
    });
  }

  global.BC = global.BC || {};
  global.BC.platform = {
    init: init,
    isPlatform: isPlatform,
    isReady: isReady,
    getState: getState,
    gameReady: gameReady,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    getData: getData,
    setData: setData,
    setLoading: setLoading,
    isAuthorized: isAuthorized,
    requestAuth: requestAuth,
    onAd: onAd,
    onPause: onPause,
    showFullscreenAdv: showFullscreenAdv,
    showRewardedVideo: showRewardedVideo
  };
})(window);
