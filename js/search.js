// js/search.js — Search primitives: engine table, bangs, URL construction.
// Loaded before app.js; app.js reads these as classic-script globals
// (top-level const/let create globals on every following classic script).
// Pure (no DOM, no chrome.*) so unit tests can load it in a bare VM.
// GaidridConfig.engines (user file) merges into engineConfig from app.js at load.

// All result-type modes; engines advertise their supported subset via modes
const modesList = ['all', 'news', 'maps', 'images', 'videos'];

// Engine Configuration Map
const engineConfig = {
    google: {
        name: 'Google',
        url: 'https://www.google.com/search?q=',
        imagesUrl: 'https://www.google.com/search?tbm=isch&q=',
        mapsUrl: 'https://www.google.com/maps/search/',
        newsUrl: 'https://www.google.com/search?tbm=nws&q=',
        videosUrl: 'https://www.google.com/search?tbm=vid&q=',
    },
    youtube: {
        name: 'YouTube',
        url: 'https://www.youtube.com/results?search_query=',
        modes: ['all'],
    },
    bing: {
        name: 'Bing',
        url: 'https://www.bing.com/search?q=',
        imagesUrl: 'https://www.bing.com/images/search?q=',
        mapsUrl: 'https://www.bing.com/maps?q=',
        newsUrl: 'https://www.bing.com/news/search?q=',
        videosUrl: 'https://www.bing.com/videos/search?q=',
    },
    duckduckgo: {
        name: 'DuckDuckGo',
        url: 'https://duckduckgo.com/?q=',
        imagesUrl: 'https://duckduckgo.com/?iax=images&ia=images&q=',
        mapsUrl: 'https://duckduckgo.com/?iaxm=maps&q=',
        newsUrl: 'https://duckduckgo.com/?iar=news&ia=news&q=',
        videosUrl: 'https://duckduckgo.com/?iax=videos&ia=videos&q=',
    },
    brave: {
        name: 'Brave',
        url: 'https://search.brave.com/search?q=',
        imagesUrl: 'https://search.brave.com/images?q=',
        mapsUrl: 'https://search.brave.com/maps?q=',
        newsUrl: 'https://search.brave.com/news?q=',
        videosUrl: 'https://search.brave.com/videos?q=',
    },
    yahoo: {
        name: 'Yahoo!',
        modes: ['all', 'news', 'images', 'videos'],
        url: 'https://search.yahoo.com/search?p=',
        imagesUrl: 'https://images.search.yahoo.com/search/images?p=',
        newsUrl: 'https://news.search.yahoo.com/search?p=',
        videosUrl: 'https://video.search.yahoo.com/search/video?p=',
    },
    ecosia: {
        name: 'Ecosia',
        modes: ['all', 'news', 'images', 'videos'],
        url: 'https://www.ecosia.org/search?q=',
        imagesUrl: 'https://www.ecosia.org/images?q=',
        newsUrl: 'https://www.ecosia.org/news?q=',
        videosUrl: 'https://www.ecosia.org/videos?q=',
    }
};

// Bangs: one-off engine override for this search only (!yt, !b, !dd, ...)
const BANGS = { g: 'google', yt: 'youtube', b: 'bing', dd: 'duckduckgo', br: 'brave', ya: 'yahoo', ec: 'ecosia' };

// A query is "URL-like" when it looks like a domain or an absolute URL.
function isUrlLike(q) {
    return /^(https?:\/\/|www\.)\S+\.\S+/i.test(q) || /^[\w-]+(\.[\w-]+)+([\/?#]\S*)?$/.test(q);
}

// Live-suggestion feed per engine (null = no live suggestions for this engine).
function suggestUrl(engine, q) {
    const e = encodeURIComponent(q);
    if (engine === 'google') return 'https://suggestqueries.google.com/complete/search?client=chrome&q=' + e;
    if (engine === 'bing') return 'https://api.bing.com/osjson.aspx?query=' + e;
    if (engine === 'duckduckgo') return 'https://duckduckgo.com/ac/?q=' + e;
    if (engine === 'brave') return 'https://search.brave.com/api/suggest?q=' + e;
    if (engine === 'ecosia') return 'https://ac.ecosia.org/autocomplete?q=' + e + '&type=list';
    return null;
}

// Exact host-permission pattern needed by a live-suggestion feed. Derived
// from the endpoint itself so a new engine can never get a stale origin.
// null = no live suggestions for this engine.
function suggestOrigin(engine) {
    const probe = suggestUrl(engine, 'q');
    if (!probe) return null;
    try {
        const u = new URL(probe);
        return u.protocol === 'https:' ? u.origin + '/*' : null;
    } catch (e) { return null; }
}

// Parse a live-suggestion feed payload into plain strings (best-effort per engine).
function parseSuggest(engine, data) {
    try {
        if (engine === 'duckduckgo' && Array.isArray(data)) {
            return data.map(function (d) { return d && d.phrase; }).filter(function (s) { return typeof s === 'string'; });
        }
        if (engine === 'brave' && data && Array.isArray(data.suggestions)) {
            return data.suggestions.map(function (d) { return typeof d === 'string' ? d : (d && (d.value || d.text)); }).filter(function (s) { return typeof s === 'string'; });
        }
        if (data && Array.isArray(data[1])) {
            return data[1].filter(function (s) { return typeof s === 'string'; });
        }
    } catch (err) {}
    return [];
}

// The whole submit decision: bang override, URL-like navigation, mode URL pick.
// Mirrors the searchForm submit handler in app.js exactly.
// Returns { type: 'search'|'nav', url } | { type: 'empty' } | { type: 'bang-empty' }.
function decideSearch(raw, engineKey, mode, forceSearch) {
    const query0 = String(raw || '').trim();
    if (!query0) return { type: 'empty' };
    let query = query0;
    let engine = (engineConfig[engineKey] || engineConfig.google);
    const bm = query.match(/^!(\w+)\s+([\s\S]+)$/);
    if (bm && BANGS[bm[1]] && engineConfig[BANGS[bm[1]]]) {
        engine = engineConfig[BANGS[bm[1]]];
        query = bm[2].trim();
        if (!query) return { type: 'bang-empty' };
    }
    if (isUrlLike(query) && !forceSearch) {
        return { type: 'nav', query, url: (/^[a-z][a-z0-9+.-]*:\/\//i.test(query) ? '' : 'https://') + query };
    }
    const modeUrls = { images: engine.imagesUrl, maps: engine.mapsUrl, news: engine.newsUrl, videos: engine.videosUrl };
    return { type: 'search', query, url: (modeUrls[mode] || engine.url) + encodeURIComponent(query) };
}
