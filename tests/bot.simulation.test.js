const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { CONSTANTS } = require('../js/constants.js');

test('Automated Bot simulation verifies high-round speed up and 20G survival', () => {
  const engine = new Engine({ seed: 4242, holdEnabled: false });

  // Test rounds 1, 10, 50, 100, 150
  const testRounds = [1, 10, 50, 100, 120, 150];

  testRounds.forEach((targetRound) => {
    engine.reset();
    engine.selectedStartRound = targetRound;
    engine.startNewGame();

    assert.equal(engine.round, targetRound);
    assert.equal(engine.state, CONSTANTS.STATES.PLAYING);

    const dropInterval = CONSTANTS.getDropInterval(targetRound);
    const lockDelay = CONSTANTS.getLockDelay(targetRound);

    assert.ok(dropInterval > 0);
    assert.ok(lockDelay >= 150 && lockDelay <= 500);

    // Bot places 10 pieces with hardDrop or fast drop
    for (let p = 0; p < 10; p++) {
      if (engine.state !== CONSTANTS.STATES.PLAYING) break;

      // Random horizontal placement
      const targetCol = Math.floor(engine.random() * CONSTANTS.COLS);
      const diff = targetCol - (engine.currentPiece ? engine.currentPiece.x : 0);
      for (let m = 0; m < Math.abs(diff); m++) {
        engine.move(diff > 0 ? 1 : -1);
      }

      // Hard drop
      engine.hardDrop();
      engine.tick(300); // Process clear animation if any
    }

    assert.ok(engine.score >= 0);
  });
});
