// js/prefs.js — preferences serialization / restoration (pure core).
// Loaded before app.js; app.js keeps the chrome.storage mem adapter and the
// restore side-effect sequence, but the plain data logic lives here and is
// unit-tested. The localStorage mirror key (used by theme-init.js) must
// keep this exact name.

// Storage key for the whole prefs object (sync + local stores).
const PREFS_KEY = 'gaidrid-prefs-v1';

// Bulk, quota-hungry data gets its own Sync item so it cannot push the
// settings/tasks item over chrome.storage.sync's 8KB per-item limit.
const SYNC_BULK_KEY = 'gaidrid-prefs-bulk-v1';
const SYNC_BULK_KEYS = ['history'];

// LocalStorage mirror key used by theme-init.js for pre-paint restore.
// Keep in sync with theme-init.js.
const PREFS_MIRROR_KEY = 'gaidrid-prefs-v1';

// Ephemeral/runtime-only keys: never persisted away (stripped from restored
// prefs before Object.assign, and never collected).
const LIVE_KEYS = ['tempC', 'weatherCode', 'isDay'];

/* chrome.storage.sync caps (8KB/item, 100KB total): bulky keys (search
   history) go to the separate SYNC_BULK_KEY item; everything the UI treats
   as a setting or task syncs under PREFS_KEY. Notes, read history and
   transient view offsets stay local-only. */
const SYNC_KEYS = ['use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
  'weatherLocation', 'isCelsius', 'userName', 'useGeolocation', 'geoLat', 'geoLon', 'geoAt',
  'showTopSites', 'themeMode', 'accent', 'autoNight', 'autoNightStart', 'autoNightEnd',
  'sportsLeague', 'sportsFav', 'sportsAuto', 'sportsShowFinished', 'pomoNotify',
  'pomoEndsAt', 'pomoMode', 'pomoRunning', 'pomoDuration',
  'newsFeeds', 'newsAuto', 'newsFilter', 'newsFontStep',
  'lang', 'sectionOrder', 'showClock', 'showSearch', 'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard',
  'bgStyle', 'bgWatermark', 'bgOpacity', // bgOpacity kept for backup compat; UI fixes opacity at 0.08
  'tasks', 'activeTask', 'pomoStats', 'palettePerm',
  'searchEngine', 'searchMode', 'apps', 'dark'];

// ---- Shortcut rendering vocabulary (exact strings, never character classes) ----
// Every value below is traced to shipped defaults, the icon/color picker, or a
// migration. A utility token such as `fixed`, `inset-0` or `z-50` is NOT an
// icon or a tile color and must never reach an HTML class attribute.
const FA_ICON_ALLOWLIST = [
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
const FA_ICON_DEFAULT = 'fa-solid fa-globe';

const SHORTCUT_COLOR_DEFAULT = 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40';
const SHORTCUT_COLORS = [
  SHORTCUT_COLOR_DEFAULT,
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
// Pre-migration accent-driven blue. Normalized to the fixed brand blue so a
// saved tile color never follows the site accent (js/app.js migration).
const LEGACY_COLOR_MAP = {
  'bg-blue-50 text-google-blue dark:bg-blue-950/40': SHORTCUT_COLOR_DEFAULT
};

// Single definition of the night-window input format. The UI writes either a
// zero-padded (`07:00`) or a single-digit (`7:00`) hour and always a two-digit
// minute; consumers parse with parseInt, so corrupt strings silently become
// 00:00. Defined once here and used for storage restoration below.
const NIGHT_TIME_RE = /^(?:[01]?\d|2[0-3]):[0-5]\d$/;

// Serialize app state into the persisted prefs object (exact shape of the
// on-disk payload — do not reorder or rename without a migration).
function collectPrefs(state, dark) {
  return {
    use24Hour: state.use24Hour, showSeconds: state.showSeconds, showDate: state.showDate,
    showGreeting: state.showGreeting, showWeather: state.showWeather, showCondition: state.showCondition,
    weatherLocation: state.weatherLocation, isCelsius: state.isCelsius,
    userName: state.userName, useGeolocation: state.useGeolocation,
    geoLat: state.geoLat, geoLon: state.geoLon, geoAt: state.geoAt,
    notes: state.notes,
    history: state.history, showTopSites: state.showTopSites,
    themeMode: state.themeMode,
    accent: state.accent, autoNight: state.autoNight,
    bgStyle: state.bgStyle, bgWatermark: state.bgWatermark, bgOpacity: state.bgOpacity,
    autoNightStart: state.autoNightStart, autoNightEnd: state.autoNightEnd,
    sportsLeague: state.sportsLeague, sportsDay: state.sportsDay,
    sportsFav: state.sportsFav, sportsAuto: state.sportsAuto, sportsShowFinished: state.sportsShowFinished,
    pomoNotify: state.pomoNotify,
    pomoEndsAt: state.pomoEndsAt, pomoMode: state.pomoMode,
    pomoRunning: state.pomoRunning, pomoDuration: state.pomoDuration,
    newsFeeds: state.newsFeeds, newsAuto: state.newsAuto,
    newsRead: state.newsRead, newsFilter: state.newsFilter, newsFontStep: state.newsFontStep,
    lang: state.lang,
    sectionOrder: state.sectionOrder, showClock: state.showClock, showSearch: state.showSearch, showQuote: state.showQuote, showBookmarks: state.showBookmarks, showWorkspaces: state.showWorkspaces, showDashboard: state.showDashboard,
    tasks: state.tasks, activeTask: state.activeTask, pomoStats: state.pomoStats,
    workspaces: state.workspaces,
    palettePerm: state.palettePerm,
    searchEngine: state.searchEngine, searchMode: state.searchMode, apps: state.apps,
    dark: dark
  };
}

// A restored prefs value is only usable when it is a plain object
// (arrays / strings / null from a corrupt store are treated as first run).
function sanitizePrefs(p) {
  return (p && typeof p === 'object' && !Array.isArray(p)) ? p : null;
}

// Sync keeps a flat subset of portable settings under the same PREFS_KEY;
// Local keeps the full snapshot. Deriving the subset here gives the key
// partition one authority instead of repeating it in the storage adapter.
function pickSyncPrefs(prefs) {
  return pickKeys(prefs, SYNC_KEYS);
}

// Bulk Sync partition (history and other quota-hungry data). Same shape as
// pickSyncPrefs but written under SYNC_BULK_KEY instead of PREFS_KEY.
function pickSyncBulkPrefs(prefs) {
  return pickKeys(prefs, SYNC_BULK_KEYS);
}

function pickKeys(prefs, keys) {
  const stored = sanitizePrefs(prefs);
  if (!stored) return null;
  const subset = {};
  keys.forEach((k) => {
    if (Object.prototype.hasOwnProperty.call(stored, k) && stored[k] !== undefined) subset[k] = stored[k];
  });
  return subset;
}

// No snapshot revision exists. Local is the device's working state, so it
// always wins; Sync only seeds keys missing from a partial or first-run Local.
// Sync-over-Local precedence would let an old device shadow newer changes.
// The optional bulk snapshot is the second Sync item (same precedence).
function mergePrefsSnapshots(localSnapshot, syncSnapshot, bulkSnapshot) {
  const localPrefs = sanitizePrefs(localSnapshot);
  const syncPrefs = pickSyncPrefs(syncSnapshot);
  const bulkPrefs = pickSyncBulkPrefs(bulkSnapshot);
  if (!localPrefs && !syncPrefs && !bulkPrefs) return null;
  const merged = Object.assign({}, bulkPrefs || {}, syncPrefs || {}, localPrefs || {});
  return Object.keys(merged).length ? merged : null;
}

// Merge restored prefs into state. Live (ephemeral) values win over the
// store so the current session is never stomped; a boolean `dark` legacy
// flag seeds `themeMode` when missing (pre-themeMode installs).
// In-place; returns the updated state.
function restorePrefs(state, prefs) {
  if (!prefs) return state;
  const live = {};
  LIVE_KEYS.forEach((k) => { live[k] = state[k]; });
  // Night-window strings are the only fields validated at restore in Task A:
  // an invalid saved value is dropped so the current valid value survives
  // instead of silently becoming a 00:00 window via parseInt in nightNow().
  // Every other field — including `apps[].icon` — is copied verbatim here.
  // Render-time icon validation (parseIconIdentifier) belongs to rendering,
  // and legacy FA icons must survive restore so migrateShortcutIcons() can
  // still translate them before renderApps() runs.
  const clean = {};
  Object.keys(prefs).forEach((k) => {
    if (k === 'autoNightStart' || k === 'autoNightEnd') {
      if (isValidNightTime(prefs[k])) clean[k] = prefs[k];
    } else {
      clean[k] = prefs[k];
    }
  });
  Object.assign(state, clean, live);
  if (typeof sanitizeWorkspaceList === 'function') state.workspaces = sanitizeWorkspaceList(state.workspaces);
  if (!state.themeMode && typeof prefs.dark === 'boolean') {
    state.themeMode = prefs.dark ? 'dark' : 'light';
  }
  return state;
}

// ---- Pure shortcut helpers (no DOM, no HTML, no side effects) ----

// True only for a UI-produced night-window string (`7:00`, `07:00`, `23:59`).
function isValidNightTime(value) {
  return typeof value === 'string' && NIGHT_TIME_RE.test(value);
}

// Only http(s) URLs are safe to hand to window.open / setAttribute('src').
function isHttpUrl(raw) {
  if (typeof raw !== 'string' || !raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (e) { return false; }
}

const ICONIFY_SEGMENT_RE = /^[a-z0-9-]{1,64}$/;

// Render-time icon classification. Returns a descriptor ({type, ...}) or
// null. It NEVER returns markup: callers build nodes with DOM APIs only.
function parseIconIdentifier(raw) {
  if (typeof raw !== 'string') return null;
  const val = raw.trim();
  if (!val) return null;
  if (FA_ICON_ALLOWLIST.indexOf(val) !== -1) return { type: 'fa', classes: val };
  if (val.indexOf('iconify:') === 0) {
    const parts = val.split(':');
    if (parts.length !== 3) return null;
    const prefix = parts[1];
    const name = parts[2];
    if (!ICONIFY_SEGMENT_RE.test(prefix) || !ICONIFY_SEGMENT_RE.test(name)) return null;
    return { type: 'iconify', prefix: prefix, name: name };
  }
  return null;
}

// Exact-string color normalization: canonical as-is, one legacy token
// mapped, everything else (including utility classes) -> documented default.
function normalizeShortcutColor(raw) {
  if (typeof raw !== 'string') return SHORTCUT_COLOR_DEFAULT;
  const val = raw.trim();
  if (!val) return SHORTCUT_COLOR_DEFAULT;
  if (Object.prototype.hasOwnProperty.call(LEGACY_COLOR_MAP, val)) return LEGACY_COLOR_MAP[val];
  if (SHORTCUT_COLORS.indexOf(val) !== -1) return val;
  return SHORTCUT_COLOR_DEFAULT;
}

// Validated, inert view model for one shortcut. The title is preserved
// verbatim as DATA (output encoding is the defense, not input stripping).
function shortcutViewModel(app) {
  const raw = (app && typeof app === 'object') ? app : {};
  const id = (typeof raw.id === 'string' ||
    (typeof raw.id === 'number' && Number.isFinite(raw.id))) ? String(raw.id) : '';
  const title = typeof raw.title === 'string' ? raw.title : '';
  const url = isHttpUrl(raw.url) ? raw.url : '';
  const icon = parseIconIdentifier(raw.icon) || { type: 'fa', classes: FA_ICON_DEFAULT };
  return { id: id, title: title, url: url, icon: icon, color: normalizeShortcutColor(raw.color) };
}

// One-time legacy tile upgrade, moved here as a pure, testable helper.
// `migrateTileIcons()` in app.js is a thin wrapper around this function.
function migrateShortcutIcons(apps) {
  const gray = 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100';
  const map = {
    '4': { old: 'fa-solid fa-robot', icon: 'iconify:simple-icons:openai' },
    '5': { old: 'fa-solid fa-book', icon: 'iconify:simple-icons:wikipedia' },
    '7': { old: 'fa-solid fa-film', icon: 'iconify:simple-icons:netflix' },
    '11': { old: 'fa-solid fa-file-pen', icon: 'iconify:simple-icons:notion' }
  };
  let changed = false;
  (Array.isArray(apps) ? apps : []).forEach((a) => {
    if (!a || typeof a !== 'object') return;
    const m = map[String(a.id)];
    if (m && typeof a.icon === 'string' && a.icon.trim() === m.old) {
      a.icon = m.icon;
      a.color = gray;
      changed = true;
    }
    // Old saves stored the blue tile color as an accent-driven token.
    if (typeof a.color === 'string' && a.color.indexOf('text-google-blue') !== -1) {
      a.color = a.color.split('text-google-blue').join('text-[#1a73e8]');
      changed = true;
    }
  });
  return changed;
}
