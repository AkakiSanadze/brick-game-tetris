// Game Constants and Tetromino definitions (SRS standard compliant)
(function (global) {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const HIDDEN_ROWS = 2;
  const TOTAL_ROWS = ROWS + HIDDEN_ROWS;

  // Tetromino shapes in 4 orientations: 0 (spawn), 1 (R, 90 deg CW), 2 (2, 180 deg), 3 (L, 270 deg / 90 deg CCW)
  const PIECES = {
    I: [
      [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
      [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
      [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
      [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]],
    ],
    J: [
      [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
      [[0, 1, 0], [0, 1, 0], [1, 1, 0]],
    ],
    L: [
      [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
      [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
      [[1, 1, 0], [0, 1, 0], [0, 1, 0]],
    ],
    O: [
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]],
    ],
    S: [
      [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
      [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
      [[1, 0, 0], [1, 1, 0], [0, 1, 0]],
    ],
    T: [
      [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 1, 0], [0, 1, 0]],
    ],
    Z: [
      [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
      [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
      [[0, 1, 0], [1, 1, 0], [1, 0, 0]],
    ],
  };

  const JLSTZ_KICKS = {
    '0->1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '1->0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '1->2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '2->1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '2->3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '3->2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '3->0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '0->3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  };

  const I_KICKS = {
    '0->1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    '1->0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    '1->2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    '2->1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    '2->3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    '3->2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    '3->0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    '0->3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  };

  function getDropInterval(round) {
    const r = Math.max(1, round);
    if (r >= 100) {
      return Math.max(0.1, 8.5 / Math.min(20, (r - 99)));
    }
    return 800 * Math.pow(0.955, r - 1);
  }

  function getLockDelay(round) {
    const r = Math.max(1, round);
    if (r < 120) return 500;
    const factor = Math.min(1, (r - 120) / 30);
    return Math.round(500 - factor * 350);
  }

  function getRoundTargetLines(round) {
    const r = Math.max(1, round);
    return Math.min(30, 10 + Math.floor((r - 1) / 10) * 2);
  }

  function getGarbageLinesCount(round) {
    const r = Math.max(1, round);
    return Math.min(10, Math.floor((r - 1) / 5));
  }

  const SCORE_TABLE = {
    SINGLE: 100,
    DOUBLE: 300,
    TRIPLE: 500,
    TETRIS: 800,
    SOFT_DROP_PER_ROW: 1,
    HARD_DROP_PER_ROW: 2,
    BACK_TO_BACK_MULTIPLIER: 1.5,
    COMBO_MULTIPLIER: 50,
  };

  const STATES = {
    WELCOME: 'WELCOME',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    ROUND_CLEAR: 'ROUND_CLEAR',
    GAME_OVER: 'GAME_OVER',
    OPTIONS: 'OPTIONS',
  };

  const CONSTANTS = {
    COLS,
    ROWS,
    HIDDEN_ROWS,
    TOTAL_ROWS,
    PIECES,
    JLSTZ_KICKS,
    I_KICKS,
    getDropInterval,
    getLockDelay,
    getRoundTargetLines,
    getGarbageLinesCount,
    SCORE_TABLE,
    STATES,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.CONSTANTS = CONSTANTS;
  }
  if (typeof window !== 'undefined') {
    window.BG = window.BG || {};
    window.BG.CONSTANTS = CONSTANTS;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
