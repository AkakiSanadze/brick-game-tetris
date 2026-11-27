// 7-Segment LCD Digit Renderer for Canvas
(function (global) {
  'use strict';

  // Segment bitmasks: [a, b, c, d, e, f, g]
  // a: 0x01 (top)
  // b: 0x02 (top right)
  // c: 0x04 (bottom right)
  // d: 0x08 (bottom)
  // e: 0x10 (bottom left)
  // f: 0x20 (top left)
  // g: 0x40 (center)
  const DIGIT_MASKS = {
    '0': 0x01 | 0x02 | 0x04 | 0x08 | 0x10 | 0x20,        // 0x3F
    '1': 0x02 | 0x04,                                    // 0x06
    '2': 0x01 | 0x02 | 0x40 | 0x10 | 0x08,               // 0x5B
    '3': 0x01 | 0x02 | 0x40 | 0x04 | 0x08,               // 0x4F
    '4': 0x20 | 0x40 | 0x02 | 0x04,                      // 0x66
    '5': 0x01 | 0x20 | 0x40 | 0x04 | 0x08,               // 0x6D
    '6': 0x01 | 0x20 | 0x40 | 0x10 | 0x04 | 0x08,        // 0x7D
    '7': 0x01 | 0x02 | 0x04,                             // 0x07
    '8': 0x01 | 0x02 | 0x04 | 0x08 | 0x10 | 0x20 | 0x40, // 0x7F
    '9': 0x01 | 0x02 | 0x04 | 0x08 | 0x20 | 0x40,        // 0x6F
    '-': 0x40,
    ' ': 0x00,
  };

  function drawHorizSegment(ctx, x, y, w, t, color) {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(t));
  }

  function drawVertSegment(ctx, x, y, t, h, color) {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(t), Math.round(h));
  }

  function drawDigit(ctx, char, x, y, width, height, litColor, unlitColor) {
    const mask = DIGIT_MASKS[char] || 0;
    const thickness = Math.max(2, Math.round(width * 0.20));
    const halfH = height / 2;
    const inset = Math.round(thickness * 0.35);

    // a: top
    drawHorizSegment(ctx, x + inset, y, width - inset * 2, thickness, (mask & 0x01) ? litColor : unlitColor);
    // b: top right
    drawVertSegment(ctx, x + width - thickness, y + inset, thickness, halfH - inset * 1.5, (mask & 0x02) ? litColor : unlitColor);
    // c: bottom right
    drawVertSegment(ctx, x + width - thickness, y + halfH + inset * 0.5, thickness, halfH - inset * 1.5, (mask & 0x04) ? litColor : unlitColor);
    // d: bottom
    drawHorizSegment(ctx, x + inset, y + height - thickness, width - inset * 2, thickness, (mask & 0x08) ? litColor : unlitColor);
    // e: bottom left
    drawVertSegment(ctx, x, y + halfH + inset * 0.5, thickness, halfH - inset * 1.5, (mask & 0x10) ? litColor : unlitColor);
    // f: top left
    drawVertSegment(ctx, x, y + inset, thickness, halfH - inset * 1.5, (mask & 0x20) ? litColor : unlitColor);
    // g: center
    drawHorizSegment(ctx, x + inset, y + halfH - thickness / 2, width - inset * 2, thickness, (mask & 0x40) ? litColor : unlitColor);
  }

  /**
   * Draw a number with right-alignment, overflow clamping, and faint background 888888
   */
  function drawSegmentNumber(ctx, number, totalDigits, x, y, digitWidth, digitHeight, gap, litColor, unlitColor) {
    const maxVal = Math.pow(10, totalDigits) - 1;
    const numeric = Number(number);
    const clamped = Number.isFinite(numeric)
      ? Math.min(maxVal, Math.max(0, Math.floor(numeric)))
      : 0;
    const str = String(clamped).padStart(totalDigits, ' ');

    for (let i = 0; i < totalDigits; i++) {
      const char = str[i];
      const posX = x + i * (digitWidth + gap);

      // 1. Draw full faint background '8' with unlitColor for all segments
      drawDigit(ctx, '8', posX, y, digitWidth, digitHeight, unlitColor, unlitColor);

      // 2. Draw active lit segments for the character
      if (char !== ' ') {
        drawDigit(ctx, char, posX, y, digitWidth, digitHeight, litColor, null);
      }
    }
  }

  const Segments = {
    drawDigit,
    drawSegmentNumber,
    DIGIT_MASKS,
  };

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  global.BG.export('Segments', Segments, typeof module !== 'undefined' ? module : null);
})(typeof globalThis !== 'undefined' ? globalThis : this);
