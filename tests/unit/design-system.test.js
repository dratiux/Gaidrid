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
  assert.ok(!/overlay-divider\/50/.test(html), 'a non-existent divider utility is in the markup');
  assert.match(html, /id="settingsTabs"[^>]*class="settings-tab-strip/);
  for (const key of ['sec_home', 'sec_clock', 'sec_weather', 'sec_sports', 'sec_news', 'sec_backup']) {
    assert.match(html, new RegExp('pt-3 overlay-divider[^>]*>\\s*<h4[^>]*data-i18n="' + key + '"'),
      key + ' header lost its divider');
  }
});

test('controls: the ladder has three heights and four radii', () => {
  assert.match(tokens, /--nt-control-h-dense:\s*32px/);
  assert.match(tokens, /--nt-control-h:\s*36px/);
  assert.match(tokens, /--nt-control-h-touch:\s*44px/);
  assert.match(tokens, /--nt-radius-chip:\s*8px/);
  assert.match(tokens, /--nt-radius-control:\s*12px/);
  assert.match(tokens, /--nt-radius-card:\s*16px/);
  assert.match(tokens, /--nt-radius-overlay:\s*20px/);
  for (const cls of ['.nt-control', '.nt-control-dense', '.nt-control-touch', '.nt-card']) {
    assert.ok(css.includes(cls + ' {'), 'missing ' + cls);
  }
});

test('controls: named modal controls use the ladder, not one-off heights', () => {
  for (const id of ['#tmSettingsBtn', '#tasksClearBtn', '#sportsTabMatches', '.settings-tab']) {
    assert.ok(css.includes(id), 'no ladder rule for ' + id);
  }
});

test('settings: the mobile tab strip keeps 20px end padding', () => {
  assert.match(css, /@media \(max-width: 640px\)\s*\{[\s\S]*?#settingsTabs\s*\{[\s\S]*?padding-inline-end:\s*20px/);
});

test('borders: modal internals use the chrome and content tokens', () => {
  assert.match(css, /\[role="dialog"\]\[aria-modal="true"\] \[class\*="border-gray-100"\][\s\S]*?border-color:\s*var\(--nt-border-content\)/);
  assert.match(css, /\[role="dialog"\]\[aria-modal="true"\] :is\(input, select, textarea\)\s*\{[\s\S]*?border-color:\s*var\(--nt-border\)/);
});

test('chips: leagues, default leagues and news filters use the one component', () => {
  const sports = fs.readFileSync(R + 'js/sports.js', 'utf8');
  const news = fs.readFileSync(R + 'js/news.js', 'utf8');
  assert.ok((sports.match(/class="nt-chip"/g) || []).length >= 2, 'sports league and default league');
  assert.match(news, /class="nt-chip"/);
  assert.match(css, /\.nt-chip\s*\{[\s\S]*?min-height:\s*var\(--nt-control-h-dense\)/);
  assert.match(css, /\.nt-chip\s*\{[\s\S]*?border-radius:\s*var\(--nt-radius-chip\)/);
  assert.match(css, /\.nt-chip\s*\{[\s\S]*?padding:\s*0 var\(--nt-chip-pad\)/);
  assert.match(css, /\.nt-chip\[aria-pressed="true"\][^{]*\{[\s\S]*?box-shadow:\s*inset 0 0 0 2px rgb\(var\(--accent-rgb\)\)/);
});

test('unread: the tools badge and the news dot share one colour and shape', () => {
  const news = fs.readFileSync(R + 'js/news.js', 'utf8');
  assert.match(css, /\.nav-badge\s*\{[\s\S]*?background:\s*rgb\(var\(--accent-rgb\)\)/);
  assert.match(css, /\.nav-badge\s*\{[\s\S]*?border-radius:\s*9999px/);
  const dot = (news.match(/class="[^"]*news-unread[^"]*"/) || [''])[0];
  assert.match(dot, /bg-google-blue/);
  assert.match(dot, /rounded-full/);
});

test('rtl: directional icons mirror with the rtl variant', () => {
  assert.match(html, /id="sportsPrevDay"[\s\S]*?fa-chevron-left[^"]*rtl:rotate-180/);
  assert.match(html, /id="sportsNextDay"[\s\S]*?fa-chevron-right[^"]*rtl:rotate-180/);
  assert.match(html, /id="newsBackBtn"[\s\S]*?fa-arrow-left[^"]*rtl:rotate-180/);
  assert.match(html, /id="paletteHint" dir="ltr"/);
});
