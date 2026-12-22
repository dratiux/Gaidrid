// Tab Manager action wiring regression: the three action buttons must receive
// their existing click handlers, and those handlers must preserve the save
// transaction (prompt -> confirm -> save -> close only saved tabs).
// The real controller IIFE is extracted verbatim from js/app.js and executed
// with a DOM stand-in and injected collaborators; handlers are not reimplemented.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadScripts } = require('./lib.js');

const R = path.resolve(__dirname, '..', '..') + '/';
const appSrc = fs.readFileSync(R + 'js/app.js', 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));

const PURE = loadScripts(['js/workspaces.js', 'js/tab-manager.js'], [
  'validTabUrl', 'workspaceName', 'sanitizeWorkspace', 'sanitizeWorkspaceList',
  'tabMetadata', 'tabManagerViewModel', 'tabManagerPanelState',
  'reconcileSelection', 'toggleTabSelection', 'selectTabs',
  'buildTabWorkspace', 'tabCloseDecision'
]);

function extractController() {
  const start = appSrc.indexOf('(function gaidridTabManager() {');
  assert.ok(start >= 0, 'missing tab manager controller in app.js');
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = start; i < appSrc.length; i++) {
    const c = appSrc[i];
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
      if (depth === 0) return appSrc.slice(start, i + 1) + ')();';
    }
  }
  throw new Error('unbalanced braces in tab manager controller');
}
const CONTROLLER = extractController();

class ClassList {
  constructor() { this.items = new Set(); }
  add(...n) { n.forEach((x) => this.items.add(x)); }
  remove(...n) { n.forEach((x) => this.items.delete(x)); }
  contains(n) { return this.items.has(n); }
  toggle(n, force) {
    const on = force === undefined ? !this.items.has(n) : !!force;
    if (on) this.items.add(n); else this.items.delete(n);
    return on;
  }
}

class El {
  constructor(id) {
    this.id = id;
    this.listeners = Object.create(null);
    this.classList = new ClassList();
    this.attrs = Object.create(null);
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.checked = false;
    this.rows = [];
  }
  addEventListener(type, fn) {
    (this.listeners[type] || (this.listeners[type] = [])).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this.listeners[type] || [];
    const i = list.indexOf(fn);
    if (i !== -1) list.splice(i, 1);
  }
  dispatch(type, event) {
    (this.listeners[type] || []).slice().forEach((fn) => fn(event || {}));
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
  querySelectorAll() { return this.rows; }
  closest() { return new El('label'); }
}

const PANEL_IDS = ['tmLoading', 'tmDenied', 'tmError', 'tmEmpty', 'tmNoMatch', 'tmList'];
const ALL_IDS = [
  'tabManagerModal', 'tmSearch', 'tmGroupBtn', 'tmSelectAllBtn', 'tmClearSelBtn',
  'tmRefreshBtn', 'tmCloseBtn', 'tmSettingsBtn', 'tmMeta', 'tmSelectedLabel',
  'tmSaveBtn', 'tmSaveCloseBtn', 'tmCloseSelBtn', 'tabsBtn', ...PANEL_IDS
];

function harness(opts) {
  const o = opts || {};
  const byId = Object.create(null);
  ALL_IDS.filter((id) => !o.omit || o.omit.indexOf(id) === -1).forEach((id) => { byId[id] = new El(id); });
  const doc = { getElementById: (id) => byId[id] || null };
  const calls = { prompts: [], confirms: [], notifications: [], patch: [], save: 0, tabsRemoved: [], refreshPerm: 0, load: 0 };
  let workspaces = [];

  const openPromptModal = (cfg, cb) => { calls.prompts.push({ cfg: plain(cfg), cb }); };
  const openConfirmModal = (message, okLabel, onOk) => { calls.confirms.push({ message, okLabel, onOk }); };
  const bridgeApi = {
    t: (key) => key,
    esc: (s) => String(s),
    perm: () => (o.perm === undefined ? 'granted' : o.perm),
    read: (key) => (key === 'workspaces' ? workspaces.slice() : undefined),
    patch: (p) => {
      if (!p || !Object.prototype.hasOwnProperty.call(p, 'workspaces')) return false;
      calls.patch.push(plain(p.workspaces));
      if (o.patchFails) return false;
      workspaces = plain(p.workspaces);
      return true;
    },
    save: () => { calls.save++; },
    confirm: (message, onOk) => openConfirmModal(message, 'OK', onOk),
    toast: () => {}
  };
  const chrome = {
    runtime: {},
    tabs: {
      query: (_, cb) => cb(plain(o.tabs || [])),
      remove: (ids, cb) => { calls.tabsRemoved.push(plain(ids)); if (cb) cb(); },
      onRemoved: { addListener() {}, removeListener() {} },
      onUpdated: { addListener() {}, removeListener() {} },
      onActivated: { addListener() {}, removeListener() {} }
    }
  };
  const ctx = {
    document: doc,
    window: { Gaidrid: bridgeApi },
    chrome,
    console,
    URL,
    setTimeout,
    clearTimeout,
    Date,
    wsNotify: (m) => calls.notifications.push(m),
    openPromptModal,
    openConfirmModal,
    renderWorkspaces: () => {},
    clickBtn: () => {},
    openTabManager: () => {},
    closeTabManager: () => {},
    refreshPalettePerm: () => { calls.refreshPerm++; return Promise.resolve(null); },
    tabManagerViewModel: PURE.tabManagerViewModel,
    tabManagerPanelState: PURE.tabManagerPanelState,
    tabMetadata: PURE.tabMetadata,
    reconcileSelection: PURE.reconcileSelection,
    toggleTabSelection: PURE.toggleTabSelection,
    selectTabs: PURE.selectTabs,
    buildTabWorkspace: PURE.buildTabWorkspace,
    tabCloseDecision: PURE.tabCloseDecision,
    sanitizeWorkspaceList: PURE.sanitizeWorkspaceList,
    workspaceName: PURE.workspaceName,
    validTabUrl: PURE.validTabUrl
  };
  vm.createContext(ctx, { name: 'tab-manager-wiring' });
  vm.runInContext(CONTROLLER, ctx, { filename: 'js/app.js#gaidridTabManager' });

  return {
    byId,
    calls,
    get workspaces() { return workspaces; },
    load: async () => {
      ctx.gaidridTabManagerLoad();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    submitPrompt: (name) => { const p = calls.prompts.pop(); p.cb(name); },
    cancelPrompt: () => { calls.prompts.pop(); },
    confirmOk: () => { const c = calls.confirms.pop(); c.onOk(); },
    confirmCancel: () => { calls.confirms.pop(); }
  };
}

function fakeCheckbox(key) {
  return {
    getAttribute: (name) => (name === 'data-tm-key' ? key : null),
    matches: () => true,
    closest: () => new El('label')
  };
}

const WEB_TABS = [
  { id: 101, title: 'Alpha', url: 'https://example.com/a', active: true },
  { id: 102, title: 'Beta', url: 'https://example.com/b' },
  { id: 103, title: 'Settings', url: 'chrome://settings' }
];

test('each action button receives exactly one click listener', () => {
  const h = harness();
  ['tmSaveBtn', 'tmSaveCloseBtn', 'tmCloseSelBtn'].forEach((id) => {
    assert.equal(h.byId[id].listeners.click.length, 1, id + ' has one click handler');
  });
  assert.equal(h.byId.tabsBtn.listeners.click.length, 1, 'dock trigger still has one handler');
});

test('missing action elements do not break controller initialization', () => {
  assert.doesNotThrow(() => harness({ omit: ['tmSaveBtn', 'tmSaveCloseBtn', 'tmCloseSelBtn'] }));
  assert.doesNotThrow(() => harness({ omit: ['tabManagerModal'] }));
});

test('save with zero selection shows the selection notice and opens no prompt', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSaveBtn.dispatch('click');
  assert.equal(h.calls.prompts.length, 0, 'no prompt');
  assert.equal(h.calls.patch.length, 0, 'no workspace write');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure');
  assert.ok(h.calls.notifications.indexOf('tm_select_first') !== -1, 'selection notice shown');
});

test('save with eligible selection opens the prompt and persists the named workspace', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveBtn.dispatch('click');
  assert.equal(h.calls.prompts.length, 1, 'prompt opened');
  assert.equal(h.calls.prompts[0].cfg.title, 'ws_save');
  h.submitPrompt('Saved WS');
  assert.equal(h.calls.patch.length, 1, 'one workspace write');
  assert.equal(h.workspaces[0].name, 'Saved WS');
  assert.deepEqual(h.workspaces[0].tabs.map((t) => t.url), ['https://example.com/a', 'https://example.com/b']);
  assert.deepEqual(h.calls.tabsRemoved, [], 'save never closes tabs');
  assert.equal(h.byId.tabManagerModal.classList.contains('opacity-0'), false, 'manager stays open');
});

test('cancelling the save prompt writes nothing', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveBtn.dispatch('click');
  h.cancelPrompt();
  assert.equal(h.calls.patch.length, 0, 'no workspace write');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure');
});

test('an empty workspace name writes nothing', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveBtn.dispatch('click');
  h.submitPrompt('   ');
  assert.equal(h.calls.patch.length, 0, 'no workspace write');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure');
  assert.ok(h.calls.notifications.indexOf('ws_name_required') !== -1, 'name notice shown');
});

test('save and close opens the prompt before the confirmation', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveCloseBtn.dispatch('click');
  assert.equal(h.calls.prompts.length, 1, 'prompt opened first');
  assert.equal(h.calls.confirms.length, 0, 'no confirm before the name is supplied');
  h.submitPrompt('Close WS');
  assert.equal(h.calls.confirms.length, 1, 'confirm opened after prompt');
  assert.equal(h.calls.patch.length, 0, 'no save before confirmation');
});

test('cancelling save and close at either stage closes no tabs', async () => {
  const cancelPrompt = harness({ tabs: WEB_TABS });
  await cancelPrompt.load();
  cancelPrompt.byId.tmSelectAllBtn.dispatch('click');
  cancelPrompt.byId.tmSaveCloseBtn.dispatch('click');
  cancelPrompt.cancelPrompt();
  assert.equal(cancelPrompt.calls.confirms.length, 0, 'no confirm after prompt cancel');
  assert.equal(cancelPrompt.calls.patch.length, 0, 'no save');
  assert.deepEqual(cancelPrompt.calls.tabsRemoved, [], 'no closure');

  const cancelConfirm = harness({ tabs: WEB_TABS });
  await cancelConfirm.load();
  cancelConfirm.byId.tmSelectAllBtn.dispatch('click');
  cancelConfirm.byId.tmSaveCloseBtn.dispatch('click');
  cancelConfirm.submitPrompt('Close WS');
  cancelConfirm.confirmCancel();
  assert.equal(cancelConfirm.calls.patch.length, 0, 'no save after confirm cancel');
  assert.deepEqual(cancelConfirm.calls.tabsRemoved, [], 'no closure');
});

test('successful save and close removes only successfully saved tabs', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveCloseBtn.dispatch('click');
  h.submitPrompt('Close WS');
  h.confirmOk();
  assert.equal(h.calls.patch.length, 1, 'workspace saved');
  assert.deepEqual(h.calls.tabsRemoved, [[101, 102]], 'non-web tab 103 not closed');
  assert.ok(h.calls.patch[0][0].tabs.length === 2, 'only eligible urls persisted');
});

test('failed workspace persistence never closes tabs', async () => {
  const h = harness({ tabs: WEB_TABS, patchFails: true });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveCloseBtn.dispatch('click');
  h.submitPrompt('Failed Save');
  h.confirmOk();
  assert.equal(h.calls.patch.length, 1, 'save was attempted');
  assert.equal(h.workspaces.length, 0, 'nothing was persisted');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure after a failed save');
});

test('a save with no eligible tabs never closes tabs', async () => {
  const h = harness({ tabs: [WEB_TABS[2]] });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmSaveCloseBtn.dispatch('click');
  h.submitPrompt('No Eligible');
  h.confirmOk();
  assert.equal(h.calls.patch.length, 0, 'no workspace write');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure without a saved tab');
  assert.ok(h.calls.notifications.indexOf('tm_saved_none') !== -1, 'skip notice shown');
});

test('close selected requires confirmation and cancel closes nothing', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmCloseSelBtn.dispatch('click');
  assert.equal(h.calls.confirms.length, 1, 'confirmation shown');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure before confirmation');
  h.confirmCancel();
  assert.deepEqual(h.calls.tabsRemoved, [], 'cancel closes nothing');
});

test('confirmed close selected removes only selected closeable ids', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  const cb = fakeCheckbox('id:102');
  h.byId.tmList.rows = [cb];
  h.byId.tmList.dispatch('change', { target: cb });
  h.byId.tmCloseSelBtn.dispatch('click');
  h.confirmOk();
  assert.deepEqual(h.calls.tabsRemoved, [[102]], 'only the selected id is removed');
  assert.equal(h.calls.patch.length, 0, 'closing does not write a workspace');
});

test('permission denial blocks prompt, confirm, save and closure', async () => {
  const h = harness({ tabs: WEB_TABS, perm: 'denied' });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  ['tmSaveBtn', 'tmSaveCloseBtn', 'tmCloseSelBtn'].forEach((id) => h.byId[id].dispatch('click'));
  assert.equal(h.calls.prompts.length, 0, 'no prompt');
  assert.equal(h.calls.confirms.length, 0, 'no confirm');
  assert.equal(h.calls.patch.length, 0, 'no workspace write');
  assert.deepEqual(h.calls.tabsRemoved, [], 'no closure');
});

test('selection clearing after select-all is observed by the action handlers', async () => {
  const h = harness({ tabs: WEB_TABS });
  await h.load();
  h.byId.tmSelectAllBtn.dispatch('click');
  h.byId.tmClearSelBtn.dispatch('click');
  h.byId.tmSaveBtn.dispatch('click');
  assert.equal(h.calls.prompts.length, 0, 'cleared selection opens no prompt');
  const cb = fakeCheckbox('id:101');
  h.byId.tmList.rows = [cb];
  h.byId.tmList.dispatch('change', { target: cb });
  h.byId.tmSaveBtn.dispatch('click');
  assert.equal(h.calls.prompts.length, 1, 'fresh checkbox selection is honoured');
});
