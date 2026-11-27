// Pure, Deterministic Brick Game Engine
(function (global) {
  'use strict';

  const {
    COLS,
    ROWS,
    HIDDEN_ROWS,
    TOTAL_ROWS,
    PIECES,
    JLSTZ_KICKS,
    I_KICKS,
    getDropInterval,
    getLockDelay,
    getRoundTargetLines,
    getGarbageLinesCount,
    SCORE_TABLE,
    STATES,
  } = (typeof window !== 'undefined' && window.BG && window.BG.CONSTANTS)
    ? window.BG.CONSTANTS
    : require('./constants.js').CONSTANTS;

  const VALID_PIECE_TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  // Simple seedable PRNG (Mulberry32) for reproducible tests
  function createPrng(seed) {
    let a = (seed !== undefined ? seed : Math.floor(Math.random() * 2147483647)) >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  class Engine {
    constructor(options = {}) {
      this.random = createPrng(options.seed);
      this.options = {
        ghostPiece: false,
        holdEnabled: false,
        ...options,
      };

      this.callbacks = {
        onSound: options.onSound || (() => {}),
        onHaptic: options.onHaptic || (() => {}),
        onRoundClear: options.onRoundClear || (() => {}),
        onGameOver: options.onGameOver || (() => {}),
        onScoreChange: options.onScoreChange || (() => {}),
        onPieceSpawn: options.onPieceSpawn || (() => {}),
        onPieceLock: options.onPieceLock || (() => {}),
        onStateChange: options.onStateChange || (() => {}),
        onClearSave: options.onClearSave || (() => {}),
      };

      // Starting settings (Welcome screen adjustments)
      this.selectedStartRound = 1;
      this.selectedStartGarbage = 0;

      this.initState();
    }

    setSeed(seed) {
      this.random = createPrng(seed);
    }

    setState(nextState) {
      if (this.state !== nextState) {
        this.state = nextState;
        this.callbacks.onStateChange(nextState);
      }
    }

    initState() {
      this.grid = this.createEmptyGrid();
      this.score = 0;
      this.round = this.selectedStartRound;
      this.linesClearedTotal = 0;
      this.roundLinesCleared = 0;
      this.roundTargetLines = getRoundTargetLines(this.round);

      this.bag = [];
      this.currentPiece = null;
      this.nextPiece = null;
      this.holdPiece = null;
      this.canHold = true;

      // Drop and lock timing accumulators
      this.dropTimer = 0;
      this.lockTimer = 0;
      this.isLocking = false;
      this.lockResets = 0;
      this.maxLockResets = 15;

      // Scoring helpers
      this.combo = -1;
      this.backToBack = false;

      // Visual animations
      this.clearingRows = [];
      this.clearAnimTimer = 0;
      this.gameOverAnimRow = 0;
      this.gameOverTimer = 0;
      this.roundClearTimer = 0;

      // Refill bag and preview
      this.nextPiece = this.drawFromBag();
      this.state = STATES.WELCOME;
    }

    reset() {
      const prevState = this.state;
      this.initState();
      if (prevState !== STATES.WELCOME) {
        this.callbacks.onStateChange(STATES.WELCOME);
      }
      this.callbacks.onClearSave();
    }

    createEmptyGrid() {
      const grid = [];
      for (let r = 0; r < TOTAL_ROWS; r++) {
        grid.push(new Array(COLS).fill(0));
      }
      return grid;
    }

    drawFromBag() {
      if (this.bag.length === 0) {
        const types = [...VALID_PIECE_TYPES];
        // Fisher-Yates shuffle
        for (let i = types.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          const temp = types[i];
          types[i] = types[j];
          types[j] = temp;
        }
        this.bag = types;
      }
      return this.bag.pop();
    }

    startNewGame() {
      this.grid = this.createEmptyGrid();
      this.score = 0;
      this.round = this.selectedStartRound;
      this.linesClearedTotal = 0;
      this.roundLinesCleared = 0;
      this.roundTargetLines = getRoundTargetLines(this.round);
      this.combo = -1;
      this.backToBack = false;
      this.holdPiece = null;
      this.canHold = true;
      this.clearingRows = [];
      this.clearAnimTimer = 0;

      const garbageCount = Math.max(
        this.selectedStartGarbage,
        getGarbageLinesCount(this.round)
      );
      this.applyGarbageLines(garbageCount);

      this.bag = [];
      this.nextPiece = this.drawFromBag();
      this.setState(STATES.PLAYING);
      this.spawnPiece();
      if (this.state === STATES.PLAYING) {
        this.callbacks.onSound('start');
      }
    }

    applyGarbageLines(count) {
      if (count <= 0) return;
      const lines = Math.min(count, 12);
      for (let r = 0; r < lines; r++) {
        const rowIndex = TOTAL_ROWS - 1 - r;
        const hole1 = Math.floor(this.random() * COLS);
        let hole2 = Math.floor(this.random() * COLS);
        if (hole1 === hole2) hole2 = (hole1 + 1) % COLS;

        for (let c = 0; c < COLS; c++) {
          this.grid[rowIndex][c] = (c === hole1 || c === hole2) ? 0 : 1;
        }
      }
    }

    spawnPiece(pieceType = null, fromHold = false) {
      const type = pieceType || this.nextPiece;
      if (!pieceType) {
        this.nextPiece = this.drawFromBag();
      }
      const shapeMatrix = PIECES[type][0];
      const width = shapeMatrix[0].length;

      const x = Math.floor((COLS - width) / 2);
      const y = (type === 'I') ? 0 : 1;

      this.currentPiece = {
        type,
        rotation: 0,
        x,
        y,
      };

      this.canHold = true;
      this.dropTimer = 0;
      this.lockTimer = 0;
      this.isLocking = false;
      this.lockResets = 0;

      if (this.checkCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.rotation, type)) {
        this.triggerGameOver();
      } else if (!fromHold) {
        this.callbacks.onPieceSpawn(type);
      }
    }

    checkCollision(x, y, rotation, type) {
      const matrix = PIECES[type][rotation];
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c]) {
            const newX = x + c;
            const newY = y + r;

            if (newX < 0 || newX >= COLS || newY >= TOTAL_ROWS) {
              return true;
            }
            if (newY >= 0 && this.grid[newY][newX] !== 0) {
              return true;
            }
          }
        }
      }
      return false;
    }

    getGhostY() {
      if (!this.currentPiece) return 0;
      let ghostY = this.currentPiece.y;
      while (!this.checkCollision(
        this.currentPiece.x,
        ghostY + 1,
        this.currentPiece.rotation,
        this.currentPiece.type
      )) {
        ghostY++;
      }
      return ghostY;
    }

    move(dx) {
      if (this.state !== STATES.PLAYING || !this.currentPiece) return false;
      if (!this.checkCollision(
        this.currentPiece.x + dx,
        this.currentPiece.y,
        this.currentPiece.rotation,
        this.currentPiece.type
      )) {
        this.currentPiece.x += dx;
        if (this.isLocking && this.lockResets < this.maxLockResets) {
          this.lockTimer = 0;
          this.lockResets++;
        }
        this.callbacks.onSound('move');
        this.callbacks.onHaptic(6);
        return true;
      }
      return false;
    }

    rotate(direction = 1) {
      if (this.state !== STATES.PLAYING || !this.currentPiece) return false;
      const { type, rotation, x, y } = this.currentPiece;
      if (type === 'O') return true;

      const newRotation = (rotation + (direction === 1 ? 1 : 3)) % 4;
      const kickKey = `${rotation}->${newRotation}`;
      const kickTable = (type === 'I') ? I_KICKS[kickKey] : JLSTZ_KICKS[kickKey];

      if (!kickTable) return false;

      for (let i = 0; i < kickTable.length; i++) {
        const [dx, dy] = kickTable[i];
        const targetX = x + dx;
        const targetY = y - dy;

        if (!this.checkCollision(targetX, targetY, newRotation, type)) {
          this.currentPiece.x = targetX;
          this.currentPiece.y = targetY;
          this.currentPiece.rotation = newRotation;

          if (this.isLocking && this.lockResets < this.maxLockResets) {
            this.lockTimer = 0;
            this.lockResets++;
          }
          this.callbacks.onSound('rotate');
          this.callbacks.onHaptic(8);
          return true;
        }
      }
      return false;
    }

    softDrop() {
      if (this.state !== STATES.PLAYING || !this.currentPiece) return false;
      if (!this.checkCollision(
        this.currentPiece.x,
        this.currentPiece.y + 1,
        this.currentPiece.rotation,
        this.currentPiece.type
      )) {
        this.currentPiece.y += 1;
        this.score += SCORE_TABLE.SOFT_DROP_PER_ROW;
        this.callbacks.onScoreChange(this.score);
        this.dropTimer = 0;
        this.callbacks.onSound('softDrop');
        this.callbacks.onHaptic(5);
        return true;
      }
      return false;
    }

    hardDrop() {
      if (this.state !== STATES.PLAYING || !this.currentPiece) return 0;
      let droppedRows = 0;
      while (!this.checkCollision(
        this.currentPiece.x,
        this.currentPiece.y + 1,
        this.currentPiece.rotation,
        this.currentPiece.type
      )) {
        this.currentPiece.y += 1;
        droppedRows++;
      }

      this.score += droppedRows * SCORE_TABLE.HARD_DROP_PER_ROW;
      this.callbacks.onScoreChange(this.score);
      this.callbacks.onSound('hardDrop');
      this.callbacks.onHaptic(18);
      this.lockCurrentPiece();
      return droppedRows;
    }

    hold() {
      if (this.state !== STATES.PLAYING || !this.currentPiece || !this.canHold || !this.options.holdEnabled) {
        return false;
      }

      const currentType = this.currentPiece.type;
      if (this.holdPiece === null) {
        this.holdPiece = currentType;
        this.spawnPiece(null, true);
      } else {
        const swapType = this.holdPiece;
        this.holdPiece = currentType;
        this.spawnPiece(swapType, true);
      }
      this.canHold = false;
      this.callbacks.onSound('hold');
      this.callbacks.onHaptic(10);
      return true;
    }

    lockCurrentPiece() {
      if (!this.currentPiece) return;
      const { type, rotation, x, y } = this.currentPiece;
      const matrix = PIECES[type][rotation];

      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c]) {
            const gridY = y + r;
            const gridX = x + c;
            if (gridY >= 0 && gridY < TOTAL_ROWS && gridX >= 0 && gridX < COLS) {
              this.grid[gridY][gridX] = 1;
            }
          }
        }
      }

      this.currentPiece = null;
      this.checkLineClears();
      if (this.state === STATES.PLAYING) {
        this.callbacks.onPieceLock();
      }
    }

    checkLineClears() {
      const fullRows = [];
      for (let r = TOTAL_ROWS - 1; r >= 0; r--) {
        let isFull = true;
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] === 0) {
            isFull = false;
            break;
          }
        }
        if (isFull) {
          fullRows.push(r);
        }
      }

      if (fullRows.length > 0) {
        this.clearingRows = fullRows;
        this.clearAnimTimer = 220;
        this.callbacks.onSound(fullRows.length === 4 ? 'tetris' : 'lineClear');
        this.callbacks.onHaptic(fullRows.length === 4 ? 30 : 15);
      } else {
        this.combo = -1;
        this.spawnPiece();
      }
    }

    applyLineClears() {
      if (this.clearingRows.length === 0) return;

      const linesCount = this.clearingRows.length;
      for (const row of this.clearingRows) {
        this.grid.splice(row, 1);
        this.grid.unshift(new Array(COLS).fill(0));
      }

      let baseScore = 0;
      if (linesCount === 1) baseScore = SCORE_TABLE.SINGLE;
      else if (linesCount === 2) baseScore = SCORE_TABLE.DOUBLE;
      else if (linesCount === 3) baseScore = SCORE_TABLE.TRIPLE;
      else if (linesCount === 4) {
        baseScore = SCORE_TABLE.TETRIS;
        if (this.backToBack) {
          baseScore = Math.floor(baseScore * SCORE_TABLE.BACK_TO_BACK_MULTIPLIER);
        }
        this.backToBack = true;
      }

      if (linesCount < 4) {
        this.backToBack = false;
      }

      this.combo++;
      const comboScore = this.combo > 0 ? this.combo * SCORE_TABLE.COMBO_MULTIPLIER * this.round : 0;
      const roundMultiplier = this.round;
      this.score += (baseScore * roundMultiplier) + comboScore;

      this.linesClearedTotal += linesCount;
      this.roundLinesCleared += linesCount;
      this.callbacks.onScoreChange(this.score);

      this.clearingRows = [];

      if (this.roundLinesCleared >= this.roundTargetLines) {
        this.triggerRoundClear();
      } else {
        this.spawnPiece();
      }
    }

    triggerRoundClear() {
      this.setState(STATES.ROUND_CLEAR);
      this.roundClearTimer = 1400;
      this.score += 1000 * this.round;
      this.callbacks.onScoreChange(this.score);
      this.callbacks.onSound('roundClear');
      this.callbacks.onRoundClear(this.round);
    }

    advanceRound() {
      this.round++;
      this.roundLinesCleared = 0;
      this.roundTargetLines = getRoundTargetLines(this.round);
      this.grid = this.createEmptyGrid();

      const garbageCount = getGarbageLinesCount(this.round);
      this.applyGarbageLines(garbageCount);

      this.setState(STATES.PLAYING);
      this.spawnPiece();
    }

    triggerGameOver() {
      this.gameOverAnimRow = TOTAL_ROWS - 1;
      this.gameOverTimer = 0;
      this.currentPiece = null;
      this.setState(STATES.GAME_OVER);
      this.callbacks.onClearSave();
      this.callbacks.onSound('gameOver');
      this.callbacks.onGameOver(this.score, this.round);
    }

    finishGameOverAnim() {
      if (this.state !== STATES.GAME_OVER) return;
      while (this.gameOverAnimRow >= HIDDEN_ROWS) {
        for (let c = 0; c < COLS; c++) {
          this.grid[this.gameOverAnimRow][c] = 1;
        }
        this.gameOverAnimRow--;
      }
    }

    togglePause() {
      if (this.state === STATES.PLAYING) {
        this.setState(STATES.PAUSED);
        this.callbacks.onSound('pause');
        return true;
      } else if (this.state === STATES.PAUSED) {
        this.setState(STATES.PLAYING);
        this.callbacks.onSound('pause');
        return true;
      }
      return false;
    }

    tick(dt) {
      if (this.state === STATES.PLAYING) {
        this.updatePlaying(dt);
      } else if (this.state === STATES.ROUND_CLEAR) {
        this.roundClearTimer -= dt;
        if (this.roundClearTimer <= 0) {
          this.advanceRound();
        }
      } else if (this.state === STATES.GAME_OVER) {
        if (this.gameOverAnimRow >= HIDDEN_ROWS) {
          this.gameOverTimer += dt;
          while (this.gameOverTimer >= 35 && this.gameOverAnimRow >= HIDDEN_ROWS) {
            for (let c = 0; c < COLS; c++) {
              this.grid[this.gameOverAnimRow][c] = 1;
            }
            this.gameOverAnimRow--;
            this.gameOverTimer -= 35;
          }
        }
      }
    }

    updatePlaying(dt) {
      if (this.clearingRows.length > 0) {
        this.clearAnimTimer -= dt;
        if (this.clearAnimTimer <= 0) {
          this.applyLineClears();
        }
        return;
      }

      if (!this.currentPiece) return;

      const dropInterval = getDropInterval(this.round);
      const lockDelay = getLockDelay(this.round);

      const onGround = this.checkCollision(
        this.currentPiece.x,
        this.currentPiece.y + 1,
        this.currentPiece.rotation,
        this.currentPiece.type
      );

      if (onGround) {
        this.isLocking = true;
        this.lockTimer += dt;
        if (this.lockTimer >= lockDelay) {
          this.lockCurrentPiece();
          return;
        }
      } else {
        this.isLocking = false;
        this.lockTimer = 0;

        this.dropTimer += dt;
        if (this.dropTimer >= dropInterval) {
          const rowsToDrop = Math.max(1, Math.floor(this.dropTimer / dropInterval));
          let dropped = 0;
          for (let i = 0; i < rowsToDrop; i++) {
            if (!this.checkCollision(
              this.currentPiece.x,
              this.currentPiece.y + 1,
              this.currentPiece.rotation,
              this.currentPiece.type
            )) {
              this.currentPiece.y += 1;
              dropped++;
            } else {
              this.isLocking = true;
              break;
            }
          }
          if (this.isLocking) {
            this.dropTimer = 0;
          } else {
            this.dropTimer -= dropped * dropInterval;
          }
        }
      }
    }

    serializeState() {
      if (
        this.state !== STATES.PLAYING &&
        this.state !== STATES.PAUSED &&
        this.state !== STATES.ROUND_CLEAR
      ) {
        return null;
      }
      return {
        version: 1,
        grid: this.grid.map((row) => row.slice()),
        score: this.score,
        round: this.round,
        linesClearedTotal: this.linesClearedTotal,
        roundLinesCleared: this.roundLinesCleared,
        roundTargetLines: this.roundTargetLines,
        bag: [...this.bag],
        currentPiece: this.currentPiece ? { ...this.currentPiece } : null,
        nextPiece: this.nextPiece,
        holdPiece: this.holdPiece,
        canHold: this.canHold,
        combo: this.combo,
        backToBack: this.backToBack,
        selectedStartRound: this.selectedStartRound,
        selectedStartGarbage: this.selectedStartGarbage,
      };
    }

    restoreState(saved) {
      if (!saved || typeof saved !== 'object') return false;
      if (!Array.isArray(saved.grid) || saved.grid.length !== TOTAL_ROWS) return false;
      for (let r = 0; r < TOTAL_ROWS; r++) {
        if (!Array.isArray(saved.grid[r]) || saved.grid[r].length !== COLS) return false;
      }
      if (!VALID_PIECE_TYPES.includes(saved.nextPiece)) return false;

      this.grid = saved.grid.map((row) => row.map((cell) => (cell ? 1 : 0)));
      this.score = Math.max(0, Number(saved.score) || 0);
      this.round = Math.max(1, Number(saved.round) || 1);
      this.linesClearedTotal = Math.max(0, Number(saved.linesClearedTotal) || 0);
      this.roundLinesCleared = Math.max(0, Number(saved.roundLinesCleared) || 0);
      this.roundTargetLines = Math.max(1, Number(saved.roundTargetLines) || getRoundTargetLines(this.round));
      this.bag = Array.isArray(saved.bag)
        ? saved.bag.filter((t) => VALID_PIECE_TYPES.includes(t))
        : [];
      this.nextPiece = saved.nextPiece;
      this.holdPiece = VALID_PIECE_TYPES.includes(saved.holdPiece) ? saved.holdPiece : null;
      this.canHold = saved.canHold !== undefined ? Boolean(saved.canHold) : true;
      this.combo = typeof saved.combo === 'number' ? saved.combo : -1;
      this.backToBack = Boolean(saved.backToBack);
      this.selectedStartRound = Math.max(1, Math.min(99, Number(saved.selectedStartRound) || 1));
      this.selectedStartGarbage = Math.max(0, Math.min(10, Number(saved.selectedStartGarbage) || 0));

      this.clearingRows = [];
      this.clearAnimTimer = 0;
      this.dropTimer = 0;
      this.lockTimer = 0;
      this.isLocking = false;
      this.lockResets = 0;

      if (
        saved.currentPiece &&
        VALID_PIECE_TYPES.includes(saved.currentPiece.type) &&
        typeof saved.currentPiece.x === 'number' &&
        typeof saved.currentPiece.y === 'number' &&
        typeof saved.currentPiece.rotation === 'number'
      ) {
        const rot = ((saved.currentPiece.rotation % 4) + 4) % 4;
        if (!this.checkCollision(saved.currentPiece.x, saved.currentPiece.y, rot, saved.currentPiece.type)) {
          this.currentPiece = {
            type: saved.currentPiece.type,
            x: saved.currentPiece.x,
            y: saved.currentPiece.y,
            rotation: rot,
          };
        } else {
          this.spawnPiece();
        }
      } else {
        this.spawnPiece();
      }

      if (this.state !== STATES.GAME_OVER) {
        this.setState(STATES.PAUSED);
      }
      return true;
    }

    getState() {
      return {
        state: this.state,
        grid: this.grid,
        currentPiece: this.currentPiece ? { ...this.currentPiece } : null,
        nextPiece: this.nextPiece,
        holdPiece: this.holdPiece,
        canHold: this.canHold,
        ghostY: this.options.ghostPiece ? this.getGhostY() : null,
        score: this.score,
        round: this.round,
        linesRemaining: Math.max(0, this.roundTargetLines - this.roundLinesCleared),
        roundTargetLines: this.roundTargetLines,
        roundLinesCleared: this.roundLinesCleared,
        linesClearedTotal: this.linesClearedTotal,
        selectedStartRound: this.selectedStartRound,
        selectedStartGarbage: this.selectedStartGarbage,
        clearingRows: [...this.clearingRows],
        clearAnimTimer: this.clearAnimTimer,
        gameOverAnimRow: this.gameOverAnimRow,
        isLocking: this.isLocking,
        dropInterval: getDropInterval(this.round),
        lockDelay: getLockDelay(this.round),
      };
    }
  }

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  global.BG.export('Engine', Engine, typeof module !== 'undefined' ? module : null);
})(typeof globalThis !== 'undefined' ? globalThis : this);
