/**
 * Electrical Voltage Surge & Substation Resource Management System.
 * Supports configurable per-level surge intensity, timing intervals,
 * bridge mitigation, capacitor energy limits, and canvas surge effects.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class VoltageSurgeSystem {
    /**
     * @param {Object} [voltageCfg]
     * @param {Object} [resourceCfg]
     */
    constructor(voltageCfg, resourceCfg) {
      const v = voltageCfg || {};
      const r = resourceCfg || {};

      this.baseVoltageKv = v.baseVoltageKv || 138;
      this.surgesEnabled = v.surgesEnabled !== false;
      this.surgeIntensity = v.surgeIntensity !== undefined ? v.surgeIntensity : 0.25;
      this.surgeInterval = v.surgeInterval || 10;
      this.surgeDuration = v.surgeDuration || 2.8;
      this.warningLeadTime = v.warningLeadTime || 2.0;
      this.integrityDrainPerSec = v.integrityDrainPerSec || 5.5;

      this.maxEnergy = r.maxEnergy || 100;
      this.energy = r.initialEnergy !== undefined ? r.initialEnergy : this.maxEnergy;
      this.blockMoveCost = r.blockMoveCost !== undefined ? r.blockMoveCost : 4;
      this.spectroscopeTuneCost = r.spectroscopeTuneCost !== undefined ? r.spectroscopeTuneCost : 1;
      this.passiveRegen = r.passiveRegen !== undefined ? r.passiveRegen : 2.5;

      this.cycleTimer = 0;
      this.state = 'NORMAL'; // 'NORMAL' | 'WARNING' | 'SURGE'
      this.currentVoltageKv = this.baseVoltageKv;
      this.peakVoltageKv = Math.round(this.baseVoltageKv * (1 + this.surgeIntensity));
      this.surgeIntensityActive = 0; // 0..1 visual intensity
      this.countdown = this.surgeInterval;
      this.arcSeed = 0;
      this.arcTimer = 0;
    }

    /**
     * Attempts to spend capacitor energy for a player action.
     * @param {number} amount
     * @returns {boolean}
     */
    consumeEnergy(amount) {
      if (amount <= 0) return true;
      this.energy = Math.max(0, this.energy - amount);
      return this.energy > 0;
    }

    /**
     * Replenishes capacitor energy (e.g. on node calibration or bridge stabilization).
     * @param {number} amount
     */
    addEnergy(amount) {
      this.energy = Math.min(this.maxEnergy, this.energy + amount);
    }

    /**
     * Advances the voltage surge cycle, applies mitigation from stable bridges,
     * and returns any state transition or integrity drain.
     * @param {number} dt
     * @param {number} stableBridgeRatio 0..1 ratio of stabilized bridges
     * @returns {{ transition: string|null, integrityDrain: number }}
     */
    update(dt, stableBridgeRatio) {
      const prevState = this.state;

      if (!this.surgesEnabled) {
        this.state = 'NORMAL';
        this.surgeIntensityActive = 0;
        this.currentVoltageKv = this.baseVoltageKv;
        this.countdown = 0;
        this.addEnergy(this.passiveRegen * dt);
        return { transition: null, integrityDrain: 0 };
      }

      const mitigation = Math.max(0, Math.min(0.75, (stableBridgeRatio || 0) * 0.65));

      this.cycleTimer += dt;
      this.arcTimer += dt;
      if (this.arcTimer >= 0.07) {
        this.arcTimer = 0;
        this.arcSeed = (this.arcSeed + 1) % 1000;
      }

      const fullCycle = this.surgeInterval + this.surgeDuration;
      if (this.cycleTimer >= fullCycle) {
        this.cycleTimer -= fullCycle;
      }

      const warnStart = Math.max(0, this.surgeInterval - this.warningLeadTime);

      if (this.cycleTimer >= this.surgeInterval) {
        this.state = 'SURGE';
        this.countdown = Math.max(0, fullCycle - this.cycleTimer);
      } else if (this.cycleTimer >= warnStart) {
        this.state = 'WARNING';
        this.countdown = Math.max(0, this.surgeInterval - this.cycleTimer);
      } else {
        this.state = 'NORMAL';
        this.countdown = Math.max(0, this.surgeInterval - this.cycleTimer);
      }

      // Compute instantaneous voltage & passive resource regen
      const effectiveIntensity = this.surgeIntensity * (1 - mitigation);
      let integrityDrain = 0;

      if (this.state === 'SURGE') {
        const wave = 0.85 + 0.15 * Math.sin(this.cycleTimer * 18);
        this.surgeIntensityActive = Math.min(1, this.surgeIntensityActive + dt * 6);
        this.currentVoltageKv = Math.round(this.baseVoltageKv * (1 + effectiveIntensity * wave));

        // Drain capacitor faster during surge; if capacitor empty, drain probe integrity
        const surgeLoad = (6 + effectiveIntensity * 12) * dt;
        if (this.energy > 0) {
          this.energy = Math.max(0, this.energy - surgeLoad);
        }
        if (this.energy <= 0) {
          integrityDrain = this.integrityDrainPerSec * (1 - mitigation) * dt;
        }
      } else if (this.state === 'WARNING') {
        this.surgeIntensityActive = Math.min(0.35, this.surgeIntensityActive + dt * 2);
        this.currentVoltageKv = Math.round(
          this.baseVoltageKv * (1 + effectiveIntensity * 0.25)
        );
        this.addEnergy(this.passiveRegen * 0.5 * dt);
      } else {
        this.surgeIntensityActive = Math.max(0, this.surgeIntensityActive - dt * 3);
        const ripple = Math.sin(this.cycleTimer * 2.4) * 0.015;
        this.currentVoltageKv = Math.round(this.baseVoltageKv * (1 + ripple));
        this.addEnergy(this.passiveRegen * dt);
      }

      return {
        transition: this.state !== prevState ? this.state : null,
        integrityDrain
      };
    }

    /**
     * Renders electrical surge warnings and high-voltage arc overlays inside arenaBounds.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ x: number, y: number, width: number, height: number }} bounds
     */
    render(ctx, bounds) {
      if (this.surgeIntensityActive <= 0.01) return;

      ctx.save();
      const isPeak = this.state === 'SURGE';
      const color = isPeak ? Conduit.Config.COLORS.ACCENT_ROSE : Conduit.Config.COLORS.ACCENT_AMBER;

      // Perimeter voltage pulse border
      ctx.strokeStyle = color;
      ctx.globalAlpha = isPeak ? 0.55 * this.surgeIntensityActive : 0.35 * this.surgeIntensityActive;
      ctx.lineWidth = isPeak ? 4 : 2.5;
      ctx.strokeRect(bounds.x + 3, bounds.y + 3, bounds.width - 6, bounds.height - 6);

      // Crackling perimeter plasma arcs during peak surge
      if (isPeak) {
        this._drawEdgeArc(
          ctx,
          bounds.x + 20,
          bounds.y + 8,
          bounds.x + bounds.width - 20,
          bounds.y + 8,
          color,
          this.arcSeed
        );
        this._drawEdgeArc(
          ctx,
          bounds.x + 20,
          bounds.y + bounds.height - 8,
          bounds.x + bounds.width - 20,
          bounds.y + bounds.height - 8,
          color,
          this.arcSeed + 37
        );
      }

      ctx.restore();
    }

    _drawEdgeArc(ctx, x1, y1, x2, y2, color, seed) {
      const segments = 18;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const jitter = (n - Math.floor(n) - 0.5) * 14;
        ctx.lineTo(x1 + (x2 - x1) * t, y1 + jitter);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  Conduit.VoltageSurgeSystem = VoltageSurgeSystem;
})(window);
