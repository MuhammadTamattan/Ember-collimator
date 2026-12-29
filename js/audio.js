/* ============================================================================
   G1582: EMBER COLLIMATOR — Procedural Web Audio Engine
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.unlocked = false;

      // Continuous beam oscillator nodes
      this.beamGain = null;
      this.beamOsc1 = null;
      this.beamOsc2 = null;
      this.beamFilter = null;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.34;
        this.master.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(1.2);
        this._initBeamHum();
        this._initForgeAmbiance();
        this.unlocked = true;
      } catch (_) {
        // Audio unavailable (e.g. headless browser)
      }
    }

    _createNoiseBuffer(seconds) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _initBeamHum() {
      this.beamGain = this.ctx.createGain();
      this.beamGain.gain.value = 0;

      this.beamFilter = this.ctx.createBiquadFilter();
      this.beamFilter.type = 'lowpass';
      this.beamFilter.frequency.value = 260;
      this.beamFilter.Q.value = 4.5;

      this.beamOsc1 = this.ctx.createOscillator();
      this.beamOsc1.type = 'sawtooth';
      this.beamOsc1.frequency.value = 82;

      this.beamOsc2 = this.ctx.createOscillator();
      this.beamOsc2.type = 'triangle';
      this.beamOsc2.frequency.value = 164;

      this.beamOsc1.connect(this.beamFilter);
      this.beamOsc2.connect(this.beamFilter);
      this.beamFilter.connect(this.beamGain);
      this.beamGain.connect(this.master);

      this.beamOsc1.start();
      this.beamOsc2.start();
    }

    _initForgeAmbiance() {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 145;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.055;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
    }

    playGearTick() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.04);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.03);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    updateBeam(focus, heat, prismActive, isPlaying) {
      if (!this.unlocked || !this.beamGain) return;
      const now = this.ctx.currentTime;
      if (!isPlaying || focus < 0.06) {
        this.beamGain.gain.setTargetAtTime(0, now, 0.05);
        return;
      }
      const vol = 0.04 + focus * 0.17 + (prismActive ? 0.07 : 0);
      const baseFreq = 76 + focus * 95 + heat * 65 + (prismActive ? 42 : 0);
      const cutoff = 280 + focus * 1450 + heat * 900 + (prismActive ? 900 : 0);

      this.beamGain.gain.setTargetAtTime(vol, now, 0.04);
      this.beamOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.beamOsc2.frequency.setTargetAtTime(baseFreq * (prismActive ? 1.5 : 2.0), now, 0.04);
      this.beamFilter.frequency.setTargetAtTime(cutoff, now, 0.04);
    }

    playMoteCollect(combo) {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const pitch = 520 + Math.min(combo, 8) * 62 + Math.random() * 40;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.38, now + 0.09);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playEnemyKill(big) {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;

      // Low forge pop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(big ? 160 : 220, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + (big ? 0.34 : 0.18));
      gain.gain.setValueAtTime(big ? 0.32 : 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.38 : 0.2));
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + (big ? 0.4 : 0.22));

      // Filtered sizzle burst
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(big ? 950 : 1600, now);
        filter.Q.value = 1.4;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(big ? 0.24 : 0.13, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.28 : 0.14));
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.master);
        src.start(now);
        src.stop(now + (big ? 0.3 : 0.16));
      }
    }

    playPrismChime() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const freqs = [880, 1320];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f + Math.random() * 18, now + idx * 0.025);
        gain.gain.setValueAtTime(0.001, now + idx * 0.025);
        gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.025 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.28);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + idx * 0.025);
        osc.stop(now + idx * 0.025 + 0.3);
      });
    }

    playVent(perfect) {
      if (!this.unlocked || this.muted || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(perfect ? 2600 : 1200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.38);
      filter.Q.value = perfect ? 2.2 : 1.0;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(perfect ? 0.2 : 0.24, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + 0.42);

      if (perfect) {
        const osc = this.ctx.createOscillator();
        const oGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(990, now + 0.16);
        oGain.gain.setValueAtTime(0.12, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(oGain);
        oGain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    }

    playNova() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.55);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.55);

      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.64);

      // Glass harmonic shimmer
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(520, now);
      shimmer.frequency.exponentialRampToValueAtTime(1240, now + 0.4);
      sGain.gain.setValueAtTime(0.15, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      shimmer.connect(sGain);
      sGain.connect(this.master);
      shimmer.start(now);
      shimmer.stop(now + 0.46);
    }

    playCoreHit() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
    }

    playStageUp() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [330, 440, 554.37, 659.25];
      notes.forEach((freq, i) => {
        const t = now + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    }
  }

  EC.SoundEngine = SoundEngine;
})(window.EmberCollimator);
