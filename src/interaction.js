/**
 * Unified Keyboard & Mouse Interaction Controller for Gameplay Objects.
 * Handles selecting, dragging, keyboard positioning, slot snapping, hover states,
 * selection indicators, and visual interaction feedback.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class InteractionController {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
      this.canvas = canvas;
      this.selectedBlock = null;
      this.draggingBlock = null;
      this.grabbedBlock = null;
      this.dragOffset = { x: 0, y: 0 };

      this.hoveredTarget = null;
      this.snapCandidateSlot = null;

      this.ripples = [];
      this.sparks = [];
    }

    reset() {
      this.selectedBlock = null;
      this.draggingBlock = null;
      this.grabbedBlock = null;
      this.hoveredTarget = null;
      this.snapCandidateSlot = null;
      this.ripples = [];
      this.sparks = [];
      this._setCursor('crosshair');
    }

    hasActiveSelection() {
      return Boolean(this.selectedBlock || this.draggingBlock || this.grabbedBlock);
    }

    isBlockGrabbedByKeyboard() {
      return Boolean(this.grabbedBlock);
    }

    clearSelection() {
      if (this.selectedBlock) {
        this.selectedBlock.selected = false;
        this.selectedBlock.grabbedByKeyboard = false;
        this.selectedBlock.dragging = false;
      }
      this.selectedBlock = null;
      this.draggingBlock = null;
      this.grabbedBlock = null;
    }

    /**
     * Updates hover detection, mouse drag/drop, keyboard selection/positioning,
     * slot matching, and visual feedback effects.
     * @param {number} dt
     * @param {Conduit.InputManager} input
     * @param {Object} activeLevel
     * @param {Object} session
     * @param {Function} onNotify
     */
    update(dt, input, activeLevel, session, onNotify) {
      input._arenaClickConsumed = false;
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];
      const environment = activeLevel.environment;
      const arenaBounds = activeLevel.arenaBounds;

      this._updateEffects(dt);
      this._updateHoverState(input, activeLevel);

      // Handle dragging block with mouse
      if (this.draggingBlock) {
        const block = this.draggingBlock;
        const margin = block.size * 0.5 + 4;
        block.targetX = this._clamp(
          input.mouse.x + this.dragOffset.x,
          arenaBounds.x + margin,
          arenaBounds.x + arenaBounds.width - margin
        );
        block.targetY = this._clamp(
          input.mouse.y + this.dragOffset.y,
          arenaBounds.y + margin,
          arenaBounds.y + arenaBounds.height - margin
        );

        this.snapCandidateSlot = this._findNearestOpenSlot(block.targetX, block.targetY, slots, 64);

        if (input.mouse.released || !input.mouse.down) {
          this._finishMouseDrag(block, slots, session, onNotify);
        }
      } else {
        // Mouse click interactions on objects
        if (input.mouse.clicked && Conduit.Collision.pointInRect(input.mouse.x, input.mouse.y, arenaBounds)) {
          this._handleArenaClick(input, activeLevel, session, onNotify);
        }

        // Keyboard selection cycling (Tab / Q)
        if (input.wasAnyKeyPressed(['Tab', 'KeyQ']) && blocks.length > 0) {
          this._cycleBlockSelection(blocks);
        }

        // Keyboard grab / drop (Space / G / E)
        if (input.wasAnyKeyPressed(['Space', 'KeyG'])) {
          this._toggleKeyboardGrab(activeLevel, session, onNotify);
        } else if (input.wasKeyPressed('KeyE') && !this.grabbedBlock) {
          this._grabNearestBlock(activeLevel, onNotify);
        }

        // Keyboard spectroscope calibration (F)
        if (input.wasKeyPressed('KeyF') && environment) {
          this._calibrateNearestSpectroscope(activeLevel, onNotify);
        }
      }

      // Keyboard movement of grabbed block
      if (this.grabbedBlock) {
        const move = input.getMovementVector();
        if (move.x !== 0 || move.y !== 0) {
          const speed = 320;
          const margin = this.grabbedBlock.size * 0.5 + 4;
          this.grabbedBlock.x = this._clamp(
            this.grabbedBlock.x + move.x * speed * dt,
            arenaBounds.x + margin,
            arenaBounds.x + arenaBounds.width - margin
          );
          this.grabbedBlock.y = this._clamp(
            this.grabbedBlock.y + move.y * speed * dt,
            arenaBounds.y + margin,
            arenaBounds.y + arenaBounds.height - margin
          );
          this.grabbedBlock.targetX = this.grabbedBlock.x;
          this.grabbedBlock.targetY = this.grabbedBlock.y;
        }
        this.snapCandidateSlot = this._findNearestOpenSlot(
          this.grabbedBlock.x,
          this.grabbedBlock.y,
          slots,
          68
        );
      } else if (!this.draggingBlock) {
        this.snapCandidateSlot = null;
      }

      // Update all blocks & slots
      for (const block of blocks) {
        block.selected = this.selectedBlock === block;
        block.update(dt);
      }

      let matchedCount = 0;
      for (const slot of slots) {
        slot.update(dt, this.snapCandidateSlot === slot);
        if (slot.matched) matchedCount += 1;
      }
      session.slotsMatched = matchedCount;
      session.slotsTotal = slots.length;

      this._updateCursorStyle(input, arenaBounds);
    }

    _updateHoverState(input, activeLevel) {
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];
      const specs = activeLevel.environment ? activeLevel.environment.spectroscopes : [];
      const locks = activeLevel.environment ? activeLevel.environment.locks : [];
      const nodes = activeLevel.nodes || [];

      for (const b of blocks) b.hovered = false;
      for (const s of slots) s.hovered = false;

      this.hoveredTarget = null;
      const mx = input.mouse.x;
      const my = input.mouse.y;

      // Priority 1: Polarity Blocks (check top-down / reverse render order)
      for (let i = blocks.length - 1; i >= 0; i--) {
        const block = blocks[i];
        if (Conduit.Collision.pointInRect(mx, my, block.getBoundsRect())) {
          block.hovered = true;
          this.hoveredTarget = {
            kind: 'block',
            entity: block,
            x: block.x,
            y: block.y - block.size * 0.5 - 14,
            label: `POLARITY BLOCK [${block.polarityCfg.symbol}] — DRAG OR [TAB/SPACE]`,
            color: block.polarityCfg.color
          };
          return;
        }
      }

      // Priority 2: Conduit Slots
      for (const slot of slots) {
        if (Conduit.Collision.pointInRect(mx, my, slot.getBoundsRect())) {
          slot.hovered = true;
          const status = slot.matched
            ? 'ENERGIZED'
            : slot.occupant
              ? 'MISMATCH'
              : `REQUIRES ${slot.polarityCfg.label}`;
          this.hoveredTarget = {
            kind: 'slot',
            entity: slot,
            x: slot.x,
            y: slot.y - slot.size * 0.5 - 14,
            label: `CONDUIT SLOT (${status})`,
            color: slot.polarityCfg.color
          };
          return;
        }
      }

      // Priority 3: Spectroscope Assemblies
      for (const spec of specs) {
        if (Conduit.Collision.pointInCircle(mx, my, spec)) {
          this.hoveredTarget = {
            kind: 'spectroscope',
            entity: spec,
            x: spec.x,
            y: spec.y - spec.radius - 14,
            label: `${spec.label} — CLICK OR [F] TO ROTATE PRISM`,
            color: spec.color
          };
          return;
        }
      }

      // Priority 4: Elemental Locks
      for (const lock of locks) {
        if (lock.active && Conduit.Collision.pointInRect(mx, my, lock)) {
          this.hoveredTarget = {
            kind: 'lock',
            entity: lock,
            x: lock.x + lock.width * 0.5,
            y: lock.y - 14,
            label: `${lock.element} LOCK — REQUIRES ${lock.unlockAtNodes} NODES`,
            color: lock.color
          };
          return;
        }
      }

      // Priority 5: Active Spectrum Nodes
      for (const node of nodes) {
        if (node.active && Conduit.Collision.pointInCircle(mx, my, { x: node.x, y: node.y, radius: node.radius + 6 })) {
          this.hoveredTarget = {
            kind: 'node',
            entity: node,
            x: node.x,
            y: node.y - node.radius - 14,
            label: 'SPECTRAL NODE — PILOT PROBE TO CALIBRATE',
            color: node.color
          };
          return;
        }
      }
    }

    _handleArenaClick(input, activeLevel, session, onNotify) {
      const mx = input.mouse.x;
      const my = input.mouse.y;
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];
      const specs = activeLevel.environment ? activeLevel.environment.spectroscopes : [];
      const locks = activeLevel.environment ? activeLevel.environment.locks : [];

      // 1. Click a Polarity Block to select & start dragging
      for (let i = blocks.length - 1; i >= 0; i--) {
        const block = blocks[i];
        if (Conduit.Collision.pointInRect(mx, my, block.getBoundsRect())) {
          input._arenaClickConsumed = true;
          this._selectBlock(block);
          this._detachFromSlot(block);
          block.grabbedByKeyboard = false;
          this.grabbedBlock = null;
          block.dragging = true;
          this.draggingBlock = block;
          this.dragOffset.x = block.x - mx;
          this.dragOffset.y = block.y - my;
          this._spawnRipple(block.x, block.y, block.polarityCfg.color, 34);
          return;
        }
      }

      // 2. Click an empty Conduit Slot while a block is selected to position it there
      if (this.selectedBlock) {
        for (const slot of slots) {
          if (!slot.occupant && Conduit.Collision.pointInRect(mx, my, slot.getBoundsRect())) {
            input._arenaClickConsumed = true;
            this._detachFromSlot(this.selectedBlock);
            this.selectedBlock.grabbedByKeyboard = false;
            this.grabbedBlock = null;
            this._seatBlockInSlot(this.selectedBlock, slot, session, onNotify);
            return;
          }
        }
      }

      // 3. Click a Spectroscope Assembly to rotate prism angle
      for (const spec of specs) {
        if (Conduit.Collision.pointInCircle(mx, my, spec)) {
          input._arenaClickConsumed = true;
          spec.angle += Math.PI / 4;
          this._spawnRipple(spec.x, spec.y, spec.color, spec.radius + 26);
          this._spawnSparks(spec.x, spec.y, spec.color, 8);
          onNotify(`${spec.label} PRISM ROTATED`, spec.color, 1.5);
          return;
        }
      }

      // 4. Click a locked Elemental Lock for status feedback
      for (const lock of locks) {
        if (lock.active && Conduit.Collision.pointInRect(mx, my, lock)) {
          input._arenaClickConsumed = true;
          lock.triggerCollisionFlash();
          const remaining = Math.max(0, lock.unlockAtNodes - session.nodesCollected);
          onNotify(
            `${lock.element} LOCK SEALED — CALIBRATE ${remaining} MORE NODE${remaining === 1 ? '' : 'S'}`,
            lock.color,
            2.0
          );
          return;
        }
      }

      // Clicking empty floor clears keyboard grab/selection cleanly while setting probe waypoint
      if (this.grabbedBlock) {
        this.grabbedBlock.grabbedByKeyboard = false;
        this.grabbedBlock = null;
      }
    }

    _finishMouseDrag(block, slots, session, onNotify) {
      block.dragging = false;
      this.draggingBlock = null;

      const candidate = this._findNearestOpenSlot(block.targetX, block.targetY, slots, 64);
      if (candidate) {
        this._seatBlockInSlot(block, candidate, session, onNotify);
      } else {
        this._spawnRipple(block.x, block.y, block.polarityCfg.color, 28);
      }
      this.snapCandidateSlot = null;
    }

    _cycleBlockSelection(blocks) {
      if (this.grabbedBlock) {
        this.grabbedBlock.grabbedByKeyboard = false;
        this.grabbedBlock = null;
      }
      const idx = this.selectedBlock ? blocks.indexOf(this.selectedBlock) : -1;
      const next = blocks[(idx + 1) % blocks.length];
      this._selectBlock(next);
      this._spawnRipple(next.x, next.y, next.polarityCfg.color, 34);
    }

    _toggleKeyboardGrab(activeLevel, session, onNotify) {
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];

      if (this.grabbedBlock) {
        const block = this.grabbedBlock;
        block.grabbedByKeyboard = false;
        this.grabbedBlock = null;

        const candidate = this._findNearestOpenSlot(block.x, block.y, slots, 68);
        if (candidate) {
          this._seatBlockInSlot(block, candidate, session, onNotify);
        } else {
          this._spawnRipple(block.x, block.y, block.polarityCfg.color, 30);
        }
        this.snapCandidateSlot = null;
        return;
      }

      // If no block selected, grab nearest block to probe
      if (!this.selectedBlock && blocks.length > 0) {
        const probe = activeLevel.player;
        let best = blocks[0];
        let bestDist = Infinity;
        for (const b of blocks) {
          const d = Math.hypot(b.x - probe.x, b.y - probe.y);
          if (d < bestDist) {
            bestDist = d;
            best = b;
          }
        }
        this._selectBlock(best);
      }

      if (this.selectedBlock) {
        this._detachFromSlot(this.selectedBlock);
        this.selectedBlock.grabbedByKeyboard = true;
        this.grabbedBlock = this.selectedBlock;
        this._spawnRipple(this.grabbedBlock.x, this.grabbedBlock.y, '#fbbf24', 38);
        onNotify(
          `GRABBED BLOCK [${this.grabbedBlock.polarityCfg.symbol}] — MOVE WITH WASD/ARROWS, PRESS SPACE TO PLACE`,
          '#fbbf24',
          2.2
        );
      }
    }

    _grabNearestBlock(activeLevel, onNotify) {
      const blocks = activeLevel.polarityBlocks || [];
      if (blocks.length === 0) return;

      const probe = activeLevel.player;
      let nearest = null;
      let bestDist = 90;
      for (const b of blocks) {
        const d = Math.hypot(b.x - probe.x, b.y - probe.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = b;
        }
      }
      if (nearest) {
        this._selectBlock(nearest);
        this._detachFromSlot(nearest);
        nearest.grabbedByKeyboard = true;
        this.grabbedBlock = nearest;
        this._spawnRipple(nearest.x, nearest.y, '#fbbf24', 38);
        onNotify(
          `GRABBED BLOCK [${nearest.polarityCfg.symbol}] — MOVE WITH WASD/ARROWS, SPACE TO DROP`,
          '#fbbf24',
          2.2
        );
      }
    }

    _calibrateNearestSpectroscope(activeLevel, onNotify) {
      const specs = activeLevel.environment.spectroscopes || [];
      const probe = activeLevel.player;
      let target = null;
      let bestDist = 110;

      for (const spec of specs) {
        const d = Math.hypot(spec.x - probe.x, spec.y - probe.y);
        if (d < bestDist) {
          bestDist = d;
          target = spec;
        }
      }
      if (!target && this.hoveredTarget && this.hoveredTarget.kind === 'spectroscope') {
        target = this.hoveredTarget.entity;
      }

      if (target) {
        target.angle += Math.PI / 4;
        this._spawnRipple(target.x, target.y, target.color, target.radius + 26);
        this._spawnSparks(target.x, target.y, target.color, 8);
        onNotify(`${target.label} PRISM ROTATED`, target.color, 1.5);
      }
    }

    _selectBlock(block) {
      if (this.selectedBlock && this.selectedBlock !== block) {
        this.selectedBlock.selected = false;
      }
      this.selectedBlock = block;
      block.selected = true;
    }

    _detachFromSlot(block) {
      if (block.slottedIn) {
        block.slottedIn.occupant = null;
        block.slottedIn.matched = false;
        block.slottedIn = null;
      }
    }

    _seatBlockInSlot(block, slot, session, onNotify) {
      this._detachFromSlot(block);
      slot.occupant = block;
      block.slottedIn = slot;
      block.targetX = slot.x;
      block.targetY = slot.y;
      slot.matched = block.polarity === slot.requiredPolarity;

      if (slot.matched) {
        if (!slot._scoredOnce) {
          slot._scoredOnce = true;
          session.score += 200;
        }
        this._spawnRipple(slot.x, slot.y, Conduit.Config.COLORS.ACCENT_EMERALD, 52);
        this._spawnSparks(slot.x, slot.y, Conduit.Config.COLORS.ACCENT_EMERALD, 14);
        onNotify(
          `CONDUIT SLOT ENERGIZED [${block.polarityCfg.symbol}]`,
          Conduit.Config.COLORS.ACCENT_EMERALD,
          1.8
        );
      } else {
        block.triggerMismatchFlash();
        this._spawnRipple(slot.x, slot.y, Conduit.Config.COLORS.ACCENT_ROSE, 46);
        this._spawnSparks(slot.x, slot.y, Conduit.Config.COLORS.ACCENT_ROSE, 10);
        onNotify(
          `POLARITY MISMATCH — SLOT REQUIRES ${slot.polarityCfg.label}`,
          Conduit.Config.COLORS.ACCENT_ROSE,
          2.2
        );
      }
    }

    _findNearestOpenSlot(x, y, slots, maxDist) {
      let best = null;
      let bestDist = maxDist;
      for (const slot of slots) {
        if (slot.occupant) continue;
        const d = Math.hypot(slot.x - x, slot.y - y);
        if (d <= bestDist) {
          bestDist = d;
          best = slot;
        }
      }
      return best;
    }

    _spawnRipple(x, y, color, maxRadius) {
      this.ripples.push({
        x,
        y,
        color,
        radius: 10,
        maxRadius: maxRadius || 40,
        alpha: 0.9
      });
    }

    _spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 60 + Math.random() * 110;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color
        });
      }
    }

    _updateEffects(dt) {
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8) + 25 * dt;
        r.alpha -= dt * 2.1;
        if (r.alpha <= 0) {
          this.ripples.splice(i, 1);
        }
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }
    }

    _updateCursorStyle(input, arenaBounds) {
      if (this.draggingBlock) {
        this._setCursor('grabbing');
      } else if (this.hoveredTarget && this.hoveredTarget.kind === 'block') {
        this._setCursor('grab');
      } else if (this.hoveredTarget) {
        this._setCursor('pointer');
      } else if (Conduit.Collision.pointInRect(input.mouse.x, input.mouse.y, arenaBounds)) {
        this._setCursor('crosshair');
      } else {
        this._setCursor('default');
      }
    }

    _setCursor(type) {
      if (this.canvas && this.canvas.style.cursor !== type) {
        this.canvas.style.cursor = type;
      }
    }

    _clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    /**
     * Renders magnetic snap tethers, interaction ripples, sparks, and hover tooltips.
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} activeLevel
     */
    renderOverlay(ctx, activeLevel) {
      // Snap preview tether while dragging or keyboard-moving a block near an open slot
      const activeBlock = this.draggingBlock || this.grabbedBlock;
      if (activeBlock && this.snapCandidateSlot) {
        ctx.save();
        ctx.strokeStyle =
          activeBlock.polarity === this.snapCandidateSlot.requiredPolarity
            ? Conduit.Config.COLORS.ACCENT_EMERALD
            : Conduit.Config.COLORS.ACCENT_ROSE;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(activeBlock.x, activeBlock.y);
        ctx.lineTo(this.snapCandidateSlot.x, this.snapCandidateSlot.y);
        ctx.stroke();
        ctx.restore();
      }

      // Expanding interaction ripples
      for (const r of this.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Energy sparks
      for (const s of this.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Hover tooltip badge
      if (this.hoveredTarget && !this.draggingBlock) {
        const t = this.hoveredTarget;
        const b = activeLevel.arenaBounds;
        ctx.save();
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        const textW = ctx.measureText(t.label).width + 20;
        const boxH = 24;
        const boxX = this._clamp(t.x - textW * 0.5, b.x + 8, b.x + b.width - textW - 8);
        const boxY = Math.max(b.y + 8, t.y - boxH * 0.5);

        ctx.fillStyle = 'rgba(7, 11, 22, 0.92)';
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, textW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(t.label, boxX + textW * 0.5, boxY + boxH * 0.5 + 0.5);
        ctx.restore();
      }
    }
  }

  Conduit.InteractionController = InteractionController;
})(window);
