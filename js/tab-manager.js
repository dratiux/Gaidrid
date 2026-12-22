// js/tab-manager.js — pure business logic for the Smart Tab Manager.
// Loaded after js/workspaces.js: URL validation and workspace sanitization are
// REUSED, never duplicated. No chrome, no DOM, no storage: every browser side
// effect (query, remove) stays in the app.js controller, and every decision is
// testable here.
//
// Tab data is transient. Nothing in this module is written into prefs, backups
// or any other persistent structure — only {title,url} snapshots of explicitly
// saved tabs go into the existing workspace list.

// Conservative normalization for duplicate detection. Fragments do not change
// the fetched resource, so they are dropped; host case and the default port
// are normalized by URL itself; path/query case and query ORDER are preserved
// because a server may treat them as different resources. No tracking-param
// stripping, decoding or other "clever" equivalence is attempted.
function normalizeTabUrl(url) {
  if (typeof validTabUrl !== 'function' || !validTabUrl(url)) return '';
  let u;
  try { u = new URL(String(url).trim()); } catch (e) { return ''; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
  const path = u.pathname && u.pathname !== '/' ? u.pathname : '/';
  return u.protocol + '//' + u.host + path + u.search;
}

function tabSearchHaystack(tab) {
  const t = tab || {};
  return [t.title || '', t.url || '', t.hostname || ''].join('\u0000').toLowerCase();
}

// Sanitize one chrome.tabs.Tab into a stable, display-safe record. Missing
// titles, missing/blocked favicons and non-web URLs degrade to empty values;
// the row can still be shown and closed, but it can never be saved into a
// workspace (workspaces only hold http(s) URLs).
function tabMetadata(raw, index) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const i = Number.isInteger(index) ? index : 0;
  let url = typeof r.url === 'string' ? r.url.trim() : '';
  if (!validTabUrl(url)) url = '';
  let hostname = '';
  if (url) { try { hostname = new URL(url).hostname.toLowerCase(); } catch (e) { hostname = ''; } }
  const id = Number.isFinite(r.id) ? r.id : null;
  const title = typeof r.title === 'string'
    ? r.title.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
  let favicon = typeof r.favIconUrl === 'string' ? r.favIconUrl.trim() : '';
  if (!/^https?:\/\//i.test(favicon) && !/^data:image\//i.test(favicon)) favicon = '';
  const tab = {
    // Tab ids are numbers; the index fallback keeps preview/mock rows distinct.
    key: id !== null ? 'id:' + id : 'idx:' + i + ':' + url,
    id: id,
    title: title,
    url: url,
    hostname: hostname,
    favicon: favicon,
    active: r.active === true,
    eligible: !!url,
    closeable: id !== null,
    duplicateKey: url ? normalizeTabUrl(url) : ''
  };
  tab.haystack = tabSearchHaystack(tab);
  return tab;
}

// Case-insensitive title / URL / hostname search. All tokens must match
// (AND), so multi-word queries narrow results instead of widening them.
// The haystack is computed once per tab at metadata time, which keeps live
// search linear in the number of tabs with no re-parsing per keystroke.
function filterTabs(tabs, query) {
  const list = Array.isArray(tabs) ? tabs : [];
  const q = String(query == null ? '' : query).trim().toLowerCase();
  if (!q) return list.slice();
  const parts = q.split(/\s+/).filter(Boolean);
  return list.filter((t) => {
    const h = t && t.haystack ? t.haystack : tabSearchHaystack(t);
    return parts.every((p) => h.indexOf(p) !== -1);
  });
}

// Duplicate groups use the FULL normalized URL, never the hostname alone.
function duplicateGroups(tabs) {
  const byKey = Object.create(null);
  (Array.isArray(tabs) ? tabs : []).forEach((t) => {
    if (!t || !t.duplicateKey) return;
    if (!byKey[t.duplicateKey]) byKey[t.duplicateKey] = [];
    byKey[t.duplicateKey].push(t.key);
  });
  return Object.keys(byKey)
    .filter((k) => byKey[k].length > 1)
    .sort()
    .map((k) => ({ key: k, ids: byKey[k].slice() }));
}

function duplicateFlags(groups) {
  const flags = Object.create(null);
  (Array.isArray(groups) ? groups : []).forEach((g) => {
    (g && Array.isArray(g.ids) ? g.ids : []).forEach((k) => { flags[k] = true; });
  });
  return flags;
}

// Group the CURRENT (filtered) rows by hostname, preserving row order inside
// each group. Browser-native tab groups are never touched.
function groupTabsByDomain(tabs) {
  const byDomain = Object.create(null);
  (Array.isArray(tabs) ? tabs : []).forEach((t) => {
    const d = (t && t.hostname) || '';
    if (!byDomain[d]) byDomain[d] = [];
    byDomain[d].push(t);
  });
  return Object.keys(byDomain).sort().map((domain) => ({ domain: domain, tabs: byDomain[domain] }));
}

// Selection is keyed by tab identity, never by array index: an external tab
// close/update cannot silently shift the selection onto a different tab.
function reconcileSelection(selected, tabs) {
  const wanted = new Set(Array.isArray(selected) ? selected : []);
  return (Array.isArray(tabs) ? tabs : []).filter((t) => wanted.has(t.key)).map((t) => t.key);
}

function toggleTabSelection(selected, key) {
  const out = (Array.isArray(selected) ? selected : []).slice();
  const i = out.indexOf(key);
  if (i === -1) out.push(key); else out.splice(i, 1);
  return out;
}

function selectTabs(selected, keys) {
  const out = (Array.isArray(selected) ? selected : []).slice();
  (Array.isArray(keys) ? keys : []).forEach((k) => { if (out.indexOf(k) === -1) out.push(k); });
  return out;
}

// One render model for the whole panel: filters, groups, duplicate badges and
// a selection that has already been reconciled against the current tab list.
function tabManagerViewModel(opts) {
  const o = opts || {};
  const all = Array.isArray(o.tabs) ? o.tabs : [];
  const selected = reconcileSelection(o.selected, all);
  const visible = filterTabs(all, o.query);
  const duplicates = duplicateGroups(all);
  return {
    all: all,
    visible: visible,
    selected: selected,
    selectedCount: selected.length,
    total: all.length,
    shown: visible.length,
    hasQuery: !!String(o.query == null ? '' : o.query).trim(),
    groups: o.groupByDomain === true ? groupTabsByDomain(visible) : null,
    duplicates: duplicates,
    duplicateFlags: duplicateFlags(duplicates)
  };
}

// Which state panel the UI shows. Permission is checked BEFORE any tab query:
// 'unknown'/'denied' show the opt-in panel, a failed/missing API shows error.
function tabManagerPanelState(o) {
  const s = o || {};
  if (s.loading) return 'loading';
  if (s.permUnavailable) return 'error';
  if (s.perm !== 'granted') return 'denied';
  if (s.queryOk === false) return 'error';
  if (!s.total) return 'empty';
  if (!s.shown) return 'no-match';
  return 'list';
}

// Build a workspace snapshot using the SAME sanitizer the existing Tab
// Workspaces feature uses. Duplicate URLs inside the selection are kept once;
// non-web / id-less rows are reported as skipped, never silently reinterpreted.
function buildTabWorkspace(name, tabs, selected, opts) {
  const o = opts || {};
  const nm = typeof workspaceName === 'function' ? workspaceName(name) : String(name || '').trim().slice(0, 48);
  const wanted = new Set(Array.isArray(selected) ? selected : []);
  const chosen = (Array.isArray(tabs) ? tabs : []).filter((t) => t && wanted.has(t.key));
  if (!nm || !chosen.length) {
    return { workspace: null, tabs: [], keys: [], skipped: chosen.length, requested: chosen.length };
  }
  const rows = [];
  const keys = [];
  const seen = Object.create(null);
  chosen.forEach((t) => {
    if (t.eligible === false || !validTabUrl(t.url)) return;
    const k = t.duplicateKey || normalizeTabUrl(t.url);
    if (!k || seen[k]) return;
    seen[k] = true;
    rows.push({ title: t.title || t.hostname || t.url, url: t.url });
    keys.push(t.key);
  });
  const now = Number.isFinite(o.now) ? Math.floor(o.now) : Date.now();
  const ws = rows.length
    ? sanitizeWorkspace({ id: String(now), name: nm, tabs: rows, savedAt: now })
    : null;
  return {
    workspace: ws,
    tabs: ws ? ws.tabs : [],
    keys: ws ? keys : [],
    skipped: chosen.length - (ws ? ws.tabs.length : 0),
    requested: chosen.length
  };
}

// Save & Close sequencing: closing is allowed ONLY after a successful save,
// and only for the tabs that were actually saved. A failed/empty save always
// returns an empty close list, so no browser tab can be lost.
function tabCloseDecision(save, keys) {
  const list = Array.isArray(keys) ? keys : [];
  if (!save || save.ok !== true) return { close: [], reason: 'save-failed' };
  const saved = new Set(Array.isArray(save.savedKeys) ? save.savedKeys : []);
  const close = list.filter((k) => saved.has(k));
  return { close: close, reason: close.length ? 'ready' : 'nothing-saved' };
}
