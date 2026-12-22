// js/bridge.js — narrowly scoped API for future feature UI modules.
// Loaded before app.js. app.js supplies the adapter and the exact whitelist;
// this module never touches window, state, chrome, or the DOM so it can be
// unit-tested in isolation. The exposed object is frozen and deliberately has
// no state getter, no raw chrome handle, and no unrestricted mutation path.

// The complete, approved method set. Tests assert this list exactly.
const GAIDRID_BRIDGE_METHODS = Object.freeze([
  'read', 'patch', 'save', 't', 'esc', 'confirm', 'toast', 'modal', 'navTo', 'perm', 'onLayoutChange'
]);

// Defensive copy for prefs-shaped data (arrays + plain objects + primitives).
// Non-plain objects (Date, Map, …) are not part of the prefs schema and are
// returned as-is; the adapter is responsible for serializable values only.
function bridgeCopy(v) {
  if (Array.isArray(v)) return v.map(bridgeCopy);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = bridgeCopy(v[k]);
    }
    return out;
  }
  return v;
}

// adapter: { read(key), patch(obj), save(), t(key), esc(s), confirm(msg, fn),
//            toast(msg), modal(id, open), navTo(url), perm(name) }
// allowedKeys: exact list of state keys a module may read or patch.
function createBridge(adapter, allowedKeys) {
  const a = adapter || {};
  const keys = (Array.isArray(allowedKeys) ? allowedKeys : [])
    .filter((k) => typeof k === 'string' && k)
    .slice();
  const allowed = new Set(keys);
  const listeners = new Set();
  // Regular function: it needs its own `arguments` to forward adapter args.
  function call(name) {
    const fn = a[name];
    if (typeof fn !== 'function') return undefined;
    try { return fn.apply(a, Array.prototype.slice.call(arguments, 1)); }
    catch (e) { return undefined; }
  }

  const api = {
    // One whitelisted key, copied — never the whole state object.
    read(key) {
      if (!allowed.has(key)) return undefined;
      return bridgeCopy(call('read', key));
    },
    // All-or-nothing: a single unknown key aborts the whole patch.
    patch(patch) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
      const out = {};
      for (const k of Object.keys(patch)) {
        if (!allowed.has(k)) return false;
        out[k] = bridgeCopy(patch[k]);
      }
      if (!Object.keys(out).length) return false;
      if (call('patch', out) === false) return false;
      listeners.forEach((fn) => { try { fn(bridgeCopy(out)); } catch (e) {} });
      return true;
    },
    save() { call('save'); },
    t(key, vars) {
      const raw = typeof a.t === 'function' ? String(call('t', key)) : String(key);
      if (!vars || typeof vars !== 'object') return raw;
      return raw.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
    },
    esc(s) { return typeof a.esc === 'function' ? String(call('esc', s)) : String(s); },
    confirm(message, onOk) { call('confirm', message, onOk); },
    toast(message) { call('toast', message); },
    modal(id, open) { call('modal', id, !!open); },
    navTo(url) { call('navTo', url); },
    perm(name) { return call('perm', name); },
    onLayoutChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    }
  };
  return Object.freeze(api);
}
