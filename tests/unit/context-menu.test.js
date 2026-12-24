// Context-menu item lists are pure: each context produces a deterministic
// tree before any DOM exists. These tests pin that tree.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { contextMenuItems } = loadScript('js/context-menu.js', ['contextMenuItems']);

const ids = (items) => Array.from(items.flatMap((item) => {
  if (item.type === 'group') return item.items.map((i) => i.id);
  return item.id ? [item.id] : [];
}));
const types = (items) => Array.from(items, (i) => i.type);

test('page: base commands in a stable order', () => {
  const items = contextMenuItems('page', {});
  assert.deepStrictEqual(ids(items), [
    'page:add-shortcut', 'page:new-note', 'page:start-focus', 'page:change-theme', 'page:settings'
  ]);
  assert.ok(!types(items).includes('group'));
});

test('page: paste and search appears only when the clipboard holds text', () => {
  assert.ok(!ids(contextMenuItems('page', { clipboardText: '' })).includes('page:paste-search'));
  const items = contextMenuItems('page', { clipboardText: 'gaidrid' });
  assert.ok(ids(items).includes('page:paste-search'));
});

test('page: an open window appends a named window group after a separator', () => {
  const items = contextMenuItems('page', { hasWindow: true, windowName: 'Tasks' });
  assert.strictEqual(items[items.length - 2].type, 'separator');
  const group = items[items.length - 1];
  assert.strictEqual(group.type, 'group');
  assert.strictEqual(group.label, 'Tasks');
  assert.deepStrictEqual(Array.from(group.items, (i) => i.id), ['window:minimize', 'window:recentre', 'window:close']);
});

test('shortcut: commands then a separator and the danger delete last', () => {
  const items = contextMenuItems('shortcut', {});
  assert.deepStrictEqual(ids(items), [
    'shortcut:open', 'shortcut:edit', 'shortcut:color', 'shortcut:new-tab', 'shortcut:delete'
  ]);
  assert.strictEqual(items[items.length - 2].type, 'separator');
  assert.strictEqual(items[items.length - 1].danger, true);
});

test('window: only the three window commands', () => {
  assert.deepStrictEqual(ids(contextMenuItems('window', {})), ['window:minimize', 'window:recentre', 'window:close']);
});

test('window: an extra action follows a separator', () => {
  const items = contextMenuItems('window', { extraAction: { label: 'Clear completed', icon: 'fa-broom' } });
  assert.deepStrictEqual(ids(items), ['window:minimize', 'window:recentre', 'window:close', 'window:action']);
  assert.strictEqual(items[items.length - 2].type, 'separator');
  assert.strictEqual(items[items.length - 1].label, 'Clear completed');
});

test('text: paste items are gated by clipboard text', () => {
  const empty = contextMenuItems('text', { selectedText: 'hello' });
  const withClipboard = contextMenuItems('text', { selectedText: 'hello', clipboardText: 'paste me' });
  const byId = (items, id) => items.find((i) => i.id === id);
  assert.strictEqual(byId(empty, 'text:paste').disabled, true);
  assert.strictEqual(byId(empty, 'text:paste-plain').disabled, true);
  assert.strictEqual(byId(withClipboard, 'text:paste').disabled, false);
  assert.strictEqual(byId(withClipboard, 'text:paste-plain').disabled, false);
});

test('text: cut, copy and search need a selection', () => {
  const noSelection = contextMenuItems('text', { clipboardText: 'x' });
  const selected = contextMenuItems('text', { selectedText: 'word' });
  const byId = (items, id) => items.find((i) => i.id === id);
  assert.strictEqual(byId(noSelection, 'text:cut').disabled, true);
  assert.strictEqual(byId(noSelection, 'text:copy').disabled, true);
  assert.strictEqual(byId(noSelection, 'text:search-selection').disabled, true);
  assert.strictEqual(byId(selected, 'text:cut').disabled, false);
  assert.strictEqual(byId(selected, 'text:search-selection').disabled, false);
});

test('page: the theme item names the active theme', () => {
  const light = contextMenuItems('page', { themeActive: 'light' }).find((i) => i.id === 'page:change-theme');
  const dark = contextMenuItems('page', { themeActive: 'dark' }).find((i) => i.id === 'page:change-theme');
  assert.match(light.label, /Light/);
  assert.match(dark.label, /Dark/);
  assert.notStrictEqual(light.label, dark.label);
});

test('topsite: open, new tab, copy and add-as-shortcut', () => {
  assert.deepStrictEqual(ids(contextMenuItems('topsite', {})),
    ['topsite:open', 'topsite:new-tab', 'topsite:copy-link', 'topsite:add-shortcut']);
});

test('workspace: restore, rename, save, copy links, then a danger delete', () => {
  const items = contextMenuItems('workspace', {});
  assert.deepStrictEqual(ids(items),
    ['workspace:restore', 'workspace:rename', 'workspace:save-current', 'workspace:copy-links', 'workspace:delete']);
  assert.strictEqual(items[items.length - 1].danger, true);
});

test('dashboard: Open first, then the page items', () => {
  const items = contextMenuItems('dashboard', {});
  assert.strictEqual(items[0].id, 'dashboard:open');
  assert.ok(ids(items).includes('page:settings'));
});

test('weather: open, refresh, hide', () => {
  assert.deepStrictEqual(ids(contextMenuItems('weather', {})), ['weather:open', 'weather:refresh', 'weather:hide']);
});

test('text: a blocked clipboard explains the paste state', () => {
  const items = contextMenuItems('text', { clipboardBlocked: true });
  const paste = items.find((i) => i.id === 'text:paste');
  assert.match(paste.label, /permission/i);
  assert.strictEqual(paste.disabled, true);
});

test('task: toggle, edit, then a confirmed danger delete', () => {
  const items = contextMenuItems('task', {});
  assert.deepStrictEqual(ids(items), ['task:toggle', 'task:edit', 'task:delete']);
  assert.strictEqual(items[items.length - 1].danger, true);
  assert.ok(items[items.length - 1].confirm);
});

test('news: the mark label follows the read state', () => {
  const unread = contextMenuItems('news', { read: false });
  const read = contextMenuItems('news', { read: true });
  assert.deepStrictEqual(ids(unread), ['news:open', 'news:mark', 'news:copy-link']);
  assert.match(unread[1].label, /read/i);
  assert.notStrictEqual(unread[1].label, read[1].label);
});

test('tab: close, close others, copy URL', () => {
  assert.deepStrictEqual(ids(contextMenuItems('tab', {})), ['tab:close', 'tab:close-others', 'tab:copy-url']);
});

test('unknown: empty list so the native menu stays', () => {
  assert.strictEqual(contextMenuItems('other', {}).length, 0);
});
