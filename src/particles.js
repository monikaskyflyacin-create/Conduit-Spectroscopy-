/**
 * Lightweight Particle & Floating Telemetry Popup System for Conduit Spectroscope.
 * Renders node bursts, lock unlock showers, polarity arcs, voltage surge sparks,
 * probe thruster trails, and crisp world-space score/status popups.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class ParticleSystem {
    /**
     * @param {number} [maxParticles=220]
     */
    constructor(maxParticles) {
      this.maxParticles = maxParticles || 220;
      this.particles = [];
      this.popups = [];
      this._trailCooldown = 0;
    }

    clear() {
      this.particles.length = 0;
      this.popups.length = 0;
      this._trailCooldown = 0;
    }

    /**
     * Emits a radial burst of particles.
     * @param {number} x
     * @param {number} y
     * @param {string} color
     * @param {number} [count=14]
     * @param {{ speedMin?: number, speedMax?: number, lifeMin?: number, lifeMax?: number, size?: number }} [opts]
     */
    emitBurst(x, y, color, count, opts) {
      const o = opts || {};
      const n = count || 14;
      const speedMin = o.speedMin !== undefined ? o.speedMin : 55;
      const speedMax = o.speedMax !== undefined ? o.speedMax : 190;
      const lifeMin = o.lifeMin !== undefined ? o.lifeMin : 0.32;
      const lifeMax = o.lifeMax !== undefined ? o.lifeMax : 0.68;
      const size = o.size !== undefined ? o.size : 2.8;

      for (let i = 0; i < n; i++) {
        if (this.particles.length >= this.maxParticles) {
          this.particles.shift();
        }
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: size * (0.7 + Math.random() * 0.6),
          color: color || Conduit.Config.COLORS.ACCENT_CYAN,
          drag: 0.92
        });
      }
    }

    /**
     * Emits a subtle multi-band prism celebration shower across the arena center.
     * @param {{ x: number, y: number, width: number, height: number }} bounds
     */
    emitCelebration(bounds) {
      const bands = Conduit.Config.SPECTRUM_BANDS;
      const cx = bounds.x + bounds.width * 0.5;
      const cy = bounds.y + bounds.height * 0.48;
      bands.forEach((b, idx) => {
        const offsetX = (idx - 2) * 70;
        this.emitBurst(cx + offsetX, cy, b.color, 18, {
          speedMin: 90,
          speedMax: 290,
          lifeMin: 0.65,
          lifeMax: 1.35,
          size: 3.4
        });
      });
    }

    /**
     * Emits a crisp thruster particle behind the moving player probe.
     * @param {number} dt
     * @param {Conduit.PlayerProbe} player
     * @param {string} color
     */
    emitProbeTrail(dt, player, color) {
      if (!player) return;
      const speed = Math.hypot(player.vx || 0, player.vy || 0);
      if (speed < 25) {
        this._trailCooldown = 0;
        return;
      }
      this._trailCooldown -= dt;
      if (this._trailCooldown > 0) return;
      this._trailCooldown = 0.032;

      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const dir = Math.atan2(player.vy, player.vx);
      const backX = player.x - Math.cos(dir) * (player.radius * 0.9);
      const backY = player.y - Math.sin(dir) * (player.radius * 0.9);
      this.particles.push({
        x: backX + (Math.random() - 0.5) * 6,
        y: backY + (Math.random() - 0.5) * 6,
        vx: -Math.cos(dir) * 28 + (Math.random() - 0.5) * 18,
        vy: -Math.sin(dir) * 28 + (Math.random() - 0.5) * 18,
        life: 0.28,
        maxLife: 0.28,
        size: 2.2,
        color: color || player.color,
        drag: 0.9
      });
    }

    /**
     * Spawns a floating world-space score or status popup.
     * @param {number} x
     * @param {number} y
     * @param {string} text
     * @param {string} color
     * @param {number} [duration=1.15]
     */
    addPopup(x, y, text, color, duration) {
      const life = duration || 1.15;
      this.popups.push({
        x,
        y,
        vy: -42,
        text,
        color: color || '#f8fafc',
        life,
        maxLife: life
      });
    }

    /** @param {number} dt */
    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.96;
        pop.life -= dt;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
        }
      }
    }

    /** @param {CanvasRenderingContext2D} ctx */
    render(ctx) {
      ctx.save();
      for (const p of this.particles) {
        const ratio = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = ratio * 0.9;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, p.size * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
      for (const pop of this.popups) {
        const ratio = Math.max(0, pop.life / pop.maxLife);
        ctx.globalAlpha = Math.min(1, ratio * 1.6);
        ctx.fillStyle = '#050811';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }
  }

  Conduit.ParticleSystem = ParticleSystem;
})(window);
