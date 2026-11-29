// Unit tests for js/search.js: engine × mode URL matrix, bangs, URL-like
// navigation, force-search, empty input, suggestion feeds.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const S = loadScript('js/search.js', ['engineConfig', 'BANGS', 'modesList', 'isUrlLike', 'suggestUrl', 'parseSuggest', 'decideSearch']);
const { engineConfig, BANGS, modesList, isUrlLike, suggestUrl, parseSuggest, decideSearch } = S;

// Values produced in the VM realm have foreign prototypes; JSON-roundtrip
// them so deepStrictEqual compares data, not realms.
const same = (actual, expected, msg) => assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected, msg);

test('search: modesList is the canonical mode order', () => {
  same(modesList, ['all', 'news', 'maps', 'images', 'videos']);
});

test('search: every engine × supported mode builds the exact URL', () => {
  const cases = [
    ['google', 'all', 'https://www.google.com/search?q=cats'],
    ['google', 'news', 'https://www.google.com/search?tbm=nws&q=cats'],
    ['google', 'maps', 'https://www.google.com/maps/search/cats'],
    ['google', 'images', 'https://www.google.com/search?tbm=isch&q=cats'],
    ['google', 'videos', 'https://www.google.com/search?tbm=vid&q=cats'],
    ['youtube', 'all', 'https://www.youtube.com/results?search_query=cats'],
    ['youtube', 'news', 'https://www.youtube.com/results?search_query=cats'], // no news url → base
    ['bing', 'all', 'https://www.bing.com/search?q=cats'],
    ['bing', 'maps', 'https://www.bing.com/maps?q=cats'],
    ['duckduckgo', 'all', 'https://duckduckgo.com/?q=cats'],
    ['duckduckgo', 'images', 'https://duckduckgo.com/?iax=images&ia=images&q=cats'],
    ['duckduckgo', 'news', 'https://duckduckgo.com/?iar=news&ia=news&q=cats'],
    ['brave', 'videos', 'https://search.brave.com/videos?q=cats'],
    ['yahoo', 'all', 'https://search.yahoo.com/search?p=cats'],
    ['yahoo', 'news', 'https://news.search.yahoo.com/search?p=cats'],
    ['yahoo', 'videos', 'https://video.search.yahoo.com/search/video?p=cats'],
    ['yahoo', 'maps', 'https://search.yahoo.com/search?p=cats'], // yahoo has no mapsUrl → base
    ['ecosia', 'images', 'https://www.ecosia.org/images?q=cats']
  ];
  for (const [engine, mode, expected] of cases) {
    const d = decideSearch('cats', engine, mode, false);
    assert.strictEqual(d.type, 'search', engine + '/' + mode);
    assert.strictEqual(d.url, expected, engine + '/' + mode);
    assert.strictEqual(d.query, 'cats');
  }
});

test('search: query is percent-encoded once', () => {
  const d = decideSearch('hello world a&b=c', 'google', 'all', false);
  assert.strictEqual(d.url, 'https://www.google.com/search?q=hello%20world%20a%26b%3Dc');
});

test('search: unknown engine key falls back to google', () => {
  const d = decideSearch('cats', 'no-such-engine', 'all', false);
  assert.strictEqual(d.type, 'search');
  assert.strictEqual(d.url, 'https://www.google.com/search?q=cats');
  const d2 = decideSearch('cats', undefined, 'news', false);
  assert.strictEqual(d2.url, 'https://www.google.com/search?tbm=nws&q=cats');
});

test('search: bangs switch the engine for this search only', () => {
  assert.strictEqual(decideSearch('!yt cats', 'google', 'all', false).url, 'https://www.youtube.com/results?search_query=cats');
  assert.strictEqual(decideSearch('!g cats', 'bing', 'all', false).url, 'https://www.google.com/search?q=cats');
  assert.strictEqual(decideSearch('!dd cats', 'google', 'images', false).url, 'https://duckduckgo.com/?iax=images&ia=images&q=cats', 'mode kept across engine switch');
  assert.strictEqual(decideSearch('!ya cats', 'google', 'news', false).url, 'https://news.search.yahoo.com/search?p=cats');
});

test('search: unknown bang keeps the saved engine (literal query kept)', () => {
  const d = decideSearch('!zz cats', 'bing', 'all', false);
  assert.strictEqual(d.url, 'https://www.bing.com/search?q=!zz%20cats', 'unknown bang → bang text stays in query');
});

test('search: bang + url-like query still navigates', () => {
  const d = decideSearch('!yt watch.youtube.com', 'google', 'all', false);
  assert.strictEqual(d.type, 'nav');
  assert.strictEqual(d.url, 'https://watch.youtube.com');
});

test('search: bare bang or blank bang payload', () => {
  // "!yt" with no query is not a bang (regex needs content) → literal search.
  const bare = decideSearch('!yt', 'google', 'all', false);
  assert.strictEqual(bare.type, 'search');
  assert.strictEqual(bare.url, 'https://www.google.com/search?q=!yt', 'bang char is not percent-encoded');
  // Trailing spaces are trimmed before bang parsing, so "!yt   " is not a bang either.
  assert.strictEqual(decideSearch('!yt   ', 'google', 'all', false).type, 'search');
});

test('search: url-like queries navigate instead of searching', () => {
  const bare = decideSearch('mysite.com', 'google', 'all', false);
  assert.strictEqual(bare.type, 'nav');
  assert.strictEqual(bare.url, 'https://mysite.com');
  const www = decideSearch('www.site.com/page?a=1&b=2', 'google', 'all', false);
  assert.strictEqual(www.type, 'nav');
  assert.strictEqual(www.url, 'https://www.site.com/page?a=1&b=2');
  const absolute = decideSearch('https://x.io/p?q=1', 'google', 'all', false);
  assert.strictEqual(absolute.type, 'nav');
  assert.strictEqual(absolute.url, 'https://x.io/p?q=1', 'existing scheme not re-prefixed');
});

test('search: force-search overrides url-like navigation', () => {
  const d = decideSearch('mysite.com', 'bing', 'all', true);
  assert.strictEqual(d.type, 'search');
  assert.strictEqual(d.url, 'https://www.bing.com/search?q=mysite.com');
});

test('search: empty or whitespace input does nothing', () => {
  assert.strictEqual(decideSearch('', 'google', 'all', false).type, 'empty');
  assert.strictEqual(decideSearch('   ', 'google', 'all', false).type, 'empty');
});

test('search: isUrlLike matches domains and absolute urls', () => {
  assert.strictEqual(isUrlLike('cats'), false);
  assert.strictEqual(isUrlLike('a.b'), true, 'bare dotted word is domain-like');
  assert.strictEqual(isUrlLike('www.site.com'), true);
  assert.strictEqual(isUrlLike('https://x.io'), true);
  assert.strictEqual(isUrlLike('ftp://x.io'), false, 'unhandled scheme is not url-like');
});

test('search: suggestUrl per engine, url-encoded, null for unsupported', () => {
  assert.strictEqual(suggestUrl('google', 'a b'), 'https://suggestqueries.google.com/complete/search?client=chrome&q=a%20b');
  assert.strictEqual(suggestUrl('bing', 'a b'), 'https://api.bing.com/osjson.aspx?query=a%20b');
  assert.strictEqual(suggestUrl('duckduckgo', 'a b'), 'https://duckduckgo.com/ac/?q=a%20b');
  assert.strictEqual(suggestUrl('brave', 'a b'), 'https://search.brave.com/api/suggest?q=a%20b');
  assert.strictEqual(suggestUrl('ecosia', 'a b'), 'https://ac.ecosia.org/autocomplete?q=a%20b&type=list');
  assert.strictEqual(suggestUrl('youtube', 'x'), null);
  assert.strictEqual(suggestUrl('yahoo', 'x'), null);
});

test('search: parseSuggest per feed format, junk tolerated', () => {
  same(parseSuggest('google', ['q', [1, 2, 'a', 'b']]), ['a', 'b']);
  same(parseSuggest('duckduckgo', [{ phrase: 'a' }, { phrase: 'b' }, { x: 1 }, null]), ['a', 'b']);
  same(parseSuggest('brave', { suggestions: ['a', { value: 'b' }, { text: 'c' }, { x: 1 }] }), ['a', 'b', 'c']);
  same(parseSuggest('ecosia', ['weather', ['weather api', 'forecast', 5, null]]), ['weather api', 'forecast']);
  same(parseSuggest('google', 'junk'), []);
  same(parseSuggest('google', null), []);
});

test('search: engines advertise their mode subsets', () => {
  same(engineConfig.youtube.modes, ['all']);
  same(engineConfig.yahoo.modes, ['all', 'news', 'images', 'videos']); // yahoo has no maps
  assert.strictEqual(engineConfig.google.modes, undefined, 'google supports everything → no modes field');
});

test('search: BANGS covers all 7 engines', () => {
  same(BANGS, { g: 'google', yt: 'youtube', b: 'bing', dd: 'duckduckgo', br: 'brave', ya: 'yahoo', ec: 'ecosia' });
});
