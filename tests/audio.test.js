const test = require('node:test');
const assert = require('node:assert/strict');
const { SoundChip } = require('../js/audio.js');

test('SoundChip plays music only when soundMode === 2 and game is active', () => {
  const chip = new SoundChip();
  assert.equal(chip.soundMode, 2);
  assert.equal(chip.isGameActive, false);
  assert.equal(chip.isPlayingMusic, false);

  // Setting mode 2 while inactive must not start music
  chip.setMode(2);
  assert.equal(chip.isPlayingMusic, false);

  // Activating game starts music in mode 2
  chip.setGameActive(true);
  assert.equal(chip.isPlayingMusic, true);

  // Pausing / leaving PLAYING stops music immediately
  chip.setGameActive(false);
  assert.equal(chip.isPlayingMusic, false);

  // Cycling mode from 2 -> 0 -> 1 -> 2
  chip.setGameActive(true);
  assert.equal(chip.cycleMode(), 0);
  assert.equal(chip.isPlayingMusic, false);
  assert.equal(chip.cycleMode(), 1);
  assert.equal(chip.isPlayingMusic, false);
  assert.equal(chip.cycleMode(), 2);
  assert.equal(chip.isPlayingMusic, true);

  chip.setGameActive(false);
});
