// Behavioral tests for the safe backup import boundary. These call the same
// pure functions js/app.js uses (backupValidateEnvelope/migrateBackup/
// backupPrepareState/backupApplyImport) with a plain state object and injected
// apply/onSuccess/persist callbacks — no DOM, no chrome, no source-text matching.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript, loadScripts } = require('./lib.js');

const B = loadScript('js/backup.js', [
  'backupValidateEnvelope', 'migrateBackup', 'backupPrepareState', 'backupApplyImport',
  'backupSanitize', 'BACKUP_STRICT_FIELDS', 'BACKUP_PORTABLE_FIELDS',
  'BACKUP_PROTECTED_FIELDS', 'BACKUP_STATE_FIELDS', 'backupReportText'
]);
const clone = (v) => JSON.parse(JSON.stringify(v));
// Values produced inside the VM have a different Array prototype; compare by
// serialized shape, as the existing unit tests do.
const same = (a, b, msg) => assert.deepStrictEqual(
  JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg
);
const env = (prefs, version) => ({
  app: 'Gaidrid', kind: 'newtab-backup',
  version: version === undefined ? 1 : version,
  exportedAt: '2026-01-01T00:00:00.000Z', prefs: prefs
});
const baseState = () => ({
  themeMode: 'auto', accent: 'blue', notes: 'old notes', showSeconds: false,
  weatherLocation: 'Cairo', apps: [{ id: '1', title: 'Old', url: 'https://old.test', icon: '', color: '' }],
  tempC: 28, weatherCode: 0, isDay: 1,
  palettePerm: 'granted', permTabs: 'granted'
});
const spies = () => {
  const s = { apply: 0, onSuccess: 0, persist: 0, restore: 0 };
  return {
    s,
    apply: () => { s.apply++; },
    onSuccess: () => { s.onSuccess++; },
    persist: () => { s.persist++; },
    restore: () => { s.restore++; }
  };
};
const run = (data, state, hooks) => B.backupApplyImport(Object.assign({
  data: data, state: state || baseState()
}, hooks || {}));

function expectRejected(data, reason) {
  const state = baseState();
  const before = clone(state);
  const h = spies();
  const result = run(data, state, h);
  assert.strictEqual(result.ok, false, 'import rejected');
  assert.strictEqual(result.applied, false);
  assert.strictEqual(result.saveQueued, false);
  assert.deepStrictEqual(clone(state), before, 'state is unchanged');
  assert.deepStrictEqual(h.s, { apply: 0, onSuccess: 0, persist: 0, restore: 0 }, 'no side effects');
  if (reason !== undefined) assert.strictEqual(result.reason, reason);
  return result;
}

test('valid legacy v1 import preserves settings and normalizes into a state patch', () => {
  const state = baseState();
  const h = spies();
  const result = run(env({ themeMode: 'dark', notes: 'hello', showSeconds: true }, 1), state, h);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.version, 1);
  assert.strictEqual(state.themeMode, 'dark');
  assert.strictEqual(state.notes, 'hello');
  assert.strictEqual(state.showSeconds, true);
  assert.strictEqual('profilesCustom' in state, false, 'migration defaults are reporting-only, not applied');
  assert.deepStrictEqual(h.s, { apply: 1, onSuccess: 1, persist: 1, restore: 0 });
  assert.ok(B.backupReportText(result.report).startsWith('Migrated:'));
});

test('valid v2 import applies portable fields only', () => {
  const state = baseState();
  const result = run(env({
    themeMode: 'light', accent: 'teal',
    profilesCustom: [{ id: 'ghost' }], activeProfile: 'work', dashboardWidgets: { focus: true }
  }, 2), state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.version, 2);
  assert.strictEqual(state.themeMode, 'light');
  assert.strictEqual(state.accent, 'teal');
  assert.strictEqual('profilesCustom' in state, false, 'reserved v2 fields do not enter state');
  assert.strictEqual('activeProfile' in state, false);
  assert.strictEqual('dashboardWidgets' in state, false);
});

test('invalid JSON / non-object data is rejected without touching state', () => {
  expectRejected('{', 'bad file');
  expectRejected(null, 'bad file');
  expectRejected([], 'bad file');
});

test('missing or incorrect envelope fields are rejected', () => {
  expectRejected({}, 'bad file');
  expectRejected({ app: 'Gaidrid', kind: 'newtab-backup', version: 1 }, 'bad file'); // no prefs
  expectRejected({ app: 'Gaidrid', version: 1, prefs: {} }, 'bad file'); // no kind
  expectRejected({ kind: 'newtab-backup', version: 1, prefs: {} }, 'bad file'); // no app
  expectRejected({ app: 'Gaidrid', kind: 'newtab-backup', prefs: {} }, 'unsupported backup version'); // no version
});

test('incorrect kind is rejected', () => {
  const bad = env({ themeMode: 'dark' });
  bad.kind = 'other';
  expectRejected(bad, 'bad file');
});

test('invalid version types are rejected', () => {
  ['1', 1.5, null, true, [], {}].forEach((v) => expectRejected(env({}, v), 'unsupported backup version'));
});

test('unsupported future versions are rejected', () => {
  expectRejected(env({}, 3), 'newer backup format');
  expectRejected(env({}, 99), 'newer backup format');
});

test('array or null prefs are rejected', () => {
  expectRejected(env([], 1), 'bad file');
  expectRejected(env(null, 1), 'bad file');
  expectRejected(env('text', 1), 'bad file');
});

test('unknown fields are reported but never enter state', () => {
  const state = baseState();
  const result = run(env({ futureSetting: 42, themeMode: 'dark' }, 2), state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual('futureSetting' in state, false);
  same(result.report.unsupported, ['futureSetting']);
  assert.ok(B.backupReportText(result.report).includes('Unsupported: futureSetting'));
});

test('__proto__ payload cannot pollute state', () => {
  const data = JSON.parse('{"app":"Gaidrid","kind":"newtab-backup","version":1,"prefs":{"themeMode":"dark","__proto__":{"polluted":true}}}');
  const state = baseState();
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(Object.getPrototypeOf(state), Object.prototype);
  assert.strictEqual(state.polluted, undefined);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(state, '__proto__'), false);
});

test('constructor and prototype payloads cannot enter state', () => {
  const data = JSON.parse('{"app":"Gaidrid","kind":"newtab-backup","version":2,"prefs":{"constructor":{"x":1},"prototype":{"y":2},"themeMode":"dark"}}');
  const state = baseState();
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(state, 'constructor'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(state, 'prototype'), false);
  assert.strictEqual(state.constructor, Object);
});

test('malformed nested structures are normalized or dropped safely', () => {
  const state = baseState();
  const before = clone(state);
  const result = run(env({
    themeMode: 'dark',
    apps: [{ id: 'x', title: 'Unsafe', url: 'javascript:alert(1)', id2: 'ignored' }],
    workspaces: [{ id: 'w', name: 'Bad tabs', tabs: [{ title: 'evil', url: 'javascript:alert(1)' }] }],
    newsFeeds: [{ name: 'bad', url: 'javascript:alert(1)' }],
    history: 'not-an-array',
    tasks: [{ id: 't', text: 'ok', done: false }, null]
  }, 1), state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(state.apps.length, 1);
  assert.strictEqual(state.apps[0].url, '', 'unsafe shortcut URL is dropped');
  assert.strictEqual(state.workspaces[0].tabs.length, 0, 'unsafe tab URL is dropped');
  same(state.newsFeeds, []);
  assert.deepStrictEqual(state.history, before.history, 'invalid field keeps the current value');
  assert.strictEqual(state.tasks.length, 1);
});

test('oversized and deeply nested data fails validation without mutating state', () => {
  const deep = {};
  let node = deep;
  for (let i = 0; i < 25; i++) { node.child = {}; node = node.child; }
  const data = env({ notes: deep }, 1);
  const migrated = B.migrateBackup(data);
  assert.strictEqual(migrated.ok, true, 'oversized field is handled, not thrown');
  same(migrated.report.invalid.map((x) => x.field), ['notes']);
  assert.strictEqual(migrated.prefs.notes, undefined);
  const state = baseState();
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(state.notes, 'old notes', 'current value survives');
});

test('install-local fields are excluded from migration and state', () => {
  const state = baseState();
  const data = env({
    themeMode: 'dark', 'gaidrid-onboard-v1': { completed: false },
    permTabs: 'granted', permBookmarks: 'denied', onboarding: { step: 'welcome' }
  }, 2);
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  same(result.report.localIgnored.sort(),
    ['gaidrid-onboard-v1', 'onboarding', 'permBookmarks', 'permTabs'].sort());
  assert.strictEqual(state.permTabs, 'granted', 'permission state keeps its live value');
  ['gaidrid-onboard-v1', 'permBookmarks', 'onboarding'].forEach((k) => {
    assert.strictEqual(Object.prototype.hasOwnProperty.call(state, k), false, k + ' not imported');
  });
});

test('every strict field sanitizer rejects a malformed value', () => {
  const boolFields = [
    'use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
    'isCelsius', 'useGeolocation', 'showTopSites', 'autoNight', 'bgWatermark',
    'sportsAuto', 'sportsShowFinished', 'pomoNotify', 'newsAuto', 'showClock',
    'showSearch', 'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard', 'dark'
  ];
  const stringFields = ['weatherLocation', 'userName', 'notes', 'autoNightStart', 'autoNightEnd', 'sportsLeague'];
  const enumFields = ['themeMode', 'accent', 'bgStyle', 'lang', 'searchMode', 'palettePerm'];
  const numberFields = ['geoAt', 'bgOpacity', 'newsFontStep', 'sportsDay'];
  const nullableNumbers = ['geoLat', 'geoLon'];
  const nullableStrings = ['activeTask', 'newsFilter'];
  const arrayFields = ['history', 'newsRead', 'newsFeeds', 'tasks', 'apps', 'workspaces'];
  const bad = {};
  boolFields.forEach((f) => { bad[f] = 'not-a-boolean'; });
  stringFields.forEach((f) => { bad[f] = 42; });
  enumFields.forEach((f) => { bad[f] = 'bogus'; });
  numberFields.concat(nullableNumbers).forEach((f) => { bad[f] = '42'; });
  nullableStrings.concat(['searchEngine']).forEach((f) => { bad[f] = 42; });
  arrayFields.concat(['sectionOrder']).forEach((f) => { bad[f] = 'not-an-array'; });
  bad.pomoStats = [];
  bad.sportsFav = [];
  B.BACKUP_STRICT_FIELDS.forEach((field) => {
    assert.ok(Object.prototype.hasOwnProperty.call(bad, field), 'malformed sample for ' + field);
    const r = B.backupSanitize(field, bad[field]);
    assert.strictEqual(r.ok, false, field + ' rejects ' + JSON.stringify(bad[field]));
    if (B.BACKUP_PROTECTED_FIELDS.indexOf(field) === -1) {
      assert.strictEqual(r.value, undefined, field + ' has no value to apply');
    }
  });
  // Representative valid values still pass, so legitimate settings survive.
  [
    ['themeMode', 'dark'], ['accent', 'teal'], ['bgStyle', 'dots'], ['lang', 'ar'],
    ['showSeconds', true], ['geoLat', 30.5], ['geoLon', null], ['bgOpacity', 0.2],
    ['newsFontStep', 2], ['sportsDay', 6], ['notes', 'hello'], ['activeTask', null],
    ['history', ['query']], ['sectionOrder', ['clock', 'search']]
  ].forEach(([field, value]) => {
    assert.strictEqual(B.backupSanitize(field, value).ok, true, field + ' accepts a valid value');
  });
});

test('migration does not mutate its input or alias its result', () => {
  const data = env({
    themeMode: 'dark', workspaces: [{ id: 'w1', name: 'W', tabs: [{ title: 'T', url: 'https://x.test' }] }]
  }, 1);
  const before = clone(data);
  const migrated = B.migrateBackup(data);
  assert.strictEqual(migrated.ok, true);
  assert.deepStrictEqual(data, before, 'input is unchanged');
  migrated.prefs.workspaces[0].name = 'MUTATED';
  assert.deepStrictEqual(data, before, 'result does not alias input');
});

test('validation failure leaves application state unchanged', () => {
  const state = baseState();
  const before = clone(state);
  const h = spies();
  const result = run({ app: 'Gaidrid', kind: 'newtab-backup', version: 2, prefs: null }, state, h);
  assert.strictEqual(result.ok, false);
  assert.deepStrictEqual(clone(state), before);
  assert.deepStrictEqual(h.s, { apply: 0, onSuccess: 0, persist: 0, restore: 0 });
});

test('application failure restores state and does not persist partial settings', () => {
  const state = baseState();
  const calls = { persist: 0, restore: 0 };
  const result = B.backupApplyImport({
    data: env({ themeMode: 'dark', notes: 'NEW', accent: 'pink' }, 2),
    state: state,
    apply: () => { state.notes = 'PARTIAL'; throw new Error('render exploded'); },
    restore: () => { calls.restore++; },
    persist: () => { calls.persist++; }
  });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.applied, false);
  assert.strictEqual(result.saveQueued, false);
  assert.ok(result.reason.includes('render exploded'));
  assert.deepStrictEqual(clone(state), baseState(), 'all patched fields restored');
  assert.deepStrictEqual(calls, { persist: 0, restore: 1 });
});

test('UI recovery failure is reported explicitly', () => {
  const state = baseState();
  const result = B.backupApplyImport({
    data: env({ themeMode: 'dark' }, 2),
    state: state,
    apply: () => { throw new Error('apply broke'); },
    restore: () => { throw new Error('restore also broke'); },
    persist: () => { throw new Error('must not be called'); }
  });
  assert.strictEqual(result.ok, false);
  assert.ok(result.reason.includes('apply broke'));
  assert.strictEqual(result.recoveryError, 'restore also broke');
  assert.deepStrictEqual(clone(state), baseState());
});

test('successful import keeps protected runtime and permission state', () => {
  const state = baseState();
  const data = env({
    themeMode: 'dark', notes: 'new', palettePerm: 'granted', dark: true,
    tempC: 99, weatherCode: 99, isDay: 0, permTabs: 'denied'
  }, 1);
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(state.notes, 'new');
  assert.strictEqual(state.themeMode, 'dark');
  assert.strictEqual(state.tempC, 28);
  assert.strictEqual(state.weatherCode, 0);
  assert.strictEqual(state.isDay, 1);
  assert.strictEqual(state.palettePerm, 'granted');
  assert.strictEqual(state.permTabs, 'granted', 'install-local permission state is not overwritten');
  assert.ok(Object.keys(B.BACKUP_STATE_FIELDS).length > 0);
  B.BACKUP_STATE_FIELDS.forEach((f) => {
    assert.ok(B.BACKUP_PORTABLE_FIELDS.includes(f), f + ' is portable');
    assert.strictEqual(B.BACKUP_PROTECTED_FIELDS.includes(f), false, f + ' is not protected');
  });
  // The allowlist is the portable set minus protected state — not a union
  // with reserved v2 keys or every current state key.
  assert.strictEqual(B.BACKUP_STATE_FIELDS.includes('profilesCustom'), false);
  assert.strictEqual(B.BACKUP_STATE_FIELDS.includes('palettePerm'), false);
  assert.strictEqual(B.BACKUP_STATE_FIELDS.includes('dark'), false);
});

// --- Corrections verified after independent review ----------------------------

test('top-level prototype keys are rejected and cannot pollute migrated prefs', () => {
  const data = JSON.parse('{"app":"Gaidrid","kind":"newtab-backup","version":1,"prefs":{"themeMode":"dark","__proto__":{"polluted":true},"constructor":{"x":1},"prototype":{"y":2}}}');
  const migrated = B.migrateBackup(data);
  assert.strictEqual(migrated.ok, true);
  assert.strictEqual(Object.getPrototypeOf(migrated.prefs), null, 'migrated prefs have no prototype to pollute');
  assert.strictEqual(migrated.prefs.polluted, undefined);
  assert.strictEqual(Object.prototype.polluted, undefined);
  same(migrated.report.unsupported.slice().sort(), ['__proto__', 'constructor', 'prototype'].sort());

  const state = baseState();
  const before = clone(state);
  const result = run(data, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(Object.getPrototypeOf(state), Object.prototype);
  assert.strictEqual(state.polluted, undefined);
  assert.deepStrictEqual(clone(state), Object.assign(before, { themeMode: 'dark' }));
});

test('an injected inherited dark cannot seed themeMode; a real own dark still can', () => {
  const injected = JSON.parse('{"app":"Gaidrid","kind":"newtab-backup","version":1,"prefs":{"__proto__":{"dark":true,"polluted":"yes"}}}');
  const prepared = B.backupPrepareState(injected, { themeMode: '', notes: 'old' });
  assert.strictEqual(prepared.ok, true);
  assert.strictEqual(prepared.themeSeed, undefined, 'no inherited property influences migration');

  const state = { themeMode: '', notes: 'old' };
  const result = run(injected, state);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(state.themeMode, '', 'themeMode is untouched');
  assert.strictEqual(state.polluted, undefined);

  const legacyState = { themeMode: '', notes: 'old' };
  assert.strictEqual(run(env({ dark: true }, 1), legacyState).ok, true);
  assert.strictEqual(legacyState.themeMode, 'dark', 'legitimate v1 dark migration is preserved');
});

test('nested prototype keys stay harmless inside arrays and unknown objects', () => {
  const data = JSON.parse('{"app":"Gaidrid","kind":"newtab-backup","version":2,"prefs":{"apps":[{"id":"x","title":"T","url":"https://a.test","__proto__":{"polluted":1},"nested":{"constructor":{"polluted":2}}}],"future":{"a":{"__proto__":{"polluted":3},"safe":true}}}}');
  const migrated = B.migrateBackup(data);
  assert.strictEqual(Object.getPrototypeOf(migrated.prefs), null);
  same(migrated.prefs.future, { a: { safe: true } });
  assert.strictEqual(migrated.prefs.future.polluted, undefined);

  const state = baseState();
  assert.strictEqual(run(data, state).ok, true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(state.apps[0], 'polluted'), false);
  assert.strictEqual(state.apps[0].polluted, undefined);
  assert.strictEqual(state.apps[0].nested, undefined, 'unknown nested object fields are dropped by the app sanitizer');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(state, 'future'), false);
  assert.strictEqual(Object.prototype.polluted, undefined);
});

test('rollback restores every state field the real import callback can mutate', () => {
  const state = {
    themeMode: 'auto', notes: 'old',
    workspaces: [{ id: 'w', name: 'W', tabs: [] }],
    sportsFav: { ucl: [{ id: '1', name: 'Team', logo: '' }] },
    searchEngine: 'google', searchMode: 'all',
    palettePerm: 'granted', tempC: 28, weatherCode: 0, isDay: 1
  };
  const before = clone(state);
  const result = B.backupApplyImport({
    data: env({ notes: 'NEW', themeMode: 'dark' }, 2),
    state: state,
    apply: () => {
      state.workspaces[0].name = 'MUTATED';
      state.sportsFav.ucl[0].name = 'MUTATED';
      state.searchEngine = 'bogus';
      state.searchMode = 'videos';
      state.palettePerm = 'denied';
      state.tempC = 99; state.weatherCode = 99; state.isDay = 0;
      throw new Error('late failure');
    },
    persist: () => { throw new Error('must not persist'); }
  });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.saveQueued, false);
  assert.ok(result.reason.includes('late failure'));
  assert.deepStrictEqual(clone(state), before, 'all imported and callback-mutated fields are restored');
});

test('side effects and persistence run only after a successful apply, in order', () => {
  const order = [];
  const state = baseState();
  const result = B.backupApplyImport({
    data: env({ themeMode: 'dark' }, 2),
    state: state,
    apply: () => { order.push('apply'); },
    onSuccess: () => { order.push('onSuccess'); },
    persist: () => { order.push('persist'); }
  });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.saveQueued, true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(result, 'persisted'), false, 'no misleading persisted claim');
  same(order, ['apply', 'onSuccess', 'persist'], 'persistence is last and exactly once');
});

test('a failed apply skips all post-success side effects', () => {
  const order = [];
  const state = baseState();
  const result = B.backupApplyImport({
    data: env({ themeMode: 'dark' }, 2),
    state: state,
    apply: () => { order.push('apply'); throw new Error('stop before side effects'); },
    onSuccess: () => { order.push('onSuccess'); },
    persist: () => { order.push('persist'); }
  });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.saveQueued, false);
  same(order, ['apply']);
});

test('save callback failure is reported as not queued, not as confirmed storage', () => {
  const result = B.backupApplyImport({
    data: env({ themeMode: 'dark' }, 2),
    state: baseState(),
    persist: () => { throw new Error('storage unavailable'); }
  });
  assert.strictEqual(result.ok, true, 'application itself succeeded');
  assert.strictEqual(result.saveQueued, false);
  assert.strictEqual(result.saveError, 'storage unavailable');
});

test('shared reference identity is not an invariant; restored values are correct', () => {
  const shared = ['a'];
  const state = { history: shared, newsRead: shared, notes: 'old' };
  const result = B.backupApplyImport({
    data: env({ history: ['b'], newsRead: ['b'] }, 2),
    state: state,
    apply: () => { throw new Error('boom'); }
  });
  assert.strictEqual(result.ok, false);
  same(state.history, ['a']);
  same(state.newsRead, ['a']);
  // State is a plain settings object; no application code relies on two
  // distinct settings fields sharing one array instance.
  assert.strictEqual(state.history === state.newsRead, false);
});

test('backup import migrates legacy shortcut icons before renderApps (production orchestration)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  // Brace-counted extraction of the two real app.js orchestration functions:
  // the test evaluates them with injected collaborators, so it exercises the
  // production call order rather than matching source text.
  function extractFn(src, signature) {
    const start = src.indexOf(signature);
    assert.ok(start >= 0, 'missing production function: ' + signature);
    let depth = 0;
    let quote = null;
    let escaped = false;
    for (let i = start; i < src.length; i++) {
      const c = src[i];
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
        if (depth === 0) return src.slice(start, i + 1);
      }
    }
    throw new Error('unbalanced braces: ' + signature);
  }

  const appSrc = fs.readFileSync(path.resolve(__dirname, '..', '..', 'js', 'app.js'), 'utf8');
  const P = loadScripts(['js/prefs.js', 'js/backup.js'], [
    'backupApplyImport', 'migrateShortcutIcons', 'shortcutViewModel', 'parseIconIdentifier'
  ]);
  const state = {
    themeMode: 'auto', accent: 'blue', notes: 'old', apps: [],
    tempC: 28, weatherCode: 0, isDay: 1, palettePerm: 'unknown',
    workspaces: [], sportsFav: {}
  };

  // The real app.js wrapper, bound to the real pure migration helper.
  const migrateTileIcons = new Function('state', 'migrateShortcutIcons',
    extractFn(appSrc, 'function migrateTileIcons()') + '\nreturn migrateTileIcons;'
  )(state, P.migrateShortcutIcons);

  const calls = [];
  let appsAtMigration = null;
  let appsAtRender = null;
  const spy = (name) => () => { calls.push(name); };
  const applyImportedPrefs = new Function(
    'backupApplyImport', 'state', 'engineConfig', 'window',
    'sanitizeWorkspaceList', 'migrateSportsFavs',
    'applyTheme', 'applyBgStyle', 'setSearchEngine', 'setSearchMode',
    'migrateTileIcons', 'renderApps', 'syncSettingsUI', 'renderTopSites',
    'applyI18n', 'fetchLiveWeather', 'refreshSportsHome', 'refreshNewsHome',
    'refreshPalettePermsAfterImport',
    extractFn(appSrc, 'function applyImportedPrefs(data)') + '\nreturn applyImportedPrefs;'
  )(
    P.backupApplyImport, state,
    { google: { name: 'Google' } },
    { GaidridSave: spy('persist') },
    (v) => v, spy('migrateSportsFavs'),
    spy('applyTheme'), spy('applyBgStyle'), spy('setSearchEngine'), spy('setSearchMode'),
    () => {
      appsAtMigration = JSON.parse(JSON.stringify(state.apps));
      calls.push('migrateTileIcons:entry');
      migrateTileIcons();
      calls.push('migrateTileIcons:exit');
    },
    () => {
      calls.push('renderApps');
      appsAtRender = JSON.parse(JSON.stringify(state.apps));
    },
    spy('syncSettingsUI'), spy('renderTopSites'), spy('applyI18n'),
    spy('fetchLiveWeather'), spy('refreshSportsHome'), spy('refreshNewsHome'),
    spy('refreshPalettePermsAfterImport')
  );

  const legacy = [
    ['4', 'fa-solid fa-robot', 'openai'],
    ['5', 'fa-solid fa-book', 'wikipedia'],
    ['7', 'fa-solid fa-film', 'netflix'],
    ['11', 'fa-solid fa-file-pen', 'notion']
  ];
  const data = env({
    apps: legacy.map(([id, icon]) => ({ id: id, title: 'Legacy ' + id, url: 'https://x.test', icon: icon, color: '' }))
  }, 1);

  const result = applyImportedPrefs(data);
  assert.strictEqual(result.ok, true, 'import succeeds');

  // 1) state was patched before migration ran; 2) migration finished before
  // renderApps; 3) renderApps ran exactly once on this successful import.
  const atEntry = calls.indexOf('migrateTileIcons:entry');
  const atExit = calls.indexOf('migrateTileIcons:exit');
  const atRender = calls.indexOf('renderApps');
  assert.ok(atEntry >= 0 && atExit > atEntry && atRender > atExit,
    'import order: state patch -> migration -> renderApps');
  assert.strictEqual(calls.filter((c) => c === 'renderApps').length, 1);
  assert.ok(appsAtMigration && appsAtMigration.length === 4, 'imported apps exist when migration runs');
  legacy.forEach(([id, icon], i) => {
    assert.strictEqual(appsAtMigration[i].icon, icon, 'legacy icon present at migration time: ' + id);
  });

  // 4) Migrated identities survive render-time validation (no Globe fallback).
  legacy.forEach(([id, , name], i) => {
    assert.strictEqual(appsAtRender[i].icon, 'iconify:simple-icons:' + name, 'migrated before render: ' + id);
    const vm = P.shortcutViewModel(state.apps[i]);
    assert.strictEqual(vm.icon.type, 'iconify', 'render-time classification for ' + id);
    assert.strictEqual(vm.icon.prefix, 'simple-icons');
    assert.strictEqual(vm.icon.name, name);
  });
});
