// Main Game Bootstrap and High-Precision Animation Loop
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

    const settings = Storage.getSettings();
    audio.setMode(settings.soundMode);

    const engine = new Engine({
      ghostPiece: settings.ghostPiece,
      holdEnabled: settings.holdEnabled,
      onSound: (name) => audio.play(name),
      onHaptic: (ms) => {
        if (settings.haptics && navigator.vibrate) {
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
      },
    });

    const renderer = new Renderer(canvas);
    const optionsMenu = new OptionsMenu(engine, Storage, audio);
    const inputHandler = new InputHandler(engine, audio, Storage, optionsMenu);

    // Initial first-frame render
    renderer.render(engine, Storage, audio);

    const FIXED_STEP = 1000 / 120;
    let lastTime = performance.now();
    let accumulator = 0;

    function gameLoop(currentTime) {
      let frameTime = currentTime - lastTime;
      lastTime = currentTime;

      if (frameTime > 150) frameTime = 150;
      accumulator += frameTime;

      while (accumulator >= FIXED_STEP) {
        engine.tick(FIXED_STEP);
        accumulator -= FIXED_STEP;
      }

      renderer.render(engine, Storage, audio);
      requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);

    window.addEventListener('resize', () => {
      renderer.resize();
      renderer.render(engine, Storage, audio);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (engine.state === CONSTANTS.STATES.PLAYING) {
          engine.togglePause();
        }
        audio.stopMusic();
      } else {
        if (audio.soundMode === 2) {
          audio.startMusic();
        }
      }
    });

    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('./sw.js').then((reg) => {
            console.log('[PWA] Service Worker registered:', reg.scope);
          }).catch((err) => {
            console.warn('[PWA] Service Worker registration skipped:', err);
          });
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
