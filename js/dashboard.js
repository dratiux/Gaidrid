// js/dashboard.js — pure "Today" summary helpers (P2).
// The dashboard only reads data Gaidrid already keeps locally (tasks, focus
// stats, read-news list, saved workspaces). No chrome API and no fetches.
// `todayStr` is passed in by the caller so results are deterministic and
// unit-testable; this module never reads the clock itself.

// Clamp a persisted count to a non-negative integer.
function dashCount(n) {
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

// Build the "Today" summary from the current state. Defensive against
// corrupt prefs (arrays replaced by strings, stats with junk values, etc.).
// Returns plain numbers only — the UI decides how to label them.
function dashboardSummary(data, todayStr) {
  const d = data || {};
  const tasks = (Array.isArray(d.tasks) ? d.tasks : []).filter((tk) => tk && typeof tk === 'object');
  const stats = (d.pomoStats && typeof d.pomoStats === 'object' && !Array.isArray(d.pomoStats)) ? d.pomoStats : {};
  const day = String(todayStr || '');
  const open = tasks.filter((tk) => tk.done !== true).length;
  const done = tasks.length - open;
  return {
    tasksOpen: open,
    tasksDone: done,
    focusToday: dashCount(stats[day]),
    newsRead: Array.isArray(d.newsRead) ? d.newsRead.length : 0,
    workspaces: Array.isArray(d.workspaces) ? d.workspaces.length : 0
  };
}

// The section is opt-in: absent or non-true means hidden.
function dashboardViewState(show) {
  return { mode: show === true ? 'show' : 'hidden' };
}
