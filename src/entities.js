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
     */
    update(dt, input, arenaBounds) {
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
      }

      const move = input.getMovementVector();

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

      // Click inside arena sets a navigation waypoint for mouse-driven play
      if (input.mouse.clicked && Conduit.Collision.pointInRect(input.mouse.x, input.mouse.y, arenaBounds)) {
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

  Conduit.SpriteEntity = SpriteEntity;
  Conduit.PlayerProbe = PlayerProbe;
  Conduit.ConduitBarrier = ConduitBarrier;
  Conduit.SpectrumNode = SpectrumNode;
})(window);
