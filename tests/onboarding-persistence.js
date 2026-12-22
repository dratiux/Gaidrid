// Real-extension browser checks for onboarding completion persistence.
// Uses an isolated temporary Chromium profile and a CDP connection because
// headless Chromium only loads unpacked extensions when launched manually.
// Run: node tests/onboarding-persistence.js
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

const EXT = path.resolve(__dirname, '..');
const CHROME = chromium.executablePath();
const PROFILE = path.join(os.tmpdir(), 'opencode', 'gaidrid-onboard-persistence-profile');
const KEY = 'gaidrid-onboard-v1';
const PREFS_KEY = 'gaidrid-prefs-v1';
const COMPLETED = { completed: true, step: 'complete', version: 1 };
const hash = crypto.createHash('sha256').update(EXT, 'utf8').digest('hex').substring(0, 32);
const EXT_ID = hash.split('').map((c) => 'abcdefghijklmnop'[parseInt(c, 16)]).join('');
const URL = 'chrome-extension://' + EXT_ID + '/newtab.html';

const results = [];
const errors = [];
function check(name, fn) {
  return Promise.resolve().then(fn).then(() => {
    results.push('PASS ' + name);
    console.log('PASS ' + name);
  }).catch((e) => {
    results.push('FAIL ' + name + ' — ' + e.message);
    console.error('FAIL ' + name + ' — ' + e.message);
  });
}
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function launch(port) {
  fs.rmSync(PROFILE + '/SingletonLock', { force: true });
  return spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--window-size=1280,800',
    '--disable-background-networking',
    `--user-data-dir=${PROFILE}`,
    `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`,
    `--remote-debugging-port=${port}`, 'about:blank'
  ], { stdio: 'ignore' });
}
async function waitDebugger(port, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const ok = await new Promise((res) => {
      const req = http.get(`http://127.0.0.1:${port}/json/version`, (r) => { r.resume(); res(r.statusCode === 200); });
      req.on('error', () => res(false));
      req.setTimeout(500, () => { req.destroy(); res(false); });
    });
    if (ok) return true;
    await delay(250);
  }
  return false;
}
async function stop(child) {
  if (!child || child.killed) return;
  child.kill('SIGTERM');
  await delay(600);
  try { child.kill('SIGKILL'); } catch {}
}

async function connect(port) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  return { browser, context: browser.contexts()[0] };
}
async function newAppPage(context) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  page.on('console', (m) => {
    // Missing optional FontAwesome .ttf fallbacks are pre-existing and
    // unrelated; only real JS errors are relevant here.
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) {
      errors.push('console.error: ' + m.text());
    }
  });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.GaidridOnboarding);
  await page.evaluate(() => { const s = document.getElementById('splash'); if (s) s.remove(); });
  return page;
}
const isOpen = (page) => page.evaluate(() => {
  const m = document.getElementById('onboardModal');
  return !!(m && !m.classList.contains('opacity-0') && !m.hasAttribute('inert'));
});
const readStore = (page, key) => page.evaluate((k) => new Promise((res) => {
  chrome.storage.local.get(k, (r) => res(r[k] || null));
}), key);
// Simulate a fresh installation by writing an incomplete local state. Merely
// deleting the key would make an established profile (with prefs) take the
// documented "existing user" path and intentionally skip onboarding.
async function resetOnboard(page) {
  await page.evaluate((k) => new Promise((res) => chrome.storage.local.set({ [k]: {
    completed: false, step: 'welcome', version: 1
  } }, res)), KEY);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => !!window.GaidridOnboarding);
  await page.evaluate(() => { const s = document.getElementById('splash'); if (s) s.remove(); });
  await page.waitForFunction(() => {
    const m = document.getElementById('onboardModal');
    return m && !m.classList.contains('opacity-0');
  });
}
async function waitClosed(page) {
  await page.waitForFunction(() => {
    const m = document.getElementById('onboardModal');
    return m && (m.classList.contains('opacity-0') || m.hasAttribute('inert'));
  });
}

(async () => {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  fs.mkdirSync(PROFILE, { recursive: true });
  const port = 9444;
  let child = launch(port);
  assert.equal(await waitDebugger(port), true, 'extension debugger never started');
  let { browser, context } = await connect(port);
  let page = await newAppPage(context);

  await check('fresh install: onboarding is visible with incomplete local state', async () => {
    await page.waitForFunction(() => {
      const m = document.getElementById('onboardModal');
      return m && !m.classList.contains('opacity-0') && !m.hasAttribute('inert');
    }, null, { timeout: 5000 }).catch(() => {});
    assert.equal(await isOpen(page), true);
    const v = await readStore(page, KEY);
    assert.deepStrictEqual(v, { completed: false, step: 'welcome', version: 1 });
  });

  await check('Get Started: completion is persisted before the dialog hides', async () => {
    await page.click('#onboardDoneBtn');
    await waitClosed(page);
    const v = await readStore(page, KEY);
    assert.deepStrictEqual(v, COMPLETED);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'searchInput');
  });

  await check('portable preferences contain no onboarding field', async () => {
    let prefs = null;
    for (let i = 0; i < 60; i++) {
      prefs = await readStore(page, PREFS_KEY);
      if (prefs && typeof prefs === 'object') break;
      await delay(50);
    }
    assert.ok(prefs && typeof prefs === 'object', 'prefs snapshot missing');
    for (const k of [KEY, 'onboard', 'onboarding', 'onboardState']) {
      assert.equal(k in prefs, false, k + ' leaked into prefs');
    }
  });

  await check('repeated completion calls stay consistent and write no competing state', async () => {
    const values = await page.evaluate(() => Promise.all([
      window.GaidridOnboarding.complete(), window.GaidridOnboarding.complete()
    ]));
    values.forEach((v) => assert.deepStrictEqual(v, COMPLETED));
    assert.deepStrictEqual(await readStore(page, KEY), COMPLETED);
  });

  await check('page reload: onboarding stays hidden', async () => {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!window.GaidridOnboarding);
    assert.equal(await isOpen(page), false);
    assert.deepStrictEqual(await readStore(page, KEY), COMPLETED);
  });

  // Full browser restart with the same isolated profile.
  await browser.close().catch(() => {});
  await stop(child);
  child = launch(port);
  assert.equal(await waitDebugger(port), true, 'browser did not restart');
  ({ browser, context } = await connect(port));
  page = await newAppPage(context);
  await check('browser restart: onboarding stays hidden', async () => {
    assert.equal(await isOpen(page), false);
    assert.deepStrictEqual(await readStore(page, KEY), COMPLETED);
  });

  await resetOnboard(page);
  await check('backdrop dismissal: completion is persisted', async () => {
    assert.equal(await isOpen(page), true);
    await page.mouse.click(8, 8);
    await waitClosed(page);
    assert.deepStrictEqual(await readStore(page, KEY), COMPLETED);
  });

  await resetOnboard(page);
  await check('Escape dismissal: completion is persisted', async () => {
    assert.equal(await isOpen(page), true);
    await page.keyboard.press('Escape');
    await waitClosed(page);
    assert.deepStrictEqual(await readStore(page, KEY), COMPLETED);
  });

  await resetOnboard(page);
  await check('existing completed state: onboarding does not appear', async () => {
    await page.evaluate((k) => new Promise((res) => chrome.storage.local.set({ [k]: {
      completed: true, step: 'complete', version: 1
    } }, res)), KEY);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!window.GaidridOnboarding);
    assert.equal(await isOpen(page), false);
  });

  await resetOnboard(page);
  await check('persistence failure: modal stays visible and state stays incomplete', async () => {
    // Patch the live storage API after load, before the completion click.
    // The write happens at click time, so no init-script timing is involved.
    await page.evaluate(() => {
      const orig = chrome.storage.local.set.bind(chrome.storage.local);
      chrome.storage.local.set = (obj, cb) => {
        const st = obj['gaidrid-onboard-v1'];
        if (st && st.completed === true) {
          Object.defineProperty(chrome.runtime, 'lastError', {
            value: { message: 'simulated storage failure' }, configurable: true
          });
          cb();
          return;
        }
        orig(obj, cb);
      };
    });
    assert.equal(await isOpen(page), true);
    await page.click('#onboardDoneBtn');
    await delay(700);
    assert.equal(await isOpen(page), true, 'dialog closed before the write succeeded');
    const v = await readStore(page, KEY);
    assert.notEqual(v && v.completed, true);
  });

  await check('no page errors or unhandled rejections were logged', async () => {
    assert.deepStrictEqual(errors, []);
  });

  await browser.close().catch(() => {});
  await stop(child);
  const failed = results.filter((r) => r.startsWith('FAIL'));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(async (e) => {
  console.error('FATAL', e);
  process.exit(1);
});
