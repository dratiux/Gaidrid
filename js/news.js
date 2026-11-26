// js/news.js — news/RSS pure helpers + the host-origins permission shape.
// Loaded before app.js; app.js keeps the fetch/render/state side and
// calls these as classic-script globals.

/* Optional host permission scope for feed fetching (no new permission —
   this matches what a normal tab can already reach). */
const NEWS_ORIGINS = ['https://*/*', 'http://*/*'];

/* Human name for a feed: its configured name, else the host of its URL. */
function newsFeedName(f) { return f.name || (f.url || '').replace(/^https?:\/\//, '').split('/')[0]; }

/* Unread count — pure, tested in logic-check. */
function countNewsUnread(items, read) {
  const seen = new Set(read || []);
  return (items || []).filter((it) => it && it.link && !seen.has(it.link)).length;
}

/* Resolve a feed item link (absolute or relative) — pure, tested in logic-check. */
function resolveNewsLink(link, feedUrl) {
  const l = String(link || '').trim();
  if (!l) return '';
  try {
    const u = new URL(l, feedUrl);
    return /^https?:/i.test(u.href) ? u.href : '';
  } catch (e) { return ''; }
}

/* Estimated minutes to read a text — pure, tested in logic-check. */
function newsReadMins(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/* Filter visible news by a free-text query — pure, tested in logic-check. */
function filterNewsItems(items, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return (items || []).slice();
  return (items || []).filter((it) => ((it.title || '') + ' ' + (it.source || '')).toLowerCase().indexOf(needle) !== -1);
}
