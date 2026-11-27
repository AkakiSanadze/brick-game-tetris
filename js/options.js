// Interactive Options Menu Manager
(function (global) {
  'use strict';

  const OPTION_KEYS = ['ghostPiece', 'holdEnabled', 'soundMode', 'controlSpeed', 'haptics', 'resetScores'];

  class OptionsMenu {
    constructor(engine, storage, audio, callbacks = {}) {
      this.engine = engine;
      this.storage = storage;
      this.audio = audio;
      this.callbacks = {
        onToast: callbacks.onToast || (() => {}),
      };
      this.isOpen = false;
      this.previousState = null;
      this.selectedIndex = 0;
    }

    getConstants() {
      return (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;
    }

    toggle() {
      if (this.isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    open() {
      const { STATES } = this.getConstants();
      if (this.isOpen) return;
      this.previousState = this.engine.state === STATES.OPTIONS
        ? STATES.WELCOME
        : this.engine.state;
      this.selectedIndex = 0;
      this.isOpen = true;
      this.engine.setState(STATES.OPTIONS);
    }

    close() {
      const { STATES } = this.getConstants();
      if (!this.isOpen) return;
      this.isOpen = false;
      const rawPrev = this.previousState || STATES.WELCOME;
      const targetState = rawPrev === STATES.PLAYING ? STATES.PAUSED : rawPrev;
      this.previousState = null;
      this.engine.setState(targetState);
    }

    moveUp() {
      if (!this.isOpen) return;
      this.selectedIndex = (this.selectedIndex - 1 + OPTION_KEYS.length) % OPTION_KEYS.length;
    }

    moveDown() {
      if (!this.isOpen) return;
      this.selectedIndex = (this.selectedIndex + 1) % OPTION_KEYS.length;
    }

    adjust(direction = 1) {
      if (!this.isOpen) return null;
      const key = OPTION_KEYS[this.selectedIndex];
      return this.cycleSetting(key, direction);
    }

    activate() {
      return this.adjust(1);
    }

    cycleSetting(key, direction = 1) {
      if (key === 'resetScores') {
        if (typeof this.storage.resetScores === 'function') {
          this.storage.resetScores();
        } else {
          this.storage.resetAll();
        }
        this.callbacks.onToast('SCORES RESET!');
        return 'resetScores';
      }

      const current = this.storage.getSettings();
      if (key === 'ghostPiece') {
        current.ghostPiece = !current.ghostPiece;
        this.engine.options.ghostPiece = current.ghostPiece;
      } else if (key === 'holdEnabled') {
        current.holdEnabled = !current.holdEnabled;
        this.engine.options.holdEnabled = current.holdEnabled;
      } else if (key === 'soundMode') {
        const step = direction < 0 ? 2 : 1;
        current.soundMode = (current.soundMode + step) % 3;
        if (this.audio) {
          this.audio.setMode(current.soundMode);
        }
      } else if (key === 'controlSpeed') {
        const step = direction < 0 ? 2 : 1;
        current.controlSpeed = ((current.controlSpeed ?? 1) + step) % 3;
      } else if (key === 'haptics') {
        current.haptics = !current.haptics;
      }

      this.storage.saveSettings(current);
      return key;
    }
  }

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  const mod = typeof module !== 'undefined' ? module : null;
  global.BG.export('OptionsMenu', OptionsMenu, mod);
  global.BG.export('OPTION_KEYS', OPTION_KEYS, mod);
})(typeof globalThis !== 'undefined' ? globalThis : this);
