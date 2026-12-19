// Regression: overlays used four different divider colours. One token now
// drives every rule, inset by the container's own padding.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const R = path.resolve(__dirname, '..', '..') + '/';
const tokens = fs.readFileSync(R + 'css/tokens.css', 'utf8');
const css = fs.readFileSync(R + 'css/gaidrid.css', 'utf8');
const html = fs.readFileSync(R + 'newtab.html', 'utf8');

test('dividers: one token for light and dark', () => {
  assert.match(tokens, /--nt-divider:\s*rgba\(17,\s*24,\s*39,\s*0\.08\)/);
  assert.match(tokens, /html\.dark\s*\{[\s\S]*?--nt-divider:\s*rgba\(255,\s*255,\s*255,\s*0\.10\)/);
});

test('dividers: weather rows and footer use the token', () => {
  const details = [...css.matchAll(/\.weather-detail\s*\{[^}]*\}/g)].map((m) => m[0]).join('\n');
  const foot = [...css.matchAll(/\.weather-panel-foot\s*\{[^}]*\}/g)].map((m) => m[0]).join('\n');
  assert.match(details, /border-block-start:\s*1px solid var\(--nt-divider\)/);
  assert.match(foot, /border-block-start:\s*1px solid var\(--nt-divider\)/);
});

test('dividers: no overlay keeps a raw Tailwind border rule', () => {
  assert.ok(!/border-t border-gray-100/.test(html), 'raw border-t left in an overlay');
  assert.ok(!/border-b border-gray-200 dark:border-white\/10/.test(html), 'raw border-b left in an overlay');
  assert.match(html, /id="settingsTabs"[^>]*class="settings-tab-strip/);
  assert.ok((html.match(/overlay-divider(?!-b)/g) || []).length >= 9, 'overlay footers/headers use the shared class');
});
