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

  // 9. Options menu navigation and settings
  options.toggle();
  assert.equal(engine.state, CONSTANTS.STATES.OPTIONS);
  assert.equal(options.selectedIndex, 0);
  options.adjust(1); // toggles ghostPiece
  assert.equal(Storage.getSettings().ghostPiece, true);
  options.moveDown(); // index 1: holdEnabled
  assert.equal(options.selectedIndex, 1);
  options.adjust(1);
  assert.equal(Storage.getSettings().holdEnabled, true);
  options.moveUp();
  assert.equal(options.selectedIndex, 0);
  options.toggle();
  assert.equal(engine.state, CONSTANTS.STATES.PAUSED);
  engine.togglePause();
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);

  // 9b. Auto-save survives Engine constructor boot and restores into PAUSED
  let clearCalls = 0;
  Storage.saveGameState(engine.serializeState());
  const restoredEngine = new Engine({
    seed: 1,
    onClearSave: () => {
      clearCalls++;
      Storage.clearSavedGame();
    },
  });
  assert.equal(clearCalls, 0, 'Constructor must not wipe saved game');
  const loadedAfterBoot = Storage.loadGameState();
  assert.ok(loadedAfterBoot && loadedAfterBoot.grid.length === CONSTANTS.TOTAL_ROWS);
  assert.equal(restoredEngine.restoreState(loadedAfterBoot), true);
  assert.equal(restoredEngine.state, CONSTANTS.STATES.PAUSED);
  assert.equal(restoredEngine.round, engine.round);
  assert.equal(restoredEngine.score, engine.score);
  assert.equal(restoredEngine.restoreState({ invalid: true }), false);

  // 10. Reset button
  engine.reset();
  assert.equal(engine.state, CONSTANTS.STATES.WELCOME);

  // 11. Game Over Curtain Animation & gameOverAnimRow exposure
  engine.startNewGame();
  engine.triggerGameOver();
  assert.equal(engine.state, CONSTANTS.STATES.GAME_OVER);
  assert.equal(engine.getState().gameOverAnimRow, CONSTANTS.TOTAL_ROWS - 1);

  // Curtain animation fills rows from bottom to top
  for (let t = 0; t < 25; t++) {
    engine.tick(40);
  }
  // Bottom row must be filled with 1s and gameOverAnimRow < HIDDEN_ROWS for banner
  for (let c = 0; c < CONSTANTS.COLS; c++) {
    assert.equal(engine.grid[CONSTANTS.TOTAL_ROWS - 1][c], 1);
  }
  assert.ok(engine.getState().gameOverAnimRow < CONSTANTS.HIDDEN_ROWS);
});
