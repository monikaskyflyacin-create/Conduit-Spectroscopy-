/**
 * Industrial Substation Theme, Plasma Effects & Animated UI Renderer.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class SubstationTheme {
    constructor() {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      this.width = WIDTH;
      this.height = HEIGHT;

      // Ionized plasma embers rising across the substation chamber
      this.particles = [];
      const bands = Conduit.Config.SPECTRUM_BANDS;
      for (let i = 0; i < 48; i++) {
        const band = bands[i % bands.length];
        this.particles.push({
          x: Math.random() * WIDTH,
          y: Math.random() * HEIGHT,
          vy: 18 + Math.random() * 34,
          vx: (Math.random() - 0.5) * 12,
          size: 1.2 + Math.random() * 2.4,
          alpha: 0.25 + Math.random() * 0.55,
          color: band.color,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Periodic high-voltage plasma arc discharges between pylons
      this.arcs = [
        { x1: 92, y1: 180, x2: 92, y2: 330, color: '#38bdf8', seed: 0, timer: 0 },
        { x1: 1108, y1: 180, x2: 1108, y2: 330, color: '#a78bfa', seed: 1, timer: 0.35 },
        { x1: 136, y1: 500, x2: 245, y2: 500, color: '#34d399', seed: 2, timer: 0.6 },
        { x1: 955, y1: 500, x2: 1064, y2: 500, color: '#fbbf24', seed: 3, timer: 0.85 }
      ];
    }

    /** @param {number} dt */
    update(dt) {
      for (const p of this.particles) {
        p.y -= p.vy * dt;
        p.x += (p.vx + Math.sin(p.phase) * 6) * dt;
        p.phase += dt * 2.2;
        if (p.y < -10) {
          p.y = this.height + 10;
          p.x = Math.random() * this.width;
        }
        if (p.x < 0) p.x = this.width;
        if (p.x > this.width) p.x = 0;
      }

      for (const arc of this.arcs) {
        arc.timer += dt;
        if (arc.timer >= 0.08) {
          arc.timer = 0;
          arc.seed = (arc.seed + 1) % 1000;
        }
      }
    }

    /**
     * Renders the full industrial substation environment and plasma conduits.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} phase
     * @param {Object} [options]
     */
    renderBackdrop(ctx, phase, options) {
      const opts = options || {};
      const showCore = opts.showCore !== false;
      const w = this.width;
      const h = this.height;

      ctx.save();

      // Deep industrial bay gradient
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.44, 60, w * 0.5, h * 0.5, w * 0.72);
      bgGrad.addColorStop(0, '#0f1b35');
      bgGrad.addColorStop(0.55, '#080e1d');
      bgGrad.addColorStop(1, '#04070f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Floor & wall structural blueprint grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Steel substation structural columns & busbar towers
      this._renderTransformerBay(ctx, 22, phase, '#38bdf8');
      this._renderTransformerBay(ctx, w - 154, phase + 1.4, '#a78bfa');

      // Overhead & floor steel gantries with caution chevrons
      this._renderHazardBeam(ctx, 0, 0, w, 16);
      this._renderHazardBeam(ctx, 0, h - 18, w, 18);

      // Horizontal power busbars feeding center reactor
      this._renderBusbarConduit(ctx, 154, 195, w - 154, 195, '#38bdf8', phase);
      this._renderBusbarConduit(ctx, 154, 525, w - 154, 525, '#34d399', phase + 1.8);

      // Central rotating Spectroscope Reactor Ring behind menu
      if (showCore) {
        this._renderReactorCore(ctx, w * 0.5, 295, phase);
      }

      // High-voltage plasma arcs
      for (const arc of this.arcs) {
        this._renderPlasmaArc(ctx, arc.x1, arc.y1, arc.x2, arc.y2, arc.color, arc.seed);
      }

      // Ionized plasma embers
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.phase));
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle animated scanner sweep
      const scanY = ((phase * 58) % (h + 120)) - 60;
      const scanGrad = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      scanGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.045)');
      scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 30, w, 60);

      ctx.restore();
    }

    _renderTransformerBay(ctx, x, phase, glowColor) {
      ctx.save();

      // Main steel housing
      ctx.fillStyle = '#0c1426';
      ctx.strokeStyle = '#1e2e4a';
      ctx.lineWidth = 2;
      ctx.fillRect(x, 42, 132, 636);
      ctx.strokeRect(x, 42, 132, 636);

      // Vertical heavy girder ribs
      ctx.fillStyle = '#15223c';
      ctx.fillRect(x + 12, 56, 16, 608);
      ctx.fillRect(x + 104, 56, 16, 608);

      // Ceramic high-voltage insulator coils
      for (let row = 0; row < 5; row++) {
        const y = 96 + row * 116;
        ctx.fillStyle = '#101a30';
        ctx.strokeStyle = '#263a5e';
        ctx.lineWidth = 1.5;
        ctx.fillRect(x + 36, y, 60, 74);
        ctx.strokeRect(x + 36, y, 60, 74);

        // Glowing plasma coil core
        const pulse = 0.45 + 0.55 * Math.sin(phase * 2.5 + row * 0.9);
        ctx.fillStyle = glowColor;
        ctx.globalAlpha = 0.18 + pulse * 0.35;
        ctx.fillRect(x + 44, y + 12, 44, 50);
        ctx.globalAlpha = 1;

        // Horizontal cooling fins
        ctx.strokeStyle = '#334b74';
        for (let fin = 0; fin < 4; fin++) {
          const fy = y + 16 + fin * 14;
          ctx.beginPath();
          ctx.moveTo(x + 38, fy);
          ctx.lineTo(x + 94, fy);
          ctx.stroke();
        }

        // Status LED
        ctx.beginPath();
        ctx.arc(x + 66, y - 10, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = pulse > 0.5 ? glowColor : '#334155';
        ctx.fill();
      }

      ctx.restore();
    }

    _renderHazardBeam(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = '#090f1e';
      ctx.fillRect(x, y, w, h);

      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      const stripeW = 18;
      for (let sx = -h; sx < w + h; sx += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + stripeW, y + h);
        ctx.lineTo(sx + stripeW + h, y);
        ctx.lineTo(sx + h, y);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = '#1e2c48';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    _renderBusbarConduit(ctx, x1, y1, x2, y2, color, phase) {
      ctx.save();
      ctx.strokeStyle = '#192742';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated plasma pulse packet traveling along busbar
      const t = (phase * 0.28) % 1;
      const px = x1 + (x2 - x1) * t;
      const grad = ctx.createLinearGradient(px - 90, y1, px + 90, y1);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    _renderReactorCore(ctx, cx, cy, phase) {
      ctx.save();
      ctx.translate(cx, cy);

      // Soft ambient plasma bloom
      const bloom = ctx.createRadialGradient(0, 0, 20, 0, 0, 240);
      bloom.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      bloom.addColorStop(0.5, 'rgba(167, 139, 250, 0.07)');
      bloom.addColorStop(1, 'rgba(5, 8, 17, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, 240, 0, Math.PI * 2);
      ctx.fill();

      // Outer segmented stator ring
      ctx.save();
      ctx.rotate(phase * 0.22);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3 + 0.08;
        const a1 = ((i + 1) * Math.PI) / 3 - 0.08;
        ctx.beginPath();
        ctx.arc(0, 0, 205, a0, a1);
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating inner spectral ring
      ctx.save();
      ctx.rotate(-phase * 0.45);
      Conduit.Config.SPECTRUM_BANDS.forEach((band, idx) => {
        const seg = (Math.PI * 2) / 5;
        const a0 = idx * seg + 0.06;
        const a1 = (idx + 1) * seg - 0.06;
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 165, a0, a1);
        ctx.stroke();
      });
      ctx.restore();

      ctx.restore();
    }

    _renderPlasmaArc(ctx, x1, y1, x2, y2, color, seed) {
      const segments = 9;
      const pts = [{ x: x1, y: y1 }];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const jitter = ((n - Math.floor(n)) - 0.5) * 18;
        pts.push({
          x: x1 + dx * t + nx * jitter,
          y: y1 + dy * t + ny * jitter
        });
      }
      pts.push({ x: x2, y: y2 });

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.72;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // White-hot plasma core filament
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.85;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Traces a chamfered futuristic polygon path.
     */
    traceChamferRect(ctx, x, y, w, h, cut) {
      const c = Math.min(cut || 12, w * 0.4, h * 0.4);
      ctx.beginPath();
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w - c, y);
      ctx.lineTo(x + w, y + c);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.lineTo(x, y + h - c);
      ctx.lineTo(x, y + c);
      ctx.closePath();
    }

    /**
     * Draws an industrial chamfered panel with optional plasma border glow.
     */
    drawChamferPanel(ctx, rect, accentColor, cut) {
      const accent = accentColor || Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.save();
      this.traceChamferRect(ctx, rect.x, rect.y, rect.width, rect.height, cut || 14);
      ctx.fillStyle = 'rgba(9, 15, 30, 0.9)';
      ctx.fill();

      ctx.lineWidth = 1.75;
      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Corner rivets
      const r = 2;
      const pad = 10;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      [
        [rect.x + pad + 4, rect.y + pad],
        [rect.x + rect.width - pad - 4, rect.y + pad],
        [rect.x + pad + 4, rect.y + rect.height - pad],
        [rect.x + rect.width - pad - 4, rect.y + rect.height - pad]
      ].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    /**
     * Draws an animated industrial plasma button with corner brackets and status LED.
     */
    drawPlasmaButton(ctx, rect, label, sublabel, isHighlighted, accentColor, phase, isDanger) {
      const baseAccent = isDanger
        ? Conduit.Config.COLORS.ACCENT_ROSE
        : accentColor || Conduit.Config.COLORS.ACCENT_CYAN;

      ctx.save();
      this.traceChamferRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);

      if (isHighlighted) {
        const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y);
        grad.addColorStop(0, 'rgba(20, 35, 64, 0.96)');
        grad.addColorStop(0.5, 'rgba(28, 48, 84, 0.96)');
        grad.addColorStop(1, 'rgba(20, 35, 64, 0.96)');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = 'rgba(11, 18, 34, 0.9)';
      }
      ctx.fill();

      if (isHighlighted) {
        ctx.shadowColor = baseAccent;
        ctx.shadowBlur = 16;
      }
      ctx.lineWidth = isHighlighted ? 2 : 1.3;
      ctx.strokeStyle = isHighlighted ? baseAccent : '#273a5c';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Left plasma charge indicator bar
      const barPulse = isHighlighted ? 0.75 + 0.25 * Math.sin(phase * 7) : 0.35;
      ctx.fillStyle = baseAccent;
      ctx.globalAlpha = barPulse;
      ctx.fillRect(rect.x + 12, rect.y + 10, 4, rect.height - 20);
      ctx.globalAlpha = 1;

      // Animated energy sweep when highlighted
      if (isHighlighted) {
        ctx.save();
        this.traceChamferRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
        ctx.clip();
        const sweepX = rect.x + ((phase * 190) % (rect.width + 120)) - 60;
        const sweep = ctx.createLinearGradient(sweepX - 40, 0, sweepX + 40, 0);
        sweep.addColorStop(0, 'rgba(255,255,255,0)');
        sweep.addColorStop(0.5, 'rgba(255,255,255,0.08)');
        sweep.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sweep;
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
        ctx.restore();
      }

      // Label & optional sublabel
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isHighlighted ? '#ffffff' : '#cbd5e1';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      const labelY = sublabel ? rect.y + rect.height * 0.38 : rect.y + rect.height * 0.5;
      ctx.fillText(label, rect.x + 28, labelY);

      if (sublabel) {
        ctx.fillStyle = isHighlighted ? baseAccent : '#64748b';
        ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(sublabel, rect.x + 28, rect.y + rect.height * 0.72);
      }

      // Right status LED pip
      ctx.beginPath();
      ctx.arc(rect.x + rect.width - 20, rect.y + rect.height * 0.5, 4, 0, Math.PI * 2);
      ctx.fillStyle = isHighlighted ? baseAccent : '#334155';
      if (isHighlighted) {
        ctx.shadowColor = baseAccent;
        ctx.shadowBlur = 10;
      }
      ctx.fill();

      ctx.restore();
    }

    /**
     * Draws a crisp industrial padlock icon centered at (cx, cy).
     */
    drawPadlock(ctx, cx, cy, color) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.2;

      // Shackle
      ctx.beginPath();
      ctx.arc(0, -6, 7, Math.PI, 0);
      ctx.stroke();

      // Body
      ctx.beginPath();
      ctx.roundRect(-10, -2, 20, 15, 3);
      ctx.fill();

      // Keyhole
      ctx.fillStyle = '#070b16';
      ctx.beginPath();
      ctx.arc(0, 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1, 5, 2, 4.5);

      ctx.restore();
    }
  }

  Conduit.SubstationTheme = SubstationTheme;
})(window);
