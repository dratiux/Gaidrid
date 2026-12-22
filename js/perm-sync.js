// js/perm-sync.js — coordinates optional-permission observations and the
// deprecated 2.3.x `palettePerm` mirror. Pure: no chrome, no DOM, no storage.
// app.js uses this for startup checks, Settings toggles, backup import, and
// backup export, so the same code path is unit-testable without a browser.

function createPermSync(opts) {
  const o = opts || {};
  const legacyFn = typeof o.legacyFn === 'function' ? o.legacyFn
    : (typeof paletteLegacyPerm === 'function' ? paletteLegacyPerm : () => 'unknown');
  const names = ['tabs', 'bookmarks'];
  const checks = { tabs: null, bookmarks: null };
  const gen = { tabs: 0, bookmarks: 0 };

  function observed() { return { tabs: checks.tabs, bookmarks: checks.bookmarks }; }
  function snapshot() { return legacyFn(observed()); }

  // Invalidate every in-flight observation and forget confirmed values. This
  // is called at the start of a full refresh (e.g. after a backup import) so
  // a stale 'granted' can never survive into the next export.
  function reset() {
    checks.tabs = null;
    checks.bookmarks = null;
    gen.tabs++;
    gen.bookmarks++;
    return snapshot();
  }

  // A result is only applied when its generation still matches the newest
  // request for that permission. Older async results are reported as
  // applied:false and cannot overwrite newer state.
  function observe(name, checkFn) {
    if (names.indexOf(name) === -1) {
      return Promise.resolve({ name: name, applied: false, has: null, mirror: snapshot() });
    }
    const g = ++gen[name];
    const apply = (has) => {
      if (g !== gen[name]) return { name: name, applied: false, has: null, mirror: snapshot() };
      checks[name] = has === true;
      return { name: name, applied: true, has: has === true, mirror: snapshot() };
    };
    let out;
    try { out = checkFn(name); }
    catch (e) { return Promise.resolve(apply(false)); }
    if (out && typeof out.then === 'function') return out.then((v) => apply(v), () => apply(false));
    return Promise.resolve(apply(out));
  }

  function refreshAll(checkFn) {
    reset();
    return Promise.all([observe('tabs', checkFn), observe('bookmarks', checkFn)])
      .then(() => snapshot());
  }

  return Object.freeze({ observed: observed, snapshot: snapshot, reset: reset, observe: observe, refreshAll: refreshAll });
}
