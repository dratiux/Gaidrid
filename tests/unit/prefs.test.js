// Unit tests for js/prefs.js: prefs serialization contract, restore/merge
// semantics (live keys win), legacy dark→themeMode seed, corrupt-value
// fallback, and the SYNC_KEYS vs local-only partition.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const {
  collectPrefs, restorePrefs, sanitizePrefs, pickSyncPrefs, mergePrefsSnapshots,
  SYNC_KEYS, SYNC_BULK_KEY, SYNC_BULK_KEYS, pickSyncBulkPrefs, LIVE_KEYS, PREFS_KEY,
  FA_ICON_ALLOWLIST, FA_ICON_DEFAULT, SHORTCUT_COLORS, SHORTCUT_COLOR_DEFAULT,
  NIGHT_TIME_RE, isValidNightTime, isHttpUrl, parseIconIdentifier,
  normalizeShortcutColor, shortcutViewModel, migrateShortcutIcons
} = loadScript('js/prefs.js', [
  'collectPrefs', 'restorePrefs', 'sanitizePrefs', 'pickSyncPrefs', 'mergePrefsSnapshots',
  'SYNC_KEYS', 'SYNC_BULK_KEY', 'SYNC_BULK_KEYS', 'pickSyncBulkPrefs', 'LIVE_KEYS', 'PREFS_KEY',
  'FA_ICON_ALLOWLIST', 'FA_ICON_DEFAULT', 'SHORTCUT_COLORS', 'SHORTCUT_COLOR_DEFAULT',
  'NIGHT_TIME_RE', 'isValidNightTime', 'isHttpUrl', 'parseIconIdentifier',
  'normalizeShortcutColor', 'shortcutViewModel', 'migrateShortcutIcons'
]);

// Values from the VM realm carry a foreign Object.prototype; JSON-roundtrip
// so deepStrictEqual compares data, not realms. Arrays/strings/primitives
// (the only non-plain values these tests use) roundtrip to host values.
const same = (actual, expected, msg) =>
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected, msg);

// Full persisted keyset (the on-disk payload shape — do not change silently).
const EXPECTED_KEYS = [
  'use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
  'weatherLocation', 'isCelsius', 'userName', 'useGeolocation', 'geoLat', 'geoLon', 'geoAt',
  'notes', 'history', 'showTopSites', 'themeMode', 'accent', 'autoNight', 'autoNightStart', 'autoNightEnd',
  'sportsLeague', 'sportsDay', 'sportsFav', 'sportsAuto', 'sportsShowFinished', 'pomoNotify',
  'pomoEndsAt', 'pomoMode', 'pomoRunning', 'pomoDuration',
  'newsFeeds', 'newsAuto', 'newsRead', 'newsFilter', 'newsFontStep', 'lang',
  'sectionOrder', 'showClock', 'showSearch', 'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard', 'tasks', 'activeTask', 'pomoStats',
  'palettePerm', 'searchEngine', 'searchMode', 'apps', 'dark',
  'bgStyle', 'bgWatermark', 'bgOpacity',
  'workspaces'
];

// State with a unique sentinel per persisted key so any reordering/typo
// (wrong source key, dropped key) is visible as a value mismatch.
// 'dark' is not a state field (it comes from the <html> flag), so it is
// never sentinelled on state.
const freshState = () => {
  const s = { tempC: 'temp', weatherCode: 'wc', isDay: true };
  for (const k of EXPECTED_KEYS) if (k !== 'dark') s[k] = 'v' + k;
  // Night-window fields are validated at restore; use values the UI can emit
  // so the roundtrip test proves a valid saved value actually survives.
  s.autoNightStart = '22:00';
  s.autoNightEnd = '07:00';
  return s;
};

test('prefs: storage key is the immutable contract value', () => {
  assert.strictEqual(PREFS_KEY, 'gaidrid-prefs-v1');
});

test('prefs: collectPrefs maps state 1:1 plus the dark flag', () => {
  const s = freshState();
  const out = collectPrefs(s, true);
  same(Object.keys(out).sort(), EXPECTED_KEYS.slice().sort());
  for (const k of EXPECTED_KEYS) if (k !== 'dark') assert.strictEqual(out[k], s[k], 'collected value for ' + k);
  assert.strictEqual(out.dark, true, 'dark comes from the flag, not state');
});

test('prefs: ephemeral live keys are never collected', () => {
  const s = freshState();
  s.tempC = 'temp'; s.weatherCode = 'wc'; s.isDay = true;
  const out = collectPrefs(s, false);
  for (const k of LIVE_KEYS) assert.ok(!(k in out), k + ' must not be persisted');
});

test('prefs: sanitizePrefs accepts only plain objects (fallback to first-run)', () => {
  assert.strictEqual(sanitizePrefs(null), null);
  assert.strictEqual(sanitizePrefs(undefined), null);
  assert.strictEqual(sanitizePrefs([]), null, 'array is not a prefs object');
  assert.strictEqual(sanitizePrefs('string'), null);
  assert.strictEqual(sanitizePrefs(42), null);
  const obj = { lang: 'ar' };
  assert.strictEqual(sanitizePrefs(obj), obj, 'plain object passes through untouched');
});

test('prefs: restorePrefs merges and live session values win', () => {
  const s = { tempC: 'live-temp', weatherCode: 'live-wc', isDay: true, lang: 'en' };
  const prefs = sanitizePrefs({ lang: 'ar', tempC: 'stored-temp', weatherCode: 'stored-wc', isDay: false });
  restorePrefs(s, prefs);
  assert.strictEqual(s.lang, 'ar', 'stored setting applied');
  assert.strictEqual(s.tempC, 'live-temp', 'live tempC wins over store');
  assert.strictEqual(s.weatherCode, 'live-wc', 'live weatherCode wins over store');
  assert.strictEqual(s.isDay, true, 'live isDay wins over store');
});

test('prefs: restorePrefs seeds themeMode from legacy boolean dark', () => {
  const s1 = {};
  restorePrefs(s1, sanitizePrefs({ dark: true }));
  assert.strictEqual(s1.themeMode, 'dark');
  const s2 = {};
  restorePrefs(s2, sanitizePrefs({ dark: false }));
  assert.strictEqual(s2.themeMode, 'light');
  const s3 = { themeMode: 'system' };
  restorePrefs(s3, sanitizePrefs({ dark: true }));
  assert.strictEqual(s3.themeMode, 'system', 'existing themeMode is not overwritten by the legacy flag');
});

test('prefs: corrupt store values degrade to first-run restore', () => {
  const s = { lang: 'en' };
  restorePrefs(s, sanitizePrefs(['broken']));
  assert.strictEqual(s.lang, 'en', 'array payload must not assign index 0 into state');
  restorePrefs(s, null);
  assert.strictEqual(s.lang, 'en', 'null payload is a no-op');
});

test('prefs: collect → restore roundtrip preserves settings', () => {
  const s = freshState();
  const stored = JSON.parse(JSON.stringify(collectPrefs(s, false)));
  const back = freshState();
  back.tempC = 'keep'; // live value survives the roundtrip
  restorePrefs(back, stored);
  for (const k of EXPECTED_KEYS) {
    if (LIVE_KEYS.includes(k) || k === 'dark') continue;
    assert.strictEqual(back[k], s[k], 'roundtrip for ' + k);
  }
  assert.strictEqual(back.tempC, 'keep');
});

test('prefs: every SYNC_KEYS entry is collected (sync filter cannot silently drop a key)', () => {
  const out = collectPrefs(freshState(), false);
  for (const k of JSON.parse(JSON.stringify(SYNC_KEYS))) assert.ok(k in out, 'SYNC key missing from collect(): ' + k);
});

test('prefs: the local-only partition stays out of SYNC_KEYS', () => {
  const sync = JSON.parse(JSON.stringify(SYNC_KEYS));
  for (const k of ['notes', 'newsRead', 'sportsDay', 'wallpaper', 'workspaces']) assert.ok(!sync.includes(k), k + ' syncs? (quotas)');
  assert.ok(sync.includes('showBookmarks'), 'showBookmarks is a plain setting and syncs');
  assert.ok(sync.includes('showWorkspaces'), 'showWorkspaces is a plain setting and syncs');
  assert.ok(sync.includes('showDashboard'), 'showDashboard is a plain setting and syncs');
  assert.ok(!sync.includes('workspaces'), 'workspace payloads stay local-only (sync quotas)');
});

test('prefs: pickSyncPrefs flattens only eligible keys from a full snapshot', () => {
  const full = collectPrefs(freshState(), false);
  const subset = JSON.parse(JSON.stringify(pickSyncPrefs(full)));
  const expected = JSON.parse(JSON.stringify(SYNC_KEYS)).sort();
  same(Object.keys(subset).sort(), expected);
  for (const k of expected) assert.strictEqual(subset[k], full[k], 'sync value for ' + k);
  for (const k of ['notes', 'newsRead', 'sportsDay', 'workspaces'].concat(LIVE_KEYS)) {
    assert.ok(!(k in subset), k + ' must stay local-only');
  }
});

test('prefs: pickSyncPrefs handles empty, partial and malformed snapshots', () => {
  same(pickSyncPrefs({}), {});
  same(pickSyncPrefs({ themeMode: 'dark', notes: 'local' }), { themeMode: 'dark' });
  for (const bad of [null, undefined, [], 'bad', 42]) {
    assert.strictEqual(pickSyncPrefs(bad), null, 'rejected: ' + String(bad));
  }
});

test('prefs: bulk sync data lives under its own key, not with settings and tasks', () => {
  assert.strictEqual(SYNC_BULK_KEY, 'gaidrid-prefs-bulk-v1');
  same(SYNC_BULK_KEYS, ['history']);
  const sync = JSON.parse(JSON.stringify(SYNC_KEYS));
  for (const k of SYNC_BULK_KEYS) assert.ok(!sync.includes(k), k + ' must not also be in the settings key');
  const full = { themeMode: 'dark', tasks: [{ id: 1 }], history: ['a', 'b'], notes: 'local' };
  same(pickSyncBulkPrefs(full), { history: ['a', 'b'] });
  assert.strictEqual(pickSyncBulkPrefs(null), null);
  assert.strictEqual(pickSyncBulkPrefs('bad'), null);
});

test('prefs: bulk sync snapshot seeds keys missing from Local', () => {
  same(mergePrefsSnapshots(null, { themeMode: 'dark' }, { history: ['a'] }),
    { themeMode: 'dark', history: ['a'] });
  same(mergePrefsSnapshots({ themeMode: 'light' }, { themeMode: 'dark' }, { history: ['a'] }),
    { themeMode: 'light', history: ['a'] });
  assert.strictEqual(mergePrefsSnapshots(null, null, null), null);
});

test('prefs: mergePrefsSnapshots keeps Local authoritative over stale Sync', () => {
  const local = { themeMode: 'light', lang: 'en', notes: 'local-notes' };
  const staleSync = { themeMode: 'dark', lang: 'ar', notes: 'sync-notes', accent: 'teal' };
  same(mergePrefsSnapshots(local, staleSync),
    { themeMode: 'light', lang: 'en', notes: 'local-notes', accent: 'teal' });
});

test('prefs: mergePrefsSnapshots seeds only eligible missing keys from Sync', () => {
  same(mergePrefsSnapshots({}, { themeMode: 'dark', notes: 'sync-notes', newsRead: ['x'] }),
    { themeMode: 'dark' });
  same(mergePrefsSnapshots(null, { themeMode: 'dark' }), { themeMode: 'dark' });
});

test('prefs: mergePrefsSnapshots tolerates empty and malformed snapshots', () => {
  assert.strictEqual(mergePrefsSnapshots(null, null), null);
  assert.strictEqual(mergePrefsSnapshots({}, {}), null);
  const local = { lang: 'en' };
  for (const bad of [[], 'bad', 42]) {
    same(mergePrefsSnapshots(local, bad), local, 'malformed Sync ignored: ' + String(bad));
  }
});

test('prefs: repeated merges are stable and legacy Sync dark still seeds themeMode', () => {
  const local = { themeMode: 'dark' };
  const first = mergePrefsSnapshots(local, { dark: true, themeMode: 'light' });
  const expected = JSON.parse(JSON.stringify(first));
  same(mergePrefsSnapshots(first, { dark: true, themeMode: 'light' }), expected);
  const state = {};
  restorePrefs(state, sanitizePrefs(mergePrefsSnapshots(null, { dark: true })));
  assert.strictEqual(state.themeMode, 'dark');
});

// ---- Task A: pure shortcut helpers -----------------------------------------
// Expected vocabularies are written independently in host realm so these tests
// do not merely compare a value to itself.

const FA_EXPECTED = [
  'fa-solid fa-globe',
  'fa-brands fa-youtube',
  'fa-brands fa-github',
  'fa-brands fa-x-twitter',
  'fa-brands fa-reddit-alien',
  'fa-brands fa-spotify',
  'fa-brands fa-amazon',
  'fa-brands fa-linkedin-in',
  'fa-brands fa-stack-overflow',
  'fa-solid fa-robot',
  'fa-solid fa-book',
  'fa-solid fa-film',
  'fa-solid fa-file-pen'
];

test('prefs: FA allowlist is the exact approved 13 strings', () => {
  same(FA_ICON_ALLOWLIST, FA_EXPECTED);
  assert.strictEqual(FA_ICON_DEFAULT, 'fa-solid fa-globe');
});

test('prefs: parseIconIdentifier accepts every allowlisted FA string', () => {
  for (const icon of FA_EXPECTED) {
    same(parseIconIdentifier(icon), { type: 'fa', classes: icon }, 'icon: ' + icon);
    same(parseIconIdentifier('  ' + icon + '  '), { type: 'fa', classes: icon }, 'trimmed: ' + icon);
  }
});

test('prefs: parseIconIdentifier rejects utility classes and malformed values', () => {
  const bad = [
    '', '   ', null, undefined, 42, {},
    'fixed', 'inset-0', 'z-50', 'fixed inset-0 z-50',
    'fa-solid fa-globe fixed inset-0 z-50',
    'fa-solid fa-globe" onload="alert(1)',
    'fa-solid fa-globe\"><img src=x onerror=1>',
    'javascript:alert(1)', '<img src=x>'
  ];
  for (const icon of bad) assert.strictEqual(parseIconIdentifier(icon), null, 'rejected: ' + String(icon));
});

test('prefs: parseIconIdentifier accepts strict iconify identifiers only', () => {
  same(parseIconIdentifier('iconify:simple-icons:openai'), { type: 'iconify', prefix: 'simple-icons', name: 'openai' });
  same(parseIconIdentifier('iconify:mdi:home'), { type: 'iconify', prefix: 'mdi', name: 'home' });
  const bad = [
    'iconify:', 'iconify:prefix', 'iconify:a:b:c',
    'iconify:BAD:home', 'iconify:pre_fix:home',
    'iconify:simple-icons:../../evil', 'iconify:simple-icons:na"me',
    'iconify:simple-icons:na me', 'iconify:x:y'.replace('y', 'y'.repeat(65))
  ];
  for (const icon of bad) assert.strictEqual(parseIconIdentifier(icon), null, 'rejected: ' + icon);
});

const COLORS_EXPECTED = [
  'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40',
  'bg-red-50 text-google-red dark:bg-red-950/40',
  'bg-orange-50 text-orange-600 dark:bg-orange-950/40',
  'bg-yellow-50 text-amber-600 dark:bg-yellow-950/40',
  'bg-green-50 text-google-green dark:bg-green-950/40',
  'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40',
  'bg-purple-50 text-purple-600 dark:bg-purple-950/40',
  'bg-pink-50 text-pink-600 dark:bg-pink-950/40',
  'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100',
  'bg-orange-50 text-orange-500 dark:bg-orange-950/40'
];

test('prefs: color allowlist is the exact approved 11 strings', () => {
  same(SHORTCUT_COLORS, COLORS_EXPECTED);
  same(SHORTCUT_COLOR_DEFAULT, COLORS_EXPECTED[0]);
});

test('prefs: normalizeShortcutColor accepts canonical, empty and legacy blue', () => {
  for (const c of COLORS_EXPECTED) assert.strictEqual(normalizeShortcutColor(c), c, 'canonical: ' + c);
  assert.strictEqual(normalizeShortcutColor(''), SHORTCUT_COLOR_DEFAULT, 'empty -> default');
  assert.strictEqual(normalizeShortcutColor('   '), SHORTCUT_COLOR_DEFAULT, 'blank -> default');
  assert.strictEqual(
    normalizeShortcutColor('bg-blue-50 text-google-blue dark:bg-blue-950/40'),
    'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40',
    'legacy blue -> canonical blue'
  );
});

test('prefs: normalizeShortcutColor rejects arbitrary utility class tokens', () => {
  const bad = [
    'fixed inset-0 z-50', 'absolute', 'pointer-events-none',
    'bg-red-50 text-google-red dark:bg-red-950/40 fixed',
    'bg-red-50 text-google-red dark:bg-red-950/40" onload="x',
    null, undefined, 42, {}
  ];
  for (const c of bad) assert.strictEqual(normalizeShortcutColor(c), SHORTCUT_COLOR_DEFAULT, 'rejected: ' + String(c));
});

test('prefs: shortcutViewModel preserves title literally and validates other fields', () => {
  const evil = 'Click"><img src=https://attacker.test/p.gif onerror=alert(1)>';
  const vm = shortcutViewModel({
    id: 7, title: evil, url: 'javascript:alert(1)',
    icon: evil, color: 'fixed inset-0 z-50'
  });
  assert.strictEqual(vm.id, '7', 'numeric id -> string');
  assert.strictEqual(vm.title, evil, 'title preserved verbatim as data');
  assert.strictEqual(vm.url, '', 'non-http url becomes inert');
  same(vm.icon, { type: 'fa', classes: 'fa-solid fa-globe' }, 'malformed icon -> default');
  assert.strictEqual(vm.color, SHORTCUT_COLOR_DEFAULT, 'malformed color -> default');

  const good = shortcutViewModel({
    id: '1', title: 'YouTube', url: 'https://youtube.com',
    icon: 'fa-brands fa-youtube', color: 'bg-red-50 text-google-red dark:bg-red-950/40'
  });
  assert.strictEqual(good.url, 'https://youtube.com');
  same(good.icon, { type: 'fa', classes: 'fa-brands fa-youtube' });
  assert.strictEqual(good.color, 'bg-red-50 text-google-red dark:bg-red-950/40');
});

test('prefs: isHttpUrl only accepts http(s)', () => {
  assert.strictEqual(isHttpUrl('https://example.com'), true);
  assert.strictEqual(isHttpUrl('http://example.com/a?b=1'), true);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '', null, 42]) {
    assert.strictEqual(isHttpUrl(bad), false, 'rejected: ' + String(bad));
  }
});

const LEGACY_ICONS = [
  ['4', 'fa-solid fa-robot', 'iconify:simple-icons:openai'],
  ['5', 'fa-solid fa-book', 'iconify:simple-icons:wikipedia'],
  ['7', 'fa-solid fa-film', 'iconify:simple-icons:netflix'],
  ['11', 'fa-solid fa-file-pen', 'iconify:simple-icons:notion']
];

test('prefs: restorePrefs preserves legacy icon strings verbatim (no render-time validation)', () => {
  const apps = LEGACY_ICONS.map(([id, icon]) => ({ id: id, title: 't', url: 'https://x.test', icon: icon, color: '' }));
  const s = { apps: [], themeMode: 'auto' };
  restorePrefs(s, sanitizePrefs({ apps: JSON.parse(JSON.stringify(apps)) }));
  apps.forEach((a, i) => assert.strictEqual(s.apps[i].icon, a.icon, 'legacy icon survives restore unchanged: ' + a.icon));
});

test('prefs: migrateShortcutIcons maps all four legacy icons before rendering', () => {
  const apps = LEGACY_ICONS.map(([id, icon]) => ({
    id: id, title: 't', url: 'https://x.test', icon: icon,
    color: 'bg-blue-50 text-google-blue dark:bg-blue-950/40'
  }));
  const changed = migrateShortcutIcons(apps);
  assert.strictEqual(changed, true);
  LEGACY_ICONS.forEach(([id, , expected], i) => {
    assert.strictEqual(apps[i].icon, expected, 'id ' + id + ' -> ' + expected);
    assert.strictEqual(apps[i].color, 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100');
    assert.strictEqual(shortcutViewModel(apps[i]).icon.type, 'iconify', 'render-time classification of migrated icon');
  });
  assert.strictEqual(migrateShortcutIcons(null), false, 'non-array is a no-op');
});

test('prefs: migrateShortcutIcons rewrites lone legacy blue color', () => {
  const apps = [{ id: '1', icon: 'fa-brands fa-youtube', color: 'bg-blue-50 text-google-blue dark:bg-blue-950/40' }];
  assert.strictEqual(migrateShortcutIcons(apps), true);
  assert.strictEqual(apps[0].icon, 'fa-brands fa-youtube', 'non-legacy icon unchanged');
  assert.strictEqual(apps[0].color, 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40');
});

test('prefs: night-time regex source is the single approved rule', () => {
  assert.strictEqual(NIGHT_TIME_RE.source, '^(?:[01]?\\d|2[0-3]):[0-5]\\d$');
});

test('prefs: night-time validation matches the UI (single-digit and padded hours)', () => {
  for (const good of ['7:00', '07:00', '0:00', '23:59']) {
    assert.strictEqual(isValidNightTime(good), true, 'accepts ' + good);
  }
  for (const bad of ['24:00', '7:6', '7:60', 'text', '']) {
    assert.strictEqual(isValidNightTime(bad), false, 'rejects ' + bad);
  }
});

test('prefs: restorePrefs drops invalid night values and keeps valid ones', () => {
  const s = { autoNightStart: '22:00', autoNightEnd: '07:00' };
  restorePrefs(s, sanitizePrefs({ autoNightStart: 'nonsense', autoNightEnd: '7:60' }));
  assert.strictEqual(s.autoNightStart, '22:00', 'invalid start dropped, current value kept');
  assert.strictEqual(s.autoNightEnd, '07:00', 'invalid end dropped, current value kept');
  restorePrefs(s, sanitizePrefs({ autoNightStart: '7:00', autoNightEnd: '07:30' }));
  assert.strictEqual(s.autoNightStart, '7:00', 'single-digit hour round-trips');
  assert.strictEqual(s.autoNightEnd, '07:30');
});
