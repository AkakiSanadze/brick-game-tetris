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

test('drawSegmentNumber clamps overflow and invalid numbers safely', () => {
  const { drawSegmentNumber } = Segments;
  const rects = [];
  const mockCtx = {
    fillStyle: '',
    fillRect(x, y, w, h) {
      rects.push({ x, y, w, h, color: this.fillStyle });
    },
  };

  // 2 digits with value 150 -> clamped to 99
  drawSegmentNumber(mockCtx, 150, 2, 0, 0, 10, 20, 2, '#000', '#ccc');
  const litRects = rects.filter((r) => r.color === '#000');
  // Digit '9' has 6 lit segments -> two '9's = 12 lit rects
  assert.equal(litRects.length, 12);

  // Negative / NaN safely render '0'
  rects.length = 0;
  drawSegmentNumber(mockCtx, -50, 1, 0, 0, 10, 20, 2, '#000', '#ccc');
  const zeroLit = rects.filter((r) => r.color === '#000');
  assert.equal(zeroLit.length, 6); // '0' has 6 segments
});
