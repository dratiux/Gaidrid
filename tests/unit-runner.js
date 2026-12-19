// Cross-platform unit-test launcher.
// `node --test tests/unit` (a directory) is rejected on Node 22/24, while a
// shell glob is not expanded by cmd.exe on Windows. Enumerate the files here
// and let every Node version run the same explicit list.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dir = path.join(__dirname, 'unit');
const files = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.test.js'))
  .sort()
  .map((f) => path.join(dir, f));

if (!files.length) {
  console.error('unit runner: no *.test.js files in ' + dir);
  process.exit(1);
}

const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
if (result.error) {
  console.error('unit runner:', result.error.message);
  process.exit(1);
}
process.exit(result.status === null ? 1 : result.status);
