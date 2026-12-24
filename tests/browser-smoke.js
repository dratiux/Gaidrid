// Headless browser smoke test for the unpacked MV3 extension.
// Uses the already-installed playwright-core (no new framework/dependency).
// Run: node tests/browser-smoke.js   (needs a Playwright Chromium install)
'use strict';

const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');

const EXT = path.resolve(__dirname, '..');
const USER = path.join(os.tmpdir(), 'opencode', 'gaidrid-browser-smoke');
const EXT_URL = (id) => `chrome-extension://${id}/`;

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

(async () => {
  fs.rmSync(USER, { recursive: true, force: true });
  fs.mkdirSync(USER, { recursive: true });
  // The default headless shell does not load MV3 extensions; the full
  // Chromium channel with new-headless mode does.
  const context = await chromium.launchPersistentContext(USER, {
    channel: 'chromium',
    headless: true,
    args: [
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      '--no-first-run',
      '--no-default-browser-check',
    ],
  });

  // Keep the test deterministic: no live third-party services.
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('chrome-extension://') || url.startsWith('data:') || url.startsWith('about:')) return route.continue();
    // A 204 keeps the connectivity probe "online" without touching live
    // services; feature fetches fail harmlessly inside their own try/catch.
    return route.fulfill({ status: 204, body: '' });
  });

  const pageErrors = [];
  const failedExtensionResources = [];
  const watch = (page) => {
    page.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));
    page.on('requestfailed', (r) => {
      if (r.url().startsWith('chrome-extension://')) failedExtensionResources.push(r.url() + ' ' + (r.failure() || {}).errorText);
    });
  };
  context.on('page', watch);

  try {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 20000 });
    const id = new URL(sw.url()).host;
    check('service worker loaded', !!id, id);
    const manifestVersion = await sw.evaluate(() => chrome.runtime.getManifest().version);
    check('manifest version available', /^\d+\.\d+\.\d+$/.test(manifestVersion), manifestVersion);
    const manifestPerms = await sw.evaluate(() => (chrome.runtime.getManifest().optional_permissions || []).concat(chrome.runtime.getManifest().permissions || []));
    check('clipboard read/write are declared', manifestPerms.includes('clipboardRead') && manifestPerms.includes('clipboardWrite'), manifestPerms.join(','));
    // First-run onboarding covers the workspace; mark it complete in the
    // test profile so the checks exercise the normal new-tab UI.
    await sw.evaluate(() => new Promise((resolve) => chrome.storage.local.set(
      { 'gaidrid-onboard-v1': { completed: true, step: 'complete', version: 1 } }, resolve)));

    const page = await context.newPage();
    watch(page);
    // Playwright returns null for chrome-extension navigation responses;
    // the URL + rendered DOM below are the reliable load assertions.
    await page.goto(EXT_URL(id) + 'newtab.html', { waitUntil: 'domcontentloaded' });
    check('new tab page loads', page.url() === EXT_URL(id) + 'newtab.html');
    await page.waitForSelector('#searchInput', { state: 'visible', timeout: 15000 });
    check('core UI rendered', await page.evaluate(() => ['#searchInput', '#digitalClock', '#settingsBtn', '#appsDrawerBtn', '#weatherWidget', '#infoBtn']
      .every((s) => !!document.querySelector(s))));
    check('no failed extension resources', failedExtensionResources.length === 0, failedExtensionResources.join(' | '));

    // Resolve any computed colour form Chromium emits (rgb, color(srgb),
    // oklab/oklch) to 0-255 sRGB for contrast assertions.
    await page.evaluate(() => {
      const oklab = (L, a, b) => {
        const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
        const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
        const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
        const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
        const lin = [
          4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
        ];
        return lin.map((c) => {
          c = Math.max(0, Math.min(1, c));
          return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
        });
      };
      window.__toRgb = (str) => {
        const n = (String(str).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number);
        if (/^oklab/i.test(str)) return oklab(n[0], n[1], n[2]);
        if (/^oklch/i.test(str)) { const r = n[2] * Math.PI / 180; return oklab(n[0], n[1] * Math.cos(r), n[1] * Math.sin(r)); }
        if (/^color\(srgb/i.test(str)) return n.slice(0, 3).map((v) => Math.max(0, Math.min(255, v * 255)));
        return n.slice(0, 3).map((v) => Math.max(0, Math.min(255, v)));
      };
    });

    // Computed contrast, every accent, both themes (the HTML class is not proof).
    const greetingContrast = await page.evaluate(() => {
      const rgb = (s) => {
        const n = (s.match(/-?\d*\.?\d+/g) || []).map(Number);
        return /^color\(srgb/.test(s) ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3);
      };
      const ch = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const lum = (c) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const el = document.getElementById('digitalGreeting');
      el.style.transition = 'none';
      document.body.style.transition = 'none';
      const prev = { themeMode: state.themeMode, accent: state.accent };
      const out = {};
      for (const theme of ['light', 'dark']) {
        state.themeMode = theme;
        for (const accent of ['blue', 'teal', 'green', 'purple', 'pink', 'orange', 'red', 'navy']) {
          state.accent = accent;
          applyTheme();
          out[theme + ':' + accent] = Math.round(ratio(rgb(getComputedStyle(el).color), rgb(getComputedStyle(document.body).backgroundColor)) * 100) / 100;
        }
      }
      Object.assign(state, prev);
      applyTheme();
      el.style.transition = '';
      document.body.style.transition = '';
      return out;
    });
    check('greeting contrast reaches 4.5:1 for every accent',
      Object.values(greetingContrast).every((v) => v >= 4.5), JSON.stringify(greetingContrast));

    const searchDivider = await page.evaluate(() => {
      const i = document.getElementById('searchInput').getBoundingClientRect();
      const d = document.getElementById('voiceModeDivider').getBoundingClientRect();
      const m = document.getElementById('voiceSearchBtn').getBoundingClientRect();
      return { inputRight: i.right, div: [d.left, d.right], micLeft: m.left };
    });
    check('the divider sits between the search field and the mic',
      searchDivider.div[0] >= searchDivider.inputRight - 1 && searchDivider.div[1] <= searchDivider.micLeft + 1,
      JSON.stringify(searchDivider));

    const markBox = () => page.evaluate(() => {
      const el = document.getElementById('bgWatermark');
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left * 100) / 100, top: Math.round(r.top * 100) / 100,
        width: Math.round(r.width * 100) / 100, height: Math.round(r.height * 100) / 100,
        transform: getComputedStyle(el).transform };
    });
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('searchInput').value = ''; });
    await page.waitForTimeout(280);
    const markRest = await markBox();
    await page.hover('.nt-search-shell');
    await page.waitForTimeout(280);
    const markHover = await markBox();
    await page.focus('#searchInput');
    await page.waitForTimeout(280);
    const markFocus = await markBox();
    await page.evaluate(() => {
      const input = document.getElementById('searchInput');
      input.value = 'gaidrid';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
    });
    await page.waitForTimeout(280);
    const markTyping = await markBox();
    check('the background mark does not move on focus',
      JSON.stringify(markRest) === JSON.stringify(markHover)
        && JSON.stringify(markRest) === JSON.stringify(markFocus)
        && JSON.stringify(markRest) === JSON.stringify(markTyping),
      JSON.stringify({ rest: markRest, hover: markHover, focus: markFocus, typing: markTyping }));
    await page.fill('#searchInput', '');
    check('About control names Gaidrid', await page.evaluate(() => {
      const b = document.getElementById('infoBtn');
      return (b.getAttribute('title') || '').includes('Gaidrid') && (b.getAttribute('aria-label') || '').includes('Gaidrid');
    }));

    await page.click('#navOverflowBtn');
    const toolRows = await page.evaluate(() => [...document.querySelectorAll('#navOverflowMenu .nav-secondary-item')].map((el) => {
      const label = el.querySelector('.nav-menu-label');
      const range = document.createRange();
      range.selectNodeContents(label);
      return {
        h: el.getBoundingClientRect().height,
        align: getComputedStyle(el).textAlign,
        textStart: Math.round(range.getBoundingClientRect().left)
      };
    }));
    check('tools rows share one left edge and a 44px height',
      toolRows.length === 6 && toolRows.every((r) => r.align === 'start' && r.h >= 44)
        && new Set(toolRows.map((r) => r.textStart)).size === 1,
      JSON.stringify(toolRows));
    const measureBadge = () => {
      const badge = document.getElementById('newsLiveBadge');
      const box = badge.closest('.nav-icon-box');
      if (!box) return { parent: badge.parentElement.className };
      const wasHidden = badge.classList.contains('hidden');
      badge.classList.remove('hidden'); badge.classList.add('flex'); badge.textContent = '3';
      const row = badge.closest('.nav-secondary-item');
      const icon = box.querySelector('i');
      const label = row.querySelector('.nav-menu-label');
      const b = badge.getBoundingClientRect(), ir = icon.getBoundingClientRect();
      const lr = label.getBoundingClientRect(), rr = row.getBoundingClientRect();
      const rtl = document.documentElement.dir === 'rtl';
      const out = {
        w: Math.round(b.width), h: Math.round(b.height),
        top: +(ir.top - b.top).toFixed(1),
        end: +((rtl ? ir.left - b.left : b.right - ir.right)).toFixed(1),
        labelGap: +((rtl ? b.left - lr.right : lr.left - b.right)).toFixed(1),
        rowInset: +((rtl ? b.left - rr.left : rr.right - b.right)).toFixed(1),
        shadow: getComputedStyle(badge).boxShadow
      };
      badge.textContent = '';
      badge.classList.remove('flex');
      if (wasHidden) badge.classList.add('hidden');
      return out;
    };
    const badgeEn = await page.evaluate(measureBadge);
    check('unread badge sits on the icon', badgeEn.w === 16 && badgeEn.h === 16
      && Math.abs(badgeEn.top - 6) < 0.6 && Math.abs(badgeEn.end - 6) < 0.6
      && badgeEn.labelGap >= 3.5 && badgeEn.rowInset >= 15, JSON.stringify(badgeEn));
    await page.evaluate(() => { state.lang = 'ar'; applyI18n(); });
    const badgeRtl = await page.evaluate(measureBadge);
    check('unread badge mirrors in Arabic', Math.abs(badgeRtl.end - 6) < 0.6
      && badgeRtl.labelGap >= 3.5 && badgeRtl.rowInset >= 15, JSON.stringify(badgeRtl));
    await page.evaluate(() => { state.lang = 'en'; applyI18n(); });
    await page.keyboard.press('Escape');

    check('shortcut drawer closed means inert', await page.evaluate(() => document.getElementById('appsDrawer').inert === true));
    check('engine reel spells DuckDuckGo', await page.evaluate(() =>
      (document.querySelector('#engineReel [data-engine="duckduckgo"]') || {}).textContent.trim() === 'DuckDuckGo'));

    // Windows: several stay open, backdrops are clear, controls drag and minimize.
    await page.evaluate(() => {
      document.getElementById('settingsBtn').click();
      document.getElementById('infoBtn').click();
    });
    await page.waitForTimeout(250);
    const multi = await page.evaluate(() => {
      const s = document.getElementById('settingsModal');
      const a = document.getElementById('aboutModal');
      const st = getComputedStyle(s);
      return {
        settingsInert: s.inert, aboutInert: a.inert,
        bg: st.backgroundColor, blur: st.backdropFilter,
        sz: Number(s.style.zIndex), az: Number(a.style.zIndex),
        mins: document.querySelectorAll('#settingsModal .window-min, #aboutModal .window-min').length
      };
    });
    check('multiple windows stay open with no blurred backdrop',
      !multi.settingsInert && !multi.aboutInert && !/blur/.test(multi.blur || '')
        && /rgba\(0, 0, 0, 0\)|transparent/.test(multi.bg) && multi.mins === 2,
      JSON.stringify(multi));
    check('the newest window is on top', multi.az >= multi.sz, JSON.stringify({ settings: multi.sz, about: multi.az }));
    const centered = await page.evaluate(() => {
      const r = document.querySelector('#settingsModal > div').getBoundingClientRect();
      return { l: Math.round(r.left), r: Math.round(window.innerWidth - r.right), t: Math.round(r.top), b: Math.round(window.innerHeight - r.bottom) };
    });
    check('a window opens centred', Math.abs(centered.l - centered.r) < 2 && Math.abs(centered.t - centered.b) < 2, JSON.stringify(centered));
    const beforeDrag = await page.evaluate(() => document.querySelector('#settingsModal > div').style.translate);
    const titleBox = await page.locator('#settingsModal h3').boundingBox();
    await page.mouse.move(titleBox.x + 4, titleBox.y + 4);
    await page.mouse.down();
    await page.mouse.move(titleBox.x + 44, titleBox.y + 34, { steps: 4 });
    await page.mouse.up();
    const afterDrag = await page.evaluate(() => document.querySelector('#settingsModal > div').style.translate);
    check('a window can be dragged by its header', beforeDrag !== afterDrag && /px/.test(afterDrag),
      JSON.stringify({ before: beforeDrag, after: afterDrag }));
    await page.click('#settingsModal .window-min');
    await page.waitForTimeout(150);
    const minimized = await page.evaluate(() => ({
      inert: document.getElementById('settingsModal').inert,
      chip: !!document.querySelector('#windowTray [data-win="settingsModal"]')
    }));
    check('minimize parks the window in the tray', minimized.inert && minimized.chip, JSON.stringify(minimized));
    await page.click('#windowTray [data-win="settingsModal"]');
    await page.waitForTimeout(150);
    check('the tray restores the window', await page.evaluate(() => document.getElementById('settingsModal').inert === false));
    await page.evaluate(() => {
      window.GaidridModals.close('aboutModal');
      window.GaidridModals.close('settingsModal');
    });

    // Shortcuts is a window too.
    await page.click('#appsDrawerBtn');
    await page.waitForFunction(
      () => getComputedStyle(document.getElementById('appsDrawer')).opacity === '1',
      null,
      { timeout: 2000 }
    ).catch(() => {});
    const drawerWin = await page.evaluate(() => {
      const d = document.getElementById('appsDrawer');
      const b = d.getBoundingClientRect();
      return { min: !!d.querySelector('.window-min'), radius: getComputedStyle(d).borderTopLeftRadius, opacity: getComputedStyle(d).opacity, w: b.width, h: b.height, vw: window.innerWidth, vh: window.innerHeight };
    });
    check('shortcuts opens as a window with controls',
      drawerWin.min && parseFloat(drawerWin.radius) >= 20 && parseFloat(drawerWin.opacity) >= 0.99
        && drawerWin.w < drawerWin.vw && drawerWin.h < drawerWin.vh,
      JSON.stringify(drawerWin));
    const drawerBefore = await page.evaluate(() => document.getElementById('appsDrawer').style.translate);
    const drawerTitle = await page.locator('#appsDrawer h3').boundingBox();
    await page.mouse.move(drawerTitle.x + 4, drawerTitle.y + 4);
    await page.mouse.down();
    await page.mouse.move(drawerTitle.x - 36, drawerTitle.y + 24, { steps: 4 });
    await page.mouse.up();
    const drawerAfter = await page.evaluate(() => document.getElementById('appsDrawer').style.translate);
    check('the shortcuts window drags', drawerBefore !== drawerAfter && /px/.test(drawerAfter),
      JSON.stringify({ before: drawerBefore, after: drawerAfter }));
    await page.click('#closeDrawerBtn');
    await page.waitForTimeout(150);

    // Command palette: the pill advertises the shortcut and onboarding
    // mentions it, so a new user can discover it without being told.
    const paletteHint = await page.evaluate(() => {
      const b = document.getElementById('paletteHint');
      const ob = document.querySelector('[data-i18n="ob_4"]');
      return { shown: !!b && b.getClientRects().length > 0, text: b ? b.textContent.trim() : '', ob: ob ? ob.textContent.trim() : '' };
    });
    check('palette shortcut is discoverable', paletteHint.shown && /Ctrl/.test(paletteHint.text) && paletteHint.ob.length > 0,
      JSON.stringify(paletteHint));
    await page.click('#paletteHint');
    check('palette hint opens the palette', await page.evaluate(() => window.GaidridModals.isOpen('paletteModal')));
    const palCentered = await page.evaluate(() => {
      const r = document.querySelector('#paletteModal > div').getBoundingClientRect();
      return { l: Math.round(r.left), r: Math.round(window.innerWidth - r.right), t: Math.round(r.top), b: Math.round(window.innerHeight - r.bottom) };
    });
    check('the palette opens centred', Math.abs(palCentered.l - palCentered.r) < 2 && Math.abs(palCentered.t - palCentered.b) < 2, JSON.stringify(palCentered));
    const paletteGroups = await page.evaluate(async () => {
      const titles = () => [...document.querySelectorAll('#paletteList .pal-group-h span')].map((s) => s.textContent.trim());
      await new Promise((r) => setTimeout(r, 50));
      const base = titles();
      await renderPalette('cats');
      await new Promise((r) => setTimeout(r, 50));
      const query = titles();
      return { base, query };
    });
    check('palette groups are Open/Search, with search last',
      paletteGroups.base.includes('Open') && !paletteGroups.base.includes('Workspace')
        && paletteGroups.query[paletteGroups.query.length - 1] === 'Search',
      JSON.stringify(paletteGroups));
    const paletteMetrics = await page.evaluate(async () => {
      await renderPalette('');
      await new Promise((r) => setTimeout(r, 50));
      const prev = state.themeMode;
      state.themeMode = 'light';
      applyTheme();
      const rgb = (s) => (s.match(/-?\d*\.?\d+/g) || []).map(Number).slice(0, 3);
      const ch = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const lum = (c) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const input = document.getElementById('paletteInput');
      const list = document.getElementById('paletteList');
      const card = document.querySelector('#paletteModal > div');
      const bg = rgb(getComputedStyle(card).backgroundColor);
      const sub = document.querySelector('.pal-sub');
      const head = document.querySelector('.pal-group-h');
      const out = {
        inputW: input.getBoundingClientRect().width,
        listW: list.getBoundingClientRect().width,
        padBottom: parseFloat(getComputedStyle(list).paddingBottom),
        mask: getComputedStyle(list).maskImage || getComputedStyle(list).webkitMaskImage,
        subColor: getComputedStyle(sub).color,
        subRatio: Math.round(ratio(rgb(getComputedStyle(sub).color), bg) * 100) / 100,
        headColor: getComputedStyle(head).color,
        headRatio: Math.round(ratio(rgb(getComputedStyle(head).color), bg) * 100) / 100
      };
      state.themeMode = prev;
      applyTheme();
      return out;
    });
    check('palette list matches the input width, ends with 8px padding and fades',
      Math.abs(paletteMetrics.listW - paletteMetrics.inputW) < 0.5 && Math.abs(paletteMetrics.padBottom - 8) < 0.5
        && paletteMetrics.mask && paletteMetrics.mask !== 'none',
      JSON.stringify({ input: paletteMetrics.inputW, list: paletteMetrics.listW, pad: paletteMetrics.padBottom, mask: paletteMetrics.mask }));
    check('palette secondary text reaches 4.5:1',
      paletteMetrics.subRatio >= 4.5 && paletteMetrics.headRatio >= 4.5,
      JSON.stringify({ sub: paletteMetrics.subColor, subRatio: paletteMetrics.subRatio, head: paletteMetrics.headColor, headRatio: paletteMetrics.headRatio }));
    await page.keyboard.press('Escape');

    // First run: permission-backed widgets are off, so no dashed placeholder
    // is rendered for a section the user never enabled.
    const firstRun = await page.evaluate(() => {
      renderTopSites();
      renderBookmarks();
      renderWorkspaces();
      const placeholders = ['topSitesEnable', 'bkmEnable', 'wsEnable'].filter((id) => {
        const el = document.getElementById(id);
        return el && el.getClientRects().length > 0;
      });
      const pressed = ['showTopBtn', 'showBkmBtn', 'showWsBtn']
        .map((id) => document.getElementById(id).getAttribute('aria-pressed'));
      const row = document.getElementById('firstRunRow');
      const actions = row ? [...row.querySelectorAll('button')].filter((b) => b.getClientRects().length > 0).map((b) => b.textContent.trim()) : [];
      return { top: state.showTopSites, bkm: state.showBookmarks, ws: state.showWorkspaces, placeholders, pressed, rowShown: !!row && row.getClientRects().length > 0, actions };
    });
    check('fresh defaults match the rendered placeholders',
      firstRun.top === false && firstRun.bkm === false && firstRun.ws === false
        && firstRun.placeholders.length === 0 && firstRun.pressed.every((p) => p === 'false'),
      JSON.stringify(firstRun));
    check('first run offers real actions without opening settings',
      firstRun.rowShown && firstRun.actions.length >= 2, JSON.stringify(firstRun.actions));
    await page.click('#frAddShortcuts');
    check('first-run action opens the shortcut editor', await page.evaluate(() => window.GaidridModals.isOpen('addAppModal')));
    await page.click('#closeAddAppBtn');

    // Live suggestions: first use asks only for the selected engine's origin.
    await page.route('https://suggestqueries.google.com/**', (route) => {
      const q = new URL(route.request().url()).searchParams.get('q') || '';
      const body = q === 'zzzz' ? ['zzzz', []] : ['cat', ['cats', 'cat pictures']];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const permPatch = await page.evaluate(() => {
      window.__permCalls = [];
      try {
        chrome.permissions.request = (o, cb) => { window.__permCalls.push(o); cb(true); };
        return true;
      } catch (e) { return false; }
    });
    check('permission stub installs', permPatch);
    await page.fill('#searchInput', 'cat');
    await page.waitForTimeout(500);
    check('suggestions request only the engine origin', await page.evaluate(() => {
      const c = window.__permCalls;
      return c.length === 1 && c[0].origins && c[0].origins.length === 1 && c[0].origins[0] === 'https://suggestqueries.google.com/*';
    }), JSON.stringify(await page.evaluate(() => window.__permCalls)));
    check('live suggestions render', await page.evaluate(() =>
      [...document.querySelectorAll('#suggestionsList .suggestion-item')].some((el) => /cats/.test(el.textContent))));
    await page.fill('#searchInput', 'zzzz');
    await page.waitForTimeout(500);
    check('suggestions stay closed when only a repeat row would show', await page.evaluate(() =>
      document.getElementById('suggestionsBox').classList.contains('hidden')));
    await page.fill('#searchInput', '');
    // Declining hides the panel and explains why instead of leaving a dead row.
    await page.evaluate(() => {
      window.__permCalls = [];
      chrome.permissions.request = (o, cb) => { window.__permCalls.push(o); cb(false); };
      state.searchEngine = 'bing';
      document.getElementById('searchInput').value = '';
      document.getElementById('suggestionsBox').classList.add('hidden');
    });
    await page.fill('#searchInput', 'dog');
    await page.waitForTimeout(500);
    check('declined suggestions hide the panel', await page.evaluate(() =>
      document.getElementById('suggestionsBox').classList.contains('hidden')));
    check('declined suggestions explain why', await page.evaluate(() =>
      (document.getElementById('wsToast').textContent || '').trim().length > 0));
    await page.fill('#searchInput', '');

    // Settings modal + theme switching.
    await page.click('#settingsBtn');
    await page.waitForTimeout(400);
    check('settings modal opens', await page.evaluate(() => !document.getElementById('settingsModal').classList.contains('pointer-events-none')));
    const settingsNav = await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('#settingsTabs [role="tab"]')].map((b) => b.textContent.trim()),
      groups: [...document.querySelectorAll('[data-settings-group]')].map((g) => g.getAttribute('data-settings-group')),
      visible: [...document.querySelectorAll('[data-settings-group]')].filter((g) => !g.classList.contains('hidden')).map((g) => g.getAttribute('data-settings-group'))
    }));
    check('settings has one visible group per tab', settingsNav.tabs.length === 5 && settingsNav.groups.length === 5
      && settingsNav.visible.length === 1 && settingsNav.visible[0] === 'general', JSON.stringify(settingsNav));
    const settingsMetrics = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('#settingsTabs .settings-tab')].map((b) => Math.round(b.getBoundingClientRect().height));
      const rgb = window.__toRgb;
      const ch = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const lum = (c) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const h4 = document.querySelector('[data-settings-group="general"] h4[data-i18n="sec_general"]');
      h4.style.transition = 'none';
      const prev = { accent: state.accent, themeMode: state.themeMode };
      state.themeMode = 'light';
      applyTheme();
      const bg = rgb(getComputedStyle(document.querySelector('#settingsModal > div')).backgroundColor);
      const ratios = {};
      for (const a of ['blue', 'teal', 'green', 'purple', 'pink', 'orange', 'red', 'navy']) {
        state.accent = a;
        applyTheme();
        ratios[a] = Math.round(ratio(rgb(getComputedStyle(h4).color), bg) * 100) / 100;
      }
      Object.assign(state, prev);
      applyTheme();
      return { tabs, minRatio: Math.min(...Object.values(ratios)), ratios };
    });
    check('settings tabs are 32px tall', settingsMetrics.tabs.every((h) => h >= 32), JSON.stringify(settingsMetrics.tabs));
    check('settings section headings reach 4.5:1', settingsMetrics.minRatio >= 4.5,
      JSON.stringify(settingsMetrics.ratios));
    await page.click('[data-settings-tab="home"]');
    check('settings tab reaches its group in one click', await page.evaluate(() =>
      [...document.querySelectorAll('[data-settings-group]')].filter((g) => !g.classList.contains('hidden')).map((g) => g.getAttribute('data-settings-group')).join() === 'home'
      && document.getElementById('sectionRows').getClientRects().length > 0));
    const dividerState = await page.evaluate(async () => {
      const out = {};
      for (const tab of ['home', 'widgets', 'data', 'appearance', 'general']) {
        document.querySelector('[data-settings-tab="' + tab + '"]').click();
        await new Promise((r) => setTimeout(r, 20));
        out[tab] = [...document.querySelectorAll('[data-settings-group]:not(.hidden) > .overlay-divider')]
          .map((el) => getComputedStyle(el).borderTopWidth);
      }
      document.querySelector('[data-settings-tab="general"]').click();
      return out;
    });
    check('no divider above the first section of a tab',
      Object.values(dividerState).every((ws) => ws.length === 0
        || (parseFloat(ws[0]) === 0 && ws.slice(1).every((v) => parseFloat(v) === 1))),
      JSON.stringify(dividerState));
    await page.click('[data-settings-tab="appearance"]');
    const touchSizes = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
      return {
        close: r(document.getElementById('closeSettingsBtn')),
        swatches: [...document.querySelectorAll('#accentSwatches button')].map(r),
        info: r(document.getElementById('infoBtn')),
        markReadMin: getComputedStyle(document.getElementById('newsMarkRead')).minHeight
      };
    });
    check('window controls/info are 32/44px, mark-read 36px and swatches 32px',
      touchSizes.close[0] === 32 && touchSizes.close[1] === 32
        && touchSizes.swatches.every(([w, h]) => w === 32 && h === 32)
        && touchSizes.info[0] >= 44 && touchSizes.info[1] >= 44
        && parseFloat(touchSizes.markReadMin) >= 36,
      JSON.stringify(touchSizes));

    const swatchMetrics = await page.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 1200));
      const row = document.getElementById('accentSwatches');
      const first = row.querySelector('[data-accent]');
      const r = first.getBoundingClientRect();
      row.querySelector('[data-accent="pink"]').click();
      await wait();
      const sel = row.querySelector('[data-accent="pink"]');
      const ring = getComputedStyle(sel).boxShadow;
      const dot = sel.querySelector('.color-swatch-dot').getBoundingClientRect();
      const prev = state.themeMode;
      state.themeMode = 'dark';
      applyTheme();
      await wait();
      const n = row.querySelector('[data-accent="navy"]');
      const darkNavy = { border: getComputedStyle(n).borderTopColor, ring: getComputedStyle(n).boxShadow };
      state.themeMode = prev;
      applyTheme();
      const sb = sel.getBoundingClientRect();
      return {
        w: r.width, h: r.height, gap: parseFloat(getComputedStyle(row).gap),
        ring, dot: dot.width, checked: sel.getAttribute('aria-checked'),
        selW: sb.width, selH: sb.height,
        after: getComputedStyle(sel, '::after').content,
        wrap: getComputedStyle(row).flexWrap, darkNavy
      };
    });
    check('accent swatches use the shared 32px tile', swatchMetrics.w === 32 && swatchMetrics.h === 32
      && swatchMetrics.gap === 6 && swatchMetrics.dot === 12 && swatchMetrics.checked === 'true'
      && swatchMetrics.selW === 32 && swatchMetrics.selH === 32
      && (swatchMetrics.after === 'none' || swatchMetrics.after === 'normal')
      && swatchMetrics.wrap === 'nowrap', JSON.stringify(swatchMetrics));
    check('selected swatch ring is its own colour, not the accent',
      /219,\s*39,\s*119/.test(swatchMetrics.ring) && !/26,\s*115,\s*232/.test(swatchMetrics.ring),
      swatchMetrics.ring);
    check('navy swatch has a visible dark border', swatchMetrics.darkNavy.border !== 'rgba(0, 0, 0, 0)'
      && swatchMetrics.darkNavy.border !== 'transparent', JSON.stringify(swatchMetrics.darkNavy));
    const ringRatios = await page.evaluate(async () => {
      const row = document.getElementById('accentSwatches');
      row.querySelectorAll('.color-swatch').forEach((b) => { b.style.transition = 'none'; });
      const ch = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const lum = (c) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const panelBg = window.__toRgb(getComputedStyle(document.querySelector('#settingsModal > div')).backgroundColor);
      const alphaOf = (s) => { const m = String(s).match(/\/\s*([\d.]+)\s*\)/); return m ? parseFloat(m[1]) : 1; };
      const over = (fg, a, bg) => fg.map((c, i) => c * a + bg[i] * (1 - a));
      const out = {};
      for (const b of row.querySelectorAll('[data-accent]')) {
        b.click();
        await new Promise((r) => requestAnimationFrame(r));
        const sel = row.querySelector('[data-accent="' + b.getAttribute('data-accent') + '"]');
        const ring = (getComputedStyle(sel).boxShadow.match(/rgba?\([^)]*\)/) || [''])[0];
        const bg = getComputedStyle(sel).backgroundColor;
        const tile = over(window.__toRgb(bg), alphaOf(bg), panelBg);
        out[b.getAttribute('data-accent')] = { ratio: +ratio(window.__toRgb(ring), tile).toFixed(2), ring, bg };
      }
      return out;
    });
    check('every selected swatch ring reaches 3:1 against its tile',
      Object.values(ringRatios).every((v) => v.ratio >= 3),
      JSON.stringify(ringRatios));

    await page.evaluate(() => document.getElementById('openAddAppBtn').click());
    await page.waitForTimeout(100);
    const shortcutSwatches = await page.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 1200));
      const row = document.getElementById('appColorRow');
      const first = row.querySelector('[data-color]');
      const r = first.getBoundingClientRect();
      const key = [...row.querySelectorAll('[data-color]')].find((b) => /pink/.test(b.getAttribute('data-color'))).getAttribute('data-color');
      row.querySelector('[data-color="' + key + '"]').click();
      await wait();
      const sel = row.querySelector('[data-color="' + key + '"]');
      return {
        w: r.width, h: r.height, gap: parseFloat(getComputedStyle(row).gap),
        wrap: getComputedStyle(row).flexWrap,
        ring: getComputedStyle(sel).boxShadow,
        dot: sel.querySelector('.color-swatch-dot').getBoundingClientRect().width,
        checked: sel.getAttribute('aria-checked')
      };
    });
    check('shortcut colour picker uses the same swatch',
      shortcutSwatches.w === 32 && shortcutSwatches.h === 32 && shortcutSwatches.gap === 6
        && shortcutSwatches.dot === 12 && shortcutSwatches.checked === 'true'
        && shortcutSwatches.wrap === 'nowrap', JSON.stringify(shortcutSwatches));
    check('shortcut selected ring is the swatch colour',
      /219,\s*39,\s*119/.test(shortcutSwatches.ring), shortcutSwatches.ring);
    await page.click('#closeAddAppBtn');
    await page.click('#themeField');
    await page.click('#themeLight');
    await page.waitForTimeout(150);
    check('light theme applies', await page.evaluate(() => !document.documentElement.classList.contains('dark')));
    await page.click('#themeField');
    await page.click('#themeDark');
    await page.waitForTimeout(150);
    check('dark theme applies', await page.evaluate(() => document.documentElement.classList.contains('dark')));

    // Language / RTL.
    await page.click('[data-settings-tab="general"]');
    await page.click('#langField');
    await page.waitForSelector('button[data-langopt="ar"]', { state: 'visible' });
    await page.click('button[data-langopt="ar"]');
    await page.waitForTimeout(250);
    check('Arabic switches RTL', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'));
    const arPolish = await page.evaluate(() => ({
      chipDir: document.getElementById('paletteHint').getAttribute('dir'),
      chipText: document.getElementById('paletteHint').textContent.trim(),
      dockFont: parseFloat(getComputedStyle(document.querySelector('.nav-dock-label')).fontSize)
    }));
    check('Arabic keeps the Ctrl K chip LTR and the dock label readable',
      arPolish.chipDir === 'ltr' && /^CtrlK/.test(arPolish.chipText) && arPolish.dockFont >= 10,
      JSON.stringify(arPolish));
    check('Arabic About shows manifest version', (await page.locator('#aboutVersion').textContent()).includes(manifestVersion), manifestVersion);
    await page.click('#langField');
    await page.waitForSelector('button[data-langopt="en"]', { state: 'visible' });
    await page.click('button[data-langopt="en"]');
    await page.waitForTimeout(250);
    check('English restores LTR', await page.evaluate(() => document.documentElement.dir === 'ltr'));
    check('English About shows manifest version', (await page.locator('#aboutVersion').textContent()).includes(manifestVersion), manifestVersion);

    // News feeds: adding asks for that feed's origin only; deleting releases it.
    await page.click('[data-settings-tab="widgets"]');
    const feedUrl = 'https://api.open-meteo.com/gaidrid-test-feed.xml';
    await page.route(feedUrl, (route) => route.fulfill({
      status: 200, contentType: 'application/xml',
      body: '<?xml version="1.0"?><rss version="2.0"><channel><title>Gaidrid Test Feed</title>'
        + '<item><title>One</title><link>https://example.test/one</link></item></channel></rss>'
    }));
    await page.evaluate(() => {
      window.__permCalls = [];
      window.__removeCalls = [];
      chrome.permissions.request = (o, cb) => { window.__permCalls.push(o); cb(true); };
      chrome.permissions.remove = (o, cb) => { window.__removeCalls.push(o); cb(true); };
    });
    await page.fill('#newsFeedInput', feedUrl);
    await page.click('#newsFeedAdd');
    await page.waitForFunction(() => document.getElementById('newsFeedsList').textContent.includes('Gaidrid Test Feed'));
    check('adding a feed asks for that feed origin only', await page.evaluate(() => {
      const c = window.__permCalls;
      return c.length === 1 && c[0].origins.length === 1 && c[0].origins[0] === 'https://api.open-meteo.com/*';
    }), JSON.stringify(await page.evaluate(() => window.__permCalls)));
    await page.locator('#newsFeedsList [data-delfeed]').last().click();
    await page.waitForFunction(() => !document.getElementById('newsFeedsList').textContent.includes('Gaidrid Test Feed'));
    check('deleting the last feed releases its origin', await page.evaluate(() =>
      window.__removeCalls.length === 1 && window.__removeCalls[0].origins[0] === 'https://api.open-meteo.com/*'),
      JSON.stringify(await page.evaluate(() => window.__removeCalls)));

    const syncNotice = await page.evaluate(() => {
      const before = { warned: syncNoticeWarned, text: document.getElementById('syncNotice').textContent.trim() };
      syncWriteFailed({ message: 'QUOTA_BYTES_PER_ITEM quota exceeded' });
      const el = document.getElementById('syncNotice');
      const shown = !el.classList.contains('hidden') && el.textContent.trim().length > 0;
      document.getElementById('syncNoticeClose').click();
      return { before, shown, hiddenAfter: el.classList.contains('hidden'), after: { warned: syncNoticeWarned, text: el.textContent.trim() } };
    });
    check('sync quota rejection shows a dismissible notice', syncNotice.shown && syncNotice.hiddenAfter, JSON.stringify(syncNotice));

    await page.click('#closeSettingsBtn');
    await page.waitForTimeout(350);
    check('settings modal closes', await page.evaluate(() => document.getElementById('settingsModal').classList.contains('pointer-events-none')));

    const homeDefects = await page.evaluate(() => {
      chrome.permissions.contains = (o, cb) => cb(true);
      try { chrome.bookmarks.getTree = (cb) => cb([]); } catch (e) {}
      window.__bkmTree = { items: [], folders: [] };
      state.showBookmarks = true;
      renderBookmarks();
      const bkmHidden = document.getElementById('bookmarksWrap').classList.contains('hidden');
      state.showWorkspaces = true;
      state.workspaces = [];
      renderWorkspaces();
      const wsEmpty = document.getElementById('wsEmpty').classList.contains('hidden');
      const wsHead = document.querySelector('#workspacesWrap .workspaces-head .nt-section-label').classList.contains('hidden');
      state.tasks = [{ id: 'a', title: 'A', done: false }, { id: 'b', title: 'B', done: true }];
      state.pomoStats = {}; state.newsRead = []; state.workspaces = []; state.showDashboard = true;
      renderDashboard();
      const cells = [...document.querySelectorAll('#dashboardRows [data-dash-tool]')].map((b) => ({ tool: b.dataset.dashTool, text: b.textContent.trim() }));
      const dashBox = document.getElementById('dashboardRows').getBoundingClientRect().width;
      const dashTiles = [...document.querySelectorAll('#dashboardRows [data-dash-tool]')].reduce((n, el) => n + el.getBoundingClientRect().width, 0);
      const tasksCell = document.querySelector('#dashboardRows [data-dash-tool="tasks"]');
      if (tasksCell) tasksCell.click();
      const opened = window.GaidridModals.isOpen('tasksModal');
      const ct = document.getElementById('closeTasksBtn');
      if (ct) ct.click();
      return { bkmHidden, wsEmpty, wsHead, cells, opened, dashFill: dashBox ? dashTiles / dashBox : 0 };
    });
    check('empty sections hide their heading and empty text',
      homeDefects.bkmHidden && homeDefects.wsEmpty && homeDefects.wsHead, JSON.stringify(homeDefects));
    check('Today cells are actionable and say what they mean',
      !homeDefects.cells.some((c) => c.tool === 'pomo')
        && homeDefects.cells.some((c) => c.tool === 'tasks' && /left/.test(c.text) && !/\d+\/\d+/.test(c.text))
        && homeDefects.opened,
      JSON.stringify(homeDefects.cells));
    check('two Today tiles fill the row', homeDefects.dashFill > 0.9, 'fill ' + homeDefects.dashFill.toFixed(2));

    // Tab manager: the permission gate is a real button, and the actions that
    // need a selection are disabled with none.
    await page.evaluate(() => {
      chrome.permissions.contains = (o, cb) => cb(false);
      openTabManager();
    });
    await page.waitForTimeout(250);
    const tmSizes = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
      const st = getComputedStyle(document.getElementById('tmSettingsBtn'));
      return {
        gate: r(document.getElementById('tmSettingsBtn')),
        padX: parseFloat(st.paddingLeft),
        disabled: ['tmSaveBtn', 'tmSaveCloseBtn', 'tmCloseSelBtn'].map((id) => document.getElementById(id).disabled)
      };
    });
    check('tab manager gate is 36px and selection actions are disabled',
      tmSizes.gate.h >= 36 && tmSizes.padX >= 14 && tmSizes.disabled.every(Boolean), JSON.stringify(tmSizes));
    const tmRow = await page.evaluate(() => {
      const list = document.getElementById('tmList');
      list.classList.remove('hidden');
      list.innerHTML = '<label data-tm-row="1" data-tm-key="k1" data-tm-id="7" data-tm-url="https://example.test" tabindex="-1" class="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200"><input type="checkbox" data-tm-key="k1" class="w-4 h-4 shrink-0"><span class="flex-1 min-w-0"><span class="block text-xs font-medium truncate">A long tab title for layout checks</span><span class="block text-[10px] text-gray-400 truncate">example.test</span></span></label>';
      const row = list.querySelector('[data-tm-row]');
      const title = row.querySelector('.text-xs');
      const rr = row.getBoundingClientRect();
      const tr = title.getBoundingClientRect();
      return { w: Math.round(rr.width), h: Math.round(rr.height), titleW: Math.round(tr.width), titleText: title.textContent.trim() };
    });
    check('tab manager rows are full-width and show the title',
      tmRow.w > 200 && tmRow.h >= 36 && tmRow.titleW > 150, JSON.stringify(tmRow));
    await page.click('#tmCloseBtn');

    // Tasks: clear/delete/checkbox targets.
    await page.evaluate(() => {
      openTasks();
      state.tasks = [{ id: '1', text: 'One', done: false }, { id: '2', text: 'Two', done: true }];
      paintTasks();
    });
    await page.waitForTimeout(100);
    const taskSizes = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
      return {
        clear: r(document.getElementById('tasksClearBtn')),
        clearPad: parseFloat(getComputedStyle(document.getElementById('tasksClearBtn')).paddingLeft),
        toggle: r(document.querySelector('[data-tasktoggle]')),
        del: r(document.querySelector('[data-taskdel]'))
      };
    });
    check('task controls use the ladder',
      taskSizes.clear.h >= 32 && taskSizes.clearPad >= 8
        && taskSizes.toggle.w >= 24 && taskSizes.toggle.h >= 24
        && taskSizes.del.w >= 32 && taskSizes.del.h >= 32, JSON.stringify(taskSizes));
    await page.click('#closeTasksBtn');

    // Notes: no saved claim before the first edit, then Saving → Saved.
    await page.evaluate(() => openNotes());
    const notes0 = await page.evaluate(() => ({
      text: document.getElementById('notesSaved').textContent,
      hidden: document.getElementById('notesSaved').classList.contains('hidden')
    }));
    check('notes makes no saved claim before typing', notes0.hidden && notes0.text === '', JSON.stringify(notes0));
    await page.fill('#notesArea', 'hello');
    const notes1 = await page.evaluate(() => ({
      text: document.getElementById('notesSaved').textContent,
      hidden: document.getElementById('notesSaved').classList.contains('hidden')
    }));
    check('notes says Saving while a write is in flight', !notes1.hidden && /Saving/i.test(notes1.text), JSON.stringify(notes1));
    await page.waitForTimeout(800);
    const notes2 = await page.evaluate(() => document.getElementById('notesSaved').textContent);
    check('notes says Saved only after the write', /Saved/i.test(notes2), notes2);
    await page.click('#closeNotesBtn');

    // Focus timer: Start / Pause / Resume, persistence, durations, break skip.
    await page.evaluate(() => document.getElementById('pomoBtn').click());
    const pomoSizes = await page.evaluate(() => ['pomoToggle', 'pomoReset'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().height)));
    check('focus timer: Start and Reset control heights', pomoSizes[0] >= 36 && pomoSizes[1] === 32, JSON.stringify(pomoSizes));
    const focusStart = await page.evaluate(() => {
      const d = document.querySelector('#pomoDurations [data-pomo-min="15"]');
      d.click();
      document.getElementById('pomoToggle').click();
      return {
        label: document.getElementById('pomoToggleLabel').textContent.trim(),
        endsAt: state.pomoEndsAt, running: state.pomoRunning, duration: state.pomoDuration,
        chip: (document.querySelector('#windowTray [data-win="pomoModal"] .window-tray-label') || {}).textContent || '',
        menu: (document.getElementById('pomoMenuTime') || {}).textContent || ''
      };
    });
    check('focus timer: Start becomes Pause, sets endsAt and shows mm:ss in tray and Tools',
      focusStart.label === 'Pause' && focusStart.running && focusStart.endsAt > Date.now()
        && focusStart.duration === 15 && /\d\d:\d\d/.test(focusStart.chip) && /\d\d:\d\d/.test(focusStart.menu),
      JSON.stringify(focusStart));
    const focusReload = await page.evaluate(() => ({ endsAt: state.pomoEndsAt, running: state.pomoRunning }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#searchInput', { state: 'visible', timeout: 15000 });
    await page.evaluate(() => {
      const b = document.getElementById('onboardDoneBtn');
      const m = document.getElementById('onboardModal');
      if (b && m && !m.classList.contains('opacity-0')) b.click();
      chrome.permissions.contains = (o, cb) => cb(true);
      try { chrome.bookmarks.getTree = (cb) => cb([]); } catch (e) {}
    });
    const focusAfterReload = await page.evaluate(() => ({ endsAt: state.pomoEndsAt, running: state.pomoRunning, label: (document.getElementById('pomoToggleLabel') || {}).textContent || '' }));
    check('focus timer: running session and endsAt survive a reload',
      focusAfterReload.running && focusAfterReload.endsAt === focusReload.endsAt && focusAfterReload.label === 'Pause',
      JSON.stringify({ before: focusReload, after: focusAfterReload }));
    const focusFinish = await page.evaluate(() => {
      state.tasks = [{ id: 't1', text: 'Ship the release', done: false }];
      state.activeTask = 't1';
      paintTasks();
      state.pomoEndsAt = Date.now() - 1000;
      pomoTick();
      return {
        mode: state.pomoMode, stats: (state.pomoStats || {})[pomoDayStr(new Date())],
        taskDone: taskList()[0].done, skipShown: !document.getElementById('pomoSkip').classList.contains('hidden'),
        label: document.getElementById('pomoToggleLabel').textContent.trim()
      };
    });
    check('focus timer: finish credits the active task and offers break skip',
      focusFinish.mode === 'break' && focusFinish.stats >= 1 && focusFinish.taskDone && focusFinish.skipShown,
      JSON.stringify(focusFinish));
    const afterSkip = await page.evaluate(() => {
      document.getElementById('pomoSkip').click();
      return { mode: state.pomoMode, running: state.pomoRunning, label: document.getElementById('pomoToggleLabel').textContent.trim(), time: document.getElementById('pomoTime').textContent.trim() };
    });
    check('focus timer: skip break returns to a ready focus session',
      afterSkip.mode === 'focus' && !afterSkip.running && afterSkip.label === 'Start' && afterSkip.time === '15:00',
      JSON.stringify(afterSkip));
    await page.evaluate(() => window.GaidridModals.close('pomoModal'));

    // Sports: 32px tabs in a 40px strip, league chips on an even grid.
    await page.evaluate(() => document.getElementById('sportsBtn').click());
    await page.waitForTimeout(150);
    const sportsLayout = await page.evaluate(() => {
      const strip = document.querySelector('#sportsModal [role="tablist"]');
      const tabs = [...strip.querySelectorAll('[role="tab"]')].map((el) => Math.round(el.getBoundingClientRect().height));
      const chips = [...document.querySelectorAll('#sportsLeagues [data-league]')].map((el) => {
        const b = el.getBoundingClientRect();
        return { w: Math.round(b.width), top: Math.round(b.top) };
      });
      return {
        strip: Math.round(strip.getBoundingClientRect().height),
        tabs,
        rows: new Set(chips.map((c) => c.top)).size,
        widths: new Set(chips.map((c) => c.w)).size
      };
    });
    check('sports tabs are 32px in a 40px strip', sportsLayout.strip >= 40 && sportsLayout.tabs.every((h) => h >= 32),
      JSON.stringify(sportsLayout));
    check('sports league chips share one grid', sportsLayout.rows <= 3 && sportsLayout.widths === 1,
      JSON.stringify({ rows: sportsLayout.rows, widths: sportsLayout.widths }));
    await page.click('#closeSportsBtn');

    // News: 448px overlay, and no "mark all read" when there is nothing to mark.
    await page.evaluate(() => document.getElementById('newsBtn').click());
    await page.waitForTimeout(250);
    const newsPermState = await page.evaluate(() => ({
      w: Math.round(document.querySelector('#newsModal > div').getBoundingClientRect().width),
      markHidden: document.getElementById('newsMarkRead').classList.contains('hidden')
    }));
    check('news overlay is 448px and hides mark-all in the permission state',
      newsPermState.w <= 449 && newsPermState.markHidden, JSON.stringify(newsPermState));
    await page.evaluate(() => { chrome.permissions.contains = (o, cb) => cb(true); });
    await page.click('#newsRefreshBtn');
    await page.waitForTimeout(900);
    check('mark-all stays hidden when every feed fails',
      await page.evaluate(() => document.getElementById('newsMarkRead').classList.contains('hidden')));
    await page.click('#closeNewsBtn');

    // Info pill has the same hover lift as the weather pill.
    await page.evaluate(() => { state.themeMode = 'light'; applyTheme(); });
    const infoBefore = await page.evaluate(() => getComputedStyle(document.getElementById('infoBtn')).backgroundColor);
    await page.hover('#infoBtn');
    const infoAfter = await page.evaluate(() => getComputedStyle(document.getElementById('infoBtn')).backgroundColor);
    check('info pill has a hover state', infoAfter !== infoBefore && /255, 255, 255/.test(infoAfter),
      JSON.stringify({ before: infoBefore, after: infoAfter }));

    // Control inventory: every button in every panel is on the 32/36/44
    // ladder. Toggle tracks (a knob child) and colour swatches are separate
    // components with their own rules.
    const controlAudit = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const closeAll = () => { let n = 0; while (window.GaidridModals.depth() && n++ < 12) window.GaidridModals.closeTop(); };
      const out = {};
      const openRoot = () => [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')]
        .find((d) => !d.hasAttribute('inert') && !d.hasAttribute('aria-hidden')) || document;
      const offenders = [];
      const audit = (name, root) => {
        const hs = {};
        [...(root || document).querySelectorAll('button')].filter((el) => el.getClientRects().length
          && !el.classList.contains('color-swatch') && !el.querySelector(':scope > div'))
          .forEach((el) => {
            const h = Math.round(el.getBoundingClientRect().height);
            hs[h] = (hs[h] || 0) + 1;
            if (![32, 36, 44].includes(h)) offenders.push({ panel: name, h, id: el.id, cls: String(el.className).slice(0, 50), text: el.textContent.trim().slice(0, 22) });
          });
        out[name] = hs;
      };
      audit('page');
      document.getElementById('settingsBtn').click(); await wait(60); audit('settings', openRoot()); closeAll();
      openPalette(); await wait(60); audit('palette', openRoot()); closeAll();
      document.getElementById('sportsBtn').click(); await wait(80); audit('sports', openRoot()); closeAll();
      document.getElementById('newsBtn').click(); await wait(80); audit('news', openRoot()); closeAll();
      document.getElementById('tasksBtn').click(); await wait(40); audit('tasks', openRoot()); closeAll();
      document.getElementById('notesBtn').click(); await wait(40); audit('notes', openRoot()); closeAll();
      document.getElementById('pomoBtn').click(); await wait(40); audit('focus', openRoot()); closeAll();
      document.getElementById('openAddAppBtn').click(); await wait(40); audit('add-shortcut', openRoot()); closeAll();
      openPromptModal({ title: 'Rename', value: 'x' }, () => {}); await wait(40); audit('prompt', openRoot()); closeAll();
      chrome.permissions.contains = (o, cb) => cb(false);
      openTabManager(); await wait(120); audit('tab-manager', openRoot()); closeAll();
      out.offenders = offenders;
      return out;
    });
    const { offenders, ...panels } = controlAudit;
    const offLadder = Object.entries(panels).flatMap(([panel, hs]) =>
      Object.keys(hs).filter((h) => ![32, 36, 44].includes(+h)).map((h) => panel + ':' + h + 'px×' + hs[h]));
    check('every panel control is on the 32/36/44 ladder', offLadder.length === 0,
      JSON.stringify({ offLadder, offenders }));

    // Shortcuts drawer: closed means inert, so Tab cannot enter it.
    check('closed shortcuts drawer is inert', await page.evaluate(() => document.getElementById('appsDrawer').inert === true));
    await page.click('#appsDrawerBtn');
    await page.waitForTimeout(400);
    check('shortcuts drawer opens', await page.evaluate(() =>
      !document.getElementById('appsDrawer').classList.contains('translate-x-full')
      && document.getElementById('appsDrawer').inert === false));
    await page.click('#closeDrawerBtn');
    await page.waitForTimeout(350);
    check('shortcuts drawer closes inert', await page.evaluate(() =>
      document.getElementById('appsDrawer').classList.contains('translate-x-full')
      && document.getElementById('appsDrawer').inert === true));

    // About dialog (including the rights links added in Phase 1).
    await page.click('#infoBtn');
    await page.waitForTimeout(300);
    check('About displays manifest version', (await page.locator('#aboutVersion').textContent()).includes(manifestVersion), manifestVersion);
    check('About links resolve', await page.evaluate(() => ['LICENSE', 'NOTICE', 'PRIVACY.md']
      .every((p) => { const a = document.querySelector('#aboutModal a[href="' + p + '"]'); return a && a.textContent.trim(); })));

    // Context menu: one component, native menus preserved where the browser
    // owns the interaction, and every edge stays inside the viewport.
    const closeAllWindows = () => page.evaluate(async () => {
      const flush = () => new Promise((r) => setTimeout(r, 12));
      try { localStorage.removeItem('gaidrid-win-pos-v1'); } catch (e) {}
      for (let pass = 0; pass < 30; pass++) {
        let n = 0;
        while (window.GaidridModals && window.GaidridModals.depth() && n++ < 30) window.GaidridModals.closeTop();
        const chip = document.querySelector('#windowTray .window-tray-chip.is-minimized');
        if (!chip) break;
        chip.click();
        await flush();
      }
      const tray = document.getElementById('windowTray');
      if (tray) { tray.innerHTML = ''; tray.classList.add('hidden'); }
    });
    const openMenuAt = async (x, y) => {
      await page.evaluate(([px, py]) => {
        document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: px, clientY: py }));
      }, [x, y]);
      await page.waitForTimeout(120);
    };

    // Windows: cascade, drag clamping, and resize re-clamping.
    await page.setViewportSize({ width: 1440, height: 900 });
    await closeAllWindows();
    await page.evaluate(() => ['settingsBtn', 'tasksBtn', 'notesBtn', 'pomoBtn'].forEach((id) => document.getElementById(id).click()));
    await page.waitForTimeout(350);
    await page.evaluate(() => localStorage.removeItem('gaidrid-win-pos-v1'));
    await closeAllWindows();
    const eightIds = ['settingsModal', 'tasksModal', 'notesModal', 'pomoModal', 'sportsModal', 'newsModal', 'aboutModal', 'tabManagerModal'];
    await page.evaluate(() => ['settingsBtn', 'tasksBtn', 'notesBtn', 'pomoBtn', 'sportsBtn', 'newsBtn', 'infoBtn', 'tabsBtn']
      .forEach((id) => document.getElementById(id).click()));
    await page.waitForTimeout(500);
    const stack = await page.evaluate(async (ids) => {
      const headerWidth = (win) => {
        const head = win.querySelector('.window-head');
        if (!head) return 0;
        const hr = head.getBoundingClientRect();
        const left = Math.max(hr.left, 0);
        const right = Math.min(hr.right, innerWidth);
        if (right <= left) return 0;
        let best = 0;
        [0.25, 0.5, 0.75].forEach((fy) => {
          let run = 0;
          for (let x = left; x <= right; x += 4) {
            const hit = document.elementFromPoint(x, hr.top + hr.height * fy);
            const owner = hit && hit.closest('[role="dialog"], #appsDrawer, #weatherPanel');
            if (owner === win) { run += 4; best = Math.max(best, run); } else run = 0;
          }
        });
        return best;
      };
      const out = { chips: [...document.querySelectorAll('#windowTray [data-win]')].map((b) => b.dataset.win), steps: [] };
      for (const id of ids) {
        const chip = document.querySelector('#windowTray [data-win="' + id + '"]');
        if (!chip) { out.steps.push({ id, chip: false }); continue; }
        chip.click();
        await new Promise((r) => setTimeout(r, 35));
        const openIds = ids.filter((other) => !document.getElementById(other).inert);
        out.steps.push({
          id,
          chip: true,
          raised: !document.getElementById(id).inert,
          open: openIds.map((other) => [other, headerWidth(document.getElementById(other))])
        });
      }
      out.headerRaises = [];
      for (const id of ids) {
        const win = document.getElementById(id);
        if (win.inert) continue;
        const head = win.querySelector('.window-head');
        if (!head) continue;
        const hr = head.getBoundingClientRect();
        let point = null;
        for (const fy of [0.25, 0.5, 0.75]) {
          for (let x = Math.max(hr.left, 0); x < Math.min(hr.right, innerWidth); x += 4) {
            const hit = document.elementFromPoint(x, hr.top + hr.height * fy);
            const owner = hit && hit.closest('[role="dialog"], #appsDrawer, #weatherPanel');
            if (owner === win) { point = { x, y: hr.top + hr.height * fy }; break; }
          }
          if (point) break;
        }
        if (!point) continue;
        head.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, pointerId: 1 }));
        head.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, pointerId: 1 }));
        await new Promise((r) => setTimeout(r, 30));
        out.headerRaises.push({
          id,
          bad: ids.filter((other) => !document.getElementById(other).inert && headerWidth(document.getElementById(other)) < 44)
            .map((other) => [other, headerWidth(document.getElementById(other))])
        });
      }
      // Deterministic worst case: pile every open window on one spot, then
      // raise the widest window by its header. The raise path itself must
      // restore reachability, not only the tray-chip path.
      if (document.getElementById('tabManagerModal').inert) {
        const chip = document.querySelector('#windowTray [data-win="tabManagerModal"]');
        if (chip) { chip.click(); await new Promise((r) => setTimeout(r, 40)); }
      }
      ids.filter((id) => !document.getElementById(id).inert).forEach((id) => {
        const card = document.querySelector('#' + id + ' > div') || document.getElementById(id);
        if (card) card.style.translate = '0px 0px';
      });
      const big = document.getElementById('tabManagerModal');
      const bigHead = big.querySelector('.window-head');
      const br = bigHead.getBoundingClientRect();
      bigHead.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: br.left + 5, clientY: br.top + 5, pointerId: 2 }));
      bigHead.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: br.left + 5, clientY: br.top + 5, pointerId: 2 }));
      await new Promise((r) => setTimeout(r, 50));
      out.forcedRaise = {
        bad: ids.filter((id) => !document.getElementById(id).inert && headerWidth(document.getElementById(id)) < 44)
          .map((id) => [id, headerWidth(document.getElementById(id))])
      };
      return out;
    }, eightIds);
    const everyStepReachable = stack.steps.every((s) => s.chip && s.raised
      && (s.open || []).every(([, width]) => width >= 44));
    const everyHeaderRaiseSafe = stack.headerRaises.length > 0 && stack.headerRaises.every((s) => s.bad.length === 0);
    const forcedRaiseSafe = stack.forcedRaise && stack.forcedRaise.bad.length === 0;
    check('eight windows, including the tab manager, stay reachable from the tray and header raises',
      everyStepReachable && everyHeaderRaiseSafe && forcedRaiseSafe && eightIds.every((id) => stack.chips.includes(id)),
      JSON.stringify(stack));

    await closeAllWindows();
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(120);
    const vp = page.viewportSize();
    const dragged = {};
    for (const edge of ['right', 'left', 'bottom', 'top']) {
      await page.evaluate(() => window.GaidridWindows.recentre('settingsModal'));
      await page.waitForTimeout(30);
      const box = await page.locator('#settingsModal .window-title').boundingBox();
      const tx = edge === 'right' ? vp.width - 2 : edge === 'left' ? 2 : box.x + 20;
      const ty = edge === 'bottom' ? vp.height - 2 : edge === 'top' ? 2 : box.y + 20;
      await page.mouse.move(box.x + 8, box.y + 8);
      await page.mouse.down();
      await page.mouse.move(tx, ty, { steps: 6 });
      await page.mouse.up();
      dragged[edge] = await page.evaluate(() => {
        const h = document.querySelector('#settingsModal .window-head').getBoundingClientRect();
        return {
          left: Math.round(h.left), right: Math.round(h.right), top: Math.round(h.top), bottom: Math.round(h.bottom),
          vw: innerWidth, vh: innerHeight,
          width: Math.round(Math.min(h.right, innerWidth) - Math.max(h.left, 0)),
          height: Math.round(Math.min(h.bottom, innerHeight) - Math.max(h.top, 0))
        };
      });
    }
    check('dragging to every edge keeps the header itself visible',
      Object.values(dragged).every((d) => d.width >= 239 && d.height >= 43), JSON.stringify(dragged));

    await page.evaluate(() => ['tasksBtn', 'notesBtn', 'pomoBtn'].forEach((id) => document.getElementById(id).click()));
    await page.waitForTimeout(200);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.waitForTimeout(180);
    const resized = await page.evaluate(() => ['settingsModal', 'tasksModal', 'notesModal', 'pomoModal']
      .filter((id) => !document.getElementById(id).inert)
      .map((id) => {
        const h = document.querySelector('#' + id + ' .window-head').getBoundingClientRect();
        return { id, left: Math.round(h.left), right: Math.round(h.right),
          width: Math.round(Math.min(h.right, innerWidth) - Math.max(h.left, 0)),
          top: Math.round(h.top), bottom: Math.round(h.bottom), vw: innerWidth, vh: innerHeight };
      }));
    check('resize re-clamps every open window header at 1100px',
      resized.length >= 1 && resized.every((w) => w.width >= 239 && w.top <= w.vh - 44),
      JSON.stringify(resized));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(220);
    const stacked = await page.evaluate(() => {
      const panels = ['settingsModal', 'tasksModal', 'notesModal', 'pomoModal'].filter((id) => !document.getElementById(id).inert);
      const close = document.querySelector('#' + panels[0] + ' .window-head button[id^="close"], #' + panels[0] + ' .window-head .window-close');
      const r = close ? close.getBoundingClientRect() : { width: 0, height: 0 };
      const sw = document.querySelector('#' + panels[0] + ' .window-switch');
      const tr = document.getElementById('windowTray');
      return { panels,
        tray: tr ? getComputedStyle(tr).display : 'absent',
        switchShown: !!sw && getComputedStyle(sw).display !== 'none',
        close: [Math.round(r.width), Math.round(r.height)] };
    });
    const stackedGrab = await page.evaluate(() => {
      const id = ['settingsModal', 'tasksModal', 'notesModal', 'pomoModal'].find((x) => !document.getElementById(x).inert);
      const g = id && document.querySelector('#' + id + ' .window-grabber');
      const r = g ? g.getBoundingClientRect() : { height: 0 };
      return { id, grabH: Math.round(r.height), aria: g ? g.getAttribute('aria-label') : null };
    });
    check('a small viewport falls back to one sheet, a header switcher and no tray',
      stacked.panels.length === 1 && stacked.tray === 'none' && stacked.switchShown
        && (stacked.close[0] === 0 || stacked.close[1] === 0)
        && stackedGrab.grabH >= 44 && stackedGrab.aria === 'Close',
      JSON.stringify({ stacked, stackedGrab }));
    const switched = await page.evaluate(async () => {
      const openId = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].find((d) => !d.inert).id;
      const trigger = document.querySelector('#' + openId + ' .window-switch');
      if (!trigger) return { items: [], opened: false };
      trigger.click();
      await new Promise((r) => setTimeout(r, 40));
      const items = [...document.querySelectorAll('#contextMenu [data-ctx-id^="switch:"]')].map((b) => b.dataset.ctxId);
      const target = items.find((id) => id !== 'switch:' + openId);
      if (target) document.querySelector('[data-ctx-id="' + target + '"]').click();
      await new Promise((r) => setTimeout(r, 60));
      return { items, target, opened: !!target && !document.getElementById(target.slice(7)).inert };
    });
    check('the sheet header switcher reaches another window', switched.items.length >= 2 && switched.opened, JSON.stringify(switched));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(120);
    await closeAllWindows();

    await page.evaluate(() => { document.getElementById('settingsBtn').click(); document.getElementById('tasksBtn').click(); });
    await page.waitForTimeout(180);
    const trayBefore = await page.evaluate(() => { const t = document.getElementById('windowTray'); return t ? getComputedStyle(t).display : 'absent'; });
    await page.evaluate(() => window.GaidridWindows.minimize('tasksModal'));
    await page.waitForTimeout(120);
    const trayAfter = await page.evaluate(() => {
      const t = document.getElementById('windowTray');
      const chip = (id) => t && t.querySelector('[data-win="' + id + '"]');
      const bg = (id) => { const c = chip(id); return c ? getComputedStyle(c).backgroundColor : ''; };
      return {
        display: t ? getComputedStyle(t).display : 'absent',
        tasksMin: !!(chip('tasksModal') || {}).classList && chip('tasksModal').classList.contains('is-minimized'),
        settingsMin: !!(chip('settingsModal') || {}).classList && chip('settingsModal').classList.contains('is-minimized'),
        tasksBg: bg('tasksModal'), settingsBg: bg('settingsModal')
      };
    });
    check('desktop tray appears only with a minimised window and marks that chip',
      trayBefore === 'none' && trayAfter.display === 'flex' && trayAfter.tasksMin && !trayAfter.settingsMin
        && trayAfter.tasksBg !== trayAfter.settingsBg,
      JSON.stringify({ trayBefore, trayAfter }));
    await closeAllWindows();

    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(120);
    const openFocus = await page.evaluate(() => {
      const a = document.activeElement;
      const sw = document.querySelector('#settingsModal .window-switch');
      return { id: a.id, tag: a.tagName, min: a.classList.contains('window-min'),
        grabber: a.classList.contains('window-grabber'), silent: a.classList.contains('focus-silent'),
        switchShown: !!sw && getComputedStyle(sw).display !== 'none',
        outline: getComputedStyle(a).outlineStyle };
    });
    check('opening a window never focuses minimise or the grabber',
      !openFocus.min && !openFocus.grabber && !openFocus.switchShown && openFocus.outline === 'none', JSON.stringify(openFocus));
    await closeAllWindows();

    await page.evaluate(() => document.getElementById('openAddAppBtn').click());
    await page.waitForTimeout(120);
    const formChrome = await page.evaluate(() => ({
      min: !!document.querySelector('#addAppModal .window-min'),
      grabber: !!document.querySelector('#addAppModal .window-grabber'),
      chip: !!document.querySelector('#windowTray [data-win="addAppModal"]')
    }));
    check('a form question has no minimise, grabber or tray entry',
      !formChrome.min && !formChrome.grabber && !formChrome.chip, JSON.stringify(formChrome));
    await closeAllWindows();

    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(120);
    const divider = await page.evaluate(() => {
      const sticky = document.getElementById('settingsSticky');
      const head = sticky.querySelector('.window-head');
      const card = document.querySelector('#settingsModal > div');
      const sr = sticky.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      return { sticky: getComputedStyle(sticky).borderBottomWidth, head: getComputedStyle(head).borderBottomWidth,
        gapLeft: Math.round(sr.left - cr.left), gapRight: Math.round(cr.right - sr.right) };
    });
    check('the settings header draws one full-bleed divider',
      parseFloat(divider.sticky) === 1 && parseFloat(divider.head) === 0
        && Math.abs(divider.gapLeft - 1) <= 1 && Math.abs(divider.gapRight - 1) <= 1,
      JSON.stringify(divider));
    await closeAllWindows();

    const selectedStyles = await page.evaluate(async () => {
      const read = (el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, ring: s.boxShadow, color: s.color }; };
      document.getElementById('settingsBtn').click();
      await new Promise((r) => setTimeout(r, 80));
      const settingsTab = document.querySelector('#settingsTabs [aria-selected="true"]');
      const out = { settings: read(settingsTab) };
      window.GaidridModals.close('settingsModal');
      document.getElementById('sportsBtn').click();
      await new Promise((r) => setTimeout(r, 120));
      out.sportsTab = read(document.querySelector('#sportsModal [role="tab"][aria-selected="true"]'));
      out.sportsChip = read(document.querySelector('#sportsLeagues [data-league][aria-pressed="true"]'));
      window.GaidridModals.close('sportsModal');
      return out;
    });
    check('one selected treatment across tabs and chips',
      JSON.stringify(selectedStyles.settings) === JSON.stringify(selectedStyles.sportsTab)
        && JSON.stringify(selectedStyles.settings) === JSON.stringify(selectedStyles.sportsChip),
      JSON.stringify(selectedStyles));
    await closeAllWindows();
    await closeAllWindows();
    await page.evaluate(() => window.GaidridModals.open('notesModal'));
    await page.waitForTimeout(80);
    const textMenu = await page.evaluate(async () => {
      const ta = document.getElementById('notesArea');
      ta.focus();
      ta.value = 'hello world';
      ta.setSelectionRange(0, 5);
      chrome.permissions.contains = (o, cb) => cb(true);
      window.__clipReq = 0;
      chrome.permissions.request = (o, cb) => { window.__clipReq += 1; cb(true); };
      const original = navigator.clipboard;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => '', writeText: async () => {} } });
      const byId = (id) => document.querySelector('[data-ctx-id="' + id + '"]');
      const readMenu = async () => {
        const before = window.__clipReq;
        ta.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        const requestedInGesture = window.__clipReq > before;
        await new Promise((r) => setTimeout(r, 120));
        const m = document.getElementById('contextMenu');
        const out = {
          requestedInGesture,
          items: m ? [...m.querySelectorAll('.ctx-item')].map((b) => b.dataset.ctxId) : [],
          pasteDisabled: !!(byId('text:paste') || {}).disabled,
          plainDisabled: !!(byId('text:paste-plain') || {}).disabled,
          copyDisabled: !!(byId('text:copy') || {}).disabled,
          searchDisabled: !!(byId('text:search-selection') || {}).disabled,
          pasteLabel: (byId('text:paste') || {}).textContent || ''
        };
        if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
        return out;
      };
      const empty = await readMenu();
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => 'clipboard words', writeText: async () => {} } });
      const filled = await readMenu();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
      await new Promise((r) => setTimeout(r, 120));
      const plain = byId('text:paste-plain');
      if (plain) plain.click();
      await new Promise((r) => setTimeout(r, 30));
      const pasted = ta.value.includes('clipboard words');
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => { const err = new Error('blocked'); err.name = 'NotAllowedError'; throw err; }, writeText: async () => {} } });
      const blocked = await readMenu();
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: original });
      window.GaidridModals.close('notesModal');
      return { empty, filled, pasted, blocked };
    });
    check('context: text inputs get the text menu, with paste gated by the clipboard',
      ['text:cut', 'text:copy', 'text:paste', 'text:paste-plain', 'text:select-all', 'text:search-selection']
        .every((id) => textMenu.filled.items.includes(id))
        && textMenu.empty.requestedInGesture
        && textMenu.empty.pasteDisabled && textMenu.empty.plainDisabled
        && !textMenu.filled.pasteDisabled && !textMenu.filled.plainDisabled
        && !textMenu.filled.copyDisabled && !textMenu.filled.searchDisabled
        && textMenu.pasted
        && textMenu.blocked.pasteDisabled && /permission/i.test(textMenu.blocked.pasteLabel),
      JSON.stringify(textMenu));
    await closeAllWindows();

    const selectionMenu = await page.evaluate(async () => {
      chrome.permissions.contains = (o, cb) => cb(true);
      const prev = document.body.style.userSelect;
      document.body.style.userSelect = 'text';
      const p = document.createElement('p');
      p.textContent = 'selected words';
      document.body.appendChild(p);
      const range = document.createRange();
      range.selectNodeContents(p);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      p.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
      await new Promise((r) => setTimeout(r, 140));
      const m = document.getElementById('contextMenu');
      const out = {
        text: String(sel).trim(),
        items: m ? [...m.querySelectorAll('.ctx-item')].map((b) => b.dataset.ctxId) : [],
        searchDisabled: !!((m && m.querySelector('[data-ctx-id="text:search-selection"]')) || {}).disabled
      };
      sel.removeAllRanges();
      p.remove();
      document.body.style.userSelect = prev;
      if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
      return out;
    });
    check('context: a non-empty selection gets the text menu',
      selectionMenu.text === 'selected words' && selectionMenu.items.includes('text:search-selection')
        && !selectionMenu.searchDisabled, JSON.stringify(selectionMenu));

    const themeToggle = await page.evaluate(async () => {
      chrome.permissions.contains = (o, cb) => cb(true);
      const readMenu = async () => {
        document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 400, clientY: 400 }));
        await new Promise((r) => setTimeout(r, 160));
        return document.querySelector('[data-ctx-id="page:change-theme"]');
      };
      state.themeMode = 'light';
      applyTheme();
      const lightItem = await readMenu();
      const lightLabel = lightItem ? lightItem.textContent.trim() : '';
      if (lightItem) lightItem.click();
      await new Promise((r) => setTimeout(r, 30));
      const afterFirst = { dark: document.documentElement.classList.contains('dark'), mode: state.themeMode };
      const darkItem = await readMenu();
      const darkLabel = darkItem ? darkItem.textContent.trim() : '';
      if (darkItem) darkItem.click();
      await new Promise((r) => setTimeout(r, 30));
      const afterSecond = { dark: document.documentElement.classList.contains('dark'), mode: state.themeMode };
      return { lightLabel, darkLabel, afterFirst, afterSecond };
    });
    check('context: Change theme names the active theme and toggles light/dark only',
      /Light/.test(themeToggle.lightLabel) && /Dark/.test(themeToggle.darkLabel)
        && themeToggle.afterFirst.dark && themeToggle.afterFirst.mode === 'dark'
        && !themeToggle.afterSecond.dark && themeToggle.afterSecond.mode === 'light',
      JSON.stringify(themeToggle));
    await page.evaluate(() => { if (window.GaidridContextMenu) window.GaidridContextMenu.close(false); });

    const windowBody = await page.evaluate(async () => {
      chrome.permissions.contains = (o, cb) => cb(true);
      const read = async (target) => {
        const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 });
        target.dispatchEvent(ev);
        await new Promise((r) => setTimeout(r, 40));
        const m = document.getElementById('contextMenu');
        const action = m && m.querySelector('[data-ctx-id="window:action"]');
        const out = {
          prevented: ev.defaultPrevented,
          items: m ? [...m.querySelectorAll('.ctx-item')].map((b) => b.dataset.ctxId) : [],
          action: action ? action.textContent.trim() : ''
        };
        if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
        return out;
      };
      openTasks();
      state.tasks = [{ id: 'a', text: 'A', done: true }];
      paintTasks();
      const tasks = await read(document.getElementById('tasksList'));
      window.GaidridModals.close('tasksModal');
      document.getElementById('sportsBtn').click();
      await new Promise((r) => setTimeout(r, 120));
      const sports = await read(document.getElementById('sportsBody'));
      window.GaidridModals.close('sportsModal');
      return { tasks, sports };
    });
    check('context: a window body gets window controls plus its own action',
      windowBody.tasks.prevented && windowBody.sports.prevented
        && ['window:minimize', 'window:recentre', 'window:close'].every((id) => windowBody.tasks.items.includes(id) && windowBody.sports.items.includes(id))
        && /Clear completed/.test(windowBody.tasks.action) && /Refresh scores/.test(windowBody.sports.action),
      JSON.stringify(windowBody));

    const namedContexts = await page.evaluate(async () => {
      chrome.permissions.contains = (o, cb) => cb(true);
      const read = async (target) => {
        const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 60 });
        target.dispatchEvent(ev);
        await new Promise((r) => setTimeout(r, 160));
        const m = document.getElementById('contextMenu');
        const out = { prevented: ev.defaultPrevented, items: m ? [...m.querySelectorAll('.ctx-item')].map((b) => b.dataset.ctxId) : [] };
        if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
        return out;
      };
      state.showTopSites = true;
      document.getElementById('topSitesWrap').classList.remove('hidden');
      document.getElementById('topSitesGrid').innerHTML = '<a href="https://example.test" class="group relative flex flex-col items-center gap-1.5 w-16 py-2 rounded-xl"><span class="marq block w-full">Example</span></a>';
      await new Promise((r) => setTimeout(r, 20));
      const top = await read(document.querySelector('#topSitesGrid a'));
      state.showWorkspaces = true;
      document.getElementById('wsList').innerHTML = '<div data-ws-name="Work" role="button" tabindex="0" class="group flex items-center gap-2 px-3 py-2 rounded-xl">Work</div>';
      const workspace = await read(document.querySelector('#wsList [data-ws-name]'));
      state.showDashboard = true;
      document.getElementById('dashboardRows').innerHTML = '<button type="button" data-dash-tool="tasks" class="px-3 py-2">Tasks</button>';
      const dashboard = await read(document.querySelector('#dashboardRows [data-dash-tool]'));
      const weather = await read(document.getElementById('weatherWidget'));
      return { top, workspace, dashboard, weather };
    });
    check('context: top-site, workspace, dashboard and weather pill each open their own menu',
      namedContexts.top.prevented && namedContexts.workspace.prevented
        && namedContexts.dashboard.prevented && namedContexts.weather.prevented
        && ['topsite:open', 'topsite:new-tab', 'topsite:copy-link', 'topsite:add-shortcut'].every((id) => namedContexts.top.items.includes(id))
        && ['workspace:restore', 'workspace:rename', 'workspace:save-current', 'workspace:copy-links', 'workspace:delete'].every((id) => namedContexts.workspace.items.includes(id))
        && namedContexts.dashboard.items[0] === 'dashboard:open' && namedContexts.dashboard.items.includes('page:settings')
        && ['weather:open', 'weather:refresh', 'weather:hide'].every((id) => namedContexts.weather.items.includes(id)),
      JSON.stringify(namedContexts));

    check('context: Shift+right-click keeps the native menu', await page.evaluate(() => {
      if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, shiftKey: true, clientX: 20, clientY: 20 });
      const notCancelled = document.body.dispatchEvent(ev);
      return notCancelled && !ev.defaultPrevented && !document.getElementById('contextMenu');
    }));
    await page.evaluate(() => { if (window.GaidridContextMenu) window.GaidridContextMenu.close(false); });
    for (const edge of ['right', 'bottom', 'left']) {
      const measured = await page.evaluate(async (which) => {
        const x = which === 'right' ? innerWidth - 2 : which === 'left' ? 2 : innerWidth / 2;
        const y = which === 'bottom' ? innerHeight - 2 : innerHeight / 2;
        document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        await new Promise((r) => setTimeout(r, 140));
        const m = document.getElementById('contextMenu');
        const out = { menu: !!m, x, y, vw: innerWidth, vh: innerHeight };
        if (m) {
          const r = m.getBoundingClientRect();
          out.rect = [r.left, r.top, r.right, r.bottom];
          if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
        }
        return out;
      }, edge);
      check('context: menu stays inside the viewport at the ' + edge + ' edge', !!measured.menu
        && measured.rect[0] >= 7.5 && measured.rect[1] >= 7.5
        && measured.rect[2] <= measured.vw - 7.5 && measured.rect[3] <= measured.vh - 7.5
        && (edge === 'right' ? measured.rect[2] <= measured.x
          : edge === 'bottom' ? measured.rect[3] < measured.y : measured.rect[0] >= 8),
      JSON.stringify(measured));
    }
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; });
    await openMenuAt(300, 300);
    check('context: RTL opens toward the inline start', await page.evaluate(() => {
      const m = document.getElementById('contextMenu');
      const r = m.getBoundingClientRect();
      return r.right <= 300 && r.left >= 8;
    }));
    await page.evaluate(() => { if (window.GaidridContextMenu) window.GaidridContextMenu.close(false); });
    await page.evaluate(() => { document.documentElement.dir = 'ltr'; document.documentElement.lang = 'en'; });
    await page.click('#appsDrawerBtn');
    await page.waitForTimeout(300);
    check('context: Shift+F10 opens on the focused shortcut', await page.evaluate(async () => {
      const link = document.querySelector('#appsGrid .app-link');
      if (!link) return false;
      link.focus();
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 30));
      const m = document.getElementById('contextMenu');
      return !!m && [...m.querySelectorAll('.ctx-item')].some((b) => b.dataset.ctxId === 'shortcut:open')
        && document.activeElement === m.querySelector('.ctx-item');
    }));
    check('context: Escape closes and returns focus', await page.evaluate(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 20));
      return !document.getElementById('contextMenu') && document.activeElement === document.querySelector('#appsGrid .app-link');
    }));
    await page.click('#closeDrawerBtn');
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(100);
    await openMenuAt(700, 700);
    check('context: the page menu names the open window', await page.evaluate(() => {
      const m = document.getElementById('contextMenu');
      if (!m) return false;
      const group = m.querySelector('.ctx-group');
      return !!group && /Settings/i.test(group.getAttribute('aria-label'))
        && ['window:minimize', 'window:recentre', 'window:close'].every((id) => group.querySelector('[data-ctx-id="' + id + '"]'));
    }));
    await page.evaluate(() => { if (window.GaidridContextMenu) window.GaidridContextMenu.close(false); });
    await closeAllWindows();

    // Side panel page: iframe of the same workspace.
    const panel = await context.newPage();
    watch(panel);
    await panel.goto(EXT_URL(id) + 'sidepanel.html?sidepanel=1', { waitUntil: 'domcontentloaded' });
    const frame = panel.frameLocator('iframe');
    await frame.locator('#searchInput').waitFor({ state: 'visible', timeout: 15000 });
    check('side panel iframe loads', true);

    check('no uncaught JS errors', pageErrors.length === 0, pageErrors.join(' | '));
  } finally {
    await context.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nbrowser smoke: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) process.exitCode = 1;
})().catch((e) => {
  console.error('browser smoke ABORTED:', e && e.stack || e);
  process.exitCode = 1;
});
