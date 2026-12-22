// Extracts the pure helpers (nightNow, BANGS, bang regex) from the REAL source
// files and asserts their behavior. Run: node logic-check.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const R = path.resolve(__dirname, '..') + '/';

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok  ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' — ' + e.message); }
};

// Brace-counted extraction of a top-level function from source text.
function extractFn(src, sig) {
  const start = src.indexOf(sig);
  if (start < 0) throw new Error('not found: ' + sig);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('unbalanced braces for ' + sig);
}

function extractNightNow(file) {
  // app.js delegates to js/night-window.js; theme-init.js keeps its own copy.
  const srcFile = file === 'js/app.js' ? 'js/night-window.js' : file;
  return extractFn(fs.readFileSync(R + srcFile, 'utf8'), 'function nightNow(s, e)');
}

for (const file of ['js/app.js', 'js/theme-init.js']) {
  check('nightNow full-day window: ' + file, () => {
    const nightNow = eval('(' + extractNightNow(file).replace(/^function /, 'function ') + ')');
    assert.strictEqual(nightNow('00:00', '24:00'), true, 'always inside');
  });
  check('nightNow empty window: ' + file, () => {
    const nightNow = eval('(' + extractNightNow(file) + ')');
    assert.strictEqual(nightNow('05:00', '05:00'), false, 'zero-length window is false');
  });
  check('nightNow wrap past midnight: ' + file, () => {
    const nightNow = eval('(' + extractNightNow(file) + ')');
    const h = new Date().getHours();
    assert.strictEqual(nightNow('23:00', '00:00'), h === 23, 'true only during hour 23');
    assert.strictEqual(nightNow('23:00', '01:00'), h === 23 || h === 0, '23:00-01:00 window');
  });
  check('nightNow guards bad input: ' + file, () => {
    const nightNow = eval('(' + extractNightNow(file) + ')');
    assert.strictEqual(nightNow('', ''), false);
    assert.strictEqual(nightNow(null, undefined), false);
  });
}

check('sports per-sport card identity', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const CARD = eval('(' + src.match(/const SPORTS_CARD = (\{[\s\S]*?\n\});/)[1] + ')');
  assert.strictEqual(CARD.soccer.final, 'FT', 'soccer says FT');
  ['basketball', 'football', 'baseball', 'hockey'].forEach((s) => {
    assert.strictEqual(CARD[s].final, 'Final', s + ' says Final');
  });
  assert.strictEqual(CARD.soccer.order, 'home', 'soccer home first');
  assert.strictEqual(CARD.basketball.order, 'away', 'others away first');
});

check('sports status wording + postponed guard', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const fn = extractFn(src, 'function sportsStatusHTML(m)');
  const run = (final, m) => eval('(function(){ const sportsCard = () => ({ final: ' + JSON.stringify(final) + ' }); const escHtml = (s) => String(s); const sportsLocalWhen = () => "WHEN"; return (' + fn + ')(' + JSON.stringify(m) + '); })()');
  assert.strictEqual(run('FT', { state: 'post', detail: 'FT' }), '<span class="text-[11px] font-semibold text-gray-400">FT</span>', 'no FT · FT duplication');
  assert.strictEqual(run('Final', { state: 'post', detail: 'Final/OT' }), '<span class="text-[11px] font-semibold text-gray-400">Final/OT</span>', 'no Final · Final/OT duplication');
  assert.ok(run('Final', { state: 'post', detail: 'Postponed' }).indexOf('Postponed') !== -1, 'postponed keeps its status');
  assert.ok(run('Final', { state: 'post', detail: 'Postponed' }).indexOf('Final ·') === -1, 'postponed has no result prefix');
  assert.ok(run('Final', { state: 'in', detail: 'Q3 4:32' }).indexOf('Q3 4:32') !== -1, 'live detail passes through');
  assert.ok(run('Final', { state: 'pre' }).indexOf('WHEN') !== -1, 'pre uses local time');
});

check('sports table GD mapping (verified ESPN stat name)', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const cells = eval('(' + extractFn(src, 'function sportsRowCells(sm)') + ')');
  assert.strictEqual(cells({ pointdifferential: '+5', wins: '1' }).gd, '+5', 'pointDifferential → GD');
  assert.strictEqual(cells({}).gd, '–', 'missing GD falls back');
  const cols = eval('(' + src.match(/const SPORTS_COLS = (\{[\s\S]*?\n\});/)[1] + ')');
  assert.ok(cols.soccer.some((c) => c[0] === 'GD' && c[1] === 'gd'), 'soccer columns include GD');
});

check('sports table rows carry every column (regression: undefined cells)', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const cols = eval('(' + src.match(/const SPORTS_COLS = (\{[\s\S]*?\n\});/)[1] + ')');
  const keys = Array.from(new Set([].concat(...Object.values(cols).map((cs) => cs.map((c) => c[1])))));
  const ret = (src.match(/return \{ tid: tid \|\| '', name: meta\.name, logo: meta\.logo, ([^}]+)\};/) || [])[1];
  assert.ok(ret, 'table row literal not found');
  keys.forEach((k) => assert.ok(ret.includes(k + ': cells.' + k), 'row literal missing ' + k));
});

check('sports home refresh runs after state restore (regression: badge never shows)', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  // Phase 1 moved the restore body into applyRestoredState(); the invariant is
  // unchanged: restorePrefs() must precede refreshSportsHome() in that block.
  const start = src.indexOf('function applyRestoredState(p)');
  const restore = src.slice(start, src.indexOf('// Onboarding initialization runs BEFORE'));
  assert.ok(restore.includes('restorePrefs(state, sanitizePrefs(p))'), 'restore block not found');
  assert.ok(restore.indexOf('refreshSportsHome()') > restore.indexOf('restorePrefs(state, sanitizePrefs(p))'), 'refresh must run after restore');
});

check('sports favorites migrate to arrays + accept many per league', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const run = (s) => eval('(function(){ let state = ' + JSON.stringify(s) + '; ' + extractFn(src, 'function migrateSportsFavs()') + ' migrateSportsFavs(); return state; })()');
  const out = run({ sportsFav: { ucl: { id: '1', name: 'A', logo: 'x' }, epl: null, nba: [{ id: '2', name: 'B' }, { id: null }, { id: '3', name: 'C', logo: 'y' }], junk: 5 } });
  assert.deepStrictEqual(out.sportsFav.ucl, [{ id: '1', name: 'A', logo: 'x' }], 'single object wraps');
  assert.deepStrictEqual(out.sportsFav.epl, [], 'null empties');
  assert.deepStrictEqual(out.sportsFav.nba, [{ id: '2', name: 'B', logo: '' }, { id: '3', name: 'C', logo: 'y' }], 'array kept, bad entries dropped');
  assert.deepStrictEqual(out.sportsFav.junk, [], 'junk empties');
});

check('sports favorite-only live count + next match', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const live = eval('(' + extractFn(src, 'function favLiveCount(list, favIds)') + ')');
  const next = eval('(' + extractFn(src, 'function nextFavMatch(list, favIds, now)') + ')');
  const now = Date.now();
  const list = [
    { state: 'in', date: new Date(now - 3600000).toISOString(), home: { id: '1', name: 'A' }, away: { id: '2', name: 'B' } },
    { state: 'in', date: new Date(now - 1800000).toISOString(), home: { id: '3', name: 'C' }, away: { id: '4', name: 'D' } },
    { state: 'post', date: new Date(now - 86400000).toISOString(), home: { id: '1', name: 'A' }, away: { id: '5', name: 'E' } },
    { state: 'pre', date: new Date(now + 3600000).toISOString(), home: { id: '1', name: 'A' }, away: { id: '6', name: 'F' } },
    { state: 'pre', date: new Date(now + 86400000).toISOString(), home: { id: '7', name: 'G' }, away: { id: '1', name: 'A' } }
  ];
  assert.strictEqual(live(list, '1'), 1, 'only the favorite live match counts');
  assert.strictEqual(live(list, '3'), 1, 'other favorite counts its own');
  assert.strictEqual(live(list, '9'), 0, 'no favorite → no count');
  assert.strictEqual(live(list, ''), 0, 'empty id → no count');
  assert.strictEqual(live(list, ['1', '3']), 2, 'array of favorites counts all');
  const n = next(list, '1', now);
  assert.ok(n && n.away.name === 'F', 'earliest upcoming favorite match wins');
  assert.strictEqual(next(list, '9', now), null, 'no match → null');
});

check('sports event context (week / round note, never invented)', () => {
  const src = fs.readFileSync(R + 'js/sports.js', 'utf8'); // sports UI split out of app.js
  const fn = extractFn(src, 'function sportsEventContext(ev, comp, sport)');
  const run = (sport, ev, comp) => eval('(function(){ const sportsLeague = () => ({ sport: ' + JSON.stringify(sport) + ' }); const t = (k) => (k === "week_label" ? "Week {n}" : k); return (' + fn + ')(' + JSON.stringify(ev) + ', ' + JSON.stringify(comp) + '); })()');
  assert.strictEqual(run('football', { week: { number: 5 } }, {}), 'Week 5', 'NFL week number');
  assert.strictEqual(run('football', {}, {}), '', 'no week → hidden');
  assert.strictEqual(run('soccer', {}, { notes: [{ headline: 'Semi-final' }] }), 'Semi-final', 'round note');
  assert.strictEqual(run('basketball', { week: { number: 5 } }, {}), '', 'week label is NFL-only');
});

check('BANGS map + parse', () => {
  const src = fs.readFileSync(R + 'js/search.js', 'utf8'); // BANGS lifted to js/search.js
  const BANGS = eval('(' + src.match(/const BANGS = (\{[^}]+\})/)[1] + ')');
  assert.deepStrictEqual(
    { g: BANGS.g, yt: BANGS.yt, b: BANGS.b, dd: BANGS.dd, br: BANGS.br, ya: BANGS.ya, ec: BANGS.ec },
    { g: 'google', yt: 'youtube', b: 'bing', dd: 'duckduckgo', br: 'brave', ya: 'yahoo', ec: 'ecosia' }
  );
  const bm = '!yt cats'.match(/^!(\w+)\s+([\s\S]+)$/);
  assert.ok(bm && BANGS[bm[1]] === 'youtube' && bm[2] === 'cats', 'bang parses');
  assert.ok(BANGS['zz'] === undefined, 'unknown bang ignored');
  assert.ok(!'!yt'.match(/^!(\w+)\s+([\s\S]+)$/), 'bare !yt is not a bang');
  assert.ok(!'hello world'.match(/^!(\w+)\s+([\s\S]+)$/), 'plain query untouched');
});

check('url suggestion rows (visit + search both offered)', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const searchSrc = fs.readFileSync(R + 'js/search.js', 'utf8'); // isUrlLike lifted to js/search.js
  const state = { searchEngine: 'google' };
  const engineConfig = { google: { name: 'Google' } };
  const suggEngineName = () => 'Google';
  const isUrlLike = eval('(' + extractFn(searchSrc, 'function isUrlLike(q)') + ')');
  const urlSuggestionRows = eval('(function(){ const t = (k) => (k === "sugg_search_for" ? " - Search " : k); return (' + extractFn(src, 'function urlSuggestionRows(query)') + '); })()');
  assert.deepStrictEqual(urlSuggestionRows('mysite.com'), ['mysite.com', 'mysite.com - Search Google']);
  assert.deepStrictEqual(urlSuggestionRows('https://x.io/p?q=1'), ['https://x.io/p?q=1', 'https://x.io/p?q=1 - Search Google']);
  assert.deepStrictEqual(urlSuggestionRows('cats'), [], 'non-url gets no extra rows');
  assert.strictEqual(isUrlLike('cats'), false);
  assert.strictEqual(isUrlLike('www.site.com/page'), true);
});

check('news link resolution (absolute kept, relative resolved, junk dropped)', () => {
  const src = fs.readFileSync(R + 'js/news.js', 'utf8'); // news helpers lifted to js/news.js
  const resolve = eval('(' + extractFn(src, 'function resolveNewsLink(link, feedUrl)') + ')');
  assert.strictEqual(resolve('https://x.com/a', 'https://f.com/rss'), 'https://x.com/a');
  assert.strictEqual(resolve('/a/b', 'https://f.com/rss'), 'https://f.com/a/b', 'relative resolved');
  assert.strictEqual(resolve('a/b', 'https://f.com/rss'), 'https://f.com/a/b', 'bare relative resolved');
  assert.strictEqual(resolve('javascript:alert(1)', 'https://f.com/rss'), '', 'scheme dropped');
  assert.strictEqual(resolve('', 'https://f.com/rss'), '', 'empty dropped');
});

check('news read-time estimate', () => {
  const src = fs.readFileSync(R + 'js/news.js', 'utf8'); // news helpers lifted to js/news.js
  const mins = eval('(' + extractFn(src, 'function newsReadMins(text)') + ')');
  assert.strictEqual(mins(''), 1, 'empty → 1 min floor');
  assert.strictEqual(mins(new Array(100).join('word ')), 1, '~100 words → 1');
  assert.strictEqual(mins(new Array(600).join('word ')), 3, '~600 words → 3');
});

check('news text filter (title + source, case-insensitive)', () => {
  const src = fs.readFileSync(R + 'js/news.js', 'utf8'); // news helpers lifted to js/news.js
  const filt = eval('(' + extractFn(src, 'function filterNewsItems(items, q)') + ')');
  const items = [
    { title: 'OpenAI launches X', source: 'Verge' },
    { title: 'Market rally', source: 'BBC' }
  ];
  assert.strictEqual(filt(items, '').length, 2, 'empty query keeps all');
  assert.deepStrictEqual(filt(items, 'openai').map((x) => x.source), ['Verge'], 'title match');
  assert.deepStrictEqual(filt(items, 'bbc').map((x) => x.title), ['Market rally'], 'source match');
  assert.strictEqual(filt(items, 'zzz').length, 0, 'no match → empty');
});

check('news unread count (badge input)', () => {
  const src = fs.readFileSync(R + 'js/news.js', 'utf8'); // news helpers lifted to js/news.js
  const count = eval('(' + extractFn(src, 'function countNewsUnread(items, read)') + ')');
  const items = [{ link: 'a' }, { link: 'b' }, { link: 'c' }, { title: 'no link' }];
  assert.strictEqual(count(items, ['a']), 2, 'read excluded, linkless ignored');
  assert.strictEqual(count(items, ['a', 'b', 'c']), 0, 'all read → 0');
  assert.strictEqual(count(items, []), 3, 'nothing read → all');
  assert.strictEqual(count([], ['a']), 0, 'no items → 0');
});

check('bang cheat-sheet prefix matching', () => {
  const src = fs.readFileSync(R + 'js/search.js', 'utf8'); // BANGS lifted to js/search.js
  const BANGS = eval('(' + src.match(/const BANGS = (\{[^}]+\})/)[1] + ')');
  const keys = (t) => Object.keys(BANGS).filter((k) => k.indexOf(t) === 0);
  assert.deepStrictEqual(keys(''), Object.keys(BANGS), 'bare ! lists all');
  assert.deepStrictEqual(keys('y'), ['yt', 'ya'], 'partial filters');
  assert.deepStrictEqual(keys('yt'), ['yt'], 'full key narrows to one');
  assert.deepStrictEqual(keys('zz'), [], 'unknown → literal search fallback');
});

check('pomo streak + week count', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const pre = extractFn(src, 'function pomoDayStr(d)');
  const streak = eval('(function(){ ' + pre + ' return (' + extractFn(src, 'function pomoStreak(stats, todayStr)') + '); })()');
  const week = eval('(function(){ ' + pre + ' return (' + extractFn(src, 'function pomoWeekCount(stats, todayStr)') + '); })()');
  assert.strictEqual(streak({}, '2026-10-11'), 0, 'no data → 0');
  assert.strictEqual(streak({ '2026-10-11': 2 }, '2026-10-11'), 1, 'today counts');
  assert.strictEqual(streak({ '2026-10-10': 1 }, '2026-10-11'), 1, 'yesterday starts streak');
  assert.strictEqual(streak({ '2026-10-09': 1, '2026-10-10': 2, '2026-10-11': 1 }, '2026-10-11'), 3, 'three in a row');
  assert.strictEqual(streak({ '2026-10-09': 1, '2026-10-11': 1 }, '2026-10-11'), 1, 'gap breaks streak');
  assert.strictEqual(week({ '2026-10-11': 2, '2026-10-05': 3, '2026-10-04': 9 }, '2026-10-11'), 5, 'last 7 days only');
});

check('workspace templates apply cleanly', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const TPL = eval('(' + src.match(/const TEMPLATES = (\{[\s\S]*?\n\});/)[1] + ')');
  ['focus', 'full', 'minimal'].forEach((k) => {
    assert.ok(TPL[k] && TPL[k].themeMode && TPL[k].accent && Array.isArray(TPL[k].sectionOrder), k + ' complete');
  });
  const run = (name, st) => eval('(function(){ let state = ' + JSON.stringify(st) + '; const TEMPLATES = ' + JSON.stringify(TPL) + ';'
    + ' const applyTheme = () => {}; const paintThemeSeg = () => {}; const syncSettingsUI = () => {}; const renderTopSites = () => {};'
    + ' window = {};'
    + extractFn(src, 'function applyTemplate(name)') + ' return { ok: applyTemplate(name), state }; })()');
  const r = run('focus', { themeMode: 'light' });
  assert.strictEqual(r.ok, true, 'known template applies');
  assert.strictEqual(r.state.themeMode, 'dark', 'focus forces dark');
  assert.strictEqual(r.state.showSearch, false, 'focus shows clock only');
  assert.strictEqual(run('full', {}).state.themeMode, 'auto', 'full/minimal follow system');
  assert.strictEqual(run('minimal', {}).state.themeMode, 'auto', 'full/minimal follow system');
  assert.strictEqual(run('nope', {}).ok, false, 'unknown template rejected');
});

check('palette match highlighting (escaped, no double-wrap, no self-mark)', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const run = (label, needle) => eval(`(function(){ const escHtml = (s) => String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); return (${extractFn(src, 'function palHi(label, needle)')})(${JSON.stringify(label)}, ${JSON.stringify(needle)}); })()`);
  assert.strictEqual(run('Open Sports', 'sports'), 'Open <mark>Sports</mark>', 'mid-word match wrapped');
  assert.strictEqual(run('sports', 'sports'), 'sports', 'equal-string guard, no mark');
  assert.strictEqual(run('A & B', '&'), 'A <mark>&amp;</mark> B', 'ampersand escaped inside mark');
  assert.strictEqual(run('<b>x', 'x'), '&lt;b&gt;<mark>x</mark>', 'angle brackets escaped, match safe');
  assert.strictEqual(run('hello', ''), 'hello', 'empty needle → plain');
  assert.strictEqual(run('hello', 'zzz'), 'hello', 'no match untouched');
  assert.strictEqual(run('Café', 'caf'), '<mark>Caf</mark>é', 'case-insensitive from first hit');
});

check('palette group cap trims tail groups first', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const cap = eval('(' + extractFn(src, 'function capPalGroups(groups, cap)') + ')');
  const g = (key, n) => ({ key: key, title: key, rows: new Array(n).fill(0).map((_, i) => ({ kind: key, n: i })) });
  let gs = [g('quick', 3), g('tabs', 5), g('history', 4), g('search', 1)];
  let out = cap(gs, 8);
  let total = out.reduce((a, x) => a + x.rows.length, 0);
  assert.strictEqual(total, 8, 'trimmed to cap');
  assert.deepStrictEqual(out.map((x) => x.key), ['quick', 'tabs'], 'tail groups dropped, head untouched');
  assert.strictEqual(out[0].rows.length, 3, 'head untouched');
  gs = [g('quick', 6), g('tabs', 5), g('search', 1)];
  out = cap(gs, 4);
  total = out.reduce((a, x) => a + x.rows.length, 0);
  assert.strictEqual(total, 4, 'cap under first group size');
  assert.deepStrictEqual(out.map((x) => x.key), ['quick'], 'over-cap middle group removed before slicing head');
});

check('background preset: whitelist resolve + opacity clamp', () => {
  const src = fs.readFileSync(R + 'js/app.js', 'utf8');
  const m = src.match(/const BG_STYLES = (\[[^\]]+\]);/);
  assert.ok(m, 'BG_STYLES whitelist found in app.js');
  const BG = eval('(' + m[1] + ')');
  assert.deepStrictEqual(BG, ['auto', 'plain', 'dots', 'grid', 'rays'], 'whitelist contract');
  const styleFn = extractFn(src, 'function resolveBgStyle(s)');
  const runStyle = (v) => eval('(function(){ const BG_STYLES = ' + JSON.stringify(BG) + '; ' + styleFn + ' return resolveBgStyle(' + JSON.stringify(v) + '); })()');
  ['auto', 'plain', 'dots', 'grid', 'rays'].forEach((s) => assert.strictEqual(runStyle(s), s, s + ' passes through'));
  assert.strictEqual(runStyle('plaid'), 'auto', 'unknown style falls back');
  assert.strictEqual(runStyle(undefined), 'auto', 'missing falls back');
  assert.strictEqual(runStyle(7), 'auto', 'non-string falls back');
  const opFn = extractFn(src, 'function resolveBgOpacity(op)');
  const runOp = (v) => eval('(function(){ ' + opFn + ' return resolveBgOpacity(' + JSON.stringify(v) + '); })()');
  assert.strictEqual(runOp(0.25), 0.25, 'in-range passes through');
  assert.strictEqual(runOp(0), 0, 'zero is allowed');
  assert.strictEqual(runOp(1), 1, 'one is allowed');
  assert.strictEqual(runOp(1.5), 0.08, 'above 1 clamps to default');
  assert.strictEqual(runOp(-0.2), 0.08, 'negative clamps to default');
  assert.strictEqual(runOp('0.5'), 0.08, 'string rejected');
});

check('no local t variables (regression: t() shadowing killed the app)', () => {
  const files = ['js/app.js', 'js/i18n.js'].map((f) => fs.readFileSync(R + f, 'utf8'));
  files.forEach((src, i) => {
    const bad = src.match(/\b(const|let|var)\s+t\s*=/g) || [];
    assert.strictEqual(bad.length, 0, 'local t in file ' + i + ': ' + JSON.stringify(bad));
  });
});

check('version consistency (manifest vs About)', () => {
  const m = JSON.parse(fs.readFileSync(R + 'manifest.json', 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(R + 'package.json', 'utf8'));
  const html = fs.readFileSync(R + 'newtab.html', 'utf8');
  const about = (html.match(/Version (\d+\.\d+\.\d+)/) || [])[1];
  assert.strictEqual(m.version, about, 'manifest ' + m.version + ' != About ' + about);
  assert.strictEqual(m.version, pkg.version, 'manifest ' + m.version + ' != package ' + pkg.version);
});

check('dark-mode navy accent stays legible', () => {
  const css = fs.readFileSync(R + 'css/tokens.css', 'utf8');
  const light = (css.match(/html\[data-accent="navy"\] \{ --accent-rgb: ([^;]+); \}/) || [])[1];
  const dark = (css.match(/html\.dark\[data-accent="navy"\] \{ --accent-rgb: ([^;]+); \}/) || [])[1];
  assert.ok(light, 'light navy accent token missing');
  assert.ok(dark, 'dark navy accent override missing');
  assert.notStrictEqual(dark.trim(), light.trim(), 'dark navy must differ from near-black light navy');
  const lum = dark.trim().split(/\s+/).map(Number).reduce((a, b) => a + b, 0);
  assert.ok(lum > 300, 'dark navy accent too dark for dark surfaces: ' + dark);
});

check('Phase 1: autosave starts only after onboarding initialization', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  assert.ok(app.includes('createSaveGate(persistNow)'), 'save gate wired');
  assert.ok(app.includes('function startPersistence() { saveGate.start(); }'), 'startPersistence exists');
  assert.ok(app.indexOf('createSaveGate(persistNow)') < app.indexOf('function startPersistence()'),
    'gate created before start helper');
  assert.ok(app.indexOf('writeOnboardLocal(decision.state).then') < app.indexOf('startPersistence();'),
    'onboarding write resolves before persistence starts');
  assert.ok(!/setInterval\(\(\) => \{ try \{ persistNow\(\); \}/.test(app),
    'bare 5s autosave must not be registered at module load');
  const init = app.slice(app.indexOf('function finishStartup('), app.indexOf('Promise.all([onboardingStorageLoad()'));
  assert.ok(init.includes('onboardInit(localState, !!sanitizePrefs(prefs))'), 'onboarding decision used');
});

check('Phase 1: onboarding state is installation-local, never portable', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const prefs = fs.readFileSync(R + 'js/prefs.js', 'utf8');
  const backup = fs.readFileSync(R + 'js/backup.js', 'utf8');
  assert.ok(app.includes("chrome.storage.local.set({ [ONBOARD_KEY]: st }"), 'onboarding writes local storage');
  assert.ok(!prefs.includes('gaidrid-onboard-v1'), 'onboarding key absent from portable prefs module');
  assert.ok(backup.includes("'gaidrid-onboard-v1'"), 'backup blocks the onboarding key');
  assert.ok(!/mem\.set\(\{ \[ONBOARD_KEY\]/.test(app), 'onboarding never goes through the prefs adapter');
});

check('Phase 1: Command Center permissions are requested one at a time', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  assert.ok(!/permissions\.request\(\{\s*permissions:\s*\['tabs',\s*'bookmarks'\]/.test(app),
    'no combined request');
  assert.ok(!/permissions\.contains\(\{\s*permissions:\s*\['tabs',\s*'bookmarks'\]/.test(app),
    'no combined contains');
  assert.ok(app.includes('chrome.permissions.request({ permissions: [permission] }'), 'single-permission request');
  assert.ok(app.includes("bindPermToggle('palTabsBtn', 'palTabsCircle', 'tabs')"), 'tabs toggle bound');
  assert.ok(app.includes("bindPermToggle('palBookmarksBtn', 'palBookmarksCircle', 'bookmarks')"), 'bookmarks toggle bound');
  assert.ok(app.includes('palettePermForToggle(name)'), 'single permission resolved by name');
});

check('Phase 1 correction: legacy palettePerm is contains-derived, never an authority', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const palette = fs.readFileSync(R + 'js/palette.js', 'utf8');
  const syncSrc = fs.readFileSync(R + 'js/perm-sync.js', 'utf8');
  const backup = fs.readFileSync(R + 'js/backup.js', 'utf8');
  assert.ok(palette.includes('function paletteLegacyPerm(observed)'), 'pure mirror helper exists');
  assert.ok(syncSrc.includes('function createPermSync(opts)'), 'testable coordinator exists');
  assert.ok(app.includes('const permSync = createPermSync()'), 'app uses the coordinator');
  assert.ok(app.includes('permSync.snapshot()'), 'mirror derived from observations');
  assert.ok(app.includes('chrome.permissions.contains({ permissions: [permission] }, (has)'), 'contains drives state');
  // The old request callback assigned state from `ok`; it must be gone.
  assert.ok(!/palPerms\[name\] = palettePermAfterCheck\(!!ok\)/.test(app), 'request result is not state');
  const sync = app.slice(app.indexOf('function syncLegacyPalettePerm(opts)'), app.indexOf('function repaintPalettePerms()'));
  assert.ok(sync.includes('window.GaidridSave()'), 'corrected mirror is persisted');
  const toggles = app.slice(app.indexOf('const bindPermToggle ='), app.indexOf("bindPermToggle('palTabsBtn'"));
  assert.strictEqual((toggles.match(/refreshPalettePerm\(name\)/g) || []).length, 3,
    'remove, remove-fallback and request paths all re-check');
});

check('Phase 1 final: backup import re-observes; export serializes only the live mirror', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const backup = fs.readFileSync(R + 'js/backup.js', 'utf8');
  const syncSrc = fs.readFileSync(R + 'js/perm-sync.js', 'utf8');
  assert.ok(backup.includes('function backupSafePalettePerm(prefs, mirror)'), 'safe export serializer exists');
  assert.ok(app.includes('function refreshPalettePermsAfterImport(opts)'), 'import hook present');
  const imp = app.slice(app.indexOf('function applyImportedPrefs(data)'), app.indexOf("(function gaidridBackup()"));
  assert.ok(imp.includes('refreshPalettePermsAfterImport({ noSave: true })'), 'import calls the refresh hook with save suppressed');
  const atApply = imp.indexOf('apply: () => {');
  const atSuccess = imp.indexOf('onSuccess: () => {');
  const atPersist = imp.indexOf('persist: () => {');
  assert.ok(atApply > -1 && atSuccess > atApply && atPersist > atSuccess,
    'persistence is queued only after the failure-prone application phase');
  assert.ok(imp.indexOf('fetchLiveWeather') > atSuccess, 'network side effects start only after success');
  const hook = app.slice(app.indexOf('function refreshPalettePermsAfterImport(opts)'), app.indexOf('(function gaidridPalette()'));
  assert.ok(hook.indexOf('permSync.refreshAll(') < hook.indexOf('syncLegacyPalettePerm('),
    'reset/invalidate happens before mirroring');
  assert.ok(hook.includes('noSave: noSave'), 'import-triggered mirror updates do not queue their own save');
  assert.ok(hook.includes('permSync.observed()'), 'runtime state updated from fresh observations');
  const exp = app.slice(app.indexOf('function collectExport()'), app.indexOf('function applyImportedPrefs(data)'));
  assert.ok(exp.includes('permSync.snapshot()'), 'export derives mirror live');
  assert.ok(exp.includes('backupSafePalettePerm('), 'export uses the safe serializer');
  assert.ok(!/prefs:\s*window\.GaidridCollect\(\)/.test(exp), 'export never serializes raw prefs directly');
  assert.ok(syncSrc.includes('if (g !== gen[name])'), 'generation guard blocks stale results');
});

check('Phase 1: bridge whitelist excludes global prefs and feature data ownership', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const src = (app.match(/const bridgeKeys = Object\.freeze\(\[([\s\S]*?)\]\);/) || [])[1];
  assert.ok(src, 'bridgeKeys whitelist found');
  assert.ok(!src.includes("'themeMode'"), 'global theme is not bridge-writable');
  assert.ok(!src.includes("'accent'"), 'global accent is not bridge-writable');
  assert.ok(!src.includes("'onboard'"), 'onboarding state is not bridge-reachable');
  assert.ok(app.includes('window.Gaidrid = createBridge(adapter, bridgeKeys)'), 'bridge installed');
});

check('Phase 2: tab manager uses the pure module and the existing bridge', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const html = fs.readFileSync(R + 'newtab.html', 'utf8');
  const tm = fs.readFileSync(R + 'js/tab-manager.js', 'utf8');
  assert.ok(html.includes('<script src="js/tab-manager.js"></script>'), 'pure module shipped');
  assert.ok(tm.includes('function tabManagerViewModel(opts)'), 'production view model exists');
  assert.ok(app.includes('tabManagerViewModel({ tabs: tabs, selected: selected, query: query'), 'controller uses production view model');
  assert.ok(/tabMetadata\((t|tab), i\)/.test(app), 'browser rows sanitized by production helper');
  assert.ok(app.includes('tabCloseDecision(saved, keys)'), 'close decision comes from production helper');
  assert.ok(app.includes('buildTabWorkspace(name, tabs, selected'), 'workspace snapshot uses production helper');
  assert.ok(app.includes('tabManagerPanelState({'), 'panel state uses production helper');
  // No bridge expansion and no new prefs/storage surface.
  const bridgeSrc = (app.match(/const bridgeKeys = Object\.freeze\(\[([\s\S]*?)\]\);/) || [])[1] || '';
  assert.ok(!/'(tabs|chrome|tabManager|tabQuery)'/.test(bridgeSrc), 'no tab data or chrome handle on the bridge');
  assert.ok(!/'(permTabs|tabManager|tmSelected|tmQuery)'/.test(fs.readFileSync(R + 'js/prefs.js', 'utf8')), 'no new portable prefs keys');
  const controller = app.slice(app.indexOf('(function gaidridTabManager()'), app.indexOf('/* ---- Daily dashboard'));
  assert.ok(!/permissions\.request\(/.test(controller), 'tab manager never requests a permission');
  assert.ok(!/chrome\.tabs\.remove\((?!ids)/.test(controller), 'tabs.remove only receives the resolved id list');
  assert.ok(app.indexOf('tabCloseDecision(saved, keys)') < app.indexOf("decision.reason === 'ready'"), 'decision before closure');
  [['save', 'tmSaveBtn'], ['saveClose', 'tmSaveCloseBtn'], ['closeSel', 'tmCloseSelBtn']].forEach(([field, id]) => {
    assert.ok(controller.includes(field + ": $('" + id + "')"), 'ui.' + field + ' resolves #' + id);
    assert.ok(controller.includes("if (ui." + field + ") ui." + field + ".addEventListener('click'"), 'guarded click handler for ui.' + field);
  });
});

check('Phase 2: exactly one Command Center row and native dock access', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const html = fs.readFileSync(R + 'newtab.html', 'utf8');
  assert.ok(app.includes("run: () => openTabManager()"), 'palette action runs the manager');
  assert.ok(app.includes("addEventListener('click', openTabManager)"), 'dock button opens the manager');
  assert.ok(app.includes("label: t('pal_act_tabs')"), 'single palette action row');
  assert.strictEqual((app.match(/pal_act_tabs/g) || []).length, 1, 'no duplicated palette entries');
  assert.ok(html.includes('id="tabsBtn"'), 'dock access point');
  assert.ok(html.includes('id="tabManagerModal" role="dialog"'), 'native modal pattern');
  assert.ok(app.includes("'tabManagerModal'"), 'modal covered by global shortcut guard / outside close');
});

check('Phase 2: new i18n keys exist in both locales', () => {
  const i18n = fs.readFileSync(R + 'js/i18n.js', 'utf8');
  const keys = ['pal_act_tabs', 'pal_sub_tabs', 'tm_loading', 'tm_error', 'tm_no_match', 'tm_untitled', 'tm_select_first', 'tm_go_settings', 'close'];
  keys.forEach((k) => {
    const n = (i18n.match(new RegExp('\\b' + k + ':', 'g')) || []).length;
    assert.strictEqual(n, 2, k + ' defined once per locale');
  });
});

check('Phase 3: backup version and migration contracts are untouched', () => {
  const app = fs.readFileSync(R + 'js/app.js', 'utf8');
  const backup = fs.readFileSync(R + 'js/backup.js', 'utf8');
  assert.ok(app.includes('app: \'Gaidrid\', kind: \'newtab-backup\', version: 1,'), 'export envelope stays v1');
  assert.ok(app.includes('applyImportedPrefs(data)'), 'live import passes the whole envelope');
  assert.ok(app.includes('backupApplyImport({'), 'import uses the validated boundary');
  assert.ok(app.includes('restore: () => {'), 'import supplies a UI recovery callback');
  assert.ok(!/Object\.assign\(state, prefs, live\)/.test(app), 'unrestricted state merge is gone');
  assert.ok(backup.includes("const BACKUP_VERSION = 2;"), 'schema version unchanged');
  assert.ok(backup.includes("'profilesCustom', 'activeProfile', 'profileSnapshot', 'dashboardWidgets'"),
    'remaining v2 fields keep their registry entries');
});

console.log(failed ? 'FAILED: ' + failed : 'logic-check: ALL OK');
process.exit(failed ? 1 : 0);
