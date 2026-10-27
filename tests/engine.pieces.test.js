const test = require('node:test');
const assert = require('node:assert/strict');
const { CONSTANTS } = require('../js/constants.js');

test('Pieces definition and block counts', () => {
  const { PIECES } = CONSTANTS;
  const types = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  assert.equal(Object.keys(PIECES).length, 7);

  types.forEach((type) => {
    assert.ok(PIECES[type], `Piece ${type} exists`);
    assert.equal(PIECES[type].length, 4, `Piece ${type} has 4 rotation states`);

    PIECES[type].forEach((matrix, rotIndex) => {
      let blockCount = 0;
      matrix.forEach((row) => {
        row.forEach((cell) => {
          if (cell === 1) blockCount++;
        });
      });
      assert.equal(
        blockCount,
        4,
        `Piece ${type} rotation ${rotIndex} must contain exactly 4 blocks`
      );
    });
  });
});
