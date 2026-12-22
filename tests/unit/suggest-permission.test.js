// Regression: live suggestions are cross-origin. Every engine with a
// suggestion endpoint must expose the exact origin the UI asks for, and that
// origin must be a subset of the manifest's declared optional host scope.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScript } = require('./lib.js');

const R = path.resolve(__dirname, '..', '..') + '/';
const manifest = JSON.parse(fs.readFileSync(R + 'manifest.json', 'utf8'));
const S = loadScript('js/search.js', ['engineConfig', 'suggestUrl', 'suggestOrigin']);
const { engineConfig, suggestUrl, suggestOrigin } = S;

test('suggest: every live endpoint has a specific requestable origin', () => {
  const optional = manifest.optional_host_permissions || [];
  assert.ok(optional.includes('https://*/*'), 'https origin must fit the declared optional scope');
  for (const engine of Object.keys(engineConfig)) {
    const url = suggestUrl(engine, 'x');
    const origin = suggestOrigin(engine);
    if (!url) {
      assert.strictEqual(origin, null, engine + ' has no suggest endpoint, so no origin');
      continue;
    }
    assert.ok(origin, engine + ' has a suggest endpoint but no origin');
    assert.match(origin, /^https:\/\/[^/*]+\/\*$/, engine + ' origin must be one host pattern, not all sites');
    assert.notStrictEqual(origin, 'https://*/*', engine + ' must not ask for every site');
  }
});

test('suggest: origins match the endpoints exactly', () => {
  const expected = {
    google: 'https://suggestqueries.google.com/*',
    bing: 'https://api.bing.com/*',
    duckduckgo: 'https://duckduckgo.com/*',
    brave: 'https://search.brave.com/*',
    ecosia: 'https://ac.ecosia.org/*'
  };
  for (const [engine, origin] of Object.entries(expected)) {
    assert.strictEqual(suggestOrigin(engine), origin, engine);
  }
  assert.strictEqual(suggestOrigin('youtube'), null);
  assert.strictEqual(suggestOrigin('yahoo'), null);
  assert.strictEqual(suggestOrigin('no-such-engine'), null);
});
