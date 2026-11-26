// Scheduled-night window: true when "now" is inside [start, end). Wraps past
// midnight when start > end. Single source of truth for app.js (autoNight)
// and the unit tests. theme-init.js keeps its own self-contained copy on
// purpose: it is parser-blocking pre-paint code with no external deps.
function nightNow(s, e) {
  if (!s || !e) return false;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const toMin = (x) => { const p = String(x).split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
  const a = toMin(s), b = toMin(e);
  return a <= b ? (cur >= a && cur < b) : (cur >= a || cur < b);
}
