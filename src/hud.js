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
        { id: 'mute', label: 'SFX', x: w - 332, y: 15, width: 40, height: 34 },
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
     * @param {{ muted?: boolean }} [options]
     */
    render(ctx, session, activeLevel, input, options) {
      const { WIDTH, HUD_HEIGHT } = Conduit.Config.VIEWPORT;
      const bandColor = activeLevel ? activeLevel.band.color : Conduit.Config.COLORS.ACCENT_CYAN;
      const isMuted = Boolean(options && options.muted);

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

      // Center Telemetry Metrics (Voltage, Bridge Stability, Alignment Accuracy, Objective Progress)
      const vSys = activeLevel ? activeLevel.voltageSystem : null;
      const surgesOn = vSys ? vSys.surgesEnabled : true;
      const vState = vSys ? vSys.state : 'NORMAL';
      const vColor = !surgesOn
        ? Conduit.Config.COLORS.ACCENT_EMERALD
        : vState === 'SURGE'
          ? Conduit.Config.COLORS.ACCENT_ROSE
          : vState === 'WARNING'
            ? Conduit.Config.COLORS.ACCENT_AMBER
            : Conduit.Config.COLORS.ACCENT_CYAN;
      const vKv = vSys ? vSys.currentVoltageKv : 138;
      const vRatio = vSys
        ? Math.min(1, vSys.currentVoltageKv / Math.max(1, vSys.peakVoltageKv))
        : 0.6;
      const vLabel = !surgesOn
        ? 'VOLTAGE (SAFE)'
        : vState === 'SURGE'
          ? 'VOLTAGE ⚡'
          : vState === 'WARNING'
            ? `SURGE ${vSys.countdown.toFixed(0)}s`
            : 'VOLTAGE';
      this._renderGaugeMetric(ctx, 192, 86, vLabel, `${vKv} kV`, vRatio, vColor);

      const bridgePct = Math.round(session.bridgeStabilityPct || 0);
      const bridgeColor =
        session.bridgesTotal > 0 && session.bridgesStable >= session.bridgesTotal
          ? Conduit.Config.COLORS.ACCENT_EMERALD
          : Conduit.Config.COLORS.ACCENT_CYAN;
      this._renderGaugeMetric(
        ctx,
        290,
        84,
        'BRIDGE',
        `${bridgePct}% (${session.bridgesStable || 0}/${session.bridgesTotal || 0})`,
        bridgePct / 100,
        bridgeColor
      );

      const alignPct = Math.round(session.alignmentAccuracy || 0);
      const alignColor =
        session.bandsTotal > 0 && session.bandsAligned >= session.bandsTotal
          ? Conduit.Config.COLORS.ACCENT_EMERALD
          : bandColor;
      this._renderGaugeMetric(
        ctx,
        386,
        84,
        'ALIGN',
        `${alignPct}% (${session.bandsAligned || 0}/${session.bandsTotal || 0})`,
        alignPct / 100,
        alignColor
      );

      const objPct = Math.round(session.objectiveProgress || 0);
      this._renderGaugeMetric(
        ctx,
        482,
        88,
        'OBJECTIVE',
        `${objPct}% (${session.nodesCollected}/${session.nodesTotal})`,
        objPct / 100,
        objPct >= 100 ? Conduit.Config.COLORS.ACCENT_EMERALD : bandColor
      );

      // Capacitor Resource Bar
      const capEnergy = vSys ? Math.round(vSys.energy) : 100;
      const capMax = vSys ? vSys.maxEnergy : 100;
      const capRatio = Math.max(0, Math.min(1, capEnergy / Math.max(1, capMax)));
      this._renderGaugeMetric(
        ctx,
        580,
        92,
        'CAPACITOR',
        `${capEnergy}/${capMax}`,
        capRatio,
        capRatio > 0.25 ? Conduit.Config.COLORS.ACCENT_AMBER : Conduit.Config.COLORS.ACCENT_ROSE
      );

      // Integrity Bar
      const intPct = Math.max(0, Math.min(1, session.integrity / Conduit.Config.PLAYER.MAX_INTEGRITY));
      this._renderGaugeMetric(
        ctx,
        682,
        88,
        'INTEGRITY',
        `${Math.round(intPct * 100)}%`,
        intPct,
        intPct > 0.35 ? Conduit.Config.COLORS.ACCENT_EMERALD : Conduit.Config.COLORS.ACCENT_ROSE
      );

      // Score & Time stacked readout with par-time color coding
      const parTime = activeLevel && activeLevel.config ? activeLevel.config.parTime || 40 : 40;
      const timeColor =
        session.elapsedTime <= parTime
          ? Conduit.Config.COLORS.ACCENT_EMERALD
          : session.elapsedTime <= parTime * 1.25
            ? Conduit.Config.COLORS.ACCENT_AMBER
            : Conduit.Config.COLORS.ACCENT_ROSE;

      ctx.textAlign = 'left';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SCORE', 782, 18);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${session.score}`, 818, 18);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('TIME', 782, 44);
      ctx.fillStyle = timeColor;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${session.elapsedTime.toFixed(1)}s`, 818, 44);

      // Right: Interactive HUD buttons
      for (const btn of this.buttons) {
        const hovered = input ? input.isMouseOver(btn) : false;
        const isMuteBtn = btn.id === 'mute';
        const btnLabel = isMuteBtn ? (isMuted ? '🔇' : '🔊') : btn.label;
        ctx.fillStyle = hovered ? '#1e2e4d' : isMuteBtn && isMuted ? '#241520' : '#131d33';
        ctx.strokeStyle = hovered
          ? bandColor
          : isMuteBtn && isMuted
            ? Conduit.Config.COLORS.ACCENT_ROSE
            : '#2d4166';
        ctx.lineWidth = hovered ? 1.6 : 1.25;
        ctx.beginPath();
        ctx.roundRect(btn.x, btn.y, btn.width, btn.height, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hovered ? '#ffffff' : isMuteBtn && isMuted ? '#fb7185' : '#e2e8f0';
        ctx.font = isMuteBtn
          ? '600 14px "Segoe UI Emoji", "Segoe UI", system-ui, sans-serif'
          : '600 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(btnLabel, btn.x + btn.width * 0.5, btn.y + btn.height * 0.5 + 0.5);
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

    _renderGaugeMetric(ctx, x, width, label, value, ratio, color) {
      const clamped = Math.max(0, Math.min(1, ratio));
      ctx.textAlign = 'left';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(label, x, 16);

      ctx.fillStyle = color;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(value, x, 33);

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(x, 45, width, 6, 3);
      ctx.fill();

      if (clamped > 0) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, 45, Math.max(4, width * clamped), 6, 3);
        ctx.fill();
      }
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
