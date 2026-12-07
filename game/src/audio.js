// The Vela Drift — Starfall Salvage: sound.
// One job: every sound the game makes, synthesised with WebAudio, no files.
// Silent (a no-op) where there is no AudioContext, so headless tests still run.

(function () {
  'use strict';

  function SoundBank() {
    this.ctx = null;
    this.muted = false;
    this._alarmOn = false;
  }

  SoundBank.prototype._ensure = function () {
    if (this.ctx) return this.ctx;
    var AC = (typeof window !== 'undefined') &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
    }
    return this.ctx;
  };

  // One short tone: frequency slide, gain envelope, then silence.
  SoundBank.prototype._tone = function (freqFrom, freqTo, seconds, type, gain) {
    if (this.muted) return;
    var ctx = this._ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var t0 = ctx.currentTime;
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    amp.gain.setValueAtTime(gain || 0.08, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  };

  SoundBank.prototype.click = function () { this._tone(660, 520, 0.07, 'square', 0.05); };
  SoundBank.prototype.pickup = function () { this._tone(520, 980, 0.16, 'sine', 0.09); };
  SoundBank.prototype.scan = function () { this._tone(300, 620, 0.5, 'triangle', 0.05); };
  SoundBank.prototype.scanDone = function () {
    this._tone(620, 620, 0.1, 'sine', 0.09);
    var self = this;
    setTimeout(function () { self._tone(930, 930, 0.18, 'sine', 0.09); }, 110);
  };
  SoundBank.prototype.dock = function () {
    this._tone(392, 392, 0.12, 'sine', 0.09);
    var self = this;
    setTimeout(function () { self._tone(523, 523, 0.12, 'sine', 0.09); }, 130);
    setTimeout(function () { self._tone(659, 659, 0.22, 'sine', 0.09); }, 260);
  };
  SoundBank.prototype.bump = function () { this._tone(140, 60, 0.22, 'sawtooth', 0.12); };
  SoundBank.prototype.alarm = function () { this._tone(880, 660, 0.18, 'square', 0.05); };
  SoundBank.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self._tone(f, f, 0.25, 'sine', 0.1); }, i * 140);
    });
  };
  SoundBank.prototype.lose = function () {
    this._tone(320, 90, 0.9, 'sawtooth', 0.1);
  };

  // A soft thrust hum while a thrust key is held; call every frame, it
  // keeps one oscillator alive instead of starting a new tone per frame.
  SoundBank.prototype.thrust = function (on) {
    if (this.muted || !on) {
      if (this._thrustOsc) {
        try { this._thrustOsc.stop(); } catch (e) { /* already stopped */ }
        this._thrustOsc = null;
      }
      return;
    }
    var ctx = this._ensure();
    if (!ctx || this._thrustOsc) return;
    if (ctx.state === 'suspended') ctx.resume();
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, ctx.currentTime);
    amp.gain.setValueAtTime(0.03, ctx.currentTime);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    this._thrustOsc = osc;
  };

  SoundBank.prototype.toggleMute = function () {
    this.muted = !this.muted;
    if (this.muted) this.thrust(false);
    return this.muted;
  };

  globalThis.VelaAudio = { SoundBank: SoundBank };
})();
