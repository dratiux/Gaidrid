// js/onboarding.js — pure installation-local onboarding state decisions.
// Loaded before app.js. chrome.storage.local is the single source of truth;
// localStorage is only a deterministic fallback for non-extension/test
// contexts. This module never touches storage, chrome or the DOM.

const ONBOARD_KEY = 'gaidrid-onboard-v1';
const ONBOARD_VERSION = 1;
const ONBOARD_STEPS = Object.freeze(['welcome', 'preferences', 'discovery', 'permissions', 'complete']);

function onboardValidStep(step) { return ONBOARD_STEPS.indexOf(step) !== -1; }

function isOnboardState(s) {
  return !!s && typeof s === 'object' && !Array.isArray(s) && typeof s.completed === 'boolean';
}

// Unknown/corrupt step values degrade to the first or final step; the version
// is normalised so a future schema can migrate explicitly instead of guessing.
function normalizeOnboardState(s) {
  if (!isOnboardState(s)) return null;
  const step = onboardValidStep(s.step) ? s.step : (s.completed ? 'complete' : 'welcome');
  return { completed: !!s.completed, step: step, version: ONBOARD_VERSION };
}

function freshOnboardState() { return { completed: false, step: 'welcome', version: ONBOARD_VERSION }; }
function completedOnboardState() { return { completed: true, step: 'complete', version: ONBOARD_VERSION }; }

// Deterministic precedence:
//   valid local  -> always wins (an incomplete local state beats prefs)
//   valid fallback only -> migrate it to local once, then drop the fallback
//   neither valid -> no state (caller decides via onboardInit)
function resolveOnboardState(localState, fallbackState) {
  const localOk = isOnboardState(localState);
  const fbOk = isOnboardState(fallbackState);
  if (localOk) {
    return { state: normalizeOnboardState(localState), writeLocal: false, dropFallback: fbOk };
  }
  if (fbOk) {
    return { state: normalizeOnboardState(fallbackState), writeLocal: true, dropFallback: true };
  }
  return { state: null, writeLocal: false, dropFallback: false };
}

// The startup decision. `localState` is the chrome.storage.local value after
// fallback resolution. A valid incomplete state is authoritative even when
// portable preferences exist (the 5-second autosave race).
// Returns { state, write, show }.
function onboardInit(localState, portablePrefsExists) {
  if (isOnboardState(localState)) {
    const s = normalizeOnboardState(localState);
    return { state: s, write: false, show: !s.completed };
  }
  if (portablePrefsExists) {
    // Existing user with no installation state: never show onboarding.
    return { state: completedOnboardState(), write: true, show: false };
  }
  // Genuinely new installation: write incomplete state BEFORE any prefs save.
  return { state: freshOnboardState(), write: true, show: true };
}

// Pure step transitions for the later UI phase (no side effects).
function onboardWithStep(state, step) {
  const s = normalizeOnboardState(state);
  if (!s || !onboardValidStep(step)) return s;
  return {
    completed: step === 'complete' ? true : s.completed,
    step: step,
    version: ONBOARD_VERSION
  };
}
