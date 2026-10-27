// Canvas-based LCD Screen Renderer (Pixel-faithful to Brick Game 9999-in-1)
(function (global) {
  'use strict';

  const Segments = (typeof window !== 'undefined' && window.BG && window.BG.Segments)
    ? window.BG.Segments
    : require('./segments.js').Segments;

  const CONSTANTS = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
    ? window.BG.CONSTANTS
    : require('./constants.js').CONSTANTS;

  const {
    COLS,
    ROWS,
    HIDDEN_ROWS,
    TOTAL_ROWS,
    PIECES,
    STATES,
  } = CONSTANTS;

  // Authentic 1990s LCD Colors
  const PALETTE = {
    LCD_BG: '#98a483',
    PIXEL_LIT: '#181b13',
    PIXEL_UNLIT: 'rgba(24, 27, 19, 0.15)',
    PIXEL_GHOST: 'rgba(24, 27, 19, 0.32)',
    BORDER: '#181b13',
  };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

      this.baseWidth = 440;
      this.baseHeight = 580;

      this.cellWidth = 24;
      this.cellHeight = 24;
      this.gridOffsetX = 18;
      this.gridOffsetY = 24;

      this.animTick = 0;
      this.dirty = true;

      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const rect = this.canvas.getBoundingClientRect();
      const cssWidth = rect.width || this.baseWidth;
      const cssHeight = rect.height || this.baseHeight;

      this.canvas.width = Math.round(cssWidth * this.dpr);
      this.canvas.height = Math.round(cssHeight * this.dpr);

      this.ctx.resetTransform?.();
      this.ctx.scale(this.canvas.width / this.baseWidth, this.canvas.height / this.baseHeight);
      this.dirty = true;
    }

    drawBrick(x, y, size, lit = true, ghost = false) {
      const ctx = this.ctx;
      const px = Math.round(x);
      const py = Math.round(y);
      const s = Math.round(size);

      if (!lit && !ghost) {
        ctx.strokeStyle = PALETTE.PIXEL_UNLIT;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
        return;
      }

      if (ghost) {
        ctx.strokeStyle = PALETTE.PIXEL_GHOST;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
        return;
      }

      // Lit authentic LCD brick
      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.fillRect(px, py, s, s);

      // Inner LCD background cutout
      const gap = Math.max(1, Math.round(s * 0.16));
      ctx.fillStyle = PALETTE.LCD_BG;
      ctx.fillRect(px + gap, py + gap, s - gap * 2, s - gap * 2);

      // Inner filled square
      const innerMargin = Math.max(2, Math.round(s * 0.28));
      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.fillRect(px + innerMargin, py + innerMargin, s - innerMargin * 2, s - innerMargin * 2);
    }

    render(engine, storage, audio) {
      const ctx = this.ctx;
      const state = engine.getState();
      this.animTick++;

      ctx.fillStyle = PALETTE.LCD_BG;
      ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);

      this.drawPlayfieldBorder();
      this.drawDeadGrid();

      if (state.state === STATES.WELCOME) {
        this.renderWelcomeScreen(engine, state, storage);
      } else if (state.state === STATES.OPTIONS) {
        this.renderOptionsScreen(engine, storage);
      } else {
        this.renderGamePlayfield(engine, state);
      }

      this.renderSidebar(engine, state, storage, audio);
    }

    drawPlayfieldBorder() {
      const ctx = this.ctx;
      const gw = COLS * this.cellWidth;
      const gh = ROWS * this.cellHeight;

      ctx.strokeStyle = PALETTE.BORDER;
      ctx.lineWidth = 3;
      ctx.strokeRect(this.gridOffsetX - 4, this.gridOffsetY - 4, gw + 8, gh + 8);

      ctx.lineWidth = 1;
      ctx.strokeRect(this.gridOffsetX - 7, this.gridOffsetY - 7, gw + 14, gh + 14);
    }

    drawDeadGrid() {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = this.gridOffsetX + c * this.cellWidth;
          const y = this.gridOffsetY + r * this.cellHeight;
          this.drawBrick(x, y, this.cellWidth - 1, false);
        }
      }
    }

    renderGamePlayfield(engine, state) {
      const ctx = this.ctx;
      const { grid, currentPiece, ghostY, clearingRows, clearAnimTimer } = state;

      for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
        const viewY = r - HIDDEN_ROWS;
        const isClearing = clearingRows.includes(r);
        const flashVisible = isClearing ? (Math.floor(clearAnimTimer / 50) % 2 === 0) : true;

        if (flashVisible) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] !== 0) {
              const x = this.gridOffsetX + c * this.cellWidth;
              const y = this.gridOffsetY + viewY * this.cellHeight;
              this.drawBrick(x, y, this.cellWidth - 1, true);
            }
          }
        }
      }

      if (currentPiece && ghostY !== null && ghostY >= HIDDEN_ROWS && ghostY !== currentPiece.y) {
        const matrix = PIECES[currentPiece.type][currentPiece.rotation];
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (matrix[r][c]) {
              const gy = ghostY + r - HIDDEN_ROWS;
              const gx = currentPiece.x + c;
              if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
                const x = this.gridOffsetX + gx * this.cellWidth;
                const y = this.gridOffsetY + gy * this.cellHeight;
                this.drawBrick(x, y, this.cellWidth - 1, false, true);
              }
            }
          }
        }
      }

      if (currentPiece) {
        const matrix = PIECES[currentPiece.type][currentPiece.rotation];
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (matrix[r][c]) {
              const py = currentPiece.y + r - HIDDEN_ROWS;
              const px = currentPiece.x + c;
              if (py >= 0 && py < ROWS && px >= 0 && px < COLS) {
                const x = this.gridOffsetX + px * this.cellWidth;
                const y = this.gridOffsetY + py * this.cellHeight;
                this.drawBrick(x, y, this.cellWidth - 1, true);
              }
            }
          }
        }
      }

      if (state.state === STATES.PAUSED) {
        this.drawBanner('PAUSED');
      } else if (state.state === STATES.ROUND_CLEAR) {
        this.drawBanner(`ROUND ${state.round} CLEAR!`);
      } else if (state.state === STATES.GAME_OVER) {
        if (state.gameOverAnimRow < HIDDEN_ROWS) {
          this.drawBanner('GAME OVER');
        }
      }
    }

    drawBanner(text) {
      const ctx = this.ctx;
      const gw = COLS * this.cellWidth;
      const cy = this.gridOffsetY + (ROWS * this.cellHeight) / 2;

      ctx.fillStyle = PALETTE.LCD_BG;
      ctx.fillRect(this.gridOffsetX + 10, cy - 24, gw - 20, 48);

      ctx.strokeStyle = PALETTE.BORDER;
      ctx.lineWidth = 2;
      ctx.strokeRect(this.gridOffsetX + 10, cy - 24, gw - 20, 48);

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.font = 'bold 18px "Courier New", monospace, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, this.gridOffsetX + gw / 2, cy);
    }

    renderWelcomeScreen(engine, state, storage) {
      const ctx = this.ctx;
      const gw = COLS * this.cellWidth;
      const centerX = this.gridOffsetX + gw / 2;

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.textAlign = 'center';

      ctx.font = '900 24px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillText('WELCOME', centerX, this.gridOffsetY + 46);

      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillStyle = 'rgba(24, 27, 19, 0.78)';
      ctx.fillText('TAP DIRECTION', centerX, this.gridOffsetY + 84);
      ctx.fillText('BTNS TO SELECT,', centerX, this.gridOffsetY + 102);
      ctx.fillText('TAP START TO PLAY', centerX, this.gridOffsetY + 120);

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText('[ SHARE ]', centerX, this.gridOffsetY + 160);

      const showcasePiece = 'T';
      const rot = Math.floor(this.animTick / 45) % 4;
      const mat = PIECES[showcasePiece][rot];
      const startX = centerX - (mat[0].length * this.cellWidth) / 2;
      const startY = this.gridOffsetY + 200;

      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
          if (mat[r][c]) {
            this.drawBrick(
              startX + c * this.cellWidth,
              startY + r * this.cellHeight,
              this.cellWidth - 1,
              true
            );
          }
        }
      }

      const bottomY = this.gridOffsetY + 14 * this.cellHeight;
      const samplePattern = [
        [1, 1, 1, 0, 0, 0, 1, 1, 1, 1],
        [1, 1, 1, 1, 0, 0, 1, 1, 1, 1],
        [1, 1, 1, 1, 0, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
        [1, 1, 1, 1, 0, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ];

      for (let r = 0; r < samplePattern.length; r++) {
        for (let c = 0; c < COLS; c++) {
          if (samplePattern[r][c]) {
            this.drawBrick(
              this.gridOffsetX + c * this.cellWidth,
              bottomY + r * this.cellHeight,
              this.cellWidth - 1,
              true
            );
          }
        }
      }
    }

    renderOptionsScreen(engine, storage) {
      const ctx = this.ctx;
      const gw = COLS * this.cellWidth;
      const centerX = this.gridOffsetX + gw / 2;
      const settings = storage.getSettings();

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.textAlign = 'center';
      ctx.font = '900 20px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillText('OPTIONS', centerX, this.gridOffsetY + 40);

      const items = [
        `GHOST: ${settings.ghostPiece ? 'ON' : 'OFF'}`,
        `HOLD: ${settings.holdEnabled ? 'ON' : 'OFF'}`,
        `SOUND: ${settings.soundMode === 2 ? 'SFX+MUS' : settings.soundMode === 1 ? 'SFX' : 'MUTE'}`,
        `HAPTICS: ${settings.haptics ? 'ON' : 'OFF'}`,
        `RESET SCORES`,
      ];

      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'left';
      items.forEach((item, idx) => {
        const y = this.gridOffsetY + 80 + idx * 32;
        ctx.fillText(item, this.gridOffsetX + 20, y);
      });

      ctx.textAlign = 'center';
      ctx.font = '11px -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(24, 27, 19, 0.7)';
      ctx.fillText('TAP OPTIONS TO CLOSE', centerX, this.gridOffsetY + 320);
    }

    renderSidebar(engine, state, storage, audio) {
      const ctx = this.ctx;
      const sbX = 276;
      const hiScore = Math.max(storage.getHiScore(), state.score);

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.textAlign = 'left';

      // 1. HI-SCORE
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillText('HI-SCORE', sbX, this.gridOffsetY + 16);
      Segments.drawSegmentNumber(
        ctx,
        hiScore,
        6,
        sbX + 26,
        this.gridOffsetY + 26,
        18,
        28,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 2. LEVELS
      ctx.fillText('LEVELS', sbX, this.gridOffsetY + 76);
      const levelDisplay = state.state === STATES.WELCOME
        ? state.selectedStartRound
        : state.round;
      Segments.drawSegmentNumber(
        ctx,
        levelDisplay,
        6,
        sbX + 26,
        this.gridOffsetY + 86,
        18,
        28,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 3. SPEED
      ctx.fillText('SPEED', sbX, this.gridOffsetY + 136);
      const speedVal = Math.min(99, Math.max(1, state.round));
      Segments.drawSegmentNumber(
        ctx,
        speedVal,
        2,
        sbX + 110,
        this.gridOffsetY + 144,
        18,
        28,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 4. NEXT PIECE PREVIEW BOX
      ctx.fillText('NEXT', sbX, this.gridOffsetY + 196);
      this.drawNextBox(sbX + 28, this.gridOffsetY + 208, state.nextPiece);

      // 5. STATUS ICONS
      this.drawStatusIcons(sbX, this.gridOffsetY + 460, audio, state);
    }

    drawNextBox(x, y, pieceType) {
      const ctx = this.ctx;
      const previewCellSize = 18;

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          this.drawBrick(
            x + c * previewCellSize,
            y + r * previewCellSize,
            previewCellSize - 1,
            false
          );
        }
      }

      if (!pieceType || !PIECES[pieceType]) return;

      const matrix = PIECES[pieceType][0];
      const offsetX = x + Math.round((4 - matrix[0].length) / 2) * previewCellSize;
      const offsetY = y + Math.round((4 - matrix.length) / 2) * previewCellSize;

      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c]) {
            this.drawBrick(
              offsetX + c * previewCellSize,
              offsetY + r * previewCellSize,
              previewCellSize - 1,
              true
            );
          }
        }
      }
    }

    drawStatusIcons(x, y, audio, state) {
      const ctx = this.ctx;
      const mode = audio ? audio.soundMode : 2;

      ctx.fillStyle = (mode > 0) ? PALETTE.PIXEL_LIT : PALETTE.PIXEL_UNLIT;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.lineTo(x + 11, y + 2);
      ctx.lineTo(x + 11, y + 16);
      ctx.lineTo(x + 6, y + 12);
      ctx.lineTo(x + 2, y + 12);
      ctx.closePath();
      ctx.fill();

      if (mode > 0) {
        ctx.strokeStyle = PALETTE.PIXEL_LIT;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 11, y + 9, 5, -Math.PI / 3, Math.PI / 3);
        ctx.stroke();
        if (mode === 2) {
          ctx.beginPath();
          ctx.arc(x + 11, y + 9, 9, -Math.PI / 3, Math.PI / 3);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = PALETTE.PIXEL_LIT;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 14, y + 5); ctx.lineTo(x + 20, y + 13);
        ctx.moveTo(x + 20, y + 5); ctx.lineTo(x + 14, y + 13);
        ctx.stroke();
      }

      const isPaused = (state.state === STATES.PAUSED);
      ctx.fillStyle = isPaused ? PALETTE.PIXEL_LIT : PALETTE.PIXEL_UNLIT;
      ctx.fillRect(x + 36, y + 3, 3, 12);
      ctx.fillRect(x + 42, y + 3, 3, 12);

      const now = new Date();
      const m = String(now.getMinutes()).padStart(2, '0');
      const s = String(now.getSeconds()).padStart(2, '0');
      const timeStr = `${m[1]}:${s}`;

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.font = 'bold 15px -apple-system, monospace';
      ctx.fillText(timeStr, x + 58, y + 14);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports.Renderer = Renderer;
    module.exports.PALETTE = PALETTE;
  }
  if (typeof window !== 'undefined') {
    window.BG = window.BG || {};
    window.BG.Renderer = Renderer;
    window.BG.PALETTE = PALETTE;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
