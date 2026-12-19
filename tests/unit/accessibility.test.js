// Regression checks for two reported accessibility defects: the greeting
// text contrast on the page backdrop, and the unnamed input in the shared
// prompt dialog. Values are read from the shipped HTML, not repeated here.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const R = path.resolve(__dirname, '..', '..') + '/';
const html = fs.readFileSync(R + 'newtab.html', 'utf8');

test('accessibility: the greeting colour comes from the CSS rule that wins', () => {
  // The computed contrast for every accent is asserted in the browser smoke
  // test. Here we pin the source: the HTML must not set a colour the CSS
  // overrides, and both theme rules must darken/lighten the accent.
  const m = html.match(/<div id="digitalGreeting"[^>]*class="([^"]*)"/);
  assert.ok(m, 'digitalGreeting not found');
  assert.ok(!/text-\[#|text-google-blue/.test(m[1]), 'HTML must not set a competing colour');
  const css = fs.readFileSync(R + 'css/gaidrid.css', 'utf8');
  assert.match(css, /#digitalGreeting\s*\{[\s\S]*?color:\s*color-mix\(in srgb, rgb\(var\(--accent-rgb\)\) 60%, #0f172a\)/i,
    'light rule must mix the accent toward ink');
  assert.match(css, /\.dark #digitalGreeting\s*\{[\s\S]*?color:\s*color-mix\(in srgb, rgb\(var\(--accent-rgb\)\) 65%, white\)/i,
    'dark rule must mix the accent toward white');
});

test('accessibility: the prompt dialog input has an accessible name', () => {
  const tag = (html.match(/<input[^>]*id="promptInput"[^>]*>/) || [])[0];
  assert.ok(tag, 'promptInput not found');
  const labelledBy = (tag.match(/aria-labelledby="([^"]+)"/) || [])[1];
  const label = (tag.match(/aria-label="([^"]+)"/) || [])[1];
  assert.ok(label || labelledBy, 'promptInput has no aria-label or aria-labelledby');
  if (labelledBy) {
    assert.ok(new RegExp('id="' + labelledBy + '"').test(html), 'aria-labelledby target #' + labelledBy + ' does not exist');
  }
});
