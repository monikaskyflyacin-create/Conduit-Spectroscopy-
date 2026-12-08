/**
 * Heads-Up Display (HUD) State Tracking & Renderer.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class HUDTracker {
    constructor() {
      this.showDebug = false;
      this.fps = 60;

      const w = Conduit.Config.VIEWPORT.WIDTH;
      this.buttons = [
        { id: 'menu', label: 'LEVELS', x: w - 284, y: 15, width: 82, height: 34 },
        { id: 'restart', label: 'RESTART', x: w - 192, y: 15, width: 86, height: 34 },
        { id: 'pause', label: 'PAUSE', x: w - 96, y: 15, width: 80, height: 34 }
      ];
    }

    toggleDebug() {
      this.showDebug = !this.showDebug;
    }

    /** @param {number} fps */
    setFps(fps) {
      this.fps = fps;
    }

    /**
     * Checks if any HUD action button was clicked.
     * @param {Conduit.InputManager} input
     * @returns {string|null}
     */
    handleInput(input) {
      for (const btn of this.buttons) {
        if (input.wasRectClicked(btn)) {
          return btn.id;
        }
      }
      return null;
    }

    /**
     * Renders the top HUD bar and optional debug telemetry.
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} session
     * @param {Object} activeLevel
     * @param {Conduit.InputManager} [input]
     */
    render(ctx, session, activeLevel, input) {
      const { WIDTH, HUD_HEIGHT } = Conduit.Config.VIEWPORT;
      const bandColor = activeLevel ? activeLevel.band.color : Conduit.Config.COLORS.ACCENT_CYAN;

      ctx.save();

      // HUD bar backdrop
      ctx.fillStyle = Conduit.Config.COLORS.HUD_BG;
      ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);
      ctx.fillStyle = bandColor;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, HUD_HEIGHT - 2, WIDTH, 2);
      ctx.globalAlpha = 1;

      // Left: Level & Spectral Band
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bandColor;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LVL ${session.levelNumber}/${Conduit.Config.TOTAL_LEVELS}`, 20, 22);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(activeLevel ? activeLevel.config.name : '', 20, 44);

      // Center Telemetry Metrics
      const slotsDone = session.slotsTotal > 0 && session.slotsMatched >= session.slotsTotal;
      const bridgesDone = session.bridgesTotal > 0 && session.bridgesStable >= session.bridgesTotal;
      const bandsDone = session.bandsTotal > 0 && session.bandsAligned >= session.bandsTotal;
      this._renderMetric(ctx, 204, 'NODES', `${session.nodesCollected}/${session.nodesTotal}`, bandColor);
      this._renderMetric(
        ctx,
        268,
        'SLOTS',
        `${session.slotsMatched || 0}/${session.slotsTotal || 0}`,
        slotsDone ? Conduit.Config.COLORS.ACCENT_EMERALD : '#cbd5e1'
      );
      this._renderMetric(
        ctx,
        334,
        'BRIDGES',
        `${session.bridgesStable || 0}/${session.bridgesTotal || 0}`,
        bridgesDone ? Conduit.Config.COLORS.ACCENT_EMERALD : '#cbd5e1'
      );
      this._renderMetric(
        ctx,
        412,
        'ALIGN',
        `${session.bandsAligned || 0}/${session.bandsTotal || 0}`,
        bandsDone ? Conduit.Config.COLORS.ACCENT_EMERALD : Conduit.Config.COLORS.ACCENT_CYAN
      );
      this._renderMetric(ctx, 480, 'SCORE', `${session.score}`, '#f8fafc');
      this._renderMetric(ctx, 558, 'TIME', `${session.elapsedTime.toFixed(1)}s`, '#f8fafc');
      this._renderMetric(
        ctx,
        632,
        'HITS',
        `${session.collisions}`,
        session.collisions > 0 ? Conduit.Config.COLORS.ACCENT_AMBER : '#94a3b8'
      );

      // Integrity Bar
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('INTEGRITY', 704, 20);

      const barX = 704;
      const barY = 33;
      const barW = 128;
      const barH = 12;
      const pct = Math.max(0, Math.min(1, session.integrity / Conduit.Config.PLAYER.MAX_INTEGRITY));

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = pct > 0.35 ? Conduit.Config.COLORS.ACCENT_EMERALD : Conduit.Config.COLORS.ACCENT_ROSE;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * pct, barH, 4);
      ctx.fill();

      // Right: Interactive HUD buttons
      for (const btn of this.buttons) {
        const hovered = input ? input.isMouseOver(btn) : false;
        ctx.fillStyle = hovered ? '#1e2e4d' : '#131d33';
        ctx.strokeStyle = hovered ? bandColor : '#2d4166';
        ctx.lineWidth = hovered ? 1.6 : 1.25;
        ctx.beginPath();
        ctx.roundRect(btn.x, btn.y, btn.width, btn.height, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hovered ? '#ffffff' : '#e2e8f0';
        ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(btn.label, btn.x + btn.width * 0.5, btn.y + btn.height * 0.5 + 0.5);
      }

      if (this.showDebug && activeLevel) {
        this._renderDebugPanel(ctx, activeLevel);
      }

      ctx.restore();
    }

    _renderMetric(ctx, x, label, value, valueColor) {
      ctx.textAlign = 'left';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(label, x, 20);

      ctx.fillStyle = valueColor;
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(value, x, 42);
    }

    _renderDebugPanel(ctx, activeLevel) {
      const player = activeLevel.player;
      ctx.save();
      ctx.fillStyle = 'rgba(7, 11, 22, 0.85)';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.fillRect(24, 78, 250, 74);
      ctx.strokeRect(24, 78, 250, 74);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 11px Consolas, monospace';
      ctx.fillText(`FPS: ${this.fps} | F3: Debug HUD`, 34, 98);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`Probe: (${player.x.toFixed(1)}, ${player.y.toFixed(1)})`, 34, 118);
      ctx.fillText(`Angle: ${(player.angle * (180 / Math.PI)).toFixed(0)} deg`, 34, 138);
      ctx.restore();
    }
  }

  Conduit.HUDTracker = HUDTracker;
})(window);
