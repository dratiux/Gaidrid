// js/palette.js — pure helpers for the command palette's browser-data rows.
// Loaded before app.js. Tabs/bookmarks are optional-permission data: this
// module never touches chrome APIs or requests permissions. app.js supplies
// already-fetched data and only calls these builders when the permission is
// granted (state.palettePerm === 'granted'). Row objects carry the data
// needed by app.js to attach run closures; titles are supplied by the caller
// so this file stays translation-free and deterministic.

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

// Build the final grouped list. Action groups always come first; browser
// groups appear only with an explicit 'granted' permission state.
// opts: {perm, needle, tabs, bookmarks, tabsTitle, bookmarksTitle,
//        tabsIcon, bookmarksIcon}
function paletteGroups(actionGroups, opts) {
  const o = opts || {};
  const groups = (Array.isArray(actionGroups) ? actionGroups : []).map((g) => ({
    key: g.group, title: g.label, icon: g.icon, rows: (g.rows || []).slice()
  }));
  if (o.perm !== 'granted') return groups;
  const needle = String(o.needle || '');
  const trows = paletteTabs(o.tabs, needle);
  if (trows.length) groups.push({
    key: 'tabs', title: o.tabsTitle || 'Tabs', icon: o.tabsIcon || 'fa-solid fa-window-maximize', rows: trows
  });
  const brows = paletteBookmarks(o.bookmarks, needle);
  if (brows.length) groups.push({
    key: 'bookmarks', title: o.bookmarksTitle || 'Bookmarks', icon: o.bookmarksIcon || 'fa-solid fa-bookmark', rows: brows
  });
  return groups;
}

// Read-only permission observation: a `contains` result updates the cached
// state, but never triggers a request. 'denied' here only means "not granted
// yet" — it does not block a later explicit activation in settings.
function palettePermAfterCheck(has) {
  return has ? 'granted' : 'denied';
}
