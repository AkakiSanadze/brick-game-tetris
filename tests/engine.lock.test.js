const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { CONSTANTS } = require('../js/constants.js');

test('Lock delay ticks and locks piece after 500ms on ground', () => {
  const engine = new Engine({ seed: 789 });
  engine.startNewGame();
  engine.spawnPiece('O');

  // Hard drop near floor
  engine.currentPiece.y = CONSTANTS.TOTAL_ROWS - 2;

  // Verify on ground
  assert.equal(
    engine.checkCollision(engine.currentPiece.x, engine.currentPiece.y + 1, 0, 'O'),
    true
  );

  // Tick 300ms -> should still be locking
  engine.tick(300);
  assert.equal(engine.isLocking, true);
  assert.notEqual(engine.currentPiece, null);

  // Tick another 250ms (total 550ms > 500ms) -> should lock into grid
  engine.tick(250);
  assert.equal(engine.isLocking, false);
});

test('Lock reset limit prevents infinite stalling', () => {
  const engine = new Engine({ seed: 789 });
  engine.startNewGame();
  engine.spawnPiece('O');
  engine.currentPiece.y = CONSTANTS.TOTAL_ROWS - 2;

  // Simulate ground lock state
  engine.tick(100);
  assert.equal(engine.isLocking, true);

  // Move 15 times back and forth
  for (let i = 0; i < 15; i++) {
    const dir = (i % 2 === 0) ? -1 : 1;
    engine.move(dir);
  }
  assert.equal(engine.lockResets, 15);

  // Next move should not reset lock timer anymore
  const prevTimer = engine.lockTimer;
  engine.move(-1);
  assert.equal(engine.lockResets, 15);
});
