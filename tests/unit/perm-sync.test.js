// Integration tests for the import -> permission re-observation -> export path.
// These exercise the same coordinator (js/perm-sync.js) and safe serializer
// (js/backup.js backupSafePalettePerm) that app.js uses in
// applyImportedPrefs()/collectExport() — not just paletteLegacyPerm() alone.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts, loadScript } = require('./lib.js');

const P = loadScripts(['js/palette.js', 'js/perm-sync.js'], ['createPermSync', 'paletteLegacyPerm']);
const B = loadScript('js/backup.js', ['backupSafePalettePerm']);
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
  : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

// Mirrors app.js: an imported palettePerm goes into state, then the import
// hook resets observations and re-checks both permissions. Export derives the
// mirror from the coordinator, never from the imported value.
function harness(importedPerm, checkFn) {
  const sync = P.createPermSync();
  const state = { palettePerm: importedPerm };
  const palPerms = { tabs: 'unknown', bookmarks: 'unknown' };
  const mirror = () => {
    const next = sync.snapshot();
    if (state.palettePerm !== next) state.palettePerm = next;
  };
  const pending = sync.refreshAll(checkFn); // reset + independent checks
  mirror();                                  // immediate safe mirror
  return {
    sync: sync, state: state, palPerms: palPerms, pending: pending,
    settle: () => pending.then(() => {
      ['tabs', 'bookmarks'].forEach((n) => {
        const has = sync.observed()[n];
        if (has !== null) palPerms[n] = has ? 'granted' : 'denied';
      });
      mirror();
      return sync.snapshot();
    }),
    exportNow: () => {
      mirror();
      // app.js collectExport(): safe serializer with live mirror, raw imported
      // value deliberately overwritten.
      return B.backupSafePalettePerm({ themeMode: 'dark', palettePerm: state.palettePerm }, sync.snapshot());
    }
  };
}

test('Scenario A: imported granted, both contains false -> export denied', async () => {
  const h = harness('granted', () => false);
  assert.strictEqual(h.exportNow().palettePerm, 'denied', 'no stale granted survives import');
  assert.strictEqual(h.state.palettePerm, 'denied');
  assert.strictEqual(await h.settle(), 'denied');
  same(h.sync.observed(), { tabs: false, bookmarks: false });
  assert.strictEqual(h.exportNow().palettePerm, 'denied');
});

test('Scenario B: imported granted, tabs only -> export denied, states independent', async () => {
  const h = harness('granted', (name) => name === 'tabs');
  assert.strictEqual(h.exportNow().palettePerm, 'denied');
  await h.settle();
  same(h.sync.observed(), { tabs: true, bookmarks: false });
  assert.deepStrictEqual(h.palPerms, { tabs: 'granted', bookmarks: 'denied' });
  assert.strictEqual(h.exportNow().palettePerm, 'denied');
});

test('Scenario C: imported denied, both contains true -> export granted', async () => {
  const h = harness('denied', () => true);
  // Without both confirmations the exported value is safe, never the stale one.
  assert.strictEqual(h.exportNow().palettePerm, 'granted');
  await h.settle();
  same(h.sync.observed(), { tabs: true, bookmarks: true });
  assert.strictEqual(h.exportNow().palettePerm, 'granted');
});

test('Scenario D: incomplete/failed observation never exports granted', async () => {
  let finishTabs, finishBookmarks;
  const h = harness('granted', (name) => new Promise((res) => {
    if (name === 'tabs') finishTabs = res; else finishBookmarks = res;
  }));
  assert.strictEqual(h.exportNow().palettePerm, 'unknown', 'pending checks -> safe unknown');
  finishTabs(false);
  finishBookmarks(true);
  await h.settle();
  same(h.sync.observed(), { tabs: false, bookmarks: true });
  assert.strictEqual(h.exportNow().palettePerm, 'denied');
  // A checker that throws is treated as absent, never as a grant.
  const thrown = harness('granted', () => { throw new Error('permissions unavailable'); });
  assert.strictEqual(thrown.exportNow().palettePerm, 'denied');
  await thrown.settle();
  assert.strictEqual(thrown.exportNow().palettePerm, 'denied');
  // An unknown mirror argument can never be serialized as granted.
  assert.strictEqual(B.backupSafePalettePerm({ palettePerm: 'granted' }, undefined).palettePerm, 'unknown');
});

test('Scenario E: stale async result cannot overwrite a newer observation', async () => {
  const sync = P.createPermSync();
  await sync.observe('bookmarks', () => true);
  let oldResolve;
  const older = sync.observe('tabs', () => new Promise((res) => { oldResolve = res; }));
  const newer = sync.observe('tabs', () => true);
  const newerResult = await newer;
  assert.strictEqual(newerResult.applied, true);
  assert.strictEqual(sync.observed().tabs, true);
  oldResolve(false);
  const olderResult = await older;
  assert.strictEqual(olderResult.applied, false, 'older result rejected by generation guard');
  assert.strictEqual(sync.observed().tabs, true, 'newer state preserved');
  assert.strictEqual(sync.snapshot(), 'granted', 'both confirmed by newer observations');
  // A full refresh after a newer change also invalidates older pending checks.
  let revive;
  const stale = sync.observe('tabs', () => new Promise((res) => { revive = res; }));
  const fresh = sync.refreshAll(() => false);
  revive(true);
  await stale;
  assert.strictEqual((await fresh), 'denied');
  same(sync.observed(), { tabs: false, bookmarks: false });
});
