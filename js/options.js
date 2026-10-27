// Options Menu Manager
(function (global) {
  'use strict';

  class OptionsMenu {
    constructor(engine, storage, audio) {
      this.engine = engine;
      this.storage = storage;
      this.audio = audio;
      this.isOpen = false;
      this.previousState = null;
    }

    toggle() {
      const { STATES } = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;

      if (this.isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    open() {
      const { STATES } = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;

      this.previousState = this.engine.state;
      this.engine.state = STATES.OPTIONS;
      this.isOpen = true;
    }

    close() {
      const { STATES } = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
        ? window.BG.CONSTANTS
        : require('./constants.js').CONSTANTS;

      this.isOpen = false;
      this.engine.state = this.previousState || STATES.WELCOME;
    }

    cycleSetting(key) {
      const current = this.storage.getSettings();
      if (key === 'ghostPiece') {
        current.ghostPiece = !current.ghostPiece;
        this.engine.options.ghostPiece = current.ghostPiece;
      } else if (key === 'holdEnabled') {
        current.holdEnabled = !current.holdEnabled;
        this.engine.options.holdEnabled = current.holdEnabled;
      } else if (key === 'haptics') {
        current.haptics = !current.haptics;
      }
      this.storage.saveSettings(current);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.OptionsMenu = OptionsMenu;
  }
  if (typeof window !== 'undefined') {
    window.BG = window.BG || {};
    window.BG.OptionsMenu = OptionsMenu;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
