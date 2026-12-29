/* ============================================================================
   G1582: EMBER COLLIMATOR — Constants, Palette & Tuning
   ============================================================================ */

window.EmberCollimator = window.EmberCollimator || {};

(function (EC) {
  'use strict';

  EC.GAME_STATES = {
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    VICTORY: 'victory',
    GAMEOVER: 'gameover',
  };

  EC.PALETTE = {
    obsidian: '#090604',
    basalt: '#140e0a',
    emberDark: '#23160d',
    brass: '#c98a3b',
    brassLight: '#f0c272',
    brassDark: '#6b441a',
    copper: '#c85a17',
    amber: '#f59e0b',
    gold: '#ffd166',
    whiteHot: '#fff8e7',
    patina: '#48a9a6',
    patinaBright: '#9ef0e8',
    patinaDark: '#1c4f4e',
    crimson: '#ef4444',
    crimsonBright: '#ff9685',
    slag: '#3a302b',
    slagEdge: '#8a5a44',
    siphon: '#7c6bf0',
    siphonBright: '#c9c2ff',
    ash: '#5c4b41',
  };

  EC.CONFIG = {
    storageKey: 'g1582_ember_collimator_best_v1',
    fixedDtCap: 0.05,

    // Chamber geometry (relative to min(width, height) * 0.5)
    chamberRadiusRatio: 0.9,
    coreRadius: 34,
    apertureRadius: 62,

    // Collimator mechanics
    maxIntegrity: 5,
    focusRiseRate: 4.4,       // speed focusing into tight beam
    focusFallRate: 3.1,       // speed widening back into collector cone
    aimKeyTurnRate: 2.9,      // rad/s when using A/D or arrows

    // Wide collector cone (when released / diffuse)
    coneHalfAngle: 0.58,      // radians (~66° total arc)
    coneRangeRatio: 0.72,     // relative to chamberRadius
    motePullAccel: 760,
    moteMaxSpeed: 420,
    moteCaptureRadius: 42,

    // Collimated beam (when holding fire / Space)
    beamMinWidth: 11,
    beamMaxWidth: 26,
    beamBaseDps: 88,          // damage/sec at full focus
    prismDamageBonus: 1.75,   // damage multiplier on refracted beams

    // Thermal / Heat loop
    heatBuildRate: 0.28,      // per second while collimating
    heatCoolRate: 0.42,       // per second when released
    overheatCoolRate: 0.34,   // per second while locked out
    overheatThreshold: 1.0,
    overheatRecoverAt: 0.2,
    perfectVentMin: 0.62,     // release above this heat for Perfect Vent bonus
    perfectVentMax: 0.99,

    // Flux Nova (RMB / Shift / E)
    fluxMax: 100,
    fluxPerEmber: 11,
    fluxPerKill: 7,
    fluxPerPrismTick: 9,
    novaRadiusRatio: 1.15,

    // Combo / Coherence
    comboTimeout: 4.2,
    comboMax: 8.0,

    // Entities caps
    maxMotes: 34,
    maxPrisms: 3,
    invulnDuration: 1.15,
  };

  EC.ENEMY_TYPES = {
    CINDER: {
      id: 'cinder',
      hp: 26,
      radius: 17,
      speed: 70,
      score: 100,
      damage: 1,
      motes: 1,
    },
    SPLITTER: {
      id: 'splitter',
      hp: 42,
      radius: 22,
      speed: 52,
      score: 175,
      damage: 1,
      motes: 2,
    },
    SHARD: {
      id: 'shard',
      hp: 15,
      radius: 11,
      speed: 108,
      score: 65,
      damage: 1,
      motes: 1,
    },
    BULWARK: {
      id: 'bulwark',
      hp: 96,
      radius: 27,
      speed: 38,
      score: 260,
      damage: 1,
      motes: 3,
    },
    SIPHON: {
      id: 'siphon',
      hp: 50,
      radius: 19,
      speed: 62,
      score: 220,
      damage: 1,
      motes: 2,
    },
    MONOLITH: {
      id: 'monolith',
      hp: 340,
      radius: 42,
      speed: 24,
      score: 1200,
      damage: 2,
      motes: 7,
    },
  };
})(window.EmberCollimator);
