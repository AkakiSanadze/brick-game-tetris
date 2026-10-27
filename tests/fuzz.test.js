const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { CONSTANTS } = require('../js/constants.js');

test('Fuzz / Invariant test over 100 randomized games and 10,000 actions', () => {
  for (let game = 0; game < 100; game++) {
    const engine = new Engine({ seed: 1000 + game, holdEnabled: true, ghostPiece: true });
    engine.startNewGame();

    let prevScore = 0;
    const actions = ['left', 'right', 'rotateCW', 'rotateCCW', 'softDrop', 'hardDrop', 'hold'];

    for (let step = 0; step < 100; step++) {
      if (engine.state === CONSTANTS.STATES.GAME_OVER) {
        break;
      }

      const action = actions[Math.floor(engine.random() * actions.length)];
      switch (action) {
        case 'left': engine.move(-1); break;
        case 'right': engine.move(1); break;
        case 'rotateCW': engine.rotate(1); break;
        case 'rotateCCW': engine.rotate(-1); break;
        case 'softDrop': engine.softDrop(); break;
        case 'hardDrop': engine.hardDrop(); break;
        case 'hold': engine.hold(); break;
      }

      // Step simulation clock by 50ms
      engine.tick(50);

      // Verify Invariants:
      // 1. Score never decreases
      assert.ok(
        engine.score >= prevScore,
        `Score must never decrease (was ${prevScore}, now ${engine.score})`
      );
      prevScore = engine.score;

      // 2. All grid cells are binary (0 or 1)
      for (let r = 0; r < CONSTANTS.TOTAL_ROWS; r++) {
        for (let c = 0; c < CONSTANTS.COLS; c++) {
          const cell = engine.grid[r][c];
          assert.ok(
            cell === 0 || cell === 1,
            `Grid cell at [${r}, ${c}] must be 0 or 1, got ${cell}`
          );
        }
      }

      // 3. Active piece inside valid bounds
      if (engine.currentPiece && engine.state === CONSTANTS.STATES.PLAYING) {
        assert.equal(
          engine.checkCollision(
            engine.currentPiece.x,
            engine.currentPiece.y,
            engine.currentPiece.rotation,
            engine.currentPiece.type
          ),
          false,
          'Active piece must never be in collision during play'
        );
      }
    }
  }
});
