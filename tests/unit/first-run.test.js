// Regression: the permission-backed home widgets were ON by default while a
// fresh install showed dashed "Enable…" placeholders (the permission is not
// granted yet). Defaults and the rendered placeholder state must agree.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = path.resolve(__dirname, '..', '..') + '/';
const appSrc = fs.readFileSync(R + 'js/app.js', 'utf8');

function stateDefaults() {
  const start = appSrc.indexOf('const state = {');
  assert.ok(start >= 0, 'state literal not found in app.js');
  let depth = 0;
  for (let i = start; i < appSrc.length; i++) {
    if (appSrc[i] === '{') depth++;
    else if (appSrc[i] === '}') {
      depth--;
      if (depth === 0) {
        const src = appSrc.slice(start, i + 1);
        const ctx = vm.createContext({ NEWS_DEFAULTS: [], JSON });
        vm.runInContext(src + ';globalThis.__state = state;', ctx, { filename: 'app.js:state' });
        return ctx.__state;
      }
    }
  }
  throw new Error('unbalanced state literal');
}

test('first run: permission-backed widgets start off', () => {
  const s = stateDefaults();
  assert.strictEqual(s.showTopSites, false, 'frequently visited');
  assert.strictEqual(s.showBookmarks, false, 'bookmarks');
  assert.strictEqual(s.showWorkspaces, false, 'tab workspaces');
});

test('first run: dashboard stays opt-in', () => {
  assert.strictEqual(stateDefaults().showDashboard, false);
});
