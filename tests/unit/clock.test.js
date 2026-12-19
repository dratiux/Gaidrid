// Regression: the Arabic 12-hour marker used to be concatenated into the
// same 72px line as the digits. formatClock() keeps the time and the marker
// as separate parts so the UI can size the marker independently.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { formatClock } = loadScript('js/i18n.js', ['formatClock']);

test('clock: 12-hour time keeps a separate day-period key', () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(19, 18, 0, false))),
    { time: '07:18', period: 'day_pm' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(0, 5, 9, false))),
    { time: '12:05', period: 'day_am' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(12, 0, 0, false))),
    { time: '12:00', period: 'day_pm' });
});

test('clock: seconds are optional and 24-hour has no marker', () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(19, 18, 42, false, true))),
    { time: '07:18:42', period: 'day_pm' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(0, 5, 9, true))),
    { time: '00:05', period: '' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(formatClock(23, 59, 59, true, true))),
    { time: '23:59:59', period: '' });
});
