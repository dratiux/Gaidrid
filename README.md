<div align="center">

<a href="https://dratiux.github.io/Gaidrid/">
  <img src="gaidrid-logotype-readme.svg" alt="Gaidrid" width="320" height="74" />
</a>

<p>&nbsp;</p>

**Privacy-First MV3 New-Tab Workspace — Multi-Engine Search, Widgets, Sports & RSS News**

[![Validate](https://img.shields.io/github/actions/workflow/status/dratiux/Gaidrid/validate.yml?branch=main&style=flat&logo=githubactions&logoColor=white&label=Validate)](https://github.com/dratiux/Gaidrid/actions/workflows/validate.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1A2332?style=flat&logo=googlechrome&logoColor=white)](./manifest.json)
[![Offline-First](https://img.shields.io/badge/Offline-First-1A2332?style=flat)](./PRIVACY.md)
[![License](https://img.shields.io/badge/License-MIT-1A2332?style=flat)](https://github.com/dratiux/Gaidrid/blob/main/LICENSE)

[Website](https://dratiux.github.io/Gaidrid/) · [Repository](https://github.com/dratiux/Gaidrid) · [Privacy](./PRIVACY.md)

</div>

---

> Privacy-first MV3 new-tab page: multi-engine search, shortcuts, weather, sports, RSS news, and extras — offline-first, no accounts or trackers.

**What's new in 2.6.2:** accessibility and release-quality refinements —
higher-contrast muted text in light mode, accessible names for icon-only
controls, About-window links to the license, notices and privacy policy, a
portable reproducible store ZIP with all rights documents included, and
headless browser smoke tests in CI. No new-tab workflow changes.

**What's new in 2.6.1:** the search bar trimmed one more element. The hairline
between the engine name and the mode tag is gone, along with the tag itself —
"Google · Search" is now just "Google", on every screen size. The mode reel
right of the bar still switches result types.

**What's new in 2.6.0:** the offline page now detects real outages, not just
browser network state — unplug the cable or lose your ISP connection and the
dino game appears. While it runs, only the game and the clock stay: bookmarks,
workspaces, the "Today" dashboard and the tool buttons step aside. The search
bar also settled into one layout across desktop and small screens, with a
hairline between the engine name and the mode tag and the voice button beside
the mode reel. Under the hood the code is split into focused modules and the
store zip ships from a strict allowlist.

**What's new in 2.5.0 — "Open Field":** a ground-up visual redesign of the new
tab. The selected engine's logo stays a large, centered watermark while the
interface is composed around it: a time lockup above an exactly centered
search field, a bounded/fading widget area that never covers search, refined
typography and controls, and distinct desktop, tablet and mobile layouts.
The weather panel, workspace cards and engine/mode reels were redesigned too.

## Features

- **Multi-engine search** — Google, YouTube, Bing, DuckDuckGo, Brave, Yahoo,
  Ecosia with result-type modes (All, News, Maps, Images, Videos), grouped
  live suggestions (quick actions, history, engine matches) with the matched
  text highlighted, and an offline calculator (`12*45` → `540`). Engine
  bangs (`!yt cats`, `!b …`, `!dd …`) run one search on another engine —
  type `!` to see all shortcuts.
- **Clock, date & greeting** — 12/24-hour, seconds toggle, optional name.
- **Live weather** — city or browser geolocation (cached, permission asked
  only on explicit action), °C/°F.
- **Shortcuts drawer** — add, edit, delete, drag-reorder, tile colors, icon
  search (Iconify), custom tile art.
- **Frequently visited** — optional top-sites row (permission requested
  only when enabled).
- **Visual bookmarks** — live tiles from your browser bookmarks (never copied
  into Gaidrid), folder filter groups, letter tiles instead of remote favicons,
  and inline open/rename/delete. Optional `bookmarks` permission, requested
  only when you enable the section. RTL/LTR and both themes supported.
- **Tab workspaces** — save the current web tabs as a named local snapshot and
  restore them later; invalid links are skipped, large restores ask first, and
  rename/delete stay inline. Optional `tabs` permission, requested only when
  you enable the section. Workspace data is local-only (not synced).
- **Daily dashboard** — an opt-in "Today" summary built only from data already
  stored on the device (focus sessions, tasks, news read, saved workspaces);
  it performs no new network requests and is controlled from section
  customization.
- **Sports** — optional scores, live status and standings for 10 leagues
  (UCL, EPL, La Liga, Serie A, Bundesliga, Ligue 1, NBA, NFL, MLB, NHL) from
  ESPN's public endpoints (no key, no account). Day navigation ±7 days,
  multiple favorite teams per league with a quick list inside the Sports
  window, a next-match chip on the home page, a live count badge on the
  toolbar for your favorite teams only, per-sport card styling, and an
  optional 60-second auto-refresh that pauses while the tab is hidden.
- **RSS news** — built-in feeds (Hacker News, BBC, Ars Technica, NPR by
  default) with your own extra feeds (verified on add, auto-named), per-feed
  filter chips, text search, unread dots with mark-all-read and a toolbar
  unread-count badge, lazy-loaded thumbnails, and a Readability-extracted
  reading view with font size, read-time estimate and progress bar.
  Network call only when you open the dock.
- **Extras** — Pomodoro timer, quick notes, daily quote, keyboard shortcuts
  (`/`, `1–8`, arrows, `Enter`, `Esc`), Light/Dark/Auto theme, accent color
  picker, backdrop presets with a watermark toggle and opacity slider, night
  schedule (force dark in a time window), JSON backup, first-run onboarding,
  splash screen, and `prefers-reduced-motion` is respected.
- **Side panel** — open the same workspace in the browser's side panel;
  search and shortcuts there open results in a new tab. Keyboard shortcut
  `Ctrl+Shift+K` (`Cmd+Shift+K` on Mac).
- **Command palette** — `Ctrl+K` searches actions and local history in grouped
  results with match highlighting, plus a web search fallback. Open tabs and
  bookmarks appear as extra groups only after you explicitly enable them in
  Settings; opening the palette never requests a permission and only reads
  browser data when that permission is already granted.
- **Tasks + focus stats** — tiny todo list linked to the focus timer, with
  daily/weekly counts and streaks, all local.
- **Your language, your layout** — English or Arabic interface (RTL),
  reorderable home sections, one-tap templates.
- **Privacy-first** — fully offline bundle (Tailwind, FontAwesome, fonts
  vendored); sync storage with local fallback; no accounts, ads or trackers.
  See [PRIVACY.md](PRIVACY.md).

## Project layout

```
./
├── manifest.json           # MV3: newtab override, side panel, storage + optional permissions
├── newtab.html             # New-tab page (no inline code; fixed script order)
├── sidepanel.html          # iframe of newtab.html?sidepanel=1
├── offline-game.html       # Offline dino-game page
├── js/                     # config, app, i18n (en/ar), theme pre-paint, pure helpers
├── css/                    # tokens, fonts, base, brand layer (+ built Tailwind output)
├── assets/                 # icons, engine marks, logotypes, Albert Sans (+OFL)
├── vendor/                 # FontAwesome + Readability (local, no CDN)
├── dino-scripts/           # Vendored Chromium T-Rex runner (BSD, see NOTICE)
├── build/                  # Store zip (positive ship inventory) + Tailwind input
├── tests/                  # Dev tooling + 237 unit tests (never shipped)
└── docs/                   # GitHub Pages landing site
```

## Install (developer mode)

1. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**.
2. **Load unpacked** → select this folder (the repository root).
3. Open a new tab (`Ctrl+T`).
4. **After every change**: press 🔄 on the extension card, then refresh the tab.

## Customize (no code changes)

- `js/config.js` — default engine/mode/city/theme, extra cities,
  engine overrides, icon overrides.
- `assets/engines/*.svg` — drop same-name files to reskin
  engine marks (square viewBox).
- `css/tokens.css` — brand tokens (`#212832` / `#EEEEEE`).

## Validate

With Node 18+, `npm run validate` runs the full local gate: syntax checks,
manifest/version consistency, logic checks, pure-helper unit tests, a static
HTML/JS/ID audit, and zip packing. `tests/` is local tooling and is not
shipped in the extension bundle.

## Publishing

See [Edge Add-ons publishing](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension).
Build the store `.zip` with `npm run build` (rebuilds CSS + packs a self-checking zip).
Required store assets not in
this repo: promo tile (440×280), screenshots (1280×800 or 640×400),
listing description, and the hosted [`PRIVACY.md`](PRIVACY.md) URL.

---

<p align="center">
  © 2026 <a href="https://github.com/dratiux">dratiux (Abdullah K.)</a> · <a href="LICENSE">MIT License</a> · <a href="NOTICE">Third-party notices</a>
</p>
