// Regression checks for two reported accessibility defects: the greeting
// text contrast on the page backdrop, and the unnamed input in the shared
// prompt dialog. Values are read from the shipped HTML, not repeated here.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const R = path.resolve(__dirname, '..', '..') + '/';
const html = fs.readFileSync(R + 'newtab.html', 'utf8');
const tokens = fs.readFileSync(R + 'css/tokens.css', 'utf8');

const LIGHT_BG = '#EEEEEE'; // body bg-[#EEEEEE]
const DARK_BG = '#212832';  // body dark:bg-[#212832]

function channel(c) {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminance(hex) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

test('accessibility: greeting text reaches 4.5:1 on both backdrops', () => {
  const m = html.match(/<div id="digitalGreeting"[^>]*class="([^"]*)"/);
  assert.ok(m, 'digitalGreeting not found');
  const cls = m[1];
  const dark = (cls.match(/dark:text-\[#([0-9a-f]{6})\]/i) || [])[1];
  const lightCls = cls.replace(/dark:text-\[#[0-9a-f]{6}\]/i, '');
  const lightHex = (lightCls.match(/text-\[#([0-9a-f]{6})\]/i) || [])[1];
  const token = (tokens.match(/--google-blue:\s*(#[0-9a-f]{6})/i) || [])[1];
  const light = lightHex ? '#' + lightHex : (lightCls.includes('text-google-blue') ? token : null);
  assert.ok(light && dark, 'greeting needs an explicit light and dark text color');
  assert.ok(contrast(light, LIGHT_BG) >= 4.5,
    'light greeting ' + light + ' on ' + LIGHT_BG + ' is ' + contrast(light, LIGHT_BG).toFixed(2) + ':1');
  assert.ok(contrast('#' + dark, DARK_BG) >= 4.5,
    'dark greeting #' + dark + ' on ' + DARK_BG + ' is ' + contrast('#' + dark, DARK_BG).toFixed(2) + ':1');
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
