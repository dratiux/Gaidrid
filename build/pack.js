const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ext = path.resolve(__dirname, '..');
const dist = path.join(ext, 'dist');
const manifest = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
fs.mkdirSync(dist, { recursive: true });
const zipPath = path.join(dist, `gaidrid-${manifest.version}.zip`);
fs.rmSync(zipPath, { force: true });

// GNU tar ignores `-a` for .zip and writes a TAR archive with a .zip name —
// store validators reject it ("not a valid ZIP"). Windows tar.exe is bsdtar,
// which does write real ZIPs; use bsdtar explicitly everywhere else.
const archiveTool = process.platform === 'win32' ? 'tar' : 'bsdtar';
const excludes = '--exclude=.git --exclude=.github --exclude=.opencode --exclude=dist --exclude=node_modules --exclude=_config.yml --exclude=build --exclude=tailwind.config.cjs --exclude=package.json --exclude=package-lock.json --exclude=tests --exclude=docs';
execSync(`${archiveTool} -a -c -f "${zipPath}" -C "${ext}" ${excludes} .`, { stdio: 'inherit' });

// Fail loudly instead of shipping a mislabeled TAR to the store.
const head = fs.readFileSync(zipPath).subarray(0, 2).toString('ascii');
if (head !== 'PK') {
  throw new Error(`${zipPath} is not a ZIP archive (install bsdtar or build on Windows)`);
}

const raw = execSync(`${archiveTool} -tf "${zipPath}"`).toString().split(/\r?\n/).filter(Boolean);
const entry = raw.map((e) => e.replace(/\\/g, '/').replace(/^\.\//, ''));
const bad = entry.filter((e) => /(^|\/)(dist|\.git|\.github|\.opencode|node_modules|tests|docs)(\/|$)/.test(e) || /package(-lock)?\.json$|tailwind\.config\.cjs$|^_config\.yml$/.test(e));
if (bad.length) throw new Error('zip contains excluded paths: ' + bad.join(', '));
for (const req of ['manifest.json', 'newtab.html', 'sidepanel.html', 'js/app.js', 'js/background.js', 'PRIVACY.md', 'NOTICE', 'offline-game.html', 'dino-scripts/s8.js', 'css/app.css', 'css/sidepanel.css']) {
  if (!entry.includes(req)) throw new Error('zip missing ' + req);
}
const size = Math.round(fs.statSync(zipPath).size / 1024);
console.log(`packed ${zipPath}  (${size} KB, ${entry.length} entries)`);
console.log('CHECK OK');
