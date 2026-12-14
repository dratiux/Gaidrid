const fs = require('fs');
const path = require('path');
const { SHIP_ROOT, SHIP_DIRS, REQUIRED } = require('./files.js');
const { createZip, readZip } = require('./zip.js');

const ext = path.resolve(__dirname, '..');
const dist = path.join(ext, 'dist');
const manifest = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
fs.mkdirSync(dist, { recursive: true });
const zipPath = path.join(dist, `gaidrid-${manifest.version}.zip`);
fs.rmSync(zipPath, { force: true });

// Ship inventory (positive allowlist, defined in build/files.js). Everything
// NOT under a SHIP_DIR at the repo root, and not in SHIP_ROOT, is excluded.
// This makes the store boundary honest: adding a dev file (agent config,
// notes, review reports) at the repo root can never leak into a zip.

// Walk only the allowed directories so newly added dev files can never leak.
const files = [...SHIP_ROOT];
const dirs = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(path.join(ext, dir), { withFileTypes: true })) {
    const rel = dir + '/' + entry.name;
    if (entry.isDirectory()) { dirs.push(rel + '/'); walk(rel); }
    else if (entry.isFile()) files.push(rel);
  }
};
for (const dir of SHIP_DIRS) { dirs.push(dir + '/'); walk(dir); }
files.sort();
dirs.sort();

// Portable, dependency-free ZIP creation (build/zip.js): identical output on
// Windows, macOS and Linux. bsdtar is no longer required anywhere.
createZip(zipPath, ext, files, dirs);

// Fail loudly instead of shipping a mislabeled TAR to the store.
const head = fs.readFileSync(zipPath).subarray(0, 2).toString('ascii');
if (head !== 'PK') {
  throw new Error(`${zipPath} is not a ZIP archive`);
}

const raw = [...readZip(zipPath).keys()];
// Normalize for comparison with the inventory (which has no "./" prefix).
const entry = raw.map((e) => e.replace(/\\/g, '/').replace(/^\.\//, ''));

// 1. Excluded dirs must not appear at all (defense in depth against bad flags).
const bad = entry.filter((e) => /(^|\/)(dist|\.git|\.github|node_modules|tests|docs|\.opencode|build)(\/|$)/.test(e));
if (bad.length) throw new Error('zip contains excluded paths: ' + bad.join(', '));

// 2. Positive inventory: every real entry must be a SHIP_ROOT file or sit under
//    a SHIP_DIR. ('' is the archive's root dir entry './', always present.)
const notShipped = entry.filter((e) => e !== '' && e !== '.' && !SHIP_ROOT.includes(e) && !e.split('/').some((p, i, arr) => i < arr.length && SHIP_DIRS.includes(p)));
if (notShipped.length) throw new Error('zip contains files outside the ship inventory: ' + notShipped.join(', '));

// 3. Required entries must be present.
for (const req of REQUIRED) {
  if (!entry.includes(req)) throw new Error('zip missing ' + req);
}

// Prune dist/ to the three newest zips so stale local packs don't accumulate
// (the CI artifact references the zip this run just built, never an old one).
const KEEP = 3;
const zips = fs.readdirSync(dist).filter((n) => /^gaidrid-[\w.+-]+\.zip$/.test(n)).sort();
for (const old of zips.slice(0, Math.max(0, zips.length - KEEP + 1))) {
  fs.rmSync(path.join(dist, old));
}

const size = Math.round(fs.statSync(zipPath).size / 1024);
const excluded = [...new Set(fs.readdirSync(ext))].filter((name) => !SHIP_DIRS.includes(name) && !SHIP_ROOT.includes(name));
console.log(`packed ${zipPath}  (${size} KB, ${entry.length} entries; excluded ${excluded.length} root entries)`);
console.log('CHECK OK');
