/**
 * 2D Geometry & Sprite Collision Utilities.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  const Collision = {
    /**
     * Point inside axis-aligned rectangle.
     * @param {number} px
     * @param {number} py
     * @param {{ x: number, y: number, width: number, height: number }} rect
     */
    pointInRect(px, py, rect) {
      return (
        px >= rect.x &&
        px <= rect.x + rect.width &&
        py >= rect.y &&
        py <= rect.y + rect.height
      );
    },

    /**
     * Point inside circle.
     * @param {number} px
     * @param {number} py
     * @param {{ x: number, y: number, radius: number }} circle
     */
    pointInCircle(px, py, circle) {
      const dx = px - circle.x;
      const dy = py - circle.y;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    },

    /**
     * Axis-aligned bounding box overlap check.
     */
    rectIntersects(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    },

    /**
     * Circle-to-circle overlap check.
     */
    circleIntersects(a, b) {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const radiusSum = a.radius + b.radius;
      return dx * dx + dy * dy <= radiusSum * radiusSum;
    },

    /**
     * Circle-to-AABB overlap check.
     */
    circleRectIntersects(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    },

    /**
     * Clamps a circular sprite inside arena bounds and reports boundary collision.
     * @param {{ x: number, y: number, radius: number }} circle
     * @param {{ x: number, y: number, width: number, height: number }} bounds
     */
    clampCircleToBounds(circle, bounds) {
      let collided = false;
      const minX = bounds.x + circle.radius;
      const maxX = bounds.x + bounds.width - circle.radius;
      const minY = bounds.y + circle.radius;
      const maxY = bounds.y + bounds.height - circle.radius;

      if (circle.x < minX) {
        circle.x = minX;
        collided = true;
      } else if (circle.x > maxX) {
        circle.x = maxX;
        collided = true;
      }

      if (circle.y < minY) {
        circle.y = minY;
        collided = true;
      } else if (circle.y > maxY) {
        circle.y = maxY;
        collided = true;
      }

      return collided;
    },

    /**
     * Resolves overlap between a moving circle sprite and a static AABB obstacle.
     * @returns {boolean} True if a collision occurred and was resolved.
     */
    resolveCircleRect(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
      let dx = circle.x - closestX;
      let dy = circle.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= circle.radius * circle.radius) {
        return false;
      }

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = circle.radius - dist;
        circle.x += (dx / dist) * overlap;
        circle.y += (dy / dist) * overlap;
      } else {
        // Center is inside rect: push out along shallowest axis
        const leftPen = circle.x - rect.x;
        const rightPen = rect.x + rect.width - circle.x;
        const topPen = circle.y - rect.y;
        const bottomPen = rect.y + rect.height - circle.y;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

        if (minPen === leftPen) circle.x = rect.x - circle.radius;
        else if (minPen === rightPen) circle.x = rect.x + rect.width + circle.radius;
        else if (minPen === topPen) circle.y = rect.y - circle.radius;
        else circle.y = rect.y + rect.height + circle.radius;
      }

      return true;
    },

    /**
     * Resolves overlap between a moving circle sprite and a static circle obstacle.
     * @returns {boolean} True if a collision occurred and was resolved.
     */
    resolveCircleCircle(circle, staticCircle) {
      let dx = circle.x - staticCircle.x;
      let dy = circle.y - staticCircle.y;
      const minDist = circle.radius + staticCircle.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) {
        return false;
      }

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = minDist - dist;
        circle.x += (dx / dist) * overlap;
        circle.y += (dy / dist) * overlap;
      } else {
        circle.x = staticCircle.x + minDist;
      }

      return true;
    },

    /**
     * Generic sprite collision check supporting 'circle' and 'rect' shapes.
     */
    checkSpriteCollision(a, b) {
      if (!a.active || !b.active) return false;

      if (a.shape === 'circle' && b.shape === 'circle') {
        return this.circleIntersects(a, b);
      }
      if (a.shape === 'circle' && b.shape === 'rect') {
        return this.circleRectIntersects(a, b);
      }
      if (a.shape === 'rect' && b.shape === 'circle') {
        return this.circleRectIntersects(b, a);
      }
      return this.rectIntersects(a, b);
    }
  };

  Conduit.Collision = Collision;
})(window);
