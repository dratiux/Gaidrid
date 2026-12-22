// Regression for the real connectivity probe in js/app.js. navigator.onLine
// stays true during an ISP outage or a cable unplug with Wi-Fi still up, so
// the dino screen must be driven by an actual reachability check. The
// production function is extracted verbatim (brace-counted) and run with
// injected collaborators, so a stale signature fails at runtime.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = path.resolve(__dirname, '..', '..') + '/';
const appSrc = fs.readFileSync(R + 'js/app.js', 'utf8');

function extractFn(src, signature) {
  const start = src.indexOf(signature);
  assert.ok(start >= 0, 'missing production function: ' + signature);
  let depth = 0, quote = null, escaped = false;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (c === '\\') { escaped = true; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced braces: ' + signature);
}

const probe = extractFn(appSrc, 'function probeConnectivity()');

function harness(onLine) {
  const calls = { fetch: [], offline: [] };
  const host = {
    fetchImpl: () => Promise.resolve({ type: 'opaque' }),
  };
  const ctx = {
    navigator: { onLine },
    AbortController,
    Date,
    setTimeout,
    clearTimeout,
    Promise,
    fetch: (url, opts) => { calls.fetch.push({ url, opts }); return host.fetchImpl(url, opts); },
    applyOfflineMode: (off) => calls.offline.push(off),
  };
  vm.createContext(ctx);
  vm.runInContext(`
    const CONNECTIVITY_ENDPOINT = 'https://cp.cloudflare.com/generate_204';
    let connectivity = navigator.onLine;
    let connectivityCheck = null;
    ${probe}
    globalThis.run = probeConnectivity;
    globalThis.setConnected = (v) => { connectivity = v; };
  `, ctx);
  return { ctx, calls, host };
}

test('connectivity probe: success keeps the online state', async () => {
  const { ctx, calls, host } = harness(true);
  host.fetchImpl = () => Promise.resolve({ type: 'opaque' });
  assert.equal(await ctx.run(), true);
  assert.equal(calls.offline.length, 0);
  assert.equal(calls.fetch.length, 1);
  // The request shape is the privacy contract: cookie-free, uncached, and
  // readable without host permissions (no-cors yields an opaque response).
  assert.match(calls.fetch[0].url, /^https:\/\/cp\.cloudflare\.com\/generate_204\?_=/);
  assert.equal(calls.fetch[0].opts.mode, 'no-cors');
  assert.equal(calls.fetch[0].opts.cache, 'no-store');
  assert.equal(calls.fetch[0].opts.credentials, 'omit');
});

test('connectivity probe: failure flips offline even when navigator.onLine is true', async () => {
  const { ctx, calls, host } = harness(true);
  host.fetchImpl = () => Promise.reject(new Error('no route'));
  assert.equal(await ctx.run(), false);
  assert.deepEqual(calls.offline, [true]);
});

test('connectivity probe: recovery flips back online exactly once', async () => {
  const { ctx, calls, host } = harness(true);
  host.fetchImpl = () => Promise.reject(new Error('no route'));
  await ctx.run();
  host.fetchImpl = () => Promise.resolve({ type: 'opaque' });
  assert.equal(await ctx.run(), true);
  assert.deepEqual(calls.offline, [true, false]);
});

test('connectivity probe: concurrent ticks share one in-flight request', async () => {
  const { ctx, calls } = harness(true);
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  // Override after creation: the context fetch wrapper delegates to host.fetchImpl.
  ctx.fetch = (url, opts) => { calls.fetch.push({ url, opts }); return pending; };
  const a = ctx.run();
  const b = ctx.run();
  release({ type: 'opaque' });
  assert.equal(await a, true);
  assert.equal(await b, true);
  assert.equal(calls.fetch.length, 1);
});
