/* Отрисовка всего UI, мира, 50-уровневого меню по главам, магазина прокачки (6 улучшений),
   HUD с мини-картой Endless и таймерами баффов, разбора этапа P1/P2, выбора перков и редактора карт. */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};
  var drawText = BC.font.draw;
  var G = BC.gfx;

  // ---- Анимированный фон меню ----
  var titleStars = [];
  var menuAct = { embers: [], sparks: [], tracers: [], flash: 0 };
  var menuTank = null;
  var menuTankTimer = 1.0;
  var menuScroll = 0;
  var skyline = null;

  function pad(n, len) {
    var s = String(Math.max(0, Math.floor(n)));
    while (s.length < len) s = '0' + s;
    return s;
  }

  function initBackdrop(CW, CH) {
    titleStars = [];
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
    for (var e = 0; e < 18; e++) {
      menuAct.embers.push({
        x: Math.random() * CW,
        y: CH * (0.35 + Math.random() * 0.65),
        vy: -4 - Math.random() * 12,
        vx: (Math.random() - 0.5) * 8,
        life: 1 + Math.random() * 3,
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
    skyline = makeSkyline(CW, CH);
  }

  function makeSkyline(CW, CH) {
    var bands = [{ color: '#070c13', h: 0.16 }, { color: '#0a1119', h: 0.24 }];
    for (var b = 0; b < bands.length; b++) {
      var total = CW * 2;
      var list = [];
      var x = 0;
      while (x < total) {
        var w = 8 + Math.floor(Math.random() * 20);
        var h = Math.floor(bands[b].h * CH * (0.4 + Math.random() * 0.9));
        list.push({ x: x, w: w, h: h });
        x += w + 2 + Math.floor(Math.random() * 5);
      }
      bands[b].total = total;
      bands[b].list = list;
    }
    return bands;
  }

  function startMenuTank(CW, CH) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var kinds = ['player_3', 'player_2', 'basic', 'fast', 'sniper', 'heavy'];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var useBack = Math.random() < 0.35;
    var yBase = useBack ? CH - 30 : CH - 12;
    var scale = useBack ? 1 : 2;
    menuTank = {
      kind: kind,
      dir: dir,
      x: dir > 0 ? -34 : CW + 34,
      y: yBase - 16 * scale,
      scale: scale,
      speed: useBack ? 20 + Math.random() * 12 : 34 + Math.random() * 20,
      dist: 0,
      phase: 0,
      fire: 0.6 + Math.random() * 0.9,
      recoil: 0,
      lane: useBack ? 0 : 1,
      tilt: (Math.random() - 0.5) * 0.05
    };
  }

  function fireMenuTank(tk) {
    tk.recoil = 1;
    var muzzleX = tk.x + tk.dir * 8 * tk.scale;
    var muzzleY = tk.y + 8 * tk.scale;
    menuAct.tracers.push({
      x: muzzleX, y: muzzleY,
      vx: tk.dir * (115 + Math.random() * 35),
      life: 1.6,
      color: tk.kind.indexOf('player') === 0 ? '#ffe27a' : '#ffb23f',
      scale: tk.scale
    });
    menuAct.flash = 1;
    for (var i = 0; i < 7; i++) {
      menuAct.sparks.push({
        x: muzzleX, y: muzzleY,
        vx: tk.dir * (20 + Math.random() * 70),
        vy: (Math.random() - 0.5) * 70,
        life: 0.25 + Math.random() * 0.3,
        color: i % 2 ? '#ffd23f' : '#ff8a3d'
      });
    }
  }

  function updateMenuBackdrop(dt, CW, CH, time) {
    if (!titleStars.length) initBackdrop(CW, CH);
    var i;
    for (i = 0; i < titleStars.length; i++) {
      var s = titleStars[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -4) { s.x = CW + 4; s.y = Math.random() * CH; }
      if (s.y > CH + 4) { s.y = -4; s.x = Math.random() * CW; }
      if (s.vy > 0 && s.y > CH * 0.62) s.vy = -s.vy;
      if (s.vy < 0 && s.y < CH * 0.15) s.vy = -s.vy;
    }
    for (i = 0; i < menuAct.embers.length; i++) {
      var em = menuAct.embers[i];
      em.x += em.vx * dt + Math.sin(time * 2 + i) * 4 * dt;
      em.y += em.vy * dt;
      em.life -= dt;
      if (em.life <= 0 || em.y < 4) { em.x = Math.random() * CW; em.y = CH - 2; em.life = 2 + Math.random() * 3; }
    }
    for (i = menuAct.sparks.length - 1; i >= 0; i--) {
      var sp = menuAct.sparks[i];
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 60 * dt; sp.life -= dt;
      if (sp.life <= 0) menuAct.sparks.splice(i, 1);
    }
    for (i = menuAct.tracers.length - 1; i >= 0; i--) {
      var tr = menuAct.tracers[i];
      tr.x += tr.vx * dt; tr.life -= dt;
      if (tr.life <= 0 || tr.x < -20 || tr.x > CW + 20) menuAct.tracers.splice(i, 1);
    }
    if (menuAct.flash > 0) menuAct.flash = Math.max(0, menuAct.flash - dt * 5);
    menuScroll += dt;

    if (menuTank) {
      var tk = menuTank;
      tk.x += tk.dir * tk.speed * dt;
      tk.dist += tk.speed * dt;
      tk.phase = Math.floor(tk.dist / 3) % 2;
      tk.recoil = Math.max(0, tk.recoil - dt * 6);
      tk.fire -= dt;
      if (tk.fire <= 0 && tk.x > -20 && tk.x < CW + 20) {
        fireMenuTank(tk);
        tk.fire = 1.05 + Math.random() * 1.4;
      }
      if ((tk.dir > 0 && tk.x > CW + 34) || (tk.dir < 0 && tk.x < -34)) {
        menuTank = null;
        menuTankTimer = 0.9 + Math.random() * 1.6;
      }
    } else {
      menuTankTimer -= dt;
      if (menuTankTimer <= 0) startMenuTank(CW, CH);
    }
  }

  function drawSkyline(ctx, CW, CH, index, parallax, tone) {
    if (!skyline) skyline = makeSkyline(CW, CH);
    var band = skyline[index];
    var shift = (menuScroll * parallax * 6) % band.total;
    var baseY = CH - (index === 0 ? 34 : 10);
    ctx.fillStyle = band.color;
    for (var i = 0; i < band.list.length; i++) {
      var b = band.list[i];
      var x = b.x - shift;
      if (x + b.w < 0 || x > CW) continue;
      ctx.fillRect(Math.round(x), baseY - b.h, b.w, b.h);
    }
    if (index === 1) {
      ctx.fillStyle = 'rgba(90, 209, 255, 0.07)';
      ctx.fillRect(0, baseY - 1, CW, 1);
    }
    if (tone === 1 && menuAct.flash > 0) {
      ctx.fillStyle = 'rgba(255, 178, 63, ' + (menuAct.flash * 0.05) + ')';
      ctx.fillRect(0, baseY - 30, CW, 32);
    }
  }

  function drawMenuTank(ctx, tk) {
    var set = G.sprites[tk.kind] || G.sprites.player;
    if (!set || !set[tk.phase]) return;
    var w = 16 * tk.scale;
    var h = 16 * tk.scale;
    var bob = Math.sin(tk.dist * 0.55) * (tk.scale > 1 ? 1 : 0.4);
    var recoil = tk.recoil * 1.5;
    var drawX = Math.round(tk.x - w / 2) - tk.dir * Math.round(recoil);
    var drawY = Math.round(tk.y + bob);

    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.fillRect(drawX + 2 * tk.scale, drawY + h - 2, w - 4 * tk.scale, 2);
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.globalAlpha = tk.lane === 1 ? 0.68 : 0.85;
    ctx.translate(drawX + w / 2, drawY + h / 2);
    ctx.rotate((tk.dir > 0 ? Math.PI / 2 : -Math.PI / 2) + tk.tilt);
    ctx.drawImage(set[tk.phase], -w / 2, -h / 2, w, h);
    ctx.restore();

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

  function drawMenuBackground(ctx, S) {
    var CW = S.CW, CH = S.CH, time = S.time;
    var g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#0a1626');
    g.addColorStop(0.55, '#060a11');
    g.addColorStop(1, '#0a0d13');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);

    if (!titleStars.length) initBackdrop(CW, CH);
    drawSkyline(ctx, CW, CH, 0, 0.35, 0);
    drawSkyline(ctx, CW, CH, 1, 1.0, 1);

    var i;
    for (i = 0; i < titleStars.length; i++) {
      var s = titleStars[i];
      var tw = 0.55 + 0.45 * Math.sin(time * s.twSpeed + s.tw);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = s.warm ? '#ffd98a' : s.layer === 2 ? '#bfe8ff' : '#cfd8e4';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    for (i = 0; i < menuAct.embers.length; i++) {
      var em = menuAct.embers[i];
      ctx.globalAlpha = Math.min(1, Math.max(0, em.life) / 2.2) * 0.75;
      ctx.fillStyle = em.hue;
      ctx.fillRect(Math.round(em.x), Math.round(em.y), em.size, em.size);
    }
    ctx.globalAlpha = 1;

    if (menuTank && menuTank.lane === 0) drawMenuTank(ctx, menuTank);
    for (i = 0; i < menuAct.tracers.length; i++) {
      var tr = menuAct.tracers[i];
      var trail = tr.vx > 0 ? -1 : 1;
      ctx.globalAlpha = Math.min(1, tr.life * 2);
      ctx.fillStyle = tr.color;
      ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 3 * tr.scale, tr.scale);
      ctx.globalAlpha *= 0.45;
      ctx.fillRect(Math.round(tr.x + trail * 4 * tr.scale), Math.round(tr.y), 3 * tr.scale, tr.scale);
    }
    for (i = 0; i < menuAct.sparks.length; i++) {
      var sp = menuAct.sparks[i];
      ctx.globalAlpha = Math.min(1, sp.life * 4);
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, CH - 8, CW, 8);
    if (menuTank && menuTank.lane === 1) drawMenuTank(ctx, menuTank);
  }

  function drawButton(ctx, S, label, x, y, w, h, action, primary) {
    ctx.fillStyle = primary ? '#263445' : '#111a26';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = primary ? '#ffd23f' : '#3a4b61';
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
    drawText(ctx, label, x + w / 2, y + Math.round((h - 7) / 2), primary ? '#ffd23f' : '#c9d4e4', 1, { align: 'center' });
    S.hitRegions.push({ x: x, y: y, w: w, h: h, action: action });
  }

  function drawLangFlags(ctx, S) {
    var x = S.CW - 46;
    drawFlagBtn(ctx, S, 'ru', x, 6, S.lang === 'ru');
    drawFlagBtn(ctx, S, 'en', x + 22, 6, S.lang === 'en');
  }

  function drawFlagBtn(ctx, S, code, x, y, selected) {
    var w = 16, h = 10;
    ctx.fillStyle = selected ? '#ffd23f' : '#33415a';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    if (code === 'ru') {
      ctx.fillStyle = '#f2f4f8'; ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = '#2f5fbf'; ctx.fillRect(x, y + 4, w, 3);
      ctx.fillStyle = '#cf3b3b'; ctx.fillRect(x, y + 7, w, 3);
    } else {
      ctx.fillStyle = '#2b4f9e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f2f4f8';
      ctx.fillRect(x + 6, y, 4, h); ctx.fillRect(x, y + 3, w, 4);
      ctx.fillStyle = '#cf3b3b';
      ctx.fillRect(x + 7, y, 2, h); ctx.fillRect(x, y + 4, w, 2);
    }
    S.hitRegions.push({ x: x - 2, y: y - 2, w: w + 4, h: h + 4, action: function () { S.actions.setLanguage(code); } });
  }

  function drawLock(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y, 5, 2);
    ctx.fillRect(x, y + 2, 1, 3);
    ctx.fillRect(x + 8, y + 2, 1, 3);
    ctx.fillRect(x + 1, y + 4, 7, 1);
    ctx.fillRect(x, y + 5, 9, 6);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(x + 4, y + 7, 1, 2);
  }

  // ---- Главное меню ----

  function drawTitle(ctx, S) {
    drawMenuBackground(ctx, S);
    var cx = S.CW / 2;
    var items = S.titleItems;

    drawText(ctx, 'STEEL', cx, 16, '#ffd23f', 4, { align: 'center', shadow: '#4a2c00' });
    drawText(ctx, 'CITY', cx, 48, '#eef4ff', 4, { align: 'center', shadow: '#16324e' });
    drawText(ctx, S.t('titleSub'), cx, 82, '#5ad1ff', 1, { align: 'center' });

    ctx.fillStyle = '#223148'; ctx.fillRect(cx - 80, 94, 160, 1);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 18, 95, 36, 1);

    for (var i = 0; i < items.length; i++) {
      var y = 106 + i * 22;
      var sel = i === S.menuIndex;
      if (sel) {
        ctx.fillStyle = 'rgba(255, 210, 63, 0.14)';
        ctx.fillRect(cx - 108, y - 3, 216, 19);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(cx - 108, y - 3, 3, 19);
      }
      drawText(ctx, items[i].label, cx, y, sel ? '#ffd23f' : '#c9d4e4', 2, { align: 'center' });
      if (items[i].id === 'players') {
        drawText(ctx, '<', cx - 114, y + 3, sel ? '#93a3ba' : '#42506a', 1, { align: 'center' });
        drawText(ctx, '>', cx + 114, y + 3, sel ? '#93a3ba' : '#42506a', 1, { align: 'center' });
      }
      S.hitRegions.push((function (idx) {
        return { x: cx - 110, y: y - 4, w: 220, h: 20, action: function () { S.actions.menuPick(idx); } };
      })(i));
    }

    var by = 252;
    G.drawCoin(ctx, 18, by);
    drawText(ctx, String(S.profile.coins), 32, by + 1, '#ffd23f', 1);
    drawText(ctx, S.t('hi') + ' ' + pad(S.profile.bestScore, 6), S.CW - 18, by + 2, '#93a3ba', 1, { align: 'right' });
    drawText(ctx, S.t('endlessBest') + ' W' + S.profile.endlessBestWave + ' ' + pad(S.profile.endlessBest, 6), cx, by + 2, '#5c6a7d', 1, { align: 'center' });

    drawText(ctx, S.t('menuHint'), cx, 280, '#5c6a7d', 1, { align: 'center' });
    drawText(ctx, S.t('inspired'), cx, 298, '#3f4b5e', 1, { align: 'center' });

    // Индикатор подключённых геймпадов (1 и 2) в левом верхнем углу меню (клик меняет местами P1/P2)
    var pads = S.pads || [false, false];
    if (pads[0] || pads[1]) {
      var bx = 10, by2 = 6;
      for (var pi = 0; pi < 2; pi++) {
        var on = pads[pi];
        ctx.fillStyle = on ? (pi === 0 ? '#2b2410' : '#0f2b19') : '#0b0f16';
        ctx.fillRect(bx + pi * 36, by2, 33, 12);
        ctx.fillStyle = on ? (pi === 0 ? '#ffe02e' : '#2ee86c') : '#293446';
        ctx.fillRect(bx + pi * 36, by2, 33, 1);
        ctx.fillRect(bx + pi * 36, by2 + 11, 33, 1);
        ctx.fillRect(bx + pi * 36, by2, 1, 12);
        ctx.fillRect(bx + pi * 36 + 32, by2, 1, 12);
        drawText(ctx, S.t('padTag') + (pi + 1), bx + pi * 36 + 17, by2 + 3, on ? (pi === 0 ? '#ffe02e' : '#2ee86c') : '#46546a', 1, { align: 'center' });
      }
      if (pads[0] && pads[1]) {
        S.hitRegions.push({ x: bx, y: by2, w: 69, h: 12, action: S.actions.swapPads });
      }
    }

    if (S.toast) {
      drawText(ctx, S.toast.text, cx, 268, S.toast.color || '#8ce06a', 1, { align: 'center', shadow: '#000' });
    }
    drawLangFlags(ctx, S);
  }

  // ---- Выбор уровня: 5 глав × 10 уровней = 50 уровней ----

  function drawLevelSelect(ctx, S) {
    drawMenuBackground(ctx, S);
    var cx = S.CW / 2;
    var ch = S.levelChapter; // 0..4
    var chapObj = BC.CHAPTERS[ch];

    drawText(ctx, S.t('levelSelect'), cx, 10, '#e8edf6', 2, { align: 'center' });
    drawButton(ctx, S, S.t('back'), 12, 10, 48, 16, S.actions.menuBack, false);
    drawLangFlags(ctx, S);

    // 5 вкладок глав
    var tabW = 76;
    var tabGap = 6;
    var tabStart = Math.round((S.CW - (tabW * 5 + tabGap * 4)) / 2);
    for (var c = 0; c < 5; c++) {
      var tx = tabStart + c * (tabW + tabGap);
      var ty = 34;
      var active = c === ch;
      var col = BC.CHAPTERS[c].color;
      ctx.fillStyle = active ? '#1b283a' : '#0c131f';
      ctx.fillRect(tx, ty, tabW, 18);
      ctx.fillStyle = active ? col : '#2c3a4e';
      ctx.fillRect(tx, ty, tabW, 1);
      ctx.fillRect(tx, ty + 17, tabW, 1);
      ctx.fillRect(tx, ty, 1, 18);
      ctx.fillRect(tx + tabW - 1, ty, 1, 18);
      if (active) {
        ctx.fillStyle = col;
        ctx.fillRect(tx, ty + 15, tabW, 2);
      }
      var rangeTxt = (c * 10 + 1) + '-' + ((c + 1) * 10);
      drawText(ctx, S.t('chShort') + (c + 1) + ' ' + rangeTxt, tx + tabW / 2, ty + 5, active ? col : '#7d8da3', 1, { align: 'center' });
      S.hitRegions.push((function (ci) {
        return { x: tx, y: ty, w: tabW, h: 18, action: function () { S.actions.setChapter(ci); } };
      })(c));
    }

    // Название выбранной главы
    drawText(ctx, S.t(chapObj.nameKey), cx, 58, chapObj.color, 1, { align: 'center' });

    // Сетка 5×2 уровней текущей главы
    var tileW = 74;
    var tileH = 66;
    var gap = 8;
    var startX = Math.round((S.CW - (tileW * 5 + gap * 4)) / 2);
    var startY = 74;

    for (var i = 0; i < 10; i++) {
      var globalIdx = ch * 10 + i;
      var stNum = globalIdx + 1;
      var colIdx = i % 5;
      var rowIdx = Math.floor(i / 5);
      var x = startX + colIdx * (tileW + gap);
      var y = startY + rowIdx * (tileH + gap);
      var locked = stNum > S.profile.unlocked;
      var selected = globalIdx === S.levelIndex;
      var stars = S.profile.completed[stNum] || 0;
      var lvl = BC.LEVELS[globalIdx];
      var isBoss = lvl && lvl.enemies.indexOf('B') >= 0;
      var isMini = lvl && lvl.enemies.indexOf('M') >= 0;

      ctx.fillStyle = locked ? '#0b0f16' : selected ? '#1b283b' : '#101724';
      ctx.fillRect(x, y, tileW, tileH);

      ctx.fillStyle = locked ? '#252f3d' : selected ? '#ffd23f' : isBoss ? '#a83b3b' : '#34465e';
      ctx.fillRect(x, y, tileW, 1); ctx.fillRect(x, y + tileH - 1, tileW, 1);
      ctx.fillRect(x, y, 1, tileH); ctx.fillRect(x + tileW - 1, y, 1, tileH);
      if (selected && !locked) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x + 1, y + 1, tileW - 2, 1);
        ctx.fillRect(x + 1, y + tileH - 2, tileW - 2, 1);
      }

      drawText(ctx, String(stNum), x + tileW / 2, y + 20, locked ? '#2c3748' : selected ? '#ffd23f' : '#d5dfed', 3, { align: 'center' });

      if (isBoss) {
        drawText(ctx, S.t('bossTag'), x + tileW / 2, y + 5, locked ? '#4a2a2a' : '#ff6a5a', 1, { align: 'center' });
      } else if (isMini) {
        drawText(ctx, S.t('miniTag'), x + tileW / 2, y + 5, locked ? '#3e3547' : '#ffb84d', 1, { align: 'center' });
      }

      if (locked) {
        drawLock(ctx, x + tileW / 2 - 4, y + 48, '#414e60');
      } else {
        for (var st = 0; st < 3; st++) {
          G.drawStar(ctx, x + tileW / 2 - 9 + st * 7, y + 51, st < stars ? '#ffd23f' : '#263142');
        }
      }

      S.hitRegions.push((function (idx) {
        return { x: x, y: y, w: tileW, h: tileH, action: function () { S.actions.pickLevel(idx); } };
      })(globalIdx));
    }

    var selLvl = BC.LEVELS[S.levelIndex];
    drawText(ctx, '#' + (S.levelIndex + 1) + ' ' + S.levelName(selLvl), cx, 224, '#5ad1ff', 1, { align: 'center' });
    if (selLvl && selLvl.bossName) {
      var bn = S.lang === 'ru' && selLvl.bossNameRu ? selLvl.bossNameRu : selLvl.bossName;
      drawText(ctx, S.t('bossTag') + ': ' + bn, cx, 238, '#ff6a5a', 1, { align: 'center' });
    }
    if (S.levelIndex + 1 > S.profile.unlocked) {
      drawText(ctx, S.t('locked'), cx, 256, '#ff7a6a', 1, { align: 'center' });
    } else {
      drawText(ctx, S.t('enterStart'), cx, 256, '#ffd23f', 1, { align: 'center' });
    }
    drawText(ctx, S.t('levelHint'), cx, 294, '#5c6a7d', 1, { align: 'center' });
  }

  // ---- Прокачка (6 апгрейдов в 2 колонки × 3 ряда) ----

  function drawUpgradeMenu(ctx, S) {
    drawMenuBackground(ctx, S);
    var cx = S.CW / 2;
    drawText(ctx, S.t('upgrades'), cx, 10, '#e8edf6', 2, { align: 'center' });
    drawButton(ctx, S, S.t('back'), 12, 10, 48, 16, S.actions.menuBack, false);
    drawLangFlags(ctx, S);

    G.drawCoin(ctx, cx - 28, 30);
    drawText(ctx, String(S.profile.coins), cx - 14, 31, '#ffd23f', 1);

    var defs = BC.profile.DEFS;
    var cw = 198, ch = 66, gx = 10, gy = 8;
    var sx = Math.round((S.CW - (cw * 2 + gx)) / 2);
    var sy = 48;

    for (var i = 0; i < defs.length; i++) {
      var def = defs[i];
      var col = i % 2;
      var row = Math.floor(i / 2);
      var x = sx + col * (cw + gx);
      var y = sy + row * (ch + gy);
      var lvl = S.profile.upgrades[def.key] || 0;
      var max = def.costs.length;
      var cost = BC.profile.upgradeCost(i);
      var sel = i === S.upgradeIndex;

      ctx.fillStyle = sel ? '#182536' : '#0c121c';
      ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = sel ? '#ffd23f' : '#2c3a4e';
      ctx.fillRect(x, y, cw, 1); ctx.fillRect(x, y + ch - 1, cw, 1);
      ctx.fillRect(x, y, 1, ch); ctx.fillRect(x + cw - 1, y, 1, ch);
      if (sel) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x, y, 2, ch); }

      G.drawPowerup(ctx, def.icon, x + 7, y + 8, null);
      drawText(ctx, S.t('u_' + def.key + '_name'), x + 28, y + 7, sel ? '#ffd23f' : '#e8edf6', 1);

      // Описание с мягким переносом по длине (<= 27 символов)
      var desc = S.t('u_' + def.key + '_desc');
      if (desc.length > 27) {
        var cut = desc.lastIndexOf(' ', 27);
        if (cut < 10) cut = 27;
        drawText(ctx, desc.slice(0, cut), x + 28, y + 20, '#8d9eb5', 1);
        drawText(ctx, desc.slice(cut + 1), x + 28, y + 30, '#8d9eb5', 1);
      } else {
        drawText(ctx, desc, x + 28, y + 22, '#8d9eb5', 1);
      }

      // Пипсы уровня
      for (var k = 0; k < max; k++) {
        ctx.fillStyle = k < lvl ? '#8ce06a' : '#26303f';
        ctx.fillRect(x + 8 + k * 14, y + 48, 10, 7);
      }

      var costText = cost == null ? S.t('max') : S.t('buy') + ' ' + cost;
      var costColor = cost == null ? '#8ce06a' : (S.profile.coins >= cost ? '#ffd23f' : '#ff7a6a');
      drawText(ctx, costText, x + cw - 8, y + 48, costColor, 1, { align: 'right' });

      S.hitRegions.push((function (idx) {
        return { x: x, y: y, w: cw, h: ch, action: function () { S.actions.buyUpgrade(idx); } };
      })(i));
    }

    drawText(ctx, S.t('upgradeHint'), cx, 276, '#5c6a7d', 1, { align: 'center' });
    drawText(ctx, S.t('coinRule'), cx, 294, '#3f4b5e', 1, { align: 'center' });
  }

  // ---- Встроенный редактор карт 15×15 ----

  function drawEditor(ctx, S) {
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, S.CW, S.CH);

    var ed = S.editor;
    drawText(ctx, S.t('ed_title'), 12, 10, '#ffd23f', 1);
    drawButton(ctx, S, S.t('back'), S.CW - 58, 6, 48, 16, S.actions.menuBack, false);

    // Поле 15x15 (x=12, y=28, 240x240)
    var gx0 = 12, gy0 = 28;
    ctx.fillStyle = '#05080e';
    ctx.fillRect(gx0, gy0, 240, 240);

    for (var y = 0; y < 15; y++) {
      for (var x = 0; x < 15; x++) {
        var ch = ed.grid[y][x];
        var px = gx0 + x * 16;
        var py = gy0 + y * 16;
        if (ch === 'b') G.drawBrick(ctx, px, py, 15, 'city');
        else if (ch === 's') G.drawSteel(ctx, px, py);
        else if (ch === 'T') G.drawTitan(ctx, px, py);
        else if (ch === 'w') G.drawWater(ctx, px, py, S.time);
        else if (ch === 't') G.drawTree(ctx, px, py, x, y, 'city');
        else if (ch === 'i') G.drawIce(ctx, px, py);
        else if (ch === 'x') G.drawBarrel(ctx, px, py, S.time);
        else if (ch === 'E') G.drawEagle(ctx, px, py, false);
        else if (ch === 'S') G.drawSpawnPad(ctx, px, py, S.time, false);
      }
    }

    // Сетка
    ctx.fillStyle = 'rgba(130, 180, 240, 0.12)';
    for (var n = 0; n <= 15; n++) {
      ctx.fillRect(gx0 + n * 16, gy0, 1, 240);
      ctx.fillRect(gx0, gy0 + n * 16, 240, 1);
    }
    // Подсветка защищённой зоны орла и игроков
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.5)';
    ctx.strokeRect(gx0 + 5 * 16 + 0.5, gy0 + 13 * 16 + 0.5, 5 * 16 - 1, 2 * 16 - 1);

    // Правая панель инструментов (x = 262..422)
    var px0 = 262;
    var brushes = [
      { ch: '.', k: 'tl_empty' },
      { ch: 'b', k: 'tl_brick' },
      { ch: 's', k: 'tl_steel' },
      { ch: 'T', k: 'tl_titan' },
      { ch: 'w', k: 'tl_water' },
      { ch: 't', k: 'tl_tree' },
      { ch: 'i', k: 'tl_ice' },
      { ch: 'x', k: 'tl_barrel' },
      { ch: 'S', k: 'tl_spawn' }
    ];

    for (var bi = 0; bi < brushes.length; bi++) {
      var bc = bi % 3;
      var br = Math.floor(bi / 3);
      var bx = px0 + bc * 54;
      var by = 28 + br * 34;
      var bSel = ed.brush === brushes[bi].ch;
      ctx.fillStyle = bSel ? '#213148' : '#0f1724';
      ctx.fillRect(bx, by, 50, 30);
      ctx.fillStyle = bSel ? '#ffd23f' : '#2e3e54';
      ctx.fillRect(bx, by, 50, 1); ctx.fillRect(bx, by + 29, 50, 1);
      ctx.fillRect(bx, by, 1, 30); ctx.fillRect(bx + 49, by, 1, 30);

      // Мини-превью тайла
      var tpx = bx + 17, tpy = by + 3;
      var tch = brushes[bi].ch;
      if (tch === 'b') G.drawBrick(ctx, tpx, tpy, 15, 'city');
      else if (tch === 's') G.drawSteel(ctx, tpx, tpy);
      else if (tch === 'T') G.drawTitan(ctx, tpx, tpy);
      else if (tch === 'w') G.drawWater(ctx, tpx, tpy, S.time);
      else if (tch === 't') G.drawTree(ctx, tpx, tpy, 1, 1, 'city');
      else if (tch === 'i') G.drawIce(ctx, tpx, tpy);
      else if (tch === 'x') G.drawBarrel(ctx, tpx, tpy, S.time);
      else if (tch === 'S') G.drawSpawnPad(ctx, tpx, tpy, S.time, true);
      else { ctx.fillStyle = '#070b12'; ctx.fillRect(tpx, tpy, 16, 16); }

      drawText(ctx, S.t(brushes[bi].k).slice(0, 6), bx + 25, by + 21, bSel ? '#ffd23f' : '#93a3ba', 1, { align: 'center' });
      S.hitRegions.push((function (c2) {
        return { x: bx, y: by, w: 50, h: 30, action: function () { S.actions.editorBrush(c2); } };
      })(tch));
    }

    // Опции: Зеркало + Очистка
    drawButton(ctx, S, S.t('ed_mirror') + ':' + (ed.mirror ? 'ON' : 'OFF'), px0, 136, 78, 18, S.actions.editorMirror, ed.mirror);
    drawButton(ctx, S, S.t('ed_clear'), px0 + 82, 136, 76, 18, S.actions.editorClear, false);

    // 6 слотов сохранения
    drawText(ctx, S.t('ed_slot'), px0, 162, '#7d8da3', 1);
    for (var sl = 0; sl < 6; sl++) {
      var slx = px0 + sl * 26;
      var has = !!S.profile.customMaps[sl];
      var slSel = ed.slot === sl;
      ctx.fillStyle = slSel ? '#263952' : has ? '#14241a' : '#0f1724';
      ctx.fillRect(slx, 173, 23, 18);
      ctx.fillStyle = slSel ? '#ffd23f' : has ? '#5db87a' : '#2e3e54';
      ctx.fillRect(slx, 173, 23, 1); ctx.fillRect(slx, 190, 23, 1);
      ctx.fillRect(slx, 173, 1, 18); ctx.fillRect(slx + 22, 173, 1, 18);
      drawText(ctx, String(sl + 1), slx + 12, 178, slSel ? '#ffd23f' : '#c9d4e4', 1, { align: 'center' });
      S.hitRegions.push((function (si) {
        return { x: slx, y: 173, w: 23, h: 18, action: function () { S.actions.editorSelectSlot(si); } };
      })(sl));
    }

    drawButton(ctx, S, S.t('ed_save'), px0, 198, 78, 20, S.actions.editorSave, false);
    drawButton(ctx, S, S.t('ed_code'), px0 + 82, 198, 76, 20, S.actions.editorCode, false);
    drawButton(ctx, S, S.t('ed_play'), px0, 224, 158, 24, S.actions.editorPlay, true);

    if (S.toast) {
      drawText(ctx, S.toast.text, px0 + 79, 256, S.toast.color || '#8ce06a', 1, { align: 'center' });
    }
    drawText(ctx, S.t('ed_hint'), S.CW / 2, 286, '#5c6a7d', 1, { align: 'center' });
  }

  // ---- Игровой мир ----

  function drawWorld(ctx, S) {
    var T = S.T, GW = S.GW, GH = S.GH, field = S.field, theme = S.theme;
    ctx.drawImage(S.bgCurrent, 0, 0);

    var cx, cy, i, t, x, y;

    // 1. Следы гусениц и копоть на земле
    for (i = 0; i < S.tracks.length; i++) {
      var tr = S.tracks[i];
      ctx.fillStyle = 'rgba(0, 0, 0, ' + (tr.alpha * 0.25) + ')';
      ctx.fillRect(Math.round(tr.x), Math.round(tr.y), tr.w, tr.h);
    }
    for (i = 0; i < S.scorches.length; i++) {
      var sc = S.scorches[i];
      G.drawScorch(ctx, sc.x, sc.y, Math.min(0.45, sc.life * 0.08));
    }

    // 2. Лёд и вода
    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        i = cy * GW + cx;
        if (field.type[i] === T.ICE) G.drawIce(ctx, cx * 16, cy * 16);
        else if (field.type[i] === T.WATER) G.drawWater(ctx, cx * 16, cy * 16, S.time);
      }
    }

    // 3. Площадки появления врагов + телеграф приближения
    for (i = 0; i < S.spawnPoints.length; i++) {
      var sp = S.spawnPoints[i];
      var warn = false;
      for (var w = 0; w < S.spawnWarnings.length; w++) {
        if (S.spawnWarnings[w].x === sp.x && S.spawnWarnings[w].y === sp.y) { warn = true; break; }
      }
      G.drawSpawnPad(ctx, sp.x, sp.y, S.time, warn);
    }

    // 4. Стены, титан, бочки, орёл
    var blinkShield = S.baseShieldTimer > 0 && S.baseShieldTimer < 3 && Math.floor(S.baseShieldTimer * 6) % 2 === 0;
    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        i = cy * GW + cx;
        t = field.type[i];
        x = cx * 16;
        y = cy * 16;
        if (t === T.BRICK) G.drawBrick(ctx, x, y, field.brick[i], theme);
        else if (t === T.STEEL) {
          if (blinkShield && S.isBaseWall(cx, cy)) G.drawBrick(ctx, x, y, 15, theme);
          else G.drawSteel(ctx, x, y);
        }
        else if (t === T.TITAN) G.drawTitan(ctx, x, y);
        else if (t === T.BARREL) G.drawBarrel(ctx, x, y, S.time);
        else if (t === T.BASE) G.drawEagle(ctx, x, y, false);
        else if (t === T.BASE_DEAD) G.drawEagle(ctx, x, y, true);
      }
    }

    // Автотурель базы (перк Endless)
    if (S.baseTurret && S.baseAlive) {
      G.drawTurret(ctx, S.baseTurret.x, S.baseTurret.y, S.baseTurret.angle);
    }

    // 5. Бонусы
    for (i = 0; i < S.powerups.length; i++) {
      var pu = S.powerups[i];
      if (pu.life < 4 && Math.floor(pu.life * 6) % 2 === 0) continue;
      G.drawPowerup(ctx, pu.type, pu.x, pu.y, pu.t);
    }

    // 6. Лазеры снайперов (под пулями, хорошо видны!)
    for (i = 0; i < S.tanks.length; i++) {
      var sn = S.tanks[i];
      if (sn.alive && sn.aimLine && sn.aimTimer > 0) {
        ctx.save();
        ctx.strokeStyle = Math.floor(S.time * 20) % 2 === 0 ? '#ff2a55' : '#ff9eb0';
        ctx.lineWidth = sn.aimTimer < 0.2 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(sn.aimLine.x1, sn.aimLine.y1);
        ctx.lineTo(sn.aimLine.x2, sn.aimLine.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. Танки
    for (i = 0; i < S.tanks.length; i++) {
      if (S.tanks[i].kind !== 'player') drawTank(ctx, S, S.tanks[i]);
    }
    for (i = 0; i < S.players.length; i++) drawTank(ctx, S, S.players[i]);

    // 8. Лес поверх танков
    for (cy = 0; cy < GH; cy++) {
      for (cx = 0; cx < GW; cx++) {
        if (field.type[cy * GW + cx] === T.TREE) {
          ctx.globalAlpha = 0.84;
          G.drawTree(ctx, cx * 16, cy * 16, cx, cy, theme);
          ctx.globalAlpha = 1;
        }
      }
    }

    // 8.5. Красные круги артиллерийского удара (видны поверх леса и танков!)
    if (S.artilleryStrikes && S.artilleryStrikes.length) {
      for (i = 0; i < S.artilleryStrikes.length; i++) {
        G.drawArtilleryStrike(ctx, S.artilleryStrikes[i], S.time);
      }
    }

    // 9. Пули
    for (i = 0; i < S.bullets.length; i++) drawBullet(ctx, S.bullets[i]);

    // 10. Звено самолётов Авиаудара (3 самолёта!)
    if (S.airStrike) {
      var as = S.airStrike;
      var prog = Math.min(1, as.t / as.dur);
      var leadX = as.dir > 0 ? -40 + (S.FW + 90) * prog : S.FW + 16 - (S.FW + 90) * prog;
      var leadY = as.y0 + (as.y1 - as.y0) * prog;
      var offsets = [[0, 0], [-22 * as.dir, -18], [-22 * as.dir, 18]];
      for (var pIdx = 0; pIdx < offsets.length; pIdx++) {
        G.drawPlane(ctx, Math.round(leadX + offsets[pIdx][0]), Math.round(leadY + offsets[pIdx][1]), as.dir < 0);
      }
    }

    // 11. Взрывы, частицы, очки
    for (i = 0; i < S.effects.length; i++) {
      var ef = S.effects[i];
      G.drawExplosion(ctx, ef.x, ef.y, Math.min(1, ef.t / ef.dur), ef.scale);
    }
    for (i = 0; i < S.particles.length; i++) {
      var pt = S.particles[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 0.5)));
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (i = 0; i < S.popups.length; i++) {
      var pop = S.popups[i];
      drawText(ctx, pop.text, pop.x, pop.y, pop.color || '#ffe27a', 1, {
        align: 'center', alpha: Math.max(0, 1 - pop.t / 1.1), shadow: '#000'
      });
    }

    if (S.baseShieldTimer > 0) {
      drawShieldAt(ctx, S.baseCell.x * 16 + 8, S.baseCell.y * 16 + 8, S.time * 0.6, 11);
    }

    // Полоска HP Босса вверху поля!
    var boss = S.activeBoss;
    if (boss && boss.alive) {
      var bw = Math.min(S.FW - 24, 180);
      var bx = Math.round((S.FW - bw) / 2);
      var by = 4;
      ctx.fillStyle = 'rgba(5, 7, 12, 0.84)';
      ctx.fillRect(bx - 2, by - 2, bw + 4, 18);
      ctx.fillStyle = '#3a1a1f';
      ctx.fillRect(bx, by + 9, bw, 5);
      var frac = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = boss.phase2 ? '#ff3b3b' : '#ffb833';
      ctx.fillRect(bx, by + 9, Math.round(bw * frac), 5);
      var bName = S.level && S.level.bossName
        ? (S.lang === 'ru' && S.level.bossNameRu ? S.level.bossNameRu : S.level.bossName)
        : S.t('bossTag');
      drawText(ctx, bName + ' ' + boss.hp + '/' + boss.maxHp, S.FW / 2, by, '#ffd6d6', 1, { align: 'center', shadow: '#000' });
    }

    // Входящие стрелки направлений волны в Endless
    if (S.runKind === 'endless' && S.spawnWarnings.length) {
      for (i = 0; i < S.spawnWarnings.length; i++) {
        var sw = S.spawnWarnings[i];
        if (Math.floor(S.time * 10) % 2 === 0) {
          var ax = Math.max(10, Math.min(S.FW - 10, sw.x + 8));
          var ay = Math.max(10, Math.min(S.FH - 10, sw.y + 8));
          drawText(ctx, '!', ax, ay - 3, '#ff5a3a', 1, { align: 'center', shadow: '#000' });
        }
      }
    }

    // Тост-уведомление
    if (S.toast) {
      drawText(ctx, S.toast.text, S.FW / 2, boss ? 26 : 12, S.toast.color || '#ffd23f', 1, {
        align: 'center', alpha: Math.min(1, S.toast.t * 4), shadow: '#000'
      });
    }

    // Обучающая подсказка на 1-м уровне (вверху поля, не перекрывает базу и игроков!)
    if (S.runKind === 'campaign' && S.stageNum === 1 && S.tutorialTimer > 0 && S.mode === 'play') {
      var tipKey = S.tutorialTimer > 9 ? 'tutorial1' : S.tutorialTimer > 4.5 ? 'tutorial2' : 'tutorial3';
      ctx.fillStyle = 'rgba(5, 8, 14, 0.78)';
      ctx.fillRect(10, 18, S.FW - 20, 13);
      drawText(ctx, S.t(tipKey), S.FW / 2, 21, '#ffe27a', 1, { align: 'center' });
    }
  }

  function drawTank(ctx, S, t) {
    if (!t || !t.alive) return;
    var sz = t.size || 16;
    var half = sz / 2;

    if (t.spawn > 0) {
      drawSpawnAnim(ctx, S.time, t.x + half, t.y + half, t.spawn, sz > 16 ? 1.8 : 1);
      return;
    }

    // Мигание при неуязвимости после урона (invuln)!
    if (t.invuln > 0 && Math.floor(S.time * 16) % 2 === 0) return;

    var phase = Math.floor(t.anim) % 2;
    var spr, flashSpr;

    if (t.isBoss) {
      spr = (t.phase2 ? G.sprites.bossLow : G.sprites.boss)[phase];
      flashSpr = G.sprites.bossWhite[phase];
    } else {
      var key;
      if (t.kind === 'player') {
        key = (t.index === 0 ? 'player_' : 'player2_') + Math.min(3, t.star || 0);
      } else if (t.kind === 'ally') {
        key = 'ally';
      } else {
        key = t.type;
        if (t.type === 'armor') key = t.hp >= 3 ? 'armor' : t.hp === 2 ? 'armor2' : 'armor1';
      }
      var set = G.sprites[key] || G.sprites.basic;
      if (S.freezeTimer > 0 && t.kind === 'enemy') set = G.sprites.frozen;
      spr = set[phase];
      flashSpr = G.sprites.white[phase];
    }

    // Лёгкая отдача при выстреле!
    var d = S.DIR[t.dir];
    var rec = t.recoil ? t.recoil * 1.6 : 0;
    var cx = Math.round(t.x + half - d.x * rec);
    var cy = Math.round(t.y + half - d.y * rec);

    // Мягкий контрастный ореол и уголки вокруг НАШИХ танков — чтобы никогда не теряться в суете!
    if (t.team === 'good') {
      var glowCol = t.kind === 'ally'
        ? 'rgba(41, 199, 255, 0.24)'
        : (t.index === 0 ? 'rgba(255, 224, 46, 0.26)' : 'rgba(46, 232, 108, 0.26)');
      var cornerCol = t.kind === 'ally'
        ? '#5ad9ff'
        : (t.index === 0 ? '#ffe854' : '#42ff82');
      var rx = Math.round(t.x), ry = Math.round(t.y);
      ctx.fillStyle = glowCol;
      ctx.fillRect(rx - 1, ry - 1, sz + 2, sz + 2);
      // Тонкие светящиеся уголки-маркеры
      ctx.fillStyle = cornerCol;
      ctx.fillRect(rx - 1, ry - 1, 3, 1); ctx.fillRect(rx - 1, ry - 1, 1, 3);
      ctx.fillRect(rx + sz - 2, ry - 1, 3, 1); ctx.fillRect(rx + sz, ry - 1, 1, 3);
      ctx.fillRect(rx - 1, ry + sz, 3, 1); ctx.fillRect(rx - 1, ry + sz - 2, 1, 3);
      ctx.fillRect(rx + sz - 2, ry + sz, 3, 1); ctx.fillRect(rx + sz, ry + sz - 2, 1, 3);
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(d.a);
    ctx.drawImage(spr, -half, -half, sz, sz);
    if (t.hitFlash > 0) {
      ctx.globalAlpha = Math.min(1, t.hitFlash * 7);
      ctx.drawImage(flashSpr, -half, -half, sz, sz);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Компактный маркер 1 / 2 над игроками в кооперативе (видно даже в лесу и в толпе!)
    if (t.kind === 'player' && S.players.length > 1) {
      var tagCol = t.index === 0 ? '#ffe854' : '#42ff82';
      drawText(ctx, String(t.index + 1), Math.round(t.x + 8), Math.round(t.y - 8), tagCol, 1, { align: 'center', shadow: '#000' });
    }

    // Дульная вспышка при выстреле!
    if (t.muzzle > 0) {
      var mx = Math.round(cx + d.x * (half + 2));
      var my = Math.round(cy + d.y * (half + 2));
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(mx - 2, my - 2, 4, 4);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(mx - 3, my - 1, 6, 2);
      ctx.fillRect(mx - 1, my - 3, 2, 6);
    }

    // Полоска HP над многожизненными врагами (heavy / miniboss / damaged armor)
    if (t.kind === 'enemy' && !t.isBoss && t.maxHp > 1 && t.hp < t.maxHp) {
      ctx.fillStyle = '#180d0d';
      ctx.fillRect(Math.round(t.x) + 1, Math.round(t.y) - 3, 14, 2);
      ctx.fillStyle = t.type === 'miniboss' ? '#ff5d80' : '#ffaa33';
      ctx.fillRect(Math.round(t.x) + 1, Math.round(t.y) - 3, Math.max(1, Math.round(14 * (t.hp / t.maxHp))), 2);
    }

    // Мигающая рамка бонусного врага
    if (t.isBonus && Math.floor(S.time * 6) % 2 === 0) {
      ctx.strokeStyle = '#ff4b3e';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(t.x) + 0.5, Math.round(t.y) + 0.5, sz - 1, sz - 1);
    }

    if (t.shield > 0) drawShieldAt(ctx, t.x + half, t.y + half, t.shield, half + 3);
  }

  function drawShieldAt(ctx, cx, cy, phase, r) {
    for (var i = 0; i < 8; i++) {
      var a = phase * 4 + (i * Math.PI) / 4;
      var px = Math.round(cx + Math.cos(a) * r);
      var py = Math.round(cy + Math.sin(a) * r);
      ctx.fillStyle = i % 2 === 0 ? '#bff3ff' : '#4fc3f7';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
  }

  function drawSpawnAnim(ctx, time, cx, cy, rem, scale) {
    var p = 1 - Math.max(0, rem) / 0.85;
    var r = (2 + p * 9) * scale;
    for (var i = 0; i < 8; i++) {
      var a = time * 9 + (i * Math.PI) / 4;
      var px = Math.round(cx + Math.cos(a) * r);
      var py = Math.round(cy + Math.sin(a) * r);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffd23f';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
    var sz = Math.max(2, Math.round((1 - p) * 9 * scale));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(cx) - (sz >> 1), Math.round(cy) - (sz >> 1), sz, sz);
  }

  function drawBullet(ctx, b) {
    var x = Math.round(b.x);
    var y = Math.round(b.y);
    if (b.overWalls) {
      // Навесной плазменный болт турели (летит поверх стен форта!)
      ctx.fillStyle = 'rgba(90, 209, 255, 0.5)';
      ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = '#5ad1ff';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 1, 2, 2);
      return;
    }
    var v = b.dir === 'up' || b.dir === 'down';
    var glow = b.side === 'player' ? 'rgba(255,210,63,0.4)' : b.side === 'ally' ? 'rgba(111,211,255,0.4)' : b.sniper ? 'rgba(255,40,100,0.55)' : 'rgba(255,90,60,0.38)';
    var main = b.side === 'player' ? (b.pierce ? '#fff18c' : '#ffd23f') : b.side === 'ally' ? '#6fd3ff' : b.sniper ? '#ff4080' : '#ff6a4d';
    ctx.fillStyle = glow;
    ctx.fillRect(x - 2, y - 3, 4, 6);
    ctx.fillStyle = main;
    ctx.fillRect(v ? x - 1 : x - 3, v ? y - 3 : y - 1, v ? 3 : 6, v ? 6 : 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  // ---- HUD (с таймерами баффов и мини-картой в Endless!) ----

  function drawHUD(ctx, S) {
    var x0 = S.FW;
    var HUD_W = S.HUD_W;
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(x0, 0, HUD_W, S.CH);
    ctx.fillStyle = '#1a2230';
    ctx.fillRect(x0, 0, 2, S.CH);
    ctx.fillStyle = '#2c3a4e';
    ctx.fillRect(x0 + 2, 0, 1, S.CH);

    var hx = x0 + 6;
    var right = x0 + HUD_W - 6;
    var i;

    if (S.runKind === 'campaign' || S.runKind === 'custom') {
      var remain = S.spawnQueue.length + S.spawnWarnings.length + S.enemiesAlive;
      drawText(ctx, S.t('enemiesLeft') + ' ' + remain, hx, 6, '#93a3ba', 1);
      var showIcons = Math.min(24, S.stageTotal);
      for (i = 0; i < showIcons; i++) {
        var col = i % 8;
        var row = Math.floor(i / 8);
        G.drawMiniTank(ctx, hx + col * 11, 16 + row * 8, i < remain ? '#c6cfdb' : '#293240');
      }
    } else {
      drawText(ctx, S.t('wave'), hx, 8, '#7d8798', 1);
      drawText(ctx, String(S.endlessWave), right, 4, '#ffd23f', 2, { align: 'right' });
      drawText(ctx, S.t('kills') + ' ' + S.endlessKills, hx, 24, '#93a3ba', 1);
      drawText(ctx, S.t('endlessBest') + ' ' + pad(S.profile.endlessBest, 6), hx, 34, '#5c6a7d', 1);
    }

    drawText(ctx, S.t('score'), hx, 48, '#7d8798', 1);
    drawText(ctx, pad(S.score, 6), right, 58, '#ffd23f', 1, { align: 'right' });

    drawText(ctx, S.t('hi'), hx, 70, '#7d8798', 1);
    drawText(ctx, pad(S.profile.bestScore, 6), right, 80, '#e8edf6', 1, { align: 'right' });

    if (S.runKind === 'campaign') {
      var chCol = BC.CHAPTERS[(S.level ? S.level.chapter : 1) - 1].color;
      drawText(ctx, S.t('stage') + ' ' + S.stageNum + '/' + S.maxStage, hx, 94, chCol, 1);
    } else if (S.runKind === 'custom') {
      drawText(ctx, S.t('customShort'), hx, 94, '#5ad1ff', 1);
    } else {
      drawText(ctx, S.t('endlessShort'), hx, 94, '#5ad1ff', 1);
    }

    drawText(ctx, S.t('lives') + ' ' + Math.max(1, S.lives + 1), hx, 106, '#e8edf6', 1);

    for (i = 0; i < S.players.length; i++) {
      var p = S.players[i];
      var py = 119 + i * 12;
      var pcol = i === 0 ? '#ffe02e' : '#2ee86c';
      G.drawMiniTank(ctx, hx, py, p && (p.alive || p.respawn > 0) ? pcol : '#48566a');
      drawText(ctx, i === 0 ? S.t('p1') : S.t('p2'), hx + 8, py, '#93a3ba', 1);
      var st = p ? p.star || 0 : 0;
      for (var s = 0; s < 3; s++) G.drawStar(ctx, hx + 22 + s * 6, py + 1, s < st ? '#ffd23f' : '#2e3745');
      if (p && p.out) drawText(ctx, S.t('out'), right, py, '#ff7a6a', 1, { align: 'right' });
      else if (p && !p.alive) drawText(ctx, S.t('wait'), right, py, '#ff7a6a', 1, { align: 'right' });
      else if (p) drawText(ctx, 'HP' + Math.max(0, p.hp), right, py, '#e8edf6', 1, { align: 'right' });
    }

    drawText(ctx, S.t('skills'), hx, 141, '#7d8798', 1);

    var hasPad = S.pads && (S.pads[0] || S.pads[1]);
    var PAD_SKILL_KEYS = ['Y', 'LB', 'RB', 'LT', 'B'];

    S.abilitySlots.length = 0;
    for (i = 0; i < S.abilityOrder.length; i++) {
      var id = S.abilityOrder[i];
      var sx = hx + i * 19;
      var sy = 159;
      var count = S.inventory[id] || 0;
      var active = S.abilityActive(id);
      var remFrac = S.abilityFrac(id);
      var keyLbl = hasPad ? PAD_SKILL_KEYS[i] : String(i + 1);

      // Подпись кнопки (1–5 на клавиатуре или Y/LB/RB/LT/B при подключённом геймпаде) прямо над слотом
      drawText(ctx, keyLbl, sx + 8, sy - 9, hasPad ? '#5ad1ff' : '#93a3ba', 1, { align: 'center' });

      ctx.fillStyle = '#0b1119';
      ctx.fillRect(sx - 1, sy - 1, 18, 18);
      if (count > 0 || active) {
        ctx.fillStyle = active ? S.abilityColors[id] : '#56657a';
        ctx.fillRect(sx - 1, sy - 1, 18, 1); ctx.fillRect(sx - 1, sy + 16, 18, 1);
        ctx.fillRect(sx - 1, sy - 1, 1, 18); ctx.fillRect(sx + 16, sy - 1, 1, 18);
      }

      ctx.globalAlpha = count > 0 || active ? 1 : 0.28;
      G.drawPowerup(ctx, id, sx, sy, count > 0 ? S.time : null);
      ctx.globalAlpha = 1;

      // Полоска обратного отсчёта активного баффа!
      if (active && remFrac > 0) {
        ctx.fillStyle = '#05070b';
        ctx.fillRect(sx, sy + 13, 16, 3);
        ctx.fillStyle = S.abilityColors[id];
        ctx.fillRect(sx, sy + 13, Math.max(1, Math.round(16 * remFrac)), 2);
      }

      drawText(ctx, 'x' + count, sx + 2, sy + 18, count > 0 ? '#e8edf6' : '#5c6a7d', 1);
      S.abilitySlots.push({ x: sx - 2, y: sy - 2, w: 20, h: 24, id: id });
    }

    var cy2 = 192;
    G.drawCoin(ctx, hx, cy2);
    drawText(ctx, String(S.profile.coins), hx + 14, cy2 + 1, S.coinFlash > 0 ? '#fff3a0' : '#ffd23f', 1);

    // Кнопка паузы внизу HUD
    drawButton(ctx, S, 'II', right - 18, cy2 - 1, 18, 12, S.actions.togglePause, false);

    // В Endless заполняем нижние 185 px активными перками и живой мини-картой 25×25!
    if (S.runKind === 'endless' && S.CH >= 360) {
      drawEndlessHudExtras(ctx, S, hx, right, 210);
    } else if (S.CH >= 230) {
      // В кампании внизу HUD показываем название уровня
      var nm = S.levelName(S.level);
      if (nm) drawText(ctx, nm.slice(0, 15), x0 + HUD_W / 2, 224, '#56657a', 1, { align: 'center' });
    }
  }

  function drawEndlessHudExtras(ctx, S, hx, right, yStart) {
    // Активные перки забега
    drawText(ctx, S.t('perks'), hx, yStart, '#7d8798', 1);
    var pKeys = Object.keys(S.endlessPerks);
    var py = yStart + 10;
    if (!pKeys.length) {
      drawText(ctx, '-', hx, py, '#3d4a5e', 1);
    } else {
      for (var i = 0; i < Math.min(6, pKeys.length); i++) {
        var k = pKeys[i];
        var cnt = S.endlessPerks[k];
        var lbl = S.t('pk_' + k + '_n').slice(0, 11) + (cnt > 1 ? ' x' + cnt : '');
        drawText(ctx, lbl, hx, py + i * 9, '#8ce06a', 1);
      }
    }

    // Мини-карта 25×25 (масштаб 3.8px -> 96×96, 4px = 100×100)
    var my = S.CH - 106;
    var mx = S.FW + 4;
    ctx.fillStyle = '#05080f';
    ctx.fillRect(mx - 1, my - 1, 102, 102);
    ctx.strokeStyle = '#2d3e54';
    ctx.strokeRect(mx - 0.5, my - 0.5, 101, 101);

    var T = S.T;
    for (var gy = 0; gy < S.GH; gy++) {
      for (var gx = 0; gx < S.GW; gx++) {
        var tl = S.field.type[gy * S.GW + gx];
        if (tl === T.EMPTY || tl === T.ICE) continue;
        if (tl === T.BRICK) ctx.fillStyle = '#8f4725';
        else if (tl === T.STEEL) ctx.fillStyle = '#92a2b5';
        else if (tl === T.TITAN) ctx.fillStyle = '#536275';
        else if (tl === T.WATER) ctx.fillStyle = '#1d4c97';
        else if (tl === T.TREE) ctx.fillStyle = '#1f5a29';
        else if (tl === T.BARREL) ctx.fillStyle = '#d93829';
        else if (tl === T.BASE) ctx.fillStyle = '#ffd23f';
        else continue;
        ctx.fillRect(mx + gx * 4, my + gy * 4, 4, 4);
      }
    }
    // Точки юнитов и бонусов
    for (var u = 0; u < S.tanks.length; u++) {
      var tk = S.tanks[u];
      if (!tk.alive) continue;
      ctx.fillStyle = tk.kind === 'player' ? (tk.index === 0 ? '#ffe854' : '#42ff82') : tk.kind === 'ally' ? '#29c7ff' : tk.isBoss ? '#ffffff' : '#9aa4b2';
      var dot = tk.isBoss ? 6 : 4;
      ctx.fillRect(mx + Math.floor(tk.x / 4), my + Math.floor(tk.y / 4), dot, dot);
    }
    for (var b = 0; b < S.powerups.length; b++) {
      ctx.fillStyle = '#8ce06a';
      ctx.fillRect(mx + Math.floor(S.powerups[b].x / 4), my + Math.floor(S.powerups[b].y / 4), 4, 4);
    }
  }

  // ---- Полноэкранные оверлеи (строго по центру CW / 2!) ----

  function drawOverlays(ctx, S) {
    var cx = Math.round(S.CW / 2);
    var cy = Math.round(S.CH / 2);

    if (S.mode === 'stage') {
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, S.CW, S.CH);
      var chCol = S.level ? BC.CHAPTERS[S.level.chapter - 1].color : '#5ad1ff';
      ctx.fillStyle = chCol;
      ctx.fillRect(cx - 70, cy - 42, 140, 2);

      drawText(ctx, S.introTitle, cx, cy - 30, '#e8edf6', 2, { align: 'center' });
      drawText(ctx, S.introSub || '', cx, cy - 6, chCol, 1, { align: 'center' });

      if (S.level && S.level.bossName) {
        var bn = S.lang === 'ru' && S.level.bossNameRu ? S.level.bossNameRu : S.level.bossName;
        drawText(ctx, S.t('bossIncoming') + ' ' + bn, cx, cy + 12, '#ff5d5d', 1, { align: 'center' });
      } else if (S.runKind === 'campaign') {
        drawText(ctx, S.t('enemiesLeft') + ': ' + S.stageTotal, cx, cy + 12, '#93a3ba', 1, { align: 'center' });
      }

      var p = 1 - Math.max(0, S.timer) / 2.0;
      if (p > 0.45) {
        drawText(ctx, S.t('ready'), cx, cy + 32, '#ffd23f', 1, { align: 'center', alpha: Math.min(1, (p - 0.45) * 3.5) });
      }
      return;
    }

    if (S.mode === 'pause') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.72)';
      ctx.fillRect(0, 0, S.CW, S.CH);
      drawText(ctx, S.t('paused'), cx, cy - 52, '#ffd23f', 2, { align: 'center', shadow: '#000' });
      drawText(ctx, S.coarsePointer ? S.t('pauseHintTouch') : S.t('pauseHint'), cx, cy - 28, '#93a3ba', 1, { align: 'center' });
      drawButton(ctx, S, S.t('resume'), cx - 80, cy - 4, 160, 20, S.actions.togglePause, true);
      drawButton(ctx, S, S.t('restart'), cx - 80, cy + 20, 76, 18, S.actions.restartRun, false);
      drawButton(ctx, S, S.t('quit'), cx + 4, cy + 20, 76, 18, S.actions.goMenu, false);
      return;
    }

    // Разбор этапа (Battle City Style + P1 vs P2!)
    if (S.mode === 'clear') {
      ctx.fillStyle = 'rgba(4, 7, 13, 0.88)';
      ctx.fillRect(0, 0, S.CW, S.CH);
      var topY = Math.max(12, cy - 96);
      drawText(ctx, S.t('stageClear'), cx, topY, '#8ce06a', 2, { align: 'center', shadow: '#000' });

      // Звёздный рейтинг этапа (1..3★)
      for (var st = 0; st < 3; st++) {
        G.drawStar(ctx, cx - 14 + st * 12, topY + 20, st < S.stageStars ? '#ffd23f' : '#2a3444');
      }

      var stats = S.stageStats;
      var types = ['basic', 'fast', 'power', 'armor', 'sniper', 'sapper', 'heavy', 'artillery', 'miniboss', 'boss'];
      var shown = [];
      for (var ti = 0; ti < types.length; ti++) {
        if ((stats.byType[types[ti]] || 0) > 0) shown.push(types[ti]);
      }
      var listY = topY + 34;
      for (var si = 0; si < Math.min(6, shown.length); si++) {
        var tp = shown[si];
        var cnt = stats.byType[tp];
        var pts = stats.ptsByType[tp] || 0;
        var ry = listY + si * 12;
        drawText(ctx, S.t('en_' + tp), cx - 96, ry, '#c9d4e4', 1);
        drawText(ctx, 'x' + cnt, cx + 6, ry, '#5ad1ff', 1, { align: 'center' });
        drawText(ctx, String(pts), cx + 96, ry, '#ffd23f', 1, { align: 'right' });
      }

      var sumY = listY + Math.min(6, shown.length) * 12 + 8;
      ctx.fillStyle = '#2a384c';
      ctx.fillRect(cx - 98, sumY - 4, 196, 1);

      if (S.players.length > 1) {
        drawText(ctx, S.t('p1') + ': ' + stats.pKills[0] + '   ' + S.t('p2') + ': ' + stats.pKills[1], cx, sumY, '#e8edf6', 1, { align: 'center' });
        sumY += 12;
        if (stats.mvp >= 0) {
          drawText(ctx, S.t('mvpBonus') + ' (' + (stats.mvp === 0 ? S.t('p1') : S.t('p2')) + ') +1000', cx, sumY, '#ffd23f', 1, { align: 'center' });
          sumY += 12;
        }
      }
      drawText(ctx, S.t('bonus') + ': +' + stats.clearBonus, cx, sumY, '#8ce06a', 1, { align: 'center' });

      drawButton(ctx, S, S.t('nextStage'), cx - 72, S.CH - 30, 144, 20, S.actions.continueClear, true);
      return;
    }

    // Выбор Roguelite-перка между волнами Endless!
    if (S.mode === 'perk') {
      ctx.fillStyle = 'rgba(4, 7, 13, 0.86)';
      ctx.fillRect(0, 0, S.CW, S.CH);
      var locked = (S.perkLock || 0) > 0;
      drawText(ctx, S.t('wave') + ' ' + S.endlessWave + ' — ' + S.t('perkTitle'), cx, cy - 84, '#ffd23f', 2, { align: 'center', shadow: '#000' });
      drawText(ctx, locked ? (S.t('wait') + ' ' + S.perkLock.toFixed(1) + 'S') : S.t('perkHint'), cx, cy - 60, locked ? '#ff9f43' : '#93a3ba', 1, { align: 'center' });

      var cards = S.perkChoices;
      var cardW = Math.min(144, Math.floor((S.CW - 40) / 3));
      var cardH = 104;
      var gap = 10;
      var startX = Math.round(cx - (cardW * cards.length + gap * (cards.length - 1)) / 2);
      var cardY = cy - 42;

      for (var pi = 0; pi < cards.length; pi++) {
        var pk = cards[pi];
        var kx = startX + pi * (cardW + gap);
        var sel = pi === S.perkIndex;
        ctx.fillStyle = sel ? '#1d2d42' : '#0f1724';
        ctx.fillRect(kx, cardY, cardW, cardH);
        ctx.fillStyle = locked ? '#3b4759' : (sel ? '#ffd23f' : '#3a4c63');
        ctx.fillRect(kx, cardY, cardW, 1); ctx.fillRect(kx, cardY + cardH - 1, cardW, 1);
        ctx.fillRect(kx, cardY, 1, cardH); ctx.fillRect(kx + cardW - 1, cardY, 1, cardH);

        drawText(ctx, '[' + (pi + 1) + ']', kx + 6, cardY + 6, locked ? '#4a5669' : (sel ? '#ffd23f' : '#6c7c94'), 1);
        G.drawPowerup(ctx, pk.icon, kx + Math.round(cardW / 2) - 8, cardY + 14, null);
        drawText(ctx, S.t('pk_' + pk.id + '_n'), kx + cardW / 2, cardY + 38, sel ? '#ffd23f' : '#e8edf6', 1, { align: 'center' });

        // Перенос описания на 2-3 строки
        var dStr = S.t('pk_' + pk.id + '_d');
        var maxCh = Math.max(14, Math.floor((cardW - 12) / 6));
        var words = dStr.split(' ');
        var lines = [''];
        for (var wi = 0; wi < words.length; wi++) {
          var test = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + words[wi] : words[wi];
          if (test.length > maxCh) lines.push(words[wi]);
          else lines[lines.length - 1] = test;
        }
        for (var li = 0; li < Math.min(3, lines.length); li++) {
          drawText(ctx, lines[li], kx + cardW / 2, cardY + 56 + li * 11, '#9fb0c7', 1, { align: 'center' });
        }

        S.hitRegions.push((function (idx) {
          return { x: kx, y: cardY, w: cardW, h: cardH, action: function () { S.actions.pickPerk(idx); } };
        })(pi));
      }
      return;
    }

    if (S.mode === 'gameover') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.78)';
      ctx.fillRect(0, 0, S.CW, S.CH);
      drawText(ctx, S.t('gameOver'), cx, cy - 54, '#ff5a4a', 2, { align: 'center', shadow: '#000' });
      var info = (S.runKind === 'endless' ? S.t('wave') + ' ' + S.endlessWave + '   ' : S.t('stage') + ' ' + S.stageNum + '   ') + S.t('score') + ' ' + pad(S.score, 6);
      drawText(ctx, info, cx, cy - 24, '#e8edf6', 1, { align: 'center' });
      drawText(ctx, S.t('hi') + ' ' + pad(S.profile.bestScore, 6), cx, cy - 10, '#7d8798', 1, { align: 'center' });
      drawButton(ctx, S, S.t('retry'), cx - 84, cy + 12, 80, 20, S.actions.restartRun, true);
      drawButton(ctx, S, S.t('quit'), cx + 4, cy + 12, 80, 20, S.actions.goMenu, false);
      return;
    }

    if (S.mode === 'victory') {
      ctx.fillStyle = 'rgba(3, 5, 9, 0.84)';
      ctx.fillRect(0, 0, S.CW, S.CH);
      drawText(ctx, S.t('allClear'), cx, cy - 54, '#8ce06a', 2, { align: 'center', shadow: '#000' });
      drawText(ctx, S.t('campaignComplete'), cx, cy - 24, '#5ad1ff', 1, { align: 'center' });
      drawText(ctx, S.t('score') + ' ' + pad(S.score, 6), cx, cy - 6, '#ffd23f', 1, { align: 'center' });
      drawButton(ctx, S, S.t('quit'), cx - 64, cy + 18, 128, 20, S.actions.goMenu, true);
    }
  }

  function render(ctx, S) {
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    S.hitRegions.length = 0;

    if (S.mode === 'title') { drawTitle(ctx, S); return; }
    if (S.mode === 'levels') { drawLevelSelect(ctx, S); return; }
    if (S.mode === 'upgrades') { drawUpgradeMenu(ctx, S); return; }
    if (S.mode === 'editor') { drawEditor(ctx, S); return; }

    ctx.save();
    if (S.shake > 0) {
      var m = Math.ceil(S.shake);
      ctx.translate(Math.round((Math.random() * 2 - 1) * m), Math.round((Math.random() * 2 - 1) * m));
    }
    drawWorld(ctx, S);
    ctx.restore();

    drawHUD(ctx, S);
    drawOverlays(ctx, S);
  }

  BC.ui = {
    initBackdrop: initBackdrop,
    updateMenuBackdrop: updateMenuBackdrop,
    render: render,
    backdropInfo: function () {
      return { stars: titleStars.length, embers: menuAct.embers.length, tank: menuTank ? menuTank.kind : null };
    }
  };
})(window);
