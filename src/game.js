/**
 * Main Game Engine & Fixed-Timestep Loop for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class Game {
    /**
     * @param {string} canvasId
     */
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) {
        throw new Error(`Canvas element "#${canvasId}" not found.`);
      }

      this.ctx = this.canvas.getContext('2d');
      this.logicalWidth = Conduit.Config.VIEWPORT.WIDTH;
      this.logicalHeight = Conduit.Config.VIEWPORT.HEIGHT;

      this.input = new Conduit.InputManager(this.canvas, this.logicalWidth, this.logicalHeight);
      this.levelManager = new Conduit.LevelManager();
      this.hud = new Conduit.HUDTracker();
      this.audio = Conduit.SoundEngine ? new Conduit.SoundEngine() : null;
      this.particles = Conduit.ParticleSystem ? new Conduit.ParticleSystem() : null;
      this.stateManager = new Conduit.GameStateManager(this);

      this._rafId = null;
      this._lastTimestamp = 0;
      this._accumulator = 0;
      this._fpsTimer = 0;
      this._frameCount = 0;

      this._configureCanvasResolution();
      this._onResize = () => this._configureCanvasResolution();
      global.addEventListener('resize', this._onResize);
    }

    _configureCanvasResolution() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = this.logicalWidth * dpr;
      this.canvas.height = this.logicalHeight * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    start() {
      if (this._rafId !== null) return;
      this._lastTimestamp = performance.now();
      this._rafId = global.requestAnimationFrame((ts) => this._loop(ts));
    }

    stop() {
      if (this._rafId !== null) {
        global.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      global.removeEventListener('resize', this._onResize);
      this.input.destroy();
    }

    /** @param {number} timestamp */
    _loop(timestamp) {
      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;

      const clampedDt = Math.max(0, Math.min(rawDt, Conduit.Config.LOOP.MAX_FRAME_DT));
      this._accumulator += clampedDt;

      this._frameCount += 1;
      this._fpsTimer += clampedDt;
      if (this._fpsTimer >= 0.5) {
        this.hud.setFps(Math.round(this._frameCount / this._fpsTimer));
        this._frameCount = 0;
        this._fpsTimer = 0;
      }

      const fixedDt = Conduit.Config.LOOP.FIXED_DT;
      while (this._accumulator >= fixedDt) {
        this.stateManager.update(fixedDt);
        this.input.endFrame();
        this._accumulator -= fixedDt;
      }

      this.stateManager.render(this.ctx);
      this._rafId = global.requestAnimationFrame((ts) => this._loop(ts));
    }
  }

  Conduit.Game = Game;
})(window);
