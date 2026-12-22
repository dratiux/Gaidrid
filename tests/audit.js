const fs = require('fs');
const R = require('path').resolve(__dirname, '..') + '/';
const h = fs.readFileSync(R + 'newtab.html', 'utf8');
const j = fs.readFileSync(R + 'js/app.js', 'utf8');
const divO = (h.match(/<div/g) || []).length;
const divC = (h.match(/<\/div>/g) || []).length;
const ids = [...h.matchAll(/id="([^"]+)"/g)].map((x) => x[1]);
const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
const refs = [...j.matchAll(/getElementById\('([^']+)'\)/g)].map((x) => x[1]);
const dynamic = ['newsEnableBtn', 'newsRetryBtn'];
const missing = [...new Set(refs)].filter((x) => !ids.includes(x) && !dynamic.includes(x));
// The same ID invariant now covers every shipped JS module, not just app.js.
const allJs = fs.readdirSync(R + 'js').filter((f) => f.endsWith('.js'))
  .map((f) => fs.readFileSync(R + 'js/' + f, 'utf8')).join('\n');
const allRefs = [...allJs.matchAll(/getElementById\('([^']+)'\)/g)].map((x) => x[1]);
const allMissing = [...new Set(allRefs)].filter((x) => !ids.includes(x) && !dynamic.includes(x));
// Arabic is allowed only in the i18n dictionary + the language button;
// anywhere else it fails (untranslated stray string).
const hClean = h.replace(/id="langAr"[^>]*>[^<]*</, 'id="langAr"><');
const jNoDict = ['app.js', 'theme-init.js', 'background.js', 'config.js'].map((f) => {
  try { return fs.readFileSync(R + 'js/' + f, 'utf8'); } catch (e) { return ''; }
}).join('\n');
const ar = (hClean.match(/[\u0600-\u06FF]/g) || []).length;
const arJs = (jNoDict.match(/[\u0600-\u06FF]/g) || []).length;
const games = /opentdb|lichess|quiz|chess|openGames|gamesModal/.test(h + j);
const sport = (j.match(/SPORTS_LEAGUES/g) || []).length;
// Copy drift guard: internal jargon + retired terms must never return
const banned = ['TODO', 'FIXME', 'HACK:', 'Add App', 'Application Shortcut', 'About Extension', 'Search by Voice', 'Mark all as read', 'extraction phase', 'P0-2', 'P0-3', 'Phase 2 switches'];
const foundBanned = banned.filter((b) => (h + j).includes(b));
// Duplicate weather-location 'input' listener guard: this element used to
// register the handler twice (double debounce, double suggestions calls).
const wxInputs = (j.match(/weatherLocationInput\.addEventListener\('input'/g) || []).length;
// Modal coverage: every window that gaidridOutsideClose closes on outside
// click must also count as "open" in gaidridModalOpen(), or global shortcuts
// ('/', Ctrl+K, 1-8) fire while that window covers the page (e.g. sports).
const ocB = (j.match(/\(function gaidridOutsideClose\(\) \{([\s\S]*?)\}\)\(\);/) || [])[1] || '';
const mgB = (j.match(/function gaidridModalOpen\(\) \{([\s\S]*?)\n\}/) || [])[1] || '';
// Pairs list uses ['id', closeFn] rows; the modal-open list uses an ids array.
const ocIds = [...ocB.matchAll(/^\s*\['([\w]+)'/gm)].map((x) => x[1]);
const mgIds = [...(mgB.match(/const ids = (\[[^\]]*\])/) || [])[1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
const missingModals = ocIds.filter((id) => mgIds.indexOf(id) === -1);

console.log('div', divO, divC, divO === divC ? 'ok' : 'MISMATCH');
console.log('ids', ids.length, 'dup', JSON.stringify(dup));
console.log('missing JS->HTML ids', JSON.stringify(missing));
console.log('missing JS->HTML ids (all modules)', JSON.stringify(allMissing));
console.log('arabic html/js', ar, arJs);
console.log('games refs', games ? 'PRESENT' : 'clean');
console.log('SPORTS_LEAGUES defs', sport);
console.log('banned copy', foundBanned.length ? JSON.stringify(foundBanned) : 'clean');
console.log('weather input listeners', wxInputs, wxInputs === 1 ? 'ok' : 'DUP');
console.log('outside-close modals in gaidridModalOpen', missingModals.length ? 'MISSING ' + JSON.stringify(missingModals) : 'covered');
if (divO !== divC || dup.length || missing.length || allMissing.length || ar || arJs || games || foundBanned.length || wxInputs !== 1 || missingModals.length) process.exitCode = 1;
