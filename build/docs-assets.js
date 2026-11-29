// Keeps docs/assets/ (GitHub Pages) in sync with assets/ (extension).
// Pages serves docs/ as the site root, so the site cannot reference
// ../assets/ — the copy is forced by the hosting model, so we generate it
// instead of hand-copying. The current drift (missing OFL.txt) came from
// hand-copying.
//
//   npm run docs:assets          copy assets/ -> docs/assets/
//   npm run docs:assets:check    fail if the two copies differ (runs in npm test/CI)

'use strict';

const fs = require('fs');
const path = require('path');

const R = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');

// Source (extension assets) -> destination (Pages site), by relative path.
const MAPPING = [
  ['assets/fonts/AlbertSans-Regular.ttf', 'docs/assets/fonts/AlbertSans-Regular.ttf'],
  ['assets/fonts/AlbertSans-Medium.ttf', 'docs/assets/fonts/AlbertSans-Medium.ttf'],
  ['assets/fonts/AlbertSans-SemiBold.ttf', 'docs/assets/fonts/AlbertSans-SemiBold.ttf'],
  ['assets/fonts/AlbertSans-Bold.ttf', 'docs/assets/fonts/AlbertSans-Bold.ttf'],
  ['assets/fonts/OFL.txt', 'docs/assets/fonts/OFL.txt'],
  ['assets/gaidrid-logotype.svg', 'docs/assets/gaidrid-logotype.svg'],
  ['assets/gaidrid-logotype-light.svg', 'docs/assets/gaidrid-logotype-light.svg'],
  ['assets/icons/icon128.png', 'docs/assets/icon128.png'],
  ['assets/engines/google.svg', 'docs/assets/google.svg'],
];

let failed = false;
for (const [src, dest] of MAPPING) {
  const s = path.join(R, src);
  const d = path.join(R, dest);
  if (!fs.existsSync(s)) {
    console.log('FAIL missing source ' + src);
    failed = true;
    continue;
  }
  if (check) {
    if (!fs.existsSync(d) || !fs.readFileSync(s).equals(fs.readFileSync(d))) {
      console.log('FAIL drifted ' + dest + ' (run: npm run docs:assets)');
      failed = true;
    }
  } else {
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.copyFileSync(s, d);
    console.log('copied ' + src + ' -> ' + dest);
  }
}

// Any file present in the copy tree but not in the mapping is stale
// (something was copied that the mapping no longer carries).
function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
if (fs.existsSync(path.join(R, 'docs', 'assets'))) {
  const mapped = new Set(MAPPING.map(([, d]) => path.join(R, d)));
  for (const f of walk(path.join(R, 'docs', 'assets'))) {
    if (!mapped.has(f)) {
      console.log('FAIL unmapped file in docs/assets: ' + path.relative(R, f) + ' (add to MAPPING or delete)');
      failed = true;
    }
  }
}

if (failed) process.exit(1);
console.log(check ? 'docs/assets: in sync' : 'docs:assets done');
