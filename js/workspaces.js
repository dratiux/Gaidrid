// js/workspaces.js — pure helpers for the Tab Workspaces feature (P2).
// Loaded before app.js. Workspaces are a local-only snapshot of eligible
// tabs ({title, url} pairs — never live tab ids). These helpers sanitize
// the persisted payload and decide restore behavior: only http(s) URLs may
// be reopened, everything else is skipped (reported, never silently lost…
// it was a live tab anyway).
// The chrome.* side (capturing tabs, opening them) stays in app.js.

// Only plain web URLs are reopenable; chrome://, edge://, about:, views,
// data:, file:, javascript: and the like never survive a snapshot.
function validTabUrl(url) {
  let u;
  try { u = new URL(String(url || '')); } catch (e) { return false; }
  return u.protocol === 'http:' || u.protocol === 'https:';
}

// Trim + collapse internal whitespace, cap length. '' when unusable.
function workspaceName(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 48);
}

const WORKSPACE_TAB_CAP = 64;      // hard cap per workspace (restore sanity)
const WORKSPACE_LIST_CAP = 32;     // hard cap on the number of workspaces

// Sanitize one persisted workspace into a clean object, or null.
// Input may be anything (corrupt store / hand-edited backup).
function sanitizeWorkspace(w) {
  if (!w || typeof w !== 'object') return null;
  const name = workspaceName(w.name);
  if (!name) return null;
  const tabsRaw = Array.isArray(w.tabs) ? w.tabs : [];
  const tabs = [];
  const seen = new Set();
  for (const t of tabsRaw) {
    if (!t || typeof t !== 'object' || !validTabUrl(t.url)) continue;
    const url = String(t.url);
    if (seen.has(url)) continue;
    seen.add(url);
    tabs.push({
      title: String(t.title == null ? '' : t.title).replace(/\s+/g, ' ').trim().slice(0, 120),
      url: url
    });
    if (tabs.length >= WORKSPACE_TAB_CAP) break;
  }
  const savedAt = Number.isFinite(w.savedAt) ? Math.floor(w.savedAt) : 0;
  const id = String(w.id == null ? '' : w.id).slice(0, 32);
  return { id: id, name: name, tabs: tabs, savedAt: savedAt };
}

// Sanitize the whole persisted list: drop unparseable entries, de-duplicate
// by name, cap count.
function sanitizeWorkspaceList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const w of list) {
    const s = sanitizeWorkspace(w);
    if (!s || seen.has(s.name.toLowerCase())) continue;
    seen.add(s.name.toLowerCase());
    out.push(s);
    if (out.length >= WORKSPACE_LIST_CAP) break;
  }
  return out;
}

// Split a workspace's tabs into what can be reopened and what must be
// skipped (invalid/unsupported URLs). Pure: the UI shows the skip count.
function workspaceRestorePlan(ws) {
  const valid = [];
  const skipped = [];
  const list = (ws && Array.isArray(ws.tabs)) ? ws.tabs : [];
  for (const t of list) {
    if (t && validTabUrl(t.url)) valid.push({ title: String(t.title || ''), url: String(t.url) });
    else skipped.push(t && typeof t.url === 'string' ? t.url : '');
  }
  return { valid: valid, skipped: skipped };
}

// Restore a workspace with more tabs than this confirms first.
const WORKSPACE_OPEN_CONFIRM_AT = 5;
function restoresNeedConfirm(validCount) {
  return Number(validCount) > WORKSPACE_OPEN_CONFIRM_AT;
}

// What the workspaces section renders for a given state — pure so the
// enabled/disabled/empty/perm paths are unit-testable.
//   returns {mode: 'hidden'|'prompt'|'empty'|'list', workspaces}
function workspaceViewState(opts) {
  const o = opts || {};
  if (o.show !== true) return { mode: 'hidden', workspaces: [] };
  if (o.perm !== true) return { mode: 'prompt', workspaces: [] };
  const list = Array.isArray(o.workspaces) ? o.workspaces : [];
  if (!list.length) return { mode: 'empty', workspaces: [] };
  return { mode: 'list', workspaces: list };
}
