// Unit tests for js/workspaces.js: pure URL gating, sanitization of persisted
// workspaces, restore plan (valid vs skipped), confirm threshold, and the
// visibility/permission view-state machine. No chrome or DOM needed.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { validTabUrl, workspaceName, sanitizeWorkspace, sanitizeWorkspaceList,
  workspaceRestorePlan, restoresNeedConfirm, workspaceViewState,
  WORKSPACE_TAB_CAP, WORKSPACE_LIST_CAP } =
  loadScript('js/workspaces.js', ['validTabUrl', 'workspaceName', 'sanitizeWorkspace',
    'sanitizeWorkspaceList', 'workspaceRestorePlan', 'restoresNeedConfirm',
    'workspaceViewState', 'WORKSPACE_TAB_CAP', 'WORKSPACE_LIST_CAP']);

const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b)
  : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, msg);

test('workspaces: validTabUrl accepts only http(s) web URLs', () => {
  assert.strictEqual(validTabUrl('https://example.com/a?b=1'), true);
  assert.strictEqual(validTabUrl('http://localhost:8080/x'), true);
  for (const bad of ['chrome://newtab', 'chrome-extension://x/y', 'about:blank', 'edge://favorites',
    'file:///etc/passwd', 'data:text/html,hi', 'javascript:alert(1)', 'view-source:https://x', '', null, undefined]) {
    assert.strictEqual(validTabUrl(bad), false, String(bad));
  }
});

test('workspaces: validTabUrl rejects malformed and whitespace-only URLs', () => {
  assert.strictEqual(validTabUrl('not a url'), false);
  assert.strictEqual(validTabUrl('https://'), false);
  assert.strictEqual(validTabUrl('   '), false);
});

test('workspaces: workspaceName trims, collapses whitespace, caps length', () => {
  assert.strictEqual(workspaceName('  Work   session  '), 'Work session');
  assert.strictEqual(workspaceName('a\n\tb\tc'), 'a b c');
  assert.strictEqual(workspaceName('x'.repeat(60)).length, 48);
  assert.strictEqual(workspaceName(null), '');
  assert.strictEqual(workspaceName(''), '');
});

test('workspaces: sanitizeWorkspace drops unusable entries', () => {
  assert.strictEqual(sanitizeWorkspace(null), null);
  assert.strictEqual(sanitizeWorkspace('work'), null);
  assert.strictEqual(sanitizeWorkspace({ name: '   ' }), null);
  assert.strictEqual(sanitizeWorkspace({ name: 'X', tabs: [] }).name, 'X');
});

test('workspaces: sanitizeWorkspace keeps only http(s) tabs and dedupes by URL', () => {
  const ws = sanitizeWorkspace({
    id: 'w1', name: 'Reading', savedAt: 1700,
    tabs: [
      { title: 'A', url: 'https://a.example' },
      { title: 'A again', url: 'https://a.example' },
      { title: 'Bad', url: 'chrome://settings' },
      { title: 'B', url: 'http://b.example/x' },
      null,
      { title: '', url: 'https://c.example' }
    ]
  });
  same(ws.tabs, [
    { title: 'A', url: 'https://a.example' },
    { title: 'B', url: 'http://b.example/x' },
    { title: '', url: 'https://c.example' }
  ]);
  assert.strictEqual(ws.id, 'w1');
  assert.strictEqual(ws.savedAt, 1700);
});

test('workspaces: sanitizeWorkspace normalizes title/name and clamps savedAt', () => {
  const ws = sanitizeWorkspace({
    name: '  My   list  ', savedAt: 12.9,
    tabs: [{ title: '  Hello   world ', url: 'https://x.example' }]
  });
  assert.strictEqual(ws.name, 'My list');
  assert.strictEqual(ws.tabs[0].title, 'Hello world');
  assert.strictEqual(ws.savedAt, 12);
  assert.strictEqual(sanitizeWorkspace({ name: 'Y', savedAt: 'nope' }).savedAt, 0);
});

test('workspaces: sanitizeWorkspace caps tabs', () => {
  const tabs = Array.from({ length: WORKSPACE_TAB_CAP + 10 }, (_, i) => ({ title: String(i), url: 'https://x.example/' + i }));
  assert.strictEqual(sanitizeWorkspace({ name: 'Big', tabs }).tabs.length, WORKSPACE_TAB_CAP);
});

test('workspaces: sanitizeWorkspaceList tolerates corrupt payloads', () => {
  same(sanitizeWorkspaceList(null), []);
  same(sanitizeWorkspaceList('oops'), []);
  same(sanitizeWorkspaceList([null, 7, { name: '' }, { name: 'Ok' }]).map((w) => w.name), ['Ok']);
});

test('workspaces: sanitizeWorkspaceList dedupes names case-insensitively', () => {
  const list = sanitizeWorkspaceList([
    { name: 'Work', tabs: [{ url: 'https://a.example' }] },
    { name: 'work', tabs: [{ url: 'https://b.example' }] },
    { name: 'Play', tabs: [{ url: 'https://c.example' }] }
  ]);
  same(list.map((w) => w.name), ['Work', 'Play']);
});

test('workspaces: sanitizeWorkspaceList caps the number of workspaces', () => {
  const list = Array.from({ length: WORKSPACE_LIST_CAP + 5 }, (_, i) => ({ name: 'W' + i }));
  assert.strictEqual(sanitizeWorkspaceList(list).length, WORKSPACE_LIST_CAP);
});

test('workspaces: workspaceRestorePlan splits valid and skipped URLs', () => {
  const plan = workspaceRestorePlan({ tabs: [
    { title: 'Good', url: 'https://a.example' },
    { title: 'Bad', url: 'file:///tmp/x' },
    { title: 'Also bad', url: 'about:blank' },
    { title: 'Good 2', url: 'http://b.example' }
  ] });
  same(plan.valid, [
    { title: 'Good', url: 'https://a.example' },
    { title: 'Good 2', url: 'http://b.example' }
  ]);
  same(plan.skipped, ['file:///tmp/x', 'about:blank']);
});

test('workspaces: workspaceRestorePlan handles empty/corrupt workspaces', () => {
  same(workspaceRestorePlan(null), { valid: [], skipped: [] });
  same(workspaceRestorePlan({}), { valid: [], skipped: [] });
  same(workspaceRestorePlan({ tabs: [null, { title: 'X' }] }), { valid: [], skipped: ['', ''] });
});

test('workspaces: restoresNeedConfirm threshold (5 tabs)', () => {
  assert.strictEqual(restoresNeedConfirm(0), false);
  assert.strictEqual(restoresNeedConfirm(5), false);
  assert.strictEqual(restoresNeedConfirm(6), true);
  assert.strictEqual(restoresNeedConfirm(20), true);
});

test('workspaces: workspaceViewState hidden when the section is off', () => {
  same(workspaceViewState({ show: false, perm: true, workspaces: [{ name: 'X' }] }),
    { mode: 'hidden', workspaces: [] });
  same(workspaceViewState(), { mode: 'hidden', workspaces: [] });
});

test('workspaces: workspaceViewState asks for permission before showing data', () => {
  same(workspaceViewState({ show: true, perm: false, workspaces: [{ name: 'X' }] }),
    { mode: 'prompt', workspaces: [] });
});

test('workspaces: workspaceViewState empty vs list', () => {
  same(workspaceViewState({ show: true, perm: true, workspaces: [] }),
    { mode: 'empty', workspaces: [] });
  same(workspaceViewState({ show: true, perm: true, workspaces: null }),
    { mode: 'empty', workspaces: [] });
  const list = [{ name: 'X', tabs: [] }];
  same(workspaceViewState({ show: true, perm: true, workspaces: list }),
    { mode: 'list', workspaces: list });
});
