/**
 * Plasma Conduit Spectroscope Assembly with Controllable Multi-Band Light Dispersion.
 * Supports real-time rail positioning, overall axis alignment, spread control,
 * individual band angle/lateral adjustment, barrier raycasting, and optical receptors.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class SpectroscopeAssembly {
    /**
     * @param {Object} opts
     */
    constructor(opts) {
      this.tag = 'spectroscope';
      this.shape = 'circle';
      this.x = opts.x;
      this.y = opts.y;
      this.radius = opts.radius || 26;
      this.color = opts.color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.solid = opts.solid !== false;
      this.label = opts.label || 'SPEC';
      this.active = true;

      this.angle = opts.angle !== undefined ? opts.angle : opts.initialAngle || 0;
      this.spread = opts.spread !== undefined ? opts.spread : 0.22;

      // Mounting rail bounds for positioning the spectroscope housing
      this.rail = opts.rail || {
        axis: 'free',
        minX: opts.x - 70,
        maxX: opts.x + 70,
        minY: opts.y - 70,
        maxY: opts.y + 70
      };

      // Interactive UI state
      this.hovered = false;
      this.selected = false;
      this.selectedBandIndex = -1; // -1 = all bands
      this.hoveredBandIndex = -1;
      this.hoveredAimHandle = false;
      this.hitFlash = 0;
      this.phase = Math.random() * Math.PI * 2;
      this.ringAngle = 0;

      // Dispersed spectral light bands
      const defaultBands = [
        { bandIndex: 0, angleOffset: 0, lateralOffset: -10 },
        { bandIndex: 1, angleOffset: 0, lateralOffset: 0 },
        { bandIndex: 2, angleOffset: 0, lateralOffset: 10 }
      ];

      this.bands = (opts.bands || defaultBands).map((b, idx) => {
        const bandIdx = b.bandIndex % Conduit.Config.SPECTRUM_BANDS.length;
        const spec = Conduit.Config.SPECTRUM_BANDS[bandIdx];
        const nmMatch = spec.name.match(/\d+nm/);
        return {
          index: idx,
          bandIndex: bandIdx,
          name: spec.name,
          wavelength: nmMatch ? nmMatch[0] : spec.name,
          color: spec.color,
          angleOffset: b.angleOffset || 0,
          lateralOffset: b.lateralOffset || 0,
          target: b.target || null,
          originX: this.x,
          originY: this.y,
          effectiveAngle: this.angle,
          endX: this.x,
          endY: this.y,
          dist: 120,
          hitWall: false,
          handleX: this.x,
          handleY: this.y,
          alignmentPct: 0,
          aligned: false,
          scoredOnce: false
        };
      });
    }

    triggerCollisionFlash() {
      this.hitFlash = 1;
    }

    /**
     * Repositions the spectroscope along its configured rail within arenaBounds.
     */
    setPosition(nx, ny, arenaBounds) {
      const margin = this.radius + 10;
      let tx = nx;
      let ty = ny;

      if (this.rail.axis === 'x') {
        ty = this.y;
        tx = Math.max(this.rail.minX, Math.min(this.rail.maxX, tx));
      } else if (this.rail.axis === 'y') {
        tx = this.x;
        ty = Math.max(this.rail.minY, Math.min(this.rail.maxY, ty));
      } else {
        tx = Math.max(this.rail.minX, Math.min(this.rail.maxX, tx));
        ty = Math.max(this.rail.minY, Math.min(this.rail.maxY, ty));
      }

      if (arenaBounds) {
        tx = Math.max(arenaBounds.x + margin, Math.min(arenaBounds.x + arenaBounds.width - margin, tx));
        ty = Math.max(arenaBounds.y + margin, Math.min(arenaBounds.y + arenaBounds.height - margin, ty));
      }

      this.x = tx;
      this.y = ty;
    }

    adjustAxisAngle(deltaAngle) {
      this.angle += deltaAngle;
    }

    adjustSpread(deltaSpread) {
      this.spread = Math.max(0.05, Math.min(0.65, this.spread + deltaSpread));
    }

    adjustBand(bandIdx, deltaAngleOffset, deltaLateralOffset) {
      const band = this.bands[bandIdx];
      if (!band) return;
      if (deltaAngleOffset) {
        band.angleOffset = Math.max(-0.75, Math.min(0.75, band.angleOffset + deltaAngleOffset));
      }
      if (deltaLateralOffset) {
        band.lateralOffset = Math.max(-36, Math.min(36, band.lateralOffset + deltaLateralOffset));
      }
    }

    getAimHandle() {
      const r = this.radius + 26;
      return {
        x: this.x + Math.cos(this.angle) * r,
        y: this.y + Math.sin(this.angle) * r,
        radius: 9
      };
    }

    getBandHandles() {
      return this.bands.map((b) => ({
        bandIndex: b.index,
        band: b,
        x: b.handleX,
        y: b.handleY,
        radius: 9
      }));
    }

    getAlignmentSummary() {
      let total = 0;
      let aligned = 0;
      for (const b of this.bands) {
        if (b.target) {
          total += 1;
          if (b.aligned) aligned += 1;
        }
      }
      return { aligned, total };
    }

    /**
     * Recomputes real-time raycast beams, handles, and receptor alignments.
     */
    update(dt, arenaBounds, obstacles) {
      this.phase += dt;
      this.ringAngle += dt * 0.85;
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
      }

      if (!arenaBounds) return;

      const count = this.bands.length;
      const mid = (count - 1) * 0.5;
      const perpX = -Math.sin(this.angle);
      const perpY = Math.cos(this.angle);
      const maxRayDist = 1400;

      for (let i = 0; i < count; i++) {
        const band = this.bands[i];
        const baseFanAngle = this.angle + (i - mid) * this.spread;
        band.effectiveAngle = baseFanAngle + band.angleOffset;

        // Lateral displacement along prism aperture plane
        const ox = this.x + perpX * band.lateralOffset;
        const oy = this.y + perpY * band.lateralOffset;
        band.originX = ox;
        band.originY = oy;

        const hit = Conduit.Collision.raycastArena(
          ox,
          oy,
          band.effectiveAngle,
          maxRayDist,
          arenaBounds,
          obstacles
        );

        band.endX = hit.endX;
        band.endY = hit.endY;
        band.dist = hit.dist;
        band.hitWall = hit.hitWall;

        const handleDist = Math.max(48, Math.min(96, hit.dist - 14));
        band.handleX = ox + Math.cos(band.effectiveAngle) * handleDist;
        band.handleY = oy + Math.sin(band.effectiveAngle) * handleDist;

        if (band.target) {
          const dTarget = Conduit.Collision.pointToSegmentDistance(
            band.target.x,
            band.target.y,
            ox,
            oy,
            hit.endX,
            hit.endY
          );
          band.alignmentPct = Math.max(0, Math.min(100, Math.round((1 - dTarget / 95) * 100)));
          band.aligned = dTarget <= 16;
        } else {
          band.alignmentPct = 100;
          band.aligned = false;
        }
      }
    }

    /**
     * Renders the mounting rail, target receptors, and physical spectroscope housing.
     * @param {CanvasRenderingContext2D} ctx
     */
    renderBase(ctx) {
      this._renderRail(ctx);
      this._renderReceptors(ctx);
      this._renderHousing(ctx);
    }

    _renderRail(ctx) {
      ctx.save();
      ctx.strokeStyle = '#1e2f4f';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      if (this.rail.axis === 'x') {
        ctx.beginPath();
        ctx.moveTo(this.rail.minX, this.y);
        ctx.lineTo(this.rail.maxX, this.y);
        ctx.stroke();

        ctx.strokeStyle = this.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
      } else if (this.rail.axis === 'y') {
        ctx.beginPath();
        ctx.moveTo(this.x, this.rail.minY);
        ctx.lineTo(this.x, this.rail.maxY);
        ctx.stroke();

        ctx.strokeStyle = this.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(
          this.rail.minX,
          this.rail.minY,
          this.rail.maxX - this.rail.minX,
          this.rail.maxY - this.rail.minY
        );
      }
      ctx.restore();
    }

    _renderReceptors(ctx) {
      for (const band of this.bands) {
        if (!band.target) continue;
        const tx = band.target.x;
        const ty = band.target.y;
        const pulse = 1 + Math.sin(this.phase * 4 + band.index) * 0.12;

        ctx.save();
        ctx.translate(tx, ty);

        // Outer target ring
        ctx.beginPath();
        ctx.arc(0, 0, (band.aligned ? 17 : 15) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = band.aligned ? 0.95 : 0.45;
        ctx.lineWidth = band.aligned ? 2.5 : 1.5;
        if (band.aligned) {
          ctx.shadowColor = band.color;
          ctx.shadowBlur = 14;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Inner receptor core
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = band.aligned ? band.color : '#0b1222';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = band.color;
        ctx.stroke();

        // Band index & wavelength tag
        const wlShort = band.wavelength ? band.wavelength.replace('nm', '') : '';
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = band.aligned ? '#34d399' : '#cbd5e1';
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(band.aligned ? `LOCK ${wlShort}` : `B${band.index + 1} ${wlShort}`, 0, 26);

        ctx.restore();
      }
    }

    _renderHousing(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);

      // Selection halo
      if (this.selected || this.hovered) {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 11, 0, Math.PI * 2);
        ctx.strokeStyle = this.selected ? '#f8fafc' : this.color;
        ctx.globalAlpha = this.selected ? 0.85 : 0.5;
        ctx.lineWidth = this.selected ? 2 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Base mounting plate
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1527';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#253759';
      ctx.stroke();

      // Rotating segmented prism ring
      ctx.save();
      ctx.rotate(-this.ringAngle);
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

      // Central prism triangle oriented along emission axis
      ctx.save();
      ctx.rotate(this.angle);
      ctx.beginPath();
      ctx.moveTo(this.radius * 0.62, 0);
      ctx.lineTo(-this.radius * 0.42, -this.radius * 0.48);
      ctx.lineTo(-this.radius * 0.42, this.radius * 0.48);
      ctx.closePath();
      ctx.fillStyle = '#14223d';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.hitFlash > 0 ? '#fb7185' : this.color;
      ctx.stroke();
      ctx.restore();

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
      ctx.fillStyle = this.selected ? '#f8fafc' : '#94a3b8';
      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.label, 0, this.radius + 16);

      ctx.restore();
    }

    /**
     * Renders real-time dispersed light rays, photon packets, termination flares,
     * and interactive adjustment handles.
     * @param {CanvasRenderingContext2D} ctx
     */
    renderBeams(ctx) {
      for (const band of this.bands) {
        const isBandFocused =
          this.selected &&
          (this.selectedBandIndex === -1 || this.selectedBandIndex === band.index);
        const speed = band.aligned ? 210 : 120;
        const pulseOffset = (this.phase * speed) % 44;

        ctx.save();
        ctx.lineCap = 'round';

        // 1. Wide spectral aura
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = band.aligned ? 0.34 : isBandFocused ? 0.24 : 0.16;
        ctx.lineWidth = band.aligned ? 14 : 9;
        ctx.beginPath();
        ctx.moveTo(band.originX, band.originY);
        ctx.lineTo(band.endX, band.endY);
        ctx.stroke();

        // 2. Primary dispersion ray
        ctx.globalAlpha = band.aligned ? 0.92 : 0.72;
        ctx.lineWidth = band.aligned ? 4 : 2.6;
        ctx.shadowColor = band.color;
        ctx.shadowBlur = band.aligned ? 14 : 8;
        ctx.beginPath();
        ctx.moveTo(band.originX, band.originY);
        ctx.lineTo(band.endX, band.endY);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // 3. Animated photon stream dashes moving outward along ray
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = band.aligned ? 0.88 : 0.45;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([10, 34]);
        ctx.lineDashOffset = -pulseOffset;
        ctx.beginPath();
        ctx.moveTo(band.originX, band.originY);
        ctx.lineTo(band.endX, band.endY);
        ctx.stroke();
        ctx.setLineDash([]);

        // 4. Beam termination impact flare on barrier/wall
        if (band.hitWall) {
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = band.color;
          ctx.beginPath();
          ctx.arc(band.endX, band.endY, band.aligned ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // Render interactive control knobs when spectroscope is selected or hovered
      if (this.selected || this.hovered) {
        this._renderControlHandles(ctx);
      }
    }

    _renderControlHandles(ctx) {
      const aim = this.getAimHandle();

      // Main Prism Aim Ring Handle
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(aim.x, aim.y);
      ctx.stroke();

      ctx.fillStyle = this.hoveredAimHandle ? '#ffffff' : '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aim.x, aim.y, aim.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Individual Band Dispersion Handles
      for (const h of this.getBandHandles()) {
        const isHovered = this.hoveredBandIndex === h.bandIndex;
        const isSelected = this.selected && this.selectedBandIndex === h.bandIndex;
        ctx.save();
        ctx.fillStyle = isHovered || isSelected ? h.band.color : '#0b1222';
        ctx.strokeStyle = isSelected ? '#ffffff' : h.band.color;
        ctx.lineWidth = isHovered || isSelected ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isHovered || isSelected ? '#070b16' : '#f8fafc';
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`${h.bandIndex + 1}`, h.x, h.y + 0.5);
        ctx.restore();
      }
    }
  }

  Conduit.SpectroscopeAssembly = SpectroscopeAssembly;
})(window);
