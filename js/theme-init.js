// Pre-paint theme + accent restore: parser-blocking, runs before first paint.
// Reads the localStorage mirror written by app.js on every save,
// so the persisted theme applies with zero flash (MV3-safe: external file).
(function () {
  // Night window: true when now is inside [start, end) (wraps past midnight).
  // Mirrors nightNow() in app.js (separate file, no imports).
  function nightNow(s, e) {
    if (!s || !e) return false;
    var cur = new Date().getHours() * 60 + new Date().getMinutes();
    function t(x) { var p = String(x).split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); }
    var a = t(s), b = t(e);
    return a <= b ? (cur >= a && cur < b) : (cur >= a || cur < b);
  }
  // Pre-paint favicon: the SVG files share identical geometry, so only the
  // fill flips. Kept local because this script is parser-blocking and cannot
  // import js/theme.js (which loads much later with app.js).
  function setFavicon(dark) {
    var link = document.querySelector('link[rel="icon"]');
    if (link) link.setAttribute('href', dark ? 'assets/icons/gaidrid-logo-inverse.svg' : 'assets/icons/gaidrid-logo.svg');
  }
  try {
    var raw = localStorage.getItem('gaidrid-prefs-v1');
    var p = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object' && p.accent) {
      document.documentElement.setAttribute('data-accent', String(p.accent));
    }
    // Background preset + watermark off/opacity (css/gaidrid.css targets
    // html[data-bgstyle] / html[data-wmoff] / --bgw-op). Mirror of
    // resolveBgStyle() / resolveBgOpacity() in app.js (separate file, no imports).
    try {
      var BG = ['auto', 'plain', 'dots', 'grid', 'rays'];
      var bgs = String(p && p.bgStyle ? p.bgStyle : '');
      document.documentElement.setAttribute('data-bgstyle', BG.indexOf(bgs) !== -1 ? bgs : 'auto');
      if (p && p.bgWatermark === false) document.documentElement.setAttribute('data-wmoff', '');
      var bop = Number(p && p.bgOpacity);
      if (isFinite(bop) && bop >= 0 && bop <= 1) document.documentElement.style.setProperty('--bgw-op', String(bop));
    } catch (e3) {}
    // Language + direction before first paint (auto follows the browser).
    try {
      var lang = (p && p.lang && p.lang !== 'auto') ? p.lang
        : (String(navigator.language || 'en').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en');
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    } catch (e2) {}
    if (!p) {
      // First run: follow the system preference instead of the hardcoded markup default.
      var sysDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', sysDark);
      setFavicon(sysDark);
      return;
    }
    if (p && typeof p.dark === 'boolean' && !p.themeMode) p.themeMode = p.dark ? 'dark' : 'light';
    var dark;
    if (p && p.themeMode) {
      var mode = p.themeMode;
      dark = mode === 'dark' ? true : mode === 'light' ? false : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (mode === 'auto' && p.autoNight && nightNow(p.autoNightStart, p.autoNightEnd)) dark = true;
    } else if (p && typeof p.dark === 'boolean') {
      dark = !!p.dark;
    } else {
      dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    document.documentElement.classList.toggle('dark', !!dark);
    setFavicon(!!dark);
  } catch (e) { /* static default theme stands */ }
})();
