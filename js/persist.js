// js/persist.js — pure save-readiness gate used by app.js persistence.
// Loaded before app.js. Before start(), every save request is buffered into a
// single pending flag and no write (including the 5s snapshot) happens. This
// guarantees onboarding state can be initialized before a fresh install's
// portable preferences are ever written. Timer injections make it testable.

function createSaveGate(flushFn, opts) {
  const o = opts || {};
  const setT = o.setTimeout || ((fn, ms) => setTimeout(fn, ms));
  const clearT = o.clearTimeout || ((id) => clearTimeout(id));
  const setI = o.setInterval || ((fn, ms) => setInterval(fn, ms));
  const run = () => { try { if (typeof flushFn === 'function') flushFn(); } catch (e) {} };

  let ready = false;
  let timer = null;
  let pending = false;

  function flush() {
    if (timer !== null) { clearT(timer); timer = null; }
    if (!ready) { pending = true; return; }
    run();
  }
  function start() {
    if (ready) return false;
    ready = true;
    setI(flush, 5000);
    if (pending) { pending = false; flush(); }
    return true;
  }
  function queue() {
    if (!ready) { pending = true; return; }
    if (timer !== null) return;
    timer = setT(flush, 400);
  }
  return Object.freeze({
    queue: queue, flush: flush, start: start,
    isReady: () => ready, hasPending: () => pending
  });
}
