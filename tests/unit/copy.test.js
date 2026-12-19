// Regression: leaked template strings and a misnamed palette group.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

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
