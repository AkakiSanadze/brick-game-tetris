// Input Handler with Zero-Latency Pointer Events, Multi-Touch & DAS/ARR
(function (global) {
  'use strict';

  class InputHandler {
    constructor(engine, audio, storage, optionsMenu) {
      this.engine = engine;
      this.audio = audio;
      this.storage = storage;
      this.optionsMenu = optionsMenu;

      this.settings = storage.getSettings();
      this.das = this.settings.das || 170;
      this.arr = this.settings.arr || 45;

      // Active button states and timers
      this.activeKeys = new Set();
      this.dasTimers = {};
      this.arrIntervals = {};

      this.initKeyboard();
      this.initButtons();
      this.initCanvasClick();
    }

    vibrate(ms) {
      if (!this.settings.haptics) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (e) {}
    }

    handleActionDown(action) {
      this.audio.ensureContext();
      const state = this.engine.state;
      const { STATES } = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;

      switch (action) {
        case 'LEFT':
          if (state === STATES.WELCOME) {
            this.engine.selectedStartRound = Math.max(1, this.engine.selectedStartRound - 1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.engine.move(-1);
            this.startDas('LEFT', () => this.engine.move(-1));
          }
          break;

        case 'RIGHT':
          if (state === STATES.WELCOME) {
            this.engine.selectedStartRound = Math.min(99, this.engine.selectedStartRound + 1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.engine.move(1);
            this.startDas('RIGHT', () => this.engine.move(1));
          }
          break;

        case 'DOWN':
          if (state === STATES.WELCOME) {
            this.engine.selectedStartGarbage = Math.max(0, this.engine.selectedStartGarbage - 1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.engine.softDrop();
            this.startDas('DOWN', () => this.engine.softDrop(), 80, 40);
          }
          break;

        case 'UP':
          if (state === STATES.WELCOME) {
            this.engine.selectedStartGarbage = Math.min(10, this.engine.selectedStartGarbage + 1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.engine.hardDrop();
          }
          break;

        case 'ROTATE':
          if (state === STATES.PLAYING) {
            this.engine.rotate(1);
          } else if (state === STATES.WELCOME) {
            this.engine.startNewGame();
          }
          break;

        case 'ROTATE_CCW':
          if (state === STATES.PLAYING) {
            this.engine.rotate(-1);
          }
          break;

        case 'HOLD':
          if (state === STATES.PLAYING) {
            this.engine.hold();
          }
          break;

        case 'START_PAUSE':
          if (state === STATES.WELCOME || state === STATES.GAME_OVER) {
            this.engine.startNewGame();
          } else if (state === STATES.PLAYING || state === STATES.PAUSED) {
            this.engine.togglePause();
          }
          break;

        case 'RESET':
          this.engine.reset();
          this.audio.play('pause');
          this.vibrate(15);
          break;

        case 'SOUND':
          this.audio.cycleMode();
          this.vibrate(10);
          break;

        case 'OPTIONS':
          if (this.optionsMenu) {
            this.optionsMenu.toggle();
          }
          this.audio.play('move');
          this.vibrate(10);
          break;
      }
    }

    handleActionUp(action) {
      this.clearDas(action);
    }

    startDas(action, repeatFn, initialDelay = this.das, repeatRate = this.arr) {
      this.clearDas(action);
      this.dasTimers[action] = setTimeout(() => {
        this.arrIntervals[action] = setInterval(() => {
          repeatFn();
        }, repeatRate);
      }, initialDelay);
    }

    clearDas(action) {
      if (this.dasTimers[action]) {
        clearTimeout(this.dasTimers[action]);
        delete this.dasTimers[action];
      }
      if (this.arrIntervals[action]) {
        clearInterval(this.arrIntervals[action]);
        delete this.arrIntervals[action];
      }
    }

    initButtons() {
      if (typeof document === 'undefined') return;

      const buttons = document.querySelectorAll('[data-action]');
      buttons.forEach((btn) => {
        const action = btn.getAttribute('data-action');

        const onPointerDown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.classList.add('is-active');
          this.handleActionDown(action);
        };

        const onPointerUp = (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.classList.remove('is-active');
          this.handleActionUp(action);
        };

        btn.addEventListener('pointerdown', onPointerDown, { passive: false });
        btn.addEventListener('pointerup', onPointerUp, { passive: false });
        btn.addEventListener('pointercancel', onPointerUp, { passive: false });
        btn.addEventListener('pointerleave', onPointerUp, { passive: false });

        // Prevent context menu
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
      });
    }

    initKeyboard() {
      if (typeof window === 'undefined') return;

      const keyMap = {
        ArrowLeft: 'LEFT',
        KeyA: 'LEFT',
        ArrowRight: 'RIGHT',
        KeyD: 'RIGHT',
        ArrowDown: 'DOWN',
        KeyS: 'DOWN',
        ArrowUp: 'UP',
        KeyW: 'UP',
        Space: 'UP',
        KeyX: 'ROTATE',
        KeyK: 'ROTATE',
        KeyZ: 'ROTATE_CCW',
        KeyJ: 'ROTATE_CCW',
        KeyC: 'HOLD',
        ShiftLeft: 'HOLD',
        ShiftRight: 'HOLD',
        Enter: 'START_PAUSE',
        KeyP: 'START_PAUSE',
        Escape: 'START_PAUSE',
        KeyR: 'RESET',
        KeyM: 'SOUND',
        KeyO: 'OPTIONS',
      };

      window.addEventListener('keydown', (e) => {
        const action = keyMap[e.code];
        if (action) {
          e.preventDefault();
          if (!this.activeKeys.has(e.code)) {
            this.activeKeys.add(e.code);
            this.handleActionDown(action);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        const action = keyMap[e.code];
        if (action) {
          e.preventDefault();
          this.activeKeys.delete(e.code);
          this.handleActionUp(action);
        }
      });
    }

    initCanvasClick() {
      if (typeof document === 'undefined') return;
      const canvas = document.getElementById('lcd-screen');
      if (!canvas) return;

      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const normY = (e.clientY - rect.top) / rect.height;

        // If on Welcome screen and user taps around [ SHARE ] button area (~25-30% height)
        const state = this.engine.state;
        const { STATES } = window.BG.CONSTANTS;
        if (state === STATES.WELCOME && normY >= 0.22 && normY <= 0.35) {
          this.shareScore();
        }
      });
    }

    shareScore() {
      const hiScore = this.storage.getHiScore();
      const maxRound = this.storage.getMaxRound();
      const shareData = {
        title: 'Brick Game Tetris',
        text: `🎮 I scored ${hiScore} points in Brick Game (Round ${maxRound})! Can you beat it?`,
        url: window.location.href,
      };

      if (navigator.share) {
        navigator.share(shareData).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`).then(() => {
          alert('Score copied to clipboard!');
        }).catch(() => {});
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.InputHandler = InputHandler;
  }
  if (typeof window !== 'undefined') {
    window.BG = window.BG || {};
    window.BG.InputHandler = InputHandler;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
