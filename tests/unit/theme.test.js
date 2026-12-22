// Unit tests for js/theme.js: resolveThemeDark() — the pure core of
// applyTheme(). Covers light/dark/auto, OS-pref, autoNight (fixed clock),
// the no-matchMedia conservative default, and the offline/dino override.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadAtScripts } = require('./lib.js');

const NAMES = ['resolveThemeDark', 'nightNow', 'faviconForDark'];
// Load both files with clock pinned at `min`; returns { resolveThemeDark, nightNow, faviconForDark }.
const at = (min) => loadAtScripts(['js/night-window.js', 'js/theme.js'], min, NAMES);
const T = at(12 * 60); // noon: outside the 22:00-07:00 night window
const NIGHT = at(23.5 * 60);

test('theme: explicit light/dark win over everything', () => {
  assert.strictEqual(T.resolveThemeDark('light', false, '22:00', '07:00', false, null, true, T.nightNow), false);
  assert.strictEqual(T.resolveThemeDark('dark', false, '22:00', '07:00', false, null, false, T.nightNow), true);
});

test('theme: auto follows the OS preference', () => {
  assert.strictEqual(T.resolveThemeDark('auto', false, '22:00', '07:00', false, null, true, T.nightNow), true);
  assert.strictEqual(T.resolveThemeDark('auto', false, '22:00', '07:00', false, null, false, T.nightNow), false);
});

test('theme: autoNight forces dark inside the night window', () => {
  // 23:30 is inside 22:00-07:00; nightNow comes from night-window.js
  assert.strictEqual(NIGHT.resolveThemeDark('auto', true, '22:00', '07:00', false, null, false, NIGHT.nightNow), true);
});

test('theme: autoNight is a no-op outside the night window', () => {
  // noon: window inactive → follows the OS pref (false)
  assert.strictEqual(T.resolveThemeDark('auto', true, '22:00', '07:00', false, null, false, T.nightNow), false);
});

test('theme: autoNight never flips explicit light (legacy semantics: light wins)', () => {
  assert.strictEqual(NIGHT.resolveThemeDark('light', true, '22:00', '07:00', false, null, false, NIGHT.nightNow), false);
});

test('theme: auto + no matchMedia defaults conservative-dark (legacy inline behavior)', () => {
  // media=null mirrors `window.matchMedia` being absent: the original
  // applyTheme left dark=true in auto mode
  assert.strictEqual(T.resolveThemeDark('auto', false, '22:00', '07:00', false, null, null, T.nightNow), true);
});

test('theme: offline — the dino game owns the appearance', () => {
  assert.strictEqual(T.resolveThemeDark('light', false, '22:00', '07:00', true, true, false, T.nightNow), true, 'dinoMoon true forces dark even in light mode');
  assert.strictEqual(T.resolveThemeDark('dark', false, '22:00', '07:00', true, false, true, T.nightNow), false, 'dinoMoon false forces light even in dark mode');
  assert.strictEqual(T.resolveThemeDark('dark', false, '22:00', '07:00', true, null, false, T.nightNow), true, 'dinoMoon null falls back to mode logic');
});

test('theme: favicon picks the contrasting SVG for the resolved theme', () => {
  assert.strictEqual(T.faviconForDark(false), 'assets/icons/gaidrid-logo.svg', 'light chrome keeps the navy glyph');
  assert.strictEqual(T.faviconForDark(true), 'assets/icons/gaidrid-logo-inverse.svg', 'dark chrome gets the light glyph');
});
