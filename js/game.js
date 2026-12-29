/* ============================================================================
   G1582: EMBER COLLIMATOR — Core Game Simulation & Loop
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const { clamp, lerp, rand, angleDiff, damp, pointToSegment, TAU } = EC.Math;
  const CFG = EC.CONFIG;
  const P = EC.PALETTE;
  const STATES = EC.GAME_STATES;

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.renderer = new EC.Renderer(canvas);
      this.audio = new EC.SoundEngine();
      this.effects = new EC.EffectsSystem();

      this.mode = STATES.TITLE;
      this.rafId = 0;
      this.lastFrameTime = 0;
      this.time = 0;
      this.hitStopTimer = 0;

      // Persistent best score
      this.bestScore = this._loadBestScore();

      // Core simulation state
      this.collimator = EC.Entities.createCollimator();
      this.motes = [];
      this.prisms = [];
      this.enemies = [];
      this.horizontalBeams = [];
      this.targetApertures = [];
      this.charcoalDrafts = [];
      this.puzzleRings = [
        { radiusRatio: 0.36, teeth: 16, angle: 0, angularVel: 0.12 },
        { radiusRatio: 0.56, teeth: 24, angle: 0.4, angularVel: -0.08 },
        { radiusRatio: 0.78, teeth: 32, angle: 0.8, angularVel: 0.06 },
      ];
      this.cinderGate = EC.Entities.createCinderCollimatorGate();

      // Progression & metrics
      this.score = 0;
      this.combo = 1.0;
      this.maxCombo = 1.0;
      this.comboTimer = 0;
      this.selectedStage = 1;
      this.wave = 1;
      this.waveKills = 0;
      this.waveQuota = 8;
      this.embersRefined = 0;
      this.prismRefracts = 0;
      this.newBestFlag = false;

      // Timers
      this.spawnTimer = 0.8;
      this.moteTimer = 0.6;
      this.prismTimer = 6.0;
      this.hBeamTimer = 2.6;
      this.draftTimer = 3.2;
      this.gearTickCooldown = 0;
      this.bossSpawnedForWave = 0;

      // Screen feel
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.damageFlash = 0;

      // Input state
      this.pointerActive = false;
      this.pointerDown = false;
      this.pointerWorld = { x: 0, y: -140 };
      this.keys = new Set();

      this._bindEvents();
      this.resize();
      this.effects.initAmbient(this.renderer.chamberRadius);
      this._seedTitleScene();
      this._syncHUD(true);
    }

    _loadBestScore() {
      try {
        const raw = localStorage.getItem(CFG.storageKey);
        const val = parseInt(raw, 10);
        return Number.isFinite(val) && val > 0 ? val : 0;
      } catch (_) {
        return 0;
      }
    }

    _saveBestScore(val) {
      try {
        localStorage.setItem(CFG.storageKey, String(Math.floor(val)));
      } catch (_) {
        // ignore storage restrictions
      }
    }

    resize() {
      this.renderer.resize();
      if (this.effects.ambient.length === 0) {
        this.effects.initAmbient(this.renderer.chamberRadius);
      }
    }

    startLoop() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const dt = Math.min(Math.max(rawDt, 0.001), CFG.fixedDtCap);

        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    startNewRun(stageOverride) {
      this.audio.unlock();
      const startWave = clamp(Math.floor(stageOverride || this.selectedStage || 1), 1, 10);
      this.mode = STATES.PLAYING;
      this.score = 0;
      this.combo = 1.0;
      this.maxCombo = 1.0;
      this.comboTimer = 0;
      this.wave = startWave;
      this.waveKills = 0;
      this.waveQuota = this._quotaForWave(startWave);
      this.embersRefined = 0;
      this.prismRefracts = 0;
      this.newBestFlag = false;
      this.bossSpawnedForWave = 0;

      this.collimator = EC.Entities.createCollimator();
      this.motes = [];
      this.prisms = [];
      this.enemies = [];
      this.horizontalBeams = [];
      this.targetApertures = [];
      this.charcoalDrafts = [];
      this.puzzleRings = [
        { radiusRatio: 0.36, teeth: 16, angle: 0, angularVel: 0.12 },
        { radiusRatio: 0.56, teeth: 24, angle: 0.4, angularVel: -0.08 },
        { radiusRatio: 0.78, teeth: 32, angle: 0.8, angularVel: 0.06 },
      ];
      this.cinderGate = EC.Entities.createCinderCollimatorGate();
      this.effects.reset();

      this.spawnTimer = 0.7;
      this.moteTimer = 0.5;
      this.prismTimer = 4.5;
      this.hBeamTimer = 2.4;
      this.shakeMag = 0;
      this.damageFlash = 0;
      this.hitStopTimer = 0;

      // Seed welcoming initial embers and one prism relay
      const R = this.renderer.chamberRadius;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + rand(-0.18, 0.18);
        const r = rand(R * 0.34, R * 0.68);
        this.motes.push(EC.Entities.createEmberMote(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 1));
      }
      this.prisms.push(EC.Entities.createPrismRelay(-Math.PI * 0.25, R * 0.56));

      // Level 2+: spawn additional collimator prism nodes coupled to puzzle rings
      if (this.wave >= 2 && this.prisms.length < 2) {
        const R = this.renderer.chamberRadius;
        const p1 = EC.Entities.createPrismRelay(-0.6, R * this.puzzleRings[0].radiusRatio);
        p1.ringIndex = 0;
        const p2 = EC.Entities.createPrismRelay(2.2, R * this.puzzleRings[2].radiusRatio);
        p2.ringIndex = 2;
        this.prisms.push(p1, p2);
      }
      if (startWave === 1) {
        this.cinderGate.targetGap = 52;
        this.cinderGate.gap = 52;
        this.hBeamTimer = 1.2;
      }

      this.effects.spawnRing(0, 0, 28, R * 0.7, P.gold, 4, 0.65);
      this.ui.showStageBanner('ALIGNMENT SEQUENCE', `STAGE ${EC.Math.pad2(this.wave)}`);
      this.ui.onStateChange(this.mode, this);
      this._syncHUD(true);
    }

    togglePause() {
      if (this.mode === STATES.PLAYING) {
        this.mode = STATES.PAUSED;
        this.pointerDown = false;
        this.audio.updateBeam(0, 0, false, false);
        this.ui.onStateChange(this.mode, this);
      } else if (this.mode === STATES.PAUSED) {
        this.mode = STATES.PLAYING;
        this.lastFrameTime = performance.now();
        this.ui.onStateChange(this.mode, this);
      }
    }

    returnToTitle() {
      this.mode = STATES.TITLE;
      this.pointerDown = false;
      this.keys.clear();
      this.audio.updateBeam(0, 0, false, false);
      this._seedTitleScene();
      this.ui.onStateChange(this.mode, this);
    }

    toggleMute() {
      this.audio.unlock();
      return this.audio.toggleMute();
    }

    triggerNova() {
      if (this.mode !== STATES.PLAYING) return;
      const col = this.collimator;
      if (col.flux < CFG.fluxMax || col.novaWave) return;

      col.flux = 0;
      col.heat = Math.max(0, col.heat - 0.55);
      col.overheated = false;
      col.ventFlash = 0.5;
      col.novaWave = {
        radius: CFG.coreRadius + 10,
        maxRadius: this.renderer.chamberRadius * CFG.novaRadiusRatio,
        hitSet: new Set(),
      };

      this.shakeMag = Math.max(this.shakeMag, 14);
      this.effects.spawnBurst(0, 0, 38, P.gold, 140, 380, 2, 4.5, 0.35, 0.7);
      this.effects.spawnText(0, -68, 'FLUX NOVA!', P.patinaBright, 1.35);
      this.audio.playNova();
    }

    _seedTitleScene() {
      const R = this.renderer.chamberRadius;
      this.collimator = EC.Entities.createCollimator();
      this.motes = [];
      this.prisms = [];
      this.enemies = [];
      this.effects.reset();

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const r = rand(R * 0.38, R * 0.78);
        this.motes.push(EC.Entities.createEmberMote(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 1));
      }
      this.prisms.push(EC.Entities.createPrismRelay(-0.55, R * 0.56));
      this.prisms.push(EC.Entities.createPrismRelay(2.15, R * 0.58));
    }

    _quotaForWave(wave) {
      return 8 + (wave - 1) * 4;
    }

    update(dt) {
      this.time += dt;
      this.effects.update(dt, this.renderer.chamberRadius);

      // Camera shake decay
      if (this.shakeMag > 0.05) {
        this.shakeMag *= Math.exp(-10 * dt);
        this.shakeX = rand(-this.shakeMag, this.shakeMag);
        this.shakeY = rand(-this.shakeMag, this.shakeMag);
      } else {
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }

      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
      }

      if (this.mode === STATES.TITLE) {
        this._updateAttract(dt);
        return;
      }

      if (this.mode === STATES.PAUSED || this.mode === STATES.GAMEOVER || this.mode === STATES.VICTORY) {
        this.audio.updateBeam(0, 0, false, false);
        return;
      }

      // Micro hit-stop freeze on heavy kills
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
        return;
      }

      this._updateInput(dt);
      this._updateCinderGate(dt);
      this._updatePuzzleRings(dt);
      this._updateCollimator(dt);
      this._updateMotes(dt);
      this._updatePrisms(dt);
      this._solveAndApplyBeams(dt);
      this._updateHorizontalBeams(dt);
      this._updateTargetApertures(dt);
      this._updateCharcoalDrafts(dt);
      this._updateNova(dt);
      this._updateSpawner(dt);
      this._updateEnemies(dt);
      this._updateCombo(dt);

      this.audio.updateBeam(
        this.collimator.focus,
        this.collimator.heat,
        this.collimator.prismHitActive,
        this.mode === STATES.PLAYING
      );

      this._syncHUD(false);
    }

    _updateAttract(dt) {
      const col = this.collimator;
      const R = this.renderer.chamberRadius;
      col.angle += dt * 0.28;
      col.focus = 0.52 + 0.35 * Math.sin(this.time * 0.7);
      col.heat = 0.25 + 0.15 * Math.sin(this.time * 0.9);
      col.activeBeams = [];

      this._updatePrisms(dt);
      this._computeBeamGeometry(R * 1.05, false);

      // Gentle ambient orbiting motes
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.phase += dt * 1.5;
        const a = Math.atan2(m.y, m.x) + dt * 0.18;
        const r = Math.hypot(m.x, m.y) + Math.sin(m.phase) * dt * 10;
        m.x = Math.cos(a) * r;
        m.y = Math.sin(a) * r;
      }
    }

    _updateInput(dt) {
      const col = this.collimator;
      let keyTurn = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) keyTurn -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) keyTurn += 1;

      if (keyTurn !== 0) {
        col.targetAngle += keyTurn * CFG.aimKeyTurnRate * dt;
        this.pointerActive = false;
      } else if (this.pointerActive) {
        col.targetAngle = Math.atan2(this.pointerWorld.y, this.pointerWorld.x);
      }

      const diff = angleDiff(col.angle, col.targetAngle);
      col.angle += diff * (1 - Math.exp(-20 * dt));

      const wantFire = this.pointerDown || this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
      col.firing = wantFire && !col.overheated;
    }

    _updatePuzzleRings(dt) {
      const rings = this.puzzleRings;
      if (!rings || rings.length === 0) return;

      if (this.gearTickCooldown > 0) this.gearTickCooldown -= dt;
      // Moving the Cinder-Hearth Collimator imparts smooth torque to the middle gear ring
      if (this.cinderGate && Math.abs(this.cinderGate.targetY - this.cinderGate.y) > 1.5) {
        const torque = (this.cinderGate.targetY - this.cinderGate.y) * 0.012;
        this.applyRingMomentum(1, torque * dt);
        if (this.gearTickCooldown <= 0) {
          this.audio.playGearTick();
          this.gearTickCooldown = 0.14;
        }
      }

      for (let i = 0; i < rings.length; i++) {
        rings[i].angle += rings[i].angularVel * dt;
        rings[i].angularVel = damp(rings[i].angularVel, 0, 1.8, dt);
      }
    }

    applyRingMomentum(index, deltaVel) {
      const rings = this.puzzleRings;
      const r = rings[index];
      if (!r) return;
      r.angularVel += deltaVel;
      // Transfer momentum to connected neighboring rings with inverse gear-ratio direction
      if (index - 1 >= 0) {
        const prev = rings[index - 1];
        prev.angularVel -= deltaVel * (r.teeth / prev.teeth) * 0.85;
      }
      if (index + 1 < rings.length) {
        const next = rings[index + 1];
        next.angularVel -= deltaVel * (r.teeth / next.teeth) * 0.85;
      }
    }

    _updateCinderGate(dt) {
      const gate = this.cinderGate;
      if (!gate) return;
      const limitY = this.renderer.chamberRadius * 0.78;

      const moveSpeed = this.wave >= 2 ? 290 : 240;
      if (this.keys.has('KeyI')) gate.targetY -= moveSpeed * dt;
      if (this.keys.has('KeyK')) gate.targetY += moveSpeed * dt;
      if (this.keys.has('KeyJ') || this.keys.has('BracketLeft')) gate.targetGap -= 90 * dt;
      if (this.keys.has('KeyL') || this.keys.has('BracketRight')) gate.targetGap += 90 * dt;

      if (gate.dragging && this.pointerActive) {
        gate.targetY = this.pointerWorld.y;
      }

      gate.targetY = clamp(gate.targetY, -limitY, limitY);
      gate.targetGap = clamp(gate.targetGap, gate.minGap, gate.maxGap);
      gate.y = damp(gate.y, gate.targetY, 16, dt);
      gate.gap = damp(gate.gap, gate.targetGap, 16, dt);
      if (gate.flash > 0) gate.flash = Math.max(0, gate.flash - dt);

      // Puzzle alignment & valid/invalid position calculation
      gate.blocked = Math.abs(gate.y) < CFG.coreRadius + 16;
      gate.alignedTarget = null;
      gate.validPosition = false;
      if (!gate.blocked && this.targetApertures) {
        for (let i = 0; i < this.targetApertures.length; i++) {
          const ta = this.targetApertures[i];
          if (Math.abs(gate.y - ta.y) <= ta.slitHalf + 8) {
            gate.alignedTarget = ta;
            gate.validPosition = gate.gap <= 56;
            break;
          }
        }
      }
    }

    _updateCollimator(dt) {
      const col = this.collimator;
      if (col.invulnTimer > 0) col.invulnTimer = Math.max(0, col.invulnTimer - dt);
      if (col.ventFlash > 0) col.ventFlash = Math.max(0, col.ventFlash - dt);
      col.recoil = damp(col.recoil, 0, 14, dt);

      const prevFocus = col.focus;
      if (col.firing) {
        col.focus = Math.min(1, col.focus + CFG.focusRiseRate * dt);
        const heatRate = CFG.heatBuildRate * (0.45 + 0.55 * col.focus);
        col.heat += heatRate * dt;

        // Ambient recoil & barrel sparks at full collimation
        col.recoil = Math.max(col.recoil, col.focus * 3.8);
        if (Math.random() < 0.45 * col.focus) {
          const sx = Math.cos(col.angle) * (CFG.apertureRadius + 14);
          const sy = Math.sin(col.angle) * (CFG.apertureRadius + 14);
          this.effects.spawnDirectionalSparks(sx, sy, col.angle, 0.45, 1, P.gold, 80, 190);
        }

        if (col.heat >= CFG.overheatThreshold) {
          col.heat = CFG.overheatThreshold;
          col.overheated = true;
          col.firing = false;
          this.shakeMag = Math.max(this.shakeMag, 8);
          this.effects.spawnRing(0, 0, CFG.coreRadius, CFG.apertureRadius + 55, P.crimson, 3.5, 0.45);
          this.effects.spawnText(0, -64, 'OVERHEAT!', P.crimsonBright, 1.15);
          this.audio.playVent(false);
        }
      } else {
        // Trigger Perfect Vent when player cleanly releases high heat
        if (
          prevFocus > 0.55 &&
          !col.overheated &&
          col.heat >= CFG.perfectVentMin &&
          col.heat <= CFG.perfectVentMax
        ) {
          const bonusCool = 0.28;
          col.heat = Math.max(0, col.heat - bonusCool);
          col.flux = Math.min(CFG.fluxMax, col.flux + 10);
          col.ventFlash = 0.32;
          this.effects.spawnRing(0, 0, CFG.coreRadius + 6, CFG.apertureRadius + 68, P.patinaBright, 2.5, 0.42);
          this.effects.spawnText(0, -62, 'CLEAN VENT +FLUX', P.patinaBright, 1.0);
          this.audio.playVent(true);
        }

        col.focus = Math.max(0, col.focus - CFG.focusFallRate * dt);
        const coolRate = col.overheated ? CFG.overheatCoolRate : CFG.heatCoolRate;
        col.heat = Math.max(0, col.heat - coolRate * dt);

        if (col.overheated && col.heat <= CFG.overheatRecoverAt) {
          col.overheated = false;
          col.ventFlash = 0.25;
          this.effects.spawnText(0, -56, 'NOMINAL', P.gold, 0.95);
        }
      }
    }

    _updateMotes(dt) {
      const col = this.collimator;
      const R = this.renderer.chamberRadius;
      const coneRange = R * CFG.coneRangeRatio;
      const coneActive = 1 - col.focus;

      this.moteTimer -= dt;
      if (this.moteTimer <= 0 && this.motes.length < CFG.maxMotes) {
        this.moteTimer = rand(1.15, 2.1);
        const a = Math.random() * TAU;
        const r = rand(R * 0.42, R * 0.88);
        this.motes.push(
          EC.Entities.createEmberMote(
            Math.cos(a) * r,
            Math.sin(a) * r,
            rand(-14, 14),
            rand(-14, 14),
            Math.random() < 0.16 ? 2 : 1
          )
        );
      }

      for (let i = this.motes.length - 1; i >= 0; i--) {
        const m = this.motes[i];
        m.life -= dt;
        if (m.life <= 0) {
          this.motes.splice(i, 1);
          continue;
        }

        const dist = Math.hypot(m.x, m.y);
        const mAngle = Math.atan2(m.y, m.x);
        const inCone =
          coneActive > 0.25 &&
          dist < coneRange &&
          Math.abs(angleDiff(col.angle, mAngle)) <= CFG.coneHalfAngle;

        if (inCone || dist < CFG.apertureRadius + 24) {
          // Funnel inward into the Collimator chamber
          const pull = CFG.motePullAccel * (inCone ? (0.45 + 0.55 * coneActive) : 0.9);
          const nx = dist > 1 ? -m.x / dist : 0;
          const ny = dist > 1 ? -m.y / dist : 0;
          m.vx += nx * pull * dt;
          m.vy += ny * pull * dt;
          m.captured = true;
        } else {
          // Gentle swirl drift
          const swirlX = -Math.sin(mAngle) * 18;
          const swirlY = Math.cos(mAngle) * 18;
          m.vx = damp(m.vx, swirlX, 1.4, dt);
          m.vy = damp(m.vy, swirlY, 1.4, dt);
          m.captured = false;
        }

        const spd = Math.hypot(m.vx, m.vy);
        if (spd > CFG.moteMaxSpeed) {
          m.vx = (m.vx / spd) * CFG.moteMaxSpeed;
          m.vy = (m.vy / spd) * CFG.moteMaxSpeed;
        }

        m.x += m.vx * dt;
        m.y += m.vy * dt;

        // Capture inside core!
        if (Math.hypot(m.x, m.y) <= CFG.moteCaptureRadius) {
          this.embersRefined += m.value;
          col.flux = Math.min(CFG.fluxMax, col.flux + CFG.fluxPerEmber * m.value);
          col.heat = Math.max(0, col.heat - 0.08 * m.value);
          const pts = Math.round(35 * m.value * this.combo);
          this._addScore(pts);
          this._bumpCombo(0.18 * m.value);

          this.effects.spawnBurst(m.x, m.y, 7, P.gold, 40, 130, 1.2, 2.8, 0.16, 0.36);
          if (m.value > 1) {
            this.effects.spawnText(m.x, m.y - 14, `+${pts} PURE`, P.whiteHot, 0.95);
          }
          this.audio.playMoteCollect(this.combo);
          this.motes.splice(i, 1);
        }
      }
    }

    _updatePrisms(dt) {
      const R = this.renderer.chamberRadius;

      if (this.mode === STATES.PLAYING) {
        this.prismTimer -= dt;
        if (this.prismTimer <= 0 && this.prisms.length < CFG.maxPrisms) {
          this.prismTimer = rand(7.5, 11.5);
          const a = Math.random() * TAU;
          const r = R * rand(0.46, 0.66);
          this.prisms.push(EC.Entities.createPrismRelay(a, r));
        }
      }

      for (let i = this.prisms.length - 1; i >= 0; i--) {
        const p = this.prisms[i];
        p.age += dt;
        if (typeof p.ringIndex === 'number' && this.puzzleRings[p.ringIndex]) {
          const ring = this.puzzleRings[p.ringIndex];
          p.angle += ring.angularVel * dt;
          p.orbitRadius = R * ring.radiusRatio;
        } else {
          p.angle += p.angularSpeed * dt;
        }
        p.x = Math.cos(p.angle) * p.orbitRadius;
        p.y = Math.sin(p.angle) * p.orbitRadius;
        p.energy = damp(p.energy, p.active ? 1 : 0, p.active ? 16 : 6, dt);
        p.active = false;

        if (this.mode === STATES.PLAYING) {
          p.life -= dt;
          if (p.life <= 0) {
            this.effects.spawnBurst(p.x, p.y, 12, P.patinaBright, 40, 120, 1.5, 3, 0.25, 0.5);
            this.prisms.splice(i, 1);
          }
        }
      }
    }

    _computeBeamGeometry(maxLen, trackStats) {
      const col = this.collimator;
      col.activeBeams = [];
      col.prismHitActive = false;

      if (col.focus < 0.08) return;

      const startDist = CFG.apertureRadius + 10;
      const dx = Math.cos(col.angle);
      const dy = Math.sin(col.angle);
      const x1 = dx * startDist;
      const y1 = dy * startDist;
      let endX = dx * maxLen;
      let endY = dy * maxLen;

      // Check if main beam intercepts any Prism Relay
      let hitPrism = null;
      let bestT = Infinity;

      for (let i = 0; i < this.prisms.length; i++) {
        const p = this.prisms[i];
        const hit = pointToSegment(p.x, p.y, x1, y1, endX, endY);
        if (hit.dist <= p.radius + 9 && hit.t < bestT && hit.t > 0.02) {
          bestT = hit.t;
          hitPrism = p;
        }
      }

      const mainWidth = lerp(CFG.beamMaxWidth, CFG.beamMinWidth, col.focus);
      const mainPower = clamp((col.focus - 0.06) / 0.94, 0, 1);

      if (hitPrism) {
        endX = hitPrism.x;
        endY = hitPrism.y;
        const wasActive = hitPrism.energy > 0.3;
        hitPrism.active = true;
        col.prismHitActive = true;

        if (trackStats && !wasActive) {
          this.prismRefracts += 1;
          this.effects.spawnText(hitPrism.x, hitPrism.y - 26, 'REFRACT!', P.patinaBright, 1.05);
          this.audio.playPrismChime();
        }

        // Twin refracted super-beams fan out across the chamber!
        const splitLen = this.renderer.chamberRadius * 1.12;
        [-hitPrism.splitSpread, hitPrism.splitSpread].forEach((offset) => {
          const sa = col.angle + offset;
          col.activeBeams.push({
            x1: hitPrism.x,
            y1: hitPrism.y,
            x2: hitPrism.x + Math.cos(sa) * splitLen,
            y2: hitPrism.y + Math.sin(sa) * splitLen,
            width: mainWidth * 1.08,
            power: Math.min(1, mainPower * 1.25),
            refracted: true,
          });
        });
      }

      col.activeBeams.unshift({
        x1,
        y1,
        x2: endX,
        y2: endY,
        width: mainWidth,
        power: mainPower,
        refracted: false,
      });
    }

    _solveAndApplyBeams(dt) {
      const col = this.collimator;
      const beamLen = this.renderer.chamberRadius * 1.22;
      this._computeBeamGeometry(beamLen, true);

      if (col.activeBeams.length === 0) return;

      if (col.prismHitActive) {
        col.flux = Math.min(CFG.fluxMax, col.flux + CFG.fluxPerPrismTick * dt);
      }

      const dpsBase = CFG.beamBaseDps * (0.4 + 0.9 * col.focus);

      for (let bIdx = 0; bIdx < col.activeBeams.length; bIdx++) {
        const b = col.activeBeams[bIdx];
        const dps = b.refracted ? dpsBase * CFG.prismDamageBonus : dpsBase;
        const beamHalf = b.width * 0.72;

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const hit = pointToSegment(e.x, e.y, b.x1, b.y1, b.x2, b.y2);
          if (hit.dist <= e.radius + beamHalf) {
            // Apply continuous thermal damage
            e.hp -= dps * dt;
            e.hitFlash = 0.09;

            // Gentle knockback from beam pressure
            const bAngle = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
            const push = (e.typeKey === 'BULWARK' ? 18 : e.typeKey === 'MONOLITH' ? 4 : 42) * dt;
            e.x += Math.cos(bAngle) * push;
            e.y += Math.sin(bAngle) * push;

            if (Math.random() < 0.6) {
              this.effects.spawnDirectionalSparks(
                hit.cx,
                hit.cy,
                bAngle + Math.PI,
                0.9,
                1,
                b.refracted ? P.patinaBright : P.gold,
                70,
                190
              );
            }

            if (e.hp <= 0) {
              this._killEnemy(i, b.refracted);
            }
          }
        }
      }
    }

    _updateHorizontalBeams(dt) {
      const R = this.renderer.chamberRadius;
      this.hBeamTimer -= dt;
      if (this.hBeamTimer <= 0 && this.horizontalBeams.length < 3) {
        this.hBeamTimer = Math.max(2.0, 4.0 - (this.wave - 1) * 0.22);
        let dir = Math.random() < 0.5 ? 1 : -1;
        let y;
        // Prioritize spawning a beam aimed toward an active Target Aperture so puzzle is always playable
        if (this.targetApertures && this.targetApertures.length > 0 && Math.random() < 0.7) {
          const ta = this.targetApertures[Math.floor(Math.random() * this.targetApertures.length)];
          y = ta.y;
          dir = ta.side; // travels from opposite wall toward target aperture
        } else {
          const laneSign = Math.random() < 0.5 ? -1 : 1;
          y = laneSign * rand(CFG.coreRadius + 34, R * 0.76);
        }
        this.horizontalBeams.push(EC.Entities.createHorizontalBeam(y, dir, R, this.wave));
      }

      for (let i = this.horizontalBeams.length - 1; i >= 0; i--) {
        const hb = this.horizontalBeams[i];
        if (!hb.active) {
          hb.telegraph -= dt;
          if (hb.telegraph <= 0) {
            hb.active = true;
            this.effects.spawnDirectionalSparks(
              hb.startX,
              hb.y,
              hb.dir > 0 ? 0 : Math.PI,
              0.45,
              10,
              '#ff8c1a',
              110,
              260
            );
          }
          continue;
        }

        // Advance horizontal particle beam
        hb.headX += hb.dir * hb.speed * dt;
        const traveled = Math.abs(hb.headX - hb.startX);
        if (traveled > hb.length) {
          hb.tailX = hb.headX - hb.dir * hb.length;
        }

        // Check Cinder-Hearth Collimator Gate narrowing
        const gate = this.cinderGate;
        if (gate && !hb.collimated) {
          const crossed = (hb.dir > 0 && hb.headX >= gate.x && hb.tailX <= gate.x) ||
                          (hb.dir < 0 && hb.headX <= gate.x && hb.tailX >= gate.x);
          if (crossed && Math.abs(hb.y - gate.y) <= gate.gap * 0.5 + hb.width * 0.5) {
            hb.collimated = true;
            const tightFactor = clamp(1 - (gate.gap - gate.minGap) / (gate.maxGap - gate.minGap), 0.15, 1);
            hb.width = Math.max(4, hb.width * lerp(0.75, 0.36, tightFactor));
            hb.dps *= lerp(1.35, 2.1, tightFactor);
            gate.flash = 0.38;
            this._addScore(Math.round(120 * this.combo));
            this.collimator.flux = Math.min(CFG.fluxMax, this.collimator.flux + 8);
            this.effects.spawnBurst(gate.x, hb.y, 14, '#fff0b3', 80, 220, 1.5, 3.2, 0.2, 0.45);
            this.effects.spawnText(gate.x, hb.y - 18, 'COLLIMATED!', P.gold, 1.0);
            this.audio.playPrismChime();
          }
        }

        // Visible trailing orange particles along the beam wake
        if (Math.random() < 0.85) {
          const px = lerp(hb.tailX, hb.headX, Math.random());
          const py = hb.y + rand(-hb.width * 0.45, hb.width * 0.45);
          this.effects.spawnSpark(
            px,
            py,
            -hb.dir * rand(30, 110),
            rand(-38, 38),
            Math.random() < 0.35 ? '#ffd166' : '#ff7b1a',
            rand(1.6, 3.6),
            rand(0.18, 0.42),
            2.6
          );
        }

        // Collision detection: horizontal beam segment vs enemies
        const beamHalf = hb.width * 0.65;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const hit = pointToSegment(e.x, e.y, hb.tailX, hb.y, hb.headX, hb.y);
          if (hit.dist <= e.radius + beamHalf) {
            e.hp -= hb.dps * dt;
            e.hitFlash = 0.08;
            e.x += hb.dir * 38 * dt;

            if (Math.random() < 0.7) {
              this.effects.spawnDirectionalSparks(
                hit.cx,
                hit.cy,
                hb.dir > 0 ? 0 : Math.PI,
                0.7,
                2,
                '#ff922b',
                90,
                220
              );
            }

            if (e.hp <= 0) {
              this._killEnemy(j, false);
            }
          }
        }

        // Collision detection: horizontal beam vs Prism Relays
        for (let pIdx = 0; pIdx < this.prisms.length; pIdx++) {
          const p = this.prisms[pIdx];
          const hit = pointToSegment(p.x, p.y, hb.tailX, hb.y, hb.headX, hb.y);
          if (hit.dist <= p.radius + beamHalf) {
            p.active = true;
            if (!hb.hitSet.has(p)) {
              hb.hitSet.add(p);
              this.effects.spawnBurst(p.x, p.y, 10, '#ffd166', 60, 170, 1.5, 3.2, 0.2, 0.45);
              this.audio.playPrismChime();
            }
          }
        }

        // Collision detection: horizontal beam vs Target Apertures
        for (let tIdx = 0; tIdx < this.targetApertures.length; tIdx++) {
          const ta = this.targetApertures[tIdx];
          if (ta.activated) continue;
          const hit = pointToSegment(ta.x, ta.y, hb.tailX, hb.y, hb.headX, hb.y);
          if (hit.dist <= ta.slitHalf + hb.width * 0.4) {
            if (hb.collimated) {
              ta.alignment = Math.min(1, ta.alignment + (this.wave === 1 ? 4.5 : 2.6) * dt);
              ta.flash = 0.14;
              if (ta.alignment >= 1 && !ta.activated) {
                ta.activated = true;
                const pts = Math.round(350 * this.combo);
                this._addScore(pts);
                this._bumpCombo(0.6);
                this.collimator.flux = Math.min(CFG.fluxMax, this.collimator.flux + 25);
                this.effects.spawnBurst(ta.x, ta.y, 26, P.patinaBright, 80, 260, 2, 4, 0.25, 0.6);
                this.effects.spawnRing(ta.x, ta.y, 12, 64, P.gold, 3, 0.5);
                this.effects.spawnText(ta.x, ta.y - 24, `TARGET ACTIVATED +${pts}`, P.patinaBright, 1.1);
                this.audio.playPrismChime();

                // Completing the introductory target puzzle triggers Level 1 Victory
                if (this.wave === 1) {
                  this._triggerLevelVictory();
                } else {
                  const allActivated = this.targetApertures.every((t) => t.activated);
                  if (allActivated) {
                    this._triggerLevelVictory();
                  } else {
                    this.waveKills += 3;
                  }
                }
              }
            } else if (!hb.hitSet.has(ta)) {
              hb.hitSet.add(ta);
              this.effects.spawnText(ta.x, ta.y - 20, 'NARROW BEAM!', P.amber, 0.85);
            }
          }
        }

        // Remove once tail exits the chamber
        if ((hb.dir > 0 && hb.tailX > hb.endX) || (hb.dir < 0 && hb.tailX < hb.endX)) {
          this.horizontalBeams.splice(i, 1);
        }
      }
    }

    _updateTargetApertures(dt) {
      const R = this.renderer.chamberRadius;
      const desiredTargets = this.wave === 1 ? 1 : 3;
      while (this.targetApertures.length < desiredTargets) {
        const hasLeft = this.targetApertures.some((t) => t.side === -1);
        const side = hasLeft ? 1 : -1;
        const laneSign = Math.random() < 0.5 ? -1 : 1;
        const y = laneSign * rand(CFG.coreRadius + 38, R * 0.72);
        const ta = EC.Entities.createTargetAperture(side, y, R);
        if (this.wave === 1) ta.slitHalf = 14; // forgiving introductory slit
        this.targetApertures.push(ta);
      }

      for (let i = this.targetApertures.length - 1; i >= 0; i--) {
        const ta = this.targetApertures[i];
        if (ta.flash > 0) ta.flash = Math.max(0, ta.flash - dt);
        if (ta.activated) {
          ta.alignment = 1;
          continue;
        }
        // Gentle alignment decay when not actively receiving collimated rays
        if (ta.flash <= 0 && ta.alignment > 0) {
          ta.alignment = Math.max(0, ta.alignment - 0.05 * dt);
        }
      }
    }

    _updateCharcoalDrafts(dt) {
      if (this.wave < 2) return;
      const R = this.renderer.chamberRadius;
      const maxDrafts = this.wave === 2 ? 2 : 3;
      this.draftTimer -= dt;
      if (this.draftTimer <= 0 && this.charcoalDrafts.length < maxDrafts) {
        this.draftTimer = Math.max(2.8, 4.6 - (this.wave - 2) * 0.3);
        const dir = Math.random() < 0.5 ? 1 : -1;
        const laneSign = Math.random() < 0.5 ? -1 : 1;
        // Keep drafts outside the stationary central core so the puzzle stays fair and solvable
        const y = laneSign * rand(CFG.coreRadius + 40, R * 0.72);
        this.charcoalDrafts.push(EC.Entities.createCharcoalDraft(y, dir, R, this.wave));
      }

      const gate = this.cinderGate;
      for (let i = this.charcoalDrafts.length - 1; i >= 0; i--) {
        const d = this.charcoalDrafts[i];
        if (d.telegraph > 0) {
          d.telegraph -= dt;
          continue;
        }
        d.x += d.dir * d.speed * dt;
        d.phase += dt * 4.5;

        // Visible ash/wind particles trailing the dying charcoal draft
        if (Math.random() < 0.65) {
          this.effects.spawnSpark(
            d.x - d.dir * rand(4, 24),
            d.y + rand(-d.radius * 0.7, d.radius * 0.7),
            -d.dir * rand(25, 70),
            rand(-18, 18),
            Math.random() < 0.3 ? '#9a4628' : '#5c4b41',
            rand(1.5, 3.2),
            rand(0.22, 0.45),
            2.0
          );
        }

        // Collision detection: contact with Cinder-Hearth Collimator Gate or Core triggers failure
        const hitGate = gate && Math.hypot(d.x - gate.x, d.y - gate.y) <= d.radius + 16;
        const hitCore = Math.hypot(d.x, d.y) <= d.radius + CFG.coreRadius;
        if (hitGate || hitCore) {
          this.damageFlash = 1.0;
          this.shakeMag = 16;
          this.effects.spawnBurst(d.x, d.y, 28, P.crimson, 90, 260, 2, 4.5, 0.25, 0.6);
          this.effects.spawnText(d.x, d.y - 18, 'CHARCOAL DRAFT!', P.crimsonBright, 1.2);
          this.audio.playCoreHit();
          this._triggerGameOver();
          return;
        }

        if ((d.dir > 0 && d.x > R * 1.22) || (d.dir < 0 && d.x < -R * 1.22)) {
          this.charcoalDrafts.splice(i, 1);
        }
      }
    }

    _updateNova(dt) {
      const nova = this.collimator.novaWave;
      if (!nova) return;

      nova.radius += this.renderer.chamberRadius * 2.1 * dt;

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (nova.hitSet.has(e)) continue;
        const d = Math.hypot(e.x, e.y);
        if (d <= nova.radius + e.radius) {
          nova.hitSet.add(e);
          e.hp -= e.typeKey === 'MONOLITH' ? 130 : 999;
          e.hitFlash = 0.2;
          if (e.hp <= 0) {
            this._killEnemy(i, true);
          } else {
            this.effects.spawnBurst(e.x, e.y, 18, P.patinaBright, 90, 240, 2, 4, 0.25, 0.55);
          }
        }
      }

      if (nova.radius >= nova.maxRadius) {
        this.collimator.novaWave = null;
      }
    }

    _updateSpawner(dt) {
      const hasBoss = this.enemies.some((e) => e.typeKey === 'MONOLITH');
      if (this.wave % 3 === 0 && this.bossSpawnedForWave !== this.wave && this.waveKills >= Math.floor(this.waveQuota * 0.45)) {
        this.bossSpawnedForWave = this.wave;
        const a = Math.random() * TAU;
        this.enemies.push(EC.Entities.createEnemy('MONOLITH', a, this.renderer.chamberRadius * 1.06, this.wave));
        this.ui.showStageBanner('WARNING · CONVERGENCE', 'SOLAR MONOLITH');
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer > 0) return;

      const cap = this.wave === 1 ? 3 : 7 + this.wave * 2;
      if (this.enemies.length >= cap) {
        this.spawnTimer = 0.4;
        return;
      }

      const interval = this.wave === 1 ? 3.2 : Math.max(0.58, 1.95 - (this.wave - 1) * 0.14);
      this.spawnTimer = hasBoss ? interval * 1.45 : interval;

      const r = this.renderer.chamberRadius * 1.08;
      const a = Math.random() * TAU;
      const roll = Math.random();

      let typeKey = 'CINDER';
      if (this.wave >= 2 && roll > 0.62 && roll <= 0.84) typeKey = 'SPLITTER';
      else if (this.wave >= 2 && roll > 0.84 && roll <= 0.94) typeKey = 'SIPHON';
      else if (this.wave >= 3 && roll > 0.94) typeKey = 'BULWARK';
      else if (this.wave >= 4 && roll > 0.45 && roll <= 0.62) typeKey = 'BULWARK';

      this.enemies.push(EC.Entities.createEnemy(typeKey, a, r, this.wave));
    }

    _updateEnemies(dt) {
      const col = this.collimator;

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.spin += e.spinSpeed * dt;
        e.swayPhase += dt * 2.1;

        const dist = Math.hypot(e.x, e.y);
        const dirToCore = Math.atan2(-e.y, -e.x);

        if (e.typeKey === 'MONOLITH') {
          // Orbits menacingly and spirals slowly inward
          const targetR = Math.max(CFG.coreRadius + e.radius + 8, dist - e.speed * 0.35 * dt);
          const curA = Math.atan2(e.y, e.x) + e.orbitDir * 0.42 * dt;
          e.x = Math.cos(curA) * targetR;
          e.y = Math.sin(curA) * targetR;
        } else {
          const sway = Math.sin(e.swayPhase) * e.swayAmp;
          const moveAngle = dirToCore + sway * 0.38;
          e.x += Math.cos(moveAngle) * e.speed * dt;
          e.y += Math.sin(moveAngle) * e.speed * dt;
        }

        // Core collision
        if (Math.hypot(e.x, e.y) <= CFG.coreRadius + e.radius + 6) {
          this._damageCore(e);
          this.enemies.splice(i, 1);
        }
      }

      // Passive flux siphon warning if SIPHON gets close
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.typeKey === 'SIPHON' && Math.hypot(e.x, e.y) < this.renderer.chamberRadius * 0.55) {
          col.flux = Math.max(0, col.flux - 4.5 * dt);
        }
      }
    }

    _killEnemy(index, refractedKill) {
      const e = this.enemies[index];
      if (!e) return;
      this.enemies.splice(index, 1);

      const big = e.typeKey === 'BULWARK' || e.typeKey === 'MONOLITH' || e.typeKey === 'SPLITTER';
      const bonusMult = refractedKill ? 1.5 : 1.0;
      const pts = Math.round(e.score * this.combo * bonusMult);
      this._addScore(pts);
      this._bumpCombo(e.typeKey === 'MONOLITH' ? 1.2 : refractedKill ? 0.45 : 0.25);

      this.collimator.flux = Math.min(CFG.fluxMax, this.collimator.flux + CFG.fluxPerKill * (big ? 1.8 : 1));

      this.effects.spawnBurst(
        e.x,
        e.y,
        e.typeKey === 'MONOLITH' ? 42 : big ? 22 : 14,
        refractedKill ? P.patinaBright : e.typeKey === 'SIPHON' ? P.siphonBright : P.gold,
        60,
        e.typeKey === 'MONOLITH' ? 340 : 210,
        1.5,
        e.typeKey === 'MONOLITH' ? 4.8 : 3.4,
        0.22,
        e.typeKey === 'MONOLITH' ? 0.78 : 0.5
      );
      this.effects.spawnRing(
        e.x,
        e.y,
        e.radius * 0.6,
        e.radius * (big ? 2.8 : 2.1),
        refractedKill ? P.patinaBright : P.amber,
        big ? 3.2 : 2,
        0.38
      );
      this.effects.spawnText(
        e.x,
        e.y - 10,
        `+${pts}`,
        refractedKill ? P.patinaBright : P.gold,
        e.typeKey === 'MONOLITH' ? 1.4 : big ? 1.1 : 0.92
      );

      // Splitter spawns two fast Cinder Shards
      if (e.typeKey === 'SPLITTER') {
        const baseA = Math.atan2(e.y, e.x);
        const r = Math.hypot(e.x, e.y);
        [-0.22, 0.22].forEach((offset) => {
          this.enemies.push(EC.Entities.createEnemy('SHARD', baseA + offset, r + 6, this.wave));
        });
      }

      // Drop harvestable Ember Motes
      if (this.motes.length < CFG.maxMotes) {
        const dropCount = Math.min(e.motes, CFG.maxMotes - this.motes.length);
        for (let k = 0; k < dropCount; k++) {
          const a = Math.random() * TAU;
          const spd = rand(30, 85);
          this.motes.push(
            EC.Entities.createEmberMote(
              e.x,
              e.y,
              Math.cos(a) * spd,
              Math.sin(a) * spd,
              e.typeKey === 'MONOLITH' ? 2 : 1
            )
          );
        }
      }

      this.shakeMag = Math.max(this.shakeMag, e.typeKey === 'MONOLITH' ? 15 : big ? 6 : 3.2);
      if (e.typeKey === 'MONOLITH') this.hitStopTimer = 0.085;
      else if (e.typeKey === 'BULWARK') this.hitStopTimer = 0.032;

      this.audio.playEnemyKill(big);

      // Advance stage progress
      this.waveKills += 1;
      if (this.waveKills >= this.waveQuota) {
        this._advanceWave();
      }
    }

    _triggerLevelVictory() {
      this.mode = STATES.VICTORY;
      this.pointerDown = false;
      this.audio.updateBeam(0, 0, false, false);
      const bonus = 500 * this.wave;
      this.lastStageBonus = bonus;
      this._addScore(bonus);

      // Celebratory victory animations
      const R = this.renderer.chamberRadius;
      this.effects.spawnRing(0, 0, 24, R * 0.95, P.gold, 4.5, 0.8);
      this.effects.spawnRing(0, 0, 12, R * 0.72, P.patinaBright, 3.5, 0.65);
      this.effects.spawnBurst(0, 0, 36, P.gold, 120, 340, 2, 4.5, 0.35, 0.85);
      this.effects.spawnText(0, -68, `STAGE ${EC.Math.pad2(this.wave)} COMPLETE! +${bonus}`, P.gold, 1.3);
      this.audio.playStageUp();

      this.ui.onStateChange(this.mode, this);
    }

    continueToNextStage() {
      this.audio.unlock();
      this.mode = STATES.PLAYING;
      this.enemies = [];
      this.horizontalBeams = [];
      this.targetApertures = [];
      this.charcoalDrafts = [];
      this._advanceWave();
      this.ui.onStateChange(this.mode, this);
      this._syncHUD(true);
    }

    _advanceWave() {
      this.wave += 1;
      this.waveKills = 0;
      this.waveQuota = this._quotaForWave(this.wave);

      // Reward clean wave completion with slight core cooling & flux bump
      this.collimator.heat = Math.max(0, this.collimator.heat - 0.35);
      this.collimator.flux = Math.min(CFG.fluxMax, this.collimator.flux + 18);

      this.effects.spawnRing(0, 0, CFG.apertureRadius, this.renderer.chamberRadius * 0.95, P.gold, 3, 0.72);
      this.ui.showStageBanner('ALIGNMENT SEQUENCE', `STAGE ${EC.Math.pad2(this.wave)}`);
      this.audio.playStageUp();
    }

    _damageCore(enemy) {
      const col = this.collimator;
      if (col.invulnTimer > 0) return;

      col.integrity = Math.max(0, col.integrity - enemy.damage);
      col.invulnTimer = CFG.invulnDuration;
      this.combo = 1.0;
      this.comboTimer = 0;
      this.damageFlash = 1.0;
      this.shakeMag = Math.max(this.shakeMag, 12);

      this.effects.spawnBurst(enemy.x, enemy.y, 24, P.crimson, 80, 260, 2, 4.2, 0.25, 0.55);
      this.effects.spawnRing(0, 0, CFG.coreRadius, CFG.apertureRadius + 90, P.crimson, 4, 0.5);
      this.audio.playCoreHit();

      if (col.integrity <= 0) {
        this._triggerGameOver();
      }
    }

    _triggerGameOver() {
      this.mode = STATES.GAMEOVER;
      this.pointerDown = false;
      this.audio.updateBeam(0, 0, false, false);
      if (this.newBestFlag || this.score > this.bestScore) {
        this.bestScore = Math.max(this.bestScore, Math.floor(this.score));
        this._saveBestScore(this.bestScore);
        this.newBestFlag = true;
      }
      this.ui.onStateChange(this.mode, this);
    }

    _addScore(pts) {
      this.score += pts;
      if (this.score > this.bestScore) {
        this.bestScore = Math.floor(this.score);
        this.newBestFlag = true;
      }
    }

    _bumpCombo(amount) {
      this.combo = clamp(this.combo + amount, 1.0, CFG.comboMax);
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.comboTimer = CFG.comboTimeout;
    }

    _updateCombo(dt) {
      if (this.combo > 1.0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = Math.max(1.0, this.combo - 0.5 * dt * 2.5);
        }
      }
    }

    _syncHUD(force) {
      if (!force && this.mode !== STATES.PLAYING) return;
      const litTargets = this.targetApertures ? this.targetApertures.filter((t) => t.activated).length : 0;
      const totalTargets = this.targetApertures ? this.targetApertures.length : 1;
      let objectiveText = `STAGE ${EC.Math.pad2(this.wave)} · ALIGN TARGETS (${litTargets}/${totalTargets})`;
      if (this.wave === 1) {
        const gate = this.cinderGate;
        if (gate && gate.blocked) {
          objectiveText = 'HINT: Move Collimator away from center core (I / K or Drag)';
        } else if (gate && gate.validPosition) {
          objectiveText = 'ALIGNED! Hold steady for the orange particle beam to activate Target';
        } else if (gate && gate.alignedTarget && gate.gap > 56) {
          objectiveText = 'HINT: Narrow the slit (J / L or Mouse Wheel) to collimate beam';
        } else {
          objectiveText = 'OBJECTIVE: Drag / I-K Collimator to Target & Narrow Slit (J-L / Wheel)';
        }
      }

      const hasDraft = this.charcoalDrafts && this.charcoalDrafts.length > 0;
      const hazardWarning = this.collimator.overheated
        ? '⚠ THERMAL OVERHEAT — RELEASE TO VENT'
        : hasDraft
          ? '⚠ CHARCOAL DRAFT INCOMING — DODGE!'
          : '';

      this.ui.updateHUD({
        score: this.score,
        best: this.bestScore,
        combo: this.combo,
        wave: this.wave,
        puzzleProgress: `${litTargets}/${totalTargets}`,
        waveProgress: clamp(litTargets / Math.max(1, totalTargets), 0, 1),
        objectiveText,
        hazardWarning,
        flux: clamp(this.collimator.flux / CFG.fluxMax, 0, 1),
        heat: clamp(this.collimator.heat, 0, 1),
        overheated: this.collimator.overheated,
        integrity: this.collimator.integrity,
        maxIntegrity: CFG.maxIntegrity,
      });
    }

    render() {
      this.renderer.render({
        mode: this.mode,
        time: this.time,
        wave: this.wave,
        collimator: this.collimator,
        motes: this.motes,
        prisms: this.prisms,
        enemies: this.enemies,
        horizontalBeams: this.horizontalBeams,
        targetApertures: this.targetApertures,
        charcoalDrafts: this.charcoalDrafts,
        puzzleRings: this.puzzleRings,
        cinderGate: this.cinderGate,
        effects: this.effects,
        shakeX: this.shakeX,
        shakeY: this.shakeY,
        damageFlash: this.damageFlash,
        pointerWorld: this.pointerActive ? this.pointerWorld : null,
      });
    }

    _updatePointerCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerWorld.x = clientX - rect.left - this.renderer.centerX;
      this.pointerWorld.y = clientY - rect.top - this.renderer.centerY;
      this.pointerActive = true;
    }

    _bindEvents() {
      window.addEventListener('resize', () => this.resize());

      this.canvas.addEventListener('pointermove', (e) => {
        this._updatePointerCoords(e.clientX, e.clientY);
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        this.audio.unlock();
        this._updatePointerCoords(e.clientX, e.clientY);
        if (this.mode !== STATES.PLAYING) return;

        if (e.button === 2) {
          this.triggerNova();
        } else if (e.button === 0) {
          const gate = this.cinderGate;
          if (gate && Math.abs(this.pointerWorld.x - gate.x) <= 26 && Math.abs(this.pointerWorld.y - gate.y) <= gate.gap * 0.5 + 24) {
            gate.dragging = true;
          } else {
            this.pointerDown = true;
          }
        }
      });

      window.addEventListener('pointerup', (e) => {
        if (e.button === 0) {
          this.pointerDown = false;
          if (this.cinderGate) this.cinderGate.dragging = false;
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.mode !== STATES.PLAYING || !this.cinderGate) return;
        e.preventDefault();
        this.cinderGate.targetGap = clamp(
          this.cinderGate.targetGap + Math.sign(e.deltaY) * 8,
          this.cinderGate.minGap,
          this.cinderGate.maxGap
        );
      }, { passive: false });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('keydown', (e) => {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        this.audio.unlock();
        this.keys.add(e.code);

        if (e.repeat) return;

        if (e.code === 'KeyP' || e.code === 'Escape') {
          if (this.mode === STATES.PLAYING || this.mode === STATES.PAUSED) {
            this.togglePause();
          }
        } else if (e.code === 'KeyM') {
          const muted = this.toggleMute();
          this.ui.setMutedIcon(muted);
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
          this.triggerNova();
        } else if (e.code === 'KeyR' && (this.mode === STATES.PLAYING || this.mode === STATES.PAUSED || this.mode === STATES.VICTORY || this.mode === STATES.GAMEOVER)) {
          this.startNewRun();
        } else if (e.code === 'Enter' && this.mode === STATES.TITLE) {
          this.startNewRun();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.pointerDown = false;
        this.keys.clear();
      });
    }
  }

  EC.Game = Game;
})(window.EmberCollimator);
