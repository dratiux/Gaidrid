// Phase 1 backup contracts: v1 compatibility, v2 field registry, explicit
// reporting, and a hard boundary around installation-local state.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const B = loadScript('js/backup.js', [
  'BACKUP_APP', 'BACKUP_KIND', 'BACKUP_VERSION', 'BACKUP_INSTALL_LOCAL_KEYS',
  'BACKUP_V2_FIELDS', 'BACKUP_DEFAULTS', 'BACKUP_KNOWN_FIELDS',
  'backupExportEnvelope', 'migrateBackup', 'backupReportText',
  'registerBackupSanitizer', 'backupSanitize'
]);
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
  : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

const envelope = (prefs, version) => ({
  app: B.BACKUP_APP, kind: B.BACKUP_KIND, version: version === undefined ? 1 : version,
  exportedAt: '2026-01-01T00:00:00.000Z', prefs: prefs
});

test('backup: version 2 registry covers all new portable fields', () => {
  assert.strictEqual(B.BACKUP_VERSION, 2);
  same([...B.BACKUP_V2_FIELDS],
    ['profilesCustom', 'activeProfile', 'profileSnapshot', 'dashboardWidgets']);
  B.BACKUP_V2_FIELDS.forEach((k) => {
    assert.ok(B.BACKUP_KNOWN_FIELDS.includes(k), k + ' is a known portable field');
    assert.ok(Object.prototype.hasOwnProperty.call(B.BACKUP_DEFAULTS, k), k + ' has a safe default');
  });
  assert.ok(B.BACKUP_KNOWN_FIELDS.includes('palettePerm'), 'legacy field stays known');
  assert.ok(B.BACKUP_KNOWN_FIELDS.includes('notes'), 'existing local-only data stays portable');
});

test('backup: installation-local keys are never exported', () => {
  assert.ok(B.BACKUP_INSTALL_LOCAL_KEYS.includes('gaidrid-onboard-v1'));
  assert.ok(B.BACKUP_INSTALL_LOCAL_KEYS.includes('permTabs'));
  assert.ok(B.BACKUP_INSTALL_LOCAL_KEYS.includes('permBookmarks'));
  const prefs = {
    themeMode: 'dark',
    notes: 'hello',
    'gaidrid-onboard-v1': { completed: false, step: 'welcome', version: 1 },
    onboard: { completed: true }, permTabs: 'granted', permBookmarks: 'denied'
  };
  const out = B.backupExportEnvelope(prefs, 'FIXED');
  assert.strictEqual(out.version, 2);
  assert.strictEqual(out.app, 'Gaidrid');
  same(out.prefs, { themeMode: 'dark', notes: 'hello' });
  assert.strictEqual(JSON.stringify(out).includes('onboard'), false);
  assert.strictEqual(JSON.stringify(out).includes('permTabs'), false);
  out.prefs.notes = 'changed';
  assert.strictEqual(prefs.notes, 'hello', 'export is a copy');
});

test('backup: v1 import migrates new fields and reports them', () => {
  const r = B.migrateBackup(envelope({ themeMode: 'light', notes: 'keep me' }, 1));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.version, 1);
  assert.strictEqual(r.prefs.themeMode, 'light');
  assert.strictEqual(r.prefs.notes, 'keep me');
  same(r.report.migrated.slice().sort(), [...B.BACKUP_V2_FIELDS].sort());
  same(r.prefs.profilesCustom, []);
  assert.strictEqual(r.prefs.activeProfile, null);
  assert.ok(B.backupReportText(r.report).startsWith('Migrated:'));
});

test('backup: v2 passthrough keeps valid fields and reports nothing', () => {
  const input = { profilesCustom: [{ name: 'A' }], activeProfile: 'work', dashboardWidgets: { focus: true } };
  const r = B.migrateBackup(envelope(input, 2));
  assert.strictEqual(r.ok, true);
  same(r.prefs, input);
  same(r.report.migrated, []);
  same(r.report.invalid, []);
  same(r.report.unsupported, []);
});

test('backup: invalid field falls back to default and is reported', () => {
  const r = B.migrateBackup(envelope({ activeProfile: 42, profilesCustom: {}, themeMode: 'dark' }, 2));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.prefs.activeProfile, null);
  same(r.prefs.profilesCustom, []);
  assert.strictEqual(r.prefs.themeMode, 'dark', 'valid sibling data survives');
  same(r.report.invalid.map((x) => x.field), ['activeProfile', 'profilesCustom']);
});

test('backup: unknown fields are kept but reported (never silently dropped)', () => {
  const r = B.migrateBackup(envelope({ futureSetting: 42 }, 2));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.prefs.futureSetting, 42);
  same(r.report.unsupported, ['futureSetting']);
});

test('backup: legacy installation-local key inside a backup is ignored and reported', () => {
  const r = B.migrateBackup(envelope({
    themeMode: 'dark', 'gaidrid-onboard-v1': { completed: false }, permTabs: 'granted'
  }, 2));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.prefs['gaidrid-onboard-v1'], undefined);
  assert.strictEqual(r.prefs.permTabs, undefined);
  same(r.report.localIgnored, ['gaidrid-onboard-v1', 'permTabs']);
  assert.ok(B.backupReportText(r.report).includes('Installation-local, not imported'));
});

test('backup: 2.3.x backup keeps its legacy field without granting permissions', () => {
  const legacy = envelope({ themeMode: 'dark', palettePerm: 'granted', apps: [{ title: 'A' }] }, 1);
  const r = B.migrateBackup(legacy);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.prefs.palettePerm, 'granted', 'legacy field preserved verbatim for compatibility');
  assert.strictEqual(r.prefs.apps.length, 1, 'unrelated legacy fields survive');
  // Runtime permission state is not part of the backup at all.
  assert.strictEqual('permTabs' in r.prefs, false);
  assert.strictEqual('permBookmarks' in r.prefs, false);
  assert.strictEqual('gaidrid-onboard-v1' in r.prefs, false);
});

test('backup: newer formats and malformed payloads are rejected', () => {
  assert.strictEqual(B.migrateBackup(envelope({ themeMode: 'dark' }, 3)).ok, false);
  assert.strictEqual(B.migrateBackup(envelope({}, 3)).reason, 'newer backup format');
  assert.strictEqual(B.migrateBackup(null).ok, false);
  assert.strictEqual(B.migrateBackup({ app: 'Other', kind: B.BACKUP_KIND, prefs: {} }).ok, false);
  assert.strictEqual(B.migrateBackup({ app: B.BACKUP_APP, kind: B.BACKUP_KIND, prefs: [] }).ok, false);
});

test('backup: feature modules can replace a sanitizer via the registry', () => {
  let called = 0;
  assert.strictEqual(B.registerBackupSanitizer('profilesCustom', (v) => {
    called++;
    return { ok: Array.isArray(v) && v.length <= 2, value: v, reason: 'too many' };
  }), true);
  assert.strictEqual(B.registerBackupSanitizer('bad', null), false);
  same(B.backupSanitize('profilesCustom', [1, 2]).value, [1, 2]);
  const bad = B.backupSanitize('profilesCustom', [1, 2, 3]);
  assert.strictEqual(bad.ok, false);
  same(bad.value, []);
  assert.strictEqual(bad.reason, 'too many');
  assert.ok(called >= 2);
});
