/* ============================================================================
   G1582: EMBER COLLIMATOR — Entity Factories
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  const { rand, TAU } = EC.Math;

  function createCollimator() {
    return {
      angle: -Math.PI / 2,
      targetAngle: -Math.PI / 2,
      focus: 0,           // 0 = wide collector cone, 1 = tight collimated beam
      heat: 0,            // 0..1 thermal load
      overheated: false,
      flux: 35,           // start with partial flux so player sees gauge working
      integrity: EC.CONFIG.maxIntegrity,
      invulnTimer: 0,
      ventFlash: 0,
      recoil: 0,
      firing: false,
      prismHitActive: false,
      pulseTimer: 0,
      novaWave: null,     // { radius, maxRadius, hitSet }
      activeBeams: [],    // array of { x1, y1, x2, y2, width, power, refracted }
    };
  }

  function createEmberMote(x, y, vx, vy, value) {
    return {
      x,
      y,
      vx: vx || 0,
      vy: vy || 0,
      radius: value > 1 ? 7.5 : 5.5,
      value: value || 1,
      phase: rand(0, TAU),
      captured: false,
      life: 16,
      maxLife: 16,
    };
  }

  function createPrismRelay(angle, orbitRadius) {
    return {
      angle,
      orbitRadius,
      angularSpeed: rand(0.11, 0.2) * (Math.random() < 0.5 ? 1 : -1),
      radius: 21,
      x: Math.cos(angle) * orbitRadius,
      y: Math.sin(angle) * orbitRadius,
      spin: rand(0, TAU),
      energy: 0,        // 0..1 lit glow when struck by beam
      active: false,
      age: 0,
      life: 22,
      maxLife: 22,
      splitSpread: 0.42, // radians spread for twin refracted rays
    };
  }

  function createEnemy(typeKey, spawnAngle, spawnRadius, stage) {
    const spec = EC.ENEMY_TYPES[typeKey];
    const hpScale = 1 + (stage - 1) * 0.14;
    const speedScale = 1 + Math.min(stage - 1, 10) * 0.055;

    const enemy = {
      typeKey,
      id: spec.id,
      x: Math.cos(spawnAngle) * spawnRadius,
      y: Math.sin(spawnAngle) * spawnRadius,
      vx: 0,
      vy: 0,
      angle: spawnAngle + Math.PI,
      spin: rand(0, TAU),
      spinSpeed: rand(-1.4, 1.4),
      radius: spec.radius,
      hp: Math.round(spec.hp * hpScale),
      maxHp: Math.round(spec.hp * hpScale),
      speed: spec.speed * speedScale,
      score: spec.score,
      damage: spec.damage,
      motes: spec.motes,
      hitFlash: 0,
      burnTimer: 0,
      swayPhase: rand(0, TAU),
      swayAmp: typeKey === 'CINDER' ? 0.35 : typeKey === 'SIPHON' ? 0.85 : 0.18,
      sides: typeKey === 'BULWARK' ? 6 : typeKey === 'SPLITTER' ? 4 : typeKey === 'MONOLITH' ? 8 : 5,
      shieldAngle: rand(0, TAU),
      seed: rand(0, 1000),
    };

    if (typeKey === 'MONOLITH') {
      enemy.orbitDir = Math.random() < 0.5 ? 1 : -1;
      enemy.hp = Math.round(spec.hp * (1 + (stage - 3) * 0.18));
      enemy.maxHp = enemy.hp;
    }

    return enemy;
  }

  function createHorizontalBeam(y, dir, chamberRadius, stage) {
    const startX = -dir * (chamberRadius * 1.12);
    const endX = dir * (chamberRadius * 1.18);
    return {
      y,
      dir, // 1 = left-to-right, -1 = right-to-left
      startX,
      endX,
      headX: startX,
      tailX: startX,
      length: clampLength(chamberRadius * 0.42, 110, 220),
      speed: 540 + Math.min(stage - 1, 8) * 32,
      width: 12,
      dps: 58 + (stage - 1) * 8,
      telegraph: 0.72,
      maxTelegraph: 0.72,
      active: false,
      hitSet: new Set(),
    };
  }

  function clampLength(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function createCinderCollimatorGate() {
    return {
      x: 0,
      y: -95,
      targetY: -95,
      gap: 64,
      targetGap: 64,
      minGap: 20,
      maxGap: 124,
      dragging: false,
      flash: 0,
    };
  }

  function createTargetAperture(side, y, chamberRadius) {
    return {
      side, // -1 = left wall, 1 = right wall
      x: side * (chamberRadius * 0.86),
      y,
      radius: 22,
      slitHalf: 10,
      alignment: 0, // 0..1 visible alignment indicator
      activated: false,
      flash: 0,
    };
  }

  function createCharcoalDraft(y, dir, chamberRadius, stage) {
    return {
      x: -dir * (chamberRadius * 1.05),
      y,
      dir,
      speed: 135 + Math.min(stage - 2, 6) * 18,
      radius: 18,
      length: 76,
      phase: rand(0, TAU),
      telegraph: 0.85,
    };
  }

  EC.Entities = {
    createCollimator,
    createEmberMote,
    createPrismRelay,
    createEnemy,
    createHorizontalBeam,
    createCinderCollimatorGate,
    createTargetAperture,
    createCharcoalDraft,
  };
})(window.EmberCollimator);
