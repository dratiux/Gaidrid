// Installation-local onboarding state: decision table, autosave race, and
// deterministic localStorage fallback migration.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const O = loadScript('js/onboarding.js', [
  'ONBOARD_KEY', 'ONBOARD_VERSION', 'ONBOARD_STEPS', 'isOnboardState',
  'normalizeOnboardState', 'freshOnboardState', 'completedOnboardState',
  'resolveOnboardState', 'onboardInit', 'onboardWithStep'
]);
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
  : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

test('onboarding: key is installation-local and versioned', () => {
  assert.strictEqual(O.ONBOARD_KEY, 'gaidrid-onboard-v1');
  assert.strictEqual(O.ONBOARD_VERSION, 1);
  same([...O.ONBOARD_STEPS],
    ['welcome', 'preferences', 'discovery', 'permissions', 'complete']);
});

test('onboarding: full startup decision table', () => {
  // genuinely new install
  let d = O.onboardInit(null, false);
  same(d.state, { completed: false, step: 'welcome', version: 1 });
  assert.strictEqual(d.write, true);
  assert.strictEqual(d.show, true);
  // legacy existing user: prefs exist, no local state
  d = O.onboardInit(null, true);
  same(d.state, { completed: true, step: 'complete', version: 1 });
  assert.strictEqual(d.write, true);
  assert.strictEqual(d.show, false);
  // valid incomplete state wins even when prefs exist
  d = O.onboardInit({ completed: false, step: 'discovery', version: 1 }, true);
  assert.strictEqual(d.show, true);
  assert.strictEqual(d.write, false);
  assert.strictEqual(d.state.step, 'discovery');
  // saved in-progress step resumes
  d = O.onboardInit({ completed: false, step: 'permissions', version: 1 }, false);
  assert.strictEqual(d.show, true);
  assert.strictEqual(d.state.step, 'permissions');
  // completed never shows
  d = O.onboardInit({ completed: true, step: 'complete', version: 1 }, true);
  assert.strictEqual(d.show, false);
  assert.strictEqual(d.write, false);
  d = O.onboardInit({ completed: true, step: 'complete', version: 1 }, false);
  assert.strictEqual(d.show, false);
});

test('onboarding: exact fresh-install -> autosave -> reload sequence', () => {
  // 1. Fresh start: no onboarding state, no portable prefs. The caller writes
  //    the incomplete state BEFORE persistence is started.
  let local = null;
  let prefs = null;
  let first = O.onboardInit(local, !!prefs);
  assert.strictEqual(first.write, true);
  local = first.state; // write to chrome.storage.local
  assert.strictEqual(local.completed, false);
  // 2. The 5-second autosave now creates portable preferences; onboarding is
  //    still incomplete.
  prefs = { themeMode: 'dark' };
  // 3. Reload: a valid incomplete local state takes precedence over prefs.
  let reloadDecision = O.onboardInit(local, !!prefs);
  assert.strictEqual(reloadDecision.show, true, 'onboarding still shows after reload');
  assert.strictEqual(reloadDecision.write, false, 'no rewrite of an incomplete state');
  assert.strictEqual(reloadDecision.state.step, 'welcome');
  // 4. Advance and complete: completion sticks across further reloads.
  const advanced = O.onboardWithStep(local, 'discovery');
  const afterAdvance = O.onboardInit(advanced, !!prefs);
  assert.strictEqual(afterAdvance.state.step, 'discovery');
  const finished = O.onboardWithStep(advanced, 'complete');
  assert.strictEqual(finished.completed, true);
  assert.strictEqual(O.onboardInit(finished, !!prefs).show, false);
});

test('onboarding: corrupt local state is never trusted', () => {
  for (const bad of [undefined, null, 7, 'done', [], { completed: 'yes' }, { step: 'welcome' }]) {
    assert.strictEqual(O.isOnboardState(bad), false);
    const d = O.onboardInit(bad, true);
    assert.strictEqual(d.show, false, 'legacy existing user');
    assert.strictEqual(d.write, true, 'state is rewritten');
  }
  // A minimal but structurally valid state is trusted and normalized in
  // memory; no rewrite is needed because the stored value is not corrupt.
  const bad2 = O.onboardInit({ completed: false }, false);
  assert.strictEqual(bad2.show, true);
  assert.strictEqual(bad2.write, false);
  assert.strictEqual(bad2.state.step, 'welcome');
});

test('onboarding: normalize unknown step values without losing completion', () => {
  same(O.normalizeOnboardState({ completed: false, step: 'bogus', version: 99 }),
    { completed: false, step: 'welcome', version: 1 });
  same(O.normalizeOnboardState({ completed: true, step: 'bogus' }),
    { completed: true, step: 'complete', version: 1 });
  assert.strictEqual(O.normalizeOnboardState(null), null);
  assert.strictEqual(O.onboardWithStep(null, 'welcome'), null);
  same(O.onboardWithStep({ completed: true, step: 'complete' }, 'bogus'),
    { completed: true, step: 'complete', version: 1 });
});

test('onboarding: chrome.storage.local wins over the localStorage fallback', () => {
  const local = { completed: true, step: 'complete', version: 1 };
  const fallback = { completed: false, step: 'welcome', version: 1 };
  const r = O.resolveOnboardState(local, fallback);
  same(r.state, local);
  assert.strictEqual(r.writeLocal, false);
  assert.strictEqual(r.dropFallback, true, 'stale fallback is deleted once');
});

test('onboarding: valid fallback migrates to local exactly once', () => {
  const fallback = { completed: false, step: 'discovery', version: 1 };
  const r = O.resolveOnboardState(null, fallback);
  same(r.state, fallback);
  assert.strictEqual(r.writeLocal, true);
  assert.strictEqual(r.dropFallback, true);
  // After migration local is valid: no further writes, no fallback to drop.
  const second = O.resolveOnboardState(r.state, null);
  assert.strictEqual(second.writeLocal, false);
  assert.strictEqual(second.dropFallback, false);
});

test('onboarding: no valid source means the caller decides', () => {
  const r = O.resolveOnboardState(null, null);
  assert.strictEqual(r.state, null);
  assert.strictEqual(r.writeLocal, false);
  assert.strictEqual(r.dropFallback, false);
  const corrupt = O.resolveOnboardState({ completed: 'x' }, { step: 'welcome' });
  assert.strictEqual(corrupt.state, null);
  assert.strictEqual(corrupt.writeLocal, false);
});
