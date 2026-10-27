const test = require('node:test');
const assert = require('node:assert/strict');
const { Segments } = require('../js/segments.js');

test('7-segment masks definition for all digits 0-9', () => {
  const { DIGIT_MASKS } = Segments;
  for (let d = 0; d <= 9; d++) {
    const mask = DIGIT_MASKS[String(d)];
    assert.ok(mask !== undefined, `Mask for digit ${d} must exist`);
    assert.ok(mask > 0, `Mask for digit ${d} must be non-zero`);
  }

  // '8' must have all 7 segments lit: 0x7F
  assert.equal(DIGIT_MASKS['8'], 0x7F, "'8' must have all 7 segments lit");

  // '0' has all except middle segment g: 0x3F
  assert.equal(DIGIT_MASKS['0'], 0x3F);

  // '1' has segments b and c: 0x06
  assert.equal(DIGIT_MASKS['1'], 0x06);
});
