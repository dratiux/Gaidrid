// js/prefs.js — preferences serialization / restoration (pure core).
// Loaded before app.js; app.js keeps the chrome.storage mem adapter and the
// restore side-effect sequence, but the plain data logic lives here and is
// unit-tested. The localStorage mirror key (used by theme-init.js) must
// keep this exact name.

// Storage key for the whole prefs object (sync + local stores).
const PREFS_KEY = 'gaidrid-prefs-v1';

// LocalStorage mirror key used by theme-init.js for pre-paint restore.
// Keep in sync with theme-init.js.
const PREFS_MIRROR_KEY = 'gaidrid-prefs-v1';

// Ephemeral/runtime-only keys: never persisted away (stripped from restored
// prefs before Object.assign, and never collected).
const LIVE_KEYS = ['tempC', 'weatherCode', 'isDay'];

/* chrome.storage.sync caps (8KB/item, 100KB total): bulky/ephemeral keys
   (notes, read history, transient view offsets) stay local-only; everything
   the UI treats as a setting syncs across devices. */
const SYNC_KEYS = ['use24Hour', 'showSeconds', 'showDate', 'showGreeting', 'showWeather', 'showCondition',
  'weatherLocation', 'isCelsius', 'userName', 'useGeolocation', 'geoLat', 'geoLon', 'geoAt',
  'history', 'showTopSites', 'themeMode', 'accent', 'autoNight', 'autoNightStart', 'autoNightEnd',
  'sportsLeague', 'sportsFav', 'sportsAuto', 'sportsShowFinished', 'pomoNotify',
  'newsFeeds', 'newsAuto', 'newsFilter', 'newsFontStep',
  'lang', 'sectionOrder', 'showClock', 'showSearch', 'showQuote', 'showBookmarks', 'showWorkspaces', 'showDashboard',
  'bgStyle', 'bgWatermark', 'bgOpacity',
  'tasks', 'activeTask', 'pomoStats', 'palettePerm',
  'searchEngine', 'searchMode', 'apps', 'dark'];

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

// Merge restored prefs into state. Live (ephemeral) values win over the
// store so the current session is never stomped; a boolean `dark` legacy
// flag seeds `themeMode` when missing (pre-themeMode installs).
// In-place; returns the updated state.
function restorePrefs(state, prefs) {
  if (!prefs) return state;
  const live = {};
  LIVE_KEYS.forEach((k) => { live[k] = state[k]; });
  Object.assign(state, prefs, live);
  if (typeof sanitizeWorkspaceList === 'function') state.workspaces = sanitizeWorkspaceList(state.workspaces);
  if (!state.themeMode && typeof prefs.dark === 'boolean') {
    state.themeMode = prefs.dark ? 'dark' : 'light';
  }
  return state;
}
