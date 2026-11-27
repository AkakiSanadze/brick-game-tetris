// Global Brick Game Namespace & UMD Export Helper
(function (global) {
  'use strict';

  const BG = global.BG || {};
  global.BG = BG;

  /**
   * Register a symbol on the global BG namespace and optional CommonJS module.
   * @param {string} name
   * @param {*} value
   * @param {object|null} [mod]
   */
  BG.export = function (name, value, mod) {
    BG[name] = value;
    if (mod && mod.exports) {
      mod.exports[name] = value;
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.BG = BG;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
