// Unit tests for js/palette.js: browser-data rows are built from data already
// fetched by app.js, only when permission is explicitly granted. The module
// never calls chrome APIs or requests permissions.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { paletteTabs, paletteBookmarks, paletteGroups, palettePermAfterCheck,
  palettePermForToggle, palettePermsAfterCheck, paletteLegacyPerm,
  PALETTE_TAB_CAP, PALETTE_BOOKMARK_CAP } =
  loadScript('js/palette.js', ['paletteTabs', 'paletteBookmarks', 'paletteGroups',
    'palettePermAfterCheck', 'palettePermForToggle', 'palettePermsAfterCheck', 'paletteLegacyPerm',
    'PALETTE_TAB_CAP', 'PALETTE_BOOKMARK_CAP']);

const plain = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(plain(a), plain(b))
  : assert.deepStrictEqual(plain(a), plain(b), msg);

const ACTIONS = [{ group: 'quick', label: 'Quick', icon: 'fa-gear', rows: [{ kind: 'action', label: 'Settings' }] }];

test('palette: paletteTabs maps open tabs with id and windowId', () => {
  const rows = paletteTabs([
    { id: 7, windowId: 2, title: 'GitHub', url: 'https://github.com' },
    { id: 8, title: '', url: 'https://example.com' }
  ], '');
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].kind, 'tab');
  assert.strictEqual(rows[0].label, 'GitHub');
  assert.strictEqual(rows[0].sub, 'https://github.com');
  assert.strictEqual(rows[0].id, 7);
  assert.strictEqual(rows[0].windowId, 2);
  assert.strictEqual(rows[1].label, 'https://example.com', 'blank title falls back to URL');
});

test('palette: paletteTabs filters by title or URL, case-insensitively', () => {
  const tabs = [
    { id: 1, title: 'GitHub', url: 'https://github.com/a' },
    { id: 2, title: 'MDN', url: 'https://developer.mozilla.org/x' }
  ];
  same(paletteTabs(tabs, 'git').map((r) => r.id), [1]);
  same(paletteTabs(tabs, 'MOZILLA').map((r) => r.id), [2]);
  same(paletteTabs(tabs, 'zzz'), []);
});

test('palette: paletteTabs skips junk and caps rows', () => {
  const junk = [null, {}, { title: 'No id', url: 'https://x.example' }];
  same(paletteTabs(junk, ''), []);
  const many = Array.from({ length: PALETTE_TAB_CAP + 4 }, (_, i) => ({ id: i + 1, title: 'T' + i, url: 'https://x.example' }));
  assert.strictEqual(paletteTabs(many, '').length, PALETTE_TAB_CAP);
});

test('palette: paletteBookmarks skips folders and caps rows', () => {
  const rows = paletteBookmarks([
    { id: 'f1', title: 'Folder' },
    { id: 'b1', title: 'GitHub', url: 'https://github.com' },
    { id: 'b2', title: '', url: 'https://example.com' }
  ], '');
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].kind, 'bookmark');
  assert.strictEqual(rows[0].url, 'https://github.com');
  assert.strictEqual(rows[1].label, 'https://example.com');
  const many = Array.from({ length: PALETTE_BOOKMARK_CAP + 2 }, (_, i) => ({ url: 'https://x.example/' + i }));
  assert.strictEqual(paletteBookmarks(many, '').length, PALETTE_BOOKMARK_CAP);
});

test('palette: paletteBookmarks filters by title or URL', () => {
  const marks = [
    { title: 'News', url: 'https://news.example' },
    { title: 'Docs', url: 'https://docs.example/x' }
  ];
  same(paletteBookmarks(marks, 'news').map((r) => r.url), ['https://news.example']);
  same(paletteBookmarks(marks, 'docs').map((r) => r.url), ['https://docs.example/x']);
});

test('palette: browser groups are absent unless permission is granted', () => {
  const opts = { needle: '', tabs: [{ id: 1, title: 'T', url: 'https://x.example' }],
    bookmarks: [{ title: 'B', url: 'https://y.example' }] };
  for (const perm of ['unknown', 'denied', undefined]) {
    same(paletteGroups(ACTIONS, Object.assign({}, opts, { perm: perm })).map((g) => g.key), ['quick'], String(perm));
  }
  same(paletteGroups(ACTIONS, Object.assign({}, opts, { perm: 'granted' })).map((g) => g.key),
    ['quick', 'tabs', 'bookmarks']);
});

test('palette: action groups come first and keep their rows', () => {
  const groups = paletteGroups(ACTIONS, { perm: 'granted', tabs: [], bookmarks: [] });
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].key, 'quick');
  assert.strictEqual(groups[0].title, 'Quick');
  assert.strictEqual(groups[0].rows[0].label, 'Settings');
});

test('palette: permission check is observation only (contains result → state)', () => {
  assert.strictEqual(palettePermAfterCheck(true), 'granted');
  assert.strictEqual(palettePermAfterCheck(false), 'denied');
});

test('palette: each toggle maps to exactly one optional permission', () => {
  assert.strictEqual(palettePermForToggle('tabs'), 'tabs');
  assert.strictEqual(palettePermForToggle('bookmarks'), 'bookmarks');
  assert.strictEqual(palettePermForToggle('both'), null);
  assert.strictEqual(palettePermForToggle(undefined), null);
  same(palettePermsAfterCheck(true, false), { tabs: 'granted', bookmarks: 'denied' });
  same(palettePermsAfterCheck(false, true), { tabs: 'denied', bookmarks: 'granted' });
  same(palettePermsAfterCheck(false, false), { tabs: 'denied', bookmarks: 'denied' });
});

test('palette: tabs and bookmarks groups are gated independently', () => {
  const opts = { needle: '', tabs: [{ id: 1, title: 'T', url: 'https://x.example' }],
    bookmarks: [{ title: 'B', url: 'https://y.example' }] };
  const keys = (o) => paletteGroups(ACTIONS, o).map((g) => g.key);
  same(keys(Object.assign({}, opts, { tabsPerm: 'granted', bookmarksPerm: 'denied' })), ['quick', 'tabs']);
  same(keys(Object.assign({}, opts, { tabsPerm: 'denied', bookmarksPerm: 'granted' })), ['quick', 'bookmarks']);
  same(keys(Object.assign({}, opts, { tabsPerm: 'denied', bookmarksPerm: 'denied' })), ['quick']);
  same(keys(Object.assign({}, opts, { tabsPerm: 'granted', bookmarksPerm: 'granted' })), ['quick', 'tabs', 'bookmarks']);
});

test('palette: legacy combined perm still works but never grants both silently', () => {
  const opts = { needle: '', tabs: [{ id: 1, title: 'T', url: 'https://x.example' }],
    bookmarks: [{ title: 'B', url: 'https://y.example' }] };
  // Old callers that only know `perm` keep their behavior.
  same(paletteGroups(ACTIONS, Object.assign({}, opts, { perm: 'granted' })).map((g) => g.key),
    ['quick', 'tabs', 'bookmarks']);
  // New callers passing explicit independent states override the legacy hint.
  same(paletteGroups(ACTIONS, Object.assign({}, opts, {
    perm: 'granted', tabsPerm: 'denied', bookmarksPerm: 'denied'
  })).map((g) => g.key), ['quick']);
});

test('palette: legacy palettePerm mirror only reports confirmed combined access', () => {
  // Both confirmed -> granted, even if the stored legacy value was stale.
  assert.strictEqual(paletteLegacyPerm({ tabs: true, bookmarks: true }), 'granted');
  // Either absent -> denied, even if a 2.3.x backup said granted.
  assert.strictEqual(paletteLegacyPerm({ tabs: true, bookmarks: false }), 'denied');
  assert.strictEqual(paletteLegacyPerm({ tabs: false, bookmarks: true }), 'denied');
  assert.strictEqual(paletteLegacyPerm({ tabs: false, bookmarks: false }), 'denied');
  // No/incomplete observation -> 'unknown', never a stale 'granted'.
  assert.strictEqual(paletteLegacyPerm({ tabs: null, bookmarks: null }), 'unknown');
  assert.strictEqual(paletteLegacyPerm({ tabs: true, bookmarks: null }), 'unknown');
  assert.strictEqual(paletteLegacyPerm(null), 'unknown');
  assert.strictEqual(paletteLegacyPerm({}), 'unknown');
});

test('palette: a legacy granted value alone never produces browser rows', () => {
  // Independent states are absent -> no groups, regardless of the legacy hint.
  const opts = { needle: '', tabs: [{ id: 1, title: 'T', url: 'https://x.example' }],
    bookmarks: [{ title: 'B', url: 'https://y.example' }] };
  same(paletteGroups(ACTIONS, Object.assign({}, opts, {
    perm: 'granted', tabsPerm: 'unknown', bookmarksPerm: 'unknown'
  })).map((g) => g.key), ['quick']);
  same(paletteGroups(ACTIONS, Object.assign({}, opts, {
    perm: 'granted', tabsPerm: 'granted', bookmarksPerm: 'denied'
  })).map((g) => g.key), ['quick', 'tabs']);
});
