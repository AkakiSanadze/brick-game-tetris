const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { CONSTANTS } = require('../js/constants.js');

test('Line clear detection and scoring', () => {
  const engine = new Engine({ seed: 555 });
  engine.startNewGame();

  const bottomRow = CONSTANTS.TOTAL_ROWS - 1;
  // Fill bottom row except column 0
  for (let c = 1; c < CONSTANTS.COLS; c++) {
    engine.grid[bottomRow][c] = 1;
  }

  // Position an I-piece vertically so its blocks land in column 0
  // PIECES.I[1] has column index 2 filled, so x = -2 places block at grid column 0
  engine.spawnPiece('I');
  engine.rotate(1); // vertical
  engine.currentPiece.x = -2;
  engine.currentPiece.y = bottomRow - 3; // spanning bottomRow-3 to bottomRow

  // Lock the piece
  engine.lockCurrentPiece();

  // Clearing rows should be detected
  assert.equal(engine.clearingRows.length, 1);
  assert.equal(engine.clearingRows[0], bottomRow);

  // Apply clears
  engine.applyLineClears();

  assert.equal(engine.linesClearedTotal, 1);
  assert.equal(engine.roundLinesCleared, 1);
  assert.ok(engine.score >= 100, 'Score should increase after single line clear');
});

test('Tetris (4 lines) gives back-to-back bonus on second consecutive Tetris', () => {
  const engine = new Engine({ seed: 101 });
  engine.startNewGame();
  engine.round = 1;

  // Clear 1st Tetris manually
  engine.clearingRows = [18, 19, 20, 21];
  const scoreBefore = engine.score;
  engine.applyLineClears();
  const firstTetrisPoints = engine.score - scoreBefore;
  assert.equal(firstTetrisPoints, 800, 'First Tetris is 800 * 1 = 800');
  assert.equal(engine.backToBack, true, 'Back-to-back should be set to true');

  // Clear 2nd consecutive Tetris
  engine.clearingRows = [18, 19, 20, 21];
  const scoreBefore2 = engine.score;
  engine.applyLineClears();
  const secondTetrisPoints = engine.score - scoreBefore2;
  // 800 * 1.5 + combo bonus
  assert.ok(
    secondTetrisPoints >= 1200,
    `Second Tetris with Back-to-Back should be >= 1200 points, got ${secondTetrisPoints}`
  );
});
