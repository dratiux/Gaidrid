// Unit tests for js/bookmarks.js: pure tree normalization, letter fallback,
// folder filter, and the permission/visibility view-state machine.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { tileLetter, walkBookmarks, normalizeBookmarkTree, bookmarkFilterFolders,
  bookmarkItemsFiltered, bookmarkViewState } =
  loadScript('js/bookmarks.js', ['tileLetter', 'walkBookmarks', 'normalizeBookmarkTree',
    'bookmarkFilterFolders', 'bookmarkItemsFiltered', 'bookmarkViewState']);

// JSON-roundtrip so VM-realm objects compare as data, not realms.
const same = (actual, expected, msg) =>
  msg !== undefined
    ? assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected, msg)
    : assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected);

// A chrome.bookmarks.getTree-shaped fixture: 2 roots, nested folder,
// mixed valid/invalid nodes.
const FIXTURE = {
  children: [
    { id: 'r1', title: 'Bookmarks bar', children: [
      { id: 'b1', title: 'GitHub', url: 'https://github.com' },
      { id: 'f1', title: 'Dev', children: [
        { id: 'b2', title: 'MDN', url: 'https://developer.mozilla.org' },
        { id: 'b3', title: '', url: 'https://docs.example.com/x?y=1' }
      ] },
      { id: 'b4', title: 'Arabic site', url: 'https://example.ar' }
    ] },
    { id: 'r2', title: 'Other bookmarks', children: [
      { id: 'b5', title: 'News', url: 'https://news.example' }
    ] }
  ]
};

test('bookmarks: tileLetter picks the first usable char (latin, arabic, accented)', () => {
  assert.strictEqual(tileLetter('GitHub'), 'G');
  assert.strictEqual(tileLetter('github'), 'G');
  assert.strictEqual(tileLetter(' 4chan.dev'), '4');
  assert.strictEqual(tileLetter('Üniversity'), 'Ü');
  assert.strictEqual(tileLetter('موقع العربية'), 'م');
  assert.strictEqual(tileLetter('!!!???'), '\u2022', 'no letter falls back to a bullet');
  assert.strictEqual(tileLetter(''), '\u2022');
  assert.strictEqual(tileLetter(null), '\u2022');
});

test('bookmarks: normalizeBookmarkTree flattens items with folder context', () => {
  const { items, folders } = normalizeBookmarkTree(FIXTURE);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(items.map((i) => i.id))), ['b1', 'b2', 'b3', 'b4', 'b5']);
  same(items[0], { id: 'b1', title: 'GitHub', url: 'https://github.com', folderId: 'r1', folderName: 'Bookmarks bar' },
    'items under a root bar carry that bar as folder context');
  same(items[1], { id: 'b2', title: 'MDN', url: 'https://developer.mozilla.org', folderId: 'f1', folderName: 'Dev' });
  assert.strictEqual(items.find((i) => i.id === 'b5').folderName, 'Other bookmarks');
  // Folder nodes (including the browser's root bars) are filter entries,
  // never items.
  const folderIds = folders.map((f) => f.id);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(folderIds)), ['r1', 'f1', 'r2']);
  assert.strictEqual(folders[0].title, 'Bookmarks bar');
});

test('bookmarks: items without url are skipped; blank titles derive from the URL', () => {
  const { items } = normalizeBookmarkTree({ children: [
    { id: 'x1', title: 'No url', children: [] },
    { id: 'x2', title: '  ', url: 'https://www.example.com/a' },
    { id: 'x3', title: 'Ok', url: ' https://x.test/ ' }
  ] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(items.map((i) => i.id))), ['x2', 'x3']);
  assert.strictEqual(items[0].title, 'example.com/a', 'scheme and www. stripped for the fallback title');
  assert.strictEqual(items[1].url, 'https://x.test/', 'urls are trimmed');
});

test('bookmarks: walkBookmarks tolerates malformed nodes without throwing', () => {
  const items = [];
  const folders = [];
  walkBookmarks([null, 42, 'str', { noId: true }, { id: 'only', title: 'no url' },
    { id: 'a', title: 't', url: 'https://a.test' }], '', '', (it) => items.push(it), (f) => folders.push(f));
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].id, 'a');
  assert.strictEqual(folders.length, 1, 'a node with id+title but no url counts as a folder');
});

test('bookmarks: normalizeBookmarkTree survives absent/corrupt input', () => {
  same(normalizeBookmarkTree(null), { items: [], folders: [] });
  same(normalizeBookmarkTree({}), { items: [], folders: [] });
  same(normalizeBookmarkTree({ children: 'nope' }), { items: [], folders: [] });
});

test('bookmarks: filter folders always lead with the empty (all) entry', () => {
  const opts = bookmarkFilterFolders([{ id: 'f1', title: 'Dev' }]);
  assert.strictEqual(opts.length, 2);
  assert.strictEqual(opts[0].id, '');
  assert.strictEqual(opts[1].id, 'f1');
  // Missing/null titles fall back to the id so the option is never blank.
  const opts2 = bookmarkFilterFolders([{ id: 'f2', title: '' }, null]);
  assert.strictEqual(opts2[1].title, 'f2');
  assert.strictEqual(opts2.length, 2, 'null folder entries are dropped');
  assert.strictEqual(bookmarkFilterFolders(null).length, 1);
});

test('bookmarks: bookmarkItemsFiltered by folder id; empty id = all', () => {
  const items = normalizeBookmarkTree(FIXTURE).items;
  same(bookmarkItemsFiltered(items, '').map((i) => i.id), ['b1', 'b2', 'b3', 'b4', 'b5']);
  same(bookmarkItemsFiltered(items, 'f1').map((i) => i.id), ['b2', 'b3']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(bookmarkItemsFiltered(items, 'nope'))), []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(bookmarkItemsFiltered(null, ''))), []);
});

test('bookmarks: view state machine (hidden / prompt / empty / grid)', () => {
  assert.strictEqual(bookmarkViewState({ show: false, perm: true, items: [{ id: '1' }] }).mode, 'hidden');
  assert.strictEqual(bookmarkViewState({ show: true, perm: false, items: [{ id: '1' }] }).mode, 'prompt');
  assert.strictEqual(bookmarkViewState({ show: true, perm: true, items: [] }).mode, 'empty');
  const v = bookmarkViewState({ show: true, perm: true, items: [{ id: '1' }] });
  assert.strictEqual(v.mode, 'grid');
  assert.strictEqual(v.items.length, 1);
});
