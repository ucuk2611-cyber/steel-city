/* Процедурный чиптюн-звук на WebAudio:
   - Раздельное управление музыкой и SFX
   - DynamicsCompressorNode + троттлинг SFX (без клиппинга при авиаударе)
   - 4 музыкальные темы (menu / battle / fortress / boss)
   - Исправлен баг setMuted / musicDesired / toggleMusic */
(function (global) {
  'use strict';

  var ctx = null;
  var master = null;
  var comp = null;
  var sfxBus = null;
  var musicBus = null;
  var noiseBuffer = null;

  var musicTimer = null;
  var musicStep = 0;
  var musicNextTime = 0;
  var musicOn = true;
  var sfxOn = true;
  var muted = false;
  var musicDesired = false; // Должна ли играть музыка (сохраняется при mute!)
  var currentTrack = 'battle';
  var lastSfxAt = {};
  var engineOsc = null;
  var engineGain = null;
  var engineMoving = false;

  // 4 музыкальные темы (по 32/64 шага)
  var TRACKS = {
    menu: {
      step: 0.21,
      loop: 32,
      chords: [
        [45, 52, 57, 60], // Am
        [41, 48, 53, 57], // F
        [48, 52, 55, 60], // C
        [43, 50, 55, 59]  // G
      ],
      arp: [0, 1, 2, 3, 2, 1, 3, 2],
      lead: [69, 0, 72, 0, 76, 0, 72, 0, 65, 0, 69, 0, 72, 0, 69, 0, 64, 0, 67, 0, 72, 0, 67, 0, 67, 0, 71, 0, 74, 0, 71, 0],
      vol: 0.085
    },
    battle: {
      step: 0.145,
      loop: 32,
      chords: [
        [57, 60, 64, 69], // Am
        [53, 57, 60, 65], // F
        [48, 52, 55, 60], // C
        [55, 59, 62, 67]  // G
      ],
      arp: [0, 2, 1, 3, 2, 1, 2, 3],
      lead: [69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 65, 69, 72, 0, 69, 0, 72, 0, 76, 79, 76, 0, 72, 0, 74, 72, 71, 67, 71, 0, 74, 0],
      vol: 0.11
    },
    fortress: {
      step: 0.15,
      loop: 32,
      chords: [
        [50, 53, 57, 62], // Dm
        [46, 50, 53, 58], // Bb
        [48, 52, 55, 60], // C
        [45, 49, 52, 57]  // A
      ],
      arp: [0, 1, 0, 2, 3, 2, 1, 2],
      lead: [62, 0, 65, 0, 69, 65, 62, 0, 70, 0, 69, 65, 62, 0, 65, 0, 67, 0, 72, 0, 70, 67, 64, 0, 69, 0, 73, 0, 76, 0, 73, 0],
      vol: 0.11
    },
    boss: {
      step: 0.12,
      loop: 32,
      chords: [
        [52, 55, 59, 64], // Em
        [53, 57, 60, 65], // F
        [52, 55, 59, 64], // Em
        [50, 54, 57, 62]  // D
      ],
      arp: [0, 3, 2, 3, 1, 3, 2, 1],
      lead: [76, 76, 0, 79, 76, 0, 74, 71, 77, 77, 0, 81, 77, 0, 76, 72, 76, 0, 79, 83, 81, 79, 76, 0, 74, 74, 78, 74, 71, 0, 74, 0],
      vol: 0.12
    }
  };

  function midi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 8;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;

      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.72;
      comp.connect(master);
      master.connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = sfxOn ? 0.58 : 0;
      sfxBus.connect(comp);

      musicBus = ctx.createGain();
      musicBus.gain.value = musicOn ? 0.12 : 0;
      musicBus.connect(comp);
    } catch (err) {
      ctx = null;
      return null;
    }
    return ctx;
  }

  function unlock() {
    ensure();
    if (musicDesired && musicOn && !muted && !musicTimer) {
      beginMusicLoop();
    }
  }

  function canPlay(tag, minGapMs) {
    if (!sfxOn || muted) return false;
    var now = Date.now();
    var prev = lastSfxAt[tag] || 0;
    if (now - prev < (minGapMs || 40)) return false;
    lastSfxAt[tag] = now;
    return true;
  }

  function setMuted(on) {
    muted = !!on;
    if (ctx && master) {
      try {
        master.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.015);
      } catch (e) {
        master.gain.value = muted ? 0 : 0.72;
      }
    }
    if (muted) {
      clearMusicTimer();
      stopEngine();
    } else if (musicDesired && musicOn) {
      beginMusicLoop();
    }
  }

  function isMuted() {
    return muted;
  }

  function getNoise() {
    if (!noiseBuffer && ctx) {
      var len = Math.floor(ctx.sampleRate * 0.65);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  function tone(opts) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (opts.when || 0);
    var dur = opts.dur || 0.1;
    var vol = opts.vol == null ? 0.14 : opts.vol;
    var bus = opts.bus || sfxBus;

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = opts.type || 'square';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
    if (opts.to) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(opts) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (opts.when || 0);
    var dur = opts.dur || 0.15;
    var vol = opts.vol == null ? 0.18 : opts.vol;

    var src = ctx.createBufferSource();
    src.buffer = getNoise();

    var filter = ctx.createBiquadFilter();
    filter.type = opts.filter || 'lowpass';
    filter.frequency.setValueAtTime(opts.freq || 1200, t0);
    if (opts.to) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t0 + dur);
    }
    filter.Q.value = opts.q || 0.8;

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(opts.bus || sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // ---- Рокот двигателя (тихий и мягкий) ----

  function setEngineActive(moving) {
    engineMoving = !!moving;
    if (!sfxOn || muted || !ctx || !engineMoving) {
      if (engineGain && ctx) {
        try { engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04); } catch (e) {}
      }
      return;
    }
    if (!engineOsc) {
      try {
        engineOsc = ctx.createOscillator();
        var filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 140;
        engineGain = ctx.createGain();
        engineGain.gain.value = 0.0001;
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.value = 46;
        engineOsc.connect(filt);
        filt.connect(engineGain);
        engineGain.connect(sfxBus);
        engineOsc.start();
      } catch (e) {
        engineOsc = null;
        return;
      }
    }
    try {
      engineGain.gain.setTargetAtTime(0.032, ctx.currentTime, 0.03);
    } catch (e) {}
  }

  function stopEngine() {
    engineMoving = false;
    if (engineGain && ctx) {
      try { engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02); } catch (e) {}
    }
  }

  // ---- SFX ----

  function shoot() {
    if (!canPlay('shoot', 35) || !ensure()) return;
    tone({ freq: 760, to: 220, dur: 0.085, type: 'square', vol: 0.09 });
    noise({ dur: 0.045, vol: 0.05, filter: 'highpass', freq: 2400 });
  }

  function enemyShoot() {
    if (!canPlay('eshoot', 55) || !ensure()) return;
    tone({ freq: 330, to: 130, dur: 0.09, type: 'square', vol: 0.055 });
  }

  function sniperLock() {
    if (!canPlay('slock', 120) || !ensure()) return;
    tone({ freq: 1200, to: 1850, dur: 0.14, type: 'sine', vol: 0.07 });
  }

  function sniperShot() {
    if (!canPlay('sshot', 70) || !ensure()) return;
    tone({ freq: 1450, to: 190, dur: 0.13, type: 'sawtooth', vol: 0.11 });
    noise({ dur: 0.08, vol: 0.09, filter: 'highpass', freq: 2800 });
  }

  function brick() {
    if (!canPlay('brick', 40) || !ensure()) return;
    noise({ dur: 0.085, vol: 0.15, filter: 'highpass', freq: 1700, to: 600 });
    tone({ freq: 180, to: 85, dur: 0.06, type: 'triangle', vol: 0.06 });
  }

  function steel() {
    if (!canPlay('steel', 45) || !ensure()) return;
    tone({ freq: 1520, to: 660, dur: 0.07, type: 'triangle', vol: 0.1 });
    noise({ dur: 0.045, vol: 0.07, filter: 'highpass', freq: 3400 });
  }

  function steelBreak() {
    if (!canPlay('sbreak', 60) || !ensure()) return;
    tone({ freq: 620, to: 120, dur: 0.14, type: 'sawtooth', vol: 0.12 });
    noise({ dur: 0.14, vol: 0.18, filter: 'bandpass', freq: 1600, to: 420 });
  }

  function hit() {
    if (!canPlay('hit', 40) || !ensure()) return;
    tone({ freq: 430, to: 150, dur: 0.07, type: 'square', vol: 0.1 });
    noise({ dur: 0.055, vol: 0.09, filter: 'bandpass', freq: 900 });
  }

  function explode(big) {
    if (!canPlay(big ? 'explBig' : 'expl', big ? 80 : 50) || !ensure()) return;
    noise({ dur: big ? 0.56 : 0.3, vol: big ? 0.38 : 0.25, filter: 'lowpass', freq: 1850, to: 65 });
    tone({ freq: big ? 145 : 120, to: 30, dur: big ? 0.48 : 0.28, type: 'sawtooth', vol: big ? 0.19 : 0.12 });
  }

  function barrel() {
    if (!canPlay('barrel', 70) || !ensure()) return;
    noise({ dur: 0.48, vol: 0.36, filter: 'lowpass', freq: 2400, to: 90 });
    tone({ freq: 220, to: 36, dur: 0.42, type: 'sawtooth', vol: 0.2 });
    tone({ freq: 520, to: 110, dur: 0.18, type: 'square', vol: 0.09, when: 0.03 });
  }

  function powerup() {
    if (!canPlay('pu', 60) || !ensure()) return;
    var notes = [523, 659, 784, 1046];
    for (var i = 0; i < notes.length; i++) {
      tone({ freq: notes[i], dur: 0.1, type: 'square', vol: 0.085, when: i * 0.06 });
    }
  }

  function starUp() {
    if (!canPlay('star', 80) || !ensure()) return;
    var notes = [523, 659, 784, 1046, 1318];
    for (var i = 0; i < notes.length; i++) {
      tone({ freq: notes[i], dur: 0.12, type: 'triangle', vol: 0.11, when: i * 0.055 });
    }
  }

  function extraLife() {
    if (!canPlay('life', 120) || !ensure()) return;
    var notes = [392, 523, 659, 784, 1046];
    for (var i = 0; i < notes.length; i++) {
      tone({ freq: notes[i], dur: 0.13, type: 'triangle', vol: 0.1, when: i * 0.075 });
    }
  }

  function freeze() {
    if (!canPlay('freeze', 120) || !ensure()) return;
    tone({ freq: 1400, to: 2600, dur: 0.32, type: 'sine', vol: 0.1 });
    tone({ freq: 2100, to: 900, dur: 0.36, type: 'triangle', vol: 0.06, when: 0.05 });
  }

  function spawn() {
    if (!canPlay('spawn', 80) || !ensure()) return;
    tone({ freq: 310, to: 760, dur: 0.14, type: 'square', vol: 0.05 });
  }

  function bossWarn() {
    if (!canPlay('bwarn', 300) || !ensure()) return;
    for (var i = 0; i < 3; i++) {
      tone({ freq: 220, to: 140, dur: 0.22, type: 'sawtooth', vol: 0.13, when: i * 0.28 });
    }
  }

  function bossPhase() {
    if (!canPlay('bphase', 200) || !ensure()) return;
    tone({ freq: 180, to: 520, dur: 0.32, type: 'sawtooth', vol: 0.14 });
    noise({ dur: 0.35, vol: 0.2, filter: 'bandpass', freq: 1200, to: 300 });
  }

  function select() {
    if (!canPlay('sel', 30) || !ensure()) return;
    tone({ freq: 880, dur: 0.055, type: 'square', vol: 0.07 });
  }

  function pause() {
    if (!canPlay('pause', 60) || !ensure()) return;
    tone({ freq: 520, to: 320, dur: 0.11, type: 'square', vol: 0.07 });
  }

  function stageStart() {
    if (!canPlay('stStart', 150) || !ensure()) return;
    tone({ freq: 392, dur: 0.11, type: 'square', vol: 0.09 });
    tone({ freq: 523, dur: 0.11, type: 'square', vol: 0.09, when: 0.11 });
    tone({ freq: 659, dur: 0.16, type: 'square', vol: 0.09, when: 0.22 });
    tone({ freq: 784, dur: 0.28, type: 'triangle', vol: 0.09, when: 0.34 });
  }

  function stageClear() {
    if (!canPlay('stClr', 200) || !ensure()) return;
    var seq = [523, 659, 784, 1046, 784, 1046];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.13, type: 'square', vol: 0.09, when: i * 0.1 });
    }
  }

  function gameOver() {
    if (!canPlay('go', 200) || !ensure()) return;
    var seq = [392, 370, 349, 330, 262, 196];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: i === seq.length - 1 ? 0.55 : 0.16, type: 'triangle', vol: 0.12, when: i * 0.15 });
    }
  }

  function menuMove() {
    if (!canPlay('mm', 25) || !ensure()) return;
    tone({ freq: 660, dur: 0.04, type: 'square', vol: 0.045 });
  }

  function coin() {
    if (!canPlay('coin', 50) || !ensure()) return;
    tone({ freq: 1320, dur: 0.065, type: 'square', vol: 0.055 });
    tone({ freq: 1760, dur: 0.09, type: 'square', vol: 0.05, when: 0.055 });
  }

  function buy() {
    if (!canPlay('buy', 80) || !ensure()) return;
    var seq = [523, 659, 784, 1046];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.11, type: 'triangle', vol: 0.1, when: i * 0.065 });
    }
  }

  function perk() {
    if (!canPlay('perk', 100) || !ensure()) return;
    var seq = [440, 554, 659, 880, 1108];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.11, type: 'square', vol: 0.08, when: i * 0.055 });
    }
  }

  function error() {
    if (!canPlay('err', 60) || !ensure()) return;
    tone({ freq: 160, to: 105, dur: 0.13, type: 'square', vol: 0.08 });
  }

  function ability() {
    if (!canPlay('ab', 60) || !ensure()) return;
    tone({ freq: 520, to: 880, dur: 0.13, type: 'square', vol: 0.08 });
    tone({ freq: 1040, dur: 0.11, type: 'triangle', vol: 0.06, when: 0.07 });
  }

  function shieldOn() {
    if (!canPlay('sh', 80) || !ensure()) return;
    tone({ freq: 660, to: 1320, dur: 0.2, type: 'sine', vol: 0.1 });
    tone({ freq: 990, dur: 0.18, type: 'triangle', vol: 0.06, when: 0.09 });
  }

  function baseShield() {
    if (!canPlay('bsh', 80) || !ensure()) return;
    tone({ freq: 240, to: 480, dur: 0.17, type: 'square', vol: 0.09 });
    noise({ dur: 0.18, vol: 0.11, filter: 'bandpass', freq: 1800, to: 700 });
  }

  function airstrike() {
    if (!canPlay('air', 200) || !ensure()) return;
    noise({ dur: 1.25, vol: 0.15, filter: 'bandpass', freq: 720, to: 180, q: 1.2 });
    tone({ freq: 240, to: 85, dur: 1.05, type: 'sawtooth', vol: 0.07 });
  }

  function ally() {
    if (!canPlay('ally', 100) || !ensure()) return;
    var seq = [392, 523, 659];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.15, type: 'triangle', vol: 0.09, when: i * 0.08 });
    }
  }

  function paint() {
    if (!canPlay('paint', 35) || !ensure()) return;
    tone({ freq: 520, dur: 0.03, type: 'triangle', vol: 0.04 });
  }

  // ---- Музыка ----

  function scheduleStep(index, at) {
    var tr = TRACKS[currentTrack] || TRACKS.battle;
    var when = Math.max(0, at - ctx.currentTime);
    var bar = Math.floor(index / 8) % tr.chords.length;
    var chord = tr.chords[bar];
    var arpNote = chord[tr.arp[index % 8]] + 12;

    tone({
      freq: midi(arpNote),
      dur: tr.step * 0.7,
      type: 'square',
      vol: tr.vol * 0.75,
      when: when,
      bus: musicBus
    });

    if (tr.lead && tr.lead[index % tr.lead.length]) {
      tone({
        freq: midi(tr.lead[index % tr.lead.length]),
        dur: tr.step * 0.85,
        type: currentTrack === 'boss' ? 'sawtooth' : 'square',
        vol: tr.vol * 0.65,
        when: when,
        bus: musicBus
      });
    }

    if (index % 2 === 0) {
      tone({
        freq: midi(chord[0] - 12),
        dur: tr.step * 1.65,
        type: 'triangle',
        vol: tr.vol * 1.8,
        when: when,
        bus: musicBus
      });
    }

    if (index % 4 === 2) {
      noise({
        dur: 0.038,
        vol: tr.vol * 0.25,
        filter: 'highpass',
        freq: 6200,
        when: when,
        bus: musicBus
      });
    }
  }

  function schedule() {
    if (!ctx) return;
    var tr = TRACKS[currentTrack] || TRACKS.battle;
    var horizon = ctx.currentTime + 0.24;
    var guard = 0;
    while (musicNextTime < horizon && guard++ < 24) {
      scheduleStep(musicStep, musicNextTime);
      musicStep = (musicStep + 1) % tr.loop;
      musicNextTime += tr.step;
    }
  }

  function clearMusicTimer() {
    if (musicTimer) {
      global.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function beginMusicLoop() {
    if (!musicOn || muted) return;
    if (!ensure()) return;
    if (musicTimer) return;
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    musicStep = 0;
    musicNextTime = ctx.currentTime + 0.08;
    schedule();
    musicTimer = global.setInterval(schedule, 55);
  }

  function startMusic(track) {
    if (track && TRACKS[track] && track !== currentTrack) {
      currentTrack = track;
      clearMusicTimer();
    }
    musicDesired = true;
    beginMusicLoop();
  }

  function stopMusic() {
    musicDesired = false;
    clearMusicTimer();
    stopEngine();
  }

  function isMusicOn() {
    return musicOn;
  }

  function setMusicOn(on) {
    musicOn = !!on;
    if (musicBus && ctx) {
      try { musicBus.gain.setTargetAtTime(musicOn ? 0.12 : 0, ctx.currentTime, 0.02); } catch (e) {}
    }
    if (!musicOn) clearMusicTimer();
    else if (musicDesired && !muted) beginMusicLoop();
  }

  function toggleMusic() {
    setMusicOn(!musicOn);
    return musicOn;
  }

  function isSfxOn() {
    return sfxOn;
  }

  function setSfxOn(on) {
    sfxOn = !!on;
    if (sfxBus && ctx) {
      try { sfxBus.gain.setTargetAtTime(sfxOn ? 0.58 : 0, ctx.currentTime, 0.02); } catch (e) {}
    }
    if (!sfxOn) stopEngine();
  }

  function toggleSfx() {
    setSfxOn(!sfxOn);
    return sfxOn;
  }

  global.BC = global.BC || {};
  global.BC.audio = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    setEngineActive: setEngineActive,
    stopEngine: stopEngine,
    shoot: shoot,
    enemyShoot: enemyShoot,
    sniperLock: sniperLock,
    sniperShot: sniperShot,
    brick: brick,
    steel: steel,
    steelBreak: steelBreak,
    hit: hit,
    explode: explode,
    barrel: barrel,
    powerup: powerup,
    starUp: starUp,
    extraLife: extraLife,
    freeze: freeze,
    spawn: spawn,
    bossWarn: bossWarn,
    bossPhase: bossPhase,
    select: select,
    pause: pause,
    stageStart: stageStart,
    stageClear: stageClear,
    gameOver: gameOver,
    menuMove: menuMove,
    coin: coin,
    buy: buy,
    perk: perk,
    error: error,
    ability: ability,
    shieldOn: shieldOn,
    baseShield: baseShield,
    airstrike: airstrike,
    ally: ally,
    paint: paint,
    startMusic: startMusic,
    stopMusic: stopMusic,
    isMusicOn: isMusicOn,
    setMusicOn: setMusicOn,
    toggleMusic: toggleMusic,
    isSfxOn: isSfxOn,
    setSfxOn: setSfxOn,
    toggleSfx: toggleSfx
  };
})(window);
