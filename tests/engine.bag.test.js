const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');

test('7-bag generator yields all 7 unique pieces in every 7-piece window', () => {
  const engine = new Engine({ seed: 999 });
  const allPieces = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  // Drain any remaining pieces in the bag so we start on an exact bag boundary
  engine.bag = [];

  for (let cycle = 0; cycle < 20; cycle++) {
    const cyclePieces = [];
    for (let i = 0; i < 7; i++) {
      cyclePieces.push(engine.drawFromBag());
    }

    assert.equal(cyclePieces.length, 7);
    allPieces.forEach((type) => {
      assert.ok(
        cyclePieces.includes(type),
        `Cycle ${cycle} must contain piece ${type}`
      );
    });
  }
});

test('7-bag seed determinism', () => {
  const engine1 = new Engine({ seed: 777 });
  const engine2 = new Engine({ seed: 777 });

  const seq1 = Array.from({ length: 50 }, () => engine1.drawFromBag());
  const seq2 = Array.from({ length: 50 }, () => engine2.drawFromBag());

  assert.deepEqual(seq1, seq2, 'Identical seed must yield identical bag sequence');
});
