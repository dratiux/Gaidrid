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

```
/                          extension root (= the store zip root, loaded unpacked)
├── manifest.json          MV3: newtab override, side panel + shortcut, storage + optional perms
├── newtab.html            New-tab page (no inline code; fixed <script> order — see Load order below)
├── sidepanel.html         14-line iframe of newtab.html?sidepanel=1
├── offline-game.html      Offline dino-game page (iframe, opened from js/app.js in offline mode)
├── js/                    25 plain scripts (no ES modules, no bundler): config.js first,
│                          helpers (i18n, backup, prefs, …), app.js last (holds state + features)
├── css/                   tokens, fonts, base, brand layer + committed Tailwind output app.css
├── assets/                icons, engine marks, logotypes, Albert Sans fonts (+OFL)
├── vendor/                Font Awesome + Readability (local, no CDN)
├── dino-scripts/          Vendored Chromium T-Rex runner (theme.js is the only Gaidrid file)
├── build/                 pack.js (store zip, positive ship inventory) + Tailwind input
├── tests/                 Git-tracked dev tooling (syntax/validate/logic/audit/smoke + 237
│                          unit tests). Never shipped; CI runs most of it on every push/PR.
└── docs/                  GitHub Pages landing site (docs/assets/ is generated from assets/)
```

No-code customization: `js/config.js` (defaults, cities, engine/icon overrides), `assets/engines/*.svg` (same-name reskin), `css/tokens.css` (brand tokens).

### Load order (do not reorder without reading this)

All `js/` files share the global scope; nothing is a module, so the 24 body
`<script>` tags in `newtab.html` load them in a fixed order:

- `js/config.js` **first** — every consumer reads `GaidridConfig` at script-eval time.
- `js/theme-init.js` (+ `js/night-window.js`) in `<head>` **before** the body — they run at first paint, before the DOM exists.
- `js/app.js` **last** — it holds the shared `state` and the startup sequence; it must see every helper defined.

A misplaced tag is not a load error — it is a silent runtime bug.

### The store zip boundary

`build/pack.js` ships a **positive inventory**: the root files
(`manifest.json`, `newtab.html`, `sidepanel.html`, `offline-game.html`,
`PRIVACY.md`, `LICENSE`, `NOTICE`) plus the `js/ css/ assets/ vendor/ dino-scripts/`
directories — anything else at the repo root is excluded automatically. Every
vendored third-party component must carry a NOTICE entry (validate-local
asserts this for Readability and the Chromium dino game).

ZIP creation and inspection use the dependency-free writer/reader in
`build/zip.js`, so no `bsdtar` / platform-specific `tar` is required on
Windows, macOS or Linux. Archives are byte-for-byte reproducible.

## Before pushing

```sh
npm test        # syntax, shipped-boundary + ZIP checks, logic, 241 unit tests
npm run build   # regenerate css/app.css + rebuild dist/gaidrid-X.Y.Z.zip
git diff --exit-code -- css/app.css   # committed CSS must match a clean rebuild
```

(`tests/` is tracked in git and needs no install for the node suite. The
browser smoke test uses the existing `playwright-core`; set it up once with
`cd tests && npm ci && node node_modules/playwright-core/cli.js install chromium`,
then run `npm run test:browser` from the repo root. The legacy
`tests/responsive-ui.js` check still needs a locally installed Edge/Chromium.)

Then reload the unpacked extension (🔄 on the extension card) and refresh the tab. CI runs the node suite, the CSS drift guard, the build and the headless browser smoke test on every push/PR.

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
