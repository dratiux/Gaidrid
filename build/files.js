// Single source of truth for what the store zip ships.
// Consumed by build/pack.js (inventory + required entries) and by
// tests/validate-local.js (every listed file must exist, so the inventory
// cannot drift from the tree). Do not hardcode this list elsewhere — rename
// or extend it here and the pack + validation follow automatically.

'use strict';

// Root files that ship. Every other entry at the repo root is excluded from
// the zip by pack.js (derived at pack time, so new dev files never leak).
const SHIP_ROOT = [
  'manifest.json',
  'newtab.html',
  'sidepanel.html',
  'offline-game.html',
  'PRIVACY.md',
  'LICENSE',
  'NOTICE',
];

// Directories that ship wholesale.
const SHIP_DIRS = ['js', 'css', 'assets', 'vendor', 'dino-scripts'];

// Minimum viable extension: the zip must contain these entries or the pack
// fails. Add an entry whenever a file becomes load-bearing for the store.
const REQUIRED = [
  'manifest.json',
  'newtab.html',
  'sidepanel.html',
  'js/app.js',
  'js/background.js',
  'PRIVACY.md',
  'LICENSE',
  'NOTICE',
  'offline-game.html',
  'dino-scripts/s8.js',
  'css/app.css',
  'css/sidepanel.css',
];

module.exports = { SHIP_ROOT, SHIP_DIRS, REQUIRED };
