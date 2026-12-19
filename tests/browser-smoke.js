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
    await page.route('https://suggestqueries.google.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(['cat', ['cats', 'cat pictures']]) }));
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
    await page.click('[data-settings-tab="home"]');
    check('settings tab reaches its group in one click', await page.evaluate(() =>
      [...document.querySelectorAll('[data-settings-group]')].filter((g) => !g.classList.contains('hidden')).map((g) => g.getAttribute('data-settings-group')).join() === 'home'
      && document.getElementById('sectionRows').getClientRects().length > 0));
    await page.click('[data-settings-tab="appearance"]');
    await page.click('#themeLight');
    await page.waitForTimeout(150);
    check('light theme applies', await page.evaluate(() => !document.documentElement.classList.contains('dark')));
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

    // Shortcuts drawer.
    await page.click('#appsDrawerBtn');
    await page.waitForTimeout(400);
    check('shortcuts drawer opens', await page.evaluate(() => !document.getElementById('appsDrawer').classList.contains('translate-x-full')));
    await page.click('#closeDrawerBtn');
    await page.waitForTimeout(350);
    check('shortcuts drawer closes', await page.evaluate(() => document.getElementById('appsDrawer').classList.contains('translate-x-full')));

    // About dialog (including the rights links added in Phase 1).
    await page.click('#infoBtn');
    await page.waitForTimeout(300);
    check('About displays manifest version', (await page.locator('#aboutVersion').textContent()).includes(manifestVersion), manifestVersion);
    check('About links resolve', await page.evaluate(() => ['LICENSE', 'NOTICE', 'PRIVACY.md']
      .every((p) => { const a = document.querySelector('#aboutModal a[href="' + p + '"]'); return a && a.textContent.trim(); })));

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
