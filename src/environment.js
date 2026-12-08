/**
 * Reusable Substation Relay Trench Environment Elements for Conduit Spectroscope.
 * Includes floor trench architecture, energy channels, plasma conduits,
 * spectroscope assemblies, and elemental locks configurable per level.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  /**
   * Renders the industrial substation relay trench backdrop inside arenaBounds.
   */
  class RelayTrenchEnvironment {
    /**
     * @param {{ x: number, y: number, width: number, height: number }} bounds
     * @param {string} accentColor
     * @param {Object} [config]
     */
    constructor(bounds, accentColor, config) {
      this.bounds = bounds;
      this.accentColor = accentColor || Conduit.Config.COLORS.ACCENT_CYAN;
      this.config = config || {};
      this.channels = [];
      this.conduits = [];
      this.spectroscopes = [];
      this.locks = [];
      this.phase = 0;
    }

    /**
     * Updates all animated environment elements and checks lock states.
     * @param {number} dt
     * @param {number} nodesCollected
     * @returns {Conduit.ElementalLock[]} Newly unlocked locks this tick.
     */
    update(dt, nodesCollected) {
      this.phase += dt;
      const newlyUnlocked = [];

      for (const ch of this.channels) {
        ch.update(dt);
      }
      for (const conduit of this.conduits) {
        conduit.update(dt);
      }
      for (const spec of this.spectroscopes) {
        spec.update(dt);
      }
      for (const lock of this.locks) {
        if (lock.update(dt, nodesCollected)) {
          newlyUnlocked.push(lock);
        }
      }

      return newlyUnlocked;
    }

    /**
     * Renders the recessed trench floor, channels, conduits, spectroscopes, and locks.
     * @param {CanvasRenderingContext2D} ctx
     */
    renderBase(ctx) {
      this._renderTrenchFloor(ctx);
      for (const ch of this.channels) {
        ch.render(ctx);
      }
      for (const conduit of this.conduits) {
        conduit.render(ctx);
      }
      for (const spec of this.spectroscopes) {
        spec.render(ctx);
      }
    }

    /**
     * Renders foreground interactive elements such as elemental locks.
     * @param {CanvasRenderingContext2D} ctx
     */
    renderLocks(ctx) {
      for (const lock of this.locks) {
        lock.render(ctx);
      }
    }

    _renderTrenchFloor(ctx) {
      const b = this.bounds;
      ctx.save();
      ctx.beginPath();
      ctx.rect(b.x, b.y, b.width, b.height);
      ctx.clip();

      // Recessed dark steel trench bed
      const grad = ctx.createRadialGradient(
        b.x + b.width * 0.5,
        b.y + b.height * 0.5,
        60,
        b.x + b.width * 0.5,
        b.y + b.height * 0.5,
        b.width * 0.72
      );
      grad.addColorStop(0, '#0d162b');
      grad.addColorStop(1, '#060a15');
      ctx.fillStyle = grad;
      ctx.fillRect(b.x, b.y, b.width, b.height);

      // Industrial steel floor plating seams (80x80 macro plates, 40x40 sub-grid)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      for (let x = b.x; x <= b.x + b.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, b.y);
        ctx.lineTo(x, b.y + b.height);
        ctx.stroke();
      }
      for (let y = b.y; y <= b.y + b.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(b.x, y);
        ctx.lineTo(b.x + b.width, y);
        ctx.stroke();
      }

      // Heavy bolted trench deck ribs every 160px
      ctx.strokeStyle = 'rgba(36, 56, 92, 0.45)';
      ctx.lineWidth = 2;
      for (let x = b.x + 160; x < b.x + b.width; x += 160) {
        ctx.beginPath();
        ctx.moveTo(x, b.y);
        ctx.lineTo(x, b.y + b.height);
        ctx.stroke();
      }

      // Recessed trench shoulder walkway trim (top & bottom)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(b.x, b.y, b.width, 14);
      ctx.fillRect(b.x, b.y + b.height - 14, b.width, 14);

      // Subtle caution chevrons along trench shoulders
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      for (let sx = b.x - 16; sx < b.x + b.width + 16; sx += 36) {
        ctx.fillRect(sx, b.y + 3, 14, 4);
        ctx.fillRect(sx, b.y + b.height - 7, 14, 4);
      }

      // Corner substation relay pylons
      const corners = [
        [b.x + 14, b.y + 14],
        [b.x + b.width - 14, b.y + 14],
        [b.x + 14, b.y + b.height - 14],
        [b.x + b.width - 14, b.y + b.height - 14]
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = '#15223d';
        ctx.strokeStyle = this.accentColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Outer energized perimeter rail
      ctx.strokeStyle = this.accentColor;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 1, b.y + 1, b.width - 2, b.height - 2);

      ctx.restore();
    }
  }

  /**
   * Glowing floor-recessed energy channel guiding power across the relay trench.
   */
  class EnergyChannel {
    /**
     * @param {{ points: Array<{x:number,y:number}>, width?: number, color?: string, flowSpeed?: number }} opts
     */
    constructor(opts) {
      this.points = opts.points || [];
      this.width = opts.width || 18;
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.flowSpeed = opts.flowSpeed || 70;
      this.offset = 0;
    }

    update(dt) {
      this.offset = (this.offset + this.flowSpeed * dt) % 36;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      if (this.points.length < 2) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Steel trench casing
      ctx.strokeStyle = '#090f1d';
      ctx.lineWidth = this.width + 8;
      this._tracePath(ctx);
      ctx.stroke();

      ctx.strokeStyle = '#1f3050';
      ctx.lineWidth = this.width + 2;
      this._tracePath(ctx);
      ctx.stroke();

      // Inner glowing energy stream
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = this.width - 4;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 12;
      this._tracePath(ctx);
      ctx.stroke();

      // Animated dashed flow pulses
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = Math.max(3, this.width * 0.25);
      ctx.setLineDash([12, 24]);
      ctx.lineDashOffset = -this.offset;
      this._tracePath(ctx);
      ctx.stroke();

      ctx.restore();
    }

    _tracePath(ctx) {
      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i++) {
        ctx.lineTo(this.points[i].x, this.points[i].y);
      }
    }
  }

  /**
   * High-voltage plasma conduit pipe with insulator clamps and traveling plasma packets.
   */
  class PlasmaConduit {
    /**
     * @param {{ x1:number, y1:number, x2:number, y2:number, color?:string, thickness?:number, speed?:number }} opts
     */
    constructor(opts) {
      this.x1 = opts.x1;
      this.y1 = opts.y1;
      this.x2 = opts.x2;
      this.y2 = opts.y2;
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.thickness = opts.thickness || 8;
      this.speed = opts.speed || 0.45;
      this.phase = Math.random();
    }

    update(dt) {
      this.phase = (this.phase + this.speed * dt) % 1;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      const dx = this.x2 - this.x1;
      const dy = this.y2 - this.y1;
      const len = Math.hypot(dx, dy) || 1;
      const angle = Math.atan2(dy, dx);

      ctx.save();

      // Outer armored pipe sheath
      ctx.strokeStyle = '#18243d';
      ctx.lineWidth = this.thickness + 6;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();

      // Dim plasma core tube
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = Math.max(2, this.thickness * 0.45);
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();

      // Traveling plasma pulse packet
      const px = this.x1 + dx * this.phase;
      const py = this.y1 + dy * this.phase;
      const grad = ctx.createRadialGradient(px, py, 1, px, py, 28);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, this.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = grad;
      ctx.lineWidth = this.thickness * 0.7;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Insulator clamp collars along pipe
      ctx.globalAlpha = 1;
      const clamps = Math.max(2, Math.floor(len / 110));
      for (let i = 0; i <= clamps; i++) {
        const t = i / clamps;
        const cx = this.x1 + dx * t;
        const cy = this.y1 + dy * t;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = '#253759';
        ctx.strokeStyle = '#3b527d';
        ctx.lineWidth = 1;
        ctx.fillRect(-4, -(this.thickness * 0.8), 8, this.thickness * 1.6);
        ctx.strokeRect(-4, -(this.thickness * 0.8), 8, this.thickness * 1.6);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  /**
   * Optical Spectroscope Assembly with rotating lens array and spectral sweep beam.
   * Can optionally act as a solid circular obstacle (solid: true).
   */
  class SpectroscopeAssembly {
    /**
     * @param {{ x:number, y:number, radius?:number, color?:string, sweepSpeed?:number, solid?:boolean, label?:string }} opts
     */
    constructor(opts) {
      this.tag = 'spectroscope';
      this.shape = 'circle';
      this.x = opts.x;
      this.y = opts.y;
      this.radius = opts.radius || 28;
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.sweepSpeed = opts.sweepSpeed !== undefined ? opts.sweepSpeed : 0.7;
      this.solid = opts.solid !== false;
      this.label = opts.label || 'SPEC';
      this.angle = opts.initialAngle || 0;
      this.hitFlash = 0;
      this.active = true;
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    update(dt) {
      this.angle += this.sweepSpeed * dt;
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      }
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);

      // Sweeping spectral dispersion cone
      ctx.save();
      ctx.rotate(this.angle);
      const coneLen = this.radius * 3.2;
      const beamGrad = ctx.createRadialGradient(0, 0, this.radius * 0.4, 0, 0, coneLen);
      beamGrad.addColorStop(0, this.color);
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneLen, -0.26, 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Base mounting plate
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1527';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#253759';
      ctx.stroke();

      // Rotating segmented prism ring
      ctx.save();
      ctx.rotate(-this.angle * 1.4);
      ctx.strokeStyle = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a0 = (i * Math.PI) / 2 + 0.18;
        const a1 = ((i + 1) * Math.PI) / 2 - 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius - 3, a0, a1);
        ctx.stroke();
      }
      ctx.restore();

      // Central prism core
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#111d36';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.stroke();

      // Optical lens jewel
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Label tag
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.label, 0, this.radius + 16);

      ctx.restore();
    }
  }

  /**
   * Elemental Lock Gate: seals a trench passage until a threshold of nodes is calibrated.
   * Acts as a solid rect collider while locked, then retracts smoothly when unlocked.
   */
  class ElementalLock {
    /**
     * @param {{ x:number, y:number, width:number, height:number, element:string, color:string, unlockAtNodes:number }} opts
     */
    constructor(opts) {
      this.tag = 'elemental-lock';
      this.shape = 'rect';
      this.x = opts.x;
      this.y = opts.y;
      this.width = opts.width;
      this.height = opts.height;
      this.element = opts.element || 'CYAN';
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.unlockAtNodes = opts.unlockAtNodes || 1;
      this.unlocked = false;
      this.active = true;
      this.openProgress = 0;
      this.hitFlash = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    /**
     * @param {number} dt
     * @param {number} nodesCollected
     * @returns {boolean} True on the exact tick the lock disengages.
     */
    update(dt, nodesCollected) {
      this.pulsePhase += dt * 4;
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      }

      let justUnlocked = false;
      if (!this.unlocked && nodesCollected >= this.unlockAtNodes) {
        this.unlocked = true;
        this.active = false;
        justUnlocked = true;
      }

      if (this.unlocked && this.openProgress < 1) {
        this.openProgress = Math.min(1, this.openProgress + dt * 2.8);
      }

      return justUnlocked;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      if (this.openProgress >= 1) return;

      const remaining = 1 - this.openProgress;
      const isHorizontal = this.width > this.height;
      const pulse = 0.65 + 0.35 * Math.sin(this.pulsePhase);

      ctx.save();

      // Recessed gate floor threshold marker
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.25;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(this.x, this.y, this.width, this.height);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Retracting dual energy barrier leaves
      const leafColor = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.fillStyle = 'rgba(13, 21, 38, 0.9)';
      ctx.strokeStyle = leafColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = leafColor;
      ctx.shadowBlur = 12 * pulse;

      if (isHorizontal) {
        const leafW = (this.width * 0.5) * remaining;
        ctx.fillRect(this.x, this.y, leafW, this.height);
        ctx.strokeRect(this.x, this.y, leafW, this.height);
        ctx.fillRect(this.x + this.width - leafW, this.y, leafW, this.height);
        ctx.strokeRect(this.x + this.width - leafW, this.y, leafW, this.height);
      } else {
        const leafH = (this.height * 0.5) * remaining;
        ctx.fillRect(this.x, this.y, this.width, leafH);
        ctx.strokeRect(this.x, this.y, this.width, leafH);
        ctx.fillRect(this.x, this.y + this.height - leafH, this.width, leafH);
        ctx.strokeRect(this.x, this.y + this.height - leafH, this.width, leafH);
      }

      // Center elemental sigil & required node badge while locked
      if (!this.unlocked) {
        const cx = this.x + this.width * 0.5;
        const cy = this.y + this.height * 0.5;
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#070b16';
        ctx.strokeStyle = leafColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = leafColor;
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`${this.unlockAtNodes}`, cx, cy + 0.5);
      }

      ctx.restore();
    }
  }

  Conduit.RelayTrenchEnvironment = RelayTrenchEnvironment;
  Conduit.EnergyChannel = EnergyChannel;
  Conduit.PlasmaConduit = PlasmaConduit;
  Conduit.SpectroscopeAssembly = SpectroscopeAssembly;
  Conduit.ElementalLock = ElementalLock;
})(window);
