// Contract tests for js/bridge.js — the narrow API future feature modules use.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { createBridge, bridgeCopy, GAIDRID_BRIDGE_METHODS } =
  loadScript('js/bridge.js', ['createBridge', 'bridgeCopy', 'GAIDRID_BRIDGE_METHODS']);
// VM-loaded values come from another realm; JSON round-trip before deep compare.
const same = (a, b, msg) => msg === undefined
  ? assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
  : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

function fixture(keys, data) {
  const calls = [];
  const adapter = {
    read: (k) => { calls.push(['read', k]); return data[k]; },
    patch: (p) => { calls.push(['patch', p]); Object.assign(data, p); return true; },
    save: () => calls.push(['save']),
    t: (k) => (k === 'greet' ? 'Hello {name}' : k),
    esc: (s) => '<' + String(s) + '>',
    confirm: (m, fn) => calls.push(['confirm', m, typeof fn]),
    toast: (m) => calls.push(['toast', m]),
    modal: (id, o) => calls.push(['modal', id, o]),
    navTo: (u) => calls.push(['navTo', u]),
    perm: (n) => (n === 'tabs' ? 'granted' : 'denied')
  };
  return { api: createBridge(adapter, keys), calls, data, adapter };
}

test('bridge: exact approved method set, no state getter or chrome handle', () => {
  const b = fixture(['notes'], { notes: [] });
  same(Object.keys(b.api).sort(), [
    'confirm', 'esc', 'modal', 'navTo', 'onLayoutChange', 'patch', 'perm', 'read', 'save', 't', 'toast'
  ].sort());
  same([...GAIDRID_BRIDGE_METHODS].sort(), Object.keys(b.api).sort());
  assert.strictEqual(b.api.state, undefined);
  assert.strictEqual(b.api.chrome, undefined);
  assert.strictEqual(Object.isFrozen(b.api), true);
});

test('bridge: read is limited to whitelisted keys and returns a safe copy', () => {
  const data = { notes: [{ name: 'A', meta: { tags: ['x'] } }], secret: 'hidden' };
  const b = fixture(['notes'], data);
  const out = b.api.read('notes');
  same(out, data.notes);
  out[0].meta.tags.push('y');
  out[0].name = 'changed';
  assert.strictEqual(data.notes[0].name, 'A', 'mutation does not reach state');
  same(data.notes[0].meta.tags, ['x']);
  assert.strictEqual(b.api.read('secret'), undefined, 'non-whitelisted key is invisible');
  same(b.calls.filter((c) => c[0] === 'read').map((c) => c[1]), ['notes'],
    'adapter is not even asked for a non-whitelisted key');
  assert.strictEqual(b.api.read('missing'), undefined);
});

test('bridge: patch is all-or-nothing and rejects unknown keys', () => {
  const data = { notes: [], activeProfile: null, themeMode: 'light' };
  const b = fixture(['notes', 'activeProfile'], data);
  assert.strictEqual(b.api.patch({ notes: [1], themeMode: 'dark' }), false);
  assert.strictEqual(b.calls.filter((c) => c[0] === 'patch').length, 0, 'no partial application');
  same(data, { notes: [], activeProfile: null, themeMode: 'light' });
  assert.strictEqual(b.api.patch('nope'), false);
  assert.strictEqual(b.api.patch([]), false);
  assert.strictEqual(b.api.patch({}), false);
  assert.strictEqual(b.api.patch({ activeProfile: 'work' }), true);
  assert.strictEqual(data.activeProfile, 'work');
});

test('bridge: patch copies nested values before handing them to the adapter', () => {
  const data = { notes: [] };
  const b = fixture(['notes'], data);
  const incoming = [{ links: ['a'] }];
  assert.strictEqual(b.api.patch({ notes: incoming }), true);
  incoming[0].links.push('b');
  same(data.notes, [{ links: ['a'] }]);
});

test('bridge: onLayoutChange fires only after an accepted patch and can unsubscribe', () => {
  const b = fixture(['sectionOrder'], { sectionOrder: [] });
  const seen = [];
  const off = b.api.onLayoutChange((p) => seen.push(p));
  b.api.patch({ sectionOrder: ['clock'] });
  same(seen, [{ sectionOrder: ['clock'] }]);
  b.api.patch({ sectionOrder: ['search'] });
  assert.strictEqual(seen.length, 2);
  off();
  b.api.patch({ sectionOrder: ['clock'] });
  assert.strictEqual(seen.length, 2);
  const result = b.api.patch({ sectionOrder: [] });
  assert.strictEqual(typeof result, 'boolean');
});

test('bridge: remaining methods delegate to the adapter only', () => {
  const b = fixture([], {});
  b.api.save();
  b.api.confirm('Sure?', () => {});
  b.api.toast('Done');
  b.api.modal('xModal', true);
  b.api.navTo('https://example.com');
  same(b.calls.map((c) => c[0]),
    ['save', 'confirm', 'toast', 'modal', 'navTo']);
  assert.strictEqual(b.api.t('greet', { name: 'Ada' }), 'Hello Ada');
  assert.strictEqual(b.api.t('missing'), 'missing');
  assert.strictEqual(b.api.esc('&'), '<&>');
  assert.strictEqual(b.api.perm('tabs'), 'granted');
  assert.strictEqual(b.api.perm('bookmarks'), 'denied');
});

test('bridgeCopy: drops prototype-polluting keys', () => {
  const src = JSON.parse('{"ok":1,"__proto__":{"polluted":true},"constructor":"x"}');
  const out = bridgeCopy(src);
  assert.strictEqual(out.ok, 1);
  assert.strictEqual({}.polluted, undefined);
});
