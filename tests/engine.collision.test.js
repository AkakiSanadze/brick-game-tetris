const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { CONSTANTS } = require('../js/constants.js');

test('Collision detection with boundaries and existing blocks', () => {
  const engine = new Engine({ seed: 1234 });
  engine.startNewGame();

  // Test left boundary
  assert.equal(engine.checkCollision(-1, 5, 0, 'O'), true);
  // Test right boundary
  assert.equal(engine.checkCollision(CONSTANTS.COLS - 1, 5, 0, 'O'), true);
  // Test floor boundary
  assert.equal(engine.checkCollision(3, CONSTANTS.TOTAL_ROWS - 1, 0, 'O'), true);

  // Valid middle position
  assert.equal(engine.checkCollision(4, 10, 0, 'O'), false);

  // Place block and test collision
  engine.grid[10][4] = 1;
  assert.equal(engine.checkCollision(4, 10, 0, 'O'), true);
});

test('Immediate spawn collision triggers GAME_OVER state', () => {
  const engine = new Engine({ seed: 4321 });
  engine.startNewGame();

  // Fill spawn area
  for (let c = 0; c < CONSTANTS.COLS; c++) {
    engine.grid[0][c] = 1;
    engine.grid[1][c] = 1;
    engine.grid[2][c] = 1;
  }

  engine.spawnPiece('T');
  assert.equal(engine.state, CONSTANTS.STATES.GAME_OVER);
});
