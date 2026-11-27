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
    getGarbageLinesCount,
  } = CONSTANTS;

  // Authentic 1990s LCD Colors
  const PALETTE = {
    LCD_BG: '#98a483',
    PIXEL_LIT: '#181b13',
    PIXEL_UNLIT: 'rgba(24, 27, 19, 0.14)',
    PIXEL_GHOST: 'rgba(24, 27, 19, 0.34)',
    BORDER: '#181b13',
  };

  // Interactive hit zones in base canvas coordinates (440x580)
  const HIT_ZONES = {
    SHARE: { x: 40, y: 155, w: 196, h: 48 },
    HOLD_BOX: { x: 274, y: 205, w: 156, h: 215 },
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

      this.dirty = true;
      this.toastText = null;
      this.toastUntil = 0;

      // Offscreen static background cache (LCD bg, playfield border, 200 dead cells)
      this.bgCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      this.bgCtx = this.bgCanvas ? this.bgCanvas.getContext('2d', { alpha: false }) : null;

      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const rect = this.canvas.getBoundingClientRect();
      const cssWidth = rect.width || this.baseWidth;
      const cssHeight = rect.height || this.baseHeight;

      this.canvas.width = Math.max(1, Math.round(cssWidth * this.dpr));
      this.canvas.height = Math.max(1, Math.round(cssHeight * this.dpr));

      if (this.ctx.resetTransform) {
        this.ctx.resetTransform();
      } else {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      this.ctx.scale(this.canvas.width / this.baseWidth, this.canvas.height / this.baseHeight);

      this.buildStaticCache();
      this.dirty = true;
    }

    buildStaticCache() {
      if (!this.bgCanvas || !this.bgCtx) return;
      this.bgCanvas.width = this.canvas.width;
      this.bgCanvas.height = this.canvas.height;

      if (this.bgCtx.resetTransform) {
        this.bgCtx.resetTransform();
      } else {
        this.bgCtx.setTransform(1, 0, 0, 1, 0, 0);
      }
      this.bgCtx.scale(this.bgCanvas.width / this.baseWidth, this.bgCanvas.height / this.baseHeight);

      this.bgCtx.fillStyle = PALETTE.LCD_BG;
      this.bgCtx.fillRect(0, 0, this.baseWidth, this.baseHeight);

      this.drawPlayfieldBorder(this.bgCtx);
      this.drawDeadGrid(this.bgCtx);
    }

    showToast(text, durationMs = 1500) {
      this.toastText = text;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.toastUntil = now + durationMs;
      this.dirty = true;
    }

    isToastActive() {
      if (!this.toastText) return false;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now >= this.toastUntil) {
        this.toastText = null;
        return false;
      }
      return true;
    }

    drawBrick(ctx, x, y, size, lit = true, ghost = false) {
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

    render(engine, storage, audio, optionsMenu = null) {
      const ctx = this.ctx;
      const state = engine.getState();

      if (this.bgCanvas) {
        ctx.drawImage(this.bgCanvas, 0, 0, this.baseWidth, this.baseHeight);
      } else {
        ctx.fillStyle = PALETTE.LCD_BG;
        ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);
        this.drawPlayfieldBorder(ctx);
        this.drawDeadGrid(ctx);
      }

      if (state.state === STATES.WELCOME) {
        this.renderWelcomeScreen(engine, state, storage);
      } else if (state.state === STATES.OPTIONS) {
        this.renderOptionsScreen(engine, storage, optionsMenu);
      } else {
        this.renderGamePlayfield(engine, state);
      }

      this.renderSidebar(engine, state, storage, audio);

      if (this.isToastActive()) {
        this.drawBanner(this.toastText);
      }

      this.dirty = false;
    }

    drawPlayfieldBorder(ctx) {
      const gw = COLS * this.cellWidth;
      const gh = ROWS * this.cellHeight;

      ctx.strokeStyle = PALETTE.BORDER;
      ctx.lineWidth = 3;
      ctx.strokeRect(this.gridOffsetX - 4, this.gridOffsetY - 4, gw + 8, gh + 8);

      ctx.lineWidth = 1;
      ctx.strokeRect(this.gridOffsetX - 7, this.gridOffsetY - 7, gw + 14, gh + 14);
    }

    drawDeadGrid(ctx) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = this.gridOffsetX + c * this.cellWidth;
          const y = this.gridOffsetY + r * this.cellHeight;
          this.drawBrick(ctx, x, y, this.cellWidth - 1, false);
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
              this.drawBrick(ctx, x, y, this.cellWidth - 1, true);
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
                this.drawBrick(ctx, x, y, this.cellWidth - 1, false, true);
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
                this.drawBrick(ctx, x, y, this.cellWidth - 1, true);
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
      ctx.font = 'bold 17px "Courier New", monospace, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, this.gridOffsetX + gw / 2, cy);
      ctx.textBaseline = 'alphabetic';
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
      ctx.fillStyle = 'rgba(24, 27, 19, 0.82)';
      ctx.fillText('TAP DIRECTION', centerX, this.gridOffsetY + 84);
      ctx.fillText('BTNS TO SELECT,', centerX, this.gridOffsetY + 102);
      ctx.fillText('TAP START TO PLAY', centerX, this.gridOffsetY + 120);

      // Share button box
      ctx.strokeStyle = PALETTE.BORDER;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(centerX - 58, this.gridOffsetY + 139, 116, 28);
      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText('[ SHARE ]', centerX, this.gridOffsetY + 158);

      const showcasePiece = 'T';
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const rot = Math.floor(now / 750) % 4;
      const mat = PIECES[showcasePiece][rot];
      const startX = centerX - (mat[0].length * this.cellWidth) / 2;
      const startY = this.gridOffsetY + 204;

      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
          if (mat[r][c]) {
            this.drawBrick(
              ctx,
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
              ctx,
              this.gridOffsetX + c * this.cellWidth,
              bottomY + r * this.cellHeight,
              this.cellWidth - 1,
              true
            );
          }
        }
      }
    }

    renderOptionsScreen(engine, storage, optionsMenu) {
      const ctx = this.ctx;
      const gw = COLS * this.cellWidth;
      const centerX = this.gridOffsetX + gw / 2;
      const settings = storage.getSettings();
      const selectedIdx = optionsMenu ? optionsMenu.selectedIndex : 0;

      // Clear playfield background so text stays sharp above dead grid
      ctx.fillStyle = PALETTE.LCD_BG;
      ctx.fillRect(this.gridOffsetX + 2, this.gridOffsetY + 2, gw - 4, ROWS * this.cellHeight - 4);

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.textAlign = 'center';
      ctx.font = '900 20px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillText('OPTIONS', centerX, this.gridOffsetY + 42);

      const soundLabel = settings.soundMode === 2
        ? 'SFX+MUS'
        : settings.soundMode === 1
          ? 'SFX'
          : 'MUTE';

      const controlPreset = typeof storage.getControlPreset === 'function'
        ? storage.getControlPreset(settings.controlSpeed)
        : { label: 'NORMAL' };

      const items = [
        `GHOST: ${settings.ghostPiece ? 'ON' : 'OFF'}`,
        `HOLD: ${settings.holdEnabled ? 'ON' : 'OFF'}`,
        `SOUND: ${soundLabel}`,
        `CONTROL: ${controlPreset.label}`,
        `HAPTICS: ${settings.haptics ? 'ON' : 'OFF'}`,
        'RESET SCORES',
      ];

      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'left';
      items.forEach((item, idx) => {
        const y = this.gridOffsetY + 86 + idx * 38;
        const isSelected = idx === selectedIdx;

        if (isSelected) {
          ctx.fillStyle = PALETTE.PIXEL_LIT;
          ctx.fillRect(this.gridOffsetX + 10, y - 18, gw - 20, 26);
          ctx.fillStyle = PALETTE.LCD_BG;
          ctx.fillText(`> ${item}`, this.gridOffsetX + 16, y);
        } else {
          ctx.fillStyle = PALETTE.PIXEL_LIT;
          ctx.fillText(`  ${item}`, this.gridOffsetX + 16, y);
        }
      });

      ctx.textAlign = 'center';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.fillText('UP/DN: SELECT', centerX, this.gridOffsetY + 370);
      ctx.fillText('L/R or ROTATE: SET', centerX, this.gridOffsetY + 390);
      ctx.fillStyle = 'rgba(24, 27, 19, 0.78)';
      ctx.fillText('OPTIONS / START: EXIT', centerX, this.gridOffsetY + 420);
    }

    renderSidebar(engine, state, storage, audio) {
      const ctx = this.ctx;
      const sbX = 276;
      const settings = storage.getSettings();
      const hiScore = Math.max(storage.getHiScore(), state.score);

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.textAlign = 'left';

      // 1. SCORE (Current Score)
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", monospace';
      ctx.fillText('SCORE', sbX, this.gridOffsetY + 14);
      Segments.drawSegmentNumber(
        ctx,
        state.score,
        6,
        sbX + 20,
        this.gridOffsetY + 22,
        18,
        28,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 2. HI-SCORE
      ctx.fillText('HI-SCORE', sbX, this.gridOffsetY + 70);
      Segments.drawSegmentNumber(
        ctx,
        hiScore,
        6,
        sbX + 20,
        this.gridOffsetY + 78,
        18,
        28,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 3. LEVEL (3 digits) & LINES (2 digits)
      ctx.fillText('LEVEL', sbX, this.gridOffsetY + 126);
      const levelDisplay = state.state === STATES.WELCOME
        ? state.selectedStartRound
        : state.round;
      Segments.drawSegmentNumber(
        ctx,
        levelDisplay,
        3,
        sbX + 2,
        this.gridOffsetY + 134,
        16,
        26,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      ctx.fillText('LINES', sbX + 94, this.gridOffsetY + 126);
      const linesDisplay = state.state === STATES.WELCOME
        ? Math.max(state.selectedStartGarbage, getGarbageLinesCount(state.selectedStartRound))
        : state.linesRemaining;
      Segments.drawSegmentNumber(
        ctx,
        linesDisplay,
        2,
        sbX + 96,
        this.gridOffsetY + 134,
        16,
        26,
        3,
        PALETTE.PIXEL_LIT,
        PALETTE.PIXEL_UNLIT
      );

      // 4. NEXT PIECE PREVIEW BOX
      ctx.fillText('NEXT', sbX, this.gridOffsetY + 184);
      this.drawPreviewBox(sbX + 34, this.gridOffsetY + 194, state.nextPiece, true, 18);

      // 5. HOLD PIECE PREVIEW BOX (when enabled in Options)
      if (settings.holdEnabled) {
        ctx.fillStyle = PALETTE.PIXEL_LIT;
        ctx.fillText('HOLD', sbX, this.gridOffsetY + 286);
        this.drawPreviewBox(
          sbX + 34,
          this.gridOffsetY + 296,
          state.holdPiece,
          state.canHold,
          18
        );
      }

      // 6. STATUS ICONS & REAL CLOCK (HH:MM)
      this.drawStatusIcons(sbX, this.gridOffsetY + 462, audio, state);
    }

    drawPreviewBox(x, y, pieceType, active = true, previewCellSize = 18) {
      const ctx = this.ctx;

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          this.drawBrick(
            ctx,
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
              ctx,
              offsetX + c * previewCellSize,
              offsetY + r * previewCellSize,
              previewCellSize - 1,
              active,
              !active
            );
          }
        }
      }
    }

    drawStatusIcons(x, y, audio, state) {
      const ctx = this.ctx;
      const mode = audio ? audio.soundMode : 2;

      // Speaker icon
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

      // Pause indicator
      const isPaused = (state.state === STATES.PAUSED);
      ctx.fillStyle = isPaused ? PALETTE.PIXEL_LIT : PALETTE.PIXEL_UNLIT;
      ctx.fillRect(x + 34, y + 3, 3, 12);
      ctx.fillRect(x + 40, y + 3, 3, 12);

      // Authentic HH:MM clock with blinking colon
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const colonVisible = (now.getSeconds() % 2) === 0;

      ctx.fillStyle = PALETTE.PIXEL_LIT;
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(hh, x + 56, y + 14);
      if (colonVisible) {
        ctx.fillText(':', x + 76, y + 13);
      }
      ctx.fillText(mm, x + 86, y + 14);
    }
  }

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  const mod = typeof module !== 'undefined' ? module : null;
  global.BG.export('Renderer', Renderer, mod);
  global.BG.export('PALETTE', PALETTE, mod);
  global.BG.export('HIT_ZONES', HIT_ZONES, mod);
})(typeof globalThis !== 'undefined' ? globalThis : this);
