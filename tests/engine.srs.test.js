const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');

test('SRS rotation kicks against wall', () => {
  const engine = new Engine({ seed: 42 });
  engine.startNewGame();

  // Test I-piece rotation near left wall
  engine.spawnPiece('I');
  engine.currentPiece.x = 0;
  engine.currentPiece.y = 5;

  // In rotation 0, I-piece occupies columns 0,1,2,3
  // Rotate CW -> should wall kick if needed
  const rotated = engine.rotate(1);
  assert.equal(rotated, true, 'I-piece should successfully rotate CW near wall');
  assert.equal(engine.currentPiece.rotation, 1);

  // Check collision is false
  assert.equal(
    engine.checkCollision(
      engine.currentPiece.x,
      engine.currentPiece.y,
      engine.currentPiece.rotation,
      engine.currentPiece.type
    ),
    false,
    'Rotated position must be valid'
  );
});

test('O-piece rotation is no-op and always valid', () => {
  const engine = new Engine({ seed: 42 });
  engine.startNewGame();
  engine.spawnPiece('O');
  const initialRot = engine.currentPiece.rotation;
  const rotated = engine.rotate(1);
  assert.equal(rotated, true);
  assert.equal(engine.currentPiece.rotation, initialRot);
});

test('T-piece wall kick in corner', () => {
  const engine = new Engine({ seed: 123 });
  engine.startNewGame();
  engine.spawnPiece('T');
  engine.currentPiece.x = 8; // Right wall
  engine.currentPiece.y = 10;

  const rotatedCW = engine.rotate(1);
  assert.equal(rotatedCW, true, 'T piece should wall kick near right boundary');
  assert.ok(engine.currentPiece.x <= 7, 'T piece should kick left away from wall');
});
