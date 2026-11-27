// Local Storage Manager with in-memory O(1) cache, safe fallbacks, and zero telemetry
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    HI_SCORE: 'bg_tetris_hiscore',
    MAX_ROUND: 'bg_tetris_maxround',
    SETTINGS: 'bg_tetris_settings',
    SAVED_GAME: 'bg_tetris_savedgame',
  };

  const CONTROL_SPEED_PRESETS = [
    { key: 'SLOW', label: 'SLOW', das: 220, arr: 70 },
    { key: 'NORMAL', label: 'NORMAL', das: 170, arr: 45 },
    { key: 'FAST', label: 'FAST', das: 110, arr: 28 },
  ];

  const DEFAULT_SETTINGS = {
    ghostPiece: false,     // Authentic Brick Game: false by default
    holdEnabled: false,    // Authentic Brick Game: false by default
    soundMode: 2,          // 0: mute, 1: sfx only, 2: sfx + melody
    controlSpeed: 1,       // 0: SLOW, 1: NORMAL, 2: FAST
    haptics: true,
  };

  function sanitizeSettings(rawObj) {
    const merged = { ...DEFAULT_SETTINGS };
    if (rawObj && typeof rawObj === 'object') {
      if (rawObj.ghostPiece !== undefined) merged.ghostPiece = Boolean(rawObj.ghostPiece);
      if (rawObj.holdEnabled !== undefined) merged.holdEnabled = Boolean(rawObj.holdEnabled);
      if (rawObj.soundMode !== undefined) {
        const sm = Number(rawObj.soundMode);
        merged.soundMode = Number.isInteger(sm) ? Math.max(0, Math.min(2, sm)) : DEFAULT_SETTINGS.soundMode;
      }
      if (rawObj.controlSpeed !== undefined) {
        const cs = Number(rawObj.controlSpeed);
        merged.controlSpeed = Number.isInteger(cs) ? Math.max(0, Math.min(2, cs)) : DEFAULT_SETTINGS.controlSpeed;
      }
      if (rawObj.haptics !== undefined) merged.haptics = Boolean(rawObj.haptics);
    }
    return merged;
  }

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

  // In-memory cache to avoid synchronous localStorage/JSON.parse on every render frame
  let cachedHiScore = null;
  let cachedMaxRound = null;
  let cachedSettings = null;

  function readHiScoreFromStore() {
    const raw = getItem(STORAGE_KEYS.HI_SCORE, '0');
    const num = parseInt(raw, 10);
    return Number.isNaN(num) || num < 0 ? 0 : num;
  }

  function readMaxRoundFromStore() {
    const raw = getItem(STORAGE_KEYS.MAX_ROUND, '1');
    const num = parseInt(raw, 10);
    return Number.isNaN(num) || num < 1 ? 1 : num;
  }

  function readSettingsFromStore() {
    const raw = getItem(STORAGE_KEYS.SETTINGS, null);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      return sanitizeSettings(JSON.parse(raw));
    } catch (e) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  const Storage = {
    getHiScore() {
      if (cachedHiScore === null) {
        cachedHiScore = readHiScoreFromStore();
      }
      return cachedHiScore;
    },

    setHiScore(score) {
      const current = Storage.getHiScore();
      if (score > current) {
        cachedHiScore = Math.floor(score);
        setItem(STORAGE_KEYS.HI_SCORE, cachedHiScore);
        return cachedHiScore;
      }
      return current;
    },

    getMaxRound() {
      if (cachedMaxRound === null) {
        cachedMaxRound = readMaxRoundFromStore();
      }
      return cachedMaxRound;
    },

    setMaxRound(round) {
      const current = Storage.getMaxRound();
      if (round > current) {
        cachedMaxRound = Math.floor(round);
        setItem(STORAGE_KEYS.MAX_ROUND, cachedMaxRound);
        return cachedMaxRound;
      }
      return current;
    },

    getSettings() {
      if (cachedSettings === null) {
        cachedSettings = readSettingsFromStore();
      }
      return { ...cachedSettings };
    },

    saveSettings(settings) {
      try {
        const merged = sanitizeSettings({ ...Storage.getSettings(), ...settings });
        cachedSettings = merged;
        setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
        return { ...merged };
      } catch (e) {
        return { ...DEFAULT_SETTINGS };
      }
    },

    getControlPreset(speedIndex = Storage.getSettings().controlSpeed) {
      const idx = Math.max(0, Math.min(CONTROL_SPEED_PRESETS.length - 1, Number(speedIndex) || 0));
      return CONTROL_SPEED_PRESETS[idx];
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

    resetScores() {
      removeItem(STORAGE_KEYS.HI_SCORE);
      removeItem(STORAGE_KEYS.MAX_ROUND);
      cachedHiScore = 0;
      cachedMaxRound = 1;
    },

    resetAll() {
      removeItem(STORAGE_KEYS.HI_SCORE);
      removeItem(STORAGE_KEYS.MAX_ROUND);
      removeItem(STORAGE_KEYS.SETTINGS);
      removeItem(STORAGE_KEYS.SAVED_GAME);
      for (const k in memStore) delete memStore[k];
      cachedHiScore = null;
      cachedMaxRound = null;
      cachedSettings = null;
    },
  };

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  const mod = typeof module !== 'undefined' ? module : null;
  global.BG.export('Storage', Storage, mod);
  global.BG.export('CONTROL_SPEED_PRESETS', CONTROL_SPEED_PRESETS, mod);
})(typeof globalThis !== 'undefined' ? globalThis : this);
