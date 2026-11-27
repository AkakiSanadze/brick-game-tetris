// Main Game Bootstrap, Auto-Save Lifecycle, Wake Lock & Smart Animation Loop
(function (global) {
  'use strict';

  function initApp() {
    const canvas = document.getElementById('lcd-screen');
    if (!canvas) return;

    const Engine = window.BG.Engine;
    const Storage = window.BG.Storage;
    const audio = window.BG.audio;
    const Renderer = window.BG.Renderer;
    const OptionsMenu = window.BG.OptionsMenu;
    const InputHandler = window.BG.InputHandler;
    const CONSTANTS = window.BG.CONSTANTS;
    const { STATES, HIDDEN_ROWS } = CONSTANTS;

    const settings = Storage.getSettings();
    audio.setMode(settings.soundMode);

    const renderer = new Renderer(canvas);
    let engine = null;
    let inputHandler = null;
    let optionsMenu = null;
    let wakeLock = null;
    let lastRenderedSecond = -1;

    function saveCurrentGame() {
      if (!engine) return;
      const serialized = engine.serializeState();
      if (serialized) {
        Storage.saveGameState(serialized);
      }
    }

    async function updateWakeLock(shouldLock) {
      if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
      try {
        if (shouldLock && !wakeLock && !document.hidden) {
          wakeLock = await navigator.wakeLock.request('screen');
          wakeLock.addEventListener('release', () => {
            wakeLock = null;
          });
        } else if (!shouldLock && wakeLock) {
          await wakeLock.release();
          wakeLock = null;
        }
      } catch (e) {}
    }

    engine = new Engine({
      ghostPiece: settings.ghostPiece,
      holdEnabled: settings.holdEnabled,
      onSound: (name) => audio.play(name),
      onHaptic: (ms) => {
        if (Storage.getSettings().haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate(ms); } catch (e) {}
        }
      },
      onScoreChange: (score) => {
        Storage.setHiScore(score);
      },
      onRoundClear: (round) => {
        Storage.setMaxRound(round + 1);
      },
      onGameOver: (score, round) => {
        Storage.setHiScore(score);
        Storage.setMaxRound(round);
        Storage.clearSavedGame();
      },
      onClearSave: () => {
        Storage.clearSavedGame();
      },
      onPieceSpawn: () => {
        if (inputHandler) inputHandler.onPieceSpawn();
      },
      onPieceLock: () => {
        saveCurrentGame();
      },
      onStateChange: (nextState) => {
        const isPlaying = nextState === STATES.PLAYING;
        audio.setGameActive(isPlaying);
        updateWakeLock(isPlaying);
        renderer.dirty = true;
        if (nextState === STATES.PAUSED || nextState === STATES.ROUND_CLEAR) {
          saveCurrentGame();
        }
      },
    });

    optionsMenu = new OptionsMenu(engine, Storage, audio, {
      onToast: (msg, ms) => renderer.showToast(msg, ms),
    });

    inputHandler = new InputHandler(engine, audio, Storage, optionsMenu, {
      onToast: (msg, ms) => renderer.showToast(msg, ms),
      onInput: () => {
        renderer.dirty = true;
      },
    });

    // Restore unfinished game session in PAUSED state if available
    const savedState = Storage.loadGameState();
    if (savedState) {
      engine.restoreState(savedState);
    }

    // Initial first-frame render
    renderer.render(engine, Storage, audio, optionsMenu);
    lastRenderedSecond = new Date().getSeconds();

    const FIXED_STEP = 1000 / 120;
    let lastTime = performance.now();
    let accumulator = 0;

    function shouldRenderFrame() {
      const state = engine.state;
      if (renderer.dirty) return true;
      if (renderer.isToastActive()) return true;
      if (state === STATES.PLAYING || state === STATES.ROUND_CLEAR || state === STATES.WELCOME) {
        return true;
      }
      if (state === STATES.GAME_OVER && engine.gameOverAnimRow >= HIDDEN_ROWS) {
        return true;
      }
      // In idle states (PAUSED, OPTIONS, finished GAME_OVER), redraw only once per second for clock blink
      const curSec = new Date().getSeconds();
      if (curSec !== lastRenderedSecond) {
        return true;
      }
      return false;
    }

    function gameLoop(currentTime) {
      let frameTime = currentTime - lastTime;
      lastTime = currentTime;

      if (frameTime > 150) frameTime = 150;
      accumulator += frameTime;

      while (accumulator >= FIXED_STEP) {
        engine.tick(FIXED_STEP);
        accumulator -= FIXED_STEP;
      }

      if (shouldRenderFrame()) {
        lastRenderedSecond = new Date().getSeconds();
        renderer.render(engine, Storage, audio, optionsMenu);
      }
      requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);

    window.addEventListener('resize', () => {
      renderer.resize();
      renderer.render(engine, Storage, audio, optionsMenu);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (engine.state === STATES.PLAYING) {
          engine.togglePause();
        }
        saveCurrentGame();
        audio.setGameActive(false);
        updateWakeLock(false);
      } else {
        const isPlaying = engine.state === STATES.PLAYING;
        audio.setGameActive(isPlaying);
        updateWakeLock(isPlaying);
        renderer.dirty = true;
      }
    });

    window.addEventListener('pagehide', () => {
      saveCurrentGame();
    });

    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('./sw.js').catch(() => {});
        });
      }
    }

    window.BG.app = {
      engine,
      renderer,
      inputHandler,
      optionsMenu,
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
