/**
 * Procedural Web Audio Synthesizer for Conduit Spectroscope.
 * Zero external audio assets required; handles browser autoplay unlock,
 * mute persistence, and distinct cues for UI, optics, polarity, and voltage surges.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  const AUDIO_STORAGE_KEY = 'conduit_spectroscope_audio_v1';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.28;
      this._loadPreference();
    }

    _loadPreference() {
      try {
        const raw = global.localStorage.getItem(AUDIO_STORAGE_KEY);
        if (raw === 'muted') {
          this.muted = true;
        } else if (raw === 'on') {
          this.muted = false;
        }
      } catch (_err) {
        // Ignore storage errors in restricted environments
      }
    }

    _savePreference() {
      try {
        global.localStorage.setItem(AUDIO_STORAGE_KEY, this.muted ? 'muted' : 'on');
      } catch (_err) {
        // Ignore storage errors
      }
    }

    /** Unlocks Web Audio context on first user gesture. */
    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch (_err) {
        this.ctx = null;
      }
    }

    isMuted() {
      return this.muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      this._savePreference();
      if (!this.muted) {
        this.unlock();
        this.playUiClick();
      }
      return this.muted;
    }

    _playTone(freq, duration, type, gainScale, delay, slideTo) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx || this.ctx.state === 'closed') return;

      try {
        const now = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const peak = Math.max(0.001, this.volume * (gainScale !== undefined ? gainScale : 1));

        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo && slideTo > 0) {
          osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.02, duration));

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.03);
      } catch (_err) {
        // Ignore transient audio scheduling issues
      }
    }

    playUiMove() {
      this._playTone(520, 0.045, 'triangle', 0.22);
    }

    playUiClick() {
      this._playTone(660, 0.06, 'triangle', 0.32, 0, 880);
    }

    playDenied() {
      this._playTone(185, 0.14, 'sawtooth', 0.28, 0, 140);
    }

    playNodeCollect(index) {
      const base = 523.25 * Math.pow(1.06, (index || 0) % 7);
      this._playTone(base, 0.12, 'sine', 0.42, 0, base * 1.25);
      this._playTone(base * 1.5, 0.16, 'triangle', 0.26, 0.055);
    }

    playCollision() {
      this._playTone(120, 0.09, 'square', 0.18, 0, 68);
    }

    playBridgeStable() {
      this._playTone(392, 0.18, 'triangle', 0.35, 0);
      this._playTone(493.88, 0.2, 'triangle', 0.35, 0.07);
      this._playTone(587.33, 0.28, 'sine', 0.38, 0.14);
    }

    playBridgeMismatch() {
      this._playTone(220, 0.16, 'sawtooth', 0.28, 0, 165);
      this._playTone(180, 0.18, 'sawtooth', 0.22, 0.08, 120);
    }

    playLockUnlocked() {
      this._playTone(440, 0.16, 'sine', 0.38, 0);
      this._playTone(554.37, 0.18, 'sine', 0.38, 0.07);
      this._playTone(659.25, 0.22, 'triangle', 0.36, 0.14);
      this._playTone(880, 0.34, 'sine', 0.32, 0.21);
    }

    playSurgeWarning() {
      this._playTone(620, 0.11, 'triangle', 0.26, 0);
      this._playTone(620, 0.11, 'triangle', 0.26, 0.16);
    }

    playSurgeStart() {
      this._playTone(190, 0.28, 'sawtooth', 0.24, 0, 92);
      this._playTone(960, 0.16, 'square', 0.14, 0.02, 420);
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._playTone(n, 0.26, 'triangle', 0.36, i * 0.09);
      });
    }

    playGameOver() {
      const notes = [329.63, 277.18, 220, 164.81];
      notes.forEach((n, i) => {
        this._playTone(n, 0.24, 'sawtooth', 0.24, i * 0.11, n * 0.92);
      });
    }
  }

  Conduit.SoundEngine = SoundEngine;
})(window);
