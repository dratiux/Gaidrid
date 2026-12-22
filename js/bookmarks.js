// js/bookmarks.js — pure helpers for the Visual Bookmarks feature (P2).
// Loaded before app.js. The viewer renders live from chrome.bookmarks with
// NO local copy of browser data: these helpers only normalize the API tree
// into display rows, choose filter folders, and pick the deterministic
// letter fallback (no remote favicon services for bookmark tiles).

// The same letter regex topTileHTML uses (Latin incl. accented + Arabic).
// Single source of truth: bookmarks.js defines it, app.js reuses it.
function tileLetter(label) {
  const m = String(label || '').trim().match(/[A-Za-z0-9\u00C0-\u024F\u0600-\u06FF]/);
  return m ? m[0].toUpperCase() : '\u2022';
}

// Depth-first walk of a chrome.bookmarks tree.
//   - nodes with a url (and id) become items: {id, title, url, folderId, folderName}
//   - folder nodes become filter entries via onFolder (never items).
// Each item carries the id/name of the folder that directly contains it
// (in a real browser tree that is at least one root bar); folderId/name
// stay '' only if a url node appears at the top of `children`.
function walkBookmarks(children, folderId, folderName, onItem, onFolder) {
  if (!Array.isArray(children)) return;
  for (const n of children) {
    if (!n || typeof n !== 'object' || !n.id) continue;
    if (typeof n.url === 'string' && n.url && n.url.trim()) {
      onItem({
        id: String(n.id),
        title: (typeof n.title === 'string' && n.title.trim()) ? n.title.trim() : (n.url || '').replace(/^https?:\/\/(www\.)?/, ''),
        url: n.url.trim(),
        folderId: folderId || '',
        folderName: folderName || ''
      });
    } else {
      onFolder({ id: String(n.id), title: (typeof n.title === 'string' && n.title.trim()) ? n.title.trim() : '' });
      walkBookmarks(n.children, String(n.id), (typeof n.title === 'string' ? n.title : ''), onItem, onFolder);
    }
  }
}

// Flatten a chrome.bookmarks.getOrCreateRoot result to display items.
function normalizeBookmarkTree(tree) {
  const items = [];
  const folders = [];
  if (tree && Array.isArray(tree.children)) {
    walkBookmarks(tree.children, '', '', (it) => items.push(it), (f) => folders.push(f));
  }
  return { items, folders };
}

// Filter options: a leading '' entry ("all", labelled by the UI via i18n)
// plus one entry per browser bookmark folder. Titles come from the browser,
// never from the extension.
function bookmarkFilterFolders(folders) {
  const list = [{ id: '', title: '' }];
  (folders || []).forEach((f) => { if (f && f.id) list.push({ id: f.id, title: f.title || f.id }); });
  return list;
}

// Filter a normalized item list by folder id ('' = all).
function bookmarkItemsFiltered(items, folderId) {
  const list = Array.isArray(items) ? items : [];
  if (!folderId) return list.slice();
  return list.filter((it) => it && it.folderId === folderId);
}

// Decide what the bookmarks section renders for a given permission/visibility
// tree state — pure so the enabled/disabled/empty paths are unit-testable.
//   returns {mode: 'hidden'|'prompt'|'empty'|'grid', items}
function bookmarkViewState(opts) {
  const o = opts || {};
  if (o.show !== true) return { mode: 'hidden', items: [] };
  if (o.perm !== true) return { mode: 'prompt', items: [] };
  const list = Array.isArray(o.items) ? o.items : [];
  if (!list.length) return { mode: 'empty', items: [] };
  return { mode: 'grid', items: list };
}
