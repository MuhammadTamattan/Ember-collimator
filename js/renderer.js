/* ============================================================================
   G1582: EMBER COLLIMATOR — Procedural Canvas 2D Renderer
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const { TAU, clamp, lerp } = EC.Math;
  const P = EC.PALETTE;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.centerX = 640;
      this.centerY = 360;
      this.chamberRadius = 320;
      this.environment = EC.BellowsRoomEnvironment ? new EC.BellowsRoomEnvironment() : null;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, Math.floor(rect.width));
      this.height = Math.max(320, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.centerX = this.width * 0.5;
      this.centerY = this.height * 0.5;
      this.chamberRadius = Math.min(this.width, this.height) * 0.5 * EC.CONFIG.chamberRadiusRatio;
      if (this.environment) {
        this.environment.resize(this.width, this.height, this.dpr, this.chamberRadius);
      }
    }

    render(state) {
      const ctx = this.ctx;
      const t = state.time;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Base chamber fill
      this._drawBackground(ctx, t, state.collimator);

      // Apply camera shake and center transform
      const shakeX = state.shakeX || 0;
      const shakeY = state.shakeY || 0;
      ctx.translate(this.centerX + shakeX, this.centerY + shakeY);

      // Optical brass observatory ring & coupled mechanical gear rings
      this._drawChamberRings(ctx, t, state.collimator, state.wave, state.puzzleRings);

      // Ambient soot/ember dust
      this._drawAmbient(ctx, state.effects.ambient, t);

      // Wide diffuse collector cone (fades out as focus tightens)
      this._drawCollectorCone(ctx, state.collimator, t);

      // Ember motes
      this._drawMotes(ctx, state.motes, t);

      // Prism relays
      this._drawPrisms(ctx, state.prisms, t);

      // Active collimated beams + refracted splits
      this._drawBeams(ctx, state.collimator, t);

      // Horizontal glowing orange particle beams
      this._drawHorizontalBeams(ctx, state.horizontalBeams, t);

      // Movable Cinder-Hearth Collimator Gate
      this._drawCinderGate(ctx, state.cinderGate, t);

      // Target Apertures with visible alignment indicators
      this._drawTargetApertures(ctx, state.targetApertures, t);

      // Moving dying charcoal drafts (Level 2+ hazards)
      this._drawCharcoalDrafts(ctx, state.charcoalDrafts, t);

      // Shockwave / Nova rings
      this._drawNovaWave(ctx, state.collimator.novaWave);
      this._drawRings(ctx, state.effects.rings);

      // Enemies
      this._drawEnemies(ctx, state.enemies, t);

      // Central Brass Ember Collimator assembly & diegetic gauges
      this._drawCoreArcs(ctx, state.collimator);
      this._drawCollimatorAssembly(ctx, state.collimator, t);

      // Additive spark particles
      this._drawParticles(ctx, state.effects.particles);

      // Floating callout text
      this._drawTexts(ctx, state.effects.texts);

      // Aim reticle (during active play)
      if (state.mode === EC.GAME_STATES.PLAYING && state.pointerWorld) {
        this._drawReticle(ctx, state.pointerWorld, state.collimator, t);
      }

      ctx.restore();

      // Subtle warm vignette & damage flash overlay
      this._drawVignette(ctx, state.damageFlash, state.collimator.overheated, t);
    }

    _drawBackground(ctx, t, col) {
      const w = this.width;
      const h = this.height;
      const cx = this.centerX;
      const cy = this.centerY;

      // Render the dark atmospheric blacksmith bellows room backdrop
      if (this.environment) {
        this.environment.draw(ctx, t, col);
      } else {
        ctx.fillStyle = '#0c0805';
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle smoky recess disc beneath the collimator optical arena for crisp readability
      const arenaGrad = ctx.createRadialGradient(cx, cy, this.chamberRadius * 0.12, cx, cy, this.chamberRadius * 1.06);
      const glowBoost = 0.06 + col.focus * 0.09 + (col.prismHitActive ? 0.06 : 0);
      arenaGrad.addColorStop(0, `rgba(92, 46, 16, ${0.28 + glowBoost})`);
      arenaGrad.addColorStop(0.68, 'rgba(14, 9, 6, 0.52)');
      arenaGrad.addColorStop(0.95, 'rgba(8, 5, 3, 0.34)');
      arenaGrad.addColorStop(1, 'rgba(8, 5, 3, 0)');
      ctx.fillStyle = arenaGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, this.chamberRadius * 1.06, 0, TAU);
      ctx.fill();

      // Subtle furnace breathing pulse halo at core center
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
      ctx.save();
      ctx.globalAlpha = 0.07 + pulse * 0.03;
      const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, this.chamberRadius * 0.72);
      aura.addColorStop(0, P.amber);
      aura.addColorStop(1, 'transparent');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    _drawChamberRings(ctx, t, col, wave, puzzleRings) {
      const R = this.chamberRadius;

      // Subtle cross-axis optical sightlines
      ctx.save();
      ctx.strokeStyle = 'rgba(201, 138, 59, 0.09)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * EC.CONFIG.apertureRadius * 1.15, Math.sin(a) * EC.CONFIG.apertureRadius * 1.15);
        ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
        ctx.stroke();
      }

      // Concentric calibrated rings (Level 2+ adds multiple rotating puzzle rings)
      const rings = [
        { r: R * 0.36, alpha: 0.14, dash: [6, 10] },
        { r: R * 0.64, alpha: 0.16, dash: [] },
        { r: R * 0.88, alpha: 0.22, dash: [2, 8] },
        { r: R, alpha: 0.34, dash: [] },
      ];
      rings.forEach((ring) => {
        ctx.beginPath();
        ctx.setLineDash(ring.dash);
        ctx.strokeStyle = wave >= 2 ? `rgba(72, 169, 166, ${ring.alpha + 0.08})` : `rgba(218, 157, 72, ${ring.alpha})`;
        ctx.lineWidth = ring.r === R ? 1.8 : 1;
        ctx.arc(0, 0, ring.r, 0, TAU);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Coupled mechanical gear rings with teeth & bridging pinions
      if (puzzleRings && puzzleRings.length > 0) {
        puzzleRings.forEach((ring, idx) => {
          const pr = R * ring.radiusRatio;
          ctx.save();
          ctx.rotate(ring.angle);
          ctx.strokeStyle = wave >= 2
            ? (idx % 2 === 0 ? 'rgba(158, 240, 232, 0.34)' : 'rgba(255, 209, 102, 0.28)')
            : 'rgba(201, 138, 59, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, pr, 0, TAU);
          ctx.stroke();

          // Machined gear teeth around ring perimeter
          const toothLen = 6;
          for (let k = 0; k < ring.teeth; k++) {
            const a = (k / ring.teeth) * TAU;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (pr - 2), Math.sin(a) * (pr - 2));
            ctx.lineTo(Math.cos(a) * (pr + toothLen), Math.sin(a) * (pr + toothLen));
            ctx.stroke();
          }
          ctx.restore();
        });
      }

      // Slowly rotating outer brass vernier ring ticks
      ctx.save();
      ctx.rotate(t * 0.025 + wave * 0.1);
      const tickCount = 72;
      for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * TAU;
        const major = i % 6 === 0;
        const mid = i % 3 === 0;
        const inner = major ? R - 12 : mid ? R - 7 : R - 4;
        ctx.strokeStyle = major
          ? 'rgba(255, 209, 102, 0.42)'
          : mid
            ? 'rgba(201, 138, 59, 0.24)'
            : 'rgba(201, 138, 59, 0.12)';
        ctx.lineWidth = major ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * (R + (major ? 4 : 0)), Math.sin(a) * (R + (major ? 4 : 0)));
        ctx.stroke();
      }
      ctx.restore();

      // Subtle glowing arc highlighting current aim direction on outer ring
      ctx.beginPath();
      const spread = lerp(EC.CONFIG.coneHalfAngle * 0.55, 0.06, col.focus);
      ctx.strokeStyle = col.prismHitActive
        ? 'rgba(158, 240, 232, 0.65)'
        : `rgba(255, 209, 102, ${0.28 + col.focus * 0.45})`;
      ctx.lineWidth = 2.6;
      ctx.arc(0, 0, R + 3, col.angle - spread, col.angle + spread);
      ctx.stroke();

      ctx.restore();
    }

    _drawAmbient(ctx, ambient, t) {
      ctx.save();
      for (let i = 0; i < ambient.length; i++) {
        const a = ambient[i];
        const flicker = 0.65 + 0.35 * Math.sin(t * 2.4 + a.phase);
        ctx.globalAlpha = a.alpha * flicker;
        ctx.fillStyle = a.warm ? '#f7b24b' : '#8d6c53';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCollectorCone(ctx, col, t) {
      const coneStrength = 1 - col.focus * 0.9;
      if (coneStrength <= 0.04) return;

      const range = this.chamberRadius * EC.CONFIG.coneRangeRatio;
      const halfAngle = EC.CONFIG.coneHalfAngle * lerp(1, 0.25, col.focus);

      ctx.save();
      ctx.rotate(col.angle);

      // Soft warm funnel gradient
      const grad = ctx.createRadialGradient(34, 0, 10, 34, 0, range);
      grad.addColorStop(0, `rgba(255, 196, 86, ${0.22 * coneStrength})`);
      grad.addColorStop(0.55, `rgba(220, 118, 28, ${0.09 * coneStrength})`);
      grad.addColorStop(1, 'rgba(200, 90, 23, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, -halfAngle, halfAngle);
      ctx.closePath();
      ctx.fill();

      // Inward sweeping collector arcs (communicate "pull embers inward")
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const phase = ((t * 0.85 + i / 3) % 1);
        const r = lerp(range * 0.92, EC.CONFIG.apertureRadius + 10, phase);
        const alpha = Math.sin(phase * Math.PI) * 0.24 * coneStrength;
        ctx.strokeStyle = `rgba(255, 209, 102, ${alpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, -halfAngle * 0.84, halfAngle * 0.84);
        ctx.stroke();
      }

      // Cone boundary rails
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(255, 198, 92, ${0.26 * coneStrength})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(EC.CONFIG.apertureRadius, -Math.sin(halfAngle) * EC.CONFIG.apertureRadius);
      ctx.lineTo(Math.cos(halfAngle) * range, -Math.sin(halfAngle) * range);
      ctx.moveTo(EC.CONFIG.apertureRadius, Math.sin(halfAngle) * EC.CONFIG.apertureRadius);
      ctx.lineTo(Math.cos(halfAngle) * range, Math.sin(halfAngle) * range);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    }

    _drawMotes(ctx, motes, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const pulse = 0.85 + 0.25 * Math.sin(t * 7 + m.phase);
        const fade = clamp(m.life / 2.2, 0, 1);
        const r = m.radius * pulse;

        const g = ctx.createRadialGradient(m.x, m.y, 0.5, m.x, m.y, r * 3.2);
        if (m.value > 1) {
          g.addColorStop(0, `rgba(255, 248, 225, ${0.95 * fade})`);
          g.addColorStop(0.35, `rgba(255, 209, 102, ${0.75 * fade})`);
          g.addColorStop(1, 'rgba(245, 130, 11, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 232, 168, ${0.9 * fade})`);
          g.addColorStop(0.4, `rgba(245, 158, 11, ${0.55 * fade})`);
          g.addColorStop(1, 'rgba(200, 90, 23, 0)');
        }

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, r * 3.2, 0, TAU);
        ctx.fill();

        // Crisp diamond spark core
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.phase + t * 2.2);
        ctx.fillStyle = `rgba(255, 250, 232, ${fade})`;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.lineTo(r * 0.65, 0);
        ctx.lineTo(0, r * 0.9);
        ctx.lineTo(-r * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawPrisms(ctx, prisms, t) {
      for (let i = 0; i < prisms.length; i++) {
        const p = prisms[i];
        const fade = clamp(p.life / 2.5, 0, 1) * clamp(p.age / 0.45, 0, 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = fade;

        // Aura when energized by beam
        const glowR = p.radius * (2.1 + p.energy * 1.4);
        const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
        aura.addColorStop(0, `rgba(158, 240, 232, ${0.22 + p.energy * 0.55})`);
        aura.addColorStop(0.5, `rgba(72, 169, 166, ${0.12 + p.energy * 0.28})`);
        aura.addColorStop(1, 'rgba(72, 169, 166, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, TAU);
        ctx.fill();

        // Orbiting brass cradle ring
        ctx.strokeStyle = `rgba(201, 138, 59, ${0.4 + p.energy * 0.4})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 7, t * 0.8 + p.spin, t * 0.8 + p.spin + Math.PI * 1.5);
        ctx.stroke();

        // Triangular optical crystal prism
        ctx.rotate(p.spin + t * 0.45);
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU - Math.PI / 2;
          const px = Math.cos(a) * p.radius;
          const py = Math.sin(a) * p.radius;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const cGrad = ctx.createLinearGradient(-p.radius, -p.radius, p.radius, p.radius);
        cGrad.addColorStop(0, p.energy > 0.2 ? '#e0fffb' : '#9ef0e8');
        cGrad.addColorStop(0.5, '#3b8c8a');
        cGrad.addColorStop(1, '#183f3e');
        ctx.fillStyle = cGrad;
        ctx.fill();

        ctx.strokeStyle = p.energy > 0.2 ? P.whiteHot : P.patinaBright;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner refracting core glint
        ctx.fillStyle = `rgba(255, 255, 255, ${0.45 + p.energy * 0.5})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4 + p.energy * 3.5, 0, TAU);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawBeams(ctx, col, t) {
      if (!col.activeBeams || col.activeBeams.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < col.activeBeams.length; i++) {
        const b = col.activeBeams[i];
        const flicker = 0.92 + 0.16 * Math.sin(t * 58 + i * 2.1);
        const w = b.width * flicker;

        // Outer thermal halo
        ctx.strokeStyle = b.refracted
          ? `rgba(72, 224, 210, ${0.3 * b.power})`
          : `rgba(232, 108, 22, ${0.28 * b.power})`;
        ctx.lineWidth = w * 3.1;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Mid incandescent sheath
        ctx.strokeStyle = b.refracted
          ? `rgba(255, 224, 128, ${0.65 * b.power})`
          : `rgba(255, 174, 48, ${0.68 * b.power})`;
        ctx.lineWidth = w * 1.45;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // White-hot collimated center
        ctx.strokeStyle = `rgba(255, 250, 236, ${0.95 * b.power})`;
        ctx.lineWidth = Math.max(2.5, w * 0.48);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Traveling plasma interference wave
        const dx = b.x2 - b.x1;
        const dy = b.y2 - b.y1;
        const len = Math.hypot(dx, dy);
        if (len > 40) {
          const ux = dx / len;
          const uy = dy / len;
          const nx = -uy;
          const ny = ux;
          ctx.strokeStyle = b.refracted
            ? 'rgba(200, 255, 248, 0.55)'
            : 'rgba(255, 238, 178, 0.5)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const steps = Math.min(36, Math.max(12, Math.floor(len / 14)));
          for (let s = 0; s <= steps; s++) {
            const frac = s / steps;
            const d = frac * len;
            const amp = Math.sin(frac * Math.PI) * (w * 0.55) * (1 - col.focus * 0.35);
            const wave = Math.sin(d * 0.08 - t * 34 + i) * amp;
            const px = b.x1 + ux * d + nx * wave;
            const py = b.y1 + uy * d + ny * wave;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Endpoint lens flare
        const endFlare = ctx.createRadialGradient(b.x2, b.y2, 1, b.x2, b.y2, w * 2.2);
        endFlare.addColorStop(0, `rgba(255, 250, 235, ${0.9 * b.power})`);
        endFlare.addColorStop(0.4, b.refracted ? 'rgba(158, 240, 232, 0.5)' : 'rgba(255, 174, 48, 0.5)');
        endFlare.addColorStop(1, 'rgba(255, 120, 20, 0)');
        ctx.fillStyle = endFlare;
        ctx.beginPath();
        ctx.arc(b.x2, b.y2, w * 2.2, 0, TAU);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawHorizontalBeams(ctx, beams, t) {
      if (!beams || beams.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < beams.length; i++) {
        const hb = beams[i];
        if (!hb.active) {
          // Telegraph guide line + directional chevrons
          const prog = 1 - clamp(hb.telegraph / hb.maxTelegraph, 0, 1);
          const pulse = 0.55 + 0.45 * Math.sin(t * 24 + i);
          ctx.strokeStyle = `rgba(255, 136, 36, ${(0.22 + 0.35 * prog) * pulse})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([8, 10]);
          ctx.beginPath();
          ctx.moveTo(hb.startX, hb.y);
          ctx.lineTo(hb.endX, hb.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Directional chevrons showing beam travel direction
          const chevronCount = 4;
          for (let c = 0; c < chevronCount; c++) {
            const frac = ((t * 1.4 + c / chevronCount) % 1);
            const cx = lerp(hb.startX, hb.endX, frac);
            const sz = 7;
            ctx.strokeStyle = `rgba(255, 184, 77, ${(0.35 + 0.5 * prog) * pulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - hb.dir * sz, hb.y - sz * 0.7);
            ctx.lineTo(cx + hb.dir * sz * 0.4, hb.y);
            ctx.lineTo(cx - hb.dir * sz, hb.y + sz * 0.7);
            ctx.stroke();
          }
          continue;
        }

        // Outer glowing orange halo
        ctx.strokeStyle = 'rgba(255, 110, 18, 0.34)';
        ctx.lineWidth = hb.width * 2.8;
        ctx.beginPath();
        ctx.moveTo(hb.tailX, hb.y);
        ctx.lineTo(hb.headX, hb.y);
        ctx.stroke();

        // Mid amber-orange plasma envelope
        ctx.strokeStyle = 'rgba(255, 158, 42, 0.78)';
        ctx.lineWidth = hb.width * 1.35;
        ctx.beginPath();
        ctx.moveTo(hb.tailX, hb.y);
        ctx.lineTo(hb.headX, hb.y);
        ctx.stroke();

        // Incandescent white-gold core
        ctx.strokeStyle = 'rgba(255, 244, 214, 0.96)';
        ctx.lineWidth = Math.max(3, hb.width * 0.45);
        ctx.beginPath();
        ctx.moveTo(hb.tailX, hb.y);
        ctx.lineTo(hb.headX, hb.y);
        ctx.stroke();

        // Directional leading arrowhead flare
        const tipX = hb.headX;
        const flare = ctx.createRadialGradient(tipX, hb.y, 2, tipX, hb.y, hb.width * 2.4);
        flare.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
        flare.addColorStop(0.4, 'rgba(255, 146, 36, 0.65)');
        flare.addColorStop(1, 'rgba(255, 90, 12, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(tipX, hb.y, hb.width * 2.4, 0, TAU);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawCinderGate(ctx, gate, t) {
      if (!gate) return;
      const railH = this.chamberRadius * 0.84;
      const halfGap = gate.gap * 0.5;
      const flash = gate.flash > 0 ? clamp(gate.flash / 0.38, 0, 1) : 0;

      ctx.save();

      // Vertical brass guide rail
      ctx.strokeStyle = 'rgba(201, 138, 59, 0.28)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(gate.x, -railH);
      ctx.lineTo(gate.x, railH);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glowing slit aperture field between jaws
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const slitGlow = ctx.createLinearGradient(gate.x - 16, gate.y, gate.x + 16, gate.y);
      slitGlow.addColorStop(0, 'rgba(255, 140, 26, 0)');
      const slitColor = gate.blocked
        ? `rgba(239, 68, 68, ${0.42 + flash * 0.4})`
        : gate.validPosition
          ? `rgba(158, 240, 232, ${0.42 + flash * 0.5})`
          : `rgba(255, 210, 102, ${0.26 + flash * 0.55})`;
      slitGlow.addColorStop(0.5, slitColor);
      slitGlow.addColorStop(1, 'rgba(255, 140, 26, 0)');
      ctx.fillStyle = slitGlow;
      ctx.fillRect(gate.x - 16, gate.y - halfGap, 32, gate.gap);
      ctx.restore();

      // Upper & lower movable cinder-hearth brass/obsidian jaws
      [-1, 1].forEach((side) => {
        const jy = gate.y + side * halfGap;
        const jawH = 18;
        const jawW = 28;
        ctx.save();
        ctx.translate(gate.x, jy);

        ctx.fillStyle = '#241812';
        ctx.strokeStyle = gate.blocked
          ? P.crimson
          : gate.validPosition
            ? P.patinaBright
            : gate.dragging || flash > 0.1
              ? P.whiteHot
              : P.brass;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-jawW * 0.5, 0);
        ctx.lineTo(jawW * 0.5, 0);
        ctx.lineTo(jawW * 0.35, side * jawH);
        ctx.lineTo(-jawW * 0.35, side * jawH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing inner focusing lens lip
        ctx.strokeStyle = gate.blocked ? P.crimsonBright : gate.validPosition ? P.patinaBright : flash > 0.1 ? P.whiteHot : P.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-jawW * 0.42, 0);
        ctx.lineTo(jawW * 0.42, 0);
        ctx.stroke();

        ctx.restore();
      });

      // Clear status label next to gate
      ctx.font = '700 10px "Consolas", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (gate.blocked) {
        ctx.fillStyle = P.crimsonBright;
        ctx.fillText('INVALID POS', gate.x + 22, gate.y);
      } else if (gate.validPosition) {
        ctx.fillStyle = P.patinaBright;
        ctx.fillText('ALIGNED', gate.x + 22, gate.y);
      } else if (gate.alignedTarget && gate.gap > 56) {
        ctx.fillStyle = P.gold;
        ctx.fillText('NARROW SLIT', gate.x + 22, gate.y);
      }

      void t;
      ctx.restore();
    }

    _drawTargetApertures(ctx, targets, t) {
      if (!targets || targets.length === 0) return;

      for (let i = 0; i < targets.length; i++) {
        const ta = targets[i];
        const align = clamp(ta.alignment, 0, 1);
        const pulse = 0.85 + 0.15 * Math.sin(t * 6 + i);

        ctx.save();
        ctx.translate(ta.x, ta.y);

        // Outer alignment progress ring
        ctx.strokeStyle = 'rgba(201, 138, 59, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ta.radius + 6, 0, TAU);
        ctx.stroke();

        if (align > 0.01) {
          ctx.strokeStyle = align > 0.75 ? P.patinaBright : P.gold;
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, ta.radius + 6, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * align);
          ctx.stroke();
        }

        // Brass & obsidian target housing
        ctx.fillStyle = '#1b1410';
        ctx.strokeStyle = ta.flash > 0 ? P.whiteHot : align > 0.5 ? P.patinaBright : P.brass;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ta.radius, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Horizontal precision alignment slit indicator
        ctx.strokeStyle = ta.flash > 0 ? P.whiteHot : `rgba(158, 240, 232, ${(0.45 + align * 0.55) * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-ta.radius * 0.75, 0);
        ctx.lineTo(ta.radius * 0.75, 0);
        ctx.stroke();

        // Upper & lower slit bracket ticks
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 1.5;
        [-ta.slitHalf, ta.slitHalf].forEach((sy) => {
          ctx.beginPath();
          ctx.moveTo(-8, sy);
          ctx.lineTo(8, sy);
          ctx.stroke();
        });

        ctx.restore();
      }
    }

    _drawCharcoalDrafts(ctx, drafts, t) {
      if (!drafts || drafts.length === 0) return;

      for (let i = 0; i < drafts.length; i++) {
        const d = drafts[i];
        ctx.save();
        ctx.translate(d.x, d.y);

        // Dark smoky wind aura
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, d.radius * 1.8);
        aura.addColorStop(0, 'rgba(38, 28, 24, 0.88)');
        aura.addColorStop(0.55, 'rgba(92, 42, 24, 0.42)');
        aura.addColorStop(1, 'rgba(20, 14, 10, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, d.radius * 1.8, 0, TAU);
        ctx.fill();

        // Visible swirling wind streaks
        ctx.strokeStyle = 'rgba(180, 140, 118, 0.45)';
        ctx.lineWidth = 1.6;
        for (let k = -1; k <= 1; k++) {
          const wy = k * 8;
          ctx.beginPath();
          ctx.moveTo(-d.dir * d.length * 0.65, wy + Math.sin(t * 9 + k) * 4);
          ctx.quadraticCurveTo(0, wy - Math.cos(t * 9 + k) * 6, d.dir * 16, wy);
          ctx.stroke();
        }

        // Dying charcoal core with smoldering crimson-ash rim
        ctx.fillStyle = '#1a120f';
        ctx.strokeStyle = '#c84b28';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, d.radius * 0.65, 0, TAU);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }

    _drawNovaWave(ctx, nova) {
      if (!nova) return;
      const progress = clamp(nova.radius / nova.maxRadius, 0, 1);
      const alpha = 1 - progress;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      ctx.strokeStyle = `rgba(255, 234, 168, ${alpha * 0.9})`;
      ctx.lineWidth = lerp(22, 4, progress);
      ctx.beginPath();
      ctx.arc(0, 0, nova.radius, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = `rgba(158, 240, 232, ${alpha * 0.7})`;
      ctx.lineWidth = lerp(8, 2, progress);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, nova.radius - 14), 0, TAU);
      ctx.stroke();

      ctx.restore();
    }

    _drawRings(ctx, rings) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const t = 1 - r.life / r.maxLife;
        const radius = lerp(r.startR, r.endR, 1 - Math.pow(1 - t, 2.2));
        const alpha = 1 - t;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawEnemies(ctx, enemies, t) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        ctx.save();
        ctx.translate(e.x, e.y);

        // Soft warning/heat aura
        const glowColor = e.typeKey === 'SIPHON'
          ? 'rgba(124, 107, 240, 0.25)'
          : e.typeKey === 'MONOLITH'
            ? 'rgba(239, 68, 68, 0.28)'
            : 'rgba(239, 98, 44, 0.2)';
        const aura = ctx.createRadialGradient(0, 0, e.radius * 0.3, 0, 0, e.radius * 1.9);
        aura.addColorStop(0, e.hitFlash > 0 ? 'rgba(255, 248, 224, 0.65)' : glowColor);
        aura.addColorStop(1, 'transparent');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.9, 0, TAU);
        ctx.fill();

        // Draw body silhouette by type
        ctx.save();
        ctx.rotate(e.spin);

        if (e.typeKey === 'SHARD') {
          this._poly(ctx, 3, e.radius);
          ctx.fillStyle = e.hitFlash > 0 ? P.whiteHot : '#47261d';
          ctx.fill();
          ctx.strokeStyle = e.hitFlash > 0 ? P.gold : '#ff784f';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (e.typeKey === 'SPLITTER') {
          this._poly(ctx, 4, e.radius);
          ctx.fillStyle = e.hitFlash > 0 ? P.whiteHot : '#3c2519';
          ctx.fill();
          ctx.strokeStyle = e.hitFlash > 0 ? P.gold : '#f59e0b';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // Split seam lines
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-e.radius * 0.72, 0);
          ctx.lineTo(e.radius * 0.72, 0);
          ctx.moveTo(0, -e.radius * 0.72);
          ctx.lineTo(0, e.radius * 0.72);
          ctx.stroke();
        } else if (e.typeKey === 'BULWARK') {
          this._poly(ctx, 6, e.radius);
          ctx.fillStyle = e.hitFlash > 0 ? P.whiteHot : '#2a221f';
          ctx.fill();
          ctx.strokeStyle = e.hitFlash > 0 ? P.gold : '#b97a4b';
          ctx.lineWidth = 3.2;
          ctx.stroke();

          this._poly(ctx, 6, e.radius * 0.56);
          ctx.fillStyle = '#5c2418';
          ctx.fill();
          ctx.strokeStyle = '#ff6b4a';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (e.typeKey === 'SIPHON') {
          this._poly(ctx, 5, e.radius, 0.62);
          ctx.fillStyle = e.hitFlash > 0 ? P.whiteHot : '#211b40';
          ctx.fill();
          ctx.strokeStyle = e.hitFlash > 0 ? P.whiteHot : P.siphonBright;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.fillStyle = P.siphon;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius * 0.34, 0, TAU);
          ctx.fill();
        } else if (e.typeKey === 'MONOLITH') {
          // Outer armored octagon
          this._poly(ctx, 8, e.radius);
          ctx.fillStyle = e.hitFlash > 0 ? '#5c2a18' : '#261a16';
          ctx.fill();
          ctx.strokeStyle = '#c85a17';
          ctx.lineWidth = 3.5;
          ctx.stroke();

          // Rotating molten shutter segments
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 4;
          for (let k = 0; k < 4; k++) {
            const sa = (k * Math.PI) / 2 + t * 0.9;
            ctx.beginPath();
            ctx.arc(0, 0, e.radius * 0.72, sa, sa + 0.62);
            ctx.stroke();
          }

          // Pulsing furnace eye core
          const eyeR = e.radius * (0.36 + 0.06 * Math.sin(t * 7));
          const eye = ctx.createRadialGradient(0, 0, 2, 0, 0, eyeR);
          eye.addColorStop(0, P.whiteHot);
          eye.addColorStop(0.5, '#ff5938');
          eye.addColorStop(1, '#7a120a');
          ctx.fillStyle = eye;
          ctx.beginPath();
          ctx.arc(0, 0, eyeR, 0, TAU);
          ctx.fill();
        } else {
          // CINDER drifter
          this._poly(ctx, 5, e.radius, 0.8);
          ctx.fillStyle = e.hitFlash > 0 ? P.whiteHot : '#39221a';
          ctx.fill();
          ctx.strokeStyle = e.hitFlash > 0 ? P.gold : '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#ff6b4a';
          ctx.beginPath();
          ctx.arc(0, 0, e.radius * 0.28, 0, TAU);
          ctx.fill();
        }

        ctx.restore();

        // Compact HP arc for damaged enemies or boss
        if (e.hp < e.maxHp || e.typeKey === 'MONOLITH') {
          const pct = clamp(e.hp / e.maxHp, 0, 1);
          const arcR = e.radius + (e.typeKey === 'MONOLITH' ? 12 : 6);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.lineWidth = e.typeKey === 'MONOLITH' ? 4.5 : 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, arcR, -Math.PI * 0.5, Math.PI * 1.5);
          ctx.stroke();

          ctx.strokeStyle = e.typeKey === 'MONOLITH' ? P.gold : P.crimsonBright;
          ctx.lineWidth = e.typeKey === 'MONOLITH' ? 3.5 : 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, arcR, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * pct);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    _poly(ctx, sides, radius, innerRatio) {
      ctx.beginPath();
      const total = innerRatio ? sides * 2 : sides;
      for (let i = 0; i < total; i++) {
        const r = innerRatio && i % 2 === 1 ? radius * innerRatio : radius;
        const a = (i / total) * TAU - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    _drawCoreArcs(ctx, col) {
      const r = EC.CONFIG.apertureRadius + 16;

      ctx.save();
      ctx.lineCap = 'round';

      // Left diegetic arc: Flux charge
      const fluxPct = clamp(col.flux / EC.CONFIG.fluxMax, 0, 1);
      ctx.strokeStyle = 'rgba(72, 169, 166, 0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI * 0.68, Math.PI * 1.32);
      ctx.stroke();

      if (fluxPct > 0.01) {
        ctx.strokeStyle = fluxPct >= 1 ? P.gold : P.patinaBright;
        ctx.lineWidth = fluxPct >= 1 ? 5 : 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.PI * 1.32 - fluxPct * (Math.PI * 0.64), Math.PI * 1.32);
        ctx.stroke();
      }

      // Right diegetic arc: Thermal Load (Heat)
      const heatPct = clamp(col.heat, 0, 1);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI * 0.32, Math.PI * 0.32);
      ctx.stroke();

      if (heatPct > 0.01) {
        ctx.strokeStyle = col.overheated
          ? '#ff5252'
          : heatPct > EC.CONFIG.perfectVentMin
            ? P.gold
            : P.amber;
        ctx.lineWidth = col.overheated ? 5.2 : 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.PI * 0.32 - heatPct * (Math.PI * 0.64), Math.PI * 0.32);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawCollimatorAssembly(ctx, col, t) {
      const coreR = EC.CONFIG.coreRadius;
      const blink = col.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0;

      ctx.save();
      if (blink) ctx.globalAlpha = 0.55;

      // Furnace plinth shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, coreR + 22, 0, TAU);
      ctx.fill();

      // Machined brass outer cradle ring
      const brassGrad = ctx.createLinearGradient(-coreR - 14, -coreR - 14, coreR + 14, coreR + 14);
      brassGrad.addColorStop(0, '#f3c677');
      brassGrad.addColorStop(0.5, '#9d6224');
      brassGrad.addColorStop(1, '#4a2b0d');
      ctx.strokeStyle = brassGrad;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, coreR + 14, 0, TAU);
      ctx.stroke();

      // Rivets on brass cradle
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.fillStyle = '#ffe2a3';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (coreR + 14), Math.sin(a) * (coreR + 14), 2, 0, TAU);
        ctx.fill();
      }

      // Glowing molten ember core inside
      const pulse = 1 + 0.06 * Math.sin(t * (col.overheated ? 18 : 5.2));
      const coreGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, coreR * pulse * 1.15);
      if (col.overheated) {
        coreGrad.addColorStop(0, '#fff0f0');
        coreGrad.addColorStop(0.45, '#ff4d4d');
        coreGrad.addColorStop(1, '#520a0a');
      } else if (col.ventFlash > 0) {
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, P.patinaBright);
        coreGrad.addColorStop(1, P.copper);
      } else {
        coreGrad.addColorStop(0, P.whiteHot);
        coreGrad.addColorStop(0.42, col.focus > 0.5 ? P.gold : P.amber);
        coreGrad.addColorStop(0.82, P.copper);
        coreGrad.addColorStop(1, '#3b1506');
      }
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.94, 0, TAU);
      ctx.fill();

      // Subtle inner iris rings
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * (0.58 - col.focus * 0.16), 0, TAU);
      ctx.stroke();

      // Rotatable twin focusing lens aperture jaws
      ctx.save();
      ctx.rotate(col.angle);
      ctx.translate(-col.recoil, 0);

      const jawSpread = lerp(29, 10, col.focus); // closes tightly when collimating!
      const jawX = coreR + 12;

      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.scale(1, side);

        // Brass focusing arm
        ctx.fillStyle = '#332011';
        ctx.strokeStyle = col.focus > 0.4 ? P.gold : P.brass;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(coreR - 6, jawSpread * 0.72);
        ctx.lineTo(jawX + 18, jawSpread * 0.55 + 4);
        ctx.lineTo(jawX + 26, jawSpread * 0.25 + 11);
        ctx.lineTo(jawX - 4, jawSpread * 0.95 + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing optical glass edge inside blade
        ctx.strokeStyle = col.prismHitActive
          ? P.patinaBright
          : col.focus > 0.35
            ? P.whiteHot
            : 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(jawX - 2, jawSpread * 0.72);
        ctx.lineTo(jawX + 21, jawSpread * 0.3 + 8);
        ctx.stroke();

        ctx.restore();
      });

      // Tiny muzzle ignition glint
      if (col.focus > 0.12) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const muzzleX = jawX + 22;
        const flareR = 14 + col.focus * 22;
        const mf = ctx.createRadialGradient(muzzleX, 0, 1, muzzleX, 0, flareR);
        mf.addColorStop(0, P.whiteHot);
        mf.addColorStop(0.45, col.prismHitActive ? P.patinaBright : P.amber);
        mf.addColorStop(1, 'transparent');
        ctx.fillStyle = mf;
        ctx.beginPath();
        ctx.arc(muzzleX, 0, flareR, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      if (particles.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.4 + 0.6 * alpha)), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawTexts(ctx, texts) {
      if (texts.length === 0) return;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < texts.length; i++) {
        const tx = texts[i];
        const alpha = clamp((tx.life / tx.maxLife) * 1.4, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${Math.round(14 * tx.scale)}px "Segoe UI", "Trebuchet MS", sans-serif`;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(tx.text, tx.x + 1, tx.y + 1.5);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, tx.x, tx.y);
      }
      ctx.restore();
    }

    _drawReticle(ctx, ptr, col, t) {
      const r = lerp(16, 9, col.focus);
      ctx.save();
      ctx.translate(ptr.x, ptr.y);
      ctx.strokeStyle = col.overheated
        ? 'rgba(239, 68, 68, 0.85)'
        : col.prismHitActive
          ? 'rgba(158, 240, 232, 0.9)'
          : 'rgba(255, 209, 102, 0.8)';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();

      ctx.rotate(t * (col.focus > 0.3 ? 2.4 : 0.6));
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
        ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6));
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawVignette(ctx, damageFlash, overheated, t) {
      const w = this.width;
      const h = this.height;
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.32,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.44)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      if (damageFlash > 0.01) {
        ctx.fillStyle = `rgba(239, 68, 68, ${damageFlash * 0.36})`;
        ctx.fillRect(0, 0, w, h);
      } else if (overheated) {
        const pulse = 0.04 + 0.04 * Math.sin(t * 14);
        ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }

  EC.Renderer = Renderer;
})(window.EmberCollimator);
