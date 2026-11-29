# Contributing to Gaidrid

## Setup

1. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**.
2. **Load unpacked** → select this folder (the repository root).
3. Open a new tab (`Ctrl+T`).
4. Install dev dependencies: `npm install` (needed only for the CSS build + store zip).

## Workflow

- Branch off the default branch. Use a short, descriptive name (`fix/sports-refresh`, `feat/rss-filter`).
- Keep commits small and focused: one logical change per commit.
- One change per pull request. Split unrelated work into separate PRs.
- Do not bump versions. Releases handle that.

## Where things live

- `manifest.json` — MV3: newtab override, side panel + shortcut command, storage + optional topSites/notifications/tabs/bookmarks.
- `newtab.html` — new-tab page (no inline code; scripts reference `js/` files).
- `css/` — tokens, fonts, base, brand layer (built from `build/input.css` via Tailwind).
- `js/` — config, app, i18n dictionary (en/ar), background worker, theme pre-paint.
- `assets/` — icons, engine marks, logotypes, fonts.
- `vendor/` — FontAwesome + Readability (local, no CDN).

No-code customization: `js/config.js` (defaults, cities, engine/icon overrides), `assets/engines/*.svg` (same-name reskin), `css/tokens.css` (brand tokens).

## Before pushing

```sh
node --check js/app.js js/i18n.js js/theme-init.js js/background.js js/config.js
npm run build
```

(`tests/` holds a maintainer-local suite and is gitignored — not required for contributions.)

Then reload the unpacked extension (🔄 on the extension card) and refresh the tab. The CI runs the same checks on every push/PR.

## Pull Requests

- Describe what changed and why. The diff already shows how.
- Link related issues (`Closes #___`, `Refs #___`).
- For UI changes, attach before/after screenshots or a short recording.
- No personal data in screenshots, recordings, or logs.

## Releasing

Releases are cut from `main` only, by the maintainer, after the checks above pass.

1. **Version bump (one commit on `main`)** — set the new version in `package.json`, `package-lock.json`, and `manifest.json`; update the "Current version" line and the "What's new in X.Y.Z" block in `README.md`.
2. **Verify parity** — `package.json`, `manifest.json`, and the README must state the same version, and the working tree must be clean.
3. **Tag** — `vX.Y.Z` (lowercase `v`, no suffixes), on the release commit.
4. **Publish the store package** — `npm run build` produces `dist/gaidrid-X.Y.Z.zip`; upload it to the Chrome Web Store (and other stores).
5. **Release (optional)** — when creating a GitHub release, title it exactly `Gaidrid vX.Y.Z — <theme>` (prefix always present, em dash, theme copied from the "What's new" block in the README — never invented), with notes mirroring that block.

### Release anti-patterns (do not do these)

- **Never rename or delete a published tag.** Tags are referenced by commits, releases, and store listings' version history; if the release *title* is wrong, fix the title only (`gh release edit vX.Y.Z --title "..."`).
- **Never cut a release while the three version sources disagree** — the tag must point at a commit where `package.json`, `manifest.json`, and README all agree.
- **Never omit the `Gaidrid` prefix or the theme** in a release title.

## Bugs and Features

- Bugs: use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md). Include reproduction steps and environment details.
- Features: use the [feature request template](.github/ISSUE_TEMPLATE/feature_request.md). Describe the problem first, then the proposed solution.

## Security

See [SECURITY.md](SECURITY.md). Never report vulnerabilities as public issues.
