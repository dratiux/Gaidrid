// Startup orchestration regression: finishStartup() must call the real
// writeOnboardLocal() before the save gate opens. The production functions are
// extracted verbatim from js/app.js and executed with injected collaborators,
// so a stale function name is caught at runtime rather than by a source-text
// search. Integration level: the real startup block is exercised, while its
// leaf collaborators (UI/persistence/permission hooks) are recording stubs.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadScripts } = require('./lib.js');

const R = path.resolve(__dirname, '..', '..') + '/';
const appSrc = fs.readFileSync(R + 'js/app.js', 'utf8');
// Values produced inside the VM have a different realm prototype; normalize
// them the same way onboarding.test.js does before deep comparison.
const plain = (v) => JSON.parse(JSON.stringify(v));

// Brace-counted extraction of the real app.js functions (same technique as
// backup-import.test.js); the quoted-string handling protects comments and
// the storage-key template literal from being counted as braces.
function extractFn(src, signature) {
  const start = src.indexOf(signature);
  assert.ok(start >= 0, 'missing production function: ' + signature);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (c === '\\') { escaped = true; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced braces: ' + signature);
}

function bootstrapSource() {
  const start = appSrc.indexOf('Promise.all([onboardingStorageLoad()');
  const endMark = 'finishStartup(null, null); });';
  const end = appSrc.indexOf(endMark, start);
  assert.ok(start >= 0 && end >= 0, 'missing production startup bootstrap');
  return appSrc.slice(start, end + endMark.length);
}

const MODULES = loadScripts(['js/onboarding.js', 'js/prefs.js', 'js/persist.js'], [
  'ONBOARD_KEY', 'onboardInit', 'freshOnboardState', 'completedOnboardState',
  'onboardWithStep', 'resolveOnboardState', 'sanitizePrefs', 'PREFS_KEY', 'createSaveGate'
]);

async function runStartup(options) {
  const o = options || {};
  const calls = [];
  const warnings = [];
  const rejections = [];
  const localStore = o.localState ? { [MODULES.ONBOARD_KEY]: o.localState } : {};
  const fallbackStore = Object.create(null);
  if (o.fallbackState) fallbackStore[MODULES.ONBOARD_KEY] = JSON.stringify(o.fallbackState);

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  let failWrites = !!o.failWrites;

  // The real writer must reach chrome.storage.local and its callback must
  // resolve the promise; the marker is recorded immediately before the
  // callback, so "write:resolve" proves the write settled.
  const chrome = {
    runtime: {},
    storage: { local: {
      get(k, cb) { cb({ [k]: localStore[k] }); },
      set(obj, cb) {
        if (failWrites) {
          chrome.runtime.lastError = { message: 'simulated storage failure' };
          calls.push('write:reject');
        } else {
          chrome.runtime.lastError = undefined;
          Object.assign(localStore, obj);
          calls.push('write:commit');
        }
        setTimeout(() => { calls.push('write:resolve'); cb(); }, 0);
      }
    } }
  };
  const localStorage = {
    getItem: (k) => (k in fallbackStore ? fallbackStore[k] : null),
    setItem: (k, v) => { fallbackStore[k] = String(v); },
    removeItem: (k) => { delete fallbackStore[k]; }
  };

  // Real gate from js/persist.js; timer injection keeps it timer-free here.
  let writes = 0;
  const realGate = MODULES.createSaveGate(() => { writes++; }, {
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0
  });
  const saveGate = {
    start() { calls.push('saveGate.start'); return realGate.start(); },
    queue: realGate.queue,
    flush: realGate.flush,
    isReady: () => realGate.isReady(),
    hasPending: () => realGate.hasPending()
  };

  const spy = (name) => () => { calls.push(name); };
  const harness = [
    'let onboardRuntimeState = null;',
    'let startupDone = false;',
    extractFn(appSrc, 'function readOnboardFallback()'),
    extractFn(appSrc, 'function clearOnboardFallback()'),
    extractFn(appSrc, 'function writeOnboardLocal(st, strict)'),
    extractFn(appSrc, 'function onboardingStorageLoad()'),
    extractFn(appSrc, 'function startPersistence()'),
    extractFn(appSrc, 'function finishStartup(localState, prefs)'),
    'let completionPromise = null;',
    extractFn(appSrc, 'function completeOnboarding()'),
    'globalThis.GaidridOnboarding = Object.freeze({ complete: completeOnboarding });',
    bootstrapSource(),
    'globalThis.__probe = { get startupDone() { return startupDone; },',
    '  get onboardRuntimeState() { return onboardRuntimeState; },',
    '  get complete() { return globalThis.GaidridOnboarding.complete; } };'
  ].join('\n');

  const ctx = vm.createContext({
    chrome,
    localStorage,
    console: {
      warn: (...a) => warnings.push(a.map(String).join(' ')),
      log() {}, error() {}
    },
    hasChromeStorage: true,
    ONBOARD_KEY: MODULES.ONBOARD_KEY,
    KEY: MODULES.PREFS_KEY,
    resolveOnboardState: MODULES.resolveOnboardState,
    onboardInit: MODULES.onboardInit,
    freshOnboardState: MODULES.freshOnboardState,
    completedOnboardState: MODULES.completedOnboardState,
    onboardWithStep: MODULES.onboardWithStep,
    sanitizePrefs: MODULES.sanitizePrefs,
    mem: { get: () => Promise.resolve(o.prefs || null) },
    saveGate,
    showOnboarding: spy('showOnboarding'),
    applyRestoredState: spy('applyRestoredState'),
    syncLegacyPalettePerm: spy('syncLegacyPalettePerm'),
    checkPalettePerm: () => { calls.push('checkPalettePerm'); resolveDone(); }
  });

  // A stale name makes the bootstrap .catch re-enter finishStartup and throw
  // again; capture that rejection instead of crashing the test process.
  const onRej = (e) => { rejections.push(String(e)); };
  process.on('unhandledRejection', onRej);
  let result;
  let timer;
  try {
    vm.runInContext(harness, ctx, { filename: 'app.js:startup-regression' });
    result = await Promise.race([
      done.then(() => 'completed'),
      new Promise((r) => { timer = setTimeout(() => r('timeout'), 250); })
    ]);
  } finally {
    clearTimeout(timer);
    process.off('unhandledRejection', onRej);
  }
  return {
    result, calls, warnings, rejections, localStore, writes,
    gateReady: realGate.isReady(), probe: ctx.__probe,
    writeCount: () => calls.filter((c) => c === 'write:commit').length,
    setFailWrites: (v) => { failWrites = !!v; }
  };
}

function assertHealthy(r) {
  assert.strictEqual(r.result, 'completed', 'startup never reached completion');
  assert.deepStrictEqual(r.rejections, [], 'startup entered its failure path');
  assert.ok(!r.warnings.some((w) => /startup init failed|ReferenceError/.test(w)),
    'startup failure warning: ' + r.warnings.join(' | '));
  assert.strictEqual(r.probe.startupDone, true, 'finishStartup did not run to completion');
  assert.strictEqual(r.gateReady, true, 'save gate was never opened');
}

function assertOrder(calls, names) {
  names.forEach((name) => assert.ok(calls.includes(name), 'missing call: ' + name));
  for (let i = 1; i < names.length; i++) {
    assert.ok(calls.indexOf(names[i - 1]) < calls.indexOf(names[i]),
      names[i - 1] + ' must precede ' + names[i]);
  }
}

test('startup: fresh install writes onboarding state before opening the save gate', async () => {
  const r = await runStartup({});
  assertHealthy(r);
  assert.ok(r.calls.includes('write:resolve'), 'writeOnboardLocal() was not invoked');
  assert.deepStrictEqual(plain(r.localStore[MODULES.ONBOARD_KEY]),
    { completed: false, step: 'welcome', version: 1 });
  assertOrder(r.calls, ['write:resolve', 'showOnboarding', 'saveGate.start',
    'applyRestoredState', 'syncLegacyPalettePerm', 'checkPalettePerm']);
  assert.strictEqual(r.calls.filter((c) => c === 'saveGate.start').length, 1,
    'startPersistence must execute exactly once');
  assert.deepStrictEqual(plain(r.probe.onboardRuntimeState),
    { completed: false, step: 'welcome', version: 1 });
  assert.strictEqual(r.writes, 0, 'no portable prefs write without a queued save');
});

test('startup: completed user skips onboarding UI but keeps the same ordering', async () => {
  const completed = { completed: true, step: 'complete', version: 1 };
  const r = await runStartup({ localState: completed, prefs: { themeMode: 'dark' } });
  assertHealthy(r);
  assert.ok(r.calls.includes('write:resolve'), 'writeOnboardLocal() was not invoked');
  assert.ok(!r.calls.includes('showOnboarding'), 'completed user must not see onboarding');
  assert.strictEqual(r.calls.filter((c) => c === 'saveGate.start').length, 1,
    'startPersistence must execute exactly once');
  assertOrder(r.calls, ['write:resolve', 'saveGate.start', 'applyRestoredState',
    'syncLegacyPalettePerm', 'checkPalettePerm']);
  assert.deepStrictEqual(plain(r.localStore[MODULES.ONBOARD_KEY]), completed);
});

const COMPLETED = { completed: true, step: 'complete', version: 1 };

test('completion: persisted state uses the established schema and runtime state follows', async () => {
  const r = await runStartup({});
  const before = r.writeCount();
  const result = await r.probe.complete();
  assert.deepStrictEqual(plain(result), COMPLETED);
  assert.deepStrictEqual(plain(r.localStore[MODULES.ONBOARD_KEY]), COMPLETED);
  assert.deepStrictEqual(plain(r.probe.onboardRuntimeState), COMPLETED);
  assert.strictEqual(r.writeCount(), before + 1, 'completion must write exactly once');
  assert.deepStrictEqual(r.rejections, []);
});

test('completion: repeated calls share one write and never diverge', async () => {
  const r = await runStartup({});
  const before = r.writeCount();
  const results = await Promise.all([r.probe.complete(), r.probe.complete(), r.probe.complete()]);
  results.forEach((v) => assert.deepStrictEqual(plain(v), COMPLETED));
  assert.strictEqual(r.writeCount(), before + 1, 'repeated completion caused duplicate writes');
  assert.deepStrictEqual(plain(r.localStore[MODULES.ONBOARD_KEY]), COMPLETED);
});

test('completion: a failed write rejects, leaves runtime state incomplete, and allows retry', async () => {
  const r = await runStartup({ failWrites: true });
  let rejected = false;
  try { await r.probe.complete(); } catch (e) { rejected = true; }
  assert.strictEqual(rejected, true, 'a failed completion write must reject');
  assert.strictEqual(r.localStore[MODULES.ONBOARD_KEY], undefined, 'failed write must not store completed');
  assert.deepStrictEqual(plain(r.probe.onboardRuntimeState),
    { completed: false, step: 'welcome', version: 1 });
  r.setFailWrites(false);
  const retry = await r.probe.complete();
  assert.deepStrictEqual(plain(retry), COMPLETED);
  assert.deepStrictEqual(plain(r.localStore[MODULES.ONBOARD_KEY]), COMPLETED);
  assert.deepStrictEqual(plain(r.probe.onboardRuntimeState), COMPLETED);
});
