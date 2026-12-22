// js/news.js — news/RSS module: the feed helpers + host-permission scope
// (pure, pinned by tests/logic-check.js and tests/unit/news.test.js) and
// the News/RSS UI split out of app.js (structure review, step 7). Loads
// BEFORE app.js, which defines the classic-script global `state`; nothing
// here reads `state` while parsing — handler closures and the
// DOMContentLoaded-deferred initial settings paint are the only state
// touches, and syncSettingsUI() re-paints after the stored-prefs restore.

/* The manifest's declared optional host scope. This is the ceiling only:
   runtime requests are narrowed to the exact origin of each feed. */
const NEWS_ORIGINS = ['https://*/*', 'http://*/*'];

/* Exact host-permission pattern for one feed URL (null for non-http(s)).
   Match patterns carry no port, so only scheme + hostname are used. */
function newsFeedOrigin(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.protocol + '//' + u.hostname + '/*';
  } catch (e) { return null; }
}

/* Unique origins for a list of feeds, in first-seen order. */
function newsFeedOrigins(feeds) {
  const seen = new Set();
  const out = [];
  (feeds || []).forEach((f) => {
    const o = newsFeedOrigin(f && f.url);
    if (o && !seen.has(o)) { seen.add(o); out.push(o); }
  });
  return out;
}

/* Origin to release after a feed is removed: only when no remaining feed
   still uses it. null means the origin stays needed (or never existed). */
function newsOriginToRelease(removedUrl, remainingFeeds) {
  const o = newsFeedOrigin(removedUrl);
  if (!o) return null;
  return newsFeedOrigins(remainingFeeds).indexOf(o) === -1 ? o : null;
}

/* Human name for a feed: its configured name, else the host of its URL. */
function newsFeedName(f) { return f.name || (f.url || '').replace(/^https?:\/\//, '').split('/')[0]; }

/* Unread count — pure, tested in logic-check. */
function countNewsUnread(items, read) {
  const seen = new Set(read || []);
  return (items || []).filter((it) => it && it.link && !seen.has(it.link)).length;
}

/* Resolve a feed item link (absolute or relative) — pure, tested in logic-check. */
function resolveNewsLink(link, feedUrl) {
  const l = String(link || '').trim();
  if (!l) return '';
  try {
    const u = new URL(l, feedUrl);
    return /^https?:/i.test(u.href) ? u.href : '';
  } catch (e) { return ''; }
}

/* Estimated minutes to read a text — pure, tested in logic-check. */
function newsReadMins(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/* Filter visible news by a free-text query — pure, tested in logic-check. */
function filterNewsItems(items, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return (items || []).slice();
  return (items || []).filter((it) => ((it.title || '') + ' ' + (it.source || '')).toLowerCase().indexOf(needle) !== -1);
}

/* ---- News / RSS: optional host permission, feeds, reading mode ---- */
// (The NEWS_ORIGINS permission scope is defined above in this file.)
let newsTimer = null;
let newsCtl = null;
let newsArticleCtl = null;
let newsItems = [];
let newsView = 'list';
let newsArtIdx = -1;
function hasOriginPerm(origin) {
  return new Promise((res) => {
    if (!origin) { res(true); return; }
    if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.contains) { res(true); return; }
    try { chrome.permissions.contains({ origins: [origin] }, (g) => res(!!g)); } catch (e) { res(false); }
  });
}
async function hasNewsPerm(feeds) {
  const origins = newsFeedOrigins(feeds || (typeof state !== 'undefined' ? state.newsFeeds : []));
  for (const o of origins) if (!(await hasOriginPerm(o))) return false;
  return true;
}
function requestNewsPerm(feeds) {
  const origins = newsFeedOrigins(feeds || (typeof state !== 'undefined' ? state.newsFeeds : []));
  return new Promise((res) => {
    if (!origins.length) { res(true); return; }
    if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) { res(true); return; }
    try {
      chrome.permissions.request({ origins }, (g) => {
        const err = chrome.runtime && chrome.runtime.lastError;
        res(!!g && !err);
      });
    } catch (e) { res(false); }
  });
}
function removeOriginPerm(origin) {
  if (!origin) return;
  try {
    if (typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.remove) {
      chrome.permissions.remove({ origins: [origin] }, () => { void (chrome.runtime && chrome.runtime.lastError); });
    }
  } catch (e) {}
}
function releaseNewsPerm(removedUrl) {
  removeOriginPerm(newsOriginToRelease(removedUrl, typeof state !== 'undefined' ? (state.newsFeeds || []) : []));
}
function newsOpen() {
  const m = document.getElementById('newsModal');
  return !!(m && !m.classList.contains('opacity-0'));
}
function showNewsList() {
  newsView = 'list';
  const list = document.getElementById('newsList');
  const art = document.getElementById('newsArticle');
  const back = document.getElementById('newsBackBtn');
  const refresh = document.getElementById('newsRefreshBtn');
  const foot = document.getElementById('newsArticleFoot');
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  const pw = document.getElementById('newsProgressWrap');
  const sw = document.getElementById('newsSearchWrap');
  const fw = document.getElementById('newsFilters');
  if (list) list.classList.remove('hidden');
  if (art) art.classList.add('hidden');
  if (back) back.classList.add('hidden');
  if (refresh) refresh.classList.remove('hidden');
  if (foot) foot.classList.add('hidden');
  if (fd) { fd.classList.add('hidden'); fd.classList.remove('flex'); }
  if (fi) { fi.classList.add('hidden'); fi.classList.remove('flex'); }
  if (pw) pw.classList.add('hidden');
  if (sw) sw.classList.remove('hidden');
  if (fw) fw.classList.remove('hidden');
}
function openNews() {
  modalShow('newsModal');
  if (newsView === 'list') fetchNews();
  if (!newsTimer) newsTimer = setInterval(() => { if (newsOpen() && newsView === 'list' && state.newsAuto !== false && !document.hidden) fetchNews(); }, 60000);
}
function closeNews() {
  const was = newsOpen();
  modalHide('newsModal');
  if (was) refreshNewsHome();
}
/* ---- News home extra: unread badge (same idea as the sports live badge) ----
   Quiet background fetch of every feed; silent on failure or without access. */
let newsHomeCtl = null;
let newsHomeTimer = null;
async function refreshNewsHome() {
  const badge = document.getElementById('newsLiveBadge');
  try {
    if (!navigator.onLine) throw 0;
    if (!state.newsFeeds.length) throw 0;
    if (!(await hasNewsPerm())) throw 0;
    if (newsHomeCtl) newsHomeCtl.abort();
    newsHomeCtl = new AbortController();
    const data = await loadNewsItems(newsHomeCtl.signal);
    if (!data) return;
    const n = countNewsUnread(data.items, state.newsRead);
    if (badge) {
      badge.textContent = n > 9 ? '9+' : String(n);
      badge.classList.toggle('hidden', !n);
      badge.classList.toggle('flex', !!n);
    }
  } catch (e) {
    if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
  }
}
if (!newsHomeTimer && typeof document !== 'undefined') {
  // ponytail: no call here — feeds/read state loads async below; the restore,
  // import, modal-close and settings paths trigger the first fetch instead.
  // 5-minute poll, skipped while hidden or while the modal owns the data
  newsHomeTimer = setInterval(() => { if (!document.hidden && !newsOpen()) refreshNewsHome(); }, 300000);
}
function feedItemImg(n, baseUrl) {
  const pick = (el) => (el && (el.getAttribute('url') || el.getAttribute('href') || '')) || '';
  let raw = '';
  const thumbs = n.getElementsByTagName('media:thumbnail');
  if (thumbs.length) raw = pick(thumbs[0]);
  if (!raw) {
    const contents = n.getElementsByTagName('media:content');
    for (const c of contents) {
      const u = pick(c);
      const typeStr = (c.getAttribute('type') || '') + ' ' + u;
      if (/image|\.jpe?g|\.png|\.webp|\.gif/i.test(typeStr)) { raw = u; break; }
    }
  }
  if (!raw) {
    const encs = n.getElementsByTagName('enclosure');
    for (const e of encs) {
      const u = pick(e);
      if ((e.getAttribute('type') || '').indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(u)) { raw = u; break; }
    }
  }
  if (!raw) {
    for (const tag of ['description', 'content:encoded', 'content', 'summary']) {
      const el = n.getElementsByTagName(tag)[0];
      if (!el) continue;
      const m = (el.textContent || '').match(/<img[^>]+src=["']?([^"'\s>]+)/i);
      if (m) { raw = m[1].replace(/&amp;/g, '&'); break; }
    }
  }
  if (!raw) return '';
  try { raw = new URL(raw, baseUrl).href; } catch (e) { return ''; }
  return /^https?:/i.test(raw) ? raw : '';
}
function parseFeed(xmlText, sourceName, feedUrl) {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('invalid feed xml');
  const nodes = Array.from(doc.querySelectorAll('item, entry')).slice(0, 10);
  const txt = (n, sel) => { const e = n.querySelector(sel); return e ? (e.textContent || '').trim() : ''; };
  return nodes.map((n) => {
    const linkEl = n.querySelector('link');
    const rawLink = linkEl ? ((linkEl.getAttribute('href') || linkEl.textContent || '').trim()) : '';
    const dateTxt = txt(n, 'pubDate') || txt(n, 'published') || txt(n, 'updated');
    const ts = dateTxt ? Date.parse(dateTxt) : 0;
    return { title: txt(n, 'title') || '(untitled)', link: resolveNewsLink(rawLink, feedUrl), feed: feedUrl, ts: ts || 0, source: sourceName, img: feedItemImg(n, feedUrl) };
  }).filter((it) => !!it.link);
}
/* Fetch + parse every feed, newest first — shared by the window and the badge. */
async function loadNewsItems(signal) {
  const results = await Promise.allSettled(state.newsFeeds.map(async (f) => {
    const res = await fetch(f.url, { signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return parseFeed(await res.text(), newsFeedName(f), f.url);
  }));
  if (signal && signal.aborted) return null;
  const items = [];
  const failed = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value);
    else if (!(r.reason && r.reason.name === 'AbortError')) failed.push(newsFeedName(state.newsFeeds[i]));
  });
  items.sort((a, b) => b.ts - a.ts);
  return { items, failed };
}
function isNewsRead(link) {
  return (state.newsRead || []).indexOf(link) !== -1;
}
function markNewsRead(link) {
  if (!link || isNewsRead(link)) return;
  state.newsRead = (state.newsRead || []).concat([link]).slice(-300);
  if (typeof renderDashboard === 'function') renderDashboard();
  if (window.GaidridSave) window.GaidridSave();
}
async function fetchNews() {
  const box = document.getElementById('newsList');
  if (!box) return;
  // Nothing to mark in the permission, empty or failure states. The list
  // render turns it back on only when unread stories exist.
  const markRead = document.getElementById('newsMarkRead');
  if (markRead) markRead.classList.add('hidden');
  if (!(await hasNewsPerm())) {
    box.innerHTML = '<div class="py-6 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-3">' + escHtml(t('news_enable_title')) + '</p>'
      + '<button type="button" id="newsEnableBtn" class="px-4 py-2 rounded-xl bg-google-blue text-white text-xs font-semibold hover:bg-blue-600 transition-all">' + escHtml(t('news_enable_btn')) + '</button></div>';
    const eb = document.getElementById('newsEnableBtn');
    if (eb) eb.addEventListener('click', async () => { if (await requestNewsPerm()) fetchNews(); });
    return;
  }
  if (!state.newsFeeds.length) {
    box.innerHTML = '<div class="py-6 text-center text-sm text-gray-400">' + escHtml(t('news_empty_feeds')) + '</div>';
    return;
  }
  box.innerHTML = '<div class="flex items-center justify-center gap-2 py-6 text-xs text-gray-400"><i class="fa-solid fa-circle-notch animate-spin"></i>' + escHtml(t('news_loading')) + '&hellip;</div>';
  if (newsCtl) newsCtl.abort();
  newsCtl = new AbortController();
  const signal = newsCtl.signal;
  const data = await loadNewsItems(signal);
  if (!data) return;
  const items = data.items;
  const failed = data.failed;
  if (!items.length && failed.length) {
    box.innerHTML = '<div class="py-6 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-1">' + escHtml(t('news_failed')) + escHtml(failed.join(', ')) + '</p>'
      + '<button type="button" id="newsRetryBtn" class="mt-2 px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/[0.06] text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-white/10 hover:bg-gray-200 dark:hover:bg-white/10 transition-all">' + escHtml(t('news_retry')) + '</button></div>';
    const rb = document.getElementById('newsRetryBtn');
    if (rb) rb.addEventListener('click', fetchNews);
    return;
  }
  items.sort((a, b) => b.ts - a.ts);
  newsAll = items;
  newsWarn = failed.length ? '<div class="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-700 dark:text-amber-300">' + escHtml(t('news_failed_one')) + escHtml(failed.join(', ')) + '</div>' : '';
  renderNewsList();
}
function wireNewsImgs(box) {
  box.querySelectorAll('img').forEach((img) => {
    const hide = () => img.classList.add('invisible');
    if (img.complete && img.naturalWidth === 0) hide();
    else img.addEventListener('error', hide);
  });
}
let newsAll = [];
let newsWarn = '';
function paintNewsFilters() {
  const wrap = document.getElementById('newsFilters');
  if (wrap) {
    const feeds = state.newsFeeds || [];
    wrap.classList.toggle('hidden', !feeds.length);
    const cur = state.newsFilter || 'all';
    const btn = (key, label) => '<button type="button" data-newsfilter="' + escHtml(key) + '" aria-pressed="' + (cur === key ? 'true' : 'false') + '" class="nt-chip">'
      + escHtml(label) + '</button>';
    wrap.innerHTML = btn('all', t('news_all')) + feeds.map((f) => btn(f.url, newsFeedName(f))).join('');
  }
  const mr = document.getElementById('newsMarkRead');
  if (mr) mr.classList.toggle('hidden', !newsAll.some((it) => !isNewsRead(it.link)));
}
function renderNewsList() {
  const box = document.getElementById('newsList');
  if (!box) return;
  paintNewsFilters();
  const q = (document.getElementById('newsSearchInput') || {}).value || '';
  const cur = state.newsFilter || 'all';
  const pool = cur === 'all' ? newsAll : newsAll.filter((it) => it.feed === cur);
  newsItems = filterNewsItems(pool, q);
  const s = document.getElementById('newsSearchWrap');
  if (s) s.classList.toggle('hidden', !newsAll.length && !q);
  if (!newsItems.length) {
    box.innerHTML = newsWarn + '<div class="py-6 text-center text-sm text-gray-400">' + escHtml(newsAll.length ? t('news_nomatch') : t('news_empty')) + '</div>';
    return;
  }
  box.innerHTML = newsWarn + newsItems.map((it, i) => {
    const d = it.ts ? new Date(it.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    return '<button type="button" data-news-idx="' + i + '" class="w-full text-start px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all">'
      + '<div class="flex gap-3 items-start">'
      + '<div class="min-w-0 flex-1">'
      + '<div class="flex items-center gap-2 mb-0.5">'
      + (!isNewsRead(it.link) ? '<span class="news-unread w-1.5 h-1.5 rounded-full bg-google-blue shrink-0"></span>' : '')
      + '<span class="text-[10px] font-bold uppercase tracking-wider text-google-blue truncate">' + escHtml(it.source) + '</span>'
      + '<span class="text-[10px] text-gray-400 ms-auto shrink-0">' + escHtml(d) + '</span></div>'
      + '<div class="text-sm font-medium text-gray-800 dark:text-gray-100 leading-snug">' + escHtml(it.title) + '</div>'
      + '</div>'
      + (it.img ? '<img src="' + escHtml(it.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-14 h-14 rounded-lg object-cover shrink-0 bg-gray-100 dark:bg-white/10">' : '')
      + '</div></button>';
  }).join('');
  wireNewsImgs(box);
}
function sanitizeArticle(html, baseUrl) {
  const box = document.createElement('div');
  box.innerHTML = html;
  box.querySelectorAll('script,style,iframe,object,embed,form,input,button,video,audio,canvas,svg,nav,header,footer').forEach((el) => el.remove());
  const allow = { P: 1, BR: 1, H1: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, STRONG: 1, EM: 1, I: 1, B: 1, CODE: 1, PRE: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1, HR: 1, SPAN: 1, DIV: 1 };
  const keep = { A: ['href'], IMG: ['src', 'alt'] };
  Array.from(box.querySelectorAll('*')).forEach((el) => {
    if (!allow[el.tagName]) { el.replaceWith(...el.childNodes); return; }
    const okAttrs = keep[el.tagName] || [];
    Array.from(el.attributes).forEach((a) => { if (!okAttrs.includes(a.name)) el.removeAttribute(a.name); });
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      let final = '';
      try { final = new URL(href, baseUrl).href; } catch (e) {}
      if (/^https?:/i.test(final)) el.setAttribute('href', final);
      else el.removeAttribute('href');
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    } else if (el.tagName === 'IMG') {
      let src = '';
      try { src = new URL(el.getAttribute('src') || '', baseUrl).href; } catch (e) {}
      if (/^(https?:|data:image\/)/i.test(src)) el.setAttribute('src', src);
      else el.remove();
    }
  });
  return box.innerHTML;
}
async function openArticle(idx) {
  const item = newsItems[idx];
  if (!item) return;
  newsArtIdx = idx;
  const prevBtn = document.getElementById('newsPrevArt');
  const nextBtn = document.getElementById('newsNextArt');
  if (prevBtn) prevBtn.disabled = idx <= 0;
  if (nextBtn) nextBtn.disabled = idx >= newsItems.length - 1;
  // Reading mode fetches the article origin, which may differ from the feed.
  // Ask for exactly that origin now, while the click's gesture is still live.
  const articlePerm = requestNewsPerm([{ url: item.link }]);
  newsView = 'article';
  const list = document.getElementById('newsList');
  const art = document.getElementById('newsArticle');
  const back = document.getElementById('newsBackBtn');
  const refresh = document.getElementById('newsRefreshBtn');
  const foot = document.getElementById('newsArticleFoot');
  const srcEl = document.getElementById('newsArticleSource');
  const openTab = document.getElementById('newsOpenTab');
  if (list) list.classList.add('hidden');
  if (back) back.classList.remove('hidden');
  if (refresh) refresh.classList.add('hidden');
  if (foot) foot.classList.remove('hidden');
  if (srcEl) srcEl.textContent = item.source;
  if (openTab) openTab.setAttribute('href', item.link);
  if (!art) return;
  art.classList.remove('hidden');
  art.innerHTML = '<div class="flex items-center justify-center gap-2 py-6 text-xs text-gray-400"><i class="fa-solid fa-circle-notch animate-spin"></i>' + escHtml(t('news_reading')) + '</div>';
  if (newsArticleCtl) newsArticleCtl.abort();
  newsArticleCtl = new AbortController();
  let content = '';
  let title = item.title;
  try {
    if (!(await articlePerm)) throw new Error('article origin not allowed');
    const res = await fetch(item.link, { signal: newsArticleCtl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // DOMParser docs inherit the page baseURI — resolve relative URLs against the
    // article URL first, otherwise Readability would resolve them to the wrong origin
    ['href', 'src'].forEach((attr) => {
      doc.querySelectorAll('[' + attr + ']').forEach((el) => {
        const v = el.getAttribute(attr) || '';
        if (!v || /^(https?:|data:|mailto:|#)/i.test(v)) return;
        try { el.setAttribute(attr, new URL(v, item.link).href); } catch (e) {}
      });
    });
    let parsed = null;
    if (typeof Readability !== 'undefined') {
      try { parsed = new Readability(doc).parse(); } catch (e) { parsed = null; }
    }
    if (!parsed || !parsed.content) throw new Error('no readable content');
    content = sanitizeArticle(parsed.content, item.link);
    title = parsed.title || title;
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    content = '<div class="py-4 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-1">' + escHtml(t('news_load_fail')) + '</p>'
      + '<p class="text-xs text-gray-400">' + escHtml(t('news_open_tab_hint')) + '</p></div>';
  }
  const mins = newsReadMins(title + ' ' + String(content).replace(/<[^>]+>/g, ' '));
  art.innerHTML = '<div class="text-[10px] font-bold uppercase tracking-wider text-google-blue mb-1">' + escHtml(item.source) + (mins ? ' · ~' + mins + ' ' + escHtml(t('news_min_read')) : '') + '</div>'
    + '<h2 class="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 leading-snug">' + escHtml(title) + '</h2>'
    + '<div class="article-body text-sm text-gray-700 dark:text-gray-300 leading-relaxed">' + content + '</div>';
  applyNewsFont();
  const bar = document.getElementById('newsProgress');
  if (bar) bar.style.width = '0%';
  art.scrollTop = 0;
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  const pw = document.getElementById('newsProgressWrap');
  const sw = document.getElementById('newsSearchWrap');
  const fw = document.getElementById('newsFilters');
  if (fd) { fd.classList.remove('hidden'); fd.classList.add('flex'); }
  if (fi) { fi.classList.remove('hidden'); fi.classList.add('flex'); }
  if (pw) pw.classList.remove('hidden');
  if (sw) sw.classList.add('hidden');
  if (fw) fw.classList.add('hidden');
}
function applyNewsFont() {
  const art = document.getElementById('newsArticle');
  const bd = art ? art.querySelector('.article-body') : null;
  if (bd) bd.style.fontSize = (14 + (state.newsFontStep || 0)) + 'px';
}
(function gaidridNews() {
  if (typeof document === 'undefined') return; // unit-test VM context has no DOM
  const btn = document.getElementById('newsBtn');
  if (btn) btn.addEventListener('click', openNews);
  const c = document.getElementById('closeNewsBtn');
  if (c) c.addEventListener('click', closeNews);
  const r = document.getElementById('newsRefreshBtn');
  if (r) r.addEventListener('click', () => { showNewsList(); fetchNews(); });
  const b = document.getElementById('newsBackBtn');
  if (b) b.addEventListener('click', showNewsList);
  const list = document.getElementById('newsList');
  if (list) list.addEventListener('click', (e) => {
    const btn2 = e.target && e.target.closest ? e.target.closest('[data-news-idx]') : null;
    if (!btn2 || !list.contains(btn2)) return;
    const idx = parseInt(btn2.getAttribute('data-news-idx'), 10);
    const item = newsItems[idx];
    if (item && item.link && !isNewsRead(item.link)) {
      markNewsRead(item.link);
      const dot = btn2.querySelector('.news-unread');
      if (dot) dot.remove();
      paintNewsFilters();
    }
    openArticle(idx);
  });
  const filt = document.getElementById('newsFilters');
  if (filt) filt.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-newsfilter]') : null;
    if (!b || !filt.contains(b)) return;
    state.newsFilter = b.getAttribute('data-newsfilter') || 'all';
    if (window.GaidridSave) window.GaidridSave();
    renderNewsList();
  });
  const si = document.getElementById('newsSearchInput');
  if (si) {
    let newsSearchT = null;
    si.addEventListener('input', () => {
      clearTimeout(newsSearchT);
      newsSearchT = setTimeout(renderNewsList, 150);
    });
  }
  const mr = document.getElementById('newsMarkRead');
  if (mr) mr.addEventListener('click', () => {
    const links = newsAll.map((it) => it.link).filter(Boolean);
    state.newsRead = Array.from(new Set((state.newsRead || []).concat(links))).slice(-300);
    if (window.GaidridSave) window.GaidridSave();
    renderNewsList();
    const badge = document.getElementById('newsLiveBadge');
    if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
  });
  const stepFont = (d) => {
    state.newsFontStep = Math.max(-2, Math.min(2, (state.newsFontStep || 0) + d));
    if (window.GaidridSave) window.GaidridSave();
    applyNewsFont();
  };
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  if (fd) fd.addEventListener('click', () => stepFont(-1));
  if (fi) fi.addEventListener('click', () => stepFont(1));
  const stepArticle = (delta) => {
    const nextIdx = newsArtIdx + delta;
    if (nextIdx < 0 || nextIdx >= newsItems.length) return;
    const item = newsItems[nextIdx];
    if (item && item.link && !isNewsRead(item.link)) markNewsRead(item.link);
    openArticle(nextIdx);
  };
  const pa = document.getElementById('newsPrevArt');
  const na2 = document.getElementById('newsNextArt');
  if (pa) pa.addEventListener('click', () => stepArticle(-1));
  if (na2) na2.addEventListener('click', () => stepArticle(1));
  const art = document.getElementById('newsArticle');
  if (art) art.addEventListener('scroll', () => {
    const bar = document.getElementById('newsProgress');
    if (!bar) return;
    const max = art.scrollHeight - art.clientHeight;
    bar.style.width = (max > 0 ? Math.min(100, (art.scrollTop / max) * 100) : 0) + '%';
  });
})();

function paintNewsSettings() {
  const box = document.getElementById('newsFeedsList');
  if (box) {
    if (!state.newsFeeds.length) {
      box.innerHTML = '<div class="text-xs text-gray-400 px-1">' + escHtml(t('news_none')) + '</div>';
    } else {
      box.innerHTML = state.newsFeeds.map((f, i) =>
        '<div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
        + '<div class="min-w-0"><div class="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate">' + escHtml(newsFeedName(f)) + '</div>'
        + '<div class="text-[10px] text-gray-400 truncate">' + escHtml(f.url) + '</div></div>'
        + '<button type="button" data-delfeed="' + i + '" aria-label="' + escHtml(t('feed_remove')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all shrink-0"><i class="fa-solid fa-xmark text-[10px]"></i></button>'
        + '</div>').join('');
    }
  }
  const nb = document.getElementById('newsAutoBtn');
  if (nb) paintToggle(nb, document.getElementById('newsAutoCircle'), state.newsAuto !== false);
}
(function gaidridNewsSettings() {
  if (typeof document === 'undefined') return; // unit-test VM context has no DOM
  const box = document.getElementById('newsFeedsList');
  if (box) box.addEventListener('click', (e) => {
    const d = e.target && e.target.closest ? e.target.closest('[data-delfeed]') : null;
    if (!d || !box.contains(d)) return;
    const removed = state.newsFeeds.splice(parseInt(d.getAttribute('data-delfeed'), 10), 1)[0];
    releaseNewsPerm(removed && removed.url);
    paintNewsSettings();
    if (window.GaidridSave) window.GaidridSave();
    refreshNewsHome();
  });
  const input = document.getElementById('newsFeedInput');
  const err = document.getElementById('newsFeedErr');
  const add = document.getElementById('newsFeedAdd');
  const sayErr = (t) => { if (err) { err.textContent = t; err.classList.remove('hidden'); } };
  const doAdd = async () => {
    if (!input) return;
    const raw = (input.value || '').trim();
    let u = null;
    try { u = new URL(raw); } catch (e) {}
    if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) { sayErr(t('news_err_url')); return; }
    if (err) err.classList.add('hidden');
    if (state.newsFeeds.some((f) => f.url === u.href)) { input.value = ''; return; }
    if (add) add.disabled = true;
    try {
      // Ask for this feed's origin only, before any await so the request
      // still runs inside the click's user gesture.
      if (!(await requestNewsPerm([{ url: u.href }]))) { sayErr(t('news_err_perm')); return; }
      // Verify the feed is readable before adding, and take its real title.
      const res = await fetch(u.href);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const xml = await res.text();
      parseFeed(xml, 'verify', u.href);
      let name = u.hostname.replace(/^www\./, '');
      try {
        const doc = new DOMParser().parseFromString(xml, 'text/xml');
        if (!doc.querySelector('parsererror')) {
          const titleEl = doc.querySelector('channel > title, feed > title');
          if (titleEl && titleEl.textContent.trim()) name = titleEl.textContent.trim().slice(0, 60);
        }
      } catch (e) {}
      state.newsFeeds.push({ name, url: u.href, builtin: false });
      input.value = '';
      paintNewsSettings();
      if (window.GaidridSave) window.GaidridSave();
      refreshNewsHome();
    } catch (e) {
      sayErr(t('news_err_read'));
    } finally {
      if (add) add.disabled = false;
    }
  };
  if (add) add.addEventListener('click', doAdd);
  if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAdd(); });
  const rst = document.getElementById('newsFeedsReset');
  if (rst) rst.addEventListener('click', () => {
    const previousOrigins = newsFeedOrigins(state.newsFeeds);
    state.newsFeeds = JSON.parse(JSON.stringify(NEWS_DEFAULTS));
    const keptOrigins = newsFeedOrigins(state.newsFeeds);
    previousOrigins.forEach((o) => { if (keptOrigins.indexOf(o) === -1) removeOriginPerm(o); });
    state.newsFilter = 'all';
    paintNewsSettings();
    if (window.GaidridSave) window.GaidridSave();
    refreshNewsHome();
  });
  const ab = document.getElementById('newsAutoBtn');
  if (ab) ab.addEventListener('click', () => {
    state.newsAuto = !(state.newsAuto !== false);
    paintToggle(ab, document.getElementById('newsAutoCircle'), state.newsAuto !== false);
  });
  // Initial paint deferred: `state` is defined by app.js, which loads after
  // this file. syncSettingsUI() re-paints these controls after the stored-prefs
  // restore, so an early paint from defaults would be overwritten anyway.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintNewsSettings);
  else paintNewsSettings();
})();
