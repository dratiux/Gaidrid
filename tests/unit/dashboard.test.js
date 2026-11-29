// Unit tests for js/dashboard.js: the "Today" section is deterministic and
// reads only data already in state — no clock, no chrome APIs, no fetches.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { dashCount, dashboardSummary, dashboardViewState } =
  loadScript('js/dashboard.js', ['dashCount', 'dashboardSummary', 'dashboardViewState']);

const plain = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(plain(a), plain(b))
  : assert.deepStrictEqual(plain(a), plain(b), msg);

test('dashboard: dashCount clamps junk and negatives to 0', () => {
  assert.strictEqual(dashCount(3), 3);
  assert.strictEqual(dashCount(2.9), 2);
  assert.strictEqual(dashCount(-1), 0);
  assert.strictEqual(dashCount('4'), 0);
  assert.strictEqual(dashCount(null), 0);
});

test('dashboard: empty state yields all-zero summary', () => {
  same(dashboardSummary({}, '2026-11-27'), {
    tasksOpen: 0, tasksDone: 0, focusToday: 0, newsRead: 0, workspaces: 0
  });
});

test('dashboard: tasks split into open/done without mutating input', () => {
  const data = { tasks: [
    { id: 'a', text: 'A', done: false },
    { id: 'b', text: 'B', done: true },
    { id: 'c', text: 'C' },
    null
  ] };
  const s = dashboardSummary(data, '2026-11-27');
  assert.strictEqual(s.tasksOpen, 2, 'junk entries are ignored');
  assert.strictEqual(s.tasksDone, 1);
  assert.strictEqual(data.tasks.length, 4, 'input untouched');
});

test('dashboard: only the given day counts as focus today', () => {
  const data = { pomoStats: { '2026-11-27': 4, '2026-11-26': 9, '2026-11-28': 7 } };
  assert.strictEqual(dashboardSummary(data, '2026-11-27').focusToday, 4);
  assert.strictEqual(dashboardSummary(data, '2026-11-26').focusToday, 9);
  assert.strictEqual(dashboardSummary(data, '2026-12-01').focusToday, 0);
});

test('dashboard: corrupt stats/arrays never throw', () => {
  const s = dashboardSummary({
    tasks: 'not-an-array', pomoStats: [], newsRead: {}, workspaces: 'x'
  }, '2026-11-27');
  same(s, { tasksOpen: 0, tasksDone: 0, focusToday: 0, newsRead: 0, workspaces: 0 });
});

test('dashboard: counts news read and workspaces from existing data only', () => {
  const s = dashboardSummary({
    newsRead: ['a', 'b', 'c'], workspaces: [{ name: 'X' }],
    pomoStats: { '2026-11-27': 2 }
  }, '2026-11-27');
  assert.strictEqual(s.newsRead, 3);
  assert.strictEqual(s.workspaces, 1);
  assert.strictEqual(s.focusToday, 2);
});

test('dashboard: summary is deterministic (same input, same output)', () => {
  const data = { tasks: [{ id: 'a' }], pomoStats: { '2026-11-27': 1 } };
  same(dashboardSummary(data, '2026-11-27'), dashboardSummary(data, '2026-11-27'));
});

test('dashboard: view state is opt-in (strict true)', () => {
  same(dashboardViewState(true), { mode: 'show' });
  same(dashboardViewState(false), { mode: 'hidden' });
  same(dashboardViewState(), { mode: 'hidden' });
  same(dashboardViewState('yes'), { mode: 'hidden' });
});
