// Smart Tab Manager — production-logic tests. These load the REAL js modules
// in a VM (js/workspaces.js then js/tab-manager.js), not duplicated helpers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./lib.js');

const M = loadScripts(['js/workspaces.js', 'js/tab-manager.js'], [
  'tabMetadata', 'normalizeTabUrl', 'filterTabs', 'duplicateGroups', 'duplicateFlags',
  'groupTabsByDomain', 'reconcileSelection', 'toggleTabSelection', 'selectTabs',
  'tabManagerViewModel', 'tabManagerPanelState', 'buildTabWorkspace', 'tabCloseDecision',
  'sanitizeWorkspace', 'validTabUrl'
]);
const plain = (v) => JSON.parse(JSON.stringify(v));
const meta = (raw, i) => plain(M.tabMetadata(raw, i));

// --- Tab metadata -----------------------------------------------------------
test('tab metadata handles missing title, favicon and inaccessible URLs safely', () => {
  const bare = meta({ id: 1, url: 'https://Example.COM/a', active: true }, 0);
  assert.equal(bare.key, 'id:1');
  assert.equal(bare.title, '');
  assert.equal(bare.hostname, 'example.com');
  assert.equal(bare.favicon, '');
  assert.equal(bare.active, true);
  assert.equal(bare.eligible, true);
  assert.equal(bare.closeable, true);

  const rich = meta({
    id: 2, title: '  Hello   World  ', url: 'https://x.io/p',
    favIconUrl: 'https://x.io/favicon.ico', active: false
  }, 1);
  assert.equal(rich.title, 'Hello World');
  assert.equal(rich.favicon, 'https://x.io/favicon.ico');

  const unsafe = meta({ id: 3, url: 'chrome://settings', favIconUrl: 'javascript:alert(1)', title: 7 }, 2);
  assert.equal(unsafe.eligible, false);
  assert.equal(unsafe.url, '');
  assert.equal(unsafe.favicon, '');
  assert.equal(unsafe.title, '');
  assert.equal(unsafe.closeable, true, 'non-web tabs can still be closed explicitly');

  const noId = meta({ url: 'https://x.io' }, 4);
  assert.equal(noId.closeable, false, 'uncloseable rows never reach tabs.remove');
  assert.notEqual(noId.key, meta({ url: 'https://x.io' }, 5).key, 'index keeps preview rows distinct');

  const dataFav = meta({ id: 9, url: 'https://x.io', favIconUrl: 'data:image/png;base64,AAA' }, 0);
  assert.ok(dataFav.favicon.indexOf('data:image/') === 0, 'data favicon stays local');
});

// --- URL normalization + duplicates ----------------------------------------
test('normalizeTabUrl is conservative: fragment dropped, query/path case preserved', () => {
  assert.equal(M.normalizeTabUrl('https://Example.com:443/a#top'), 'https://example.com/a');
  assert.equal(M.normalizeTabUrl('http://X.io/p?b=2&a=1'), 'http://x.io/p?b=2&a=1');
  assert.notEqual(M.normalizeTabUrl('https://x.io/a?b=2&a=1'), M.normalizeTabUrl('https://x.io/a?a=1&b=2'), 'query order matters');
  assert.notEqual(M.normalizeTabUrl('https://x.io/A'), M.normalizeTabUrl('https://x.io/a'), 'path case matters');
  assert.equal(M.normalizeTabUrl('chrome://settings'), '');
  assert.equal(M.normalizeTabUrl('not a url'), '');
});

test('duplicate detection uses full normalized URLs, never the hostname alone', () => {
  const tabs = [
    meta({ id: 1, url: 'https://a.example/one#x' }, 0),
    meta({ id: 2, url: 'https://A.example/one' }, 1),
    meta({ id: 3, url: 'https://a.example/two' }, 2),
    meta({ id: 4, url: 'https://b.example/one' }, 3),
    meta({ id: 5, url: 'https://b.example/one' }, 4)
  ];
  const groups = plain(M.duplicateGroups(tabs));
  assert.equal(groups.length, 2, 'exactly two duplicate groups');
  assert.deepEqual(groups[0].ids, ['id:1', 'id:2'], 'fragment-insensitive duplicate');
  assert.deepEqual(groups[1].ids, ['id:4', 'id:5'], 'second domain group');
  const flags = plain(M.duplicateFlags(groups));
  assert.equal(flags['id:3'], undefined, 'different path on same host is not a duplicate');
  assert.equal(flags['id:1'], true);
  assert.equal(M.duplicateGroups([tabs[0], tabs[2], tabs[3]]).length, 0, 'no false positives');
});

// --- Search -----------------------------------------------------------------
test('search matches title, URL and hostname, case-insensitively and with AND tokens', () => {
  const tabs = [
    meta({ id: 1, title: 'Release Notes', url: 'https://docs.example.com/v2' }, 0),
    meta({ id: 2, title: 'Dashboard', url: 'https://app.example.org/home' }, 1),
    meta({ id: 3, url: 'https://other.net/docs' }, 2)
  ];
  assert.deepEqual(M.filterTabs(tabs, 'release').map((t) => t.key), ['id:1'], 'title');
  assert.deepEqual(M.filterTabs(tabs, 'DOCS.EXAMPLE').map((t) => t.key), ['id:1'], 'hostname');
  assert.deepEqual(M.filterTabs(tabs, '/home').map((t) => t.key), ['id:2'], 'URL path');
  assert.deepEqual(M.filterTabs(tabs, 'example v2').map((t) => t.key), ['id:1'], 'AND across fields');
  assert.equal(M.filterTabs(tabs, 'example').length, 2, 'broader token');
  assert.equal(M.filterTabs(tabs, '   ').length, 3, 'blank query clears');
  assert.equal(M.filterTabs(tabs, 'zzz').length, 0, 'empty result');
});

// --- Domain grouping --------------------------------------------------------
test('domain grouping buckets current rows by hostname, preserving row order', () => {
  const tabs = [
    meta({ id: 1, url: 'https://b.example/two' }, 0),
    meta({ id: 2, url: 'https://a.example/one' }, 1),
    meta({ id: 3, url: 'https://b.example/one' }, 2),
    meta({ id: 4, url: 'chrome://settings' }, 3)
  ];
  const groups = plain(M.groupTabsByDomain(tabs));
  assert.deepEqual(groups.map((g) => g.domain), ['', 'a.example', 'b.example']);
  assert.deepEqual(groups[2].tabs.map((t) => t.key), ['id:1', 'id:3'], 'in-group order stable');
});

// --- Selection --------------------------------------------------------------
test('multi-selection: individual, all, clear', () => {
  const tabs = [meta({ id: 1, url: 'https://a.io' }, 0), meta({ id: 2, url: 'https://b.io' }, 1)];
  let sel = M.toggleTabSelection([], 'id:1');
  sel = M.toggleTabSelection(sel, 'id:2');
  assert.deepEqual(sel, ['id:1', 'id:2']);
  sel = M.toggleTabSelection(sel, 'id:1');
  assert.deepEqual(sel, ['id:2'], 'toggle removes');
  assert.deepEqual(M.selectTabs(sel, ['id:1', 'id:2']), ['id:2', 'id:1'], 'select all is a union');
  assert.deepEqual(M.selectTabs(sel, ['id:2']), ['id:2'], 'no duplicate entry');
  assert.deepEqual(M.selectTabs(sel, []), ['id:2'], 'clear is done by the controller assigning []');
});

test('selection reconciles when tabs are closed or replaced externally', () => {
  const tabs = [
    meta({ id: 1, url: 'https://a.io' }, 0),
    meta({ id: 2, url: 'https://b.io' }, 1),
    meta({ id: 3, url: 'https://c.io' }, 2)
  ];
  let sel = M.selectTabs([], ['id:1', 'id:3', 'id:99']);
  assert.deepEqual(M.reconcileSelection(sel, tabs), ['id:1', 'id:3'], 'unknown id dropped');
  const refreshed = [meta({ id: 3, url: 'https://c.io/new' }, 0), meta({ id: 4, url: 'https://d.io' }, 1)];
  assert.deepEqual(M.reconcileSelection(sel, refreshed), ['id:3'], 'closed tab dropped, id keeps identity across URL change');
  assert.deepEqual(M.reconcileSelection(sel, []), [], 'no tabs → no selection');
});

// --- Render model -----------------------------------------------------------
test('view model combines filters, groups, duplicate badges and counts', () => {
  const tabs = [
    meta({ id: 1, title: 'A', url: 'https://x.io/same' }, 0),
    meta({ id: 2, title: 'B', url: 'https://x.io/same' }, 1),
    meta({ id: 3, title: 'C', url: 'https://y.io/other' }, 2)
  ];
  const v = plain(M.tabManagerViewModel({ tabs: tabs, selected: ['id:2', 'id:99'], query: 'same', groupByDomain: true }));
  assert.equal(v.total, 3);
  assert.equal(v.shown, 2);
  assert.equal(v.selectedCount, 1, 'stale selection removed');
  assert.deepEqual(v.selected, ['id:2']);
  assert.equal(v.duplicateFlags['id:1'], true);
  assert.equal(v.duplicateFlags['id:3'], undefined);
  assert.equal(v.groups.length, 1, 'grouping applies to visible rows only');
});

test('panel state distinguishes loading, permission, errors and empty results', () => {
  assert.equal(M.tabManagerPanelState({ loading: true, perm: 'denied' }), 'loading');
  assert.equal(M.tabManagerPanelState({ perm: 'denied', total: 3 }), 'denied');
  assert.equal(M.tabManagerPanelState({ perm: 'unknown', total: 3 }), 'denied', 'unknown is not authority to query');
  assert.equal(M.tabManagerPanelState({ perm: 'granted', permUnavailable: true }), 'error');
  assert.equal(M.tabManagerPanelState({ perm: 'granted', queryOk: false }), 'error');
  assert.equal(M.tabManagerPanelState({ perm: 'granted', queryOk: true, total: 0 }), 'empty');
  assert.equal(M.tabManagerPanelState({ perm: 'granted', queryOk: true, total: 3, shown: 0 }), 'no-match');
  assert.equal(M.tabManagerPanelState({ perm: 'granted', queryOk: true, total: 3, shown: 2 }), 'list');
});

// --- Workspace save + action sequencing ------------------------------------
test('workspace snapshot reuses the real sanitizer and skips unusable tabs', () => {
  const tabs = [
    meta({ id: 1, title: 'One', url: 'https://x.io/a' }, 0),
    meta({ id: 2, title: 'Dup', url: 'https://X.io/a#top' }, 1),
    meta({ id: 3, title: 'Blocked', url: 'chrome://settings' }, 2),
    meta({ id: 4, title: 'Two', url: 'https://y.io/b' }, 3)
  ];
  const out = plain(M.buildTabWorkspace('My tabs', tabs, ['id:1', 'id:2', 'id:3', 'id:4', 'id:99'], { now: 1700000000000 }));
  assert.equal(out.workspace.name, 'My tabs');
  assert.equal(out.workspace.savedAt, 1700000000000);
  assert.equal(out.workspace.tabs.length, 2, 'duplicate URL kept once, non-web skipped');
  assert.deepEqual(out.keys, ['id:1', 'id:4'], 'saved keys align with saved tabs');
  assert.equal(out.skipped, 2, 'duplicate and non-web rows reported; unknown keys are not chosen');
  assert.equal(M.buildTabWorkspace('', tabs, ['id:1']).workspace, null, 'empty name rejected');
  assert.equal(M.buildTabWorkspace('Name', tabs, []).workspace, null, 'empty selection saves nothing');
  assert.equal(M.buildTabWorkspace('Name', tabs, ['id:3']).workspace, null, 'only non-web tabs saves nothing');
});

test('save & close closes only after a successful save, and only saved tabs', () => {
  const keys = ['id:1', 'id:2'];
  let d = plain(M.tabCloseDecision({ ok: false, savedKeys: keys }, keys));
  assert.deepEqual(d, { close: [], reason: 'save-failed' }, 'save failure prevents closure');
  d = plain(M.tabCloseDecision(null, keys));
  assert.equal(d.reason, 'save-failed');
  d = plain(M.tabCloseDecision({ ok: true, savedKeys: [] }, keys));
  assert.deepEqual(d, { close: [], reason: 'nothing-saved' }, 'empty save prevents closure');
  d = plain(M.tabCloseDecision({ ok: true, savedKeys: ['id:1'] }, keys));
  assert.deepEqual(d, { close: ['id:1'], reason: 'ready' }, 'only saved tabs are closed');
});
