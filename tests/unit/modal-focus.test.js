// F-02/F-05 regression tests: closed dialogs are unreachable, open dialogs
// receive and contain focus, and close restores the original trigger.
// A small DOM stand-in is used because the lifecycle helper's boundary is the
// browser DOM; real browser behavior is verified separately.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const plain = (v) => JSON.parse(JSON.stringify(v));

function matchSimple(el, selector) {
  if (selector === 'a[href]') return el.tagName === 'A' && el.hasAttribute('href');
  if (selector === '[tabindex]:not([tabindex="-1"])') {
    return el.hasAttribute('tabindex') && el.getAttribute('tabindex') !== '-1';
  }
  if (selector === '[role="dialog"][aria-modal="true"]') {
    return el.getAttribute('role') === 'dialog' && el.getAttribute('aria-modal') === 'true';
  }
  if (selector === '[inert]') return el.hasAttribute('inert');
  if (selector === '[hidden]') return el.hasAttribute('hidden') || el.hidden === true;
  if (selector === '[aria-hidden="true"]') return el.getAttribute('aria-hidden') === 'true';
  if (selector === '[data-initial-focus]') return el.hasAttribute('data-initial-focus');
  return el.tagName === selector.toUpperCase();
}

class ClassList {
  constructor() { this.items = new Set(); }
  add(...names) { names.forEach((name) => this.items.add(name)); }
  remove(...names) { names.forEach((name) => this.items.delete(name)); }
  contains(name) { return this.items.has(name); }
}

class Element {
  constructor(tag, attrs) {
    this.tagName = tag.toUpperCase();
    this.attrs = Object.assign({}, attrs || {});
    this.classList = new ClassList();
    this.children = [];
    this.parentElement = null;
    this.disabled = false;
    this.hidden = this.hasAttribute('hidden');
    this.isConnected = true;
    this.doc = null;
  }
  get id() { return this.getAttribute('id') || ''; }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? String(this.attrs[name]) : null;
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }
  matches(selector) { return selector.split(',').some((s) => matchSimple(this, s.trim())); }
  closest(selector) {
    let cur = this;
    while (cur) { if (cur.matches(selector)) return cur; cur = cur.parentElement; }
    return null;
  }
  contains(el) {
    let cur = el;
    while (cur) { if (cur === this) return true; cur = cur.parentElement; }
    return false;
  }
  append(child) {
    child.parentElement = this;
    child.doc = this.doc;
    this.children.push(child);
    return child;
  }
  descendants() {
    const out = [];
    const walk = (node) => node.children.forEach((child) => { out.push(child); walk(child); });
    walk(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) { return this.descendants().filter((el) => el.matches(selector)); }
  getClientRects() {
    return (this.hidden || this.closest('[inert], [hidden], [aria-hidden="true"]')) ? [] : [{}];
  }
  focus() { if (this.doc) this.doc.activeElement = this; }
}

function makeDoc() {
  const byId = new Map();
  const listeners = {};
  const doc = {
    activeElement: null,
    body: new Element('body'),
    getElementById: (id) => byId.get(id) || null,
    querySelectorAll: (selector) => doc.body.querySelectorAll(selector),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    add(id, tag, attrs) {
      const el = new Element(tag, attrs);
      el.setAttribute('id', id);
      el.doc = doc;
      byId.set(id, el);
      return el;
    },
    key(key, shiftKey) {
      const event = { key: key, shiftKey: !!shiftKey, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      if (listeners.keydown) listeners.keydown(event);
      return event;
    }
  };
  doc.body.doc = doc;
  return doc;
}

function load(doc) {
  return loadScript('js/modal-focus.js', ['GaidridModals'], { document: doc }).GaidridModals;
}

function fixture() {
  const doc = makeDoc();
  const dialog = doc.add('settingsModal', 'div', { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
  doc.body.append(dialog);
  const close = doc.add('closeSettingsBtn', 'button');
  const input = doc.add('userNameInput', 'input', { 'data-initial-focus': '' });
  const last = doc.add('cancelBtn', 'button');
  const disabled = doc.add('disabledBtn', 'button');
  const hidden = doc.add('hiddenBtn', 'button', { hidden: '' });
  disabled.disabled = true;
  dialog.append(close); dialog.append(input); dialog.append(last);
  dialog.append(disabled); dialog.append(hidden);
  const trigger = doc.add('settingsBtn', 'button');
  doc.body.append(trigger);
  const search = doc.add('searchInput', 'input');
  doc.body.append(search);
  const modals = load(doc);
  return { doc, dialog, close, input, last, disabled, hidden, trigger, search, modals };
}

test('modal: closed dialog is inert, hidden from AT, and has no reachable focusables', () => {
  const f = fixture();
  assert.strictEqual(f.dialog.getAttribute('inert'), '');
  assert.strictEqual(f.dialog.getAttribute('aria-hidden'), 'true');
  assert.deepStrictEqual(plain(f.modals.focusables(f.dialog)), []);
});

test('modal: opening moves focus to the intentional target and exposes the dialog', () => {
  const f = fixture();
  f.doc.activeElement = f.trigger;
  assert.strictEqual(f.modals.open('settingsModal'), true);
  assert.strictEqual(f.doc.activeElement, f.input);
  assert.strictEqual(f.dialog.hasAttribute('inert'), false);
  assert.strictEqual(f.dialog.hasAttribute('aria-hidden'), false);
  assert.strictEqual(f.dialog.classList.contains('opacity-0'), false);
  assert.strictEqual(f.modals.isOpen('settingsModal'), true);
});

test('modal: Tab and Shift+Tab wrap inside the dialog and skip unusable controls', () => {
  const f = fixture();
  f.doc.activeElement = f.trigger;
  f.modals.open('settingsModal');
  const reachable = plain(f.modals.focusables(f.dialog).map((el) => el.id));
  assert.deepStrictEqual(reachable, ['closeSettingsBtn', 'userNameInput', 'cancelBtn']);
  f.doc.activeElement = f.last;
  f.doc.key('Tab');
  assert.strictEqual(f.doc.activeElement, f.close, 'Tab from last wraps to first');
  f.doc.activeElement = f.close;
  f.doc.key('Tab', true);
  assert.strictEqual(f.doc.activeElement, f.last, 'Shift+Tab from first wraps to last');
  f.doc.activeElement = f.trigger;
  f.doc.key('Tab');
  assert.strictEqual(f.doc.activeElement, f.close, 'background focus is pulled back into the dialog');
});

test('modal: dynamically inserted controls become focus targets', () => {
  const f = fixture();
  f.doc.activeElement = f.trigger;
  f.modals.open('settingsModal');
  const added = f.doc.add('newBtn', 'button');
  f.dialog.append(added);
  assert.ok(f.modals.focusables(f.dialog).some((el) => el.id === 'newBtn'));
});

test('modal: a dialog without focusable controls focuses the container', () => {
  const doc = makeDoc();
  const dialog = doc.add('emptyModal', 'div', { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
  doc.body.append(dialog);
  const trigger = doc.add('emptyTrigger', 'button');
  doc.body.append(trigger);
  const modals = load(doc);
  doc.activeElement = trigger;
  modals.open('emptyModal');
  assert.strictEqual(doc.activeElement, dialog);
  modals.close('emptyModal');
  assert.strictEqual(doc.activeElement, trigger);
});

test('modal: closing restores focus to the original trigger and reapplies inert', () => {
  const f = fixture();
  f.doc.activeElement = f.trigger;
  f.modals.open('settingsModal');
  f.modals.close('settingsModal');
  assert.strictEqual(f.doc.activeElement, f.trigger);
  assert.strictEqual(f.dialog.getAttribute('inert'), '');
  assert.strictEqual(f.dialog.getAttribute('aria-hidden'), 'true');
  assert.strictEqual(f.modals.isOpen('settingsModal'), false);
});

test('modal: a removed trigger falls back to the primary search control', () => {
  const f = fixture();
  f.trigger.isConnected = false;
  f.doc.activeElement = f.trigger;
  f.modals.open('settingsModal');
  f.modals.close('settingsModal');
  assert.strictEqual(f.doc.activeElement, f.search);
});

test('modal: a child dialog makes its parent inert and restores it on close', () => {
  const f = fixture();
  const child = f.doc.add('promptModal', 'div', { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
  f.doc.body.append(child);
  const childInput = f.doc.add('promptInput', 'input', { 'data-initial-focus': '' });
  child.append(childInput);
  f.doc.activeElement = f.trigger;
  f.modals.open('settingsModal');
  f.doc.activeElement = f.last;
  f.modals.open('promptModal');
  assert.strictEqual(f.dialog.getAttribute('inert'), '', 'parent is inert while child is active');
  assert.strictEqual(f.doc.activeElement, childInput);
  assert.strictEqual(f.modals.depth(), 2);
  f.modals.closeTop();
  assert.strictEqual(f.dialog.hasAttribute('inert'), false);
  assert.strictEqual(f.doc.activeElement, f.last, 'focus returns to the parent trigger');
  assert.strictEqual(f.modals.depth(), 1);
});
