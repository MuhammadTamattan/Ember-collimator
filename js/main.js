/* ============================================================================
   G1582: EMBER COLLIMATOR — Bootstrap & UI Bindings
   ============================================================================ */

(function (EC) {
  'use strict';

  const { formatNumber, pad2 } = EC.Math;
  const STATES = EC.GAME_STATES;

  function boot() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    // Elements
    const elHud = document.getElementById('hud');
    const elOverlayTitle = document.getElementById('overlay-title');
    const elOverlayInstructions = document.getElementById('overlay-instructions');
    const elOverlayPause = document.getElementById('overlay-pause');
    const elOverlayVictory = document.getElementById('overlay-victory');
    const elOverlayGameOver = document.getElementById('overlay-gameover');
    const elVictoryTitle = document.getElementById('victory-title');
    const elVictoryScore = document.getElementById('victory-score');
    const elVictoryBonus = document.getElementById('victory-bonus');
    const elVictoryCombo = document.getElementById('victory-combo');
    const elVictoryRefined = document.getElementById('victory-refined');
    const elBtnContinueLevel = document.getElementById('btn-continue-level');
    const elSelectedLevelName = document.getElementById('selected-level-name');
    const elLevelSelect = document.getElementById('level-select');

    const elScore = document.getElementById('hud-score');
    const elCombo = document.getElementById('hud-combo');
    const elBest = document.getElementById('hud-best');
    const elWave = document.getElementById('hud-wave');
    const elPuzzleProgress = document.getElementById('hud-puzzle-progress');
    const elWaveBar = document.getElementById('hud-wave-bar');
    const elObjective = document.getElementById('hud-objective');
    const elHazardWarning = document.getElementById('hud-hazard-warning');
    const elFluxBar = document.getElementById('hud-flux-bar');
    const elFluxHint = document.getElementById('hud-flux-hint');
    const elHeatBar = document.getElementById('hud-heat-bar');
    const elHeatState = document.getElementById('hud-heat-state');
    const elIntegrity = document.getElementById('hud-integrity');

    const elTitleBestWrap = document.getElementById('title-best-wrap');
    const elTitleBestScore = document.getElementById('title-best-score');

    const elPauseScore = document.getElementById('pause-score');
    const elPauseWave = document.getElementById('pause-wave');

    const elGOScore = document.getElementById('gameover-score');
    const elGOBest = document.getElementById('gameover-best');
    const elGOWave = document.getElementById('gameover-wave');
    const elGORefined = document.getElementById('gameover-refined');
    const elGOCombo = document.getElementById('gameover-combo');
    const elGORefracts = document.getElementById('gameover-refracts');
    const elGONewBest = document.getElementById('gameover-new-best');

    const elBanner = document.getElementById('stage-banner');
    const elBannerEyebrow = document.getElementById('stage-banner-eyebrow');
    const elBannerTitle = document.getElementById('stage-banner-title');

    const elIconSoundOn = document.getElementById('icon-sound-on');
    const elIconSoundOff = document.getElementById('icon-sound-off');

    // Pre-build integrity pips
    const pipEls = [];
    for (let i = 0; i < EC.CONFIG.maxIntegrity; i++) {
      const pip = document.createElement('span');
      pip.className = 'integrity-pip active';
      elIntegrity.appendChild(pip);
      pipEls.push(pip);
    }

    let bannerTimeout = 0;
    let lastIntegrity = -1;

    const ui = {
      setMutedIcon(muted) {
        elIconSoundOn.classList.toggle('hidden', muted);
        elIconSoundOff.classList.toggle('hidden', !muted);
      },

      showStageBanner(eyebrow, title) {
        clearTimeout(bannerTimeout);
        elBannerEyebrow.textContent = eyebrow;
        elBannerTitle.textContent = title;
        elBanner.classList.add('hidden');
        // Force reflow so keyframe animation replays cleanly
        void elBanner.offsetWidth;
        elBanner.classList.remove('hidden');
        bannerTimeout = setTimeout(() => {
          elBanner.classList.add('hidden');
        }, 1900);
      },

      updateHUD(data) {
        elScore.textContent = formatNumber(data.score);
        elBest.textContent = formatNumber(data.best);
        elCombo.textContent = `×${data.combo.toFixed(1)}`;
        elWave.textContent = `STAGE ${pad2(data.wave)}`;
        if (elPuzzleProgress && data.puzzleProgress) {
          elPuzzleProgress.textContent = data.puzzleProgress;
        }
        elWaveBar.style.width = `${(data.waveProgress * 100).toFixed(1)}%`;
        if (elObjective && data.objectiveText) {
          elObjective.textContent = data.objectiveText;
        }
        if (elHazardWarning) {
          elHazardWarning.classList.toggle('hidden', !data.hazardWarning);
          if (data.hazardWarning) elHazardWarning.textContent = data.hazardWarning;
        }

        elFluxBar.style.width = `${(data.flux * 100).toFixed(1)}%`;
        const fluxReady = data.flux >= 0.999;
        elFluxBar.classList.toggle('ready', fluxReady);
        elFluxHint.classList.toggle('hidden', !fluxReady);

        elHeatBar.style.width = `${(data.heat * 100).toFixed(1)}%`;
        elHeatBar.classList.toggle('overheated', data.overheated);

        if (data.overheated) {
          elHeatState.textContent = 'VENTING LOCKOUT';
          elHeatState.className = 'gauge-state critical';
        } else if (data.heat >= EC.CONFIG.perfectVentMin) {
          elHeatState.textContent = 'RELEASE FOR VENT';
          elHeatState.className = 'gauge-state warn';
        } else {
          elHeatState.textContent = 'NOMINAL';
          elHeatState.className = 'gauge-state';
        }

        if (data.integrity !== lastIntegrity) {
          lastIntegrity = data.integrity;
          for (let i = 0; i < pipEls.length; i++) {
            const active = i < data.integrity;
            pipEls[i].classList.toggle('active', active && data.integrity > 1);
            pipEls[i].classList.toggle('danger', active && data.integrity === 1);
          }
        }
      },

      onStateChange(mode, game) {
        elOverlayTitle.classList.toggle('hidden', mode !== STATES.TITLE);
        elOverlayPause.classList.toggle('hidden', mode !== STATES.PAUSED);
        elOverlayVictory.classList.toggle('hidden', mode !== STATES.VICTORY);
        elOverlayGameOver.classList.toggle('hidden', mode !== STATES.GAMEOVER);
        elHud.classList.toggle('hidden', mode !== STATES.PLAYING);
        elHud.setAttribute('aria-hidden', String(mode !== STATES.PLAYING));

        if (mode === STATES.TITLE) {
          if (game.bestScore > 0) {
            elTitleBestScore.textContent = formatNumber(game.bestScore);
            elTitleBestWrap.classList.remove('hidden');
          } else {
            elTitleBestWrap.classList.add('hidden');
          }
        } else if (mode === STATES.PAUSED) {
          elPauseScore.textContent = formatNumber(game.score);
          elPauseWave.textContent = pad2(game.wave);
        } else if (mode === STATES.VICTORY) {
          elVictoryTitle.textContent = `STAGE ${pad2(game.wave)} COMPLETE`;
          elVictoryScore.textContent = formatNumber(game.score);
          elVictoryBonus.textContent = `+${formatNumber(game.lastStageBonus || 500)}`;
          elVictoryCombo.textContent = `×${game.combo.toFixed(1)}`;
          elVictoryRefined.textContent = formatNumber(game.embersRefined);
          elBtnContinueLevel.textContent = `CONTINUE TO LEVEL ${game.wave + 1}`;
        } else if (mode === STATES.GAMEOVER) {
          elGOScore.textContent = formatNumber(game.score);
          elGOBest.textContent = formatNumber(game.bestScore);
          elGOWave.textContent = pad2(game.wave);
          elGORefined.textContent = formatNumber(game.embersRefined);
          elGOCombo.textContent = `×${game.maxCombo.toFixed(1)}`;
          elGORefracts.textContent = formatNumber(game.prismRefracts);
          elGONewBest.classList.toggle('hidden', !game.newBestFlag);
        }
      },
    };

    const game = new EC.Game(canvas, ui);
    ui.onStateChange(STATES.TITLE, game);

    // Wire buttons
    document.getElementById('btn-start').addEventListener('click', () => game.startNewRun());
    document.getElementById('btn-instructions').addEventListener('click', () => {
      elOverlayTitle.classList.add('hidden');
      elOverlayInstructions.classList.remove('hidden');
    });
    document.getElementById('btn-instructions-close').addEventListener('click', () => {
      elOverlayInstructions.classList.add('hidden');
      elOverlayTitle.classList.remove('hidden');
    });

    if (elLevelSelect && elLevelSelect.querySelectorAll) {
      const levelBtns = elLevelSelect.querySelectorAll('.level-btn');
      levelBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const stage = parseInt(btn.getAttribute('data-stage'), 10) || 1;
          const name = btn.getAttribute('data-name') || `STAGE ${pad2(stage)}`;
          game.selectedStage = stage;
          if (elSelectedLevelName) elSelectedLevelName.textContent = name;
          levelBtns.forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
    }

    document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
    document.getElementById('btn-mute').addEventListener('click', () => {
      ui.setMutedIcon(game.toggleMute());
    });
    document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
    document.getElementById('btn-restart-pause').addEventListener('click', () => game.startNewRun());
    document.getElementById('btn-menu-pause').addEventListener('click', () => game.returnToTitle());
    document.getElementById('btn-continue-level').addEventListener('click', () => game.continueToNextStage());
    document.getElementById('btn-menu-victory').addEventListener('click', () => game.returnToTitle());
    document.getElementById('btn-retry').addEventListener('click', () => game.startNewRun());
    document.getElementById('btn-menu-gameover').addEventListener('click', () => game.returnToTitle());

    game.startLoop();

    // Expose handle cleanly for debugging
    EC.instance = game;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.EmberCollimator);
