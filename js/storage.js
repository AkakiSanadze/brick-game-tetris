// Local Storage Manager with safe fallbacks and zero telemetry
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    HI_SCORE: 'bg_tetris_hiscore',
    MAX_ROUND: 'bg_tetris_maxround',
    SETTINGS: 'bg_tetris_settings',
    SAVED_GAME: 'bg_tetris_savedgame',
  };

  const DEFAULT_SETTINGS = {
    ghostPiece: false,     // Authentic Brick Game: false by default
    holdEnabled: false,    // Authentic Brick Game: false by default
    soundMode: 2,          // 0: mute, 1: sfx only, 2: sfx + melody
    haptics: true,
    das: 170,              // Delayed Auto Shift ms
    arr: 45,               // Auto Repeat Rate ms
  };

  const memStore = {};

  function isStorageAvailable() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      const testKey = '__storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  const hasStorage = isStorageAvailable();

  function getItem(key, fallback = null) {
    if (hasStorage) {
      try {
        const val = window.localStorage.getItem(key);
        return val !== null ? val : fallback;
      } catch (e) {
        return memStore[key] !== undefined ? memStore[key] : fallback;
      }
    }
    return memStore[key] !== undefined ? memStore[key] : fallback;
  }

  function setItem(key, value) {
    if (hasStorage) {
      try {
        window.localStorage.setItem(key, String(value));
        return true;
      } catch (e) {
        memStore[key] = String(value);
        return false;
      }
    }
    memStore[key] = String(value);
    return true;
  }

  function removeItem(key) {
    if (hasStorage) {
      try {
        window.localStorage.removeItem(key);
      } catch (e) {}
    }
    delete memStore[key];
  }

  const Storage = {
    getHiScore() {
      const raw = getItem(STORAGE_KEYS.HI_SCORE, '0');
      const num = parseInt(raw, 10);
      return isNaN(num) || num < 0 ? 0 : num;
    },

    setHiScore(score) {
      const current = Storage.getHiScore();
      if (score > current) {
        setItem(STORAGE_KEYS.HI_SCORE, score);
        return score;
      }
      return current;
    },

    getMaxRound() {
      const raw = getItem(STORAGE_KEYS.MAX_ROUND, '1');
      const num = parseInt(raw, 10);
      return isNaN(num) || num < 1 ? 1 : num;
    },

    setMaxRound(round) {
      const current = Storage.getMaxRound();
      if (round > current) {
        setItem(STORAGE_KEYS.MAX_ROUND, round);
        return round;
      }
      return current;
    },

    getSettings() {
      const raw = getItem(STORAGE_KEYS.SETTINGS, null);
      if (!raw) return { ...DEFAULT_SETTINGS };
      try {
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_SETTINGS, ...parsed };
      } catch (e) {
        return { ...DEFAULT_SETTINGS };
      }
    },

    saveSettings(settings) {
      try {
        const merged = { ...Storage.getSettings(), ...settings };
        setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
        return merged;
      } catch (e) {
        return { ...DEFAULT_SETTINGS };
      }
    },

    saveGameState(state) {
      try {
        if (!state) {
          removeItem(STORAGE_KEYS.SAVED_GAME);
          return;
        }
        setItem(STORAGE_KEYS.SAVED_GAME, JSON.stringify(state));
      } catch (e) {}
    },

    loadGameState() {
      const raw = getItem(STORAGE_KEYS.SAVED_GAME, null);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },

    clearSavedGame() {
      removeItem(STORAGE_KEYS.SAVED_GAME);
    },

    resetAll() {
      removeItem(STORAGE_KEYS.HI_SCORE);
      removeItem(STORAGE_KEYS.MAX_ROUND);
      removeItem(STORAGE_KEYS.SETTINGS);
      removeItem(STORAGE_KEYS.SAVED_GAME);
      for (const k in memStore) delete memStore[k];
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.Storage = Storage;
  }
  if (typeof window !== 'undefined') {
    window.BG = window.BG || {};
    window.BG.Storage = Storage;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
