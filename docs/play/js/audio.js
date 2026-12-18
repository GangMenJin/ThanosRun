/* 灭霸快跑 · 程序化音效（WebAudio，无外部音频文件） */
(function (global) {
  "use strict";

  var U = global.U;

  function SFX() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.ready = false;
  }

  SFX.prototype.init = function () {
    if (this.ready) return true;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) { this.enabled = false; return false; }
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.ready = true;
      return true;
    } catch (e) { this.enabled = false; return false; }
  };

  SFX.prototype.resume = function () {
    if (!this.ready && this.enabled) this.init();
    if (this.ready && this.ctx.state === "suspended") this.ctx.resume();
  };

  SFX.prototype.setEnabled = function (on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  };

  /* ---- 基础单元 ---- */
  SFX.prototype.tone = function (o) {
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || "square";
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    var vol = o.vol === undefined ? 0.22 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, o.dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    if (o.filter) {
      var f = ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = o.filter;
      g.connect(f); f.connect(this.master);
    } else {
      g.connect(this.master);
    }
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.02);
  };

  SFX.prototype.noise = function (o) {
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.3;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = o.type || "bandpass";
    f.frequency.setValueAtTime(o.freq || 800, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
    f.Q.value = o.q === undefined ? 1.2 : o.q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(o.vol === undefined ? 0.3 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  };

  /* ---- 具体音效 ---- */
  var S = SFX.prototype;

  S.jump = function () {
    this.tone({ type: "triangle", freq: 300, to: 760, dur: 0.17, vol: 0.2 });
    this.noise({ freq: 1400, to: 500, dur: 0.12, vol: 0.1 });
  };
  S.land = function () {
    this.noise({ freq: 260, to: 90, dur: 0.16, vol: 0.24, type: "lowpass" });
  };
  S.slide = function () {
    this.noise({ freq: 900, to: 220, dur: 0.4, vol: 0.2, q: 0.6 });
  };
  S.switchChar = function (up) {
    this.tone({ type: "sawtooth", freq: up ? 420 : 620, to: up ? 900 : 300, dur: 0.16, vol: 0.16, filter: 2600 });
    this.tone({ type: "square", freq: up ? 840 : 1240, to: up ? 1500 : 600, dur: 0.13, vol: 0.07, delay: 0.03 });
  };
  S.coin = function (step) {
    var base = 880 * Math.pow(1.0595, Math.min(12, step || 0));
    this.tone({ type: "triangle", freq: base, dur: 0.08, vol: 0.13 });
    this.tone({ type: "sine", freq: base * 2, dur: 0.06, vol: 0.07, delay: 0.04 });
  };
  S.power = function () {
    this.tone({ type: "square", freq: 220, to: 1200, dur: 0.28, vol: 0.14, filter: 4000 });
  };
  S.shield = function () {
    this.tone({ type: "sine", freq: 1200, to: 640, dur: 0.3, vol: 0.16 });
    this.tone({ type: "sine", freq: 1800, to: 960, dur: 0.26, vol: 0.08, delay: 0.05 });
  };
  S.hit = function () {
    this.noise({ freq: 500, to: 70, dur: 0.34, vol: 0.4, type: "lowpass" });
    this.tone({ type: "sawtooth", freq: 180, to: 60, dur: 0.3, vol: 0.2, filter: 900 });
  };
  S.snap = function () {
    this.noise({ freq: 3000, to: 300, dur: 0.14, vol: 0.42, q: 0.7 });
    this.tone({ type: "square", freq: 1200, to: 180, dur: 0.4, vol: 0.13, delay: 0.05, filter: 2000 });
    for (var i = 0; i < 5; i++) {
      this.tone({ type: "triangle", freq: 660 * Math.pow(1.26, i), dur: 0.2, vol: 0.09, delay: 0.12 + i * 0.07 });
    }
  };
  S.fart = function () {
    /* 经典屁声：低频锯齿 + 抖动 */
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime;
    var osc = ctx.createOscillator(), lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, t0);
    osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.55);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(26, t0);
    lfo.frequency.linearRampToValueAtTime(14, t0 + 0.5);
    lfoGain.gain.value = 34;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    f.type = "lowpass"; f.frequency.setValueAtTime(700, t0);
    f.frequency.exponentialRampToValueAtTime(200, t0 + 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    osc.connect(f); f.connect(g); g.connect(this.master);
    osc.start(t0); lfo.start(t0);
    osc.stop(t0 + 0.65); lfo.stop(t0 + 0.65);
    this.noise({ freq: 220, to: 90, dur: 0.5, vol: 0.16, type: "lowpass" });
  };
  S.alarm = function () {
    this.tone({ type: "square", freq: 780, to: 520, dur: 0.22, vol: 0.15 });
    this.tone({ type: "square", freq: 700, to: 480, dur: 0.22, vol: 0.15, delay: 0.26 });
  };
  S.gameOver = function () {
    var seq = [523, 415, 349, 262];
    for (var i = 0; i < seq.length; i++) {
      this.tone({ type: "square", freq: seq[i], dur: 0.34, vol: 0.16, delay: i * 0.17, filter: 1800 });
    }
    this.noise({ freq: 400, to: 60, dur: 0.9, vol: 0.2, type: "lowpass", delay: 0.1 });
  };
  S.ui = function () {
    this.tone({ type: "square", freq: 660, dur: 0.06, vol: 0.1 });
  };
  S.start = function () {
    var seq = [392, 523, 659, 880];
    for (var i = 0; i < seq.length; i++) {
      this.tone({ type: "triangle", freq: seq[i], dur: 0.18, vol: 0.16, delay: i * 0.08 });
    }
  };
  S.mileStone = function () {
    var seq = [659, 880, 1046];
    for (var i = 0; i < seq.length; i++) this.tone({ type: "square", freq: seq[i], dur: 0.14, vol: 0.12, delay: i * 0.07 });
  };

  global.sfx = new SFX();
})(window);
