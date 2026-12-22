// Unit tests for js/night-window.js (scheduled-night window logic).
// "now" is pinned via a shimmable Date so wrap-midnight math is deterministic.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadAt } = require('./lib.js');

const at = (min) => loadAt('js/night-window.js', min, ['nightNow']).nightNow;

test('night-window: full-day window 00:00-24:00 is always inside', () => {
  assert.strictEqual(at(12 * 60)('00:00', '24:00'), true, '24:00 parses as 1440 → always inside');
});

test('night-window: zero-length window is false', () => {
  assert.strictEqual(at(300)('05:00', '05:00'), false);
});

test('night-window: normal (non-wrapping) window', () => {
  assert.strictEqual(at(12.5 * 60)('10:00', '16:00'), true);
  assert.strictEqual(at(9 * 60)('10:00', '16:00'), false);
  assert.strictEqual(at(17 * 60)('10:00', '16:00'), false);
});

test('night-window: window that wraps past midnight', () => {
  assert.strictEqual(at(23.5 * 60)('23:00', '01:00'), true);
  assert.strictEqual(at(30)('23:00', '01:00'), true);
  assert.strictEqual(at(12 * 60)('23:00', '01:00'), false);
});

test('night-window: start is inclusive, end is exclusive', () => {
  assert.strictEqual(at(10 * 60)('10:00', '16:00'), true, 'cur == start is inside');
  assert.strictEqual(at(16 * 60)('10:00', '16:00'), false, 'cur == end is outside');
});

test('night-window: guards bad input (empty / null / undefined)', () => {
  assert.strictEqual(at(12 * 60)('', ''), false);
  assert.strictEqual(at(12 * 60)(null, undefined), false);
});
