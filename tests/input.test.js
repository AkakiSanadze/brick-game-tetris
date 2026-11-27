const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../js/engine.js');
const { Storage } = require('../js/storage.js');
const { SoundChip } = require('../js/audio.js');
const { OptionsMenu } = require('../js/options.js');
const { InputHandler } = require('../js/input.js');
const { CONSTANTS } = require('../js/constants.js');

test('InputHandler handles SOCD, Options navigation, Sound persistence, and Reset Guard', () => {
  Storage.resetAll();
  const audio = new SoundChip();
  const engine = new Engine({ seed: 101 });
  let lastToast = null;
  const options = new OptionsMenu(engine, Storage, audio, {
    onToast: (msg) => { lastToast = msg; },
  });
  const input = new InputHandler(engine, audio, Storage, options, {
    onToast: (msg) => { lastToast = msg; },
  });

  // 1. Options navigation via InputHandler (including controlSpeed preset)
  input.handleActionDown('OPTIONS');
  assert.equal(engine.state, CONSTANTS.STATES.OPTIONS);
  input.handleActionDown('ROTATE'); // toggles ghostPiece
  assert.equal(Storage.getSettings().ghostPiece, true);
  input.handleActionDown('DOWN'); // index 1: holdEnabled
  assert.equal(options.selectedIndex, 1);
  input.handleActionDown('RIGHT'); // toggles holdEnabled
  assert.equal(Storage.getSettings().holdEnabled, true);
  input.handleActionDown('DOWN'); // index 2: soundMode
  input.handleActionDown('DOWN'); // index 3: controlSpeed
  assert.equal(options.selectedIndex, 3);
  assert.equal(input.getControlTiming().das, 170);
  input.handleActionDown('RIGHT'); // NORMAL -> FAST
  assert.equal(Storage.getSettings().controlSpeed, 2);
  assert.equal(input.getControlTiming().das, 110);
  input.handleActionDown('START_PAUSE'); // exits Options
  assert.equal(engine.state, CONSTANTS.STATES.WELCOME);

  // 1b. Effective LINES floor on Welcome screen at Round 30 (minGarbage = 5)
  engine.selectedStartRound = 30;
  input.handleActionDown('UP');
  assert.equal(engine.selectedStartGarbage, 6);
  input.handleActionDown('DOWN');
  assert.equal(engine.selectedStartGarbage, 5);
  input.handleActionDown('DOWN');
  assert.equal(engine.selectedStartGarbage, 5);
  engine.selectedStartRound = 1;
  engine.selectedStartGarbage = 0;

  // 2. Sound button persists mode to Storage
  input.handleActionDown('SOUND');
  assert.equal(Storage.getSettings().soundMode, 0);
  input.handleActionDown('SOUND');
  assert.equal(Storage.getSettings().soundMode, 1);

  // 3. Start game and test SOCD horizontal stack
  input.handleActionDown('START_PAUSE');
  assert.equal(engine.state, CONSTANTS.STATES.PLAYING);
  const startX = engine.currentPiece.x;
  input.handleActionDown('LEFT');
  assert.equal(engine.currentPiece.x, startX - 1);
  input.handleActionDown('RIGHT');
  assert.equal(engine.currentPiece.x, startX);
  input.handleActionUp('RIGHT'); // releasing RIGHT falls back to held LEFT
  assert.equal(engine.currentPiece.x, startX - 1);
  input.handleActionUp('LEFT');

  // 4. Reset guard when score > 0
  engine.softDrop();
  assert.ok(engine.score > 0);
  input.handleActionDown('RESET');
  assert.equal(engine.state, CONSTANTS.STATES.PAUSED);
  assert.equal(lastToast, 'TAP RESET AGAIN');

  // Second RESET confirms and returns to WELCOME
  input.handleActionDown('RESET');
  assert.equal(engine.state, CONSTANTS.STATES.WELCOME);

  input.releaseAllInputs();
});
