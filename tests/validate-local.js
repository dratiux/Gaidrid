const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '..') + '/';
const m = JSON.parse(fs.readFileSync(R + 'manifest.json', 'utf8'));
const fail = (msg) => { console.log('FAIL ' + msg); process.exitCode = 1; };

if (m.manifest_version !== 3) fail('not MV3');
if (!/^\d+\.\d+\.\d+$/.test(m.version)) fail('bad version ' + m.version);
// One authoritative version across package metadata and the About fallback.
const pkg = JSON.parse(fs.readFileSync(R + 'package.json', 'utf8'));
if (pkg.version !== m.version) fail('package.json ' + pkg.version + ' != manifest ' + m.version);
if (!((m.optional_permissions || []).includes('topSites'))) fail('topSites not optional');
if (!((m.optional_permissions || []).includes('notifications'))) fail('notifications not optional');
if (!((m.optional_permissions || []).includes('tabs'))) fail('tabs not optional');
if (!((m.optional_permissions || []).includes('bookmarks'))) fail('bookmarks not optional');
if (!(m.commands && m.commands['open-side-panel'])) fail('side panel command missing');
if (m.description.length > 132) fail('description too long: ' + m.description.length);
if (!m.description.toLowerCase().includes('sports')) fail('description missing sports');
if (!/^https:\/\//.test(m.homepage_url || '')) fail('homepage_url missing');

const refs = [...JSON.stringify(m).matchAll(/"(assets|css|js|vendor)\/[^"]+"/g)].map((x) => x[0].slice(1, -1));
for (const r of new Set(refs)) if (!fs.existsSync(R + r)) fail('missing ref ' + r);

// Ship inventory (build/files.js) must not drift from the tree: every
// listed root file, directory, and required zip entry must exist.
const inv = require(path.resolve(__dirname, '..', 'build', 'files.js'));
for (const f of [...inv.SHIP_ROOT, ...inv.SHIP_DIRS, ...inv.REQUIRED]) {
  if (!fs.existsSync(R + f)) fail('ship inventory references missing path: ' + f);
}
for (const d of inv.SHIP_DIRS) if (!fs.statSync(R + d).isDirectory()) fail('ship inventory dir is not a directory: ' + d);

const html = fs.readFileSync(R + 'newtab.html', 'utf8');
const aboutV = (html.match(/Version (\d+\.\d+\.\d+)/) || [])[1];
if (aboutV !== m.version) fail('manifest ' + m.version + ' != About ' + aboutV);
const fallbackV = (html.match(/data-ver="([^"]+)"/) || [])[1];
if (fallbackV !== m.version) fail('manifest ' + m.version + ' != About data-ver ' + fallbackV);
// At runtime the About version must come from the installed extension
// manifest, so a stale hardcoded value can never be displayed.
if (!fs.readFileSync(R + 'js/i18n.js', 'utf8').includes('chrome.runtime.getManifest')) {
  fail('About version is not sourced from chrome.runtime.getManifest()');
}
if (/<script[^>]*src="https?:\/\//.test(html)) fail('remote script');
if (/<link[^>]*href="https?:\/\//.test(html)) fail('remote stylesheet');
if (/\son\w+\s*=\s*"/.test(html.replace(/\sdata-\w+\s*=\s*"[^"]*"/g, ''))) console.log('note: inline on* handlers present');
if (!fs.existsSync(R + 'css/app.css')) fail('css/app.css missing (run tailwind build)');
if (/tailwindcss-play|tailwind.config\.js/.test(html)) fail('stale Tailwind Play reference in newtab.html');
if (fs.existsSync(R + 'vendor/tailwindcss-play.js')) fail('vendor/tailwindcss-play.js should be deleted');
// Every *Modal overlay must be a dialog. The weather panel is also a dialog,
// but it is a non-modal popover, so counting all role="dialog" tags would be
// wrong; check the modal tags themselves instead.
const modalTags = html.match(/<div id="\w+Modal"[^>]*>/g) || [];
if (modalTags.some((tag) => !/role="dialog"/.test(tag))) fail('some modals missing role="dialog"');

const priv = fs.readFileSync(R + 'PRIVACY.md', 'utf8');
if (/Draft|ADD YOUR/i.test(priv)) fail('PRIVACY.md still a draft/placeholder');
if (!priv.includes('dratiux.github.io/Gaidrid')) fail('PRIVACY.md missing hosted URL');
if (!priv.includes('notifications')) fail('PRIVACY.md missing notifications permission');

const app = fs.readFileSync(R + 'js/app.js', 'utf8');
const prefs = fs.readFileSync(R + 'js/prefs.js', 'utf8'); // SYNC_KEYS lifted to js/prefs.js
const syncKeys = (prefs.match(/const SYNC_KEYS = \[([\s\S]*?)\];/) || [])[1] || '';
if (!syncKeys) fail('SYNC_KEYS missing in js/prefs.js');
// The localStorage mirror key must equal the stored prefs key (theme-init.js reads it pre-paint).
const pk = (prefs.match(/const PREFS_KEY = '([^']+)'/) || [])[1];
const mk = (prefs.match(/const PREFS_MIRROR_KEY = '([^']+)'/) || [])[1];
if (pk !== 'gaidrid-prefs-v1' || mk !== 'gaidrid-prefs-v1') fail('prefs storage key changed (must stay gaidrid-prefs-v1)');
['newsRead', 'notes', 'sportsDay', 'wallpaper'].forEach((k) => {
  if (syncKeys.includes("'" + k + "'")) fail(k + ' must stay local-only (sync quotas)');
});
['pomoNotify', 'newsFilter', 'lang', 'sectionOrder', 'showClock', 'showSearch', 'showQuote', 'tasks', 'activeTask', 'pomoStats', 'palettePerm'].forEach((k) => {
  if (!syncKeys.includes("'" + k + "'")) fail(k + ' must sync across devices');
});

const notice = fs.existsSync(R + 'NOTICE') ? fs.readFileSync(R + 'NOTICE', 'utf8') : '';
if (!notice) fail('NOTICE missing');
// Rights documents must survive into the distribution zip: the ship
// inventory, the NOTICE attributions, and the actual archive are checked.
if (!inv.SHIP_ROOT.includes('LICENSE')) fail('LICENSE not in SHIP_ROOT (absent from store zip)');
if (!inv.REQUIRED.includes('LICENSE')) fail('LICENSE not in REQUIRED zip entries');
for (const lic of ['vendor/fontawesome/LICENSE.txt', 'vendor/Apache-2.0.txt', 'dino-scripts/LICENSE', 'assets/fonts/OFL.txt']) {
  if (!fs.existsSync(R + lic)) fail('required license text missing: ' + lic);
}
if (!notice.includes('Readability')) fail('NOTICE missing Readability entry');
if (!notice.includes('Arc90')) fail('NOTICE missing Readability Arc90 attribution');
if (!notice.includes('Mozilla')) fail('NOTICE missing Readability Mozilla attribution');
if (!notice.includes('dino-scripts')) fail('NOTICE missing dino-scripts (Chromium) entry');
if (!notice.includes('offline-game.html')) fail('NOTICE missing offline-game.html (Chromium) attribution');
if (!notice.includes('dino.svg')) fail('NOTICE missing assets/dino.svg (Chromium) attribution');
if (!notice.includes('CC BY 4.0')) fail('NOTICE missing Font Awesome CC BY 4.0 attribution');
if (!notice.includes('SIL')) fail('NOTICE missing Font Awesome SIL OFL attribution');

// Build the store zip, then verify the actual archive carries every
// rights document. Both writing and reading use build/zip.js: no bsdtar
// or platform-specific tar is needed on any OS.
const { execFileSync } = require('child_process');
const { readZip } = require(path.resolve(__dirname, '..', 'build', 'zip.js'));
try {
  execFileSync(process.execPath, [R + 'build/pack.js'], { cwd: path.resolve(__dirname, '..'), stdio: 'pipe' });
} catch (e) {
  fail('pack.js failed: ' + (e.stderr ? e.stderr.toString().trim().split('\n').pop() : e.message));
}
const zipPath = R + 'dist/gaidrid-' + m.version + '.zip';
try {
  const zip = readZip(zipPath);
  const zipText = (entry) => String(zip.get(entry));
  for (const req of ['LICENSE', 'NOTICE', 'PRIVACY.md', 'vendor/fontawesome/LICENSE.txt', 'vendor/Apache-2.0.txt', 'dino-scripts/LICENSE', 'assets/fonts/OFL.txt']) {
    if (!zip.has(req)) fail('zip missing ' + req);
  }
  if (zip.has('LICENSE')) {
    const lic = zipText('LICENSE');
    if (!lic.includes('MIT License') || !lic.includes('Permission is hereby granted')) fail('zip LICENSE is not the full MIT text');
  }
  if (zip.has('NOTICE')) {
    const nz = zipText('NOTICE');
    if (!nz.includes('Arc90') || !nz.includes('offline-game.html')) fail('zip NOTICE missing required attributions');
  }
  if (zip.has('vendor/Apache-2.0.txt') && !zipText('vendor/Apache-2.0.txt').includes('Apache License')) fail('zip Apache-2.0 text invalid');
  if (zip.has('dino-scripts/LICENSE') && !zipText('dino-scripts/LICENSE').includes('Redistribution and use in source and binary forms')) fail('zip Chromium BSD text invalid');
  if (zip.has('vendor/fontawesome/LICENSE.txt') && !zipText('vendor/fontawesome/LICENSE.txt').includes('SIL OPEN FONT LICENSE')) fail('zip Font Awesome license text invalid');
} catch (e) {
  if (!process.exitCode) fail('zip inspection failed: ' + e.message);
}

console.log(process.exitCode ? 'validate: FAILED' : `validate: OK v${m.version}, desc ${m.description.length} chars, ${new Set(refs).size} local refs`);
