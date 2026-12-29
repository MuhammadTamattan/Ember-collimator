/* ============================================================================
   G1582: EMBER COLLIMATOR — Particle, Ring & Floating Text Effects
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const { rand, TAU } = EC.Math;

  class EffectsSystem {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.ambient = [];
    }

    reset() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.texts.length = 0;
    }

    initAmbient(radius) {
      this.ambient.length = 0;
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * TAU;
        const r = Math.sqrt(Math.random()) * radius * 1.15;
        this.ambient.push({
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          vx: rand(-10, 10),
          vy: rand(-14, -4),
          size: rand(0.9, 2.3),
          alpha: rand(0.16, 0.55),
          phase: Math.random() * TAU,
          warm: Math.random() < 0.72,
        });
      }
    }

    spawnSpark(x, y, vx, vy, color, size, life, drag) {
      if (this.particles.length > 420) return;
      this.particles.push({
        x,
        y,
        vx,
        vy,
        color,
        size,
        life,
        maxLife: life,
        drag: drag === undefined ? 2.4 : drag,
        additive: true,
      });
    }

    spawnBurst(x, y, count, color, speedMin, speedMax, sizeMin, sizeMax, lifeMin, lifeMax) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const s = rand(speedMin, speedMax);
        this.spawnSpark(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          color,
          rand(sizeMin, sizeMax),
          rand(lifeMin, lifeMax),
          rand(2.0, 4.2)
        );
      }
    }

    spawnDirectionalSparks(x, y, dirAngle, spread, count, color, speedMin, speedMax) {
      for (let i = 0; i < count; i++) {
        const a = dirAngle + rand(-spread, spread);
        const s = rand(speedMin, speedMax);
        this.spawnSpark(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          color,
          rand(1.4, 3.2),
          rand(0.16, 0.42),
          3.2
        );
      }
    }

    spawnRing(x, y, startR, endR, color, width, life) {
      this.rings.push({
        x,
        y,
        startR,
        endR,
        color,
        width,
        life,
        maxLife: life,
      });
    }

    spawnText(x, y, text, color, scale) {
      if (this.texts.length > 26) this.texts.shift();
      this.texts.push({
        x,
        y,
        vy: -42,
        text,
        color: color || EC.PALETTE.gold,
        scale: scale || 1,
        life: 0.9,
        maxLife: 0.9,
      });
    }

    update(dt, radius) {
      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
        }
      }

      // Floating callout texts
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        if (t.life <= 0) {
          this.texts.splice(i, 1);
          continue;
        }
        t.y += t.vy * dt;
        t.vy *= Math.exp(-2.8 * dt);
      }

      // Ambient drifting furnace motes
      const lim = radius * 1.15;
      for (let i = 0; i < this.ambient.length; i++) {
        const a = this.ambient[i];
        a.phase += dt * 1.6;
        a.x += (a.vx + Math.sin(a.phase) * 7) * dt;
        a.y += a.vy * dt;
        if (a.y < -lim || Math.hypot(a.x, a.y) > lim * 1.12) {
          const ang = rand(Math.PI * 0.15, Math.PI * 0.85);
          a.x = Math.cos(ang) * radius * rand(0.1, 1.05);
          a.y = lim * rand(0.55, 1.0);
        }
      }
    }
  }

  EC.EffectsSystem = EffectsSystem;
})(window.EmberCollimator);
