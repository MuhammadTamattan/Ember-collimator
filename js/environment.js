/* ============================================================================
   G1582: EMBER COLLIMATOR — Blacksmith Bellows Room Environment
   Polished 2D atmospheric backdrop: carved stone masonry, vaulted furnace,
   glowing charcoal bed, articulated leather bellows, riveted metal platforms,
   pipes, gauges, hanging chains, volumetric heat glow & rising ember drift.
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const { TAU, clamp, lerp } = EC.Math;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class BellowsRoomEnvironment {
    constructor() {
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.cx = 640;
      this.cy = 360;
      this.chamberRadius = 320;

      // Offscreen cache for static masonry, girders, platforms, hood & props
      this.staticCanvas = null;
      this.staticCtx = null;

      // Deterministic animated data generated on resize
      this.coals = [];
      this.chains = [];
      this.sconces = [];
      this.steamPuffs = [];
      this.hearthSparks = [];
      this.pipes = [];
      this.gauge = null;
      this.bellowsLeft = null;
      this.bellowsRight = null;
      this.furnace = null;
      this.lastTime = null;
      this.lastVentFlash = 0;
    }

    resize(width, height, dpr, chamberRadius) {
      this.width = width;
      this.height = height;
      this.dpr = Math.min(dpr || 1, 2);
      this.cx = width * 0.5;
      this.cy = height * 0.5;
      this.chamberRadius = chamberRadius;

      this._computeLayout();
      this._generateCoals();
      this._generateChains();
      this._generateHearthSparks();
      this._rebuildStaticCache();
    }

    _computeLayout() {
      const w = this.width;
      const h = this.height;
      const cx = this.cx;
      const deckY = Math.round(h * 0.875);
      const upperPlatY = Math.round(h * 0.36);
      const platDepth = clamp(w * 0.145, 110, 220);

      // Central rear furnace hearth tucked behind bottom of chamber
      const fW = clamp(w * 0.34, 280, 480);
      const fH = clamp(h * 0.34, 180, 280);
      this.furnace = {
        x: cx,
        topY: h - fH - Math.round(h * 0.03),
        baseY: deckY + 8,
        w: fW,
        h: fH,
        archR: fW * 0.36,
        mouthY: h - Math.round(h * 0.14),
      };

      // Twin leather bellows in the lower-left and lower-right bays
      const bScale = clamp(Math.min(w / 1280, h / 720), 0.58, 1.18);
      const bLen = 190 * bScale;
      const bGap = clamp(w * 0.19, 130, 250);
      const bY = deckY - 62 * bScale;

      this.bellowsLeft = {
        pivotX: Math.max(bLen + 44 * bScale, cx - bGap - 38 * bScale),
        pivotY: bY + 26 * bScale,
        dir: -1, // back paddle extends left, copper nozzle points right toward furnace
        length: bLen,
        scale: bScale,
        nozzleX: Math.max(bLen + 44 * bScale, cx - bGap - 38 * bScale) + 34 * bScale,
        nozzleY: bY + 26 * bScale,
      };

      this.bellowsRight = {
        pivotX: Math.min(w - bLen - 44 * bScale, cx + bGap + 38 * bScale),
        pivotY: bY + 26 * bScale,
        dir: 1, // back paddle extends right, copper nozzle points left toward furnace
        length: bLen,
        scale: bScale,
        nozzleX: Math.min(w - bLen - 44 * bScale, cx + bGap + 38 * bScale) - 34 * bScale,
        nozzleY: bY + 26 * bScale,
      };

      this.deckY = deckY;
      this.upperPlatY = upperPlatY;
      this.platDepth = platDepth;

      // Wall lanterns / sconces flanking upper masonry arches
      this.sconces = [
        { x: Math.round(w * 0.145), y: Math.round(h * 0.23), seed: 1.3 },
        { x: Math.round(w * 0.855), y: Math.round(h * 0.23), seed: 4.1 },
        { x: Math.round(w * 0.265), y: Math.round(h * 0.56), seed: 2.7 },
        { x: Math.round(w * 0.735), y: Math.round(h * 0.56), seed: 6.2 },
      ];

      // Pressure gauge on right upper industrial manifold
      this.gauge = {
        x: Math.round(w - Math.max(58, platDepth * 0.42)),
        y: Math.round(upperPlatY - 46),
        r: clamp(22 * bScale, 16, 26),
      };

      // Steam relief vents
      this.steamVents = [
        { x: Math.round(platDepth * 0.62), y: upperPlatY - 30, dir: 1 },
        { x: Math.round(w - platDepth * 0.62), y: upperPlatY - 30, dir: -1 },
      ];
    }

    _generateCoals() {
      const rng = mulberry32(15824);
      const w = this.width;
      const h = this.height;
      const cx = this.cx;
      const f = this.furnace;
      this.coals = [];

      // Main glowing charcoal pile inside the central furnace mouth + spilling along bottom hearth trough
      const count = Math.floor(clamp(w / 10, 88, 160));
      for (let i = 0; i < count; i++) {
        const central = i < count * 0.62;
        const spreadX = central ? f.w * 0.46 : w * 0.49;
        const nx = (rng() * 2 - 1);
        const x = cx + nx * spreadX;
        const mound = central
          ? (1 - nx * nx) * (28 + rng() * 18)
          : Math.max(0, (1 - Math.abs(nx)) * 18);
        const baseY = central ? f.baseY - 12 : h - 18;
        const y = baseY - mound + rng() * 22;
        const rx = 10 + rng() * 18;
        const ry = 6 + rng() * 10;
        const verts = 5 + Math.floor(rng() * 3);
        const pts = [];
        for (let v = 0; v < verts; v++) {
          const a = (v / verts) * TAU + (rng() - 0.5) * 0.35;
          const rScale = 0.72 + rng() * 0.44;
          pts.push({ x: Math.cos(a) * rx * rScale, y: Math.sin(a) * ry * rScale });
        }
        const heatBias = central ? 0.55 + (1 - Math.abs(nx)) * 0.45 : 0.25 + (1 - Math.abs(nx)) * 0.5;
        this.coals.push({
          x,
          y,
          pts,
          heat: clamp(heatBias * (0.65 + rng() * 0.55), 0.15, 1),
          phase: rng() * TAU,
          freq: 1.1 + rng() * 2.4,
          crackAngle: rng() * Math.PI,
          size: rx,
        });
      }

      // Sort back-to-front by Y for natural mound layering
      this.coals.sort((a, b) => a.y - b.y);
    }

    _generateChains() {
      const rng = mulberry32(99158);
      const w = this.width;
      const h = this.height;
      const spots = [0.095, 0.215, 0.33, 0.67, 0.785, 0.905];
      this.chains = spots.map((fx, i) => ({
        x: Math.round(w * fx),
        length: Math.round(h * (0.16 + rng() * 0.24)),
        linkH: 13 + (i % 2) * 3,
        phase: rng() * TAU,
        swayAmp: 0.018 + rng() * 0.022,
        speed: 0.65 + rng() * 0.55,
        hasHook: i === 1 || i === 4 || rng() > 0.45,
      }));
    }

    _generateHearthSparks() {
      const rng = mulberry32(77421);
      this.hearthSparks = [];
      for (let i = 0; i < 46; i++) {
        this.hearthSparks.push(this._makeHearthSpark(rng, true));
      }
    }

    _makeHearthSpark(rng, randomY) {
      const r = rng || Math.random;
      const f = this.furnace;
      return {
        x: f.x + (r() * 2 - 1) * (this.width * 0.42),
        y: randomY ? r() * this.height : this.deckY - r() * 24,
        vx: (r() - 0.5) * 28,
        vy: -(24 + r() * 68),
        size: 1.0 + r() * 2.2,
        alpha: 0.28 + r() * 0.62,
        phase: r() * TAU,
        life: 1.5 + r() * 4.5,
      };
    }

    _rebuildStaticCache() {
      if (typeof document === 'undefined' || !document.createElement) {
        this.staticCanvas = null;
        this.staticCtx = null;
        return;
      }
      const c = document.createElement('canvas');
      if (!c || typeof c.getContext !== 'function') {
        this.staticCanvas = null;
        this.staticCtx = null;
        return;
      }
      c.width = Math.max(1, Math.floor(this.width * this.dpr));
      c.height = Math.max(1, Math.floor(this.height * this.dpr));
      const ctx = c.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.staticCanvas = c;
      this.staticCtx = ctx;

      const rng = mulberry32(1582);

      this._drawStoneWalls(ctx, rng);
      this._drawVaultArches(ctx, rng);
      this._drawOverheadHood(ctx, rng);
      this._drawFurnaceMasonry(ctx, rng);
      this._drawWallPipesAndRacks(ctx, rng);
      this._drawMetalPlatforms(ctx, rng);
      this._drawForegroundProps(ctx);
      this._drawStructuralGirders(ctx);
    }

    _drawStoneWalls(ctx, rng) {
      const w = this.width;
      const h = this.height;

      // Deep dark mortar base
      const wallGrad = ctx.createRadialGradient(
        this.cx,
        h * 0.62,
        Math.min(w, h) * 0.08,
        this.cx,
        h * 0.5,
        Math.max(w, h) * 0.78
      );
      wallGrad.addColorStop(0, '#2a1a12');
      wallGrad.addColorStop(0.42, '#18120e');
      wallGrad.addColorStop(0.78, '#0e0b09');
      wallGrad.addColorStop(1, '#070504');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h);

      // Staggered ashlar basalt stone courses
      const rowH = clamp(Math.round(h / 18), 32, 48);
      const rows = Math.ceil(h / rowH) + 1;

      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * (rowH * 0.95);
        let x = -offset - 20;

        while (x < w + 20) {
          const bw = Math.round(rowH * (1.45 + rng() * 0.95));
          const gap = 2.6;
          const bx = x + gap * 0.5;
          const by = y + gap * 0.5;
          const rw = bw - gap;
          const rh = rowH - gap;

          // Distance from lower furnace light source modulates stone warmth
          const scx = bx + rw * 0.5;
          const scy = by + rh * 0.5;
          const dFurn = Math.hypot((scx - this.cx) / (w * 0.55), (scy - h * 0.68) / (h * 0.68));
          const warmth = clamp(1 - dFurn, 0, 1);

          const baseV = 18 + Math.floor(rng() * 14);
          const red = Math.floor(baseV + warmth * 26 + rng() * 6);
          const grn = Math.floor(baseV * 0.92 + warmth * 12 + rng() * 4);
          const blu = Math.floor(baseV * 0.85 + warmth * 4 + rng() * 3);

          // Main block fill with subtle top-to-bottom shading
          const bg = ctx.createLinearGradient(bx, by, bx, by + rh);
          bg.addColorStop(0, `rgb(${red + 7}, ${grn + 5}, ${blu + 4})`);
          bg.addColorStop(0.5, `rgb(${red}, ${grn}, ${blu})`);
          bg.addColorStop(1, `rgb(${Math.max(6, red - 8)}, ${Math.max(5, grn - 7)}, ${Math.max(4, blu - 6)})`);

          ctx.fillStyle = bg;
          this._roundedRect(ctx, bx, by, rw, rh, 3.5);
          ctx.fill();

          // Warm inner chisel bevel highlight on edge facing the furnace
          ctx.strokeStyle = `rgba(255, 168, 92, ${0.03 + warmth * 0.08})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx + 3, by + rh - 2);
          ctx.lineTo(bx + 3, by + 3);
          ctx.lineTo(bx + rw - 3, by + 3);
          ctx.stroke();

          // Dark recessed shadow lip along bottom edge
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx + 3, by + rh - 1.5);
          ctx.lineTo(bx + rw - 2, by + rh - 1.5);
          ctx.stroke();

          // Surface pitting speckles for hand-crafted stone texture
          const pits = 2 + Math.floor(rng() * 3);
          for (let p = 0; p < pits; p++) {
            const px = bx + 4 + rng() * (rw - 8);
            const py = by + 4 + rng() * (rh - 8);
            ctx.fillStyle = rng() < 0.65 ? 'rgba(0,0,0,0.28)' : 'rgba(255,210,165,0.06)';
            ctx.fillRect(px, py, 1.5 + rng() * 2, 1.5);
          }

          // Occasional subtle fracture crack
          if (rng() < 0.14) {
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
            ctx.lineWidth = 1;
            const cx1 = bx + rw * (0.25 + rng() * 0.5);
            const cy1 = by + 2;
            ctx.beginPath();
            ctx.moveTo(cx1, cy1);
            ctx.lineTo(cx1 + (rng() - 0.5) * 14, cy1 + rh * 0.45);
            ctx.lineTo(cx1 + (rng() - 0.5) * 18, cy1 + rh * (0.72 + rng() * 0.2));
            ctx.stroke();
          }

          x += bw;
        }
      }

      // Soft vertical soot streaks descending from the ceiling rafters
      for (let i = 0; i < 16; i++) {
        const sx = rng() * w;
        const sw = 28 + rng() * 80;
        const sh = h * (0.25 + rng() * 0.45);
        const sg = ctx.createLinearGradient(sx, 0, sx, sh);
        sg.addColorStop(0, `rgba(4, 3, 2, ${0.42 + rng() * 0.3})`);
        sg.addColorStop(1, 'rgba(4, 3, 2, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx - sw * 0.5, 0, sw, sh);
      }
    }

    _drawVaultArches(ctx) {
      const w = this.width;
      const h = this.height;
      const pillars = [
        { x: w * 0.145, width: clamp(w * 0.048, 38, 66) },
        { x: w * 0.855, width: clamp(w * 0.048, 38, 66) },
      ];

      // Deep dark ceiling arch shadows framing upper corners
      ctx.save();
      ctx.fillStyle = 'rgba(5, 4, 3, 0.58)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.22);
      ctx.quadraticCurveTo(w * 0.5, -h * 0.06, 0, h * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Buttress stone columns with corbel caps
      pillars.forEach((p, idx) => {
        const px = p.x - p.width * 0.5;
        const facingRight = idx === 0;
        const grad = ctx.createLinearGradient(px, 0, px + p.width, 0);
        if (facingRight) {
          grad.addColorStop(0, '#0d0a08');
          grad.addColorStop(0.55, '#1e1713');
          grad.addColorStop(0.88, '#32231b');
          grad.addColorStop(1, '#4b3120');
        } else {
          grad.addColorStop(0, '#4b3120');
          grad.addColorStop(0.12, '#32231b');
          grad.addColorStop(0.45, '#1e1713');
          grad.addColorStop(1, '#0d0a08');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(px, 0, p.width, this.deckY + 8);

        // Horizontal carved stone block seams on buttresses
        const step = 46;
        for (let sy = step; sy < this.deckY; sy += step) {
          ctx.strokeStyle = 'rgba(0,0,0,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, sy);
          ctx.lineTo(px + p.width, sy);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,190,115,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + 2, sy + 2);
          ctx.lineTo(px + p.width - 2, sy + 2);
          ctx.stroke();
        }

        // Corbel capital near top
        ctx.fillStyle = '#241b16';
        ctx.strokeStyle = 'rgba(255, 180, 100, 0.14)';
        ctx.lineWidth = 1.5;
        this._roundedRect(ctx, px - 8, h * 0.11, p.width + 16, 18, 2);
        ctx.fill();
        ctx.stroke();

        this._roundedRect(ctx, px - 14, h * 0.085, p.width + 28, 16, 2);
        ctx.fill();
        ctx.stroke();
      });

      // Side arched recesses behind bellows
      const drawAlcoveArch = (ax, ay, ar) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(ax, ay, ar, Math.PI, 0, false);
        ctx.stroke();

        ctx.strokeStyle = '#33241c';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(ax, ay, ar, Math.PI, 0, false);
        ctx.stroke();

        // Subtle keystone rim light
        ctx.strokeStyle = 'rgba(255, 166, 86, 0.15)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax, ay, ar - 5, Math.PI * 1.12, -Math.PI * 0.12, false);
        ctx.stroke();
        ctx.restore();
      };

      drawAlcoveArch(w * 0.045, this.deckY - 125, clamp(w * 0.11, 90, 145));
      drawAlcoveArch(w * 0.955, this.deckY - 125, clamp(w * 0.11, 90, 145));
    }

    _drawOverheadHood(ctx) {
      const cx = this.cx;
      const topW = clamp(this.width * 0.24, 190, 320);
      const botW = clamp(this.width * 0.44, 340, 580);
      const hoodBot = Math.round(this.height * 0.21);

      ctx.save();
      const grad = ctx.createLinearGradient(cx - botW * 0.5, 0, cx + botW * 0.5, hoodBot);
      grad.addColorStop(0, '#0f0c0a');
      grad.addColorStop(0.5, '#1d1714');
      grad.addColorStop(1, '#0b0806');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - topW * 0.5, 0);
      ctx.lineTo(cx + topW * 0.5, 0);
      ctx.lineTo(cx + botW * 0.5, hoodBot);
      ctx.lineTo(cx - botW * 0.5, hoodBot);
      ctx.closePath();
      ctx.fill();

      // Vertical riveted panel seams
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        const t = i / 2.6;
        ctx.beginPath();
        ctx.moveTo(cx + t * topW * 0.5, 0);
        ctx.lineTo(cx + t * botW * 0.5, hoodBot);
        ctx.stroke();
      }

      // Bottom warm fire-lit flanged lip of chimney hood
      const lipGrad = ctx.createLinearGradient(cx, hoodBot - 10, cx, hoodBot + 6);
      lipGrad.addColorStop(0, '#2c221d');
      lipGrad.addColorStop(0.65, '#4b301f');
      lipGrad.addColorStop(1, '#120d0a');
      ctx.fillStyle = lipGrad;
      ctx.fillRect(cx - botW * 0.5 - 8, hoodBot - 8, botW + 16, 14);

      // Rivets along hood fascia
      const rivetCount = 18;
      for (let i = 0; i <= rivetCount; i++) {
        const rx = cx - botW * 0.5 + (i / rivetCount) * botW;
        ctx.fillStyle = '#090705';
        ctx.beginPath();
        ctx.arc(rx, hoodBot - 1, 2.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 194, 118, 0.28)';
        ctx.beginPath();
        ctx.arc(rx - 0.5, hoodBot - 1.6, 1.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFurnaceMasonry(ctx) {
      const f = this.furnace;
      const w = this.width;
      const cx = f.x;

      ctx.save();
      // Heavy outer furnace masonry frame
      const fw = f.w + 48;
      const fg = ctx.createLinearGradient(cx - fw * 0.5, f.topY, cx + fw * 0.5, f.baseY);
      fg.addColorStop(0, '#17110d');
      fg.addColorStop(0.5, '#2b1c14');
      fg.addColorStop(1, '#140e0a');
      ctx.fillStyle = fg;
      this._roundedRect(ctx, cx - fw * 0.5, f.topY, fw, f.baseY - f.topY + 12, 18);
      ctx.fill();

      // Iron reinforcing bands strapping the furnace casing
      ctx.fillStyle = '#1b1614';
      ctx.strokeStyle = 'rgba(255, 174, 92, 0.16)';
      ctx.lineWidth = 1;
      [f.topY + 18, f.topY + 58].forEach((by) => {
        ctx.fillRect(cx - fw * 0.5 - 6, by, fw + 12, 11);
        ctx.strokeRect(cx - fw * 0.5 - 6, by, fw + 12, 11);
        for (let rx = cx - fw * 0.5 + 14; rx < cx + fw * 0.5 - 10; rx += 32) {
          ctx.fillStyle = 'rgba(255, 192, 120, 0.25)';
          ctx.beginPath();
          ctx.arc(rx, by + 5.5, 1.8, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#1b1614';
      });

      // Recessed dark furnace arch cavity
      const archR = f.archR;
      const archY = f.baseY - 46;
      const cavGrad = ctx.createRadialGradient(cx, f.baseY - 20, 12, cx, archY, archR * 1.15);
      cavGrad.addColorStop(0, '#5a1606');
      cavGrad.addColorStop(0.55, '#220904');
      cavGrad.addColorStop(1, '#090402');
      ctx.fillStyle = cavGrad;
      ctx.beginPath();
      ctx.arc(cx, archY, archR, Math.PI, 0, false);
      ctx.lineTo(cx + archR, f.baseY + 8);
      ctx.lineTo(cx - archR, f.baseY + 8);
      ctx.closePath();
      ctx.fill();

      // Voussoir keystone ring around furnace mouth
      const stones = 11;
      for (let i = 0; i < stones; i++) {
        const a1 = Math.PI + (i / stones) * Math.PI;
        const a2 = Math.PI + ((i + 1) / stones) * Math.PI;
        ctx.fillStyle = i === 5 ? '#472c1d' : i % 2 === 0 ? '#362319' : '#291b14';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, archY, archR + 24, a1 + 0.02, a2 - 0.02, false);
        ctx.arc(cx, archY, archR + 1, a2 - 0.02, a1 + 0.02, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Subtle hot rim on inner lip
        ctx.strokeStyle = 'rgba(255, 138, 48, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, archY, archR + 1.5, a1 + 0.03, a2 - 0.03, false);
        ctx.stroke();
      }

      // Cast-iron hearth trough base spanning bottom edge
      const hearthGrad = ctx.createLinearGradient(0, f.baseY - 4, 0, this.height);
      hearthGrad.addColorStop(0, '#2c1e16');
      hearthGrad.addColorStop(0.25, '#18110d');
      hearthGrad.addColorStop(1, '#090604');
      ctx.fillStyle = hearthGrad;
      ctx.fillRect(0, f.baseY - 4, w, this.height - f.baseY + 4);

      ctx.restore();
    }

    _drawWallPipesAndRacks(ctx) {
      const w = this.width;
      const h = this.height;
      const upperY = this.upperPlatY;

      const drawPipe = (x1, y1, x2, y2, radius, brass) => {
        ctx.save();
        const horiz = Math.abs(x2 - x1) > Math.abs(y2 - y1);
        const g = horiz
          ? ctx.createLinearGradient(0, y1 - radius, 0, y1 + radius)
          : ctx.createLinearGradient(x1 - radius, 0, x1 + radius, 0);
        if (brass) {
          g.addColorStop(0, '#3a2510');
          g.addColorStop(0.32, '#a87433');
          g.addColorStop(0.55, '#6b471c');
          g.addColorStop(1, '#1d1208');
        } else {
          g.addColorStop(0, '#111010');
          g.addColorStop(0.35, '#463b36');
          g.addColorStop(0.65, '#221c19');
          g.addColorStop(1, '#090808');
        }
        ctx.strokeStyle = g;
        ctx.lineWidth = radius * 2;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Subtle rim shine
        ctx.strokeStyle = brass ? 'rgba(255, 224, 150, 0.25)' : 'rgba(255, 190, 128, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1 + (horiz ? 0 : -radius * 0.35), y1 + (horiz ? -radius * 0.35 : 0));
        ctx.lineTo(x2 + (horiz ? 0 : -radius * 0.35), y2 + (horiz ? -radius * 0.35 : 0));
        ctx.stroke();
        ctx.restore();
      };

      const drawFlange = (x, y, horiz, r) => {
        ctx.fillStyle = '#2d2520';
        ctx.strokeStyle = 'rgba(255, 185, 110, 0.2)';
        ctx.lineWidth = 1;
        if (horiz) {
          ctx.fillRect(x - 4, y - r - 4, 8, (r + 4) * 2);
          ctx.strokeRect(x - 4, y - r - 4, 8, (r + 4) * 2);
        } else {
          ctx.fillRect(x - r - 4, y - 4, (r + 4) * 2, 8);
          ctx.strokeRect(x - r - 4, y - 4, (r + 4) * 2, 8);
        }
      };

      // Left-side heavy exhaust & brass steam pipes
      const lx = Math.round(this.platDepth * 0.56);
      drawPipe(lx, 0, lx, this.deckY, 11, false);
      drawFlange(lx, h * 0.16, false, 11);
      drawFlange(lx, upperY + 46, false, 11);
      drawFlange(lx, this.deckY - 90, false, 11);

      drawPipe(lx + 24, 0, lx + 24, upperY - 26, 6, true);
      drawPipe(0, upperY - 26, lx + 30, upperY - 26, 6, true);
      drawFlange(lx + 24, h * 0.12, false, 6);

      // Right-side manifold & brass gauge feed
      const rx = Math.round(w - this.platDepth * 0.56);
      drawPipe(rx, 0, rx, this.deckY, 11, false);
      drawFlange(rx, h * 0.16, false, 11);
      drawFlange(rx, upperY + 46, false, 11);
      drawFlange(rx, this.deckY - 90, false, 11);

      drawPipe(rx - 24, 0, rx - 24, upperY - 26, 6, true);
      drawPipe(rx - 30, upperY - 26, w, upperY - 26, 6, true);

      // Valve wheel on left pipe
      const vwX = lx + 24;
      const vwY = upperY - 26;
      ctx.save();
      ctx.strokeStyle = '#993224';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(vwX, vwY, 13, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(vwX, vwY);
        ctx.lineTo(vwX + Math.cos(a) * 12, vwY + Math.sin(a) * 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#c98a3b';
      ctx.beginPath();
      ctx.arc(vwX, vwY, 3.5, 0, TAU);
      ctx.fill();
      ctx.restore();

      // Blacksmith hanging tool rack on left upper wall
      const rackX = Math.round(this.platDepth * 0.18);
      const rackY = Math.round(upperY - 96);
      const rackW = clamp(this.platDepth * 0.68, 70, 110);
      ctx.save();
      ctx.fillStyle = '#1b1411';
      ctx.strokeStyle = '#4c3422';
      ctx.lineWidth = 1.5;
      ctx.fillRect(rackX, rackY, rackW, 7);
      ctx.strokeRect(rackX, rackY, rackW, 7);

      // Tongs, cross-peen hammer, fuller, poker silhouettes
      const tools = [0.16, 0.4, 0.66, 0.86];
      tools.forEach((tf, idx) => {
        const tx = rackX + rackW * tf;
        ctx.strokeStyle = '#2d2521';
        ctx.fillStyle = '#2d2521';
        if (idx === 0) {
          // Tongs
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx - 3, rackY + 6);
          ctx.lineTo(tx - 1, rackY + 48);
          ctx.moveTo(tx + 3, rackY + 6);
          ctx.lineTo(tx + 1, rackY + 48);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tx, rackY + 12, 4, 0, TAU);
          ctx.stroke();
        } else if (idx === 1) {
          // Heavy forge hammer
          ctx.fillRect(tx - 2, rackY + 6, 4, 34);
          ctx.fillStyle = '#463830';
          ctx.fillRect(tx - 10, rackY + 34, 20, 10);
        } else if (idx === 2) {
          // Chisel / fuller
          ctx.fillRect(tx - 3, rackY + 6, 6, 28);
          ctx.beginPath();
          ctx.moveTo(tx - 4, rackY + 34);
          ctx.lineTo(tx + 4, rackY + 34);
          ctx.lineTo(tx, rackY + 44);
          ctx.closePath();
          ctx.fill();
        } else {
          // Fire poker
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx, rackY + 6);
          ctx.lineTo(tx, rackY + 46);
          ctx.lineTo(tx + 6, rackY + 42);
          ctx.stroke();
        }
      });
      ctx.restore();

      // Static casing for right-side brass pressure gauge (needle drawn dynamically!)
      if (this.gauge) {
        const g = this.gauge;
        ctx.save();
        // Outer brass bezel
        const bz = ctx.createRadialGradient(g.x - 4, g.y - 4, 2, g.x, g.y, g.r + 4);
        bz.addColorStop(0, '#f3c677');
        bz.addColorStop(0.65, '#8c5a20');
        bz.addColorStop(1, '#2c1907');
        ctx.fillStyle = bz;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r + 4, 0, TAU);
        ctx.fill();

        // Aged parchment dial face
        const face = ctx.createRadialGradient(g.x, g.y, 1, g.x, g.y, g.r);
        face.addColorStop(0, '#3a2c20');
        face.addColorStop(1, '#18110c');
        ctx.fillStyle = face;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, TAU);
        ctx.fill();

        // Red danger zone arc
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r - 4, -Math.PI * 0.25, Math.PI * 0.2);
        ctx.stroke();

        // Tick marks
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
          ctx.strokeStyle = i >= 6 ? '#ff7b7b' : 'rgba(255, 224, 168, 0.7)';
          ctx.lineWidth = i % 2 === 0 ? 1.8 : 1;
          ctx.beginPath();
          ctx.moveTo(g.x + Math.cos(a) * (g.r - 6.5), g.y + Math.sin(a) * (g.r - 6.5));
          ctx.lineTo(g.x + Math.cos(a) * (g.r - 2), g.y + Math.sin(a) * (g.r - 2));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sconce wall brackets & lantern cages (bloom drawn dynamically!)
      this.sconces.forEach((s) => {
        ctx.save();
        ctx.fillStyle = '#181310';
        ctx.strokeStyle = '#5d3f24';
        ctx.lineWidth = 1.4;
        // Backplate + arm
        ctx.fillRect(s.x - 4, s.y + 8, 8, 22);
        ctx.strokeRect(s.x - 4, s.y + 8, 8, 22);
        // Lantern cap & base
        ctx.fillRect(s.x - 9, s.y - 12, 18, 4);
        ctx.fillRect(s.x - 8, s.y + 8, 16, 4);
        // Cage bars
        ctx.strokeStyle = '#2d231d';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(s.x - 7, s.y - 8, 14, 16);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 8);
        ctx.lineTo(s.x, s.y + 8);
        ctx.stroke();
        ctx.restore();
      });
    }

    _drawMetalPlatforms(ctx) {
      const w = this.width;
      const deckY = this.deckY;
      const upY = this.upperPlatY;
      const pW = this.platDepth;

      const drawCatwalk = (x, y, width, height, side) => {
        ctx.save();

        // Diagonal iron support gusset struts underneath
        if (side !== 'bottom') {
          ctx.strokeStyle = '#261f1b';
          ctx.lineWidth = 8;
          ctx.beginPath();
          if (side === 'left') {
            ctx.moveTo(x + 8, y + height + 54);
            ctx.lineTo(x + width - 18, y + height);
          } else {
            ctx.moveTo(x + width - 8, y + height + 54);
            ctx.lineTo(x + 18, y + height);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 178, 92, 0.14)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Solid steel deck channel fascia
        const g = ctx.createLinearGradient(0, y, 0, y + height);
        g.addColorStop(0, '#5a4332');
        g.addColorStop(0.24, '#322924');
        g.addColorStop(0.7, '#1b1613');
        g.addColorStop(1, '#0c0a08');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, width, height);

        // Top amber rim sheen reflecting furnace glow
        ctx.fillStyle = 'rgba(255, 184, 96, 0.28)';
        ctx.fillRect(x, y, width, 2);

        // Slotted grating notches
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        for (let gx = x + 10; gx < x + width - 12; gx += 18) {
          ctx.fillRect(gx, y + 4, 8, 4);
        }

        // Rivets along lower channel flange
        for (let rx = x + 12; rx < x + width - 8; rx += 26) {
          ctx.fillStyle = '#090705';
          ctx.beginPath();
          ctx.arc(rx, y + height - 5, 2, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 200, 130, 0.26)';
          ctx.beginPath();
          ctx.arc(rx - 0.5, y + height - 5.5, 0.9, 0, TAU);
          ctx.fill();
        }

        // Safety railing & stanchions on upper catwalks
        if (side !== 'bottom') {
          const railH = 28;
          ctx.strokeStyle = '#3c312b';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, y - railH);
          ctx.lineTo(x + width, y - railH);
          ctx.stroke();

          ctx.strokeStyle = '#29211d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y - railH * 0.5);
          ctx.lineTo(x + width, y - railH * 0.5);
          ctx.stroke();

          for (let sx = x + 6; sx <= x + width - 6; sx += Math.max(36, width / 3)) {
            ctx.strokeStyle = '#352b25';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(sx, y);
            ctx.lineTo(sx, y - railH);
            ctx.stroke();
          }

          // Top railing warm specular glint
          ctx.strokeStyle = 'rgba(255, 192, 108, 0.24)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y - railH - 1);
          ctx.lineTo(x + width, y - railH - 1);
          ctx.stroke();
        }

        ctx.restore();
      };

      // Elevated flanking metal catwalks
      drawCatwalk(0, upY, pW, 18, 'left');
      drawCatwalk(w - pW, upY, pW, 18, 'right');

      // Full-width lower forged steel catwalk lip behind charcoal trough
      drawCatwalk(0, deckY - 6, w, 16, 'bottom');
    }

    _drawForegroundProps(ctx) {
      const w = this.width;
      const upY = this.upperPlatY;
      const deckY = this.deckY;

      // Forged iron anvil silhouette perched on right upper platform
      const ax = w - this.platDepth * 0.55;
      const ay = upY;
      ctx.save();
      // Timber stump base with iron hoop
      ctx.fillStyle = '#2a1d14';
      ctx.fillRect(ax - 18, ay - 20, 36, 20);
      ctx.fillStyle = '#3b302a';
      ctx.fillRect(ax - 19, ay - 15, 38, 4);
      ctx.fillRect(ax - 19, ay - 6, 38, 4);
      // Heavy anvil horn & heel
      ctx.fillStyle = '#23201e';
      ctx.strokeStyle = 'rgba(255, 182, 102, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax - 24, ay - 30); // sharp horn pointing left toward forge
      ctx.lineTo(ax - 10, ay - 36);
      ctx.lineTo(ax + 20, ay - 36);
      ctx.lineTo(ax + 22, ay - 30);
      ctx.lineTo(ax + 12, ay - 28);
      ctx.lineTo(ax + 15, ay - 20);
      ctx.lineTo(ax - 14, ay - 20);
      ctx.lineTo(ax - 10, ay - 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Slack quenching barrel on far left lower deck
      const bx = Math.round(clamp(w * 0.052, 34, 72));
      const by = deckY - 6;
      ctx.save();
      ctx.fillStyle = '#241811';
      ctx.strokeStyle = 'rgba(255, 168, 86, 0.14)';
      ctx.lineWidth = 1.2;
      this._roundedRect(ctx, bx - 18, by - 46, 36, 46, 6);
      ctx.fill();
      ctx.stroke();
      // Iron barrel hoops
      ctx.fillStyle = '#352b26';
      ctx.fillRect(bx - 19, by - 36, 38, 5);
      ctx.fillRect(bx - 19, by - 14, 38, 5);
      // Faint shimmering water rim inside top
      ctx.fillStyle = 'rgba(110, 185, 185, 0.22)';
      ctx.beginPath();
      ctx.ellipse(bx, by - 45, 15, 3.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    _drawStructuralGirders(ctx) {
      const w = this.width;
      const h = this.height;
      const beamW = clamp(w * 0.022, 16, 28);

      // Far-left & far-right riveted steel framing columns
      [0, w - beamW].forEach((gx) => {
        ctx.save();
        const g = ctx.createLinearGradient(gx, 0, gx + beamW, 0);
        g.addColorStop(0, '#0a0807');
        g.addColorStop(0.5, '#241d19');
        g.addColorStop(1, '#080605');
        ctx.fillStyle = g;
        ctx.fillRect(gx, 0, beamW, h);

        ctx.strokeStyle = 'rgba(255, 175, 92, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx + (gx === 0 ? beamW - 1 : 1), 0);
        ctx.lineTo(gx + (gx === 0 ? beamW - 1 : 1), h);
        ctx.stroke();

        // Cross-lattice rivets
        for (let ry = 22; ry < h; ry += 42) {
          ctx.fillStyle = 'rgba(255, 195, 128, 0.22)';
          ctx.beginPath();
          ctx.arc(gx + beamW * 0.5, ry, 2, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      });

      // Top heavy steel ceiling I-beam
      ctx.fillStyle = '#0e0b09';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillStyle = 'rgba(255, 170, 90, 0.14)';
      ctx.fillRect(0, 15, w, 1.5);
    }

    _roundedRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    /* ========================================================================
       Per-Frame Dynamic Blacksmith Bellows Room Rendering
       ======================================================================== */

    draw(ctx, t, col) {
      const focusBoost = col ? col.focus : 0;
      const heat = col ? col.heat : 0;
      const overheated = col ? col.overheated : false;

      const dt = this.lastTime === null ? 0.016 : clamp(t - this.lastTime, 0.001, 0.05);
      this.lastTime = t;

      // Bellows breathing rhythm — stokes faster when collimating/hot
      const rate = 1.25 + focusBoost * 0.75 + heat * 0.35 + (overheated ? 0.45 : 0);
      const strokeL = 0.5 + 0.5 * Math.sin(t * rate);
      const strokeR = 0.5 + 0.5 * Math.sin(t * rate + Math.PI * 0.82);

      // 1. Static cached stonework, furnace, platforms, hood & props
      if (this.staticCanvas) {
        ctx.drawImage(this.staticCanvas, 0, 0, this.width, this.height);
      } else {
        ctx.fillStyle = '#0e0906';
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // 2. Warm dynamic hearth bounce light & volumetric furnace shafts
      this._drawFurnaceFire(ctx, t, strokeL, strokeR, focusBoost, heat);

      // 3. Flickering sconce lantern halos
      this._drawSconceFlames(ctx, t);

      // 4. Twin articulated leather-and-brass bellows + tuyere air blasts
      if (this.bellowsLeft) this._drawBellows(ctx, this.bellowsLeft, strokeL, t);
      if (this.bellowsRight) this._drawBellows(ctx, this.bellowsRight, strokeR, t);

      // 5. Glowing charcoal bed pulsing with bellows stoking
      const stokeGlow = 0.55 + 0.45 * Math.max(strokeL, strokeR) + focusBoost * 0.35 + heat * 0.25;
      this._drawCharcoalBed(ctx, t, stokeGlow);

      // 6. Furnace cast-iron arch grate bars (drawn in front of fire & coals)
      this._drawFurnaceGrate(ctx, t, stokeGlow);

      // 7. Live pressure gauge needle
      this._drawGaugeNeedle(ctx, heat, overheated, t);

      // 8. Swaying hanging iron chains
      this._drawHangingChains(ctx, t);

      // 9. Steam relief puffs when venting / overheating
      this._updateAndDrawSteam(ctx, col, dt);

      // 10. Rising glowing furnace embers & ash flakes
      this._updateAndDrawHearthSparks(ctx, t, stokeGlow, dt);
    }

    _drawFurnaceFire(ctx, t, strokeL, strokeR, focusBoost, heat) {
      const f = this.furnace;
      if (!f) return;

      const cx = f.x;
      const archY = f.baseY - 46;
      const archR = f.archR;
      const flicker = 0.88 + 0.12 * Math.sin(t * 14.3) + 0.08 * Math.sin(t * 23.7);
      const stoke = clamp(0.75 + 0.28 * (strokeL + strokeR) * 0.5 + focusBoost * 0.3 + heat * 0.2, 0.5, 1.55);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Wide ambient warm firelight wash spilling across the stone walls & metal platforms
      const washR = Math.max(this.width, this.height) * 0.54;
      const wash = ctx.createRadialGradient(cx, f.baseY - 24, 18, cx, f.baseY - 60, washR);
      wash.addColorStop(0, `rgba(255, 154, 46, ${0.24 * flicker * stoke})`);
      wash.addColorStop(0.35, `rgba(210, 78, 18, ${0.12 * flicker * stoke})`);
      wash.addColorStop(1, 'rgba(120, 32, 6, 0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, this.width, this.height);

      // Rising volumetric warm light shafts behind the chamber
      for (let i = -2; i <= 2; i++) {
        const sx = cx + i * (archR * 0.34);
        const topSpread = i * (this.width * 0.12);
        const shaftH = this.height * (0.58 + (i === 0 ? 0.12 : 0));
        const sg = ctx.createLinearGradient(sx, f.baseY - 30, sx + topSpread, f.baseY - shaftH);
        sg.addColorStop(0, `rgba(255, 150, 48, ${0.065 * flicker * stoke})`);
        sg.addColorStop(1, 'rgba(255, 110, 24, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(sx - 26, f.baseY - 20);
        ctx.lineTo(sx + 26, f.baseY - 20);
        ctx.lineTo(sx + topSpread + 72, f.baseY - shaftH);
        ctx.lineTo(sx + topSpread - 72, f.baseY - shaftH);
        ctx.closePath();
        ctx.fill();
      }

      // Clipped furnace cavity roaring flames
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, archY, archR - 1, Math.PI, 0, false);
      ctx.lineTo(cx + archR, f.baseY + 8);
      ctx.lineTo(cx - archR, f.baseY + 8);
      ctx.closePath();
      ctx.clip();

      const flameCount = 9;
      for (let i = 0; i < flameCount; i++) {
        const frac = (i / (flameCount - 1)) * 2 - 1;
        const fx = cx + frac * archR * 0.78;
        const sway = Math.sin(t * (5.2 + (i % 3) * 1.9) + i * 1.7) * 16;
        const fh = (archR * (0.68 + 0.32 * (1 - Math.abs(frac))) + Math.sin(t * 9.5 + i) * 14) * stoke;
        const fw = 26 + (i % 2) * 14;

        const fg = ctx.createRadialGradient(fx, f.baseY - 6, 4, fx + sway * 0.5, f.baseY - fh * 0.55, fh);
        fg.addColorStop(0, 'rgba(255, 248, 210, 0.85)');
        fg.addColorStop(0.28, 'rgba(255, 168, 42, 0.65)');
        fg.addColorStop(0.68, 'rgba(218, 62, 14, 0.32)');
        fg.addColorStop(1, 'rgba(120, 18, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(fx + sway * 0.35, f.baseY - fh * 0.38, fw, fh * 0.68, sway * 0.008, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    _drawFurnaceGrate(ctx, t, stokeGlow) {
      const f = this.furnace;
      if (!f) return;
      const cx = f.x;
      const archY = f.baseY - 46;
      const archR = f.archR;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, archY, archR, Math.PI, 0, false);
      ctx.lineTo(cx + archR, f.baseY);
      ctx.lineTo(cx - archR, f.baseY);
      ctx.closePath();
      ctx.clip();

      // Heavy forged vertical iron grate bars backlit by furnace fire
      const bars = 7;
      for (let i = 1; i < bars; i++) {
        const bx = cx - archR + (i / bars) * archR * 2;
        ctx.fillStyle = '#120c09';
        ctx.fillRect(bx - 3.5, archY - archR, 7, archR + 48);

        // Warm cherry-red edge reflection on iron bars
        ctx.fillStyle = `rgba(255, 134, 46, ${0.14 + 0.1 * Math.sin(t * 7 + i) + 0.12 * clamp(stokeGlow - 0.5, 0, 1)})`;
        ctx.fillRect(bx - 3.5, f.baseY - 78, 1.5, 78);
        ctx.fillRect(bx + 2, f.baseY - 78, 1.5, 78);
      }

      // Horizontal wrought cross-bar
      ctx.fillStyle = '#140d0a';
      ctx.fillRect(cx - archR, f.baseY - 62, archR * 2, 7);
      ctx.fillStyle = 'rgba(255, 152, 64, 0.25)';
      ctx.fillRect(cx - archR, f.baseY - 56, archR * 2, 1.4);

      ctx.restore();
    }

    _drawSconceFlames(ctx, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.sconces.forEach((s) => {
        const f = 0.84 + 0.16 * Math.sin(t * 11.4 + s.seed) + 0.08 * Math.sin(t * 19.7 + s.seed * 2);
        const halo = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 92 * f);
        halo.addColorStop(0, `rgba(255, 226, 150, ${0.52 * f})`);
        halo.addColorStop(0.22, `rgba(255, 152, 46, ${0.24 * f})`);
        halo.addColorStop(1, 'rgba(200, 72, 12, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 92 * f, 0, TAU);
        ctx.fill();

        // Crisp inner glass candle flame
        ctx.fillStyle = `rgba(255, 245, 210, ${0.9 * f})`;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 1, 3.2, 6.2 * f, Math.sin(t * 9 + s.seed) * 0.12, 0, TAU);
        ctx.fill();
      });
      ctx.restore();
    }

    _drawBellows(ctx, b, stroke, t) {
      // stroke: 0 = expanded (inhale), 1 = compressed (exhale air blast into furnace!)
      const s = b.scale;
      const len = b.length;
      const dir = b.dir; // -1 left side, +1 right side
      const openAngle = lerp(0.56, 0.13, stroke); // top paddle pivots cleanly at nozzle tip!
      const botAngle = 0.08;

      ctx.save();
      ctx.translate(b.pivotX, b.pivotY);

      // Stand / wrought iron cradle anchoring bellows to the deck
      ctx.strokeStyle = '#251e1a';
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.moveTo(dir * len * 0.25, 18 * s);
      ctx.lineTo(dir * len * 0.25, 42 * s);
      ctx.moveTo(dir * len * 0.72, 22 * s);
      ctx.lineTo(dir * len * 0.72, 42 * s);
      ctx.stroke();

      // Tapered hammered-copper tuyere blast nozzle aimed into the furnace hearth
      const nozLen = 58 * s;
      const nGrad = ctx.createLinearGradient(0, -14 * s, 0, 14 * s);
      nGrad.addColorStop(0, '#3a1d0d');
      nGrad.addColorStop(0.32, '#d47f3d');
      nGrad.addColorStop(0.6, '#8a4319');
      nGrad.addColorStop(1, '#261005');
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.moveTo(0, -12 * s);
      ctx.lineTo(-dir * nozLen, -6 * s);
      ctx.lineTo(-dir * nozLen, 6 * s);
      ctx.lineTo(0, 12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 206, 140, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Brass collar cuff clamping leather to copper nozzle
      ctx.fillStyle = '#a87433';
      ctx.fillRect(-5 * s, -15 * s, 10 * s, 30 * s);

      // Air-gust blast ribbon shooting from nozzle tip during exhale compression!
      if (stroke > 0.42) {
        const blast = clamp((stroke - 0.42) / 0.58, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tipX = -dir * nozLen;
        const gLen = (60 + blast * 95) * s;
        const bg = ctx.createLinearGradient(tipX, 0, tipX - dir * gLen, 0);
        bg.addColorStop(0, `rgba(255, 224, 152, ${0.42 * blast})`);
        bg.addColorStop(0.45, `rgba(255, 148, 48, ${0.22 * blast})`);
        bg.addColorStop(1, 'rgba(255, 110, 20, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(tipX, -4 * s);
        ctx.lineTo(tipX - dir * gLen, -(18 + blast * 14) * s);
        ctx.lineTo(tipX - dir * gLen, (18 + blast * 14) * s);
        ctx.lineTo(tipX, 4 * s);
        ctx.closePath();
        ctx.fill();

        // Thin hot wind streak lines
        ctx.strokeStyle = `rgba(255, 240, 198, ${0.38 * blast})`;
        ctx.lineWidth = 1.2;
        for (let k = -1; k <= 1; k++) {
          const offset = ((t * 220 + k * 24) % gLen);
          ctx.beginPath();
          ctx.moveTo(tipX - dir * offset * 0.65, k * 6 * s);
          ctx.lineTo(tipX - dir * Math.min(gLen, offset * 0.65 + 22 * s), k * 9 * s);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Compute top and bottom paddle back endpoints
      const tx = dir * Math.cos(openAngle) * len;
      const ty = -Math.sin(openAngle) * len;
      const bx = dir * Math.cos(botAngle) * len;
      const by = Math.sin(botAngle) * len;

      // Multi-pleat accordion dark leather bellows body
      const pleats = 5;
      for (let i = 0; i < pleats; i++) {
        const f1 = i / pleats;
        const f2 = (i + 1) / pleats;
        const lx1 = lerp(0, bx, f1);
        const ly1 = lerp(8 * s, by, f1);
        const ux1 = lerp(0, tx, f1);
        const uy1 = lerp(-8 * s, ty, f1);

        const lx2 = lerp(0, bx, f2);
        const ly2 = lerp(8 * s, by, f2);
        const ux2 = lerp(0, tx, f2);
        const uy2 = lerp(-8 * s, ty, f2);

        const midX = (ux1 + lx1 + ux2 + lx2) * 0.25 + dir * (i % 2 === 0 ? 5 : -4) * s;
        const lg = ctx.createLinearGradient(0, uy2, 0, ly2);
        lg.addColorStop(0, i % 2 === 0 ? '#3a2216' : '#26150d');
        lg.addColorStop(0.5, i % 2 === 0 ? '#2b1810' : '#1b0f0a');
        lg.addColorStop(1, '#120906');

        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(ux1, uy1);
        ctx.lineTo(ux2, uy2);
        ctx.lineTo(midX, (uy2 + ly2) * 0.5);
        ctx.lineTo(lx2, ly2);
        ctx.lineTo(lx1, ly1);
        ctx.closePath();
        ctx.fill();

        // Subtle firelight sheen along stitched leather fold ridge
        ctx.strokeStyle = i % 2 === 0
          ? 'rgba(255, 166, 86, 0.22)'
          : 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ux2, uy2);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      }

      // Bottom oak paddle board
      this._drawPaddle(ctx, 0, 10 * s, bx + dir * 24 * s, by + 10 * s, 9 * s, s, dir, false);

      // Top oak paddle board (pivots dynamically)
      this._drawPaddle(ctx, 0, -10 * s, tx + dir * 28 * s, ty - 10 * s, 9 * s, s, dir, true);

      // Overhead pull chain connected from upper paddle handle upward into ceiling rafters
      const hx = tx + dir * 24 * s;
      const hy = ty - 12 * s;
      ctx.strokeStyle = '#3d332d';
      ctx.lineWidth = 2.6 * s;
      ctx.setLineDash([7 * s, 3 * s]);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + dir * 12 * s, hy - 140 * s);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small forged handle ring
      ctx.strokeStyle = '#9c6e34';
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.arc(hx, hy, 5 * s, 0, TAU);
      ctx.stroke();

      ctx.restore();
    }

    _drawPaddle(ctx, x1, y1, x2, y2, thickness, s, dir, isTop) {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const dist = Math.hypot(x2 - x1, y2 - y1);

      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ang);

      const wg = ctx.createLinearGradient(0, -thickness * 0.5, 0, thickness * 0.5);
      if (isTop) {
        wg.addColorStop(0, '#6e472b');
        wg.addColorStop(0.55, '#3f2616');
        wg.addColorStop(1, '#21130a');
      } else {
        wg.addColorStop(0, '#5a3a22');
        wg.addColorStop(1, '#1e1109');
      }
      ctx.fillStyle = wg;
      this._roundedRect(ctx, 0, -thickness * 0.5, dist, thickness, 3 * s);
      ctx.fill();

      // Warm rim edge facing furnace
      ctx.strokeStyle = isTop ? 'rgba(255, 198, 122, 0.32)' : 'rgba(255, 152, 72, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Brass tack rivets securing leather to wood board
      ctx.fillStyle = '#d9a452';
      for (let rx = 14 * s; rx < dist - 22 * s; rx += 22 * s) {
        ctx.beginPath();
        ctx.arc(rx, 0, 1.8 * s, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      void dir;
    }

    _drawCharcoalBed(ctx, t, stokeGlow) {
      const f = this.furnace;
      if (!f) return;

      ctx.save();

      // Under-bed molten coal ember glow wash
      const bedGlow = ctx.createLinearGradient(0, this.deckY - 40, 0, this.height);
      bedGlow.addColorStop(0, 'rgba(255, 118, 22, 0)');
      bedGlow.addColorStop(0.5, `rgba(220, 68, 10, ${0.32 * clamp(stokeGlow, 0.5, 1.4)})`);
      bedGlow.addColorStop(1, `rgba(120, 26, 4, ${0.52 * clamp(stokeGlow, 0.5, 1.4)})`);
      ctx.fillStyle = bedGlow;
      ctx.fillRect(0, this.deckY - 40, this.width, this.height - this.deckY + 40);

      // Individual faceted glowing charcoal lumps
      for (let i = 0; i < this.coals.length; i++) {
        const c = this.coals[i];
        const pulse = 0.72 + 0.28 * Math.sin(t * c.freq + c.phase);
        const h = clamp(c.heat * pulse * stokeGlow, 0.1, 1);

        ctx.save();
        ctx.translate(c.x, c.y);

        // Build coal polygon path
        ctx.beginPath();
        const pts = c.pts;
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k].x, pts[k].y);
        }
        ctx.closePath();

        // Dark charred crust base transitioning into hot magma underside
        const cg = ctx.createRadialGradient(0, 2, 1, 0, 0, c.size);
        if (h > 0.72) {
          cg.addColorStop(0, '#fff0b3');
          cg.addColorStop(0.32, '#ff8d24');
          cg.addColorStop(0.68, '#8a2308');
          cg.addColorStop(1, '#1a0b06');
        } else if (h > 0.42) {
          cg.addColorStop(0, '#ff9830');
          cg.addColorStop(0.45, '#7e1e08');
          cg.addColorStop(1, '#160d0a');
        } else {
          cg.addColorStop(0, '#5a1b0b');
          cg.addColorStop(0.55, '#1d1411');
          cg.addColorStop(1, '#0e0a08');
        }
        ctx.fillStyle = cg;
        ctx.fill();

        // Glowing hot crevice edge between coals
        ctx.strokeStyle = h > 0.55
          ? `rgba(255, 168, 52, ${0.42 + h * 0.4})`
          : `rgba(180, 62, 18, ${0.24 + h * 0.25})`;
        ctx.lineWidth = h > 0.65 ? 1.5 : 1;
        ctx.stroke();

        // Tiny glowing ember fissure line on hottest chunks
        if (h > 0.68) {
          ctx.strokeStyle = `rgba(255, 240, 180, ${0.45 + 0.45 * pulse})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(c.crackAngle) * -c.size * 0.35, Math.sin(c.crackAngle) * -c.size * 0.2);
          ctx.lineTo(Math.cos(c.crackAngle) * c.size * 0.35, Math.sin(c.crackAngle) * c.size * 0.2);
          ctx.stroke();
        }

        ctx.restore();
      }

      ctx.restore();
    }

    _drawGaugeNeedle(ctx, heat, overheated, t) {
      if (!this.gauge) return;
      const g = this.gauge;
      const jitter = overheated
        ? Math.sin(t * 48) * 0.14
        : Math.sin(t * 7.5) * 0.025 + Math.sin(t * 19) * 0.012;
      const val = clamp(heat + 0.08 + jitter, 0, 1.05);
      const angle = Math.PI * 0.8 + val * Math.PI * 1.4;

      ctx.save();
      // Subtle dial glow when high heat
      if (heat > 0.6 || overheated) {
        ctx.fillStyle = overheated ? 'rgba(239, 68, 68, 0.22)' : 'rgba(245, 158, 11, 0.14)';
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, TAU);
        ctx.fill();
      }

      ctx.strokeStyle = overheated ? '#ff6b6b' : '#ffe2a3';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.x - Math.cos(angle) * 4, g.y - Math.sin(angle) * 4);
      ctx.lineTo(g.x + Math.cos(angle) * (g.r - 4), g.y + Math.sin(angle) * (g.r - 4));
      ctx.stroke();

      ctx.fillStyle = '#c98a3b';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 3.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    _drawHangingChains(ctx, t) {
      ctx.save();
      this.chains.forEach((ch) => {
        const sway = Math.sin(t * ch.speed + ch.phase) * ch.swayAmp;
        ctx.save();
        ctx.translate(ch.x, 12);
        ctx.rotate(sway);

        const count = Math.ceil(ch.length / ch.linkH);
        for (let i = 0; i < count; i++) {
          const ly = i * ch.linkH;
          const isSide = i % 2 === 0;
          ctx.strokeStyle = '#2d2420';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(0, ly + ch.linkH * 0.5, isSide ? 4.2 : 2.1, ch.linkH * 0.52, 0, 0, TAU);
          ctx.stroke();

          // Warm amber glint on lower links facing furnace
          if (i > count * 0.45) {
            ctx.strokeStyle = 'rgba(255, 168, 86, 0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, ly + ch.linkH * 0.6, 3.5, 0.3, Math.PI - 0.3);
            ctx.stroke();
          }
        }

        if (ch.hasHook) {
          const hy = count * ch.linkH;
          ctx.strokeStyle = '#382e29';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, hy);
          ctx.lineTo(0, hy + 10);
          ctx.arc(4, hy + 16, 7.5, Math.PI * 1.15, Math.PI * 0.35, true);
          ctx.stroke();
        }
        ctx.restore();
      });
      ctx.restore();
    }

    _updateAndDrawSteam(ctx, col, dt) {
      const ventFlash = col ? col.ventFlash : 0;
      const overheated = col ? col.overheated : false;
      const heat = col ? col.heat : 0;

      // Spawn puffs on overheat, clean vent pulse, or occasional high-heat hiss
      const shouldBurst = ventFlash > this.lastVentFlash + 0.08;
      this.lastVentFlash = ventFlash;

      if (shouldBurst || (overheated && Math.random() < 0.28) || (heat > 0.65 && Math.random() < 0.06)) {
        this.steamVents.forEach((v) => {
          this.steamPuffs.push({
            x: v.x,
            y: v.y,
            vx: v.dir * (18 + Math.random() * 28),
            vy: -(24 + Math.random() * 34),
            r: 6 + Math.random() * 8,
            life: 0.9 + Math.random() * 0.7,
            maxLife: 1.5,
          });
        });
      }

      if (this.steamPuffs.length === 0) return;

      ctx.save();
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const s = this.steamPuffs[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.steamPuffs.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.exp(-1.3 * dt);
        s.r += 22 * dt;

        const a = clamp(s.life / s.maxLife, 0, 1) * 0.22;
        ctx.fillStyle = `rgba(220, 210, 196, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _updateAndDrawHearthSparks(ctx, t, stokeGlow, dt) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.hearthSparks.length; i++) {
        const sp = this.hearthSparks[i];
        sp.life -= dt;
        sp.x += (sp.vx + Math.sin(t * 2.2 + sp.phase) * 14) * dt;
        sp.y += sp.vy * dt * (0.75 + 0.35 * clamp(stokeGlow, 0.5, 1.5));

        if (sp.life <= 0 || sp.y < -12) {
          this.hearthSparks[i] = this._makeHearthSpark(null, false);
          continue;
        }

        const fade = clamp(sp.life * 0.8, 0, 1);
        ctx.globalAlpha = sp.alpha * fade;
        ctx.fillStyle = i % 3 === 0 ? '#fff0c2' : '#ff9f38';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  EC.BellowsRoomEnvironment = BellowsRoomEnvironment;
})(window.EmberCollimator);
