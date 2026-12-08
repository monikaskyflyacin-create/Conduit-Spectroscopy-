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

      // Active level runtime state
      this.activeLevel = null;
      this.session = {
        levelNumber: 1,
        score: 0,
        collisions: 0,
        elapsedTime: 0,
        nodesCollected: 0,
        nodesTotal: 0,
        integrity: Conduit.Config.PLAYER.MAX_INTEGRITY
      };

      // Menu / UI navigation cursor state
      this.menuSelection = 0;
      this.levelSelectIndex = 0;
      this.pauseSelection = 0;
      this.ambientPhase = 0;
    }

    /**
     * Transitions cleanly between game states.
     * @param {string} nextState
     */
    setState(nextState) {
      this.currentState = nextState;
      if (nextState === this.STATES.PAUSED) {
        this.pauseSelection = 0;
      }
    }

    /**
     * Starts or restarts an individual level (1..5).
     * @param {number} levelNumber
     */
    startLevel(levelNumber) {
      const loaded = this.game.levelManager.loadLevel(levelNumber);
      this.activeLevel = loaded;

      this.session.levelNumber = loaded.config.number;
      this.session.score = 0;
      this.session.collisions = 0;
      this.session.elapsedTime = 0;
      this.session.nodesCollected = 0;
      this.session.nodesTotal = loaded.nodes.length;
      this.session.integrity = loaded.player.integrity;

      this.setState(this.STATES.PLAYING);
    }

    /** @param {number} dt */
    update(dt) {
      this.ambientPhase += dt;

      // Global debug HUD toggle (F3)
      if (this.game.input.wasKeyPressed('F3')) {
        this.game.hud.toggleDebug();
      }

      switch (this.currentState) {
        case this.STATES.MENU:
          this._updateMenu();
          break;
        case this.STATES.LEVEL_SELECT:
          this._updateLevelSelect();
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
      return [
        { id: 'play', label: 'LAUNCH LEVEL 1', x: cx - 150, y: 360, width: 300, height: 52 },
        { id: 'select', label: 'SELECT LEVEL (1–5)', x: cx - 150, y: 428, width: 300, height: 52 }
      ];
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

      // Direct keyboard shortcuts 1-5 to test any level immediately
      for (let i = 1; i <= 5; i++) {
        if (input.wasKeyPressed(`Digit${i}`)) {
          this.startLevel(i);
          return;
        }
      }

      if (input.wasKeyPressed('KeyL')) {
        this.setState(this.STATES.LEVEL_SELECT);
        return;
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        if (this.menuSelection === 0) this.startLevel(1);
        else this.setState(this.STATES.LEVEL_SELECT);
        return;
      }

      buttons.forEach((btn, idx) => {
        if (input.isMouseOver(btn)) {
          this.menuSelection = idx;
        }
        if (input.wasRectClicked(btn)) {
          if (btn.id === 'play') this.startLevel(1);
          else this.setState(this.STATES.LEVEL_SELECT);
        }
      });
    }

    _getLevelCards() {
      const cards = [];
      const cardW = 196;
      const cardH = 260;
      const gap = 22;
      const totalW = cardW * 5 + gap * 4;
      const startX = (Conduit.Config.VIEWPORT.WIDTH - totalW) * 0.5;
      const startY = 210;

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

    _getBackButton() {
      return {
        x: 40,
        y: 36,
        width: 140,
        height: 40
      };
    }

    _updateLevelSelect() {
      const input = this.game.input;
      const cards = this._getLevelCards();
      const backBtn = this._getBackButton();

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
          this.startLevel(i);
          return;
        }
      }

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        this.startLevel(this.levelSelectIndex + 1);
        return;
      }

      if (input.wasRectClicked(backBtn)) {
        this.setState(this.STATES.MENU);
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

    _updatePlaying(dt) {
      const input = this.game.input;
      if (!this.activeLevel) return;

      // HUD clickable buttons check first so clicks don't also trigger arena waypoints
      const hudAction = this.game.hud.handleInput(input);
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

      if (input.wasAnyKeyPressed(['Escape', 'KeyP'])) {
        this.setState(this.STATES.PAUSED);
        return;
      }

      if (input.wasKeyPressed('KeyR')) {
        this.startLevel(this.session.levelNumber);
        return;
      }

      this.session.elapsedTime += dt;

      const { player, barriers, nodes, arenaBounds } = this.activeLevel;
      player.update(dt, input, arenaBounds);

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
        }
      }

      // Spectrum node sprite collisions
      for (const node of nodes) {
        node.update(dt);
        if (node.active && Conduit.Collision.checkSpriteCollision(player, node)) {
          node.collect();
          this.session.nodesCollected += 1;
          this.session.score += 250;
        }
      }

      this.session.integrity = player.integrity;

      if (this.session.nodesTotal > 0 && this.session.nodesCollected >= this.session.nodesTotal) {
        const timeBonus = Math.max(
          0,
          Math.round((this.activeLevel.config.parTime - this.session.elapsedTime) * 20)
        );
        this.session.score += timeBonus;
        this.game.levelManager.recordCompletion(
          this.session.levelNumber,
          this.session.score,
          this.session.elapsedTime
        );
        this.setState(this.STATES.LEVEL_COMPLETE);
      }
    }

    _getPauseButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      return [
        { id: 'resume', label: 'RESUME', x: cx - 130, y: 290, width: 260, height: 46 },
        { id: 'restart', label: 'RESTART LEVEL', x: cx - 130, y: 348, width: 260, height: 46 },
        { id: 'levels', label: 'LEVEL SELECT', x: cx - 130, y: 406, width: 260, height: 46 },
        { id: 'menu', label: 'MAIN MENU', x: cx - 130, y: 464, width: 260, height: 46 }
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
      else if (actionId === 'levels') this.setState(this.STATES.LEVEL_SELECT);
      else if (actionId === 'menu') this.setState(this.STATES.MENU);
    }

    _getCompleteButtons() {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const hasNext = this.session.levelNumber < this.game.levelManager.getLevelCount();
      const buttons = [];
      if (hasNext) {
        buttons.push({ id: 'next', label: 'NEXT LEVEL', x: cx - 140, y: 420, width: 280, height: 48 });
      }
      buttons.push({
        id: 'replay',
        label: 'REPLAY LEVEL',
        x: cx - 140,
        y: hasNext ? 480 : 420,
        width: 280,
        height: 48
      });
      buttons.push({
        id: 'levels',
        label: 'LEVEL SELECT',
        x: cx - 140,
        y: hasNext ? 540 : 480,
        width: 280,
        height: 48
      });
      return buttons;
    }

    _updateLevelComplete() {
      const input = this.game.input;
      const buttons = this._getCompleteButtons();
      const hasNext = this.session.levelNumber < this.game.levelManager.getLevelCount();

      if (input.wasAnyKeyPressed(['Enter', 'Space'])) {
        if (hasNext) this.startLevel(this.session.levelNumber + 1);
        else this.setState(this.STATES.LEVEL_SELECT);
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

      for (const btn of buttons) {
        if (input.wasRectClicked(btn)) {
          if (btn.id === 'next') this.startLevel(this.session.levelNumber + 1);
          else if (btn.id === 'replay') this.startLevel(this.session.levelNumber);
          else this.setState(this.STATES.LEVEL_SELECT);
          return;
        }
      }
    }

    _updateGameOver() {
      const input = this.game.input;
      if (input.wasAnyKeyPressed(['Enter', 'Space', 'KeyR'])) {
        this.startLevel(this.session.levelNumber);
      } else if (input.wasKeyPressed('Escape')) {
        this.setState(this.STATES.LEVEL_SELECT);
      }
    }

    /**
     * Renders the active state scene onto the 2D canvas.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      ctx.fillStyle = Conduit.Config.COLORS.BG_DEEP;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      switch (this.currentState) {
        case this.STATES.MENU:
          this._renderMenu(ctx);
          break;
        case this.STATES.LEVEL_SELECT:
          this._renderLevelSelect(ctx);
          break;
        case this.STATES.PLAYING:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel);
          break;
        case this.STATES.PAUSED:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel);
          this._renderPauseOverlay(ctx);
          break;
        case this.STATES.LEVEL_COMPLETE:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel);
          this._renderLevelCompleteOverlay(ctx);
          break;
        case this.STATES.GAME_OVER:
          this._renderArena(ctx);
          this.game.hud.render(ctx, this.session, this.activeLevel);
          this._renderGameOverOverlay(ctx);
          break;
      }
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
      const { arenaBounds, band, barriers, nodes, player } = this.activeLevel;

      this._renderGrid(ctx, arenaBounds, band.color);

      for (const barrier of barriers) {
        barrier.render(ctx);
      }
      for (const node of nodes) {
        node.render(ctx);
      }
      player.render(ctx);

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
    }

    _renderButton(ctx, rect, label, isHighlighted, accentColor) {
      const accent = accentColor || Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.save();
      ctx.fillStyle = isHighlighted ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = isHighlighted ? accent : Conduit.Config.COLORS.PANEL_BORDER;
      ctx.lineWidth = isHighlighted ? 2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHighlighted ? '#ffffff' : '#cbd5e1';
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
      ctx.restore();
    }

    _renderMenu(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      const cx = WIDTH * 0.5;
      this._renderGrid(ctx, { x: 0, y: 0, width: WIDTH, height: HEIGHT }, '#38bdf8');

      // Decorative spectral wave bands across backdrop
      ctx.save();
      Conduit.Config.SPECTRUM_BANDS.forEach((band, idx) => {
        ctx.strokeStyle = band.color;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= WIDTH; x += 24) {
          const y = 260 + idx * 14 + Math.sin(x * 0.008 + this.ambientPhase * 1.6 + idx * 0.6) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.restore();

      // Title block
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_CYAN;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('OPTICAL SIGNAL CALIBRATION ENGINE • 5 PLAYABLE LEVELS', cx, 130);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 50px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(Conduit.Config.GAME_TITLE, cx, 185);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'Navigate the spectroscope probe, avoid conduit baffles, and calibrate every spectral node.',
        cx,
        225
      );
      ctx.restore();

      const buttons = this._getMenuButtons();
      buttons.forEach((btn, idx) => {
        const hovered = this.game.input.isMouseOver(btn);
        this._renderButton(ctx, btn, btn.label, hovered || this.menuSelection === idx);
      });

      // Controls footer
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'CONTROLS: WASD / Arrows to Move  •  Mouse Aim & Click-to-Move  •  1–5 Quick Launch Level  •  P / Esc Pause  •  R Restart',
        cx,
        565
      );
      ctx.fillStyle = '#64748b';
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(Conduit.Config.VERSION, cx, 600);
      ctx.restore();
    }

    _renderLevelSelect(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      const cx = WIDTH * 0.5;
      this._renderGrid(ctx, { x: 0, y: 0, width: WIDTH, height: HEIGHT }, '#38bdf8');

      const backBtn = this._getBackButton();
      this._renderButton(ctx, backBtn, '← MENU', this.game.input.isMouseOver(backBtn));

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SELECT SPECTROSCOPE LEVEL', cx, 110);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('All five chambers are individually playable via click, Enter, or keys 1–5.', cx, 146);
      ctx.restore();

      const cards = this._getLevelCards();
      cards.forEach((card, idx) => {
        const def = this.game.levelManager.getLevelConfig(card.levelNumber);
        const band = Conduit.Config.SPECTRUM_BANDS[def.bandIndex];
        const stats = this.game.levelManager.getLevelStats(card.levelNumber);
        const active = this.game.input.isMouseOver(card) || this.levelSelectIndex === idx;

        ctx.save();
        ctx.fillStyle = active ? 'rgba(20, 31, 56, 0.96)' : 'rgba(13, 20, 38, 0.9)';
        ctx.strokeStyle = active ? band.color : Conduit.Config.COLORS.PANEL_BORDER;
        ctx.lineWidth = active ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.roundRect(card.x, card.y, card.width, card.height, 10);
        ctx.fill();
        ctx.stroke();

        // Top band bar
        ctx.fillStyle = band.color;
        ctx.fillRect(card.x + 16, card.y + 18, card.width - 32, 4);

        ctx.textAlign = 'left';
        ctx.fillStyle = band.color;
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`LEVEL 0${def.number}`, card.x + 18, card.y + 46);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(def.name, card.x + 18, card.y + 78);

        ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
        ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(band.name, card.x + 18, card.y + 104);
        ctx.fillText(`Nodes: ${def.nodes.length}  •  Par: ${def.parTime}s`, card.x + 18, card.y + 128);

        ctx.fillStyle = stats && stats.completed ? Conduit.Config.COLORS.ACCENT_EMERALD : '#64748b';
        ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
        const statusText = stats && stats.completed
          ? `CALIBRATED (${stats.bestScore} pts)`
          : 'READY TO CALIBRATE';
        ctx.fillText(statusText, card.x + 18, card.y + 190);

        // Play pill
        ctx.fillStyle = active ? band.color : '#1e293b';
        ctx.beginPath();
        ctx.roundRect(card.x + 18, card.y + 210, card.width - 36, 34, 6);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = active ? '#070b16' : '#e2e8f0';
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`PLAY LEVEL ${def.number}`, card.x + card.width * 0.5, card.y + 228);
        ctx.restore();
      });
    }

    _renderModalBackdrop(ctx) {
      const { WIDTH, HEIGHT } = Conduit.Config.VIEWPORT;
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 18, 0.76)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    _renderPauseOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      this._renderModalBackdrop(ctx);

      ctx.save();
      ctx.fillStyle = Conduit.Config.COLORS.PANEL_BG;
      ctx.strokeStyle = Conduit.Config.COLORS.PANEL_BORDER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 190, 190, 380, 360, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SIMULATION PAUSED', cx, 240);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Level ${this.session.levelNumber}: ${this.activeLevel.config.name}`, cx, 268);
      ctx.restore();

      const buttons = this._getPauseButtons();
      buttons.forEach((btn, idx) => {
        const active = this.game.input.isMouseOver(btn) || this.pauseSelection === idx;
        this._renderButton(ctx, btn, btn.label, active, this.activeLevel.band.color);
      });
    }

    _renderLevelCompleteOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      const band = this.activeLevel.band;
      this._renderModalBackdrop(ctx);

      ctx.save();
      ctx.fillStyle = Conduit.Config.COLORS.PANEL_BG;
      ctx.strokeStyle = band.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 230, 150, 460, 460, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = band.color;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LEVEL 0${this.session.levelNumber} CALIBRATED`, cx, 195);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.activeLevel.config.name, cx, 232);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '500 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Final Score: ${this.session.score}`, cx, 290);
      ctx.fillText(`Elapsed Time: ${this.session.elapsedTime.toFixed(1)}s`, cx, 322);
      ctx.fillText(`Baffle Collisions: ${this.session.collisions}`, cx, 354);
      ctx.restore();

      const buttons = this._getCompleteButtons();
      buttons.forEach((btn) => {
        this._renderButton(ctx, btn, btn.label, this.game.input.isMouseOver(btn), band.color);
      });
    }

    _renderGameOverOverlay(ctx) {
      const cx = Conduit.Config.VIEWPORT.WIDTH * 0.5;
      this._renderModalBackdrop(ctx);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = Conduit.Config.COLORS.ACCENT_ROSE;
      ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SIGNAL LOST', cx, 320);

      ctx.fillStyle = Conduit.Config.COLORS.TEXT_SECONDARY;
      ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Press Enter / R to Retry or Esc for Level Select', cx, 365);
      ctx.restore();
    }
  }

  Conduit.GameStateManager = GameStateManager;
})(window);
