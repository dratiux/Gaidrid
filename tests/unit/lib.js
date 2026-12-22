// Shared loader for unit tests: runs plain browser scripts in an isolated
// VM context (no chrome, no DOM) and exposes their top-level bindings.
// Top-level function/var land on the context object; top-level const/let
// live in the context's lexical environment, so they are captured via a
// follow-up evaluation in the same context.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = path.resolve(__dirname, '..', '..') + '/';

function makeContext(name, inject) {
  const ctx = Object.create(null);
  vm.createContext(ctx, { name });
  // A bare VM context only gets ECMAScript builtins — no web globals like
  // URL. Inject constructible stand-ins (regular functions, since VM code
  // uses `new URL(...)`) that delegate to the host implementations.
  function HostURL(u, base) { return new URL(u, base); }
  function HostURLSearchParams(s) { return new URLSearchParams(s); }
  ctx.URL = HostURL;
  ctx.URLSearchParams = HostURLSearchParams;
  // Optional additive globals for modules that need a document-free stand-in
  // (e.g. a worker's `self`). Default is unchanged for every existing caller.
  if (inject && typeof inject === 'object') {
    for (const k of Object.keys(inject)) ctx[k] = inject[k];
  }
  return ctx;
}

function readFiles(files) {
  return files.map((f) => fs.readFileSync(R + f, 'utf8')).join('\n;\n');
}

function collect(ctx, names) {
  if (!names || !names.length) return ctx;
  vm.runInContext('globalThis.__caps = { ' + names.join(', ') + ' }', ctx);
  return Object.assign({ ctx: ctx }, ctx.__caps);
}

// Run one or more scripts (in order, shared context) and capture `names`.
function loadScripts(files, names, inject) {
  const ctx = makeContext(files.join(' + '), inject);
  vm.runInContext(readFiles(files), ctx, { filename: files.join('+') });
  return collect(ctx, names);
}

function loadScript(file, names, inject) {
  return loadScripts([file], names, inject);
}

// Same, with `new Date()` pinned to a fixed minute-of-day for clock logic
// (night windows, auto-night theme flips).
function loadAtScripts(files, minutesSinceMidnight, names, inject) {
  const ctx = makeContext(files.join(' + ') + ' (fixed clock)', inject);
  const fixed = new Date(2026, 0, 1, 0, 0, 0, 0);
  fixed.setMinutes(minutesSinceMidnight);
  function FixedDate() { return fixed; }
  ctx.Date = FixedDate;
  vm.runInContext(readFiles(files), ctx, { filename: files.join('+') });
  return collect(ctx, names);
}

function loadAt(file, minutesSinceMidnight, names) {
  return loadAtScripts([file], minutesSinceMidnight, names);
}

module.exports = { loadScript, loadScripts, loadAt, loadAtScripts };
