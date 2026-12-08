/**
 * Unified Keyboard and Mouse Input Manager mapped to logical canvas coordinates.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  class InputManager {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {number} logicalWidth
     * @param {number} logicalHeight
     */
    constructor(canvas, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;

      this.keysDown = new Set();
      this.keysPressed = new Set();
      this.keysReleased = new Set();

      this.mouse = {
        x: logicalWidth * 0.5,
        y: logicalHeight * 0.5,
        down: false,
        clicked: false,
        released: false,
        rightClicked: false,
        inside: false
      };

      this._bindEvents();
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
          e.preventDefault();
        }
        if (!this.keysDown.has(e.code)) {
          this.keysPressed.add(e.code);
        }
        this.keysDown.add(e.code);
      };

      this._onKeyUp = (e) => {
        this.keysDown.delete(e.code);
        this.keysReleased.add(e.code);
      };

      this._onBlur = () => {
        this.keysDown.clear();
        this.mouse.down = false;
      };

      this._onMouseMove = (e) => {
        this._updateMousePosition(e);
        this.mouse.inside = true;
      };

      this._onMouseDown = (e) => {
        this._updateMousePosition(e);
        this.canvas.focus();
        if (e.button === 0) {
          this.mouse.down = true;
          this.mouse.clicked = true;
        } else if (e.button === 2) {
          this.mouse.rightClicked = true;
        }
      };

      this._onMouseUp = (e) => {
        this._updateMousePosition(e);
        if (e.button === 0) {
          this.mouse.down = false;
          this.mouse.released = true;
        }
      };

      this._onMouseLeave = () => {
        this.mouse.inside = false;
      };

      this._onContextMenu = (e) => {
        e.preventDefault();
      };

      global.addEventListener('keydown', this._onKeyDown);
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);

      this.canvas.addEventListener('mousemove', this._onMouseMove);
      this.canvas.addEventListener('mousedown', this._onMouseDown);
      global.addEventListener('mouseup', this._onMouseUp);
      this.canvas.addEventListener('mouseleave', this._onMouseLeave);
      this.canvas.addEventListener('contextmenu', this._onContextMenu);
    }

    _updateMousePosition(e) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const scaleX = this.logicalWidth / rect.width;
      const scaleY = this.logicalHeight / rect.height;

      this.mouse.x = Math.max(0, Math.min(this.logicalWidth, (e.clientX - rect.left) * scaleX));
      this.mouse.y = Math.max(0, Math.min(this.logicalHeight, (e.clientY - rect.top) * scaleY));
    }

    /** @param {string} code */
    isKeyDown(code) {
      return this.keysDown.has(code);
    }

    /** @param {string} code */
    wasKeyPressed(code) {
      return this.keysPressed.has(code);
    }

    /** @param {string[]} codes */
    wasAnyKeyPressed(codes) {
      return codes.some((code) => this.keysPressed.has(code));
    }

    /**
     * Returns normalized 2D movement vector from WASD / Arrow keys.
     * @param {boolean} [allowArrows=true]
     * @returns {{ x: number, y: number }}
     */
    getMovementVector(allowArrows) {
      const useArrows = allowArrows !== false;
      let x = 0;
      let y = 0;

      if (this.isKeyDown('KeyA') || (useArrows && this.isKeyDown('ArrowLeft'))) x -= 1;
      if (this.isKeyDown('KeyD') || (useArrows && this.isKeyDown('ArrowRight'))) x += 1;
      if (this.isKeyDown('KeyW') || (useArrows && this.isKeyDown('ArrowUp'))) y -= 1;
      if (this.isKeyDown('KeyS') || (useArrows && this.isKeyDown('ArrowDown'))) y += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }

      return { x, y };
    }

    /**
     * Checks if the mouse cursor currently hovers inside a rectangle.
     * @param {{ x: number, y: number, width: number, height: number }} rect
     */
    isMouseOver(rect) {
      return Conduit.Collision.pointInRect(this.mouse.x, this.mouse.y, rect);
    }

    /**
     * Checks if a left mouse click occurred inside a rectangle this frame.
     * @param {{ x: number, y: number, width: number, height: number }} rect
     */
    wasRectClicked(rect) {
      return this.mouse.clicked && this.isMouseOver(rect);
    }

    /** Clears single-frame edge-triggered input flags at the end of a tick. */
    endFrame() {
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.mouse.clicked = false;
      this.mouse.released = false;
      this.mouse.rightClicked = false;
    }

    destroy() {
      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
      global.removeEventListener('blur', this._onBlur);
      this.canvas.removeEventListener('mousemove', this._onMouseMove);
      this.canvas.removeEventListener('mousedown', this._onMouseDown);
      global.removeEventListener('mouseup', this._onMouseUp);
      this.canvas.removeEventListener('mouseleave', this._onMouseLeave);
      this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    }
  }

  Conduit.InputManager = InputManager;
})(window);
