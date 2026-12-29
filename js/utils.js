/* ============================================================================
   G1582: EMBER COLLIMATOR — Math & Geometry Utilities
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const TAU = Math.PI * 2;

  EC.Math = {
    TAU,

    clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    rand(min, max) {
      return min + Math.random() * (max - min);
    },

    randInt(min, max) {
      return Math.floor(min + Math.random() * (max - min + 1));
    },

    wrapAngle(angle) {
      let a = angle % TAU;
      if (a > Math.PI) a -= TAU;
      if (a < -Math.PI) a += TAU;
      return a;
    },

    angleDiff(from, to) {
      return EC.Math.wrapAngle(to - from);
    },

    damp(current, target, lambda, dt) {
      return EC.Math.lerp(current, target, 1 - Math.exp(-lambda * dt));
    },

    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },

    /**
     * Shortest distance from point (px, py) to segment (x1, y1)-(x2, y2).
     * Returns { dist, t, cx, cy } where cx,cy is closest point on segment.
     */
    pointToSegment(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-6) {
        t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
      }
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      return {
        dist: Math.hypot(px - cx, py - cy),
        t,
        cx,
        cy,
      };
    },

    formatNumber(n) {
      return Math.floor(n).toLocaleString('en-US');
    },

    pad2(n) {
      return n < 10 ? '0' + n : String(n);
    },
  };
})(window.EmberCollimator);
