const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { Storage } = require('../js/storage.js');
const { SoundChip } = require('../js/audio.js');
const { OptionsMenu } = require('../js/options.js');
const { CONSTANTS } = require('../js/constants.js');

test('End-to-End Game Flow and Controller Lifecycle', () => {
  Storage.resetAll();
  const audio = new SoundChip();
  const engine = new Engine({ seed: 777 });
  const options = new OptionsMenu(engine, Storage, audio);

  // 1. Initial State: WELCOME
  assert.equal(engine.state, CONSTANTS.STATES.WELCOME);
  assert.equal(engine.selectedStartRound, 1);
  assert.equal(engine.selectedStartGarbage, 0);

  // 2. Welcome Screen Level adjustment (Right: Level+)
  for (let i = 0; i < 5; i++) {
    engine.selectedStartRound = Math.min(99, engine.selectedStartRound + 1);
  }
  assert.equal(engine.selectedStartRound, 6);

  // 3. Welcome Screen Lines adjustment (Up: Lines+)
  for (let i = 0; i < 3; i++) {
    engine.selectedStartGarbage = Math.min(10, engine.selectedStartGarbage + 1);
  }
  assert.equal(engine.selectedStartGarbage, 3);

  // 4. Start Game
  engine.startNewGame();
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);
  assert.equal(engine.round, 6);
  assert.notEqual(engine.currentPiece, null);

  // 5. Piece movement
  const initialX = engine.currentPiece.x;
  engine.move(-1);
  assert.equal(engine.currentPiece.x, initialX - 1, 'Piece moved left');
  engine.move(1);
  assert.equal(engine.currentPiece.x, initialX, 'Piece moved right');

  // 6. Piece rotation
  const initialRot = engine.currentPiece.rotation;
  engine.rotate(1);
  if (engine.currentPiece.type !== 'O') {
    assert.notEqual(engine.currentPiece.rotation, initialRot, 'Piece rotated CW');
  }

  // 7. Soft drop & Hard drop score
  const scoreBefore = engine.score;
  engine.softDrop();
  assert.ok(engine.score >= scoreBefore, 'Soft drop increases score');

  const droppedRows = engine.hardDrop();
  assert.ok(droppedRows >= 0);
  assert.ok(engine.score >= scoreBefore + droppedRows * 2);

  // 8. Pause toggle
  assert.equal(engine.togglePause(), true);
  assert.equal(engine.state, CONSTANTS.STATES.PAUSED);
  assert.equal(engine.togglePause(), true);
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);

  // 9. Options menu
  options.toggle();
  assert.equal(engine.state, CONSTANTS.STATES.OPTIONS);
  options.cycleSetting('ghostPiece');
  assert.equal(Storage.getSettings().ghostPiece, true);
  options.toggle();
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);

  // 10. Reset button
  engine.reset();
  assert.equal(engine.state, CONSTANTS.STATES.WELCOME);

  // 11. Game Over Curtain Animation
  engine.startNewGame();
  engine.triggerGameOver();
  assert.equal(engine.state, CONSTANTS.STATES.GAME_OVER);

  // Curtain animation fills rows from bottom to top
  for (let t = 0; t < 25; t++) {
    engine.tick(40);
  }
  // Bottom row must be filled with 1s
  for (let c = 0; c < CONSTANTS.COLS; c++) {
    assert.equal(engine.grid[CONSTANTS.TOTAL_ROWS - 1][c], 1);
  }
});
