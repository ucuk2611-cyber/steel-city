/* Процедурный чиптюн-звук на WebAudio: без внешних файлов. */
(function (global) {
  'use strict';

  var ctx = null;
  var master = null;
  var sfxBus = null;
  var musicBus = null;
  var noiseBuffer = null;

  var musicTimer = null;
  var musicStep = 0;
  var musicNextTime = 0;
  var musicOn = true;
  var muted = false;
  var musicPlaying = false;

  var STEP = 0.165;
  var LOOP = 32;
  var CHORDS = [
    [57, 60, 64, 69], // Am
    [53, 57, 60, 65], // F
    [48, 52, 55, 60], // C
    [55, 59, 62, 67]  // G
  ];
  var ARP = [0, 1, 2, 3, 2, 1, 2, 3];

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
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.55;
      sfxBus.connect(master);

      musicBus = ctx.createGain();
      musicBus.gain.value = 0.11;
      musicBus.connect(master);
    } catch (err) {
      ctx = null;
      return null;
    }
    return ctx;
  }

  function unlock() {
    ensure();
  }

  /** Полное глушение: реклама, потеря фокуса, кнопка «звук выкл». */
  function setMuted(on) {
    muted = !!on;
    if (ctx && master) {
      try {
        master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.01);
      } catch (e) {
        master.gain.value = muted ? 0 : 0.7;
      }
    }
    if (muted) stopMusic();
    else if (musicPlaying && musicOn) startMusic();
  }

  function isMuted() {
    return muted;
  }

  function getNoise() {
    if (!noiseBuffer && ctx) {
      var len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return noiseBuffer;
  }

  function tone(opts) {
    if (!ctx) return;
    var t0 = ctx.currentTime + (opts.when || 0);
    var dur = opts.dur || 0.1;
    var vol = opts.vol == null ? 0.15 : opts.vol;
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
    var vol = opts.vol == null ? 0.2 : opts.vol;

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

  // ---- Боевые звуки ----

  function shoot() {
    if (!ensure()) return;
    tone({ freq: 760, to: 230, dur: 0.09, type: 'square', vol: 0.09 });
    noise({ dur: 0.05, vol: 0.05, filter: 'highpass', freq: 2400 });
  }

  function enemyShoot() {
    if (!ensure()) return;
    tone({ freq: 330, to: 130, dur: 0.1, type: 'square', vol: 0.055 });
  }

  function brick() {
    if (!ensure()) return;
    noise({ dur: 0.09, vol: 0.16, filter: 'highpass', freq: 1700, to: 600 });
    tone({ freq: 180, to: 90, dur: 0.06, type: 'triangle', vol: 0.06 });
  }

  function steel() {
    if (!ensure()) return;
    tone({ freq: 1500, to: 640, dur: 0.07, type: 'triangle', vol: 0.1 });
    noise({ dur: 0.05, vol: 0.08, filter: 'highpass', freq: 3200 });
  }

  function hit() {
    if (!ensure()) return;
    tone({ freq: 430, to: 150, dur: 0.07, type: 'square', vol: 0.1 });
    noise({ dur: 0.06, vol: 0.1, filter: 'bandpass', freq: 900 });
  }

  function explode(big) {
    if (!ensure()) return;
    noise({ dur: big ? 0.6 : 0.34, vol: big ? 0.42 : 0.28, filter: 'lowpass', freq: 1900, to: 70 });
    tone({ freq: big ? 150 : 120, to: 32, dur: big ? 0.5 : 0.3, type: 'sawtooth', vol: big ? 0.2 : 0.12 });
  }

  function powerup() {
    if (!ensure()) return;
    var notes = [523, 659, 784, 1046];
    for (var i = 0; i < notes.length; i++) {
      tone({ freq: notes[i], dur: 0.11, type: 'square', vol: 0.09, when: i * 0.065 });
    }
  }

  function extraLife() {
    if (!ensure()) return;
    var notes = [392, 523, 659, 784, 1046];
    for (var i = 0; i < notes.length; i++) {
      tone({ freq: notes[i], dur: 0.14, type: 'triangle', vol: 0.1, when: i * 0.08 });
    }
  }

  function freeze() {
    if (!ensure()) return;
    tone({ freq: 1400, to: 2600, dur: 0.35, type: 'sine', vol: 0.1 });
    tone({ freq: 2100, to: 900, dur: 0.4, type: 'triangle', vol: 0.06, when: 0.05 });
  }

  function spawn() {
    if (!ensure()) return;
    tone({ freq: 320, to: 780, dur: 0.16, type: 'square', vol: 0.055 });
  }

  function select() {
    if (!ensure()) return;
    tone({ freq: 880, dur: 0.06, type: 'square', vol: 0.07 });
  }

  function pause() {
    if (!ensure()) return;
    tone({ freq: 520, to: 320, dur: 0.12, type: 'square', vol: 0.07 });
  }

  function stageStart() {
    if (!ensure()) return;
    tone({ freq: 392, dur: 0.12, type: 'square', vol: 0.09 });
    tone({ freq: 523, dur: 0.12, type: 'square', vol: 0.09, when: 0.12 });
    tone({ freq: 659, dur: 0.18, type: 'square', vol: 0.09, when: 0.24 });
    tone({ freq: 784, dur: 0.3, type: 'triangle', vol: 0.08, when: 0.36 });
  }

  function stageClear() {
    if (!ensure()) return;
    var seq = [523, 659, 784, 1046, 784, 1046];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.13, type: 'square', vol: 0.09, when: i * 0.11 });
    }
  }

  function gameOver() {
    if (!ensure()) return;
    var seq = [392, 370, 349, 330, 262, 196];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: i === seq.length - 1 ? 0.6 : 0.18, type: 'triangle', vol: 0.12, when: i * 0.16 });
    }
  }

  function menuMove() {
    if (!ensure()) return;
    tone({ freq: 660, dur: 0.045, type: 'square', vol: 0.045 });
  }

  function coin() {
    if (!ensure()) return;
    tone({ freq: 1320, dur: 0.07, type: 'square', vol: 0.055 });
    tone({ freq: 1760, dur: 0.1, type: 'square', vol: 0.05, when: 0.06 });
  }

  function buy() {
    if (!ensure()) return;
    var seq = [523, 659, 784, 1046];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.12, type: 'triangle', vol: 0.1, when: i * 0.07 });
    }
  }

  function error() {
    if (!ensure()) return;
    tone({ freq: 160, to: 110, dur: 0.14, type: 'square', vol: 0.08 });
  }

  function ability() {
    if (!ensure()) return;
    tone({ freq: 520, to: 880, dur: 0.14, type: 'square', vol: 0.08 });
    tone({ freq: 1040, dur: 0.12, type: 'triangle', vol: 0.06, when: 0.08 });
  }

  function shieldOn() {
    if (!ensure()) return;
    tone({ freq: 660, to: 1320, dur: 0.22, type: 'sine', vol: 0.1 });
    tone({ freq: 990, dur: 0.2, type: 'triangle', vol: 0.06, when: 0.1 });
  }

  function baseShield() {
    if (!ensure()) return;
    tone({ freq: 240, to: 480, dur: 0.18, type: 'square', vol: 0.09 });
    noise({ dur: 0.2, vol: 0.12, filter: 'bandpass', freq: 1800, to: 700 });
  }

  function airstrike() {
    if (!ensure()) return;
    noise({ dur: 1.3, vol: 0.16, filter: 'bandpass', freq: 700, to: 180, q: 1.2 });
    tone({ freq: 240, to: 80, dur: 1.1, type: 'sawtooth', vol: 0.07 });
  }

  function ally() {
    if (!ensure()) return;
    var seq = [392, 523, 659];
    for (var i = 0; i < seq.length; i++) {
      tone({ freq: seq[i], dur: 0.16, type: 'triangle', vol: 0.09, when: i * 0.09 });
    }
  }

  // ---- Музыка ----

  function scheduleStep(index, at) {
    var when = at - ctx.currentTime;
    var bar = Math.floor(index / 8) % 4;
    var chord = CHORDS[bar];
    var arpNote = chord[ARP[index % 8]] + 12;

    tone({
      freq: midi(arpNote),
      dur: STEP * 0.72,
      type: 'square',
      vol: 0.1,
      when: when,
      bus: musicBus
    });

    if (index % 2 === 0) {
      tone({
        freq: midi(chord[0] - 12),
        dur: STEP * 1.7,
        type: 'triangle',
        vol: 0.22,
        when: when,
        bus: musicBus
      });
    }

    if (index % 4 === 2) {
      noise({
        dur: 0.04,
        vol: 0.03,
        filter: 'highpass',
        freq: 6000,
        when: when,
        bus: musicBus
      });
    }
  }

  function schedule() {
    if (!ctx) return;
    var horizon = ctx.currentTime + 0.25;
    var guard = 0;
    while (musicNextTime < horizon && guard++ < 24) {
      scheduleStep(musicStep, musicNextTime);
      musicStep = (musicStep + 1) % LOOP;
      musicNextTime += STEP;
    }
  }

  function startMusic() {
    musicPlaying = true;
    if (!musicOn) return;
    if (muted) return;
    if (!ensure()) return;
    if (musicTimer) return;
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    musicStep = 0;
    musicNextTime = ctx.currentTime + 0.12;
    schedule();
    musicTimer = global.setInterval(schedule, 60);
  }

  function stopMusic() {
    musicPlaying = false;
    if (musicTimer) {
      global.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function isMusicOn() {
    return musicOn;
  }

  function setMusicOn(on) {
    musicOn = !!on;
    if (!musicOn) stopMusic();
    else if (musicPlaying) startMusic();
  }

  function toggleMusic() {
    if (musicOn && !muted && !musicPlaying) startMusic();
    else setMusicOn(!musicOn);
    return musicOn;
  }

  global.BC = global.BC || {};
  global.BC.audio = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    shoot: shoot,
    enemyShoot: enemyShoot,
    brick: brick,
    steel: steel,
    hit: hit,
    explode: explode,
    powerup: powerup,
    extraLife: extraLife,
    freeze: freeze,
    spawn: spawn,
    select: select,
    pause: pause,
    stageStart: stageStart,
    stageClear: stageClear,
    gameOver: gameOver,
    menuMove: menuMove,
    coin: coin,
    buy: buy,
    error: error,
    ability: ability,
    shieldOn: shieldOn,
    baseShield: baseShield,
    airstrike: airstrike,
    ally: ally,
    startMusic: startMusic,
    stopMusic: stopMusic,
    isMusicOn: isMusicOn,
    setMusicOn: setMusicOn,
    toggleMusic: toggleMusic
  };
})(window);
