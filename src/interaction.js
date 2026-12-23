/**
 * Unified Keyboard & Mouse Interaction Controller for Gameplay Objects.
 * Handles selecting, dragging, keyboard positioning, slot snapping,
 * spectroscope dispersion tuning, hover states, selection indicators, and feedback.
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

      this.selectedSpectroscope = null;
      this.draggingSpectroscope = null;
      this.draggingAimHandle = null;
      this.draggingBandHandle = null;

      this.hoveredTarget = null;
      this.snapCandidateSlot = null;

      this.ripples = [];
      this.sparks = [];
    }

    reset() {
      this.selectedBlock = null;
      this.draggingBlock = null;
      this.grabbedBlock = null;
      this.selectedSpectroscope = null;
      this.draggingSpectroscope = null;
      this.draggingAimHandle = null;
      this.draggingBandHandle = null;
      this.hoveredTarget = null;
      this.snapCandidateSlot = null;
      this.ripples = [];
      this.sparks = [];
      this._setCursor('crosshair');
    }

    hasActiveSelection() {
      return Boolean(
        this.selectedBlock ||
          this.draggingBlock ||
          this.grabbedBlock ||
          this.selectedSpectroscope
      );
    }

    isBlockGrabbedByKeyboard() {
      return Boolean(this.grabbedBlock);
    }

    isSpectroscopeTuning() {
      return Boolean(this.selectedSpectroscope);
    }

    clearSelection() {
      if (this.selectedBlock) {
        this.selectedBlock.selected = false;
        this.selectedBlock.grabbedByKeyboard = false;
        this.selectedBlock.dragging = false;
      }
      if (this.selectedSpectroscope) {
        this.selectedSpectroscope.selected = false;
        this.selectedSpectroscope.selectedBandIndex = -1;
      }
      this.selectedBlock = null;
      this.draggingBlock = null;
      this.grabbedBlock = null;
      this.selectedSpectroscope = null;
      this.draggingSpectroscope = null;
      this.draggingAimHandle = null;
      this.draggingBandHandle = null;
    }

    /**
     * Updates hover detection, mouse drags, keyboard positioning/tuning,
     * slot & band alignment tracking, and visual feedback effects.
     */
    update(dt, input, activeLevel, session, onNotify) {
      input._arenaClickConsumed = false;
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];
      const environment = activeLevel.environment;
      const specs = environment ? environment.spectroscopes : [];
      const arenaBounds = activeLevel.arenaBounds;

      this._updateEffects(dt);
      this._updateHoverState(input, activeLevel);
      this._activeVoltageSystem = activeLevel.voltageSystem || null;

      // 1. Active Mouse Dragging States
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
      } else if (this.draggingAimHandle) {
        const spec = this.draggingAimHandle;
        spec.angle = Math.atan2(input.mouse.y - spec.y, input.mouse.x - spec.x);
        if (input.mouse.released || !input.mouse.down) {
          this.draggingAimHandle = null;
          this._spawnRipple(spec.x, spec.y, spec.color, spec.radius + 20);
        }
      } else if (this.draggingBandHandle) {
        const { spec, bandIndex } = this.draggingBandHandle;
        const band = spec.bands[bandIndex];
        if (band) {
          const mid = (spec.bands.length - 1) * 0.5;
          const baseFan = spec.angle + (bandIndex - mid) * spec.spread;
          const targetAngle = Math.atan2(input.mouse.y - spec.y, input.mouse.x - spec.x);
          const diff = Math.atan2(Math.sin(targetAngle - baseFan), Math.cos(targetAngle - baseFan));
          band.angleOffset = this._clamp(diff, -0.75, 0.75);

          if (input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight')) {
            const perpX = -Math.sin(spec.angle);
            const perpY = Math.cos(spec.angle);
            const lat = (input.mouse.x - spec.x) * perpX + (input.mouse.y - spec.y) * perpY;
            band.lateralOffset = this._clamp(lat, -36, 36);
          }
        }
        if (input.mouse.released || !input.mouse.down) {
          this.draggingBandHandle = null;
        }
      } else if (this.draggingSpectroscope) {
        const spec = this.draggingSpectroscope;
        spec.setPosition(
          input.mouse.x + this.dragOffset.x,
          input.mouse.y + this.dragOffset.y,
          arenaBounds
        );
        if (input.mouse.released || !input.mouse.down) {
          this.draggingSpectroscope = null;
          this._spawnRipple(spec.x, spec.y, spec.color, spec.radius + 20);
        }
      } else {
        // 2. Idle Click & Keyboard Actions
        if (input.mouse.clicked && Conduit.Collision.pointInRect(input.mouse.x, input.mouse.y, arenaBounds)) {
          this._handleArenaClick(input, activeLevel, session, onNotify);
        }

        // Cycle Polarity Blocks (Tab / Q)
        if (input.wasAnyKeyPressed(['Tab', 'KeyQ']) && blocks.length > 0) {
          this._cycleBlockSelection(blocks);
        }

        // Cycle Spectroscope Assemblies (V)
        if (input.wasKeyPressed('KeyV') && specs.length > 0) {
          this._cycleSpectroscopeSelection(specs, onNotify);
        }

        // Keyboard grab / drop block (Space / G / E)
        if (input.wasAnyKeyPressed(['Space', 'KeyG'])) {
          this._toggleKeyboardGrab(activeLevel, session, onNotify);
        } else if (input.wasKeyPressed('KeyE') && !this.grabbedBlock) {
          this._grabNearestBlock(activeLevel, onNotify);
        }

        // Quick rotate nearest spectroscope (F)
        if (input.wasKeyPressed('KeyF') && specs.length > 0) {
          this._calibrateNearestSpectroscope(activeLevel, onNotify);
        }

        // Keyboard live spectroscope dispersion tuning
        if (this.selectedSpectroscope && !this.grabbedBlock) {
          this._updateSpectroscopeKeyboardTuning(dt, input, this.selectedSpectroscope, arenaBounds);
        }
      }

      // 3. Keyboard movement of grabbed block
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

      // 4. Update blocks & slots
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

      // 5. Update spectroscope selection flags & check band receptor alignment
      let totalAligned = 0;
      let totalBandsWithTarget = 0;
      let alignmentPctSum = 0;
      for (const spec of specs) {
        spec.selected = this.selectedSpectroscope === spec;
        for (const band of spec.bands) {
          if (!band.target) continue;
          totalBandsWithTarget += 1;
          alignmentPctSum += band.alignmentPct || 0;
          if (band.aligned) {
            totalAligned += 1;
            if (!band.scoredOnce) {
              band.scoredOnce = true;
              session.score += 150;
              if (activeLevel.voltageSystem) {
                activeLevel.voltageSystem.addEnergy(10);
              }
              this._spawnRipple(band.target.x, band.target.y, band.color, 36);
              this._spawnSparks(band.target.x, band.target.y, band.color, 10);
              onNotify(`${spec.label} BAND ${band.index + 1} ALIGNED (+150)`, band.color, 1.8);
            }
          }
        }
      }
      session.bandsAligned = totalAligned;
      session.bandsTotal = totalBandsWithTarget;
      session.alignmentAccuracy =
        totalBandsWithTarget > 0 ? alignmentPctSum / totalBandsWithTarget : 100;

      this._updateCursorStyle(input, arenaBounds);
    }

    _updateSpectroscopeKeyboardTuning(dt, input, spec, arenaBounds) {
      if (input.wasKeyPressed('Digit0') || input.wasKeyPressed('Backquote')) {
        spec.selectedBandIndex = -1;
      }
      for (let i = 1; i <= spec.bands.length; i++) {
        if (input.wasKeyPressed(`Digit${i}`)) {
          spec.selectedBandIndex = i - 1;
        }
      }
      if (input.wasKeyPressed('BracketLeft')) {
        spec.selectedBandIndex =
          spec.selectedBandIndex <= -1 ? spec.bands.length - 1 : spec.selectedBandIndex - 1;
      }
      if (input.wasKeyPressed('BracketRight')) {
        spec.selectedBandIndex =
          spec.selectedBandIndex >= spec.bands.length - 1 ? -1 : spec.selectedBandIndex + 1;
      }

      // Spread control (- / =)
      if (input.isKeyDown('Minus')) {
        spec.adjustSpread(-0.35 * dt);
      }
      if (input.isKeyDown('Equal')) {
        spec.adjustSpread(0.35 * dt);
      }

      const rotInput =
        (input.isKeyDown('ArrowRight') ? 1 : 0) - (input.isKeyDown('ArrowLeft') ? 1 : 0);
      const posInput =
        (input.isKeyDown('ArrowDown') ? 1 : 0) - (input.isKeyDown('ArrowUp') ? 1 : 0);

      if (spec.selectedBandIndex === -1) {
        if (rotInput !== 0) {
          spec.adjustAxisAngle(rotInput * 1.15 * dt);
        }
        if (posInput !== 0) {
          const moveSpeed = 120 * dt;
          if (spec.rail.axis === 'x') {
            spec.setPosition(spec.x + posInput * moveSpeed, spec.y, arenaBounds);
          } else {
            spec.setPosition(spec.x, spec.y + posInput * moveSpeed, arenaBounds);
          }
        }
      } else {
        spec.adjustBand(
          spec.selectedBandIndex,
          rotInput * 0.9 * dt,
          posInput * 42 * dt
        );
      }
    }

    _updateHoverState(input, activeLevel) {
      const blocks = activeLevel.polarityBlocks || [];
      const slots = activeLevel.slots || [];
      const specs = activeLevel.environment ? activeLevel.environment.spectroscopes : [];
      const locks = activeLevel.environment ? activeLevel.environment.locks : [];
      const nodes = activeLevel.nodes || [];

      for (const b of blocks) b.hovered = false;
      for (const s of slots) s.hovered = false;
      for (const sp of specs) {
        sp.hovered = false;
        sp.hoveredAimHandle = false;
        sp.hoveredBandIndex = -1;
      }

      this.hoveredTarget = null;
      const mx = input.mouse.x;
      const my = input.mouse.y;

      // Priority 0: Spectroscope handles when visible (hovered/selected)
      for (const spec of specs) {
        if (!spec.selected && !spec.hovered) continue;
        const aim = spec.getAimHandle();
        if (Conduit.Collision.pointInCircle(mx, my, { x: aim.x, y: aim.y, radius: aim.radius + 4 })) {
          spec.hoveredAimHandle = true;
          this.hoveredTarget = {
            kind: 'spec-handle',
            entity: spec,
            x: aim.x,
            y: aim.y - 18,
            label: `${spec.label} AXIS — DRAG TO ROTATE DISPERSION`,
            color: spec.color
          };
          return;
        }
        for (const h of spec.getBandHandles()) {
          if (Conduit.Collision.pointInCircle(mx, my, { x: h.x, y: h.y, radius: h.radius + 4 })) {
            spec.hoveredBandIndex = h.bandIndex;
            this.hoveredTarget = {
              kind: 'band-handle',
              entity: h,
              x: h.x,
              y: h.y - 18,
              label: `BAND ${h.bandIndex + 1} (${h.band.alignmentPct}%) — DRAG ALIGN / SHIFT+DRAG OFFSET`,
              color: h.band.color
            };
            return;
          }
        }
      }

      // Priority 1: Polarity Blocks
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
        if (Conduit.Collision.pointInCircle(mx, my, { x: spec.x, y: spec.y, radius: spec.radius + 6 })) {
          spec.hovered = true;
          const summary = spec.getAlignmentSummary();
          this.hoveredTarget = {
            kind: 'spectroscope',
            entity: spec,
            x: spec.x,
            y: spec.y - spec.radius - 16,
            label: `${spec.label} (${summary.aligned}/${summary.total} ALIGNED) — DRAG RAIL OR SELECT [V]`,
            color: spec.color
          };
          return;
        }
      }

      // Priority 4: Elemental Locks
      for (const lock of locks) {
        if (lock.active && Conduit.Collision.pointInRect(mx, my, lock)) {
          const lockLabel =
            lock.absorptionLines && lock.absorptionLines.length > 0
              ? lock.allLinesMatched && !lock.areBridgesStable()
                ? `${lock.element} LOCK — λ MATCHED, STABILIZE CONNECTED BRIDGE`
                : `${lock.element} LOCK — ALIGN ABSORPTION LINES + BRIDGE`
              : `${lock.element} LOCK — REQUIRES ${lock.unlockAtNodes} NODES`;
          this.hoveredTarget = {
            kind: 'lock',
            entity: lock,
            x: lock.x + lock.width * 0.5,
            y: lock.y - 14,
            label: lockLabel,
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

      // 0. Check visible Spectroscope Handles first
      for (const spec of specs) {
        const aim = spec.getAimHandle();
        if (
          (spec.selected || spec.hovered) &&
          Conduit.Collision.pointInCircle(mx, my, { x: aim.x, y: aim.y, radius: aim.radius + 6 })
        ) {
          input._arenaClickConsumed = true;
          this._selectSpectroscope(spec);
          this.draggingAimHandle = spec;
          return;
        }
        if (spec.selected || spec.hovered) {
          for (const h of spec.getBandHandles()) {
            if (Conduit.Collision.pointInCircle(mx, my, { x: h.x, y: h.y, radius: h.radius + 6 })) {
              input._arenaClickConsumed = true;
              this._selectSpectroscope(spec);
              spec.selectedBandIndex = h.bandIndex;
              this.draggingBandHandle = { spec, bandIndex: h.bandIndex };
              return;
            }
          }
        }
      }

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

      // 3. Click a Spectroscope Assembly to select & drag along its rail
      for (const spec of specs) {
        if (Conduit.Collision.pointInCircle(mx, my, { x: spec.x, y: spec.y, radius: spec.radius + 6 })) {
          input._arenaClickConsumed = true;
          this._selectSpectroscope(spec);
          this.draggingSpectroscope = spec;
          this.dragOffset.x = spec.x - mx;
          this.dragOffset.y = spec.y - my;
          this._spawnRipple(spec.x, spec.y, spec.color, spec.radius + 22);
          return;
        }
      }

      // 4. Click a locked Elemental Lock for status feedback
      for (const lock of locks) {
        if (lock.active && Conduit.Collision.pointInRect(mx, my, lock)) {
          input._arenaClickConsumed = true;
          lock.triggerCollisionFlash();
          if (lock.absorptionLines.length > 0) {
            if (lock.allLinesMatched && !lock.areBridgesStable()) {
              onNotify(
                `${lock.element} λ MATCHED — STABILIZE CONNECTED POLARITY BRIDGE TO UNLOCK`,
                Conduit.Config.COLORS.ACCENT_AMBER,
                2.4
              );
            } else {
              const remaining = lock.absorptionLines.filter((line) => !line.matched).length;
              onNotify(
                `${lock.element} ABSORPTION LOCK — MATCH ${remaining} MORE LINE${remaining === 1 ? '' : 'S'} + BRIDGE`,
                lock.color,
                2.4
              );
            }
          } else {
            const remaining = Math.max(0, lock.unlockAtNodes - session.nodesCollected);
            onNotify(
              `${lock.element} LOCK SEALED — CALIBRATE ${remaining} MORE NODE${remaining === 1 ? '' : 'S'}`,
              lock.color,
              2.0
            );
          }
          return;
        }
      }

      // Clicking empty floor clears keyboard grab cleanly while setting probe waypoint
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
        this._seatBlockInSlot(block, candidate, session, onNotify, this._activeVoltageSystem);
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

    _cycleSpectroscopeSelection(specs, onNotify) {
      const idx = this.selectedSpectroscope ? specs.indexOf(this.selectedSpectroscope) : -1;
      const next = specs[(idx + 1) % specs.length];
      this._selectSpectroscope(next);
      this._spawnRipple(next.x, next.y, next.color, next.radius + 24);
      onNotify(
        `${next.label} SELECTED — USE ARROWS, [-/=] SPREAD, [1-4/0] BAND`,
        next.color,
        2.0
      );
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
      let target = this.selectedSpectroscope;
      let bestDist = 110;

      if (!target) {
        for (const spec of specs) {
          const d = Math.hypot(spec.x - probe.x, spec.y - probe.y);
          if (d < bestDist) {
            bestDist = d;
            target = spec;
          }
        }
      }
      if (!target && this.hoveredTarget && this.hoveredTarget.kind === 'spectroscope') {
        target = this.hoveredTarget.entity;
      }

      if (target) {
        this._selectSpectroscope(target);
        target.adjustAxisAngle(Math.PI / 8);
        this._spawnRipple(target.x, target.y, target.color, target.radius + 26);
        this._spawnSparks(target.x, target.y, target.color, 8);
        onNotify(`${target.label} AXIS ROTATED`, target.color, 1.5);
      }
    }

    _selectBlock(block) {
      if (this.selectedSpectroscope) {
        this.selectedSpectroscope.selected = false;
        this.selectedSpectroscope = null;
      }
      if (this.selectedBlock && this.selectedBlock !== block) {
        this.selectedBlock.selected = false;
      }
      this.selectedBlock = block;
      block.selected = true;
    }

    _selectSpectroscope(spec) {
      if (this.selectedBlock) {
        this.selectedBlock.selected = false;
        this.selectedBlock.grabbedByKeyboard = false;
        this.selectedBlock = null;
        this.grabbedBlock = null;
      }
      if (this.selectedSpectroscope && this.selectedSpectroscope !== spec) {
        this.selectedSpectroscope.selected = false;
        this.selectedSpectroscope.selectedBandIndex = -1;
      }
      this.selectedSpectroscope = spec;
      spec.selected = true;
    }

    _detachFromSlot(block) {
      if (block.slottedIn) {
        block.slottedIn.occupant = null;
        block.slottedIn.matched = false;
        block.slottedIn = null;
      }
    }

    _seatBlockInSlot(block, slot, session, onNotify, voltageSystem) {
      const vSys = voltageSystem || this._activeVoltageSystem;
      if (vSys) {
        vSys.consumeEnergy(vSys.blockMoveCost);
      }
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
      if (
        this.draggingBlock ||
        this.draggingSpectroscope ||
        this.draggingAimHandle ||
        this.draggingBandHandle
      ) {
        this._setCursor('grabbing');
      } else if (
        this.hoveredTarget &&
        ['block', 'spec-handle', 'band-handle', 'spectroscope'].includes(this.hoveredTarget.kind)
      ) {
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
     * Renders magnetic snap tethers, interaction ripples, sparks, spectroscope tuning panel,
     * and hover tooltips.
     */
    renderOverlay(ctx, activeLevel) {
      // Snap preview tether & compatibility rings while dragging or keyboard-moving a block
      const activeBlock = this.draggingBlock || this.grabbedBlock;
      if (activeBlock && activeLevel.slots) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
        for (const slot of activeLevel.slots) {
          if (slot.occupant && slot.occupant !== activeBlock) continue;
          const compatible = activeBlock.polarity === slot.requiredPolarity;
          const isTarget = slot === this.snapCandidateSlot;
          ctx.save();
          ctx.strokeStyle = compatible
            ? Conduit.Config.COLORS.ACCENT_EMERALD
            : Conduit.Config.COLORS.ACCENT_ROSE;
          ctx.lineWidth = isTarget ? 2.6 : 1.5;
          ctx.globalAlpha = isTarget ? 0.92 : compatible ? 0.48 + pulse * 0.25 : 0.35;
          ctx.setLineDash(compatible ? [6, 4] : [3, 4]);
          ctx.beginPath();
          ctx.arc(slot.x, slot.y, isTarget ? 34 + pulse * 4 : 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (!compatible && isTarget) {
            ctx.fillStyle = Conduit.Config.COLORS.ACCENT_ROSE;
            ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✕ MISMATCH', slot.x, slot.y - 42);
          } else if (compatible && isTarget) {
            ctx.fillStyle = Conduit.Config.COLORS.ACCENT_EMERALD;
            ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✓ SNAP', slot.x, slot.y - 42);
          }
          ctx.restore();
        }
      }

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

      // Real-time Spectroscope Dispersion Telemetry Bar when selected
      if (this.selectedSpectroscope) {
        this._renderSpectroscopeReadout(ctx, this.selectedSpectroscope);
      }

      // Hover tooltip badge
      if (
        this.hoveredTarget &&
        !this.draggingBlock &&
        !this.draggingAimHandle &&
        !this.draggingBandHandle &&
        !this.draggingSpectroscope
      ) {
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

    _renderSpectroscopeReadout(ctx, spec) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const w = 680;
      const h = 48;
      const x = cx - w * 0.5;
      const y = 642;

      ctx.save();
      ctx.fillStyle = 'rgba(7, 12, 24, 0.92)';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      const axisDeg = Math.round(((spec.angle * 180) / Math.PI + 360) % 360);
      const spreadDeg = Math.round((spec.spread * 180) / Math.PI);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = spec.color;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${spec.label} // AXIS ${axisDeg}° • SPREAD ${spreadDeg}°`, x + 14, y + 15);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        '[←/→] Align • [↑/↓] Rail/Offset • [-/=] Spread • [1-4/0] Band • [V] Next',
        x + 14,
        y + 34
      );

      // Per-band real-time alignment status pills on the right side
      const pillW = 68;
      const gap = 8;
      const rightStart = x + w - 14 - spec.bands.length * (pillW + gap) + gap;
      spec.bands.forEach((b, idx) => {
        const px = rightStart + idx * (pillW + gap);
        const py = y + 10;
        const selected = spec.selectedBandIndex === idx;

        ctx.fillStyle = b.aligned ? 'rgba(52, 211, 153, 0.2)' : 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = selected ? '#ffffff' : b.color;
        ctx.lineWidth = selected ? 2 : 1.25;
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, 28, 5);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = b.aligned ? '#34d399' : b.color;
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`B${idx + 1} ${b.aligned ? 'LOCK' : b.alignmentPct + '%'}`, px + pillW * 0.5, py + 14);
      });

      ctx.restore();
    }
  }

  Conduit.InteractionController = InteractionController;
})(window);
