// Targeted browser checks for responsive header overflow + universal weather
// panel. Uses the already-installed playwright-core; no new dependencies.
// Run: node tests/responsive-ui.js
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const VIEWPORTS = [
  [280, 653], [320, 640], [375, 812], [390, 844], [400, 800], [430, 932], [768, 1024],
  [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]
];
const MID = [340, 350, 360, 364, 370, 390];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

const GEO = { results: [{ name: 'Cairo', country: 'Egypt', latitude: 30, longitude: 31 }] };
const WEATHER = {
  current_weather: { temperature: 28, weathercode: 2, is_day: 1, windspeed: 12, winddirection: 270 },
  current: {
    temperature_2m: 28, relative_humidity_2m: 55, apparent_temperature: 31,
    precipitation: 0, weather_code: 2, wind_speed_10m: 12,
    wind_direction_10m: 270, is_day: 1
  },
  daily: { temperature_2m_max: [33], temperature_2m_min: [22] }
};

const results = [];
function check(name, fn) {
  return Promise.resolve().then(fn).then(() => {
    results.push('PASS ' + name);
    console.log('PASS ' + name);
  }).catch((e) => {
    results.push('FAIL ' + name + ' — ' + e.message);
    console.error('FAIL ' + name + ' — ' + e.message);
  });
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, rel === '/' ? 'newtab.html' : rel);
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function openPage(browser, port, width, height, weatherMode = 'ok') {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const counts = { forecast: 0 };
  await page.route(/geocoding-api\.open-meteo\.com/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(GEO) }));
  await page.route(/api\.open-meteo\.com\/v1\/forecast/, (route) => {
    counts.forecast++;
    if (weatherMode === 'error') return route.abort('failed');
    // Long enough that the assertion runs while a real fetch is still pending,
    // even when startup triggers more than one weather request.
    if (weatherMode === 'slow') return setTimeout(() => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(WEATHER) }), 2500);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(WEATHER) });
  });
  await page.goto(`http://127.0.0.1:${port}/newtab.html`, { waitUntil: 'load' });
  await page.evaluate(() => {
    const b = document.getElementById('onboardDoneBtn');
    const m = document.getElementById('onboardModal');
    if (b && m && !m.classList.contains('opacity-0')) b.click();
    const sp = document.getElementById('splash');
    if (sp) sp.remove();
  });
  // Completion is persisted before the dialog hides now; wait for that.
  await page.waitForFunction(() => {
    const m = document.getElementById('onboardModal');
    return !m || m.classList.contains('opacity-0');
  });
  if (weatherMode === 'ok') {
    await page.waitForFunction(() => document.getElementById('weatherTemp')?.textContent === '28°C');
  }
  return { context, page, counts };
}

const rect = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom, shown: r.width > 0 && r.height > 0 };
}, sel);

(async () => {
  const { server, port } = await serve();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });

  // --- Header geometry across all required viewports ---
  for (const [w, h] of VIEWPORTS) {
    const { context, page, counts } = await openPage(browser, port, w, h);
    await check(`header ${w}x${h}: no overlap, no page overflow`, async () => {
      const m = await page.evaluate(() => {
        const ids = ['settingsBtn', 'appsDrawerBtn', 'navOverflowBtn'];
        const boxes = ids.map((id) => {
          const el = document.getElementById(id);
          const r = el.getBoundingClientRect();
          return { id, left: r.left, right: r.right, shown: !!(r.width && r.height) };
        }).filter((b) => b.shown);
        let overlap = false;
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            if (boxes[i].right > boxes[j].left + 1 && boxes[j].right > boxes[i].left + 1) overlap = true;
          }
        }
        return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, overlap, count: boxes.length };
      });
      assert.equal(m.scrollWidth, m.innerWidth, 'horizontal page overflow');
      assert.equal(m.count, 3, 'the three primary controls are visible');
      assert.equal(m.overlap, false, 'primary dock controls overlap');
    });
    await check(`weather ${w}x${h}: icon opens panel with real data inside viewport`, async () => {
      await page.click('#weatherWidget');
      assert.equal(await page.isVisible('#weatherPanel'), true);
      assert.ok(['weatherCloseBtn', 'grabber-weatherPanel'].includes(await page.evaluate(() => document.activeElement.id)), 'focus goes to the sheet close affordance');
      const data = await page.evaluate(() => ({
        temp: document.getElementById('weatherTemp').textContent,
        condition: document.getElementById('weatherCondition').textContent,
        feels: document.getElementById('wxFeels').textContent,
        humidity: document.getElementById('wxHumidity').textContent,
        high: document.getElementById('wxHigh').textContent,
        low: document.getElementById('wxLow').textContent,
        wind: document.getElementById('wxWind').textContent,
        detailsShown: !document.getElementById('weatherDetails').hidden
      }));
      assert.deepEqual(data, {
        temp: '28°C', condition: 'Partly Cloudy', feels: '31°C', humidity: '55%',
        high: '33°C', low: '22°C', wind: '12 km/h · W', detailsShown: true
      });
      const p = await rect(page, '#weatherPanel');
      assert.ok(p.x >= 0 && p.right <= w + 1, 'panel outside horizontal bounds');
      assert.ok(p.y >= 0 && p.bottom <= h + 1, 'panel outside vertical bounds');
      if (w <= 640) {
        assert.ok(Math.abs(p.bottom - h) < 2, 'mobile sheet not bottom-aligned');
        assert.ok(Math.abs(p.w - w) < 2, 'mobile sheet not full width');
      }
    });
    if ((w === 320 && h === 640) || (w === 390 && h === 844)) {
      await check(`footer ${w}x${h}: corner pills never cover the widget scroller`, async () => {
        const m = await page.evaluate(() => {
          state.showTopSites = true;
          state.showBookmarks = true;
          state.showWorkspaces = true;
          state.showDashboard = true;
          renderTopSites();
          renderBookmarks();
          renderWorkspaces();
          renderDashboard();
          const lower = document.getElementById('ofLower');
          lower.scrollTop = lower.scrollHeight;
          const footer = document.querySelector('footer').getBoundingClientRect();
          const box = lower.getBoundingClientRect();
          const pills = ['weatherWidget', 'infoBtn'].map((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
          });
          const covered = pills.some((p) => box.left < p.right && box.right > p.left && box.top < p.bottom && box.bottom > p.top);
          return { footerTop: footer.top, lowerBottom: box.bottom, covered };
        });
        assert.ok(m.lowerBottom <= m.footerTop + 1, 'scroller ends above the pills');
        assert.strictEqual(m.covered, false, 'no pill overlaps the scroller');
      });
    }
    if (w === 390) {
      await check('swatch rows stay on one line at 390', async () => {
        await page.evaluate(() => { document.getElementById('settingsBtn').click(); document.querySelector('[data-settings-tab="appearance"]').click(); });
        await page.waitForTimeout(150);
        const accent = await page.evaluate(() => {
          const row = document.getElementById('accentSwatches');
          const title = document.getElementById('accentTitle');
          const rr = row.getBoundingClientRect(), tr = title.getBoundingClientRect();
          return { wrap: getComputedStyle(row).flexWrap, h: rr.height, w: rr.width, top: rr.top, titleBottom: tr.bottom, scroll: row.scrollWidth, client: row.clientWidth };
        });
        await page.evaluate(() => document.getElementById('openAddAppBtn').click());
        await page.waitForTimeout(100);
        const appRow = await page.evaluate(() => {
          const row = document.getElementById('appColorRow');
          const label = row.parentElement.querySelector('label');
          return { wrap: getComputedStyle(row).flexWrap, h: row.getBoundingClientRect().height, top: row.getBoundingClientRect().top, labelBottom: label.getBoundingClientRect().bottom };
        });
        await page.evaluate(() => { document.getElementById('closeAddAppBtn').click(); document.getElementById('closeSettingsBtn').click(); });
        assert.strictEqual(accent.wrap, 'nowrap');
        assert.ok(accent.h <= 40, 'accent row height ' + accent.h);
        assert.ok(accent.w >= 250, 'accent row is full width (' + accent.w + ')');
        assert.ok(accent.top >= accent.titleBottom - 1, 'accent row is stacked under the text');
        assert.ok(accent.scroll <= accent.client + 1, 'accent row fits without scrolling');
        assert.strictEqual(appRow.wrap, 'nowrap');
        assert.ok(appRow.h <= 40, 'shortcut row height ' + appRow.h);
        assert.ok(appRow.top >= appRow.labelBottom - 1, 'shortcut row is stacked under its label');
      });
    }
    if (w <= 400) {
      await check(`search ${w}px: one row with a single search affordance`, async () => {
        const m = await page.evaluate(() => {
          const shell = document.querySelector('.nt-search-shell');
          const input = document.getElementById('searchInput');
          const kids = [...shell.children].filter((el) => {
            const s = getComputedStyle(el);
            return s.display !== 'none' && el.getClientRects().length;
          });
          return {
            shellH: shell.getBoundingClientRect().height,
            tops: kids.filter((el) => el.id !== 'voiceModeDivider').map((el) => Math.round(el.getBoundingClientRect().top)),
            placeholder: input.placeholder,
            modeShown: getComputedStyle(document.querySelector('.of-mode-reel')).display !== 'none',
            dividerShown: getComputedStyle(document.getElementById('voiceModeDivider')).display !== 'none',
            magnifiers: kids.filter((el) => el.querySelector('.fa-magnifying-glass')).length,
            blueSubmit: !!document.getElementById('searchSubmitBtn')
          };
        });
        assert.strictEqual(m.blueSubmit, false, 'the extra blue submit button is gone');
        assert.ok(m.shellH <= 62, 'search stays one row (' + m.shellH + 'px)');
        assert.ok(Math.max(...m.tops) - Math.min(...m.tops) <= 2, 'search children share one row: ' + m.tops);
        assert.strictEqual(m.placeholder, 'Search or enter URL');
        assert.strictEqual(m.modeShown, true, 'the basic magnifier stays reachable');
        assert.strictEqual(m.dividerShown, true, 'divider between search and microphone');
        assert.strictEqual(m.magnifiers, 1, 'exactly one search affordance');
      });
    }
    await check(`weather ${w}x${h}: pill is a capsule that contains its content`, async () => {
      const p = await page.evaluate(() => {
        const b = document.getElementById('weatherWidget');
        const i = document.getElementById('weatherIcon');
        const t = document.getElementById('weatherTempCompact');
        const br = b.getBoundingClientRect(), ir = i.getBoundingClientRect(), tr = t.getBoundingClientRect();
        return {
          temp: t.textContent || '',
          status: b.getAttribute('data-weather-status'),
          w: br.width, h: br.height,
          overflow: ir.left < br.left - 0.5 || tr.right > br.right + 0.5,
          gap: tr.left - ir.right
        };
      });
      assert.strictEqual(p.status, 'ready', 'ready state is exposed on the trigger');
      assert.match(p.temp, /28/, 'temperature text next to the icon');
      assert.ok(p.w >= 44 && Math.abs(p.h - 44) < 0.5, 'pill is ' + p.w + 'x' + p.h);
      assert.strictEqual(p.overflow, false, 'icon/temperature fit inside the pill');
      assert.ok(p.gap >= 5, 'icon and temperature have a gap (' + p.gap + 'px)');
    });
    await check(`weather ${w}x${h}: Escape closes and restores focus`, async () => {
      if (!(await page.isVisible('#weatherPanel'))) await page.click('#weatherWidget');
      await page.waitForTimeout(100);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      assert.equal(await page.isVisible('#weatherPanel'), false);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'weatherWidget');
    });
    await check(`weather ${w}x${h}: outside click closes`, async () => {
      await page.click('#weatherWidget');
      // Below the header row, outside both the popover and the mobile sheet.
      await page.mouse.click(Math.round(w / 2), 120);
      assert.equal(await page.isVisible('#weatherPanel'), false);
    });
    await check(`weather ${w}x${h}: opening panel adds no weather request`, async () => {
      const before = counts.forecast;
      await page.click('#weatherWidget');
      await page.keyboard.press('Escape');
      assert.equal(counts.forecast, before, 'panel open triggered a fetch');
    });
    if (w === 1280) {
      await check('weather: refresh button reuses the existing fetch path', async () => {
        const before = counts.forecast;
        await page.click('#weatherWidget');
        await page.click('#weatherRefreshBtn');
        await page.waitForFunction(() => document.getElementById('weatherTemp')?.textContent === '28°C');
        assert.equal(counts.forecast, before + 1, 'refresh did not fetch exactly once');
        await page.keyboard.press('Escape');
      });
      await check('weather: Tab stays inside the open panel', async () => {
        await page.click('#weatherWidget');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.getElementById('weatherPanel').contains(document.activeElement)), true);
        await page.keyboard.press('Escape');
      });
    }
    await context.close();
  }

  // --- Compact threshold and menu behaviour ---
  for (const w of MID) {
    const { context, page } = await openPage(browser, port, w, 800);
    await check(`compact threshold ${w}px: state matches available space`, async () => {
      const m = await page.evaluate(() => ({
        compact: window.GaidridNavOverflow.isCompact(),
        overflowShown: !!document.getElementById('navOverflowWrap').getClientRects().length,
        sportsInMenu: document.getElementById('navOverflowMenu').contains(document.getElementById('sportsBtn')),
        sportsInDock: document.getElementById('navSecondary').contains(document.getElementById('sportsBtn'))
      }));
      assert.equal(m.compact, m.overflowShown);
      assert.equal(m.sportsInMenu, m.compact);
      assert.equal(m.sportsInDock, !m.compact);
    });
    await check(`nav ${w}px: three labelled controls with 44px targets`, async () => {
      const items = await page.evaluate(() => ['settingsBtn', 'appsDrawerBtn', 'navOverflowBtn'].map((id) => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        const label = el.querySelector('.nav-dock-label');
        return { id, label: label ? label.textContent.trim() : '', labelShown: !!label && label.getClientRects().length > 0, w: r.width, h: r.height };
      }));
      for (const item of items) {
        assert.ok(item.labelShown && item.label.length > 0, item.id + ' has no visible label');
        assert.ok(item.w >= 43.5 && item.h >= 43.5, item.id + ' target ' + item.w + 'x' + item.h + ' is under 44px');
      }
    });
    await context.close();
  }

  {
    const { context, page } = await openPage(browser, port, 320, 640);
    await check('overflow menu: open, names, Escape, outside click, focus', async () => {
      await page.click('#navOverflowBtn');
      assert.equal(await page.isVisible('#navOverflowMenu'), true);
      assert.equal(await page.getAttribute('#navOverflowBtn', 'aria-expanded'), 'true');
      const names = await page.evaluate(() => [...document.querySelectorAll('#navOverflowMenu button')]
        .map((b) => b.getAttribute('aria-label')));
      assert.equal(names.length, 6);
      assert.ok(names.every((n) => n && n.trim()));
      await page.keyboard.press('Escape');
      assert.equal(await page.isVisible('#navOverflowMenu'), false);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'navOverflowBtn');
      await page.click('#navOverflowBtn');
      await page.mouse.click(160, 400);
      assert.equal(await page.isVisible('#navOverflowMenu'), false);
    });
    await check('tools menu: every tool has a visible label and a 44px row', async () => {
      await page.click('#navOverflowBtn');
      const rows = await page.evaluate(() => [...document.querySelectorAll('#navOverflowMenu .nav-secondary-item')].map((el) => ({
        text: (el.querySelector('.nav-menu-label') || {}).textContent || '',
        shown: !!(el.querySelector('.nav-menu-label') || {}).getClientRects && el.querySelector('.nav-menu-label').getClientRects().length > 0,
        h: el.getBoundingClientRect().height
      })));
      assert.strictEqual(rows.length, 6);
      for (const row of rows) {
        assert.ok(row.shown && row.text.trim().length > 0, 'tool label missing');
        assert.ok(row.h >= 43.5, 'tool row is ' + row.h + 'px tall');
      }
      await page.keyboard.press('Escape');
    });
    await check('overflow menu: arrow keys move focus and menu stays in viewport', async () => {
      await page.click('#navOverflowBtn');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'sportsBtn');
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'newsBtn');
      const m = await rect(page, '#navOverflowMenu');
      assert.ok(m.x >= 0 && m.right <= 320 + 1 && m.y >= 0 && m.bottom <= 640 + 1, 'menu outside viewport');
      await page.keyboard.press('Escape');
    });
    await check('overflow menu: relocated control keeps its action', async () => {
      await page.click('#navOverflowBtn');
      await page.click('#sportsBtn');
      assert.equal(await page.evaluate(() => window.GaidridModals.isOpen('sportsModal')), true);
      await page.keyboard.press('Escape');
    });
    await check('no duplicate controls for any relocated action', async () => {
      const duplicates = await page.evaluate(() => ['sportsBtn', 'newsBtn', 'pomoBtn', 'tasksBtn', 'notesBtn', 'tabsBtn']
        .filter((id) => document.querySelectorAll('#' + id).length !== 1));
      assert.deepEqual(duplicates, []);
    });
    await check('weather setting still hides the trigger and its panel', async () => {
      await page.click('#weatherWidget');
      await page.evaluate(() => { state.showWeather = false; syncSettingsUI(); });
      assert.equal(await page.isVisible('#weatherWidget'), false);
      assert.equal(await page.isVisible('#weatherPanel'), false);
      await page.evaluate(() => { state.showWeather = true; syncSettingsUI(); });
      assert.equal(await page.isVisible('#weatherWidget'), true);
    });
    await context.close();
  }

  // --- Loading and error states ---
  {
    const { context, page } = await openPage(browser, port, 375, 812, 'slow');
    await check('loading state: no misleading data in trigger or panel', async () => {
      await page.click('#weatherWidget');
      const s = await page.evaluate(() => ({
        temp: document.getElementById('weatherTemp').textContent,
        status: document.getElementById('weatherStatus').textContent,
        detailsHidden: document.getElementById('weatherDetails').hidden,
        icon: document.getElementById('weatherIcon').className,
        statusH: document.getElementById('weatherStatus').getBoundingClientRect().height
      }));
      assert.ok(s.statusH > 0, 'loading message has a box');
      assert.equal(s.temp, '—');
      assert.match(s.status, /Loading weather/);
      assert.equal(s.detailsHidden, true);
      assert.ok(s.icon.includes('fa-circle-notch'));
    });
    await context.close();
  }
  {
    const { context, page } = await openPage(browser, port, 375, 812, 'error');
    await page.waitForFunction(() => document.getElementById('weatherStatus')?.textContent.includes("Couldn't load weather"));
    await check('error state: explicit message, no stale condition icon', async () => {
      await page.click('#weatherWidget');
      const s = await page.evaluate(() => ({
        status: document.getElementById('weatherStatus').textContent,
        temp: document.getElementById('weatherTemp').textContent,
        condition: document.getElementById('weatherCondition').textContent,
        icon: document.getElementById('weatherIcon').className,
        detailsHidden: document.getElementById('weatherDetails').hidden,
        dashes: [...document.querySelectorAll('#weatherDetails strong')].map((el) => el.textContent),
        retry: (document.getElementById('weatherRefreshBtn') || { getAttribute: () => '' }).getAttribute('aria-label') || '',
        height: document.getElementById('weatherPanel').getBoundingClientRect().height,
        statusH: document.getElementById('weatherStatus').getBoundingClientRect().height
      }));
      assert.match(s.status, /Couldn't load weather/);
      assert.ok(s.statusH > 0, 'failure message has a box');
      assert.equal(s.temp, '');
      assert.equal(s.condition, '');
      assert.ok(s.icon.includes('fa-cloud') && !s.icon.includes('fa-sun'));
      assert.equal(s.detailsHidden, false, 'details stay for a stable height');
      assert.ok(s.dashes.length && s.dashes.every((v) => v === '—'));
      assert.match(s.retry, /Retry/);
      assert.ok(s.height > 350, 'panel does not collapse on failure (' + s.height + 'px)');
    });
    await check('error state: stable pill, placeholder and a distinct failure look', async () => {
      const p = await page.evaluate(() => ({
        temp: (document.getElementById('weatherTempCompact') || {}).textContent || '',
        status: document.getElementById('weatherWidget').getAttribute('data-weather-status'),
        icon: document.getElementById('weatherIcon').className,
        retry: (document.getElementById('weatherRefreshBtn') || { getAttribute: () => '' }).getAttribute('aria-label') || '',
        pillW: document.getElementById('weatherWidget').getBoundingClientRect().width
      }));
      assert.strictEqual(p.temp, '--', 'placeholder, not a stale temperature');
      assert.strictEqual(p.status, 'error');
      assert.ok(p.icon.includes('fa-cloud-bolt'), 'failure icon differs from a cloudy day: ' + p.icon);
      assert.match(p.retry, /Retry/i, 'refresh action is relabelled Retry');
      assert.ok(p.pillW >= 70, 'pill keeps its width on failure (' + p.pillW + 'px)');
    });
    await context.close();
  }

  // --- Arabic clock: the day-period marker is its own small span ---
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844], [320, 640]]) {
    const { context, page } = await openPage(browser, port, w, h);
    await check(`Arabic clock ${w}px: small marker, one clean line`, async () => {
      const m = await page.evaluate(() => {
        state.lang = 'ar';
        applyI18n();
        updateClock();
        const c = document.getElementById('digitalClock');
        const p = c.querySelector('.clock-period');
        const r = c.getBoundingClientRect();
        return {
          text: c.textContent.trim(),
          period: p ? p.textContent.trim() : '',
          clock: parseFloat(getComputedStyle(c).fontSize),
          mark: p ? parseFloat(getComputedStyle(p).fontSize) : 0,
          left: r.left, right: r.right, scroll: c.scrollWidth, client: c.clientWidth
        };
      });
      assert.ok(m.period.length > 0, 'day-period marker is missing');
      assert.ok(m.mark <= m.clock * 0.5, `marker ${m.mark}px vs clock ${m.clock}px`);
      assert.ok(m.left >= 0 && m.right <= w + 1, 'clock outside the viewport');
      assert.ok(m.scroll <= m.client + 1, 'clock line overflows');
    });
    await context.close();
  }

  // --- Settings: header and tabs are one sticky block ---
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const { context, page } = await openPage(browser, port, w, h);
    await page.click('#settingsBtn');
    await page.waitForTimeout(200);
    for (const tab of ['appearance', 'home', 'widgets']) {
      await check(`settings ${w}x${h} ${tab}: header stays above content`, async () => {
        await page.click(`[data-settings-tab="${tab}"]`);
        const m = await page.evaluate(() => {
          const card = document.querySelector('#settingsModal > div');
          card.scrollTop = card.scrollHeight;
          const sticky = document.getElementById('settingsSticky');
          const tabs = document.getElementById('settingsTabs');
          const close = document.getElementById('closeSettingsBtn');
          const cr = card.getBoundingClientRect(), sr = sticky.getBoundingClientRect();
          const tr = tabs.getBoundingClientRect(), xr = close.getBoundingClientRect();
          const hit = document.elementFromPoint(sr.left + 20, sr.top + 8);
          return {
            cardTop: cr.top, stickyTop: sr.top, stickyBottom: sr.bottom,
            tabsTop: tr.top, closeTop: xr.top, closeBottom: xr.bottom,
            scrollPad: getComputedStyle(card).scrollPaddingTop,
            covered: !!(hit && hit.closest('#settingsSticky')),
            controls: (() => { const c = document.querySelector('#settingsModal .window-controls'); return c ? getComputedStyle(c).display : null; })(),
            closeHidden: getComputedStyle(close).display === 'none',
            scrollTop: card.scrollTop,
            canScroll: card.scrollHeight > card.clientHeight + 1
          };
        });
        assert.ok(!m.canScroll || m.scrollTop > 0, 'a scrollable panel actually scrolled');
        assert.ok(Math.abs(m.stickyTop - m.cardTop) < 2, 'sticky block at the panel top');
        assert.ok(m.controls === 'none' || m.closeHidden || (m.closeTop >= m.cardTop - 1 && m.closeBottom <= m.stickyBottom + 1), 'close stays visible when the sheet has controls');
        assert.ok(m.tabsTop >= m.cardTop - 1 && m.tabsTop < m.stickyBottom, 'tabs inside the block');
        assert.strictEqual(m.scrollPad, w < 400 ? '96px' : '109px');
        assert.strictEqual(m.covered, true, 'solid block covers the band above the tabs');
      });
    }
    await context.close();
  }

  // --- Phones and tablets: windows are bottom sheets ---
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    const { context, page } = await openPage(browser, port, w, h);
    await page.click('#settingsBtn');
    await page.waitForTimeout(400);
    await check(`window ${w}x${h}: bottom sheet has no X, grabber closes`, async () => {
      const m = await page.evaluate(() => {
        const card = document.querySelector('#settingsModal > div');
        const r = card.getBoundingClientRect();
        const cs = getComputedStyle(card);
        const controls = document.querySelector('#settingsModal .window-controls');
        const min = document.querySelector('#settingsModal .window-min');
        const close = document.getElementById('closeSettingsBtn');
        const cr = close.getBoundingClientRect();
        const grab = document.querySelector('#settingsModal .window-grabber');
        return {
          left: Math.round(r.left), width: Math.round(r.width), bottomGap: Math.round(window.innerHeight - r.bottom),
          topRadius: parseFloat(cs.borderTopLeftRadius), bottomRadius: parseFloat(cs.borderBottomLeftRadius),
          controls: controls ? getComputedStyle(controls).display : null,
          min: min ? getComputedStyle(min).display : null,
          close: [Math.round(cr.width), Math.round(cr.height)],
          grabber: grab ? getComputedStyle(grab).display : null
        };
      });
      assert.ok(Math.abs(m.width - w) < 2, 'sheet spans the viewport: ' + m.width);
      assert.ok(Math.abs(m.bottomGap) < 2, 'sheet is bottom-aligned: ' + m.bottomGap);
      assert.ok(m.topRadius >= 20 && m.bottomRadius === 0, 'top-only radius');
      assert.strictEqual(m.controls, 'flex', 'the sheet keeps its controls');
      assert.strictEqual(m.min, 'none', 'minimise is not offered on a sheet');
      assert.deepStrictEqual(m.close, [0, 0], 'the close X is removed from sheets');
      assert.strictEqual(m.grabber, 'block', 'grabber present');
      await page.mouse.click(5, 5);
      await page.waitForTimeout(150);
      assert.ok(await page.evaluate(() => document.getElementById('settingsModal').inert === true), 'outside tap closes the sheet');
    });
    await context.close();
  }

  // --- Short viewport: panel content scrolls instead of overflowing ---
  {
    const { context, page } = await openPage(browser, port, 320, 400);
    await check('short viewport: panel scrolls within available height', async () => {
      await page.click('#weatherWidget');
      const s = await page.evaluate(() => {
        const p = document.getElementById('weatherPanel');
        p.scrollTop = 60;
        return { client: p.clientHeight, scroll: p.scrollHeight, top: p.scrollTop, bottom: p.getBoundingClientRect().bottom };
      });
      assert.ok(s.scroll > s.client, 'content should overflow a short panel');
      assert.ok(s.top > 0, 'panel did not scroll');
      assert.ok(s.bottom <= 401, 'panel escaped the viewport');
    });
    await context.close();
  }

  // --- RTL ---
  {
    const { context, page } = await openPage(browser, port, 320, 640);
    await check('RTL: layout and both overlays stay inside the viewport', async () => {
      await page.evaluate(() => { state.lang = 'ar'; applyI18n(); });
      assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
      await page.click('#navOverflowBtn');
      const menu = await rect(page, '#navOverflowMenu');
      assert.ok(menu.x >= 0 && menu.right <= 320 + 1, 'menu outside viewport in RTL');
      await page.keyboard.press('Escape');
      await page.click('#weatherWidget');
      const panel = await rect(page, '#weatherPanel');
      assert.ok(panel.x >= 0 && panel.right <= 320 + 1, 'panel outside viewport in RTL');
      assert.equal(await page.evaluate(() => document.getElementById('weatherPanelTitle').textContent), 'تفاصيل الطقس');
      await page.keyboard.press('Escape');
    });
    await context.close();
  }

  // --- Touch: sheets have no X (grabber closes) and 44px icon controls ---
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/newtab.html`, { waitUntil: 'load' });
    await page.evaluate(() => {
      const b = document.getElementById('onboardDoneBtn');
      const m = document.getElementById('onboardModal');
      if (b && m && !m.classList.contains('opacity-0')) b.click();
      const sp = document.getElementById('splash');
      if (sp) sp.remove();
    });
    await page.waitForFunction(() => {
      const m = document.getElementById('onboardModal');
      return !m || m.classList.contains('opacity-0');
    });
    await check(`touch ${w}x${h}: every sheet close and icon control is 44px`, async () => {
      const out = [];
      for (const id of ['settingsModal', 'tasksModal', 'newsModal', 'addAppModal']) {
        await page.evaluate((dialogId) => window.GaidridModals.open(dialogId), id);
        await page.waitForTimeout(80);
        out.push(await page.evaluate((dialogId) => {
          const d = document.getElementById(dialogId);
          const close = d.querySelector('.window-controls button[id^="close"], .window-head button[id^="close"], #tmCloseBtn, #weatherCloseBtn, .window-close');
          const r = close ? close.getBoundingClientRect() : { width: 0, height: 0 };
          const buttons = [...d.querySelectorAll('.window-head button')]
            .filter((b) => b.getClientRects().length && getComputedStyle(b).display !== 'none')
            .map((b) => { const q = b.getBoundingClientRect(); return { id: b.id, w: Math.round(q.width), h: Math.round(q.height) }; });
          const a = document.activeElement;
          const tray = document.getElementById('windowTray');
          return { id: dialogId, close: [Math.round(r.width), Math.round(r.height)], buttons,
            tray: tray ? getComputedStyle(tray).display : 'absent',
            focusMin: a.classList.contains('window-min'), focusGrabber: a.classList.contains('window-grabber') };
        }, id));
        await page.evaluate((dialogId) => window.GaidridModals.close(dialogId), id);
        await page.waitForTimeout(40);
      }
      assert.ok(out.every((x) => x.close[0] === 0 || x.close[1] === 0 || (x.close[0] >= 44 && x.close[1] >= 44)), 'form sheet close stays 44px, panel binders have no X ' + JSON.stringify(out));
      assert.ok(out.every((x) => x.buttons.every((b) => b.w >= 44 && b.h >= 44)), 'icon controls ' + JSON.stringify(out));
      assert.ok(out.every((x) => !x.focusMin && !x.focusGrabber), 'initial focus ' + JSON.stringify(out));
      assert.ok(out.every((x) => x.tray !== 'flex'), 'no tray over a sheet ' + JSON.stringify(out));
      await page.evaluate(() => { window.GaidridModals.open('settingsModal'); window.GaidridModals.open('tasksModal'); });
      await page.waitForTimeout(120);
      const twoSheetTray = await page.evaluate(() => {
        const t = document.getElementById('windowTray');
        return { display: t ? getComputedStyle(t).display : 'absent', open: ['settingsModal', 'tasksModal'].filter((id) => !document.getElementById(id).inert) };
      });
      assert.notStrictEqual(twoSheetTray.display, 'flex', 'tray appeared with two sheets ' + JSON.stringify(twoSheetTray));
      await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    });
    await check(`touch ${w}x${h}: context rows and drawer overflow buttons are 44px`, async () => {
      const m = await page.evaluate(async () => {
        document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
        await new Promise((r) => setTimeout(r, 500));
        const ctx = [...document.querySelectorAll('.ctx-item')].map((b) => Math.round(b.getBoundingClientRect().height));
        if (window.GaidridContextMenu) window.GaidridContextMenu.close(false);
        document.getElementById('appsDrawerBtn').click();
        await new Promise((r) => setTimeout(r, 300));
        const card = [...document.querySelectorAll('#appsDrawer .card-menu-btn')].map((b) => {
          const q = b.getBoundingClientRect();
          return [Math.round(q.width), Math.round(q.height)];
        });
        const close = document.getElementById('closeDrawerBtn');
        if (close) close.click();
        return { ctx, card };
      });
      assert.ok(m.ctx.length > 0 && m.ctx.every((h) => h >= 44), 'context rows ' + JSON.stringify(m.ctx));
      assert.ok(m.card.length > 0 && m.card.every(([cw, ch]) => cw >= 44 && ch >= 44), 'card menu buttons ' + JSON.stringify(m.card));
    });
    await context.close();
  }


  // --- Part A: switcher, grabber, pressed states, targets, sticky, touch ---
  async function openTouch(w, h) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith(`http://127.0.0.1:${port}/`)) return route.continue();
      return route.fulfill({ status: 200, contentType: 'application/rss+xml', body: '<?xml version="1.0"?><rss version="2.0"><channel><title>F</title><link>http://127.0.0.1/</link><item><title>Story</title><link>http://127.0.0.1/story</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate><description>Body</description></item></channel></rss>' });
    });
    await page.goto(`http://127.0.0.1:${port}/newtab.html`, { waitUntil: 'load' });
    await page.evaluate(() => {
      const b = document.getElementById('onboardDoneBtn');
      const m = document.getElementById('onboardModal');
      if (b && m && !m.classList.contains('opacity-0')) b.click();
      const sp = document.getElementById('splash');
      if (sp) sp.remove();
    });
    await page.waitForFunction(() => {
      const m = document.getElementById('onboardModal');
      return !m || m.classList.contains('opacity-0');
    });
    return { context, page };
  }
  const pressBg = async (page, sel) => {
    const box = await page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, sel);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    const m = await page.evaluate((s) => {
      const el = document.querySelector(s);
      const cs = getComputedStyle(el);
      const before = getComputedStyle(el, '::before');
      const r = el.getBoundingClientRect();
      return { bg: cs.backgroundColor, beforeBg: before.backgroundColor, beforeW: before.width, beforeH: before.height, w: r.width, h: r.height };
    }, sel);
    await page.mouse.up();
    return m;
  };

  await check('touch 390: switcher appears only with more than one sheet and lists both', async () => {
    const { context, page } = await openTouch(390, 844);
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(250);
    const one = await page.evaluate(() => {
      const sw = document.querySelector('#settingsModal .window-switch');
      return sw ? getComputedStyle(sw).display : 'absent';
    });
    assert.strictEqual(one, 'absent', 'one sheet must have no switcher, got ' + one);
    await page.evaluate(() => document.getElementById('tasksBtn').click());
    await page.waitForTimeout(250);
    const two = await page.evaluate(async () => {
      const sw = document.querySelector('#tasksModal .window-switch');
      const shown = !!sw && getComputedStyle(sw).display !== 'none';
      if (!shown) return { shown, items: [] };
      sw.click();
      await new Promise((r) => setTimeout(r, 80));
      const items = [...document.querySelectorAll('#contextMenu [data-ctx-id^="switch:"]')].map((b) => b.dataset.ctxId).sort();
      return { shown, items };
    });
    assert.ok(two.shown, 'switcher visible with two sheets');
    assert.deepStrictEqual(two.items, ['switch:settingsModal', 'switch:tasksModal']);
    await context.close();
  });

  await check('touch 390: sheet has no X and the grabber is a 44px close control', async () => {
    const { context, page } = await openTouch(390, 844);
    await page.evaluate(() => document.getElementById('tasksBtn').click());
    await page.waitForTimeout(250);
    const m = await page.evaluate(() => {
      const d = document.getElementById('tasksModal');
      const close = d.querySelector('.window-controls button[id^="close"], .window-close');
      const g = d.querySelector('.window-grabber');
      const gr = g.getBoundingClientRect();
      const after = getComputedStyle(g, '::after');
      return {
        closeDisplay: close ? getComputedStyle(close).display : 'absent',
        grabH: Math.round(gr.height), handle: [after.width, after.height],
        aria: g.getAttribute('aria-label')
      };
    });
    assert.strictEqual(m.closeDisplay, 'none', 'close X must be removed from sheets');
    assert.ok(m.grabH >= 44, 'grabber hit area height ' + m.grabH);
    assert.strictEqual(m.handle[0], '36px');
    assert.strictEqual(m.handle[1], '4px');
    assert.strictEqual(m.aria, 'Close');
    const g = await rect(page, '#grabber-tasksModal');
    await page.touchscreen.tap(g.x + g.w / 2, g.y + g.h / 2);
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.getElementById('tasksModal').inert), 'grabber tap closes');
    await page.evaluate(() => document.getElementById('notesBtn').click());
    await page.waitForTimeout(250);
    await page.touchscreen.tap(30, 300);
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.getElementById('notesModal').inert), 'outside tap closes');
    await page.evaluate(() => { window.GaidridModals.open('pomoModal'); });
    await page.waitForTimeout(250);
    const pg = await rect(page, '#grabber-pomoModal');
    await page.mouse.move(pg.x + pg.w / 2, pg.y + pg.h / 2);
    await page.mouse.down();
    await page.mouse.move(pg.x + pg.w / 2, pg.y + 150, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.getElementById('pomoModal').inert), 'grabber swipe closes');
    await context.close();
  });

  await check('touch 390: title drag dismisses, snap-back drag does not swallow the next tap', async () => {
    const { context, page } = await openTouch(390, 844);
    await page.evaluate(() => document.getElementById('pomoBtn').click());
    await page.waitForTimeout(250);
    const touchAction = await page.evaluate(() => getComputedStyle(document.querySelector('#pomoModal .window-head')).touchAction);
    assert.strictEqual(touchAction, 'none', 'sheet header needs touch-action none');
    const title = await page.locator('#pomoModal .window-title').boundingBox();
    await page.mouse.move(title.x + 30, title.y + title.height / 2);
    await page.mouse.down();
    await page.mouse.move(title.x + 30, title.y + 40, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => !document.getElementById('pomoModal').inert), 'snap-back keeps the sheet open');
    const g = await rect(page, '#grabber-pomoModal');
    await page.touchscreen.tap(g.x + g.w / 2, g.y + g.h / 2);
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.getElementById('pomoModal').inert), 'tap after snap-back drag closes');
    await context.close();
  });

  await check('touch 390: sheet body controls are at least 44px', async () => {
    const { context, page } = await openTouch(390, 844);
    const small = [];
    const measure = async (panel, sels) => {
      const m = await page.evaluate((list) => list.map((s) => {
        const el = document.querySelector(s);
        if (!el) return { s, w: -1, h: -1 };
        const r = el.getBoundingClientRect();
        return { s, w: Math.round(r.width), h: Math.round(r.height), minH: getComputedStyle(el).minHeight };
      }), sels);
      for (const x of m) {
        if (x.w === 0 && x.h === 0) continue;
        if (x.h < 44) small.push(panel + ' ' + x.s + ' ' + x.w + 'x' + x.h);
      }
      const mr = await page.evaluate(() => {
        const el = document.getElementById('newsMarkRead');
        return el ? getComputedStyle(el).minHeight : null;
      });
      if (panel === 'news' && mr !== '44px') small.push('news #newsMarkRead min-height ' + mr);
      return m;
    };
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(250);
    let rows = await page.evaluate(() => ['showTopBtn', 'showBkmBtn', 'showWsBtn', 'showDashBtn', 'palTabsBtn', 'palBookmarksBtn'].map((id) => {
      const row = document.getElementById(id).closest('div.flex');
      const r = row.getBoundingClientRect();
      return { id, h: Math.round(r.height) };
    }));
    for (const r of rows) if (r.h < 44) small.push('settings switch row ' + r.id + ' h=' + r.h);
    await measure('settings', ['.settings-tab', '#userNameInput', '#langField']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('tasksBtn').click());
    await page.waitForTimeout(250);
    await measure('tasks', ['#tasksInput', '#tasksAddBtn', '#tasksClearBtn']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('notesBtn').click());
    await page.waitForTimeout(250);
    await measure('notes', ['#notesCopyBtn']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('pomoBtn').click());
    await page.waitForTimeout(250);
    await page.evaluate(() => { state.pomoMode = 'break'; pomoPaint(); });
    await measure('focus', ['#pomoToggle', '#pomoDurations [data-pomo-min="25"]', '#pomoSkip']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('sportsBtn').click());
    await page.waitForTimeout(250);
    await measure('sports', ['#sportsTabMatches', '#sportsPrevDay', '#sportsNextDay']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => { window.chrome = window.chrome || {}; chrome.permissions = { contains: (o, cb) => cb(true), request: (o, cb) => { if (cb) cb(true); } }; });
    await page.evaluate(() => document.getElementById('newsBtn').click());
    await page.waitForTimeout(400);
    await measure('news', ['#newsSearchInput', '#newsMarkRead', '#newsFilters .nt-chip']);
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('infoBtn').click());
    await page.waitForTimeout(250);
    const about = await page.evaluate(() => {
      const pick = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
      return {
        social: pick(document.querySelector('#aboutModal a[aria-label="Facebook"]')),
        paypal: pick(document.querySelector('#aboutModal a[href*="paypal"]')),
        legal: pick(document.querySelector('#aboutModal a[data-i18n="about_license"]'))
      };
    });
    for (const [k, v] of Object.entries(about)) if (v && (v[0] < 44 || v[1] < 44)) small.push('about ' + k + ' ' + v.join('x'));
    assert.deepStrictEqual(small, []);
    await context.close();
  });

  await check('touch 390: pressed feedback is accent 8% on the control box', async () => {
    const { context, page } = await openTouch(390, 844);
    const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim().split(/\s+/).map(Number));
    const expect = 'rgba(' + accent.join(', ') + ', 0.08)';
    const bad = [];
    const see = async (label, sel) => {
      const m = await pressBg(page, sel);
      if (m.bg !== expect) bad.push(label + ' bg=' + m.bg);
    };
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(250);
    await see('switch', '#showTopBtn');
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('sportsBtn').click());
    await page.waitForTimeout(250);
    await see('sports tab', '#sportsTabTable');
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => { window.chrome = window.chrome || {}; chrome.permissions = { contains: (o, cb) => cb(true), request: (o, cb) => { if (cb) cb(true); } }; });
    await page.evaluate(() => document.getElementById('newsBtn').click());
    await page.waitForTimeout(400);
    await see('news chip', '#newsFilters .nt-chip');
    await page.evaluate(() => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); });
    await page.evaluate(() => document.getElementById('infoBtn').click());
    await page.waitForTimeout(250);
    await see('about social', '#aboutModal a[aria-label="GitHub"]');
    assert.deepStrictEqual(bad, []);
    await context.close();
    const wide = await openTouch(1280, 800);
    await wide.page.evaluate(() => document.getElementById('settingsBtn').click());
    await wide.page.waitForTimeout(250);
    const closeM = await pressBg(wide.page, '#closeSettingsBtn');
    assert.ok(Math.abs(parseFloat(closeM.beforeW) - closeM.w) <= 1 && Math.abs(parseFloat(closeM.beforeH) - closeM.h) <= 1,
      'close fill must fill the button: ' + JSON.stringify(closeM));
    assert.strictEqual(closeM.beforeBg, expect, 'close pressed tint ' + closeM.beforeBg);
    await wide.context.close();
  });

  await check('touch 320x640: settings sticky header is at most 96px with first setting visible', async () => {
    const { context, page } = await openTouch(320, 640);
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const sticky = document.getElementById('settingsSticky').getBoundingClientRect();
      const card = document.querySelector('#settingsModal > div').getBoundingClientRect();
      const first = document.getElementById('userNameInput').getBoundingClientRect();
      return { stickyH: Math.round(sticky.height), firstVisible: first.top >= card.top && first.bottom <= card.bottom, scrollTop: document.querySelector('#settingsModal > div').scrollTop };
    });
    assert.ok(m.stickyH <= 96, 'sticky header height ' + m.stickyH);
    assert.ok(m.firstVisible && m.scrollTop === 0, 'first setting visible without scrolling ' + JSON.stringify(m));
    await context.close();
  });

  await check('viewport meta opts into resizes-content and sheet labels are at least 12px', async () => {
    const { context, page } = await openPage(browser, port, 390, 844);
    const meta = await page.evaluate(() => document.querySelector('meta[name="viewport"]').content);
    assert.ok(meta.includes('interactive-widget=resizes-content'), 'meta=' + meta);
    const sizes = await page.evaluate(async () => {
      const fs = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) : -1);
      const click = (id) => document.getElementById(id).click();
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const closeAll = () => { let n = 0; while (window.GaidridModals.depth() && n++ < 10) window.GaidridModals.closeTop(); };
      const out = {};
      click('settingsBtn'); await wait(200);
      out.settingsTab = fs(document.querySelector('.settings-tab'));
      closeAll();
      click('sportsBtn'); await wait(250);
      out.dataBy = fs(document.querySelector('[data-i18n="sports_data_by"]'));
      closeAll();
      click('newsBtn'); await wait(350);
      out.markRead = fs(document.getElementById('newsMarkRead'));
      closeAll();
      click('tasksBtn'); await wait(200);
      out.clearDone = fs(document.getElementById('tasksClearBtn'));
      closeAll();
      click('notesBtn'); await wait(200);
      out.notesCount = fs(document.getElementById('notesCount'));
      closeAll();
      click('infoBtn'); await wait(200);
      out.legal = fs(document.querySelector('#aboutModal a[data-i18n="about_license"]'));
      closeAll();
      return out;
    });
    for (const [k, v] of Object.entries(sizes)) assert.ok(v >= 12, k + ' font-size ' + v);
    await context.close();
  });

  await browser.close();
  server.close();
  const failed = results.filter((r) => r.startsWith('FAIL'));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
