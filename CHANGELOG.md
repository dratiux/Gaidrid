# Changelog

All notable changes to Gaidrid are recorded here, grouped by feature and fix.
The version in `manifest.json` is the single source of truth; the About sheet
reads it at runtime.

## 0.3.0 — 2026-12-24

### Features

- **Target-aware context menu** — one menu component for the workspace:
  page and text contexts (with clipboard paste/copy), shortcut tiles, window
  headers, task rows, news rows and tab-manager rows. Native browser menus
  are preserved on editable text, selections, links, images and draggable
  content; destructive commands confirm first. Keyboard navigation, viewport
  flipping and RTL mirroring included.
- **Floating windows** — windows cascade instead of stacking dead centre,
  drag/resize keep at least 240px of every header reachable, all open windows
  re-clamp on resize, and a tray (or header switcher on small screens) keeps
  every minimised window one click away.
- **Focus timer** — timestamp-based sessions (15/25/50 minutes) survive
  reloads; `chrome.alarms` finishes a session while the page is closed and
  posts a notification when granted. Start/Pause/Resume, auto-started
  skippable break, active-task credit and session stats on finish, a
  completion chime, and the remaining time in the Tools menu and tray chip.
- **Bottom sheets** — at 1024px and below every window is a bottom sheet
  dismissed by its grabber, a swipe down, or a tap outside; the header
  switcher appears only when more than one window is tracked.

### Fixes

- Window reachability now counts the tray and dock as occluders, so a header
  hidden under the tray is minimised instead of left ungrabbable.
- Tab-manager rows no longer collapse: the custom checkbox style is scoped
  to the input instead of also matching row labels.
- Touch targets: dialog controls, inputs, selects and the chip ladder meet
  44px on coarse pointers; switches keep their track and the whole row is
  the target. One pressed treatment (accent tint 8%) across switches, tabs,
  chips, social links and the close fill, which now matches the button box.
- The settings sticky header compresses to at most 96px below 400px wide.
- Sheet headers start a dismiss drag on touch (`touch-action: none`), a
  snapped-back drag no longer swallows the next tap, and the viewport opts
  into `interactive-widget=resizes-content` for the Android keyboard.
- Body text and labels move from 11px to 12px; 11px remains only for
  uppercase micro-labels, counts, timestamps and decorative icons.
- Bookmarks/tab-workspace permission buttons move onto the 44px ladder step.

## 0.2.0 — 2026-12-14

### Features

- Persistent floating window positions with double-click recenter and tray
  icons; multi-window stacking with raise-on-click.
- Alt+Arrow keyboard reordering for shortcuts.
- 3-day weather forecast in the weather panel.
- Prev/next article navigation in RSS reading mode; word/character counter
  and one-click copy in Quick Notes.
- Language, accent and workspace actions in the `Ctrl+K` command palette.
- Automated CI release and responsive checks.

### Fixes

- Licensing, accessibility, packaging and CI verification remediation.

## 0.1.0 — 2026-12-01

### Features

- Initial public baseline: multi-engine search with reels and live
  suggestions, clock and greeting, live weather, sports scores, RSS news
  with reading view, shortcuts drawer, workspaces, daily dashboard, focus
  timer, tasks, notes, command palette, smart tab manager, side panel,
  English/Arabic (RTL) interface, backdrop presets, and an offline
  dino-game fallback.
