// js/backup.js — pure v1→v2 backup schema, validation and import boundary.
// Loaded before app.js. This module never touches chrome, the DOM, or storage:
// app.js supplies the side effects (UI refresh, persistence) as callbacks.
// Import data is validated here BEFORE any application state is mutated; the
// strict state allowlist below is the only path from a backup file into state.

const BACKUP_APP = 'Gaidrid';
const BACKUP_KIND = 'newtab-backup';
const BACKUP_VERSION = 2;

// Installation state is local to one browser profile: it is never portable.
// The onboarding key stays in chrome.storage.local and is never written into
// the prefs object (gaidrid-prefs-v1), so it can never enter a JSON backup.
const BACKUP_INSTALL_LOCAL_KEYS = Object.freeze([
  'gaidrid-onboard-v1', 'onboard', 'onboarding', 'onboardState',
  'permTabs', 'permBookmarks', 'palettePermRuntime'
]);

// New portable fields introduced by the v2 schema. Defaults are applied when
// importing a v1 backup so old files keep working.
const BACKUP_V2_FIELDS = Object.freeze([
  'profilesCustom', 'activeProfile', 'profileSnapshot', 'dashboardWidgets'
]);

const BACKUP_DEFAULTS = Object.freeze({
  profilesCustom: [],
  activeProfile: null,
  profileSnapshot: null,
  dashboardWidgets: null
});

// Hard limits for untrusted nested data. A backup is user-supplied JSON; a
// deeply nested or very wide object must not be able to exhaust memory or
// CPU during validation. Exceeding a limit is a validation failure, not a
// silent truncation of application state.
const BACKUP_MAX_DEPTH = 16;
const BACKUP_MAX_NODES = 10000;
const BACKUP_MAX_KEYS = 500;
const BACKUP_MAX_ARRAY = 2000;
const BACKUP_MAX_STRING = 1000000;

// Keys that must never be used as property names on an object built from
// untrusted input. They are rejected at the top-level prefs boundary as well
// as skipped by backupCopy() at every nested level.
const BACKUP_UNSAFE_KEYS = Object.freeze(['__proto__', 'constructor', 'prototype']);

// The v2 schema snapshot. Fields already present in v1 backups keep their
// legacy permissive restore; v2 fields get strict sanitizers registered here
// (feature modules may replace them via registerBackupSanitizer).
const BACKUP_KNOWN_FIELDS = [
  'use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
  'weatherLocation', 'isCelsius', 'userName', 'useGeolocation', 'geoLat', 'geoLon', 'geoAt',
  'notes', 'history', 'showTopSites', 'themeMode', 'accent', 'autoNight', 'bgStyle',
  'bgWatermark', 'bgOpacity', 'autoNightStart', 'autoNightEnd', 'sportsLeague', 'sportsDay',
  'sportsFav', 'sportsAuto', 'sportsShowFinished', 'pomoNotify', 'newsFeeds', 'newsAuto',
  'newsRead', 'newsFilter', 'newsFontStep', 'lang', 'sectionOrder', 'showClock', 'showSearch',
  'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard', 'tasks', 'activeTask',
  'pomoStats', 'workspaces', 'palettePerm', 'searchEngine', 'searchMode', 'apps', 'dark'
].concat(BACKUP_V2_FIELDS);

// `palettePerm` is the deprecated 2.3.x combined field. In 2.4.0 it is a
// derived mirror: 'granted' means both optional browser permissions were
// confirmed present by chrome.permissions.contains at export time. Importing
// it never grants access — runtime state is installation-local and re-derived
// from contains() on load. Partial grants appear as 'denied' because 2.3.x
// cannot represent one permission without the other.

function backupPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

function backupCopy(v, depth, budget) {
  const d = typeof depth === 'number' ? depth : 0;
  const b = budget || { nodes: 0 };
  const spend = () => {
    if (++b.nodes > BACKUP_MAX_NODES) throw new Error('backup-too-large');
  };
  if (typeof v === 'string') {
    if (v.length > BACKUP_MAX_STRING) throw new Error('backup-too-large');
    spend();
    return v;
  }
  if (Array.isArray(v)) {
    if (d >= BACKUP_MAX_DEPTH || v.length > BACKUP_MAX_ARRAY) throw new Error('backup-too-large');
    spend();
    return v.map((x) => backupCopy(x, d + 1, b));
  }
  if (backupPlain(v)) {
    if (d >= BACKUP_MAX_DEPTH) throw new Error('backup-too-large');
    const keys = Object.keys(v);
    if (keys.length > BACKUP_MAX_KEYS) throw new Error('backup-too-large');
    spend();
    const out = {};
    for (const k of keys) {
      if (BACKUP_UNSAFE_KEYS.indexOf(k) !== -1) continue;
      out[k] = backupCopy(v[k], d + 1, b);
    }
    return out;
  }
  spend();
  return v;
}

// Sanitizer contract: fn(value) -> { ok: boolean, value: any, reason?: string }.
// A sanitizer that throws (including a size-limit breach) is a validation
// failure, never a passthrough: untrusted data must not reach application
// state by accident.
const BACKUP_SANITIZERS = Object.create(null);
function registerBackupSanitizer(field, fn) {
  if (typeof field !== 'string' || !field || typeof fn !== 'function') return false;
  BACKUP_SANITIZERS[field] = fn;
  if (BACKUP_KNOWN_FIELDS.indexOf(field) === -1) BACKUP_KNOWN_FIELDS.push(field);
  return true;
}
function backupSanitizer(field) { return BACKUP_SANITIZERS[field] || null; }
function backupSanitize(field, value) {
  try {
    const fn = BACKUP_SANITIZERS[field];
    if (!fn) return { ok: true, value: backupCopy(value), reason: '' };
    let out;
    try { out = fn(backupCopy(value)); }
    catch (e) {
      const hasDefault = Object.prototype.hasOwnProperty.call(BACKUP_DEFAULTS, field);
      return {
        ok: false,
        value: hasDefault ? backupCopy(BACKUP_DEFAULTS[field]) : undefined,
        reason: e && e.message === 'backup-too-large' ? 'backup-too-large' : 'invalid value'
      };
    }
    if (!backupPlain(out) || typeof out.ok !== 'boolean') return { ok: true, value: backupCopy(out), reason: '' };
    if (out.ok) return { ok: true, value: backupCopy(out.value), reason: '' };
    // A sanitizer may supply its own safe fallback. Fields without one keep
    // their prior DEFAULT fallback; strict live fields use `undefined`, which
    // the state boundary drops so the current setting survives unchanged.
    const hasDefault = Object.prototype.hasOwnProperty.call(BACKUP_DEFAULTS, field);
    const fallback = hasDefault ? BACKUP_DEFAULTS[field] : out.value;
    return {
      ok: false,
      value: fallback === undefined ? undefined : backupCopy(fallback),
      reason: String(out.reason || 'invalid value')
    };
  } catch (e) {
    const hasDefault = Object.prototype.hasOwnProperty.call(BACKUP_DEFAULTS, field);
    return {
      ok: false,
      value: hasDefault ? backupCopy(BACKUP_DEFAULTS[field]) : undefined,
      reason: e && e.message === 'backup-too-large' ? 'backup-too-large' : 'invalid value'
    };
  }
}

// Default v2 sanitizers — conservative, capped, and non-throwing. Feature
// modules replace these with schema-aware validators in later phases.
registerBackupSanitizer('profilesCustom', (v) => ({ ok: Array.isArray(v), value: Array.isArray(v) ? v.slice(0, 50) : [], reason: 'profilesCustom must be an array' }));
registerBackupSanitizer('activeProfile', (v) => ({ ok: v === null || typeof v === 'string', value: typeof v === 'string' ? v : null, reason: 'activeProfile must be a string or null' }));
registerBackupSanitizer('profileSnapshot', (v) => ({ ok: backupPlain(v) || v === null, value: backupPlain(v) ? backupCopy(v) : null, reason: 'profileSnapshot must be an object or null' }));
registerBackupSanitizer('dashboardWidgets', (v) => ({ ok: backupPlain(v) || v === null, value: backupPlain(v) ? backupCopy(v) : null, reason: 'dashboardWidgets must be an object or null' }));

// --- Strict validators for live portable fields -------------------------------
// Unknown fields are retained by migrateBackup() only for forward-compatibility
// reporting and are never applied to state. Every field that CAN reach state
// gets an explicit validator below: malformed values are dropped so the
// current setting survives, rather than copied through a permissive fallback.
function backupValid(v) { return { ok: true, value: v, reason: '' }; }
function backupInvalid(reason) { return { ok: false, value: undefined, reason: reason }; }
function backupBoolRule(v) { return typeof v === 'boolean' ? backupValid(v) : backupInvalid('must be a boolean'); }
function backupStringRule(max) {
  return (v) => (typeof v === 'string' && v.length <= max) ? backupValid(v) : backupInvalid('must be a string');
}
function backupNullableStringRule(max) {
  return (v) => (v === null || (typeof v === 'string' && v.length <= max))
    ? backupValid(v) : backupInvalid('must be a string or null');
}
function backupEnumRule(list) {
  return (v) => (typeof v === 'string' && list.indexOf(v) !== -1) ? backupValid(v) : backupInvalid('unsupported value');
}
function backupNumberRule(min, max, integer) {
  return (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
    && (!integer || Number.isInteger(v))) ? backupValid(v) : backupInvalid('number out of range');
}
function backupNullableNumberRule(min, max) {
  return (v) => (v === null || (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max))
    ? backupValid(v) : backupInvalid('must be a number or null');
}
function backupSlugRule(max) {
  return (v) => (typeof v === 'string' && v.length > 0 && v.length <= max && /^[A-Za-z0-9_-]+$/.test(v))
    ? backupValid(v) : backupInvalid('must be an identifier');
}
function backupWebUrlRule(max) {
  return (v) => {
    if (typeof v !== 'string' || v.length > max || !/^https?:\/\//i.test(v)) return backupInvalid('must be an http(s) URL');
    try { new URL(v); } catch (e) { return backupInvalid('must be an http(s) URL'); }
    return backupValid(v);
  };
}
// Shortcut colors/icons are inserted into class attributes; allow only the
// characters used by Tailwind classes and Font Awesome icon names.
function backupClassRule(max) {
  return (v) => (typeof v === 'string' && v.length <= max && /^[A-Za-z0-9 _:\-\[\]#./]*$/.test(v))
    ? backupValid(v) : backupInvalid('must be a class list');
}
// Normalizing container rules: invalid entries are dropped, never inserted
// into state. This keeps good user data when a single record is corrupt.
function backupArrayRule(max, itemRule) {
  return (v) => {
    if (!Array.isArray(v) || v.length > max) return backupInvalid('invalid array');
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const r = itemRule(v[i]);
      if (r.ok) out.push(r.value);
    }
    return backupValid(out);
  };
}
function backupMapRule(maxKeys, keyOk, valueRule) {
  return (v) => {
    if (!backupPlain(v) || Object.keys(v).length > maxKeys) return backupInvalid('invalid map');
    const out = {};
    Object.keys(v).forEach((k) => {
      if (!keyOk(k)) return;
      const r = valueRule(v[k]);
      if (r.ok) out[k] = r.value;
    });
    return backupValid(out);
  };
}

const backupText = backupStringRule(200);
const backupId = backupStringRule(100);
const backupShortText = backupStringRule(500);
const backupLongText = backupStringRule(2000);
const backupWebUrl = backupWebUrlRule(2000);

const backupAppRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid shortcut');
  // Legacy shortcuts may omit id/url; keep them with inert defaults rather
  // than discarding a user's shortcut, but never accept a non-web URL.
  const id = typeof v.id === 'string' && v.id.length <= 100 ? v.id : '';
  const title = typeof v.title === 'string' && v.title.length <= 200 ? v.title : '';
  let url = '';
  if (typeof v.url === 'string' && v.url.length <= 2000) {
    const r = backupWebUrl(v.url);
    if (r.ok) url = r.value;
  }
  const icon = backupClassRule(200)(v.icon === undefined || v.icon === null ? '' : v.icon);
  const color = backupClassRule(300)(v.color === undefined || v.color === null ? '' : v.color);
  return backupValid({
    id: id, title: title, url: url,
    icon: icon.ok ? icon.value : '', color: color.ok ? color.value : ''
  });
};
const backupFeedRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid feed');
  const name = backupStringRule(200)(v.name);
  const url = backupWebUrl(v.url);
  if (!name.ok || !url.ok) return backupInvalid('invalid feed');
  return backupValid({ name: name.value, url: url.value, builtin: v.builtin === true });
};
const backupTaskRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid task');
  const id = backupId(v.id);
  const text = backupStringRule(120)(v.text);
  if (!id.ok || !text.ok) return backupInvalid('invalid task');
  return backupValid({ id: id.value, text: text.value, done: v.done === true });
};
const backupTabRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid tab');
  const title = backupStringRule(300)(v.title === undefined ? '' : v.title);
  const url = backupWebUrl(v.url);
  if (!title.ok || !url.ok) return backupInvalid('invalid tab');
  return backupValid({ title: title.value, url: url.value });
};
const backupWorkspaceRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid workspace');
  const id = backupId(v.id);
  const name = backupStringRule(200)(v.name);
  if (!id.ok || !name.ok) return backupInvalid('invalid workspace');
  const out = { id: id.value, name: name.value, tabs: backupArrayRule(64, backupTabRule)(v.tabs).value };
  if (typeof v.savedAt === 'number' && Number.isFinite(v.savedAt)) out.savedAt = v.savedAt;
  return backupValid(out);
};
const backupTeamRule = (v) => {
  if (!backupPlain(v)) return backupInvalid('invalid team');
  const id = backupId(v.id);
  if (!id.ok) return backupInvalid('invalid team');
  const name = typeof v.name === 'string' ? backupStringRule(200)(v.name).value : '';
  const logo = typeof v.logo === 'string' && /^https?:\/\//i.test(v.logo) ? backupWebUrl(v.logo).value : '';
  return backupValid({ id: id.value, name: name, logo: logo || '' });
};
const backupSectionOrderRule = (v) => {
  if (!Array.isArray(v) || v.length > 20) return backupInvalid('invalid section order');
  const allowed = ['clock', 'search', 'topsites', 'bookmarks', 'workspaces', 'dashboard'];
  const out = [];
  v.forEach((id) => {
    if (typeof id === 'string' && allowed.indexOf(id) !== -1 && out.indexOf(id) === -1) out.push(id);
  });
  return backupValid(out);
};
const backupPomoStatsRule = (v) => {
  if (!backupPlain(v) || Object.keys(v).length > 100) return backupInvalid('invalid stats');
  const out = {};
  Object.keys(v).forEach((k) => {
    const n = v[k];
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100000) out[k] = n;
  });
  return backupValid(out);
};

const BACKUP_STRICT_FIELDS = [];
function backupStrict(field, fn) {
  registerBackupSanitizer(field, fn);
  if (BACKUP_STRICT_FIELDS.indexOf(field) === -1) BACKUP_STRICT_FIELDS.push(field);
}
(function registerStrictBackupRules() {
  [
    'use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
    'isCelsius', 'useGeolocation', 'showTopSites', 'autoNight', 'bgWatermark',
    'sportsAuto', 'sportsShowFinished', 'pomoNotify', 'newsAuto', 'showClock',
    'showSearch', 'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard', 'dark'
  ].forEach((f) => backupStrict(f, backupBoolRule));

  const strings = {
    weatherLocation: 200, userName: 200, notes: BACKUP_MAX_STRING,
    autoNightStart: 5, autoNightEnd: 5, sportsLeague: 40
  };
  Object.keys(strings).forEach((f) => backupStrict(f, backupStringRule(strings[f])));
  backupStrict('autoNightStart', (v) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(v) ? backupValid(v) : backupInvalid('must be HH:MM')));
  backupStrict('autoNightEnd', (v) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(v) ? backupValid(v) : backupInvalid('must be HH:MM')));
  backupStrict('sportsLeague', backupSlugRule(40));

  backupStrict('themeMode', backupEnumRule(['light', 'dark', 'auto']));
  backupStrict('accent', backupEnumRule(['blue', 'green', 'navy', 'orange', 'pink', 'purple', 'red', 'teal']));
  backupStrict('bgStyle', backupEnumRule(['auto', 'plain', 'dots', 'grid', 'rays']));
  backupStrict('lang', backupEnumRule(['auto', 'en', 'ar']));
  backupStrict('searchMode', backupEnumRule(['all', 'news', 'maps', 'images', 'videos']));
  backupStrict('palettePerm', backupEnumRule(['granted', 'denied', 'unknown']));

  backupStrict('searchEngine', backupSlugRule(100));
  backupStrict('activeTask', backupNullableStringRule(100));
  backupStrict('newsFilter', backupNullableStringRule(2000));
  backupStrict('geoLat', backupNullableNumberRule(-90, 90));
  backupStrict('geoLon', backupNullableNumberRule(-180, 180));
  backupStrict('geoAt', backupNumberRule(0, 1e15, false));
  backupStrict('bgOpacity', backupNumberRule(0, 1, false));
  backupStrict('newsFontStep', backupNumberRule(-2, 2, true));
  backupStrict('sportsDay', backupNumberRule(0, 6, true));

  backupStrict('history', backupArrayRule(15, backupShortText));
  backupStrict('newsRead', backupArrayRule(300, backupLongText));
  backupStrict('newsFeeds', backupArrayRule(100, backupFeedRule));
  backupStrict('tasks', backupArrayRule(50, backupTaskRule));
  backupStrict('apps', backupArrayRule(200, backupAppRule));
  backupStrict('workspaces', backupArrayRule(32, backupWorkspaceRule));
  backupStrict('sectionOrder', backupSectionOrderRule);
  backupStrict('pomoStats', backupPomoStatsRule);
  backupStrict('sportsFav', backupMapRule(50,
    (k) => /^[A-Za-z0-9_-]{1,40}$/.test(k), backupArrayRule(100, backupTeamRule)));
})();

// Export envelope. Installation-local keys are stripped even if a caller
// accidentally puts one in the prefs object; portable data is copied.
function backupExportEnvelope(prefs, exportedAt) {
  const src = backupPlain(prefs) ? prefs : {};
  const out = {};
  Object.keys(src).forEach((k) => {
    if (BACKUP_INSTALL_LOCAL_KEYS.indexOf(k) !== -1) return;
    if (BACKUP_UNSAFE_KEYS.indexOf(k) !== -1) return;
    out[k] = backupCopy(src[k]);
  });
  return {
    app: BACKUP_APP, kind: BACKUP_KIND, version: BACKUP_VERSION,
    exportedAt: exportedAt || new Date().toISOString(), prefs: out
  };
}

// Strict envelope validation. Malformed input is never silently reinterpreted
// as a valid backup: version must be an integer and exactly 1 or 2.
function backupValidateEnvelope(data) {
  if (!backupPlain(data) || data.app !== BACKUP_APP || data.kind !== BACKUP_KIND) {
    return { ok: false, reason: 'bad file' };
  }
  if (typeof data.version !== 'number' || !Number.isInteger(data.version)) {
    return { ok: false, reason: 'unsupported backup version' };
  }
  if (data.version > BACKUP_VERSION) return { ok: false, reason: 'newer backup format' };
  if (data.version < 1) return { ok: false, reason: 'unsupported backup version' };
  if (!backupPlain(data.prefs)) return { ok: false, reason: 'bad file' };
  return { ok: true, reason: '' };
}

// The only portable fields collectPrefs() has ever emitted. The live state
// allowlist is this set MINUS protected state: permission-derived mirrors,
// derived theme flags and runtime weather values are never imported.
const BACKUP_PORTABLE_FIELDS = Object.freeze([
  'use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
  'weatherLocation', 'isCelsius', 'userName', 'useGeolocation', 'geoLat', 'geoLon', 'geoAt',
  'notes', 'history', 'showTopSites', 'themeMode', 'accent', 'autoNight', 'bgStyle',
  'bgWatermark', 'bgOpacity', 'autoNightStart', 'autoNightEnd', 'sportsLeague', 'sportsDay',
  'sportsFav', 'sportsAuto', 'sportsShowFinished', 'pomoNotify', 'newsFeeds', 'newsAuto',
  'newsRead', 'newsFilter', 'newsFontStep', 'lang', 'sectionOrder', 'showClock', 'showSearch',
  'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard', 'tasks', 'activeTask',
  'pomoStats', 'workspaces', 'palettePerm', 'searchEngine', 'searchMode',
  'apps', 'dark'
]);
const BACKUP_PROTECTED_FIELDS = Object.freeze([
  'palettePerm', 'dark', 'tempC', 'weatherCode', 'isDay',
  'permTabs', 'permBookmarks', 'palettePermRuntime',
  'gaidrid-onboard-v1', 'onboard', 'onboarding', 'onboardState'
]);
const BACKUP_STATE_FIELDS = Object.freeze(
  BACKUP_PORTABLE_FIELDS.filter((f) => BACKUP_PROTECTED_FIELDS.indexOf(f) === -1)
);

// Import migration. Returns { ok, version, prefs, report } where report has
// migrated / invalid / unsupported / localIgnored arrays. Invalid fields fall
// back to a safe value (or `undefined`, which the state boundary drops);
// unknown fields are KEPT for reporting but never reach live state; newer
// formats and malformed envelopes are rejected outright.
function migrateBackup(data) {
  const report = { migrated: [], invalid: [], unsupported: [], localIgnored: [] };
  const fail = (reason, version) => ({ ok: false, reason: reason, version: version || 0, prefs: null, report: report });
  const check = backupValidateEnvelope(data);
  if (!check.ok) return fail(check.reason, backupPlain(data) ? data.version : 0);
  const version = data.version;
  // Null prototype: an imported file can never change this object's prototype
  // or influence decisions through inherited properties.
  const prefs = Object.create(null);
  try {
    Object.keys(data.prefs).forEach((field) => {
      if (BACKUP_UNSAFE_KEYS.indexOf(field) !== -1) {
        report.unsupported.push(field);
        return;
      }
      if (BACKUP_INSTALL_LOCAL_KEYS.indexOf(field) !== -1) {
        report.localIgnored.push(field);
        return;
      }
      const r = backupSanitize(field, data.prefs[field]);
      if (!r.ok) report.invalid.push({ field: field, reason: r.reason });
      prefs[field] = r.value;
      if (BACKUP_KNOWN_FIELDS.indexOf(field) === -1) report.unsupported.push(field);
    });
    if (version < BACKUP_VERSION) {
      BACKUP_V2_FIELDS.forEach((field) => {
        if (!Object.prototype.hasOwnProperty.call(prefs, field)) {
          prefs[field] = backupCopy(BACKUP_DEFAULTS[field]);
          report.migrated.push(field);
        }
      });
    }
  } catch (e) {
    return fail(e && e.message === 'backup-too-large' ? 'backup-too-large' : 'bad file', version);
  }
  return { ok: true, version: version, prefs: prefs, report: report };
}

// Pure preparation step: validate + normalize a file into a state patch.
// Nothing in `state` or `data` is mutated. Unknown, protected and invalid
// fields are excluded; a legacy `dark` boolean only seeds themeMode when the
// current state has no theme mode yet.
function backupPrepareState(data, currentState) {
  const migrated = migrateBackup(data);
  if (!migrated.ok) {
    return { ok: false, reason: migrated.reason, report: migrated.report, version: migrated.version, patch: null };
  }
  const cur = backupPlain(currentState) ? currentState : {};
  const incoming = backupPlain(data) && backupPlain(data.prefs) ? data.prefs : {};
  const patch = {};
  Object.keys(migrated.prefs).forEach((field) => {
    // Schema defaults added by migration are for reporting only: a field that
    // was absent from the file must not overwrite a current user setting.
    if (!Object.prototype.hasOwnProperty.call(incoming, field)) return;
    if (BACKUP_STATE_FIELDS.indexOf(field) === -1) return;
    const value = migrated.prefs[field];
    if (value === undefined) return;
    patch[field] = backupCopy(value);
  });
  // Only an explicitly present, validated own `dark` property may seed the
  // legacy theme mode. Inherited properties are never consulted.
  let themeSeed;
  if (Object.prototype.hasOwnProperty.call(migrated.prefs, 'dark')
      && Object.prototype.hasOwnProperty.call(incoming, 'dark')
      && typeof migrated.prefs.dark === 'boolean') {
    themeSeed = migrated.prefs.dark ? 'dark' : 'light';
  }
  return {
    ok: true, reason: '', version: migrated.version, patch: patch,
    themeSeed: themeSeed, report: migrated.report
  };
}

// Fields the real import application callback mutates IN ADDITION to imported
// fields. This is a rollback boundary, not an import allowlist: permission
// mirrors and live weather values are never imported, but they must be
// restored if applying an import throws.
const BACKUP_APPLY_MUTATED_FIELDS = Object.freeze([
  'themeMode', 'workspaces', 'sportsFav',
  'searchEngine', 'searchMode',
  'palettePerm', 'tempC', 'weatherCode', 'isDay'
]);

// Pure orchestration of the import boundary in two phases:
//   1. `apply` — synchronous, failure-prone state/UI work. A throw rolls back
//      every imported field plus BACKUP_APPLY_MUTATED_FIELDS.
//   2. `onSuccess` — irreversible side effects (network fetches, permission
//      observations) start only after phase 1 succeeded, then `persist` queues
//      exactly one save. `saveQueued` means the debounced save was requested,
//      NOT that storage confirmed a write (see js/persist.js).
function backupApplyImport(opts) {
  const o = backupPlain(opts) ? opts : {};
  const state = o.state;
  if (!backupPlain(state)) {
    return { ok: false, applied: false, saveQueued: false, reason: 'bad state' };
  }
  const prepared = backupPrepareState(o.data, state);
  if (!prepared.ok) {
    return {
      ok: false, applied: false, saveQueued: false,
      reason: prepared.reason, report: prepared.report
    };
  }
  const importedKeys = Object.keys(prepared.patch);
  const rollbackKeys = importedKeys.slice();
  BACKUP_APPLY_MUTATED_FIELDS.forEach((f) => {
    if (rollbackKeys.indexOf(f) === -1) rollbackKeys.push(f);
  });
  const snapshot = {};
  const hadKey = {};
  try {
    rollbackKeys.forEach((k) => {
      hadKey[k] = Object.prototype.hasOwnProperty.call(state, k);
      snapshot[k] = backupCopy(state[k]);
    });
  } catch (e) {
    return {
      ok: false, applied: false, saveQueued: false,
      reason: 'state snapshot failed: ' + String((e && e.message) || e)
    };
  }
  try {
    importedKeys.forEach((k) => { state[k] = backupCopy(prepared.patch[k]); });
    if (prepared.themeSeed !== undefined && !state.themeMode) {
      state.themeMode = prepared.themeSeed;
    }
    if (typeof o.apply === 'function') o.apply(prepared);
  } catch (e) {
    rollbackKeys.forEach((k) => {
      if (hadKey[k]) state[k] = snapshot[k];
      else delete state[k];
    });
    let recoveryError = null;
    if (typeof o.restore === 'function') {
      try { o.restore(state, snapshot); }
      catch (e2) { recoveryError = String((e2 && e2.message) || e2); }
    }
    return {
      ok: false, applied: false, saveQueued: false,
      reason: 'apply failed: ' + String((e && e.message) || e),
      recoveryError: recoveryError, report: prepared.report
    };
  }
  let sideEffectError = null;
  if (typeof o.onSuccess === 'function') {
    try { o.onSuccess(prepared); }
    catch (e) { sideEffectError = String((e && e.message) || e); }
  }
  let saveQueued = false;
  let saveError = null;
  if (typeof o.persist === 'function') {
    try { o.persist(); saveQueued = true; }
    catch (e) { saveError = String((e && e.message) || e); }
  }
  return {
    ok: true, applied: true, saveQueued: saveQueued, saveError: saveError,
    sideEffectError: sideEffectError,
    reason: '', version: prepared.version, report: prepared.report
  };
}

// Export serializer used by app.js's collectExport(). It never takes the
// legacy value from an imported payload: the mirror argument must come from
// the live permission coordinator. Anything other than an explicit confirmed
// value degrades to 'unknown', so a stale 'granted' can never be exported.
function backupSafePalettePerm(prefs, mirror) {
  const out = backupPlain(prefs) ? backupCopy(prefs) : {};
  out.palettePerm = (mirror === 'granted' || mirror === 'denied') ? mirror : 'unknown';
  return out;
}

// Human-readable status for a later import UI (English; i18n stays in i18n.js).
function backupReportText(report) {
  const r = report || {};
  const parts = [];
  if (r.migrated && r.migrated.length) parts.push('Migrated: ' + r.migrated.join(', '));
  if (r.invalid && r.invalid.length) parts.push('Invalid: ' + r.invalid.map((x) => x.field).join(', '));
  if (r.unsupported && r.unsupported.length) parts.push('Unsupported: ' + r.unsupported.join(', '));
  if (r.localIgnored && r.localIgnored.length) parts.push('Installation-local, not imported: ' + r.localIgnored.join(', '));
  return parts.join(' · ');
}
