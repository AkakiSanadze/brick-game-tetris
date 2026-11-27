// Input Handler with Multi-Touch, D-Pad Slide-to-Switch, SOCD & DAS/ARR
(function (global) {
  'use strict';

  class InputHandler {
    constructor(engine, audio, storage, optionsMenu, hooks = {}) {
      this.engine = engine;
      this.audio = audio;
      this.storage = storage;
      this.optionsMenu = optionsMenu;
      this.onToast = hooks.onToast || (() => {});
      this.onInput = hooks.onInput || (() => {});

      // Active input tracking
      this.activeKeys = new Set();
      this.dpadPointers = new Map(); // pointerId -> { action, btn }
      this.btnPointers = new Map();  // pointerId -> { action, btn }
      this.horizStack = [];          // SOCD stack for LEFT / RIGHT
      this.dasTimers = {};
      this.arrIntervals = {};
      this.resetConfirmUntil = 0;

      this.initKeyboard();
      this.initButtons();
      this.initCanvasClick();
      this.initBlurSafety();
    }

    getConstants() {
      return (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;
    }

    getControlTiming() {
      if (typeof this.storage.getControlPreset === 'function') {
        return this.storage.getControlPreset();
      }
      return { das: 170, arr: 45 };
    }

    vibrate(ms) {
      const settings = this.storage.getSettings();
      if (!settings.haptics) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (e) {}
    }

    onPieceSpawn() {
      // Prevent held Soft Drop from accidentally accelerating the next piece
      this.clearDas('DOWN');
    }

    startHorizontal(dirAction) {
      const opposite = dirAction === 'LEFT' ? 'RIGHT' : 'LEFT';
      this.clearDas(opposite);
      this.horizStack = this.horizStack.filter((a) => a !== dirAction);
      this.horizStack.push(dirAction);

      const dx = dirAction === 'LEFT' ? -1 : 1;
      this.engine.move(dx);
      this.startDas(dirAction, () => this.engine.move(dx));
    }

    stopHorizontal(dirAction) {
      this.clearDas(dirAction);
      const wasActive = this.horizStack[this.horizStack.length - 1] === dirAction;
      this.horizStack = this.horizStack.filter((a) => a !== dirAction);

      if (wasActive && this.horizStack.length > 0 && this.engine.state === this.getConstants().STATES.PLAYING) {
        const prevDir = this.horizStack[this.horizStack.length - 1];
        const dx = prevDir === 'LEFT' ? -1 : 1;
        this.engine.move(dx);
        this.startDas(prevDir, () => this.engine.move(dx));
      }
    }

    handleActionDown(action) {
      this.audio.ensureContext();
      const { STATES, HIDDEN_ROWS, getGarbageLinesCount } = this.getConstants();
      const state = this.engine.state;

      if (action !== 'RESET') {
        this.resetConfirmUntil = 0;
      }

      switch (action) {
        case 'LEFT':
          if (state === STATES.WELCOME) {
            const stepLeft = () => {
              this.engine.selectedStartRound = Math.max(1, this.engine.selectedStartRound - 1);
              this.audio.play('move');
              this.vibrate(8);
              this.onInput();
            };
            stepLeft();
            this.startDas('LEFT', stepLeft, 280, 65);
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            this.optionsMenu.adjust(-1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.startHorizontal('LEFT');
          }
          break;

        case 'RIGHT':
          if (state === STATES.WELCOME) {
            const stepRight = () => {
              this.engine.selectedStartRound = Math.min(99, this.engine.selectedStartRound + 1);
              this.audio.play('move');
              this.vibrate(8);
              this.onInput();
            };
            stepRight();
            this.startDas('RIGHT', stepRight, 280, 65);
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            this.optionsMenu.adjust(1);
            this.audio.play('move');
            this.vibrate(8);
          } else if (state === STATES.PLAYING) {
            this.startHorizontal('RIGHT');
          }
          break;

        case 'DOWN':
          if (state === STATES.WELCOME) {
            const stepDown = () => {
              const minGarbage = getGarbageLinesCount(this.engine.selectedStartRound);
              const current = Math.max(minGarbage, this.engine.selectedStartGarbage);
              this.engine.selectedStartGarbage = Math.max(minGarbage, current - 1);
              this.audio.play('move');
              this.vibrate(8);
              this.onInput();
            };
            stepDown();
            this.startDas('DOWN', stepDown, 280, 90);
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            const navDown = () => {
              this.optionsMenu.moveDown();
              this.audio.play('move');
              this.vibrate(6);
              this.onInput();
            };
            navDown();
            this.startDas('DOWN', navDown, 280, 110);
          } else if (state === STATES.PLAYING) {
            this.engine.softDrop();
            this.startDas('DOWN', () => this.engine.softDrop(), 80, 40);
          }
          break;

        case 'UP':
          if (state === STATES.WELCOME) {
            const stepUp = () => {
              const minGarbage = getGarbageLinesCount(this.engine.selectedStartRound);
              const base = Math.max(minGarbage, this.engine.selectedStartGarbage);
              this.engine.selectedStartGarbage = Math.min(10, base + 1);
              this.audio.play('move');
              this.vibrate(8);
              this.onInput();
            };
            stepUp();
            this.startDas('UP', stepUp, 280, 90);
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            const navUp = () => {
              this.optionsMenu.moveUp();
              this.audio.play('move');
              this.vibrate(6);
              this.onInput();
            };
            navUp();
            this.startDas('UP', navUp, 280, 110);
          } else if (state === STATES.PLAYING) {
            this.engine.hardDrop();
          }
          break;

        case 'ROTATE':
          if (state === STATES.PLAYING) {
            this.engine.rotate(1);
          } else if (state === STATES.WELCOME) {
            this.engine.startNewGame();
          } else if (state === STATES.PAUSED) {
            this.engine.togglePause();
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            this.optionsMenu.activate();
            this.audio.play('rotate');
            this.vibrate(10);
          } else if (state === STATES.GAME_OVER) {
            if (this.engine.gameOverAnimRow >= HIDDEN_ROWS) {
              this.engine.finishGameOverAnim();
            } else {
              this.engine.startNewGame();
            }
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
          if (state === STATES.WELCOME) {
            this.engine.startNewGame();
          } else if (state === STATES.GAME_OVER) {
            if (this.engine.gameOverAnimRow >= HIDDEN_ROWS) {
              this.engine.finishGameOverAnim();
            } else {
              this.engine.startNewGame();
            }
          } else if (state === STATES.OPTIONS && this.optionsMenu) {
            this.optionsMenu.close();
            this.audio.play('pause');
            this.vibrate(10);
          } else if (state === STATES.PLAYING || state === STATES.PAUSED) {
            this.engine.togglePause();
          }
          break;

        case 'RESET': {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const inActiveRun =
            (state === STATES.PLAYING || state === STATES.PAUSED || state === STATES.ROUND_CLEAR) &&
            this.engine.score > 0;

          if (inActiveRun && now > this.resetConfirmUntil) {
            if (state === STATES.PLAYING) {
              this.engine.togglePause();
            }
            this.resetConfirmUntil = now + 2200;
            this.onToast('TAP RESET AGAIN', 2200);
            this.audio.play('pause');
            this.vibrate(12);
          } else {
            this.resetConfirmUntil = 0;
            if (this.optionsMenu && this.optionsMenu.isOpen) {
              this.optionsMenu.isOpen = false;
              this.optionsMenu.previousState = null;
            }
            this.releaseAllInputs();
            this.engine.reset();
            this.audio.play('pause');
            this.vibrate(15);
          }
          break;
        }

        case 'SOUND': {
          const nextMode = this.audio.cycleMode();
          this.storage.saveSettings({ soundMode: nextMode });
          this.vibrate(10);
          break;
        }

        case 'OPTIONS':
          if (this.optionsMenu) {
            this.optionsMenu.toggle();
          }
          this.audio.play('move');
          this.vibrate(10);
          break;
      }
      this.onInput();
    }

    handleActionUp(action) {
      if (action === 'LEFT' || action === 'RIGHT') {
        this.stopHorizontal(action);
      } else {
        this.clearDas(action);
      }
    }

    startDas(action, repeatFn, initialDelay, repeatRate) {
      this.clearDas(action);
      const timing = this.getControlTiming();
      const delay = initialDelay !== undefined ? initialDelay : timing.das;
      const rate = repeatRate !== undefined ? repeatRate : timing.arr;
      this.dasTimers[action] = setTimeout(() => {
        this.arrIntervals[action] = setInterval(() => {
          repeatFn();
          this.onInput();
        }, rate);
      }, delay);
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

    releaseAllInputs() {
      Object.keys(this.dasTimers).forEach((k) => this.clearDas(k));
      this.activeKeys.clear();
      this.horizStack = [];

      this.dpadPointers.forEach(({ btn }) => btn && btn.classList.remove('is-active'));
      this.dpadPointers.clear();

      this.btnPointers.forEach(({ btn }) => btn && btn.classList.remove('is-active'));
      this.btnPointers.clear();
    }

    initButtons() {
      if (typeof document === 'undefined') return;

      // 1. Unified D-Pad Container with Slide-to-Switch & Touch Slop
      const dpadContainer = document.querySelector('.dpad-container');
      if (dpadContainer) {
        const dpadButtons = Array.from(dpadContainer.querySelectorAll('.dpad-btn[data-action]'));

        const resolveDpadButton = (clientX, clientY, currentBtn = null) => {
          const containerRect = dpadContainer.getBoundingClientRect();
          const cx = containerRect.left + containerRect.width / 2;
          const cy = containerRect.top + containerRect.height / 2;
          const distFromCenter = Math.hypot(clientX - cx, clientY - cy);

          // Allow generous outer slop so thumb sliding slightly past edge stays engaged
          const maxRadius = Math.max(containerRect.width, containerRect.height) * 0.78;
          if (distFromCenter > maxRadius) return null;

          let bestBtn = null;
          let bestDist = Infinity;
          let currentDist = Infinity;

          for (const btn of dpadButtons) {
            const r = btn.getBoundingClientRect();
            const bx = r.left + r.width / 2;
            const by = r.top + r.height / 2;
            const d = Math.hypot(clientX - bx, clientY - by);
            if (btn === currentBtn) currentDist = d;
            if (d < bestDist) {
              bestDist = d;
              bestBtn = btn;
            }
          }

          // Hysteresis prevents jitter when thumb rests near the diagonal boundary
          if (currentBtn && bestBtn !== currentBtn && currentDist - bestDist < 8) {
            return currentBtn;
          }
          return bestBtn;
        };

        const setDpadPointer = (pointerId, nextBtn) => {
          const prev = this.dpadPointers.get(pointerId);
          if (prev && prev.btn === nextBtn) return;

          if (prev) {
            prev.btn.classList.remove('is-active');
            this.handleActionUp(prev.action);
            this.dpadPointers.delete(pointerId);
          }

          if (nextBtn) {
            const action = nextBtn.getAttribute('data-action');
            nextBtn.classList.add('is-active');
            this.dpadPointers.set(pointerId, { action, btn: nextBtn });
            this.handleActionDown(action);
          }
        };

        dpadContainer.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try { dpadContainer.setPointerCapture(e.pointerId); } catch (err) {}
          const btn = resolveDpadButton(e.clientX, e.clientY, null);
          if (btn) {
            setDpadPointer(e.pointerId, btn);
          }
        }, { passive: false });

        dpadContainer.addEventListener('pointermove', (e) => {
          if (!this.dpadPointers.has(e.pointerId)) return;
          e.preventDefault();
          const prev = this.dpadPointers.get(e.pointerId);
          const nextBtn = resolveDpadButton(e.clientX, e.clientY, prev.btn);
          if (nextBtn && nextBtn !== prev.btn) {
            setDpadPointer(e.pointerId, nextBtn);
          }
        }, { passive: false });

        const releaseDpad = (e) => {
          if (!this.dpadPointers.has(e.pointerId)) return;
          e.preventDefault();
          try {
            if (dpadContainer.hasPointerCapture && dpadContainer.hasPointerCapture(e.pointerId)) {
              dpadContainer.releasePointerCapture(e.pointerId);
            }
          } catch (err) {}
          setDpadPointer(e.pointerId, null);
        };

        dpadContainer.addEventListener('pointerup', releaseDpad, { passive: false });
        dpadContainer.addEventListener('pointercancel', releaseDpad, { passive: false });
        dpadContainer.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      // 2. Standalone Buttons (Rotate + System Row) with Pointer Capture
      const standaloneButtons = document.querySelectorAll('[data-action]:not(.dpad-btn)');
      standaloneButtons.forEach((btn) => {
        const action = btn.getAttribute('data-action');

        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
          btn.classList.add('is-active');
          this.btnPointers.set(e.pointerId, { action, btn });
          this.handleActionDown(action);
        }, { passive: false });

        const onUp = (e) => {
          if (!this.btnPointers.has(e.pointerId)) return;
          e.preventDefault();
          e.stopPropagation();
          try {
            if (btn.hasPointerCapture && btn.hasPointerCapture(e.pointerId)) {
              btn.releasePointerCapture(e.pointerId);
            }
          } catch (err) {}
          btn.classList.remove('is-active');
          this.btnPointers.delete(e.pointerId);
          this.handleActionUp(action);
        };

        btn.addEventListener('pointerup', onUp, { passive: false });
        btn.addEventListener('pointercancel', onUp, { passive: false });
        btn.addEventListener('contextmenu', (e) => e.preventDefault());

        // Keyboard accessibility (Enter / Space when focused via Tab)
        btn.addEventListener('keydown', (e) => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) {
              btn.classList.add('is-active');
              this.handleActionDown(action);
            }
          }
        });
        btn.addEventListener('keyup', (e) => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            e.stopPropagation();
            btn.classList.remove('is-active');
            this.handleActionUp(action);
          }
        });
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

    initBlurSafety() {
      if (typeof window === 'undefined') return;
      window.addEventListener('blur', () => this.releaseAllInputs());
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) this.releaseAllInputs();
        });
      }
    }

    initCanvasClick() {
      if (typeof document === 'undefined') return;
      const canvas = document.getElementById('lcd-screen');
      if (!canvas) return;

      const hitTest = (bx, by, rect) => (
        bx >= rect.x &&
        bx <= rect.x + rect.w &&
        by >= rect.y &&
        by <= rect.y + rect.h
      );

      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const bx = ((e.clientX - rect.left) / rect.width) * 440;
        const by = ((e.clientY - rect.top) / rect.height) * 580;

        const { STATES } = this.getConstants();
        const HIT_ZONES = (window.BG && window.BG.HIT_ZONES) || {
          SHARE: { x: 40, y: 155, w: 196, h: 48 },
          HOLD_BOX: { x: 274, y: 205, w: 156, h: 215 },
        };

        const state = this.engine.state;
        if (state === STATES.WELCOME && hitTest(bx, by, HIT_ZONES.SHARE)) {
          this.audio.ensureContext();
          this.vibrate(10);
          this.shareScore();
        } else if (
          state === STATES.PLAYING &&
          this.engine.options.holdEnabled &&
          hitTest(bx, by, HIT_ZONES.HOLD_BOX)
        ) {
          this.audio.ensureContext();
          this.handleActionDown('HOLD');
        }
      });
    }

    shareScore() {
      const hiScore = this.storage.getHiScore();
      const maxRound = this.storage.getMaxRound();
      const shareData = {
        title: 'Brick Game Tetris',
        text: `I scored ${hiScore} points in Brick Game (Round ${maxRound})! Can you beat it?`,
        url: window.location.href,
      };

      if (navigator.share) {
        navigator.share(shareData).catch(() => {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`).then(() => {
          this.onToast('COPIED!', 1500);
        }).catch(() => {
          this.onToast('SHARE READY', 1500);
        });
      } else {
        this.onToast(`HI: ${hiScore}`, 1500);
      }
    }
  }

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  global.BG.export('InputHandler', InputHandler, typeof module !== 'undefined' ? module : null);
})(typeof globalThis !== 'undefined' ? globalThis : this);
