const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const t = loadScript('js/focus-timer.js', [
  'FOCUS_DURATIONS', 'focusDurationSeconds', 'focusSecondsLeft', 'focusFormatClock',
  'focusButtonLabel', 'focusFinishState', 'focusSkipBreak', 'focusRestore'
]);

test('focus: duration choices clamp to 15/25/50', () => {
  assert.deepStrictEqual(Array.from(t.FOCUS_DURATIONS), [15, 25, 50]);
  assert.strictEqual(t.focusDurationSeconds(15), 900);
  assert.strictEqual(t.focusDurationSeconds(50), 3000);
  assert.strictEqual(t.focusDurationSeconds(99), 1500);
});

test('focus: seconds left never go negative', () => {
  assert.strictEqual(t.focusSecondsLeft(10000, 4000), 6);
  assert.strictEqual(t.focusSecondsLeft(1000, 4000), 0);
  assert.strictEqual(t.focusFormatClock(1500), '25:00');
  assert.strictEqual(t.focusFormatClock(65), '01:05');
});

test('focus: button label follows pause/resume/start', () => {
  assert.strictEqual(t.focusButtonLabel(true, true, 'focus'), 'pause');
  assert.strictEqual(t.focusButtonLabel(false, true, 'focus'), 'resume');
  assert.strictEqual(t.focusButtonLabel(false, false, 'focus'), 'start');
  assert.strictEqual(t.focusButtonLabel(false, false, 'break'), 'resume');
});

test('focus: finishing a focus session starts a break and credits focus', () => {
  const next = t.focusFinishState('focus', 25, 1000000);
  assert.strictEqual(next.mode, 'break');
  assert.strictEqual(next.doneFocus, true);
  assert.strictEqual(next.running, true);
  assert.strictEqual(next.endsAt - 1000000, 300000);
});

test('focus: restoring a running session keeps its end timestamp', () => {
  const s = t.focusRestore({ pomoEndsAt: 1000000, pomoMode: 'focus', pomoRunning: true, pomoDuration: 50 }, 900000);
  assert.strictEqual(s.running, true);
  assert.strictEqual(s.seconds, 100);
  assert.strictEqual(s.duration, 50);
});

test('focus: an expired running session is reported as finished', () => {
  const s = t.focusRestore({ pomoEndsAt: 900000, pomoMode: 'focus', pomoRunning: true, pomoDuration: 25 }, 1000000);
  assert.strictEqual(s.running, false);
  assert.strictEqual(s.expired, true);
  assert.strictEqual(s.expiredMode, 'focus');
});

test('focus: skipping a break returns to an idle focus session', () => {
  const s = t.focusSkipBreak(15);
  assert.strictEqual(s.mode, 'focus');
  assert.strictEqual(s.running, false);
  assert.strictEqual(s.seconds, 900);
});
