// Runs `node --check` over every JS file the extension ships and the tests
// we maintain. Exit 1 on the first unparseable file. No side effects.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const R = path.resolve(__dirname, '..') + '/';

const dirs = ['js', 'build', 'tests', 'tests/unit'];
const files = [];
for (const d of dirs) {
  const p = R + d;
  if (!fs.existsSync(p)) continue;
  for (const f of fs.readdirSync(p)) if (f.endsWith('.js')) files.push(d + '/' + f);
}

let bad = 0;
for (const rel of files.sort()) {
  try {
    execFileSync(process.execPath, ['--check', R + rel], { stdio: 'pipe' });
  } catch (e) {
    bad++;
    console.log('SYNTAX FAIL ' + rel + '\n' + String(e.stderr || e.message));
  }
}
console.log(bad ? ('syntax: ' + bad + ' file(s) failed') : ('syntax: ' + files.length + ' files ok'));
process.exit(bad ? 1 : 0);
