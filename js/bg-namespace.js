// Global Brick Game Namespace definition
(function (global) {
  'use strict';
  const BG = global.BG || {};
  global.BG = BG;

  // Helper for UMD export
  BG.export = function (name, value) {
    BG[name] = value;
    if (typeof module !== 'undefined' && module.exports) {
      module.exports[name] = value;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
