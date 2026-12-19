// Regression: "Tab workspaces" was translated with the "works/deeds" word
// (أعمال / أعمل). One term must be used everywhere the feature is visible.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { I18N } = loadScript('js/i18n.js', ['I18N']);
const ar = I18N.ar;

const WORKSPACE_KEYS = [
  'ws_title', 'ws_empty', 'ws_enable', 'ws_sett_title', 'ws_save_ph',
  'ws_name_required', 'ws_del_confirm', 'ws_rename',
  'dash_workspaces', 'ob_f_bookmarks', 'tm_save_ws', 'tm_no_ws'
];

test('terminology: every workspace string uses مساحة العمل', () => {
  for (const key of WORKSPACE_KEYS) {
    const value = String(ar[key] || '');
    assert.ok(value, key + ' is missing');
    assert.ok(/مساح(ة|ات)/.test(value), key + ' does not use the workspace term: ' + value);
    assert.ok(!/أعمال|أعمل/.test(value), key + ' still uses the old term: ' + value);
  }
});

test('terminology: the dashboard and settings name the workspace the same way', () => {
  assert.strictEqual(ar.dash_workspaces, ar.ws_title);
});
