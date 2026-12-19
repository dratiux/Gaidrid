// F-01/F-08 regression tests for the real storage adapter in js/app.js: the nested
// prefs payload is reduced to a flat Sync subset, Local stays authoritative,
// Sync failures never block a Local commit, and theme buttons queue a save.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadScript } = require('./lib.js');

const R = path.resolve(__dirname, '..', '..') + '/';
const appSrc = fs.readFileSync(R + 'js/app.js', 'utf8');
const PREFS = loadScript('js/prefs.js', [
  'PREFS_KEY', 'SYNC_KEYS', 'SYNC_BULK_KEY', 'pickSyncPrefs', 'pickSyncBulkPrefs', 'mergePrefsSnapshots'
]);
const plain = (v) => JSON.parse(JSON.stringify(v));

function extractMemSource() {
  const start = appSrc.indexOf('  const mem = {');
  assert.ok(start >= 0, 'missing storage adapter in app.js');
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = start; i < appSrc.length; i++) {
    const c = appSrc[i];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (c === '\\') { escaped = true; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return appSrc.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced braces in storage adapter');
}

function makeStore(opts) {
  const o = opts || {};
  const local = Object.create(null);
  const sync = Object.create(null);
  const mirror = Object.create(null);
  const chrome = {
    runtime: {},
    storage: {
      local: {
        get(k, cb) { cb({ [k]: local[k] }); },
        set(payload, cb) { Object.assign(local, payload); cb(); }
      },
      sync: {
        get(k, cb) {
          delete chrome.runtime.lastError;
          if (o.syncReadFails) chrome.runtime.lastError = { message: 'sync read failed' };
          cb({ [k]: sync[k] });
        },
        set(payload, cb) {
          delete chrome.runtime.lastError;
          if (o.syncWriteThrows) throw new Error('sync write failed');
          if (o.syncWriteFails) chrome.runtime.lastError = { message: 'sync write failed' };
          else Object.assign(sync, payload);
          cb();
        }
      }
    }
  };
  const localStorage = {
    getItem: (k) => (k in mirror ? mirror[k] : null),
    setItem: (k, v) => { mirror[k] = String(v); }
  };
  return { chrome, localStorage, local, sync, mirror };
}

function buildMem(store, withSync, extras) {
  const ctx = vm.createContext(Object.assign({
    chrome: store.chrome,
    localStorage: store.localStorage,
    KEY: PREFS.PREFS_KEY,
    hasChromeStorage: true,
    syncStore: withSync === false ? null : store.chrome.storage.sync,
    pickSyncPrefs: PREFS.pickSyncPrefs,
    mergePrefsSnapshots: PREFS.mergePrefsSnapshots
  }, extras || {}));
  vm.runInContext(extractMemSource() + '\n;globalThis.__mem = mem;', ctx,
    { filename: 'app.js:storage-adapter' });
  return ctx.__mem;
}

test('storage: set writes an eligible flat Sync subset and the full Local snapshot', async () => {
  const store = makeStore();
  const full = { themeMode: 'dark', lang: 'ar', accent: 'teal', notes: 'local', tempC: 'live' };
  await buildMem(store).set({ [PREFS.PREFS_KEY]: full });
  assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), full, 'Local keeps every field');
  assert.deepStrictEqual(plain(store.sync[PREFS.PREFS_KEY]),
    { themeMode: 'dark', lang: 'ar', accent: 'teal' }, 'Sync keeps only eligible settings');
  assert.deepStrictEqual(JSON.parse(store.mirror[PREFS.PREFS_KEY]), full,
    'pre-paint mirror matches the Local snapshot');
});

test('storage: a total payload past 8KB syncs as bounded items', async () => {
  const store = makeStore();
  const history = Array.from({ length: 160 }, (_, i) => 'a much longer search query number ' + i);
  const tasks = Array.from({ length: 60 }, (_, i) => ({ id: i, title: 'a task title that repeats', done: false }));
  const full = { themeMode: 'dark', tasks, history };
  await buildMem(store, true, {
    SYNC_BULK_KEY: PREFS.SYNC_BULK_KEY,
    pickSyncBulkPrefs: PREFS.pickSyncBulkPrefs
  }).set({ [PREFS.PREFS_KEY]: full });
  assert.ok(JSON.stringify(full).length > 8192, 'the combined write is past the old per-item limit');
  assert.deepStrictEqual(plain(store.sync[PREFS.PREFS_KEY]), { themeMode: 'dark', tasks });
  assert.deepStrictEqual(plain(store.sync[PREFS.SYNC_BULK_KEY]), { history });
  assert.ok(JSON.stringify(store.sync[PREFS.PREFS_KEY]).length < 8192, 'settings/tasks item stays under 8KB');
  assert.ok(JSON.stringify(store.sync[PREFS.SYNC_BULK_KEY]).length < 8192, 'bulk item stays under 8KB');
  assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), full, 'Local keeps the full snapshot');
});

test('storage: bulk Sync data is merged back on read', async () => {
  const store = makeStore();
  store.local[PREFS.PREFS_KEY] = { themeMode: 'light' };
  store.sync[PREFS.PREFS_KEY] = { themeMode: 'dark', tasks: [{ id: 1 }] };
  store.sync[PREFS.SYNC_BULK_KEY] = { history: ['from another device'] };
  const got = plain(await buildMem(store, true, {
    SYNC_BULK_KEY: PREFS.SYNC_BULK_KEY,
    pickSyncBulkPrefs: PREFS.pickSyncBulkPrefs
  }).get(PREFS.PREFS_KEY));
  assert.deepStrictEqual(got, { themeMode: 'light', tasks: [{ id: 1 }], history: ['from another device'] });
});

test('storage: a Sync quota rejection is surfaced and Local still commits', async () => {
  const store = makeStore({ syncWriteFails: true });
  const errors = [];
  const full = { themeMode: 'dark', notes: 'keep' };
  await buildMem(store, true, {
    SYNC_BULK_KEY: PREFS.SYNC_BULK_KEY,
    pickSyncBulkPrefs: PREFS.pickSyncBulkPrefs,
    syncWriteFailed: (err) => errors.push(err && err.message)
  }).set({ [PREFS.PREFS_KEY]: full });
  assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), full, 'Local committed');
  assert.deepStrictEqual(errors, ['sync write failed'], 'rejection reported exactly once');
});

test('storage: repeated saves keep Local and Sync snapshots consistent', async () => {
  const store = makeStore();
  const mem = buildMem(store);
  await mem.set({ [PREFS.PREFS_KEY]: { themeMode: 'dark', notes: 'first' } });
  await mem.set({ [PREFS.PREFS_KEY]: { themeMode: 'light', notes: 'second' } });
  assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), { themeMode: 'light', notes: 'second' });
  assert.deepStrictEqual(plain(store.sync[PREFS.PREFS_KEY]), { themeMode: 'light' });
});

test('storage: Sync write failures never prevent the Local commit', async () => {
  for (const mode of ['throw', 'lastError']) {
    const store = makeStore({ syncWriteThrows: mode === 'throw', syncWriteFails: mode === 'lastError' });
    const full = { themeMode: 'dark', notes: 'keep' };
    await buildMem(store).set({ [PREFS.PREFS_KEY]: full });
    assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), full, mode + ': Local committed');
    assert.strictEqual(store.sync[PREFS.PREFS_KEY], undefined, mode + ': Sync left untouched');
    assert.strictEqual(JSON.parse(store.mirror[PREFS.PREFS_KEY]).themeMode, 'dark',
      mode + ': pre-paint mirror committed');
  }
});

test('storage: get prefers Local and seeds only eligible keys missing from Sync', async () => {
  const store = makeStore();
  const local = { themeMode: 'light', lang: 'en', notes: 'local-notes' };
  const staleSync = { themeMode: 'dark', lang: 'ar', accent: 'teal', notes: 'sync-notes' };
  store.local[PREFS.PREFS_KEY] = local;
  store.sync[PREFS.PREFS_KEY] = staleSync;
  const got = plain(await buildMem(store).get(PREFS.PREFS_KEY));
  assert.deepStrictEqual(got,
    { themeMode: 'light', lang: 'en', notes: 'local-notes', accent: 'teal' });
});

test('storage: malformed Sync data cannot replace a valid Local snapshot', async () => {
  const local = { themeMode: 'light', lang: 'en' };
  for (const bad of [[], 'bad', 42, null]) {
    const store = makeStore();
    store.local[PREFS.PREFS_KEY] = local;
    store.sync[PREFS.PREFS_KEY] = bad;
    const got = plain(await buildMem(store).get(PREFS.PREFS_KEY));
    assert.deepStrictEqual(got, local, 'malformed Sync ignored: ' + String(bad));
  }
});

test('storage: a Sync read failure falls back to the Local snapshot', async () => {
  const store = makeStore({ syncReadFails: true });
  store.local[PREFS.PREFS_KEY] = { themeMode: 'light' };
  store.sync[PREFS.PREFS_KEY] = { themeMode: 'dark' };
  const got = plain(await buildMem(store).get(PREFS.PREFS_KEY));
  assert.deepStrictEqual(got, { themeMode: 'light' });
});

test('storage: without Sync the adapter uses Local and the localStorage mirror', async () => {
  const store = makeStore();
  const mem = buildMem(store, false);
  const full = { themeMode: 'dark', notes: 'n' };
  await mem.set({ [PREFS.PREFS_KEY]: full });
  assert.deepStrictEqual(plain(store.local[PREFS.PREFS_KEY]), full);
  assert.strictEqual(store.sync[PREFS.PREFS_KEY], undefined);
  assert.deepStrictEqual(plain(await mem.get(PREFS.PREFS_KEY)), full);
});

test('theme: each segment button applies its mode and queues exactly one save', () => {
  const start = appSrc.indexOf('  const seg = (id, mode) => {');
  const end = appSrc.indexOf('function setLang(v)', start);
  assert.ok(start >= 0 && end > start, 'missing theme segment handlers in app.js');
  const handlers = Object.create(null);
  const calls = [];
  const ctx = vm.createContext({
    document: {
      getElementById: (id) => ({ addEventListener: (_type, fn) => { handlers[id] = fn; } })
    },
    state: {},
    applyTheme: () => { calls.push('applyTheme'); },
    paintThemeSeg: () => { calls.push('paintThemeSeg'); },
    window: { GaidridSave: () => { calls.push('save'); } }
  });
  vm.runInContext(appSrc.slice(start, end), ctx, { filename: 'app.js:theme-segments' });
  for (const [id, mode] of [['themeLight', 'light'], ['themeDark', 'dark'], ['themeAuto', 'auto']]) {
    assert.strictEqual(typeof handlers[id], 'function', id + ' has no click handler');
    calls.length = 0;
    handlers[id]();
    assert.strictEqual(ctx.state.themeMode, mode, id + ' did not set themeMode');
    assert.deepStrictEqual(calls, ['applyTheme', 'paintThemeSeg', 'save'], id + ' save path');
  }
});
