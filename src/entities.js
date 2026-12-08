/**
 * Core 2D Sprite Entities for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class SpriteEntity {
    /**
     * @param {Object} opts
     */
    constructor(opts) {
      this.id = opts.id || '';
      this.tag = opts.tag || 'entity';
      this.shape = opts.shape || 'circle';
      this.x = opts.x || 0;
      this.y = opts.y || 0;
      this.vx = opts.vx || 0;
      this.vy = opts.vy || 0;
      this.radius = opts.radius || 16;
      this.width = opts.width || 32;
      this.height = opts.height || 32;
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.active = opts.active !== false;
      this.visible = opts.visible !== false;
    }

    /** @param {number} _dt */
    update(_dt) {}

    /** @param {CanvasRenderingContext2D} _ctx */
    render(_ctx) {}
  }

  class PlayerProbe extends SpriteEntity {
    /**
     * @param {number} x
     * @param {number} y
     * @param {string} accentColor
     */
    constructor(x, y, accentColor) {
      super({
        id: 'player-probe',
        tag: 'player',
        shape: 'circle',
        x,
        y,
        radius: Conduit.Config.PLAYER.RADIUS,
        color: accentColor || Conduit.Config.COLORS.ACCENT_CYAN
      });

      this.speed = Conduit.Config.PLAYER.SPEED;
      this.angle = 0;
      this.integrity = Conduit.Config.PLAYER.MAX_INTEGRITY;
      this.hitFlash = 0;
      this.targetWaypoint = null;
    }

    /**
     * Updates probe velocity from keyboard or mouse waypoint and aims toward cursor.
     * @param {number} dt
     * @param {Conduit.InputManager} input
     * @param {{ x: number, y: number, width: number, height: number }} arenaBounds
     * @param {{ lockKeyboardMove?: boolean, lockArrows?: boolean }} [options]
     */
    update(dt, input, arenaBounds, options) {
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
      }

      const lockMove = Boolean(options && options.lockKeyboardMove);
      const allowArrows = !(options && options.lockArrows);
      const move = lockMove ? { x: 0, y: 0 } : input.getMovementVector(allowArrows);

      // Keyboard movement overrides active mouse waypoint
      if (move.x !== 0 || move.y !== 0) {
        this.targetWaypoint = null;
        this.vx = move.x * this.speed;
        this.vy = move.y * this.speed;
      } else if (this.targetWaypoint) {
        const dx = this.targetWaypoint.x - this.x;
        const dy = this.targetWaypoint.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 6) {
          this.x = this.targetWaypoint.x;
          this.y = this.targetWaypoint.y;
          this.vx = 0;
          this.vy = 0;
          this.targetWaypoint = null;
        } else {
          this.vx = (dx / dist) * this.speed;
          this.vy = (dy / dist) * this.speed;
        }
      } else {
        this.vx = 0;
        this.vy = 0;
      }

      // Click inside arena sets a navigation waypoint if input wasn't consumed by an object
      if (
        !input._arenaClickConsumed &&
        input.mouse.clicked &&
        Conduit.Collision.pointInRect(input.mouse.x, input.mouse.y, arenaBounds)
      ) {
        this.targetWaypoint = { x: input.mouse.x, y: input.mouse.y };
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Aim emitter reticle toward mouse cursor
      this.angle = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x);
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      if (!this.visible) return;

      // Optional mouse waypoint indicator
      if (this.targetWaypoint) {
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.targetWaypoint.x, this.targetWaypoint.y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(this.targetWaypoint.x, this.targetWaypoint.y, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      // Outer spectral halo
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = this.hitFlash > 0 ? 'rgba(251, 113, 133, 0.35)' : 'rgba(56, 189, 248, 0.14)';
      ctx.fill();

      // Main chassis
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.stroke();

      // Directional spectroscope lens aperture
      ctx.beginPath();
      ctx.moveTo(this.radius - 2, -6);
      ctx.lineTo(this.radius + 7, 0);
      ctx.lineTo(this.radius - 2, 6);
      ctx.closePath();
      ctx.fillStyle = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.fill();

      // Inner core
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.restore();
    }
  }

  class ConduitBarrier extends SpriteEntity {
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} width
     * @param {number} height
     * @param {string} accentColor
     */
    constructor(x, y, width, height, accentColor) {
      super({
        tag: 'barrier',
        shape: 'rect',
        x,
        y,
        width,
        height,
        color: accentColor || '#334155'
      });
      this.hitFlash = 0;
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    update(dt) {
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      }
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      if (!this.visible) return;

      ctx.save();
      ctx.fillStyle = this.hitFlash > 0 ? 'rgba(251, 113, 133, 0.25)' : '#131d33';
      ctx.strokeStyle = this.hitFlash > 0 ? '#fb7185' : '#2d4166';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.width, this.height, 6);
      ctx.fill();
      ctx.stroke();

      // Subtle inner diagnostic stripe
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.strokeRect(this.x + 5, this.y + 5, Math.max(0, this.width - 10), Math.max(0, this.height - 10));
      ctx.restore();
    }
  }

  class SpectrumNode extends SpriteEntity {
    /**
     * @param {string} id
     * @param {number} x
     * @param {number} y
     * @param {string} color
     */
    constructor(id, x, y, color) {
      super({
        id,
        tag: 'node',
        shape: 'circle',
        x,
        y,
        radius: 14,
        color
      });
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.collected = false;
    }

    update(dt) {
      if (!this.active) return;
      this.pulsePhase += dt * 3.5;
    }

    collect() {
      this.collected = true;
      this.active = false;
      this.visible = false;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      if (!this.visible) return;

      const pulse = 1 + Math.sin(this.pulsePhase) * 0.16;

      ctx.save();
      ctx.translate(this.x, this.y);

      // Pulse ring
      ctx.beginPath();
      ctx.arc(0, 0, (this.radius + 6) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Diamond prism core
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Conduit Slot: socket mounted in the relay trench that accepts a PolarityBlock.
   */
  class ConduitSlot extends SpriteEntity {
    /**
     * @param {Object} opts
     */
    constructor(opts) {
      const polarityCfg =
        opts.requiredPolarity === 'NEGATIVE'
          ? Conduit.Config.POLARITY.NEGATIVE
          : Conduit.Config.POLARITY.POSITIVE;

      super({
        id: opts.id,
        tag: 'slot',
        shape: 'rect',
        x: opts.x,
        y: opts.y,
        width: opts.size || 56,
        height: opts.size || 56,
        color: polarityCfg.color
      });

      this.size = opts.size || 56;
      this.requiredPolarity = polarityCfg.id;
      this.polarityCfg = polarityCfg;
      this.occupant = null;
      this.matched = false;
      this.hovered = false;
      this.dragTargetHighlight = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
    }

    getBoundsRect() {
      return {
        x: this.x - this.size * 0.5,
        y: this.y - this.size * 0.5,
        width: this.size,
        height: this.size
      };
    }

    /**
     * @param {number} dt
     * @param {boolean} isDragCandidate
     */
    update(dt, isDragCandidate) {
      this.pulsePhase += dt * 3.2;
      const target = isDragCandidate ? 1 : 0;
      this.dragTargetHighlight += (target - this.dragTargetHighlight) * Math.min(1, dt * 12);
      this.matched = Boolean(this.occupant && this.occupant.polarity === this.requiredPolarity);
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      const half = this.size * 0.5;
      const glowColor = this.matched
        ? Conduit.Config.COLORS.ACCENT_EMERALD
        : this.occupant
          ? Conduit.Config.COLORS.ACCENT_ROSE
          : this.polarityCfg.color;

      ctx.save();
      ctx.translate(this.x, this.y);

      // Magnetic snap target ring when dragging a block nearby
      if (this.dragTargetHighlight > 0.02 || this.hovered) {
        const expand = 6 + Math.sin(this.pulsePhase * 2) * 2;
        ctx.strokeStyle = glowColor;
        ctx.globalAlpha = Math.max(this.hovered ? 0.55 : 0, this.dragTargetHighlight * 0.85);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(-half - expand, -half - expand, this.size + expand * 2, this.size + expand * 2);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Recessed socket bay
      ctx.fillStyle = this.matched ? 'rgba(52, 211, 153, 0.14)' : 'rgba(9, 14, 28, 0.92)';
      ctx.strokeStyle = this.matched || this.hovered || this.dragTargetHighlight > 0.2 ? glowColor : '#2d4166';
      ctx.lineWidth = this.matched ? 2.5 : 1.75;
      ctx.beginPath();
      ctx.roundRect(-half, -half, this.size, this.size, 8);
      ctx.fill();
      ctx.stroke();

      // Corner socket pins
      const pinOffset = half - 7;
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.65;
      [
        [-pinOffset, -pinOffset],
        [pinOffset, -pinOffset],
        [-pinOffset, pinOffset],
        [pinOffset, pinOffset]
      ].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Required polarity emblem in empty socket
      if (!this.occupant) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.polarityCfg.color;
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(this.pulsePhase);
        ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(this.polarityCfg.symbol, 0, -3);

        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('SLOT', 0, half - 10);
      }

      ctx.restore();
    }
  }

  /**
   * Connects two conduit slots only when their seated blocks have opposite polarity.
   */
  class PolarityBridge {
    constructor(opts) {
      this.id = opts.id || '';
      this.slotA = opts.slotA;
      this.slotB = opts.slotB;
      this.phase = 0;
      this.stable = false;
      this.mismatched = false;
      this.samePolarity = false;
      this.scoredOnce = false;
    }

    update(dt) {
      this.phase += dt;
      const previousStable = this.stable;
      const previousMismatch = this.mismatched;
      const blockA = this.slotA.occupant;
      const blockB = this.slotB.occupant;
      const hasPair = Boolean(blockA && blockB);

      this.samePolarity = Boolean(hasPair && blockA.polarity === blockB.polarity);
      this.stable = Boolean(
        hasPair &&
          !this.samePolarity &&
          this.slotA.matched &&
          this.slotB.matched
      );
      this.mismatched = Boolean(hasPair && !this.stable);

      if (this.stable && !previousStable) return 'stable';
      if (this.mismatched && !previousMismatch) return 'mismatch';
      return null;
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      const x1 = this.slotA.x;
      const y1 = this.slotA.y;
      const x2 = this.slotB.x;
      const y2 = this.slotB.y;
      const centerX = (x1 + x2) * 0.5;
      const centerY = (y1 + y2) * 0.5;
      const color = this.stable
        ? Conduit.Config.COLORS.ACCENT_EMERALD
        : this.mismatched
          ? Conduit.Config.COLORS.ACCENT_ROSE
          : '#476080';

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.globalAlpha = this.stable ? 0.8 : this.mismatched ? 0.55 : 0.24;
      ctx.lineWidth = this.stable ? 7 : this.mismatched ? 4 : 3;
      ctx.setLineDash(this.stable ? [] : [8, 8]);
      ctx.lineDashOffset = -this.phase * 28;
      if (this.stable) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated energy pulse streaming along stable opposite-polarity bridge
      if (this.stable) {
        const t = (this.phase * 0.65) % 1;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (this.stable || this.mismatched) {
        const label = this.stable
          ? 'STABLE BRIDGE (+/−)'
          : this.samePolarity
            ? 'BLOCKED: SAME POLARITY'
            : 'POLARITY ERROR';
        ctx.save();
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        const width = ctx.measureText(label).width + 12;
        ctx.fillStyle = 'rgba(7, 11, 22, 0.94)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(centerX - width * 0.5, centerY - 10, width, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, centerX, centerY + 0.5);
        ctx.restore();
      }
    }
  }

  /**
   * Draggable & keyboard-positionable Polarity Block that snaps into ConduitSlots.
   */
  class PolarityBlock extends SpriteEntity {
    /**
     * @param {Object} opts
     */
    constructor(opts) {
      const polarityCfg =
        opts.polarity === 'NEGATIVE'
          ? Conduit.Config.POLARITY.NEGATIVE
          : Conduit.Config.POLARITY.POSITIVE;

      super({
        id: opts.id,
        tag: 'polarity-block',
        shape: 'rect',
        x: opts.x,
        y: opts.y,
        width: opts.size || 42,
        height: opts.size || 42,
        color: polarityCfg.color
      });

      this.size = opts.size || 42;
      this.polarity = polarityCfg.id;
      this.polarityCfg = polarityCfg;
      this.targetX = opts.x;
      this.targetY = opts.y;
      this.homeX = opts.x;
      this.homeY = opts.y;

      this.hovered = false;
      this.selected = false;
      this.dragging = false;
      this.grabbedByKeyboard = false;
      this.slottedIn = null;

      this.hoverAnim = 0;
      this.selectAnim = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.mismatchFlash = 0;
    }

    getBoundsRect() {
      return {
        x: this.x - this.size * 0.5,
        y: this.y - this.size * 0.5,
        width: this.size,
        height: this.size
      };
    }

    triggerMismatchFlash() {
      this.mismatchFlash = 1;
    }

    /** @param {number} dt */
    update(dt) {
      this.pulsePhase += dt * 4;
      if (this.mismatchFlash > 0) {
        this.mismatchFlash = Math.max(0, this.mismatchFlash - dt * 3);
      }

      const hoverTarget = this.hovered || this.dragging || this.grabbedByKeyboard ? 1 : 0;
      this.hoverAnim += (hoverTarget - this.hoverAnim) * Math.min(1, dt * 14);

      const selectTarget = this.selected ? 1 : 0;
      this.selectAnim += (selectTarget - this.selectAnim) * Math.min(1, dt * 14);

      // Smooth damped interpolation toward drag/snap target
      if (!this.grabbedByKeyboard) {
        const factor = this.dragging ? Math.min(1, dt * 28) : Math.min(1, dt * 16);
        this.x += (this.targetX - this.x) * factor;
        this.y += (this.targetY - this.y) * factor;
      }
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      const half = this.size * 0.5;
      const scale = 1 + this.hoverAnim * 0.08 + (this.dragging || this.grabbedByKeyboard ? 0.06 : 0);
      const isMatched = Boolean(this.slottedIn && this.slottedIn.matched);
      const isMismatched = Boolean(this.slottedIn && !this.slottedIn.matched);

      const borderColor = this.mismatchFlash > 0 || isMismatched
        ? Conduit.Config.COLORS.ACCENT_ROSE
        : isMatched
          ? Conduit.Config.COLORS.ACCENT_EMERALD
          : this.polarityCfg.color;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(scale, scale);

      // Elevated shadow while dragging or grabbed
      if (this.dragging || this.grabbedByKeyboard) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.roundRect(-half + 4, -half + 8, this.size, this.size, 8);
        ctx.fill();
      }

      // Selection indicator corner brackets
      if (this.selectAnim > 0.03) {
        const bPad = half + 6 + Math.sin(this.pulsePhase * 1.5) * 2;
        const bLen = 8;
        ctx.save();
        ctx.globalAlpha = this.selectAnim;
        ctx.strokeStyle = this.grabbedByKeyboard ? '#fbbf24' : '#f8fafc';
        ctx.lineWidth = 2;
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(sx * bPad, sy * (bPad - bLen));
          ctx.lineTo(sx * bPad, sy * bPad);
          ctx.lineTo(sx * (bPad - bLen), sy * bPad);
          ctx.stroke();
        });
        ctx.restore();
      }

      // Hover glow aura
      if (this.hoverAnim > 0.03) {
        ctx.shadowColor = borderColor;
        ctx.shadowBlur = 16 * this.hoverAnim;
      }

      // Block body
      ctx.fillStyle = isMatched ? '#0f2424' : '#131d36';
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = this.dragging || this.selected ? 2.6 : 2;
      ctx.beginPath();
      ctx.roundRect(-half, -half, this.size, this.size, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner core plate
      ctx.strokeStyle = borderColor;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.strokeRect(-half + 5, -half + 5, this.size - 10, this.size - 10);
      ctx.globalAlpha = 1;

      // Polarity symbol and label
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = borderColor;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.polarityCfg.symbol, 0, -4);

      ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
      ctx.globalAlpha = 0.85;
      ctx.fillText(this.polarity === 'POSITIVE' ? 'POS' : 'NEG', 0, half - 9);

      ctx.restore();
    }
  }

  Conduit.SpriteEntity = SpriteEntity;
  Conduit.PlayerProbe = PlayerProbe;
  Conduit.ConduitBarrier = ConduitBarrier;
  Conduit.SpectrumNode = SpectrumNode;
  Conduit.ConduitSlot = ConduitSlot;
  Conduit.PolarityBridge = PolarityBridge;
  Conduit.PolarityBlock = PolarityBlock;
})(window);
