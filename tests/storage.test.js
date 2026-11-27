const test = require('node:test');
const assert = require('node:assert/strict');
const { Storage } = require('../js/storage.js');

test('Storage handles hi-score and max-round correctly with memory fallback', () => {
  Storage.resetAll();

  assert.equal(Storage.getHiScore(), 0);
  assert.equal(Storage.getMaxRound(), 1);

  Storage.setHiScore(15400);
  assert.equal(Storage.getHiScore(), 15400);

  // Lower score should not overwrite
  Storage.setHiScore(8000);
  assert.equal(Storage.getHiScore(), 15400);

  // Max round progression
  Storage.setMaxRound(14);
  assert.equal(Storage.getMaxRound(), 14);

  // Settings
  const settings = Storage.getSettings();
  assert.equal(settings.ghostPiece, false);
  assert.equal(settings.soundMode, 2);

  Storage.saveSettings({ ghostPiece: true, soundMode: 1 });
  const updated = Storage.getSettings();
  assert.equal(updated.ghostPiece, true);
  assert.equal(updated.soundMode, 1);

  // Defensive copy prevents cache mutation
  updated.ghostPiece = false;
  assert.equal(Storage.getSettings().ghostPiece, true);

  // resetScores clears hiScore & maxRound while preserving settings
  Storage.resetScores();
  assert.equal(Storage.getHiScore(), 0);
  assert.equal(Storage.getMaxRound(), 1);
  assert.equal(Storage.getSettings().ghostPiece, true);

  // controlSpeed presets and sanitization of legacy das/arr keys
  const saved = Storage.saveSettings({ controlSpeed: 2, das: 999, arr: 999 });
  assert.equal(saved.controlSpeed, 2);
  assert.equal(saved.das, undefined);
  assert.equal(Storage.getControlPreset().label, 'FAST');
  assert.equal(Storage.getControlPreset(0).label, 'SLOW');
  assert.equal(Storage.getControlPreset(1).label, 'NORMAL');
});
