/* Тактический ИИ и поиск пути (взвешенные flow-fields + проверка линии видимости).
   - Враги ищут путь к орлу и игрокам, обходя сталь/воду/тупики
   - Снайперы ищут прострел (в т.ч. через воду), светят лазером и стреляют скоростным снарядом
   - Подрывники целенаправленно прогрызают кирпич к базе
   - Боссы 32x32 используют 2 фазы атак и призыв подкрепления
   - Союзник строит чистый путь без кирпичей, чтобы никогда не застревать */
(function (global) {
  'use strict';

  var BC = global.BC = global.BC || {};
  var DIRS = ['up', 'right', 'down', 'left'];
  var DX = { up: 0, right: 1, down: 0, left: -1 };
  var DY = { up: -1, right: 0, down: 1, left: 0 };

  var dirty = true;
  var rebuildTimer = 0;
  var flows = {
    toBase: null,
    toBaseBreach: null,
    toBaseBoss: null,
    toPlayers: null,
    toEnemiesClean: null
  };

  function markDirty() {
    dirty = true;
  }

  function reset() {
    dirty = true;
    rebuildTimer = 0;
    flows.toBase = null;
    flows.toBaseBreach = null;
    flows.toBaseBoss = null;
    flows.toPlayers = null;
    flows.toEnemiesClean = null;
  }

  // Взвешенный поиск пути (0-1-k bucket queue на фиксированной сетке <= 25x25)
  function computeFlow(W, goals, brickCost, steelCost) {
    var gw = W.GW;
    var gh = W.GH;
    var size = gw * gh;
    var dist = new Int16Array(size);
    for (var i = 0; i < size; i++) dist[i] = 30000;

    var q = [];
    for (var g = 0; g < goals.length; g++) {
      var gx = goals[g][0];
      var gy = goals[g][1];
      if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue;
      var gi = gy * gw + gx;
      dist[gi] = 0;
      q.push(gi);
    }

    var T = W.T;
    var types = W.field.type;
    var head = 0;
    while (head < q.length) {
      var cur = q[head++];
      var cx = cur % gw;
      var cy = (cur - cx) / gw;
      var cd = dist[cur];

      for (var d = 0; d < 4; d++) {
        var nx = cx + (d === 1 ? 1 : d === 3 ? -1 : 0);
        var ny = cy + (d === 2 ? 1 : d === 0 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        var ni = ny * gw + nx;
        var t = types[ni];
        var cost = 1;
        if (t === T.TITAN || t === T.WATER) continue;
        if (t === T.STEEL) {
          if (steelCost <= 0) continue;
          cost = steelCost;
        } else if (t === T.BRICK || t === T.BARREL) {
          if (brickCost <= 0) continue;
          cost = brickCost;
        }
        var nd = cd + cost;
        if (nd < dist[ni]) {
          dist[ni] = nd;
          q.push(ni);
        }
      }
    }
    return dist;
  }

  function ensureFlows(W, dt) {
    rebuildTimer -= dt;
    if (!dirty && rebuildTimer > 0 && flows.toBase) return;
    dirty = false;
    rebuildTimer = 0.35;

    var baseGoal = [[W.baseCell.x, W.baseCell.y]];
    flows.toBase = computeFlow(W, baseGoal, 3, 0);
    flows.toBaseBreach = computeFlow(W, baseGoal, 2, 0);
    flows.toBaseBoss = computeFlow(W, baseGoal, 2, 4);

    var pGoals = [];
    for (var i = 0; i < W.players.length; i++) {
      var p = W.players[i];
      if (p && p.alive) pGoals.push([Math.floor((p.x + 8) / 16), Math.floor((p.y + 8) / 16)]);
    }
    flows.toPlayers = pGoals.length ? computeFlow(W, pGoals, 4, 0) : flows.toBase;

    var eGoals = [];
    for (var j = 0; j < W.tanks.length; j++) {
      var e = W.tanks[j];
      if (e.kind === 'enemy' && e.alive && e.spawn <= 0) {
        var half = (e.size || 16) / 2;
        eGoals.push([Math.floor((e.x + half) / 16), Math.floor((e.y + half) / 16)]);
      }
    }
    // Союзник не ломает кирпич -> brickCost = 0 (обходит все стены чисто)
    flows.toEnemiesClean = eGoals.length ? computeFlow(W, eGoals, 0, 0) : computeFlow(W, baseGoal, 0, 0);
  }

  // Проверка прямой видимости в конкретном направлении (вода прозрачна для пуль!)
  function traceDir(W, cx, cy, dir, targetX, targetY, maxDist, allowBrick, allowSteel) {
    var dx = DX[dir];
    var dy = DY[dir];
    var T = W.T;
    var stepX = cx;
    var stepY = cy;
    var dist = 0;
    var hitBrick = false;

    while (dist < maxDist) {
      stepX += dx;
      stepY += dy;
      dist++;
      if (stepX < 0 || stepY < 0 || stepX >= W.GW || stepY >= W.GH) return { clear: false, hitBrick: hitBrick };
      if (stepX === targetX && stepY === targetY) return { clear: true, dist: dist, hitBrick: hitBrick };

      var t = W.field.type[stepY * W.GW + stepX];
      if (t === T.TITAN || t === T.BASE_DEAD) return { clear: false, hitBrick: hitBrick };
      if (t === T.STEEL && !allowSteel) return { clear: false, hitBrick: hitBrick };
      if (t === T.BRICK) {
        if (!allowBrick) return { clear: false, hitBrick: true };
        hitBrick = true;
      }
    }
    return { clear: false, hitBrick: hitBrick };
  }

  // Выбор лучшего направления по flow-полю с учётом проходимости
  function pickFlowDir(W, t, flow, jitter) {
    var half = (t.size || 16) / 2;
    var cx = Math.floor((t.x + half) / 16);
    var cy = Math.floor((t.y + half) / 16);
    var bestDir = null;
    var bestVal = 29999;
    var cands = [];

    for (var i = 0; i < 4; i++) {
      var dir = DIRS[i];
      var nx = cx + DX[dir];
      var ny = cy + DY[dir];
      if (nx < 0 || ny < 0 || nx >= W.GW || ny >= W.GH) continue;
      var v = flow[ny * W.GW + nx];
      if (v >= 29000) continue;
      var open = W.dirOpen(t, dir);
      // Если клетка с кирпичом/бочкой на кратчайшем пути — сапёр и босс могут повернуться к ней и разбить
      var tile = W.field.type[ny * W.GW + nx];
      var breakable = (tile === W.T.BRICK || tile === W.T.BARREL) || (t.isBoss && tile === W.T.STEEL);
      if (!open && !breakable) continue;
      var score = v + (open ? 0 : 1.2) + Math.random() * (jitter || 0.9);
      cands.push({ dir: dir, score: score, open: open });
      if (score < bestVal) {
        bestVal = score;
        bestDir = dir;
      }
    }

    if (bestDir) return bestDir;
    // Запасной вариант — любое свободное направление
    var alt = DIRS.slice().sort(function () { return Math.random() - 0.5; });
    for (var k = 0; k < alt.length; k++) {
      if (W.dirOpen(t, alt[k])) return alt[k];
    }
    return DIRS[Math.floor(Math.random() * 4)];
  }

  function findSniperTarget(W, e) {
    var cx = Math.floor((e.x + 8) / 16);
    var cy = Math.floor((e.y + 8) / 16);
    var targets = [];
    for (var i = 0; i < W.players.length; i++) {
      var p = W.players[i];
      if (p && p.alive && p.spawn <= 0) {
        targets.push({ x: Math.floor((p.x + 8) / 16), y: Math.floor((p.y + 8) / 16), px: p.x + 8, py: p.y + 8 });
      }
    }
    targets.push({ x: W.baseCell.x, y: W.baseCell.y, px: W.baseCell.x * 16 + 8, py: W.baseCell.y * 16 + 8 });

    for (var t = 0; t < targets.length; t++) {
      var tg = targets[t];
      var dir = null;
      if (tg.x === cx && tg.y !== cy) dir = tg.y < cy ? 'up' : 'down';
      else if (tg.y === cy && tg.x !== cx) dir = tg.x < cx ? 'left' : 'right';
      if (!dir) continue;
      var tr = traceDir(W, cx, cy, dir, tg.x, tg.y, W.GW, false, false);
      if (tr.clear && tr.dist >= 2) {
        return { dir: dir, endX: tg.px, endY: tg.py };
      }
    }
    return null;
  }

  function enemyShouldFire(W, e) {
    var half = (e.size || 16) / 2;
    var cx = Math.floor((e.x + half) / 16);
    var cy = Math.floor((e.y + half) / 16);

    // 1. Прямая наводка на орла (по направлению ствола!)
    var tb = traceDir(W, cx, cy, e.dir, W.baseCell.x, W.baseCell.y, W.GW, true, !!e.isBoss);
    if (tb.clear) return true;

    // 2. Прямая наводка на игрока или союзника по направлению ствола
    for (var i = 0; i < W.tanks.length; i++) {
      var o = W.tanks[i];
      if (!o.alive || o.team === e.team || o.spawn > 0) continue;
      var ox = Math.floor((o.x + 8) / 16);
      var oy = Math.floor((o.y + 8) / 16);
      var align = (e.dir === 'up' && ox === cx && oy < cy) ||
                  (e.dir === 'down' && ox === cx && oy > cy) ||
                  (e.dir === 'left' && oy === cy && ox < cx) ||
                  (e.dir === 'right' && oy === cy && ox > cx);
      if (align) {
        var tr = traceDir(W, cx, cy, e.dir, ox, oy, W.GW, e.type === 'sapper' || !!e.isBoss, !!e.isBoss);
        if (tr.clear) return true;
      }
    }

    // 3. Перед танком кирпич или взрывная бочка на его пути
    var nx = cx + DX[e.dir];
    var ny = cy + DY[e.dir];
    if (nx >= 0 && ny >= 0 && nx < W.GW && ny < W.GH) {
      var tile = W.field.type[ny * W.GW + nx];
      if (tile === W.T.BRICK || (e.isBoss && tile === W.T.STEEL)) {
        return Math.random() < (e.type === 'sapper' || e.isBoss ? 0.92 : 0.45);
      }
      if (tile === W.T.BARREL) return Math.random() < 0.25;
    }

    // Редкий подавляющий огонь
    return Math.random() < (e.type === 'power' || e.type === 'heavy' ? 0.16 : 0.07);
  }

  function updateEnemy(W, e, dt) {
    // Артиллерия: охотится ТОЛЬКО за танками (игроками и союзником) и бьёт навесом через стены!
    if (e.type === 'artillery') {
      if (e.fireCd > 0) e.fireCd -= dt;
      // Ищем ближайший живой танк команды 'good'
      var tgt = null, bestD = 1e9;
      for (var ti = 0; ti < W.tanks.length; ti++) {
        var c = W.tanks[ti];
        if (!c.alive || c.team !== 'good' || c.spawn > 0) continue;
        var dd = Math.hypot(c.x - e.x, c.y - e.y);
        if (dd < bestD) { bestD = dd; tgt = c; }
      }

      if (tgt && e.fireCd <= 0 && bestD <= 230) {
        // Поворачиваемся примерно в сторону цели и выпускаем навесной удар!
        var ddx = tgt.x - e.x, ddy = tgt.y - e.y;
        e.dir = Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 'right' : 'left') : (ddy > 0 ? 'down' : 'up');
        W.snapTurn(e);
        if (W.fireArtillery) W.fireArtillery(e, tgt.x + 8, tgt.y + 8);
        e.fireCd = 3.2 + Math.random() * 1.1;
        return;
      }

      // Держим среднюю дистанцию (если слишком далеко — сближается с игроками, если вплотную — отходит/флангует)
      e.think -= dt;
      if (e.think <= 0 || e.blocked) {
        if (tgt && bestD < 64) {
          // Отступаем от игрока, чтобы не стоять в упор
          var away = [];
          if (e.x < tgt.x) away.push('left'); else away.push('right');
          if (e.y < tgt.y) away.push('up'); else away.push('down');
          var picked = null;
          for (var ai = 0; ai < away.length; ai++) if (W.dirOpen(e, away[ai])) { picked = away[ai]; break; }
          e.dir = picked || pickFlowDir(W, e, flows.toPlayers || flows.toBase, 1.4);
        } else {
          e.dir = pickFlowDir(W, e, flows.toPlayers || flows.toBase, 1.0);
        }
        W.snapTurn(e);
        e.think = 0.55 + Math.random() * 0.6;
        e.blocked = false;
      }

      var awant = e.speed * dt;
      var amoved = W.tryMove(e, e.dir, awant);
      if (amoved < awant * 0.45) e.blocked = true;
      else { e.anim += dt * 14; W.alignTank(e, dt); }
      return;
    }

    // Снайпер в фазе прицеливания (рисует лазер перед выстрелом)
    if (e.type === 'sniper' && e.aimTimer > 0) {
      e.aimTimer -= dt;
      if (e.aimTimer <= 0) {
        e.aimTimer = 0;
        e.aimLine = null;
        W.fireTank(e, { sniper: true });
      }
      return;
    }

    if (e.fireCd > 0) e.fireCd -= dt;

    // Фаза 2 босса (<55% HP): призыв 2 охранников один раз + ярость
    if (e.isBoss && !e.phase2 && e.hp <= Math.ceil(e.maxHp * 0.55)) {
      e.phase2 = true;
      e.speed = Math.round(e.speed * 1.2);
      if (W.onBossPhase2) W.onBossPhase2(e);
    }

    // Проверка снайперского выстрела
    if (e.type === 'sniper' && e.fireCd <= 0 && !e.aimTimer) {
      var lock = findSniperTarget(W, e);
      if (lock) {
        e.dir = lock.dir;
        W.snapTurn(e);
        e.aimTimer = 0.68;
        e.aimLine = { x1: e.x + 8, y1: e.y + 8, x2: lock.endX, y2: lock.endY };
        if (W.audio) W.audio.sniperLock();
        return;
      }
    }

    e.think -= dt;
    if (e.think <= 0 || e.blocked) {
      var flow;
      if (e.isBoss) {
        flow = Math.random() < 0.55 ? flows.toPlayers : flows.toBaseBoss;
      } else if (e.type === 'sapper') {
        flow = flows.toBaseBreach;
      } else if (e.type === 'fast' || e.type === 'sniper') {
        flow = Math.random() < 0.6 ? flows.toPlayers : flows.toBase;
      } else {
        flow = Math.random() < 0.42 ? flows.toPlayers : flows.toBase;
      }
      var jitter = e.type === 'sapper' ? 0.35 : e.isBoss ? 0.5 : 1.1;
      e.dir = pickFlowDir(W, e, flow || flows.toBase, jitter);
      W.snapTurn(e);
      e.think = e.isBoss ? (0.45 + Math.random() * 0.45) : (0.35 + Math.random() * 0.65);
      e.blocked = false;
    }

    var want = e.speed * dt;
    var moved = W.tryMove(e, e.dir, want);
    if (moved < want * 0.45) {
      e.blocked = true;
      // Если уткнулись в кирпич/сталь(для босса) — выстрелим!
      if (e.fireCd <= 0 && enemyShouldFire(W, e)) W.fireTank(e);
    } else {
      e.anim += dt * 16;
      W.alignTank(e, dt);
    }

    if (e.fireCd <= 0) {
      if (enemyShouldFire(W, e)) W.fireTank(e);
      else e.fireCd = 0.2;
    }
  }

  function updateAlly(W, a, dt) {
    if (a.fireCd > 0) a.fireCd -= dt;

    var cx = Math.floor((a.x + 8) / 16);
    var cy = Math.floor((a.y + 8) / 16);

    // Если союзник на одной линии с врагом без преград — поворачивается и стреляет!
    var aimDir = null;
    for (var i = 0; i < W.tanks.length; i++) {
      var e = W.tanks[i];
      if (e.kind !== 'enemy' || !e.alive || e.spawn > 0) continue;
      var half = (e.size || 16) / 2;
      var ex = Math.floor((e.x + half) / 16);
      var ey = Math.floor((e.y + half) / 16);
      var d = null;
      if (ex === cx && ey !== cy) d = ey < cy ? 'up' : 'down';
      else if (ey === cy && ex !== cx) d = ex < cx ? 'left' : 'right';
      if (!d) continue;
      var tr = traceDir(W, cx, cy, d, ex, ey, W.GW, false, false);
      if (tr.clear) {
        aimDir = d;
        break;
      }
    }

    if (aimDir) {
      a.dir = aimDir;
      W.snapTurn(a);
      if (a.fireCd <= 0) W.fireTank(a);
    }

    a.think -= dt;
    if (a.think <= 0 || a.blocked) {
      a.dir = pickFlowDir(W, a, flows.toEnemiesClean || flows.toBase, 0.45);
      W.snapTurn(a);
      a.think = 0.25 + Math.random() * 0.3;
      a.blocked = false;
    }

    var want = a.speed * dt;
    var moved = W.tryMove(a, a.dir, want);
    if (moved < want * 0.45) a.blocked = true;
    else {
      a.anim += dt * 16;
      W.alignTank(a, dt);
    }
  }

  BC.ai = {
    markDirty: markDirty,
    reset: reset,
    ensureFlows: ensureFlows,
    updateEnemy: updateEnemy,
    updateAlly: updateAlly
  };
})(window);
