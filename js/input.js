/* Единый ввод: клавиатура (1P + 2P + macOS-фолбэки), геймпады (починена кнопка A в меню),
   свайповая сенсорная крестовина (pointermove) + 5 кнопок умений для телефонов. */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};

  var keysDown = {};
  var dirStacks = [[], []];
  var virtual = { dir: null, fire: false };
  var padState = [{ dir: null, fire: false }, { dir: null, fire: false }];
  var padPrev = [
    { dir: null, fire: false, start: false, back: false, abilities: [false, false, false, false, false] },
    { dir: null, fire: false, start: false, back: false, abilities: [false, false, false, false, false] }
  ];

  var H = null; // Handlers from game.js
  var draggingCanvas = false;
  var dragButton = 0;

  function dirForCode(code) {
    var wasd = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
    if (wasd[code]) return { p: 0, d: wasd[code] };
    var arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (arrows[code]) {
      return { p: H.isCoop() ? 1 : 0, d: arrows[code] };
    }
    return null;
  }

  function pushDir(p, d) {
    var a = dirStacks[p];
    var i = a.indexOf(d);
    if (i >= 0) a.splice(i, 1);
    a.push(d);
  }

  function removeDir(p, d) {
    var a = dirStacks[p];
    var i = a.indexOf(d);
    if (i >= 0) a.splice(i, 1);
  }

  function isDirHeld(p, d) {
    if (p === 0 && virtual.dir === d) return true;
    if (padState[p] && padState[p].dir === d) return true;
    for (var code in keysDown) {
      if (!keysDown[code]) continue;
      var m = dirForCode(code);
      if (m && m.p === p && m.d === d) return true;
    }
    return false;
  }

  function getPlayerDir(p) {
    if (p === 0 && virtual.dir) return virtual.dir;
    if (padState[p] && padState[p].dir) return padState[p].dir;
    var st = dirStacks[p];
    return st.length ? st[st.length - 1] : null;
  }

  function isFireDown(p) {
    if (p === 0 && virtual.fire) return true;
    if (padState[p] && padState[p].fire) return true;
    if (p === 0) return !!(keysDown.Space || keysDown.KeyJ);
    return !!(keysDown.AltRight || keysDown.ControlRight || keysDown.Numpad0 || keysDown.Slash);
  }

  function clearAll() {
    keysDown = {};
    dirStacks = [[], []];
    virtual.dir = null;
    virtual.fire = false;
    setDpadVisual(null, 0, 0, false);
  }

  // ---- Свайповый D-pad ----

  var dpadZone = null;
  var dpadKnob = null;
  var dpadPtr = null;

  function setDpadVisual(dir, dx, dy, active) {
    if (!dpadZone) return;
    dpadZone.classList.toggle('dragging', !!active);
    var dps = dpadZone.querySelectorAll('.dp[data-dir]');
    for (var i = 0; i < dps.length; i++) {
      dps[i].classList.toggle('active', dps[i].getAttribute('data-dir') === dir);
    }
    if (dpadKnob) {
      dpadKnob.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
    }
  }

  function updateDpadFromEvent(e) {
    var r = dpadZone.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var dx = e.clientX - cx;
    var dy = e.clientY - cy;
    var dist = Math.hypot(dx, dy);
    var maxR = r.width * 0.36;
    var clamped = dist > maxR ? maxR / dist : 1;
    var kx = dx * clamped;
    var ky = dy * clamped;

    var dir = null;
    if (dist > r.width * 0.1) {
      dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }

    var prev = virtual.dir;
    virtual.dir = dir;
    setDpadVisual(dir, kx, ky, true);

    if (dir && dir !== prev && H.isMenuMode()) {
      H.onMenuDir(dir);
    }
  }

  function bindDpad() {
    dpadZone = document.getElementById('dpadZone');
    dpadKnob = document.getElementById('dpadKnob');
    if (!dpadZone) return;

    dpadZone.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      H.unlockAudio();
      dpadPtr = e.pointerId;
      if (dpadZone.setPointerCapture) {
        try { dpadZone.setPointerCapture(e.pointerId); } catch (err) {}
      }
      updateDpadFromEvent(e);
    });

    dpadZone.addEventListener('pointermove', function (e) {
      if (dpadPtr !== e.pointerId) return;
      e.preventDefault();
      updateDpadFromEvent(e);
    });

    function release(e) {
      if (dpadPtr !== e.pointerId) return;
      dpadPtr = null;
      virtual.dir = null;
      setDpadVisual(null, 0, 0, false);
    }
    dpadZone.addEventListener('pointerup', release);
    dpadZone.addEventListener('pointercancel', release);
    dpadZone.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ---- Геймпады ----

  function pollGamepads() {
    if (!navigator.getGamepads) return;
    var pads;
    try { pads = navigator.getGamepads(); } catch (e) { return; }
    if (!pads) return;

    var mode = H.getMode();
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

        cur.fire = !!((b[0] && b[0].pressed) || (b[2] && b[2].pressed) || (b[7] && b[7].value > 0.5));
        cur.start = !!(b[9] && b[9].pressed);
        cur.back = !!(b[1] && b[1].pressed);
        // Безопасная раскладка умений: Y=щит, LB=база, RB=стоп-время, LT=авиаудар, B=союзник
        cur.abilities = [
          !!(b[3] && b[3].pressed),
          !!(b[4] && b[4].pressed),
          !!(b[5] && b[5].pressed),
          !!(b[6] && b[6].pressed),
          !!cur.back
        ];
      }

      var prev = padPrev[pi];
      if (H.isMenuMode()) {
        if (pi === 0) {
          if (cur.dir && cur.dir !== prev.dir) H.onMenuDir(cur.dir);
          // Кнопка A (fire) ИЛИ Start подтверждает выбор!
          if ((cur.fire && !prev.fire) || (cur.start && !prev.start)) H.onMenuActivate();
          if (cur.back && !prev.back) H.onMenuBack();
        }
      } else if (mode === 'perk') {
        if (pi === 0) {
          if (cur.dir && cur.dir !== prev.dir) H.onPerkDir(cur.dir);
          if ((cur.fire && !prev.fire) || (cur.start && !prev.start)) H.onPerkConfirm();
        }
      } else if (mode === 'play') {
        if (cur.start && !prev.start) H.onTogglePause();
        for (var ai = 0; ai < 5; ai++) {
          if (cur.abilities[ai] && !prev.abilities[ai]) H.onAbilityIndex(ai);
        }
      } else if (mode === 'pause') {
        if ((cur.start && !prev.start) || (cur.back && !prev.back)) H.onTogglePause();
      } else if (mode === 'clear' || mode === 'gameover' || mode === 'victory') {
        if ((cur.start && !prev.start) || (cur.fire && !prev.fire)) H.onPrimary();
      }

      padState[pi].dir = cur.dir;
      padState[pi].fire = cur.fire;
      padPrev[pi] = cur;
    }
  }

  // ---- Синхронизация HTML-кнопок умений для телефонов ----

  function syncTouchSkills(inventory, activeMap) {
    var btns = document.querySelectorAll('.skill-btn[data-skill]');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-skill');
      var cnt = inventory[id] || 0;
      var live = !!activeMap[id];
      btns[i].classList.toggle('ready', cnt > 0);
      btns[i].classList.toggle('live', live);
      var cEl = btns[i].querySelector('.sk-cnt');
      if (cEl) cEl.textContent = String(cnt);
    }
  }

  function init(canvas, handlers) {
    H = handlers;

    window.addEventListener('keydown', function (e) {
      // Если открыто модальное окно ввода кода карты — не перехватываем клавиши!
      if (document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT')) {
        if (e.code === 'Escape') H.onCloseModal();
        return;
      }

      var code = e.code;
      if (
        code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
        code === 'Space' || code === 'Enter' || code === 'Tab' || code === 'AltRight'
      ) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keysDown[code] = true;
      H.unlockAudio();

      if (code === 'KeyM' && H.getMode() !== 'editor') { H.onToggleMusic(); return; }
      if (code === 'KeyN') { H.onToggleSfx(); return; }
      if (code === 'KeyF') { H.onToggleFullscreen(); return; }

      var mode = H.getMode();
      if (H.isMenuMode()) { H.onMenuKey(code); return; }
      if (mode === 'editor') { H.onEditorKey(code); return; }
      if (mode === 'perk') { H.onPerkKey(code); return; }

      if (code === 'KeyP' || code === 'Escape') {
        if (mode === 'play' || mode === 'pause') H.onTogglePause();
        return;
      }
      if (mode === 'pause') {
        if (code === 'KeyQ') { H.onGoMenu(); return; }
        if (code === 'KeyR') { H.onRestart(); return; }
        if (code === 'Enter' || code === 'Space') H.onTogglePause();
        return;
      }
      if (mode === 'clear' || mode === 'gameover' || mode === 'victory') {
        if (code === 'Enter' || code === 'Space') H.onPrimary();
        if (mode === 'gameover' && code === 'KeyR') H.onRestart();
        return;
      }
      if (mode !== 'play') return;

      if (code.length === 6 && code.indexOf('Digit') === 0) {
        var d = parseInt(code.charAt(5), 10);
        if (d >= 1 && d <= 5) { H.onAbilityIndex(d - 1); return; }
        if (d === 0) { H.onAbilityIndex(4); return; }
        if (d >= 6 && d <= 9) { H.onAbilityIndex(d - 6); return; }
      }

      var m = dirForCode(code);
      if (m) pushDir(m.p, m.d);
    });

    window.addEventListener('keyup', function (e) {
      var code = e.code;
      if (code === 'AltRight') e.preventDefault();
      keysDown[code] = false;
      var m = dirForCode(code);
      if (m && !isDirHeld(m.p, m.d)) removeDir(m.p, m.d);
    });

    window.addEventListener('blur', function () {
      clearAll();
      H.onBlur();
    });
    window.addEventListener('focus', function () { H.onFocus(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { clearAll(); H.onBlur(); }
      else H.onFocus();
    });

    // Канвас: клики + рисование перетаскиванием в редакторе карт
    function pt(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height)
      };
    }

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      H.unlockAudio();
      draggingCanvas = true;
      dragButton = e.button;
      var p = pt(e);
      H.onCanvasDown(p.x, p.y, e.button);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!draggingCanvas) return;
      if (H.getMode() !== 'editor') return;
      var p = pt(e);
      H.onCanvasDrag(p.x, p.y, dragButton);
    });
    window.addEventListener('pointerup', function () { draggingCanvas = false; });

    // Свайповый D-pad
    bindDpad();

    // Кнопка FIRE
    var fireBtn = document.querySelector('[data-key="fire"]');
    if (fireBtn) {
      fireBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        H.unlockAudio();
        fireBtn.classList.add('active');
        if (H.isMenuMode()) { H.onMenuActivate(); return; }
        virtual.fire = true;
      });
      var fireUp = function () {
        fireBtn.classList.remove('active');
        virtual.fire = false;
      };
      fireBtn.addEventListener('pointerup', fireUp);
      fireBtn.addEventListener('pointercancel', fireUp);
      fireBtn.addEventListener('pointerleave', fireUp);
      fireBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    // Кнопка START / PAUSE
    var startBtn = document.getElementById('btnTouchStart');
    if (startBtn) {
      startBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        H.unlockAudio();
        H.onPrimary();
      });
    }

    // Кнопки 5 умений на телефоне
    var skillBtns = document.querySelectorAll('.skill-btn[data-skill]');
    for (var s = 0; s < skillBtns.length; s++) {
      (function (btn) {
        var id = btn.getAttribute('data-skill');
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          H.unlockAudio();
          H.onAbilityId(id);
        });
      })(skillBtns[s]);
    }

    // Верхняя панель инструментов
    var bindClick = function (id, fn) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    bindClick('btnMusic', H.onToggleMusic);
    bindClick('btnSfx', H.onToggleSfx);
    bindClick('btnFull', H.onToggleFullscreen);
    bindClick('btnTouchFull', H.onToggleFullscreen);
    bindClick('btnTouch', H.onToggleTouch);
  }

  BC.input = {
    init: init,
    pollGamepads: pollGamepads,
    getPlayerDir: getPlayerDir,
    isFireDown: isFireDown,
    clearAll: clearAll,
    syncTouchSkills: syncTouchSkills
  };
})(window);
