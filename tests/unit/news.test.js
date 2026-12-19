// Unit tests for js/news.js: link resolution, read-time, filtering,
// unread counting, feed names, and the permission scope constant.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const N = loadScript('js/news.js', ['NEWS_ORIGINS', 'newsFeedName', 'countNewsUnread', 'resolveNewsLink', 'newsReadMins', 'filterNewsItems', 'newsFeedOrigin', 'newsFeedOrigins', 'newsOriginToRelease']);
const { NEWS_ORIGINS, newsFeedName, countNewsUnread, resolveNewsLink, newsReadMins, filterNewsItems, newsFeedOrigin, newsFeedOrigins, newsOriginToRelease } = N;

test('news: NEWS_ORIGINS is the exact optional host-permission scope', () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(NEWS_ORIGINS)), ['https://*/*', 'http://*/*']);
});

test('news: a feed asks for its own origin, never every site', () => {
  assert.strictEqual(newsFeedOrigin('https://example.com/rss.xml?x=1'), 'https://example.com/*');
  assert.strictEqual(newsFeedOrigin('http://example.com/rss'), 'http://example.com/*');
  assert.strictEqual(newsFeedOrigin('https://sub.example.com:8443/feed'), 'https://sub.example.com/*', 'match patterns carry no port');
  for (const bad of ['', null, undefined, 'javascript:alert(1)', 'file:///etc/passwd', 'not a url']) {
    assert.strictEqual(newsFeedOrigin(bad), null, 'rejected: ' + String(bad));
  }
});

test('news: feed origins are unique and keep first-seen order', () => {
  const feeds = [
    { url: 'https://b.example/rss' },
    { url: 'https://a.example/rss' },
    { url: 'https://b.example/other' },
    { url: 'javascript:alert(1)' },
    null
  ];
  assert.deepStrictEqual(JSON.parse(JSON.stringify(newsFeedOrigins(feeds))),
    ['https://b.example/*', 'https://a.example/*']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(newsFeedOrigins([]))), []);
});

test('news: an origin is released only when its last feed is removed', () => {
  const remaining = [{ url: 'https://a.example/one' }, { url: 'https://b.example/two' }];
  assert.strictEqual(newsOriginToRelease('https://a.example/old', remaining), null, 'origin still used by another feed');
  assert.strictEqual(newsOriginToRelease('https://c.example/old', remaining), 'https://c.example/*', 'last feed releases the origin');
  assert.strictEqual(newsOriginToRelease('javascript:alert(1)', remaining), null, 'no origin to release');
});

test('news: resolveNewsLink keeps absolute, resolves relative, drops junk', () => {
  assert.strictEqual(resolveNewsLink('https://x.com/a', 'https://f.com/rss'), 'https://x.com/a');
  assert.strictEqual(resolveNewsLink('//x.com/a', 'https://f.com/rss'), 'https://x.com/a', 'protocol-relative resolved against feed scheme');
  assert.strictEqual(resolveNewsLink('/a/b', 'https://f.com/rss'), 'https://f.com/a/b');
  assert.strictEqual(resolveNewsLink('a/b', 'https://f.com/rss'), 'https://f.com/a/b', 'bare relative');
  assert.strictEqual(resolveNewsLink('javascript:alert(1)', 'https://f.com/rss'), '', 'non-http(s) scheme dropped');
  assert.strictEqual(resolveNewsLink('', 'https://f.com/rss'), '', 'empty dropped');
  assert.strictEqual(resolveNewsLink(null, 'https://f.com/rss'), '', 'null dropped');
});

test('news: newsReadMins floor of 1 and 200 words/minute', () => {
  assert.strictEqual(newsReadMins(''), 1);
  assert.strictEqual(newsReadMins(null), 1);
  assert.strictEqual(newsReadMins(new Array(100).fill('w').join(' ')), 1, '~100 words → 1');
  assert.strictEqual(newsReadMins(new Array(200).fill('w').join(' ')), 1, '200 words → 1');
  assert.strictEqual(newsReadMins(new Array(600).fill('w').join(' ')), 3, '~600 words → 3');
  assert.strictEqual(newsReadMins('   \n\t  '), 1, 'whitespace-only → floor');
});

test('news: filterNewsItems matches title or source, case-insensitive, no query copies', () => {
  const items = [{ title: 'OpenAI launches X', source: 'Verge' }, { title: 'Market rally', source: 'BBC' }];
  const all = filterNewsItems(items, '');
  assert.strictEqual(all.length, 2, 'empty query keeps all');
  assert.notStrictEqual(all, items, 'copy, not the same array');
  assert.strictEqual(filterNewsItems(items, 'openai')[0].source, 'Verge', 'title match');
  assert.strictEqual(filterNewsItems(items, 'BBC')[0].title, 'Market rally', 'source match');
  assert.strictEqual(filterNewsItems(items, 'zzz').length, 0, 'no match → empty');
  assert.strictEqual(filterNewsItems(null, 'x').length, 0, 'null items tolerated');
  assert.strictEqual(filterNewsItems([{ title: 'a', source: 'b' }], null).length, 1, 'null query keeps all');
});

test('news: countNewsUnread ignores read links and linkless items', () => {
  const items = [{ link: 'a' }, { link: 'b' }, { link: 'c' }, { title: 'no link' }, null];
  assert.strictEqual(countNewsUnread(items, ['a']), 2, 'read excluded, linkless + null ignored');
  assert.strictEqual(countNewsUnread(items, ['a', 'b', 'c']), 0, 'all read → 0');
  assert.strictEqual(countNewsUnread(items, []), 3, 'nothing read → all linked');
  assert.strictEqual(countNewsUnread(null, null), 0, 'null inputs → 0');
});

test('news: newsFeedName uses configured name, else URL host', () => {
  assert.strictEqual(newsFeedName({ name: 'My Feed', url: 'https://x.com/rss' }), 'My Feed');
  assert.strictEqual(newsFeedName({ url: 'https://feeds.example.com/rss.xml' }), 'feeds.example.com');
  assert.strictEqual(newsFeedName({ url: '' }), '', 'no url → empty');
  assert.strictEqual(newsFeedName({}), '', 'no name, no url → empty');
});
