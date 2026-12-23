/**
 * Game State Machine & Session State Management for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class GameStateManager {
    /**
     * @param {Conduit.Game} game
     */
    constructor(game) {
      this.game = game;
      this.STATES = Conduit.Config.STATES;
      this.currentState = this.STATES.MENU;
      this.theme = new Conduit.SubstationTheme();
      this.interaction = new Conduit.InteractionController(game.canvas);

      // Active level runtime state
      this.activeLevel = null;
      this.session = {
        levelNumber: 1,
        score: 0,
        collisions: 0,
        elapsedTime: 0,
        nodesCollected: 0,
        nodesTotal: 0,
        slotsMatched: 0,
        slotsTotal: 0,
        bridgesStable: 0,
        bridgesTotal: 0,
        bridgeStabilityPct: 0,
        bandsAligned: 0,
        bandsTotal: 0,
        alignmentAccuracy: 0,
        objectiveProgress: 0,
        integrity: Conduit.Config.PLAYER.MAX_INTEGRITY,
        unlockedNewSector: false,
        lastTimeBonus: 0,
        lastGrade: '',
        lastStars: 0,
        lastGradeColor: Conduit.Config.COLORS.ACCENT_CYAN
      };

      // Menu / UI navigation cursor state
      this.menuSelection = 0;
      this.levelSelectIndex = 0;
      this.pauseSelection = 0;
      this.completeSelection = 0;
      this.gameOverSelection = 0;
      this.ambientPhase = 0;
      this.instructionsReturnState = this.STATES.MENU;

      // Transient feedback banner / lock warning
      this.statusBanner = {
        text: '',
        color: Conduit.Config.COLORS.ACCENT_AMBER,
        timer: 0
      };
      this.lockedShakeTimer = 0;
      this.lockedShakeIndex = -1;
      this.shakeIntensity = 0;
      this.shakeTimer = 0;
      this.stateFadeAlpha = 0;
      this.reducedMotion = this._loadReducedMotionPref();
    }

    _loadReducedMotionPref() {
      try {
        const raw = global.localStorage.getItem(Conduit.Config.PREFS_STORAGE_KEY);
        if (raw) {
          const prefs = JSON.parse(raw);
          if (typeof prefs.reducedMotion === 'boolean') return prefs.reducedMotion;
        }
        if (
          typeof global.matchMedia === 'function' &&
          global.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          return true;
        }
      } catch (_err) {
        // Ignore storage or matchMedia errors
      }
      return false;
    }

    toggleReducedMotion() {
      this.reducedMotion = !this.reducedMotion;
      if (this.reducedMotion) {
        this.shakeTimer = 0;
        this.shakeIntensity = 0;
      }
      try {
        global.localStorage.setItem(
          Conduit.Config.PREFS_STORAGE_KEY,
          JSON.stringify({ reducedMotion: this.reducedMotion })
        );
      } catch (_err) {
        // Ignore storage write errors
      }
      return this.reducedMotion;
    }

    /**
     * Triggers a subtle decaying camera micro-shake on high-energy impacts.
     * @param {number} intensity Pixels of maximum displacement
     * @param {number} [duration=0.18]
     */
    triggerShake(intensity, duration) {
      if (this.reducedMotion) return;
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity || 0);
      this.shakeTimer = Math.max(this.shakeTimer, duration || 0.18);
    }

    /**
     * Transitions cleanly between game states.
     * @param {string} nextState
     */
    setState(nextState) {
      if (this.currentState !== nextState && !this.reducedMotion) {
        this.stateFadeAlpha = 0.65;
      }
      this.currentState = nextState;
      if (nextState !== this.STATES.PLAYING && this.interaction) {
        this.interaction._setCursor('default');
      }
      if (nextState === this.STATES.PAUSED) {
        this.pauseSelection = 0;
      } else if (nextState === this.STATES.LEVEL_COMPLETE) {
        this.completeSelection = 0;
      } else if (nextState === this.STATES.GAME_OVER) {
        this.gameOverSelection = 0;
      } else if (nextState === this.STATES.LEVEL_SELECT) {
        this.levelSelectIndex = Math.max(0, this.game.levelManager.getHighestUnlocked() - 1);
      }
    }

    /**
     * Displays a temporary status notification banner.
     * @param {string} text
     * @param {string} color
     * @param {number} [duration]
     */
    showBanner(text, color, duration) {
      this.statusBanner.text = text;
      this.statusBanner.color = color || Conduit.Config.COLORS.ACCENT_CYAN;
      this.statusBanner.timer = duration || 2.6;
    }

    /**
     * Starts or restarts an individual level (1..5) if unlocked.
     * @param {number} levelNumber
     */
    startLevel(levelNumber) {
      if (!this.game.levelManager.isLevelUnlocked(levelNumber)) {
        this.lockedShakeIndex = levelNumber - 1;
        this.lockedShakeTimer = 0.45;
        if (this.game.audio) this.game.audio.playDenied();
        this.showBanner(
          `ACCESS DENIED: CALIBRATE SECTOR 0${levelNumber - 1} TO UNLOCK SECTOR 0${levelNumber}`,
          Conduit.Config.COLORS.ACCENT_AMBER,
          2.6
        );
        return false;
      }

      const loaded = this.game.levelManager.loadLevel(levelNumber);
      this.activeLevel = loaded;
      this.interaction.reset();
      if (this.game.particles) this.game.particles.clear();

      this.session.levelNumber = loaded.config.number;
      this.session.score = 0;
      this.session.collisions = 0;
      this.session.elapsedTime = 0;
      this.session.nodesCollected = 0;
      this.session.nodesTotal = loaded.nodes.length;
      this.session.slotsMatched = 0;
      this.session.slotsTotal = (loaded.slots || []).length;
      this.session.bridgesStable = 0;
      this.session.bridgesTotal = (loaded.bridges || []).length;
      this.session.bridgeStabilityPct = 0;
      this.session.bandsAligned = 0;
      this.session.bandsTotal = 0;
      this.session.alignmentAccuracy = 0;
      this.session.objectiveProgress = 0;
      this.session.integrity = loaded.player.integrity;
      this.session.unlockedNewSector = false;
      this.session.lastTimeBonus = 0;
      this.session.lastGrade = '';
      this.session.lastStars = 0;
      this.session.lastGradeColor = loaded.band.color;

      this.setState(this.STATES.PLAYING);
      return true;
    }

    /**
     * Resets campaign progression back to Sector 01 and launches Level 1 fresh.
     */
    restartCampaign() {
      this.game.levelManager.resetProgress();
      this.startLevel(1);
      this.showBanner(
        'SUBSTATION GRID RESET — SECTOR 01 ACTIVE',
        Conduit.Config.COLORS.ACCENT_CYAN,
        2.5
      );
    }

    /** @param {number} dt */
    update(dt) {
      this.ambientPhase += dt;
      this.theme.update(dt);

      if (this.statusBanner.timer > 0) {
        this.statusBanner.timer = Math.max(0, this.statusBanner.timer - dt);
      }
      if (this.lockedShakeTimer > 0) {
        this.lockedShakeTimer = Math.max(0, this.lockedShakeTimer - dt);
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) this.shakeIntensity = 0;
      }
      if (this.stateFadeAlpha > 0) {
        this.stateFadeAlpha = Math.max(0, this.stateFadeAlpha - dt * 2.4);
      }

      // Global debug HUD toggle (F3), reduced motion toggle (F4), & audio mute toggle (M)
      if (this.game.input.wasKeyPressed('F3')) {
        this.game.hud.toggleDebug();
      }
      if (this.game.input.wasKeyPressed('F4')) {
        const rm = this.toggleReducedMotion();
        this.showBanner(
          rm ? 'REDUCED MOTION ENABLED [F4]' : 'FULL MOTION ENABLED [F4]',
          Conduit.Config.COLORS.ACCENT_CYAN,
          1.6
        );
      }
      if (this.game.input.wasKeyPressed('KeyM') && this.game.audio) {
        const muted = this.game.audio.toggleMute();
        this.showBanner(
          muted ? 'AUDIO MUTED [M]' : 'AUDIO ENABLED [M]',
          muted ? Conduit.Config.COLORS.TEXT_SECONDARY : Conduit.Config.COLORS.ACCENT_EMERALD,
          1.4
        );
      }
      if (this.game.particles) {
        this.game.particles.update(dt);
      }

      switch (this.currentState) {
        case this.STATES.MENU:
          this._updateMenu();
          break;
        case this.STATES.LEVEL_SELECT:
          this._updateLevelSelect();
          break;
        case this.STATES.INSTRUCTIONS:
          this._updateInstructions();
          break;
        case this.STATES.PLAYING:
          this._updatePlaying(dt);
          break;
        case this.STATES.PAUSED:
          this._updatePaused();
          break;
        case this.STATES.LEVEL_COMPLETE:
          this._updateLevelComplete();
          break;
        case this.STATES.GAME_OVER:
          this._updateGameOver();
          break;
      }
    }

    _getMenuButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const highest = this.game.levelManager.getHighestUnlocked();
      const highestDef = this.game.levelManager.getLevelConfig(highest);

      return [
        {
          id: 'play',
          label: 'PLAY',
          sublabel: `ENGAGE ${highestDef.sectorCode} — ${highestDef.name.toUpperCase()}`,
          x: cx - 180,
          y: 312,
          width: 360,
          height: 58,
          accent: Conduit.Config.SPECTRUM_BANDS[highestDef.bandIndex].color
        },
        {
          id: 'select',
          label: 'LEVEL SELECTION',
          sublabel: `SUBSTATION SECTORS (${highest}/${Conduit.Config.TOTAL_LEVELS} UNLOCKED)`,
          x: cx - 180,
          y: 382,
          width: 360,
          height: 58,
          accent: Conduit.Config.COLORS.ACCENT_EMERALD
        },
        {
          id: 'instructions',
          label: 'INSTRUCTIONS',
          sublabel: 'CONTROLS, TELEMETRY & SAFETY PROTOCOL',
          x: cx - 180,
          y: 452,
          width: 360,
          height: 58,
          accent: Conduit.Config.COLORS.ACCENT_VIOLET
        },
        {
          id: 'restart',
          label: 'RESTART',
          sublabel: 'RESET UNLOCKS & REBOOT FROM SECTOR 01',
          x: cx - 180,
          y: 522,
          width: 360,
          height: 58,
          accent: Conduit.Config.COLORS.ACCENT_ROSE,
          isDanger: true
        }
      ];
    }

    _executeMenuAction(actionId) {
      if (actionId === 'play') {
        this.startLevel(this.game.levelManager.getHighestUnlocked());
      } else if (actionId === 'select') {
        this.setState(this.STATES.LEVEL_SELECT);
      } else if (actionId === 'instructions') {
        this.instructionsReturnState = this.STATES.MENU;
        this.setState(this.STATES.INSTRUCTIONS);
      } else if (actionId === 'restart') {
        this.restartCampaign();
      }
    }

    _updateMenu() {
      const input = this.game.input;
      const buttons = this._getMenuButtons();

      if (input.wasAnyKeyPressed(['ArrowUp', 'KeyW'])) {
        this.menuSelection = (this.menuSelection + buttons.length - 1) % buttons.length;
      }
      if (input.wasAnyKeyPressed(['ArrowDown', 'KeyS'])) {
        this.menuSelection = (this.menuSelection + 1) % buttons.length;
      }

      if (input.wasKeyPressed('KeyL')) {
        this.setState(this.STATES.LEVEL_SELECT);
        return;
      }
      if (input.wasAnyKeyPressed(['KeyI', 'KeyH'])) {
        this.instructionsReturnState = this.STATES.MENU;
        this.setState(this.STATES.INSTRUCTIONS);
        return;
      }
      if (input.wasKeyPressed('KeyR')) {
        this.restartCampaign();
        return;
      }

      // Direct keyboard shortcuts 1-5 respect sector unlock status
      for (let i = 1; i <= 5; i++) {
        if (input.wasKeyPressed(`Digit${i}`)) {
          if (!this.startLevel(i)) {
            this.setState(this.STATES.LEVEL_SELECT);
            this.levelSelectIndex = i - 1;
          }
          return;
        }
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        this._executeMenuAction(buttons[this.menuSelection].id);
        return;
      }

      buttons.forEach((btn, idx) => {
        if (input.isMouseOver(btn)) {
          this.menuSelection = idx;
        }
        if (input.wasRectClicked(btn)) {
          this._executeMenuAction(btn.id);
        }
      });
    }

    _getLevelCards() {
      const cards = [];
      const cardW = 192;
      const cardH = 290;
      const gap = 20;
      const totalW = cardW * 5 + gap * 4;
      const startX = (Conduit.Config.VIEWPORT.WIDTH - totalW) * 0.5;
      const startY = 212;

      for (let i = 0; i < 5; i++) {
        cards.push({
          levelNumber: i + 1,
          x: startX + i * (cardW + gap),
          y: startY,
          width: cardW,
          height: cardH
        });
      }
      return cards;
    }

    _getLevelSelectNavButtons() {
      const w = Conduit.Config.VIEWPORT.WIDTH;
      return {
        back: { x: 44, y: 38, width: 170, height: 42 },
        instructions: { x: w - 234, y: 38, width: 190, height: 42 }
      };
    }

    _updateLevelSelect() {
      const input = this.game.input;
      const cards = this._getLevelCards();
      const nav = this._getLevelSelectNavButtons();

      if (input.wasKeyPressed('Escape')) {
        this.setState(this.STATES.MENU);
        return;
      }

      if (input.wasAnyKeyPressed(['ArrowLeft', 'KeyA'])) {
        this.levelSelectIndex = (this.levelSelectIndex + 4) % 5;
      }
      if (input.wasAnyKeyPressed(['ArrowRight', 'KeyD'])) {
        this.levelSelectIndex = (this.levelSelectIndex + 1) % 5;
      }

      for (let i = 1; i <= 5; i++) {
        if (input.wasKeyPressed(`Digit${i}`)) {
          this.levelSelectIndex = i - 1;
          this.startLevel(i);
          return;
        }
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        this.startLevel(this.levelSelectIndex + 1);
        return;
      }

      if (input.wasRectClicked(nav.back)) {
        this.setState(this.STATES.MENU);
        return;
      }

      if (input.wasRectClicked(nav.instructions)) {
        this.instructionsReturnState = this.STATES.LEVEL_SELECT;
        this.setState(this.STATES.INSTRUCTIONS);
        return;
      }

      cards.forEach((card, idx) => {
        if (input.isMouseOver(card)) {
          this.levelSelectIndex = idx;
        }
        if (input.wasRectClicked(card)) {
          this.startLevel(card.levelNumber);
        }
      });
    }

    _getInstructionsButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const highest = this.game.levelManager.getHighestUnlocked();
      return {
        back: { x: cx - 220, y: 586, width: 200, height: 50 },
        launch: {
          x: cx + 20,
          y: 586,
          width: 220,
          height: 50,
          levelNumber: highest
        }
      };
    }

    _updateInstructions() {
      const input = this.game.input;
      const btns = this._getInstructionsButtons();

      if (input.wasAnyKeyPressed(['Escape', 'Backspace'])) {
        this.setState(this.instructionsReturnState || this.STATES.MENU);
        return;
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        this.startLevel(btns.launch.levelNumber);
        return;
      }

      if (input.wasRectClicked(btns.back)) {
        this.setState(this.instructionsReturnState || this.STATES.MENU);
        return;
      }

      if (input.wasRectClicked(btns.launch)) {
        this.startLevel(btns.launch.levelNumber);
      }
    }

    _updatePlaying(dt) {
      const input = this.game.input;
      if (!this.activeLevel) return;

      // HUD clickable buttons check first so clicks don't also trigger arena waypoints
      const hudAction = this.game.hud.handleInput(input);
      if (hudAction === 'mute') {
        if (this.game.audio) {
          const muted = this.game.audio.toggleMute();
          this.showBanner(
            muted ? 'AUDIO MUTED [M]' : 'AUDIO ENABLED [M]',
            muted ? Conduit.Config.COLORS.TEXT_SECONDARY : Conduit.Config.COLORS.ACCENT_EMERALD,
            1.4
          );
        }
        return;
      }
      if (hudAction === 'pause') {
        this.setState(this.STATES.PAUSED);
        return;
      }
      if (hudAction === 'restart') {
        this.startLevel(this.session.levelNumber);
        return;
      }
      if (hudAction === 'menu') {
        this.setState(this.STATES.LEVEL_SELECT);
        return;
      }

      if (input.wasKeyPressed('KeyP')) {
        this.setState(this.STATES.PAUSED);
        return;
      }

      if (input.wasKeyPressed('Escape')) {
        if (this.interaction.hasActiveSelection()) {
          this.interaction.clearSelection();
          this.showBanner('SELECTION CLEARED', Conduit.Config.COLORS.TEXT_SECONDARY, 1.2);
          return;
        }
        this.setState(this.STATES.PAUSED);
        return;
      }

      if (input.wasKeyPressed('KeyR')) {
        this.startLevel(this.session.levelNumber);
        return;
      }

      this.session.elapsedTime += dt;

      // Update object interactions (hover, drag/drop, keyboard grab/position, spectroscope rotation)
      this.interaction.update(dt, input, this.activeLevel, this.session, (text, color, dur) =>
        this.showBanner(text, color, dur)
      );

      const { player, barriers, nodes, arenaBounds, environment, bridges, voltageSystem } =
        this.activeLevel;

      // Update polarity bridges (require opposite polarities; block same-polarity links)
      if (bridges) {
        let stableCount = 0;
        let stabilitySum = 0;
        for (const bridge of bridges) {
          const event = bridge.update(dt);
          if (bridge.stable) stableCount += 1;
          stabilitySum += (bridge.stabilityLevel || 0) * 100;

          if (event === 'stable') {
            if (!bridge.scoredOnce) {
              bridge.scoredOnce = true;
              this.session.score += 250;
              if (voltageSystem) voltageSystem.addEnergy(20);
            }
            this.interaction._spawnRipple(bridge.slotA.x, bridge.slotA.y, Conduit.Config.COLORS.ACCENT_EMERALD, 46);
            this.interaction._spawnRipple(bridge.slotB.x, bridge.slotB.y, Conduit.Config.COLORS.ACCENT_EMERALD, 46);
            if (this.game.audio) this.game.audio.playBridgeStable();
            this.triggerShake(4, 0.18);
            if (this.game.particles) {
              this.game.particles.emitBurst(bridge.slotA.x, bridge.slotA.y, Conduit.Config.COLORS.ACCENT_EMERALD, 16);
              this.game.particles.emitBurst(bridge.slotB.x, bridge.slotB.y, Conduit.Config.COLORS.ACCENT_EMERALD, 16);
              this.game.particles.addPopup(
                (bridge.slotA.x + bridge.slotB.x) * 0.5,
                (bridge.slotA.y + bridge.slotB.y) * 0.5 - 18,
                '+250 • BRIDGE STABLE',
                Conduit.Config.COLORS.ACCENT_EMERALD,
                1.35
              );
            }
            this.showBanner(
              'OPPOSITE POLARITY BRIDGE STABILIZED (+/−) (+250)',
              Conduit.Config.COLORS.ACCENT_EMERALD,
              2.1
            );
          } else if (event === 'pending-light') {
            this.showBanner(
              'POLARITY PAIRED — ALIGN LINKED ABSORPTION LINES TO ACTIVATE BRIDGE',
              Conduit.Config.COLORS.ACCENT_AMBER,
              2.2
            );
          } else if (event === 'mismatch') {
            this.interaction._spawnRipple(bridge.slotA.x, bridge.slotA.y, Conduit.Config.COLORS.ACCENT_ROSE, 42);
            this.interaction._spawnRipple(bridge.slotB.x, bridge.slotB.y, Conduit.Config.COLORS.ACCENT_ROSE, 42);
            if (this.game.audio) this.game.audio.playBridgeMismatch();
            if (this.game.particles) {
              this.game.particles.emitBurst(bridge.slotA.x, bridge.slotA.y, Conduit.Config.COLORS.ACCENT_ROSE, 10);
              this.game.particles.emitBurst(bridge.slotB.x, bridge.slotB.y, Conduit.Config.COLORS.ACCENT_ROSE, 10);
              this.game.particles.addPopup(
                (bridge.slotA.x + bridge.slotB.x) * 0.5,
                (bridge.slotA.y + bridge.slotB.y) * 0.5 - 18,
                bridge.samePolarity ? 'SAME POLARITY!' : 'MISMATCH!',
                Conduit.Config.COLORS.ACCENT_ROSE,
                1.2
              );
            }
            this.showBanner(
              bridge.samePolarity
                ? 'SAME-POLARITY CONFLICT — PAIR OPPOSITE (+ / −) BLOCKS TO BRIDGE'
                : 'BRIDGE POLARITY MISMATCH — CHECK SLOT POLARITIES',
              Conduit.Config.COLORS.ACCENT_ROSE,
              2.4
            );
          }
        }
        this.session.bridgesStable = stableCount;
        this.session.bridgesTotal = bridges.length;
        this.session.bridgeStabilityPct =
          bridges.length > 0 ? stabilitySum / bridges.length : 100;
      }

      // Update voltage surge cycle & resource drain
      if (voltageSystem) {
        const bridgeRatio =
          this.session.bridgesTotal > 0
            ? this.session.bridgesStable / this.session.bridgesTotal
            : 0;
        const surgeRes = voltageSystem.update(dt, bridgeRatio);
        if (surgeRes.transition === 'WARNING') {
          if (this.game.audio) this.game.audio.playSurgeWarning();
          this.showBanner(
            `⚡ VOLTAGE SURGE IMMINENT IN ${voltageSystem.warningLeadTime.toFixed(0)}s`,
            Conduit.Config.COLORS.ACCENT_AMBER,
            1.8
          );
        } else if (surgeRes.transition === 'SURGE') {
          if (this.game.audio) this.game.audio.playSurgeStart();
          this.triggerShake(6.5, 0.34);
          if (this.game.particles) {
            this.game.particles.emitBurst(player.x, player.y, Conduit.Config.COLORS.ACCENT_ROSE, 14);
          }
          this.showBanner(
            `⚡ HIGH-VOLTAGE SURGE ACTIVE (${voltageSystem.currentVoltageKv} kV)`,
            Conduit.Config.COLORS.ACCENT_ROSE,
            2.2
          );
        }
        if (surgeRes.integrityDrain > 0) {
          player.integrity = Math.max(0, player.integrity - surgeRes.integrityDrain);
          player.triggerCollisionFlash();
        }
      }

      player.update(dt, input, arenaBounds, {
        lockKeyboardMove: this.interaction.isBlockGrabbedByKeyboard(),
        lockArrows: this.interaction.isSpectroscopeTuning()
      });
      if (this.game.particles) {
        this.game.particles.emitProbeTrail(dt, player, this.activeLevel.band.color);
      }

      // Arena boundary sprite collision
      if (Conduit.Collision.clampCircleToBounds(player, arenaBounds)) {
        player.targetWaypoint = null;
      }

      // Barrier sprite collisions
      for (const barrier of barriers) {
        barrier.update(dt);
        if (Conduit.Collision.resolveCircleRect(player, barrier)) {
          barrier.triggerCollisionFlash();
          player.triggerCollisionFlash();
          this.session.collisions += 1;
          if (this.game.audio) this.game.audio.playCollision();
          this.triggerShake(3.2, 0.12);
        }
      }

      // Solid spectroscope assembly collisions
      if (environment) {
        for (const spec of environment.spectroscopes) {
          if (spec.solid && Conduit.Collision.resolveCircleCircle(player, spec)) {
            spec.triggerCollisionFlash();
            player.triggerCollisionFlash();
            this.session.collisions += 1;
          }
        }

        // Active elemental lock gate collisions
        for (const lock of environment.locks) {
          if (lock.active && Conduit.Collision.resolveCircleRect(player, lock)) {
            lock.triggerCollisionFlash();
            player.triggerCollisionFlash();
            this.session.collisions += 1;
          }
        }
      }

      // Spectrum node sprite collisions
      for (const node of nodes) {
        node.update(dt);
        if (node.active && Conduit.Collision.checkSpriteCollision(player, node)) {
          node.collect();
          this.session.nodesCollected += 1;
          this.session.score += 250;
          if (voltageSystem) voltageSystem.addEnergy(18);
          if (this.game.audio) this.game.audio.playNodeCollect(this.session.nodesCollected - 1);
          if (this.game.particles) {
            this.game.particles.emitBurst(node.x, node.y, node.color, 18);
            this.game.particles.addPopup(node.x, node.y - 16, '+250  +18 EN', node.color, 1.05);
          }
        }
      }

      // Update relay trench environment & announce newly disengaged elemental locks
      if (environment) {
        const newlyUnlocked = environment.update(dt, this.session.nodesCollected, barriers);
        if (newlyUnlocked.length > 0) {
          for (const lock of newlyUnlocked) {
            if (!lock.scoredOnce) {
              lock.scoredOnce = true;
              this.session.score += 250;
            }
            if (this.game.particles) {
              this.game.particles.emitBurst(
                lock.x + lock.width * 0.5,
                lock.y + lock.height * 0.5,
                lock.color,
                22
              );
              this.game.particles.addPopup(
                lock.x + lock.width * 0.5,
                lock.y - 10,
                `+250 • ${lock.elementSymbol} OPEN`,
                lock.color,
                1.45
              );
            }
          }
          if (this.game.audio) this.game.audio.playLockUnlocked();
          this.triggerShake(5.5, 0.28);
          const lock = newlyUnlocked[0];
          this.showBanner(
            `${lock.element} LOCK DISENGAGED — BRIDGE & ABSORPTION SYNCED (+250)`,
            lock.color,
            2.4
          );
        }
      }

      this.session.integrity = player.integrity;

      // Compute overall objective progress across nodes, slots, bridges, and locks
      const absSummary = environment ? environment.getAbsorptionSummary() : { unlockedLocks: 0, totalLocks: 0 };
      const objDone =
        this.session.nodesCollected +
        this.session.slotsMatched +
        this.session.bridgesStable +
        absSummary.unlockedLocks;
      const objTotal =
        this.session.nodesTotal +
        this.session.slotsTotal +
        this.session.bridgesTotal +
        absSummary.totalLocks;
      this.session.objectiveProgress = objTotal > 0 ? (objDone / objTotal) * 100 : 100;

      if (player.integrity <= 0) {
        if (this.game.audio) this.game.audio.playGameOver();
        this.setState(this.STATES.GAME_OVER);
        return;
      }

      const allNodesDone =
        this.session.nodesTotal > 0 && this.session.nodesCollected >= this.session.nodesTotal;
      const allSlotsDone =
        this.session.slotsTotal === 0 || this.session.slotsMatched >= this.session.slotsTotal;
      const allBridgesDone =
        this.session.bridgesTotal === 0 || this.session.bridgesStable >= this.session.bridgesTotal;

      if (allNodesDone && allSlotsDone && allBridgesDone) {
        const prevUnlocked = this.game.levelManager.getHighestUnlocked();
        const timeBonus = Math.max(
          0,
          Math.round((this.activeLevel.config.parTime - this.session.elapsedTime) * 20)
        );
        this.session.lastTimeBonus = timeBonus;
        this.session.score += timeBonus;
        const mastery = this.game.levelManager.recordCompletion(
          this.session.levelNumber,
          this.session.score,
          this.session.elapsedTime,
          this.session.collisions
        );
        if (mastery) {
          this.session.lastGrade = mastery.grade;
          this.session.lastStars = mastery.stars;
          this.session.lastGradeColor = mastery.color;
        }
        this.session.unlockedNewSector = this.game.levelManager.getHighestUnlocked() > prevUnlocked;
        if (this.game.audio) this.game.audio.playLevelComplete();
        if (this.game.particles && !this.reducedMotion) {
          this.game.particles.emitCelebration(arenaBounds);
        }
        this.setState(this.STATES.LEVEL_COMPLETE);
      }
    }

    _getPauseButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      return [
        { id: 'resume', label: 'RESUME', sublabel: 'CONTINUE SIMULATION', x: cx - 150, y: 266, width: 300, height: 48 },
        { id: 'restart', label: 'RESTART SECTOR', sublabel: 'RESET CURRENT CHAMBER', x: cx - 150, y: 324, width: 300, height: 48 },
        { id: 'instructions', label: 'INSTRUCTIONS', sublabel: 'VIEW OPERATIONS MANUAL', x: cx - 150, y: 382, width: 300, height: 48 },
        { id: 'levels', label: 'LEVEL SELECTION', sublabel: 'SWITCH SUBSTATION SECTOR', x: cx - 150, y: 440, width: 300, height: 48 },
        { id: 'menu', label: 'MAIN MENU', sublabel: 'RETURN TO SUBSTATION HUB', x: cx - 150, y: 498, width: 300, height: 48 }
      ];
    }

    _updatePaused() {
      const input = this.game.input;
      const buttons = this._getPauseButtons();

      if (input.wasAnyKeyPressed(['Escape', 'KeyP'])) {
        this.setState(this.STATES.PLAYING);
        return;
      }

      if (input.wasAnyKeyPressed(['ArrowUp', 'KeyW'])) {
        this.pauseSelection = (this.pauseSelection + buttons.length - 1) % buttons.length;
      }
      if (input.wasAnyKeyPressed(['ArrowDown', 'KeyS'])) {
        this.pauseSelection = (this.pauseSelection + 1) % buttons.length;
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        this._executePauseAction(buttons[this.pauseSelection].id);
        return;
      }

      buttons.forEach((btn, idx) => {
        if (input.isMouseOver(btn)) this.pauseSelection = idx;
        if (input.wasRectClicked(btn)) this._executePauseAction(btn.id);
      });
    }

    _executePauseAction(actionId) {
      if (actionId === 'resume') this.setState(this.STATES.PLAYING);
      else if (actionId === 'restart') this.startLevel(this.session.levelNumber);
      else if (actionId === 'instructions') {
        this.instructionsReturnState = this.STATES.PAUSED;
        this.setState(this.STATES.INSTRUCTIONS);
      } else if (actionId === 'levels') this.setState(this.STATES.LEVEL_SELECT);
      else if (actionId === 'menu') this.setState(this.STATES.MENU);
    }

    _getCompleteButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const hasNext = this.session.levelNumber < this.game.levelManager.getLevelCount();
      const buttons = [];
      if (hasNext) {
        buttons.push({
          id: 'next',
          label: `NEXT: SECTOR 0${this.session.levelNumber + 1}`,
          sublabel: 'ADVANCE TO UNLOCKED CHAMBER',
          x: cx - 150,
          y: 396,
          width: 300,
          height: 50
        });
      }
      buttons.push({
        id: 'replay',
        label: 'REPLAY SECTOR',
        sublabel: 'IMPROVE TIME & SCORE',
        x: cx - 150,
        y: hasNext ? 456 : 408,
        width: 300,
        height: 48
      });
      buttons.push({
        id: 'levels',
        label: 'LEVEL SELECTION',
        sublabel: 'CHOOSE SUBSTATION SECTOR',
        x: cx - 150,
        y: hasNext ? 514 : 466,
        width: 300,
        height: 48
      });
      buttons.push({
        id: 'menu',
        label: 'MAIN MENU',
        sublabel: 'RETURN TO SUBSTATION HUB',
        x: cx - 150,
        y: hasNext ? 572 : 524,
        width: 300,
        height: 48
      });
      return buttons;
    }

    _updateLevelComplete() {
      const input = this.game.input;
      const buttons = this._getCompleteButtons();
      const hasNext = this.session.levelNumber < this.game.levelManager.getLevelCount();

      if (input.wasAnyKeyPressed(['ArrowUp', 'KeyW'])) {
        this.completeSelection = (this.completeSelection + buttons.length - 1) % buttons.length;
      }
      if (input.wasAnyKeyPressed(['ArrowDown', 'KeyS'])) {
        this.completeSelection = (this.completeSelection + 1) % buttons.length;
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        const chosen = buttons[this.completeSelection];
        if (chosen) {
          this._executeCompleteAction(chosen.id, hasNext);
        }
        return;
      }

      if (input.wasKeyPressed('KeyR')) {
        this.startLevel(this.session.levelNumber);
        return;
      }

      if (input.wasKeyPressed('Escape')) {
        this.setState(this.STATES.LEVEL_SELECT);
        return;
      }

      buttons.forEach((btn, idx) => {
        if (input.isMouseOver(btn)) this.completeSelection = idx;
        if (input.wasRectClicked(btn)) {
          this._executeCompleteAction(btn.id, hasNext);
        }
      });
    }

    _executeCompleteAction(actionId, hasNext) {
      if (actionId === 'next' && hasNext) this.startLevel(this.session.levelNumber + 1);
      else if (actionId === 'replay') this.startLevel(this.session.levelNumber);
      else if (actionId === 'levels') this.setState(this.STATES.LEVEL_SELECT);
      else this.setState(this.STATES.MENU);
    }

    _getGameOverButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      return [
        { id: 'retry', label: 'RETRY SECTOR', sublabel: 'REINITIALIZE CURRENT BAY', x: cx - 150, y: 374, width: 300, height: 48 },
        { id: 'levels', label: 'LEVEL SELECTION', sublabel: 'CHOOSE SUBSTATION SECTOR', x: cx - 150, y: 432, width: 300, height: 48 },
        { id: 'menu', label: 'MAIN MENU', sublabel: 'RETURN TO SUBSTATION HUB', x: cx - 150, y: 490, width: 300, height: 48 }
      ];
    }

    _executeGameOverAction(actionId) {
      if (actionId === 'retry') this.startLevel(this.session.levelNumber);
      else if (actionId === 'levels') this.setState(this.STATES.LEVEL_SELECT);
      else this.setState(this.STATES.MENU);
    }

    _updateGameOver() {
      const input = this.game.input;
      const buttons = this._getGameOverButtons();

      if (input.wasAnyKeyPressed(['ArrowUp', 'KeyW'])) {
        this.gameOverSelection = (this.gameOverSelection + buttons.length - 1) % buttons.length;
      }
      if (input.wasAnyKeyPressed(['ArrowDown', 'KeyS'])) {
        this.gameOverSelection = (this.gameOverSelection + 1) % buttons.length;
      }

      if (input.wasKeyPressed('KeyR')) {
        this.startLevel(this.session.levelNumber);
        return;
      }
      if (input.wasKeyPressed('Escape')) {
        this.setState(this.STATES.LEVEL_SELECT);
        return;
      }
      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        const chosen = buttons[this.gameOverSelection];
        if (chosen) this._executeGameOverAction(chosen.id);
        return;
      }

      buttons.forEach((btn, idx) => {
        if (input.isMouseOver(btn)) this.gameOverSelection = idx;
        if (input.wasRectClicked(btn)) this._executeGameOverAction(btn.id);
      });
    }

    /**
     * Renders the active state scene onto the 2D canvas.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      ctx.fillStyle = Conduit.Config.COLORS.BG_DEEP;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const hudOpts = { muted: this.game.audio ? this.game.audio.isMuted() : false };
      switch (this.currentState) {
        case this.STATES.MENU:
          this._renderMenu(ctx);
          break;
        case this.STATES.LEVEL_SELECT:
          this._renderLevelSelect(ctx);
          break;
        case this.STATES.INSTRUCTIONS:
          this._renderInstructions(ctx);
          break;
        case this.STATES.PLAYING:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel, this.game.input, hudOpts);
          break;
        case this.STATES.PAUSED:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel, this.game.input, hudOpts);
          this._renderPauseOverlay(ctx);
          break;
        case this.STATES.LEVEL_COMPLETE:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel, this.game.input, hudOpts);
          this._renderLevelCompleteOverlay(ctx);
          break;
        case this.STATES.GAME_OVER:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel, this.game.input, hudOpts);
          this._renderGameOverOverlay(ctx);
          break;
      }

      if (this.statusBanner.timer > 0) {
        this._renderStatusBanner(ctx);
      }

      if (this.stateFadeAlpha > 0.01 && !this.reducedMotion) {
        ctx.save();
        ctx.fillStyle = `rgba(5, 8, 17, ${this.stateFadeAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
      }
    }

    _renderStatusBanner(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const alpha = Math.min(1, this.statusBanner.timer * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const box = { x: cx - 300, y: 652, width: 600, height: 36 };
      this.theme.traceChamferRect(ctx, box.x, box.y, box.width, box.height, 8);
      ctx.fillStyle = 'rgba(7, 12, 25, 0.94)';
      ctx.fill();
      ctx.strokeStyle = this.statusBanner.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = this.statusBanner.color;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.statusBanner.text, cx, box.y + box.height * 0.5);
      ctx.restore();
    }

    _renderGrid(ctx, bounds, accentColor) {
      const step = 40;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bounds.x, bounds.y, bounds.width, bounds.height);
      ctx.clip();

      ctx.fillStyle = Conduit.Config.COLORS.BG_ARENA;
      ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);

      ctx.lineWidth = 1;
      ctx.strokeStyle = Conduit.Config.COLORS.GRID_LINE;
      for (let x = bounds.x; x <= bounds.x + bounds.width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, bounds.y);
        ctx.lineTo(x, bounds.y + bounds.height);
        ctx.stroke();
      }
      for (let y = bounds.y; y <= bounds.y + bounds.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(bounds.x, y);
        ctx.lineTo(bounds.x + bounds.width, y);
        ctx.stroke();
      }

      // Subtle spectral border
      ctx.strokeStyle = accentColor || Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.strokeRect(bounds.x + 1, bounds.y + 1, bounds.width - 2, bounds.height - 2);
      ctx.restore();
    }

    _renderArena(ctx) {
      if (!this.activeLevel) return;
      const shakeActive = !this.reducedMotion && this.shakeTimer > 0 && this.shakeIntensity > 0;
      if (shakeActive) {
        ctx.save();
        const falloff = Math.min(1, this.shakeTimer * 4);
        const sx = (Math.random() * 2 - 1) * this.shakeIntensity * falloff;
        const sy = (Math.random() * 2 - 1) * this.shakeIntensity * falloff;
        ctx.translate(sx, sy);
      }
      const {
        arenaBounds,
        band,
        barriers,
        nodes,
        player,
        environment,
        slots,
        polarityBlocks,
        bridges,
        voltageSystem
      } = this.activeLevel;

      if (environment) {
        environment.renderBase(ctx);
      } else {
        this._renderGrid(ctx, arenaBounds, band.color);
      }

      if (bridges) {
        for (const bridge of bridges) {
          bridge.render(ctx);
        }
      }

      if (slots) {
        for (const slot of slots) {
          slot.render(ctx);
        }
      }

      for (const barrier of barriers) {
        barrier.render(ctx);
      }
      if (environment) {
        environment.renderLocks(ctx);
        environment.renderBeams(ctx);
      }
      for (const node of nodes) {
        node.render(ctx);
      }

      if (polarityBlocks) {
        for (const block of polarityBlocks) {
          if (!block.dragging && !block.grabbedByKeyboard) {
            block.render(ctx);
          }
        }
        for (const block of polarityBlocks) {
          if (block.dragging || block.grabbedByKeyboard) {
            block.render(ctx);
          }
        }
      }

      player.render(ctx);
      if (this.game.particles) {
        this.game.particles.render(ctx);
      }
      if (voltageSystem) {
        voltageSystem.render(ctx, arenaBounds);
      }
      if (this.activeLevel.config.isTutorial) {
        this._renderTutorialGuide(ctx);
      }
      this.interaction.renderOverlay(ctx, this.activeLevel);

      // Mouse aim crosshair inside arena
      const mouse = this.game.input.mouse;
      if (mouse.inside && Conduit.Collision.pointInRect(mouse.x, mouse.y, arenaBounds)) {
        ctx.save();
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2);
        ctx.moveTo(mouse.x - 15, mouse.y);
        ctx.lineTo(mouse.x - 6, mouse.y);
        ctx.moveTo(mouse.x + 6, mouse.y);
        ctx.lineTo(mouse.x + 15, mouse.y);
        ctx.moveTo(mouse.x, mouse.y - 15);
        ctx.lineTo(mouse.x, mouse.y - 6);
        ctx.moveTo(mouse.x, mouse.y + 6);
        ctx.lineTo(mouse.x, mouse.y + 15);
        ctx.stroke();
        ctx.restore();
      }
      if (shakeActive) {
        ctx.restore();
      }
    }

    _renderTutorialGuide(ctx) {
      const env = this.activeLevel.environment;
      const lock = env && env.locks ? env.locks[0] : null;
      const lightDone = Boolean(lock && (lock.unlocked || lock.allLinesMatched));
      const bridgeDone = this.session.bridgesTotal > 0 && this.session.bridgesStable >= this.session.bridgesTotal;
      const nodesDone = this.session.nodesTotal > 0 && this.session.nodesCollected >= this.session.nodesTotal;

      const x = 310;
      const y = 84;
      const w = 580;
      const h = 62;

      ctx.save();
      this.theme.traceChamferRect(ctx, x, y, w, h, 8);
      ctx.fillStyle = 'rgba(7, 12, 26, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('TUTORIAL PROTOCOL // VOLTAGE SURGES DISABLED', x + 14, y + 15);

      const steps = [
        { done: lightDone, text: '1. Align SPEC-A1 to Ar lines' },
        { done: bridgeDone, text: '2. Pair (+) & (−) in slots' },
        { done: nodesDone, text: '3. Collect 3 Nodes' }
      ];

      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      let sx = x + 14;
      for (const s of steps) {
        ctx.fillStyle = s.done ? Conduit.Config.COLORS.ACCENT_EMERALD : '#cbd5e1';
        const label = `${s.done ? '✓' : '○'} ${s.text}`;
        ctx.fillText(label, sx, y + 40);
        sx += ctx.measureText(label).width + 18;
      }

      ctx.restore();
    }

    _renderMenu(ctx) {
      const { WIDTH } = Conduit.Config.VIEWPORT;
      const cx = WIDTH * 0.5;
      this.theme.renderBackdrop(ctx, this.ambientPhase, { showCore: true });

      // Animated 5-band spectral oscilloscope across central background
      ctx.save();
      Conduit.Config.SPECTRUM_BANDS.forEach((band, idx) => {
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let x = 160; x <= WIDTH - 160; x += 20) {
          const y = 262 + idx * 9 + Math.sin(x * 0.011 + this.ambientPhase * 2.1 + idx * 0.7) * 14;
          if (x === 160) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.restore();

      // Top Substation Telemetry Strip
      const unlocked = this.game.levelManager.getHighestUnlocked();
      const completed = this.game.levelManager.getCompletedCount();
      const totalScore = this.game.levelManager.getTotalBestScore();
      const totalStars = this.game.levelManager.getTotalStars();
      const maxStars = Conduit.Config.TOTAL_LEVELS * 3;
      const allCleared = completed >= Conduit.Config.TOTAL_LEVELS;

      ctx.save();
      this.theme.drawChamferPanel(
        ctx,
        { x: cx - 390, y: 42, width: 780, height: 38 },
        allCleared ? Conduit.Config.COLORS.ACCENT_AMBER : '#243a61',
        8
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = allCleared
        ? Conduit.Config.COLORS.ACCENT_AMBER
        : Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      const prefix = allCleared ? '★ SUBSTATION MASTERED' : 'SUBSTATION GRID ONLINE';
      ctx.fillText(
        `${prefix}  •  UNLOCKED: ${unlocked}/5  •  CALIBRATED: ${completed}/5  •  STARS: ${totalStars}/${maxStars}  •  SCORE: ${totalScore}`,
        cx,
        61
      );
      ctx.restore();

      // Main Title Block
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('HIGH-VOLTAGE OPTICAL DIAGNOSTIC SUBSTATION', cx, 122);

      ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 52px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(Conduit.Config.GAME_TITLE, cx, 174);
      ctx.shadowBlur = 0;

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'Pilot the spectroscope probe across energized substation bays and synchronize every spectral node.',
        cx,
        214
      );
      ctx.restore();

      // Main Menu Console Container
      this.theme.drawChamferPanel(
        ctx,
        { x: cx - 216, y: 286, width: 432, height: 316 },
        'rgba(56, 189, 248, 0.45)',
        16
      );

      const buttons = this._getMenuButtons();
      buttons.forEach((btn, idx) => {
        const hovered = this.game.input.isMouseOver(btn);
        this.theme.drawPlasmaButton(
          ctx,
          btn,
          btn.label,
          btn.sublabel,
          hovered || this.menuSelection === idx,
          btn.accent,
          this.ambientPhase,
          btn.isDanger
        );
      });

      // Controls & Phase Footer
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'NAVIGATION: ↑/↓ or Mouse  •  Enter Confirm  •  L Levels  •  I Instructions  •  M Audio  •  F4 Motion  •  1–5 Sector',
        cx,
        632
      );
      ctx.fillStyle = '#64748b';
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(Conduit.Config.VERSION, cx, 658);
      ctx.restore();
    }

    _renderLevelSelect(ctx) {
      const { WIDTH } = Conduit.Config.VIEWPORT;
      const cx = WIDTH * 0.5;
      this.theme.renderBackdrop(ctx, this.ambientPhase, { showCore: false });

      const nav = this._getLevelSelectNavButtons();
      this.theme.drawPlasmaButton(
        ctx,
        nav.back,
        '← MENU',
        null,
        this.game.input.isMouseOver(nav.back),
        Conduit.Config.COLORS.ACCENT_CYAN,
        this.ambientPhase,
        false
      );
      this.theme.drawPlasmaButton(
        ctx,
        nav.instructions,
        'INSTRUCTIONS',
        null,
        this.game.input.isMouseOver(nav.instructions),
        Conduit.Config.COLORS.ACCENT_VIOLET,
        this.ambientPhase,
        false
      );

      const unlocked = this.game.levelManager.getHighestUnlocked();
      const completed = this.game.levelManager.getCompletedCount();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`SUBSTATION SECTOR GRID  •  UNLOCKED ${unlocked}/5  •  CALIBRATED ${completed}/5`, cx, 108);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 36px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SELECT SUBSTATION SECTOR', cx, 146);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'Calibrate each sector to unlock the next high-voltage bay. Navigate with ←/→, 1–5, or Mouse.',
        cx,
        178
      );
      ctx.restore();

      const cards = this._getLevelCards();
      cards.forEach((card, idx) => {
        const def = this.game.levelManager.getLevelConfig(card.levelNumber);
        const band = Conduit.Config.SPECTRUM_BANDS[def.bandIndex];
        const stats = this.game.levelManager.getLevelStats(card.levelNumber);
        const isUnlocked = this.game.levelManager.isLevelUnlocked(card.levelNumber);
        const active = this.game.input.isMouseOver(card) || this.levelSelectIndex === idx;

        let shakeX = 0;
        if (this.lockedShakeTimer > 0 && this.lockedShakeIndex === idx) {
          shakeX = Math.sin(this.lockedShakeTimer * 55) * 6;
        }

        const x = card.x + shakeX;
        const y = card.y;

        ctx.save();
        this.theme.traceChamferRect(ctx, x, y, card.width, card.height, 12);
        if (!isUnlocked) {
          ctx.fillStyle = active ? 'rgba(18, 22, 34, 0.92)' : 'rgba(9, 13, 24, 0.9)';
        } else {
          ctx.fillStyle = active ? 'rgba(18, 30, 56, 0.96)' : 'rgba(10, 17, 32, 0.9)';
        }
        ctx.fill();

        const borderColor = !isUnlocked
          ? active ? Conduit.Config.COLORS.ACCENT_AMBER : '#1f293d'
          : active ? band.color : '#26395c';

        if (active && isUnlocked) {
          ctx.shadowColor = band.color;
          ctx.shadowBlur = 18;
        }
        ctx.lineWidth = active ? 2.4 : 1.4;
        ctx.strokeStyle = borderColor;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Top plasma bar
        ctx.fillStyle = isUnlocked ? band.color : '#334155';
        ctx.fillRect(x + 16, y + 18, card.width - 32, 4);

        ctx.textAlign = 'left';
        ctx.fillStyle = isUnlocked ? band.color : '#64748b';
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`${def.sectorCode}  •  ${def.voltage}`, x + 16, y + 44);

        ctx.fillStyle = isUnlocked ? '#f8fafc' : '#64748b';
        ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(def.name, x + 16, y + 74);

        ctx.fillStyle = isUnlocked ? Conduit.Config.COLORS.TEXT_SECONDARY : '#475569';
        ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(band.name, x + 16, y + 100);
        ctx.fillText(`Nodes: ${def.nodes.length}  •  Par: ${def.parTime}s`, x + 16, y + 122);

        if (!isUnlocked) {
          this.theme.drawPadlock(ctx, x + card.width * 0.5, y + 178, Conduit.Config.COLORS.ACCENT_AMBER);
          ctx.textAlign = 'center';
          ctx.fillStyle = Conduit.Config.COLORS.ACCENT_AMBER;
          ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(`CLEAR SEC-0${def.number - 1} TO UNLOCK`, x + card.width * 0.5, y + 214);
        } else if (stats && stats.completed) {
          const stars = stats.bestStars || 1;
          const starStr = `${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}`;
          ctx.fillStyle = Conduit.Config.COLORS.ACCENT_EMERALD;
          ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(
            `CALIBRATED${stats.bestGrade ? '  •  GRADE ' + stats.bestGrade : ''}`,
            x + 16,
            y + 158
          );
          ctx.fillStyle = Conduit.Config.COLORS.ACCENT_AMBER;
          ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(starStr, x + 16, y + 178);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(`Best Score: ${stats.bestScore}`, x + 16, y + 200);
          ctx.fillText(
            `Best Time: ${stats.bestTime !== null ? stats.bestTime.toFixed(1) + 's' : '--'}`,
            x + 16,
            y + 219
          );
        } else {
          ctx.fillStyle = band.color;
          ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
          ctx.fillText('STATUS: READY', x + 16, y + 178);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
          ctx.fillText('Awaiting calibration', x + 16, y + 198);
        }

        // Action pill at bottom of card
        const pillY = y + card.height - 52;
        ctx.fillStyle = !isUnlocked ? '#161e30' : active ? band.color : '#17233b';
        ctx.beginPath();
        ctx.roundRect(x + 16, pillY, card.width - 32, 34, 6);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = !isUnlocked ? '#64748b' : active ? '#070b16' : '#e2e8f0';
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(
          isUnlocked ? `ENGAGE SECTOR 0${def.number}` : 'LOCKED',
          x + card.width * 0.5,
          pillY + 17
        );
        ctx.restore();
      });

      // Substation progression bar at bottom
      ctx.save();
      const barW = 540;
      const barX = cx - barW * 0.5;
      const barY = 550;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#243454';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 14, 7);
      ctx.fill();
      ctx.stroke();

      const progressPct = completed / Conduit.Config.TOTAL_LEVELS;
      if (progressPct > 0) {
        const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        pGrad.addColorStop(0, '#38bdf8');
        pGrad.addColorStop(0.5, '#34d399');
        pGrad.addColorStop(1, '#a78bfa');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.roundRect(barX + 2, barY + 2, Math.max(12, (barW - 4) * progressPct), 10, 5);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      const totalStars = this.game.levelManager.getTotalStars();
      ctx.fillText(
        `Campaign Stars: ★ ${totalStars}/${Conduit.Config.TOTAL_LEVELS * 3}  •  Esc: Main Menu  •  Enter / Click: Launch Sector`,
        cx,
        592
      );
      ctx.restore();
    }

    _renderInstructions(ctx) {
      const { WIDTH } = Conduit.Config.VIEWPORT;
      const cx = WIDTH * 0.5;
      this.theme.renderBackdrop(ctx, this.ambientPhase, { showCore: false });

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_VIOLET;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SUBSTATION OPERATIONS MANUAL', cx, 78);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('INSTRUCTIONS & SAFETY PROTOCOL', cx, 114);
      ctx.restore();

      const panel = { x: cx - 440, y: 146, width: 880, height: 416 };
      this.theme.drawChamferPanel(ctx, panel, Conduit.Config.COLORS.ACCENT_CYAN, 16);

      const sections = [
        {
          title: '01 // PROBE, POLARITY & SPECTROSCOPE CONTROLS',
          color: Conduit.Config.COLORS.ACCENT_CYAN,
          lines: [
            '• Probe & Polarity: W A S D moves probe; drag Polarity Blocks or Tab+Space to snap into Slots.',
            '• Spectroscope Dispersion: Drag housing along rail, drag Axis/Band orbs, or press [V] to select.',
            '• Fine Tuning: With Spectroscope selected, use [←/→] Align, [↑/↓] Pos/Offset, [-/=] Spread, [1-4] Band.'
          ]
        },
        {
          title: '02 // SPECTRAL & POLARITY CALIBRATION',
          color: Conduit.Config.COLORS.ACCENT_EMERALD,
          lines: [
            '• Pair opposite POS (+) and NEG (−) Polarity Blocks and align lock absorption lines to activate bridges.',
            '• Same-polarity pairs (+/+ or −/−) are blocked; active bridges surge power directly to unlock gates.',
            '• Collect every Spectral Node and stabilize all Conduit Bridges within Par Time for max score.'
          ]
        },
        {
          title: '03 // SUBSTATION SECTORS & UNLOCKING',
          color: Conduit.Config.COLORS.ACCENT_AMBER,
          lines: [
            '• Five escalating substation sectors span 138 kV (Cyan 488nm) through 765 kV (Violet 405nm).',
            '• Sector 01 begins unlocked; calibrating any sector unlocks the next chamber in Level Selection.',
            '• Accessibility: [M] toggles Audio SFX, [F4] toggles Reduced Motion, [F3] toggles Debug HUD.'
          ]
        }
      ];

      ctx.save();
      ctx.textAlign = 'left';
      sections.forEach((sec, idx) => {
        const sy = panel.y + 42 + idx * 126;
        ctx.fillStyle = sec.color;
        ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(sec.title, panel.x + 36, sy);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
        sec.lines.forEach((line, lIdx) => {
          ctx.fillText(line, panel.x + 42, sy + 28 + lIdx * 25);
        });
      });
      ctx.restore();

      const btns = this._getInstructionsButtons();
      this.theme.drawPlasmaButton(
        ctx,
        btns.back,
        '← BACK',
        null,
        this.game.input.isMouseOver(btns.back),
        Conduit.Config.COLORS.ACCENT_CYAN,
        this.ambientPhase,
        false
      );
      this.theme.drawPlasmaButton(
        ctx,
        btns.launch,
        `LAUNCH SECTOR 0${btns.launch.levelNumber}`,
        null,
        this.game.input.isMouseOver(btns.launch),
        Conduit.Config.COLORS.ACCENT_EMERALD,
        this.ambientPhase,
        false
      );
    }

    _renderModalBackdrop(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 18, 0.8)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    _renderPauseOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      this._renderModalBackdrop(ctx);

      this.theme.drawChamferPanel(
        ctx,
        { x: cx - 190, y: 170, width: 380, height: 404 },
        this.activeLevel.band.color,
        14
      );

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SIMULATION PAUSED', cx, 214);

      ctx.fillStyle = this.activeLevel.band.color;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `${this.activeLevel.config.sectorCode}: ${this.activeLevel.config.name}`,
        cx,
        242
      );
      ctx.restore();

      const buttons = this._getPauseButtons();
      buttons.forEach((btn, idx) => {
        const active = this.game.input.isMouseOver(btn) || this.pauseSelection === idx;
        this.theme.drawPlasmaButton(
          ctx,
          btn,
          btn.label,
          btn.sublabel,
          active,
          this.activeLevel.band.color,
          this.ambientPhase,
          false
        );
      });
    }

    _renderLevelCompleteOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const band = this.activeLevel.band;
      this._renderModalBackdrop(ctx);

      this.theme.drawChamferPanel(
        ctx,
        { x: cx - 230, y: 128, width: 460, height: 516 },
        band.color,
        16
      );

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = band.color;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${this.activeLevel.config.sectorCode} CALIBRATED`, cx, 170);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.activeLevel.config.name, cx, 206);

      if (this.session.unlockedNewSector) {
        ctx.fillStyle = Conduit.Config.COLORS.ACCENT_EMERALD;
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(
          `NEW ACCESS GRANTED: SECTOR 0${this.session.levelNumber + 1} UNLOCKED!`,
          cx,
          240
        );
      } else if (this.session.levelNumber === this.game.levelManager.getLevelCount()) {
        const totalStars = this.game.levelManager.getTotalStars();
        const totalTime = this.game.levelManager.getTotalBestTime();
        const totalScore = this.game.levelManager.getTotalBestScore();
        ctx.fillStyle = Conduit.Config.COLORS.ACCENT_AMBER;
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(
          `CAMPAIGN COMPLETE  •  ★ ${totalStars}/15  •  ${totalScore} PTS  •  ${totalTime.toFixed(1)}s`,
          cx,
          240
        );
      }

      const stars = this.session.lastStars || 0;
      const starStr = `${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}`;
      ctx.fillStyle = this.session.lastGradeColor || band.color;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `${starStr}${this.session.lastGrade ? '  •  RANK ' + this.session.lastGrade : ''}`,
        cx,
        266
      );

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `Final Score: ${this.session.score}  (Time Bonus +${this.session.lastTimeBonus || 0})`,
        cx,
        298
      );
      ctx.fillText(
        `Time: ${this.session.elapsedTime.toFixed(1)}s / Par ${this.activeLevel.config.parTime}s`,
        cx,
        326
      );
      ctx.fillText(`Baffle Collisions: ${this.session.collisions}`, cx, 354);
      ctx.restore();

      const buttons = this._getCompleteButtons();
      buttons.forEach((btn, idx) => {
        const active = this.game.input.isMouseOver(btn) || this.completeSelection === idx;
        this.theme.drawPlasmaButton(
          ctx,
          btn,
          btn.label,
          btn.sublabel,
          active,
          band.color,
          this.ambientPhase,
          false
        );
      });
    }

    _renderGameOverOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      this._renderModalBackdrop(ctx);

      this.theme.drawChamferPanel(
        ctx,
        { x: cx - 220, y: 162, width: 440, height: 406 },
        Conduit.Config.COLORS.ACCENT_ROSE,
        16
      );

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_ROSE;
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SUBSTATION OVERLOAD', cx, 218);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Capacitor & probe integrity depleted during voltage surge.', cx, 254);

      const peakKv =
        this.activeLevel && this.activeLevel.voltageSystem
          ? this.activeLevel.voltageSystem.peakVoltageKv
          : 0;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `Progress: ${Math.round(this.session.objectiveProgress)}%  •  Nodes: ${this.session.nodesCollected}/${this.session.nodesTotal}`,
        cx,
        294
      );
      ctx.fillText(
        `Elapsed: ${this.session.elapsedTime.toFixed(1)}s  •  Peak Surge: ${peakKv} kV`,
        cx,
        320
      );
      ctx.fillStyle = '#64748b';
      ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('↑/↓ or Mouse to select  •  R Quick Retry  •  Esc Level Select', cx, 350);
      ctx.restore();

      const buttons = this._getGameOverButtons();
      buttons.forEach((btn, idx) => {
        const active = this.game.input.isMouseOver(btn) || this.gameOverSelection === idx;
        this.theme.drawPlasmaButton(
          ctx,
          btn,
          btn.label,
          btn.sublabel,
          active,
          Conduit.Config.COLORS.ACCENT_ROSE,
          this.ambientPhase,
          btn.id === 'retry'
        );
      });
    }
  }

  Conduit.GameStateManager = GameStateManager;
})(window);
