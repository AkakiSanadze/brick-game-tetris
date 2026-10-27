const test = require('node:test');
const assert = require('node:assert/strict');
const { CONSTANTS } = require('../js/constants.js');
const { Engine } = require('../js/engine.js');

test('Round target lines and garbage lines progression', () => {
  const { getRoundTargetLines, getGarbageLinesCount } = CONSTANTS;

  // Round 1
  assert.equal(getRoundTargetLines(1), 10);
  assert.equal(getGarbageLinesCount(1), 0);

  // Round 5
  assert.equal(getGarbageLinesCount(5), 0);
  // Round 6
  assert.equal(getGarbageLinesCount(6), 1);

  // Round 25
  assert.equal(getGarbageLinesCount(25), 4);

  // High rounds garbage capped at 10
  assert.equal(getGarbageLinesCount(100), 10);
  assert.equal(getGarbageLinesCount(200), 10);

  // Round target lines progression
  assert.equal(getRoundTargetLines(100), 28);
  assert.equal(getRoundTargetLines(120), 30);
});

test('Round clear triggers state change and advances round on complete', () => {
  const engine = new Engine({ seed: 123 });
  engine.startNewGame();
  assert.equal(engine.round, 1);

  engine.triggerRoundClear();
  assert.equal(engine.state, CONSTANTS.STATES.ROUND_CLEAR);
  assert.ok(engine.score >= 1000, 'Round clear awards 1000 * round bonus');

  engine.tick(1500);
  assert.equal(engine.round, 2);
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);
});
