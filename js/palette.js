// js/palette.js — pure helpers for the command palette's browser-data rows.
// Loaded before app.js. Tabs and bookmarks are independent optional-permission
// data: this module never touches chrome APIs or requests permissions. app.js
// supplies already-fetched data and calls each builder only for the permission
// that was actually granted. Row objects carry the data needed by app.js to
// attach run closures; titles are supplied by the caller so this file stays
// translation-free and deterministic. Legacy `palettePerm` payloads are still
// accepted as a fallback for old callers, but never assumed to be authority.

const PALETTE_TAB_CAP = 8;
const PALETTE_BOOKMARK_CAP = 5;

function palMatch(haystack, needle) {
  const n = String(needle || '').toLowerCase();
  return !n || String(haystack || '').toLowerCase().indexOf(n) !== -1;
}

// Map chrome.tabs.query results into palette rows. Missing ids and non-web
// rows are skipped; the caller's `needle` is already lowercased.
function paletteTabs(tabs, needle) {
  const rows = [];
  const list = Array.isArray(tabs) ? tabs : [];
  for (const tb of list) {
    if (rows.length >= PALETTE_TAB_CAP) break;
    if (!tb || !tb.id) continue;
    const title = String(tb.title || '');
    const url = String(tb.url || '');
    if (!title && !url) continue;
    if (!palMatch(title, needle) && !palMatch(url, needle)) continue;
    rows.push({
      kind: 'tab', icon: 'fa-solid fa-window-maximize',
      label: title || url, sub: url,
      id: tb.id, windowId: tb.windowId
    });
  }
  return rows;
}

// Map chrome.bookmarks.search results into rows. Folders (no url) are
// skipped — palette rows open links, never navigate to a folder.
function paletteBookmarks(marks, needle) {
  const rows = [];
  const list = Array.isArray(marks) ? marks : [];
  for (const bm of list) {
    if (rows.length >= PALETTE_BOOKMARK_CAP) break;
    if (!bm || !bm.url) continue;
    const url = String(bm.url);
    const title = String(bm.title || '');
    if (!palMatch(title, needle) && !palMatch(url, needle)) continue;
    rows.push({
      kind: 'bookmark', icon: 'fa-solid fa-bookmark',
      label: title || url, sub: url, url: url
    });
  }
  return rows;
}

// The exact optional permission each Command Center toggle controls. Each
// explicit user action requests exactly one of these — never both at once.
function palettePermForToggle(name) {
  return name === 'tabs' ? 'tabs' : (name === 'bookmarks' ? 'bookmarks' : null);
}

// Build the final grouped list. Action groups always come first; each browser
// group appears only when its OWN permission state is 'granted'.
// opts: {tabsPerm, bookmarksPerm, needle, tabs, bookmarks, tabsTitle,
//        bookmarksTitle, tabsIcon, bookmarksIcon, perm}
// `perm` is the legacy combined value: used only when the two new states are
// absent, so old callers/backups keep working without granting both silently.
function paletteGroups(actionGroups, opts) {
  const o = opts || {};
  const groups = (Array.isArray(actionGroups) ? actionGroups : []).map((g) => ({
    key: g.group, title: g.label, icon: g.icon, rows: (g.rows || []).slice()
  }));
  const legacy = o.perm === 'granted';
  const tabsOk = o.tabsPerm !== undefined ? o.tabsPerm === 'granted' : legacy;
  const bookmarksOk = o.bookmarksPerm !== undefined ? o.bookmarksPerm === 'granted' : legacy;
  if (!tabsOk && !bookmarksOk) return groups;
  const needle = String(o.needle || '');
  if (tabsOk) {
    const trows = paletteTabs(o.tabs, needle);
    if (trows.length) groups.push({
      key: 'tabs', title: o.tabsTitle || 'Tabs', icon: o.tabsIcon || 'fa-solid fa-window-maximize', rows: trows
    });
  }
  if (bookmarksOk) {
    const brows = paletteBookmarks(o.bookmarks, needle);
    if (brows.length) groups.push({
      key: 'bookmarks', title: o.bookmarksTitle || 'Bookmarks', icon: o.bookmarksIcon || 'fa-solid fa-bookmark', rows: brows
    });
  }
  return groups;
}

// Read-only permission observation: a `contains` result updates cached state,
// but never triggers a request. 'denied' here only means "not granted yet" —
// it does not block a later explicit activation in settings.
function palettePermAfterCheck(has) {
  return has ? 'granted' : 'denied';
}

// Independent contains results for the two toggles. Never derived from the
// deprecated combined `palettePerm` field.
function palettePermsAfterCheck(hasTabs, hasBookmarks) {
  return { tabs: palettePermAfterCheck(!!hasTabs), bookmarks: palettePermAfterCheck(!!hasBookmarks) };
}

// Deprecated 2.3.x compatibility mirror. `palettePerm` was a single field that
// gated BOTH browser sources. In 2.4.0 it is only a derived record of what
// chrome.permissions.contains actually confirmed — it never grants or assumes
// access. Semantics after the split:
//   'granted'  only when BOTH permissions are confirmed granted
//   'denied'   when EITHER permission is confirmed absent
//   'unknown'  when no/incomplete observation (never a stale 'granted')
// This is deliberately conservative: a 2.3.x downgrade will only try to use
// browser APIs when both permissions are genuinely present. A partial grant
// cannot be expressed by 2.3.x's single field and is reported as denied.
function paletteLegacyPerm(observed) {
  const o = observed || {};
  if (o.tabs === true && o.bookmarks === true) return 'granted';
  if (o.tabs === false || o.bookmarks === false) return 'denied';
  return 'unknown';
}
