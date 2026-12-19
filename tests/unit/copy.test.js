// Regression: leaked template strings and a misnamed palette group.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScript } = require('./lib.js');

const R = path.resolve(__dirname, '..', '..') + '/';
const html = fs.readFileSync(R + 'newtab.html', 'utf8');
const { I18N } = loadScript('js/i18n.js', ['I18N']);
const en = I18N.en;
const ar = I18N.ar;

test('copy: About names Gaidrid, not the generic "Extension"', () => {
  assert.match(en.about_title, /Gaidrid/);
  assert.match(ar.about_title, /Gaidrid/);
  assert.ok(!/About Extension|عن الإضافة/.test(en.about_title + ' ' + ar.about_title));
});

test('copy: the palette group is Open, not Workspace', () => {
  assert.strictEqual(en.pal_gr_open, 'Open');
  assert.strictEqual(ar.pal_gr_open, 'فتح');
  assert.strictEqual(en.pal_gr_workspace, undefined);
  assert.strictEqual(ar.pal_gr_workspace, undefined);
});

test('copy: the DuckDuckGo reel item is spelled in full', () => {
  const m = html.match(/data-engine="duckduckgo"[\s\S]*?<span>([^<]+)<\/span>/);
  assert.ok(m, 'DuckDuckGo reel item not found');
  assert.strictEqual(m[1].trim(), 'DuckDuckGo');
});

test('copy: no template names leak into the UI', () => {
  const all = html + '\n' + JSON.stringify(en) + '\n' + JSON.stringify(ar);
  assert.ok(!/New Tab Preferences/.test(all));
  assert.ok(!/About Extension/.test(all));
});
