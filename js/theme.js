// js/theme.js — theme resolution (pure core).
// Loaded after js/night-window.js and before app.js.
// The DOM side (toggling .dark, theme-swap animation, dino sync) stays in
// applyTheme() in app.js; this file decides *whether it is dark*.

// Decide the dark boolean for the given theme state.
// - 'light' → never dark; 'dark' → always dark.
// - 'auto'  → follows the OS preference; the user's night window
//   (autoNight + autoNightStart/End via nightNow) can force dark.
// - offline: the dino game owns the appearance; dinoMoon === true forces
//   dark, false forces light (the game frame's inverted system).
// media is tri-state: true/false = prefers-color-scheme matches,
// null = window.matchMedia unavailable → conservative dark default
// (exactly what the legacy inline logic did).
// now is the night-window predicate (nightNow).
function resolveThemeDark(mode, autoNight, start, end, offline, dinoMoon, media, now) {
  if (offline && dinoMoon !== null && dinoMoon !== undefined) return dinoMoon;
  if (mode === 'light') return false;
  if (mode === 'dark') return true;
  const sys = media === null ? true : !!media;
  const night = !!(autoNight && typeof now === 'function' && now(start, end));
  return sys || night;
}

// Tab favicon for the resolved page theme. Both SVGs carry identical path
// geometry — only the fill changes (navy for light chrome, soft white for
// dark chrome) — so swapping the href cannot clip or distort the glyph.
// Pure and side-effect free so the mapping is unit-testable.
function faviconForDark(dark) {
  return dark ? 'assets/icons/gaidrid-logo-inverse.svg' : 'assets/icons/gaidrid-logo.svg';
}
