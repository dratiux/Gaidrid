// Save-readiness gate: onboarding must initialize before any prefs write,
// including the recurring 5-second snapshot.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { createSaveGate } = loadScript('js/persist.js', ['createSaveGate']);

function clock() {
  const jobs = new Map();
  let seq = 0;
  const set = (fn, ms) => { const id = ++seq; jobs.set(id, { fn, ms }); return id; };
  const clear = (id) => { jobs.delete(id); };
  return {
    jobs,
    setTimeout: set, clearTimeout: clear, setInterval: set,
    tick(ms) {
      const due = [...jobs.entries()].filter(([, j]) => j.ms === ms);
      due.forEach(([id, j]) => { jobs.delete(id); j.fn(); });
    }
  };
}

test('persist: no write before start, including no recurring snapshot', () => {
  let writes = 0;
  const c = clock();
  const gate = createSaveGate(() => { writes++; }, c);
  gate.queue();
  c.tick(400);
  c.tick(5000);
  assert.strictEqual(writes, 0);
  assert.strictEqual(gate.hasPending(), true);
  assert.strictEqual(gate.isReady(), false);
});

test('persist: start flushes buffered saves exactly once and enables writes', () => {
  let writes = 0;
  const c = clock();
  const gate = createSaveGate(() => { writes++; }, c);
  gate.queue();
  gate.queue();
  assert.strictEqual(gate.start(), true);
  assert.strictEqual(writes, 1, 'buffered saves coalesced into one write');
  assert.strictEqual(gate.hasPending(), false);
  assert.strictEqual(gate.start(), false, 'start is idempotent');
  c.tick(5000);
  assert.strictEqual(writes, 2, '5s snapshot now runs');
});

test('persist: post-start saves coalesce with a 400ms trailing flush', () => {
  let writes = 0;
  const c = clock();
  const gate = createSaveGate(() => { writes++; }, c);
  gate.start();
  gate.queue();
  gate.queue();
  assert.strictEqual(writes, 0);
  c.tick(400);
  assert.strictEqual(writes, 1);
  c.tick(400);
  assert.strictEqual(writes, 1, 'timer was cleared');
});

test('persist: unload before readiness buffers instead of writing prefs', () => {
  let writes = 0;
  const c = clock();
  const gate = createSaveGate(() => { writes++; }, c);
  gate.flush();
  gate.flush();
  assert.strictEqual(writes, 0);
  assert.strictEqual(gate.hasPending(), true);
  gate.start();
  assert.strictEqual(writes, 1);
});

test('persist: a throwing flush never breaks the gate', () => {
  const c = clock();
  const gate = createSaveGate(() => { throw new Error('storage down'); }, c);
  gate.start();
  assert.doesNotThrow(() => { gate.queue(); c.tick(400); c.tick(5000); });
});
