const { chromium } = require('playwright-core');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { spawn } = require('child_process');
const http = require('http');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;

function waitForDebugger(port, tries) {
  return new Promise((resolve) => {
    let t = tries || 40;
    const attempt = () => {
      http.get(`http://127.0.0.1:${port}/json/version`, (res) => resolve(res.statusCode === 200))
        .on('error', () => { if (--t <= 0) resolve(false); else setTimeout(attempt, 1000); });
    };
    attempt();
  });
}

(async () => {
  const EXT = path.resolve(__dirname, '..');
  const USER = path.join(os.tmpdir(), 'opencode', 'smoke-new-profile');
  fs.rmSync(USER, { recursive: true, force: true });
  fs.mkdirSync(USER, { recursive: true });

  const child = spawn(EDGE, [
    '--load-extension=' + EXT,
    '--user-data-dir=' + USER,
    '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + PORT,
    '--window-size=1366,900',
  ], { detached: false });

  const ready = await waitForDebugger(PORT, 30);
  if (!ready) { console.log('FAIL: edge debugger never came up'); try { child.kill(); } catch {}; process.exit(1); }

  const browser = await chromium.connectOverCDP('http://127.0.0.1:' + PORT);
  const context = browser.contexts()[0];
  await new Promise((r) => setTimeout(r, 3000));
  console.log('pages at start:', context.pages().map((p) => p.url()).join(' | ') || '(none)');

  const crypto = require('crypto');
  const extId = crypto.createHash('sha256')
    .update(path.resolve(EXT), 'utf8').digest('hex')
    .substring(0, 32).split('').map((c) => 'abcdefghijklmnop'[parseInt(c, 16)]).join('');

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  // verify with the manual-launched override first if present
  const pages = context.pages();
  console.log('context pages:', pages.map((p) => p.url()).join(' | ') || '(none)');

  await page.goto('chrome-extension://' + extId + '/newtab.html', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1500);
  const qs = await page.evaluate(() => ({
    title: document.title,
    reel: !!document.getElementById('engineReel'),
    clock: !!document.getElementById('digitalClock') && document.getElementById('digitalClock').textContent.length > 0,
    appCss: !!document.querySelector('link[href="css/app.css"]'),
    marker: !!document.querySelector('.fa-solid'),
  }));
  console.log('title:', qs.title);
  console.log('engineReel:', qs.reel ? 'ok' : 'MISSING');
  console.log('digitalClock ticking:', qs.clock ? 'ok' : 'MISSING');
  console.log('app.css linked:', qs.appCss ? 'ok' : 'MISSING');
  console.log('fontawesome icon present:', qs.marker ? 'ok' : 'MISSING');
  console.log('page errors:', errors.length ? errors.join('; ') : 'none');

  await browser.close().catch(() => {});
  try { child.kill(); } catch {}
  await new Promise((r) => setTimeout(r, 1000));
  try { process.kill(-child.pid, 'SIGKILL'); } catch {}
  const ok = qs.title === 'New tab' && qs.reel && qs.clock && qs.appCss && qs.marker && errors.length === 0;
  console.log(ok ? 'SMOKE PASS' : 'SMOKE FAIL');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
