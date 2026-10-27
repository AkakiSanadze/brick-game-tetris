const test = require('node:test');
const assert = require('node:assert/strict');
const { CONSTANTS } = require('../js/constants.js');

test('Speed interval curve is strictly decreasing from round 1 to 100', () => {
  const { getDropInterval, getLockDelay } = CONSTANTS;

  let prevInterval = getDropInterval(1);
  assert.equal(prevInterval, 800, 'Round 1 interval must be exactly 800ms');

  for (let r = 2; r <= 100; r++) {
    const curInterval = getDropInterval(r);
    assert.ok(
      curInterval < prevInterval,
      `Interval for round ${r} (${curInterval}ms) must be strictly less than round ${r - 1} (${prevInterval}ms)`
    );
    assert.ok(
      !isNaN(curInterval) && curInterval > 0,
      `Round ${r} interval must be a valid positive number`
    );
    prevInterval = curInterval;
  }

  // At round 100, interval reaches 1G (<= 16.6ms)
  const round100 = getDropInterval(100);
  assert.ok(
    round100 <= 16.6,
    `Round 100 interval (${round100}ms) must reach 1G threshold (<= 16.6ms)`
  );

  // Beyond round 100 (20G)
  const round120 = getDropInterval(120);
  assert.ok(round120 <= round100, 'Round 120 should be even faster (20G)');

  // Lock delay behavior
  assert.equal(getLockDelay(1), 500, 'Early rounds have standard 500ms lock delay');
  assert.equal(getLockDelay(100), 500, 'Round 100 still maintains 500ms lock delay');
  assert.ok(
    getLockDelay(135) < 500,
    'Round 135 lock delay must begin dropping below 500ms'
  );
  assert.equal(
    getLockDelay(150),
    150,
    'Round 150 lock delay must reach 150ms impossible human threshold'
  );
});
