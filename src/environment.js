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
     * Updates all animated environment elements and evaluates absorption lock patterns.
     * @param {number} dt
     * @param {number} nodesCollected
     * @param {Array} [barriers]
     * @returns {Conduit.ElementalLock[]} Newly unlocked locks this tick.
     */
    update(dt, nodesCollected, barriers) {
      this.phase += dt;
      const newlyUnlocked = [];

      for (const ch of this.channels) {
        ch.update(dt);
      }
      for (const conduit of this.conduits) {
        conduit.update(dt);
      }

      const activeObstacles = [...(barriers || [])];
      for (const lock of this.locks) {
        if (lock.active) activeObstacles.push(lock);
      }
      for (const spec of this.spectroscopes) {
        spec.update(dt, this.bounds, activeObstacles);
      }

      for (const lock of this.locks) {
        if (lock.update(dt, nodesCollected, this.spectroscopes)) {
          newlyUnlocked.push(lock);
        }
      }

      return newlyUnlocked;
    }

    /**
     * Returns aggregate absorption line & lock completion counts.
     */
    getAbsorptionSummary() {
      let matchedLines = 0;
      let totalLines = 0;
      let unlockedLocks = 0;
      let hasMismatch = false;

      for (const lock of this.locks) {
        if (lock.unlocked) unlockedLocks += 1;
        for (const line of lock.absorptionLines) {
          totalLines += 1;
          if (lock.unlocked || line.matched) matchedLines += 1;
          if (!lock.unlocked && line.mismatched) hasMismatch = true;
        }
      }

      return {
        matchedLines,
        totalLines,
        unlockedLocks,
        totalLocks: this.locks.length,
        hasMismatch
      };
    }

    /**
     * Renders the recessed trench floor, channels, conduits, and spectroscope housings.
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
        spec.renderBase(ctx);
      }
    }

    /**
     * Renders real-time dispersed light bands, receptors, and interactive prism handles.
     * @param {CanvasRenderingContext2D} ctx
     */
    renderBeams(ctx) {
      for (const spec of this.spectroscopes) {
        spec.renderBeams(ctx);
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
   * Elemental Lock Gate with configurable spectral absorption line patterns.
   * Players align dispersed spectroscope light bands to matching absorption lines
   * to disengage the lock. Displays distinct visual feedback for matches and mismatches.
   */
  class ElementalLock {
    /**
     * @param {Object} opts
     */
    constructor(opts) {
      this.tag = 'elemental-lock';
      this.shape = 'rect';
      this.x = opts.x;
      this.y = opts.y;
      this.width = opts.width;
      this.height = opts.height;
      this.element = opts.element || 'ARGON';
      this.elementSymbol = opts.elementSymbol || this.element.slice(0, 2);
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.unlockAtNodes = opts.unlockAtNodes || 1;
      this.unlocked = false;
      this.active = true;
      this.openProgress = 0;
      this.hitFlash = 0;
      this.mismatchPulse = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.scoredOnce = false;
      this.linkedBridges = [];
      this.allLinesMatched = false;

      const pattern = Array.isArray(opts.absorptionPattern) ? opts.absorptionPattern : [];
      this.absorptionLines = this._buildAbsorptionLines(pattern);
    }

    bindBridge(bridge) {
      if (bridge && !this.linkedBridges.includes(bridge)) {
        this.linkedBridges.push(bridge);
      }
    }

    areBridgesStable() {
      if (this.linkedBridges.length === 0) return true;
      return this.linkedBridges.every((bridge) => bridge.stable);
    }

    _buildAbsorptionLines(pattern) {
      if (pattern.length === 0) return [];
      const isHorizontal = this.width > this.height;
      const span = isHorizontal ? this.width : this.height;
      const padding = Math.min(26, span * 0.22);
      const usable = Math.max(10, span - padding * 2);

      return pattern.map((rawBandIdx, idx) => {
        const bandIdx = rawBandIdx % Conduit.Config.SPECTRUM_BANDS.length;
        const spec = Conduit.Config.SPECTRUM_BANDS[bandIdx];
        const nmMatch = spec.name.match(/\d+nm/);
        const t = pattern.length === 1 ? 0.5 : idx / (pattern.length - 1);
        const posAlong = padding + t * usable;

        return {
          index: idx,
          bandIndex: bandIdx,
          color: spec.color,
          wavelength: nmMatch ? nmMatch[0] : spec.name,
          x: isHorizontal ? this.x + posAlong : this.x + this.width * 0.5,
          y: isHorizontal ? this.y + this.height * 0.5 : this.y + posAlong,
          matched: false,
          mismatched: false,
          mismatchWavelength: '',
          matchAnim: 0
        };
      });
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    /**
     * Evaluates all dispersed spectroscope rays against this lock's absorption lines.
     * @param {Array} spectroscopes
     */
    _evaluateAbsorptionLines(spectroscopes) {
      if (this.absorptionLines.length === 0 || !spectroscopes) return;

      const isHorizontal = this.width > this.height;
      const expandedRect = {
        x: this.x - 5,
        y: this.y - 5,
        width: this.width + 10,
        height: this.height + 10
      };

      for (const line of this.absorptionLines) {
        line.matched = false;
        line.mismatched = false;
        line.mismatchWavelength = '';
      }

      for (const spec of spectroscopes) {
        for (const band of spec.bands) {
          if (!Conduit.Collision.pointInRect(band.endX, band.endY, expandedRect)) {
            continue;
          }

          for (const line of this.absorptionLines) {
            const transverseDist = isHorizontal
              ? Math.abs(band.endX - line.x)
              : Math.abs(band.endY - line.y);

            if (transverseDist <= 18) {
              if (band.bandIndex === line.bandIndex) {
                line.matched = true;
              } else if (!line.matched) {
                line.mismatched = true;
                line.mismatchWavelength = band.wavelength;
              }
            }
          }
        }
      }

      for (const line of this.absorptionLines) {
        if (line.matched) {
          line.mismatched = false;
          line.mismatchWavelength = '';
        }
      }
    }

    /**
     * @param {number} dt
     * @param {number} nodesCollected
     * @param {Array} [spectroscopes]
     * @returns {boolean} True on the exact tick the lock disengages.
     */
    update(dt, nodesCollected, spectroscopes) {
      this.pulsePhase += dt * 4;
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      }

      let hasMismatch = false;
      if (!this.unlocked && this.absorptionLines.length > 0) {
        this._evaluateAbsorptionLines(spectroscopes);
        for (const line of this.absorptionLines) {
          const targetAnim = line.matched ? 1 : 0;
          line.matchAnim += (targetAnim - line.matchAnim) * Math.min(1, dt * 12);
          if (line.mismatched) hasMismatch = true;
        }
        this.allLinesMatched = this.absorptionLines.every((line) => line.matched);
      } else if (this.unlocked) {
        this.allLinesMatched = true;
      }

      this.mismatchPulse = hasMismatch ? Math.min(1, this.mismatchPulse + dt * 6) : Math.max(0, this.mismatchPulse - dt * 5);

      let justUnlocked = false;
      const shouldUnlock =
        this.absorptionLines.length > 0
          ? this.allLinesMatched && this.areBridgesStable()
          : nodesCollected >= this.unlockAtNodes && this.areBridgesStable();

      if (!this.unlocked && shouldUnlock) {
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
      const hasMismatch = this.mismatchPulse > 0.15;
      const leafColor =
        this.hitFlash > 0 || hasMismatch ? Conduit.Config.COLORS.ACCENT_ROSE : this.color;
      ctx.fillStyle = 'rgba(13, 21, 38, 0.92)';
      ctx.strokeStyle = leafColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = leafColor;
      ctx.shadowBlur = 12 * pulse;

      if (isHorizontal) {
        const leafW = this.width * 0.5 * remaining;
        ctx.fillRect(this.x, this.y, leafW, this.height);
        ctx.strokeRect(this.x, this.y, leafW, this.height);
        ctx.fillRect(this.x + this.width - leafW, this.y, leafW, this.height);
        ctx.strokeRect(this.x + this.width - leafW, this.y, leafW, this.height);
      } else {
        const leafH = this.height * 0.5 * remaining;
        ctx.fillRect(this.x, this.y, this.width, leafH);
        ctx.strokeRect(this.x, this.y, this.width, leafH);
        ctx.fillRect(this.x, this.y + this.height - leafH, this.width, leafH);
        ctx.strokeRect(this.x, this.y + this.height - leafH, this.width, leafH);
      }

      ctx.shadowBlur = 0;

      // Render absorption spectrum notches & live match/mismatch feedback while locked
      if (!this.unlocked) {
        if (this.absorptionLines.length > 0) {
          this._renderAbsorptionPattern(ctx, isHorizontal, pulse);
        } else {
          const cx = this.x + this.width * 0.5;
          const cy = this.y + this.height * 0.5;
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
      }

      ctx.restore();
    }

    _renderAbsorptionPattern(ctx, isHorizontal, pulse) {
      let matchedCount = 0;

      for (const line of this.absorptionLines) {
        if (line.matched) matchedCount += 1;

        ctx.save();
        ctx.translate(line.x, line.y);

        // Absorption notch backing slit
        const notchW = isHorizontal ? 10 : this.width + 6;
        const notchH = isHorizontal ? this.height + 6 : 10;
        ctx.fillStyle = '#050811';
        ctx.strokeStyle = line.mismatched
          ? Conduit.Config.COLORS.ACCENT_ROSE
          : line.matched
            ? Conduit.Config.COLORS.ACCENT_EMERALD
            : line.color;
        ctx.lineWidth = line.matched || line.mismatched ? 2.4 : 1.6;

        if (line.matched) {
          ctx.shadowColor = line.color;
          ctx.shadowBlur = 14;
        } else if (line.mismatched) {
          ctx.shadowColor = Conduit.Config.COLORS.ACCENT_ROSE;
          ctx.shadowBlur = 14 * pulse;
        }

        ctx.beginPath();
        ctx.roundRect(-notchW * 0.5, -notchH * 0.5, notchW, notchH, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Inner spectral absorption band indicator
        ctx.fillStyle = line.matched ? '#ffffff' : line.color;
        ctx.globalAlpha = line.matched ? 0.95 : 0.65;
        ctx.fillRect(
          isHorizontal ? -2 : -notchW * 0.34,
          isHorizontal ? -notchH * 0.34 : -2,
          isHorizontal ? 4 : notchW * 0.68,
          isHorizontal ? notchH * 0.68 : 4
        );
        ctx.globalAlpha = 1;

        // Compact wavelength numeric badge for color-blind accessibility
        const wlShort = line.wavelength ? line.wavelength.replace('nm', '') : '';
        if (wlShort) {
          const lx = isHorizontal ? 0 : -(this.width * 0.5 + 16);
          const ly = isHorizontal ? this.height * 0.5 + 13 : 0;
          ctx.fillStyle = line.matched ? Conduit.Config.COLORS.ACCENT_EMERALD : line.color;
          ctx.globalAlpha = 0.9;
          ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(wlShort, lx, ly);
          ctx.globalAlpha = 1;
        }

        // Match checkmark or Mismatch warning tag
        if (line.matched) {
          ctx.fillStyle = Conduit.Config.COLORS.ACCENT_EMERALD;
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#050811';
          ctx.font = '800 8px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', 0, 0.5);
        } else if (line.mismatched) {
          const offsetX = isHorizontal ? 0 : 28;
          const offsetY = isHorizontal ? -20 : 0;
          ctx.fillStyle = 'rgba(15, 10, 20, 0.94)';
          ctx.strokeStyle = Conduit.Config.COLORS.ACCENT_ROSE;
          ctx.lineWidth = 1.25;
          const tagText = `${line.mismatchWavelength}≠${line.wavelength}`;
          ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
          const tw = ctx.measureText(tagText).width + 10;
          ctx.beginPath();
          ctx.roundRect(offsetX - tw * 0.5, offsetY - 9, tw, 18, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = Conduit.Config.COLORS.ACCENT_ROSE;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagText, offsetX, offsetY + 0.5);
        }

        ctx.restore();
      }

      // Element header badge above/beside the lock
      const bx = this.x + this.width * 0.5;
      const by = this.y - 14;
      const waitingBridge = this.allLinesMatched && !this.areBridgesStable();
      const badge = waitingBridge
        ? `${this.elementSymbol} λ OK • NEED BRIDGE`
        : `${this.elementSymbol} ${matchedCount}/${this.absorptionLines.length}`;
      ctx.save();
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      const bw = ctx.measureText(badge).width + 14;
      ctx.fillStyle = 'rgba(7, 11, 22, 0.92)';
      ctx.strokeStyle = this.mismatchPulse > 0.15
        ? Conduit.Config.COLORS.ACCENT_ROSE
        : waitingBridge
          ? Conduit.Config.COLORS.ACCENT_AMBER
          : this.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - 9, bw, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = waitingBridge ? Conduit.Config.COLORS.ACCENT_AMBER : '#f8fafc';
      ctx.fillText(badge, bx, by + 0.5);
      ctx.restore();
    }
  }

  Conduit.RelayTrenchEnvironment = RelayTrenchEnvironment;
  Conduit.EnergyChannel = EnergyChannel;
  Conduit.PlasmaConduit = PlasmaConduit;
  Conduit.ElementalLock = ElementalLock;
})(window);
