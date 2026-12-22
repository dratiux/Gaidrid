// DOM-level regression tests for the production shortcut renderer.
// The minimal stub captures the exact node/attribute/text tree produced by
// js/shortcut-ui.js with an injected `document`. It proves the production
// builders never parse untrusted strings as HTML and create only whitelisted
// nodes/attributes. It does NOT verify CSS/layout, real events, or network.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./lib.js');

// --- minimal DOM stub ---
function makeDoc() {
  function node(tag, isText) {
    const n = {
      tagName: isText ? '#text' : String(tag).toUpperCase(),
      isText: !!isText,
      attributes: Object.create(null),
      children: [],
      _text: '',
      firstChild: null,
      setAttribute(name, value) { this.attributes[name] = String(value); return this; },
      getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
      },
      appendChild(child) { this.children.push(child); this.firstChild = this.children[0] || null; return child; },
      replaceChildren(...nodes) { this.children = nodes.slice(); this.firstChild = this.children[0] || null; },
      removeChild(child) {
        const i = this.children.indexOf(child);
        if (i >= 0) this.children.splice(i, 1);
        this.firstChild = this.children[0] || null;
        return child;
      },
      querySelector(sel) {
        const attr = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
        const cls = sel.charAt(0) === '.' ? sel.slice(1) : null;
        if (!attr && !cls) return null;
        for (const c of this.children) {
          const hit = attr
            ? (c.attributes && c.attributes[attr[1]] === attr[2])
            : (c.attributes && (c.attributes.class || '').split(/\s+/).indexOf(cls) !== -1);
          if (hit) return c;
          if (c.querySelector) { const found = c.querySelector(sel); if (found) return found; }
        }
        return null;
      }
    };
    // Mirror the real DOM: assigning textContent replaces all children with a
    // single text node, so tests can assert on literal text nodes directly.
    Object.defineProperty(n, 'textContent', {
      configurable: true,
      get() {
        if (n.isText) return n._text;
        return (n.children || []).map((c) => c.textContent).join('');
      },
      set(value) {
        const v = value === null || value === undefined ? '' : String(value);
        if (n.isText) { n._text = v; return; }
        n.children = v ? [makeText(v)] : [];
        n.firstChild = n.children[0] || null;
      }
    });
    // Behavioral guard: if any production helper reaches for an HTML-parsing
    // API, the stub throws instead of silently building an untested tree.
    for (const prop of ['innerHTML', 'outerHTML']) {
      Object.defineProperty(n, prop, {
        configurable: true,
        get() { return ''; },
        set() { throw new Error(prop + ' must not be used by shortcut rendering'); }
      });
    }
    n.insertAdjacentHTML = () => { throw new Error('insertAdjacentHTML must not be used by shortcut rendering'); };
    return n;
  }
  function makeText(text) { const n = node('#text', true); n._text = String(text); return n; }
  return {
    createElement(tag) { return node(tag, false); },
    createTextNode(text) { return makeText(text); }
  };
}

const M = loadScripts(['js/prefs.js', 'js/shortcut-ui.js'], [
  'parseIconIdentifier', 'normalizeShortcutColor', 'shortcutViewModel', 'migrateShortcutIcons',
  'appendShortcutCard', 'shortcutIconNode', 'paintShortcutPreview',
  'FA_ICON_ALLOWLIST', 'SHORTCUT_COLOR_DEFAULT'
], { document: makeDoc() });

function walk(n, fn) {
  if (!n || typeof n !== 'object') return;
  fn(n);
  for (const c of n.children || []) walk(c, fn);
}
function allNodes(root) { const out = []; walk(root, (n) => out.push(n)); return out; }
function byTag(root, tag) { return allNodes(root).filter((n) => n.tagName === tag.toUpperCase()); }
function serialize(n) {
  if (n.isText) return n.textContent;
  const attrs = Object.keys(n.attributes).map((k) => ' ' + k + '="' + n.attributes[k] + '"').join('');
  const tag = n.tagName.toLowerCase();
  return '<' + tag + attrs + '>' + (n.children || []).map(serialize).join('') + '</' + tag + '>';
}
function assertNoUnsafeAttrs(nodes) {
  for (const n of nodes) {
    for (const k of Object.keys(n.attributes)) {
      assert.ok(!/^on/i.test(k), 'no event-handler attribute: ' + k);
      assert.notStrictEqual(k, 'style', 'no style attribute');
    }
  }
}

const COLORS = [
  'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40',
  'bg-red-50 text-google-red dark:bg-red-950/40',
  'bg-orange-50 text-orange-600 dark:bg-orange-950/40',
  'bg-yellow-50 text-amber-600 dark:bg-yellow-950/40',
  'bg-green-50 text-google-green dark:bg-green-950/40',
  'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40',
  'bg-purple-50 text-purple-600 dark:bg-purple-950/40',
  'bg-pink-50 text-pink-600 dark:bg-pink-950/40',
  'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100',
  'bg-orange-50 text-orange-500 dark:bg-orange-950/40'
];

const EVIL_TITLE = 'Click"><img src=https://attacker.test/p.gif alt=x>' +
  '<div style="position:fixed;inset:0;z-index:9999">PHISH</div><script>window.pwned=1</script>';
const EVIL_ICON = 'fa-solid fa-globe"><img src=https://attacker.test/i.gif onerror=alert(1)>';

test('render: a valid shortcut keeps the shipped card structure and appearance', () => {
  const doc = makeDoc();
  const container = doc.createElement('div');
  const app = {
    id: '1', title: 'YouTube', url: 'https://youtube.com',
    icon: 'fa-brands fa-youtube', color: 'bg-red-50 text-google-red dark:bg-red-950/40'
  };
  const card = M.appendShortcutCard(container, app, doc, 3);
  assert.strictEqual(card.tagName, 'DIV');
  assert.strictEqual(card.getAttribute('draggable'), 'true');
  assert.strictEqual(card.getAttribute('data-index'), '3');
  assert.strictEqual(container.children.length, 1, 'card appended exactly once');

  const link = card.querySelector('.app-link');
  assert.ok(link, '.app-link node exists for existing event wiring');
  assert.strictEqual(link.getAttribute('title'), 'YouTube');
  assert.strictEqual(link.getAttribute('role'), 'link');
  assert.strictEqual(link.getAttribute('tabindex'), '0');
  assert.ok(card.querySelector('.card-menu'), 'fixed menu chrome preserved');
  assert.ok(card.querySelector('[data-act="edit"]'), 'edit action preserved');
  assert.ok(card.querySelector('[data-act="del"]'), 'delete action preserved');
  assert.ok(allNodes(card).some((n) => n.isText && n.textContent === 'Edit'), 'menu label preserved');

  assert.strictEqual(byTag(card, 'img').length, 0, 'FA shortcut creates no image');
  assert.strictEqual(allNodes(card).filter((n) => n.tagName === 'I' && n.getAttribute('class') === 'fa-brands fa-youtube').length, 1);
  const tile = allNodes(card).find((n) => (n.getAttribute('class') || '').indexOf('w-12 h-12 rounded-2xl') === 0);
  assert.ok(tile && tile.getAttribute('class').indexOf(app.color) !== -1, 'allowlisted color applied');
  assert.ok(allNodes(card).some((n) => n.isText && n.textContent === 'YouTube'), 'title is literal text');
  assertNoUnsafeAttrs(allNodes(card));
});

test('render: malicious title/icon/color cannot inject nodes, attributes or URLs', () => {
  const doc = makeDoc();
  const container = doc.createElement('div');
  const app = {
    id: 'x', title: EVIL_TITLE, url: 'javascript:alert(1)',
    icon: EVIL_ICON, color: 'fixed inset-0 z-50'
  };
  const card = M.appendShortcutCard(container, app, doc, 0);
  const nodes = allNodes(card);

  // Literal text and literal attribute — never parsed as HTML.
  assert.ok(nodes.some((n) => n.isText && n.textContent === EVIL_TITLE), 'title is an exact literal text node');
  const link = card.querySelector('.app-link');
  assert.strictEqual(link.getAttribute('title'), EVIL_TITLE, 'title attribute holds the raw string');

  // No injected elements from the title/icon payloads.
  assert.strictEqual(byTag(card, 'script').length, 0);
  assert.strictEqual(byTag(card, 'form').length, 0);
  assert.strictEqual(byTag(card, 'img').length, 0, 'no injected or attacker image');
  // The literal title still contains "attacker.test"/"PHISH" as DATA; what
  // must never happen is those strings reaching an attribute value or a
  // separate element/text node created by HTML parsing.
  for (const n of nodes) {
    for (const k of Object.keys(n.attributes)) {
      if (k === 'title') continue; // intentionally holds the literal title (asserted above)
      assert.ok(!String(n.attributes[k]).includes('attacker.test'), 'no attacker URL in attribute ' + k);
      assert.ok(!String(n.attributes[k]).includes('PHISH'), 'no injected text in attribute ' + k);
    }
  }
  assert.ok(!nodes.some((n) => n.isText && n.textContent === 'PHISH'), 'no separate injected overlay text node');

  // No unsafe attributes anywhere.
  assertNoUnsafeAttrs(nodes);
  for (const n of nodes) {
    const src = n.getAttribute('src');
    if (src !== null) assert.ok(!src.includes('attacker.test'), 'src is never attacker-controlled');
  }

  // Icon and color normalized to the documented defaults.
  assert.ok(nodes.some((n) => n.tagName === 'I' && n.getAttribute('class') === 'fa-solid fa-globe'), 'malformed icon -> default globe');
  const dyn = allNodes(link);
  const rejected = ['fixed', 'absolute', 'inset-0', 'pointer-events-none', 'z-50'];
  for (const n of dyn) {
    const cls = (n.getAttribute('class') || '').split(/\s+/);
    for (const bad of rejected) assert.ok(cls.indexOf(bad) === -1, 'no utility token ' + bad + ' on dynamic node');
  }
  const tile = dyn.find((n) => (n.getAttribute('class') || '').indexOf('w-12 h-12 rounded-2xl') === 0);
  assert.ok(tile && tile.getAttribute('class').indexOf(M.SHORTCUT_COLOR_DEFAULT) !== -1, 'malformed color -> default');
});

test('render: strict iconify identifiers build only the fixed Iconify URL', () => {
  const doc = makeDoc();
  const container = doc.createElement('div');
  M.appendShortcutCard(container, {
    id: '4', title: 'OpenAI', url: 'https://openai.com',
    icon: 'iconify:simple-icons:openai',
    color: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'
  }, doc, 0);
  const imgs = byTag(container, 'img');
  assert.strictEqual(imgs.length, 1);
  assert.strictEqual(imgs[0].getAttribute('src'), 'https://api.iconify.design/simple-icons/openai.svg');
  assert.strictEqual(imgs[0].getAttribute('alt'), '');
  assert.strictEqual(imgs[0].getAttribute('class'), 'w-6 h-6 object-contain dark:invert');
  assertNoUnsafeAttrs(allNodes(container));
});

test('render: shortcutIconNode re-validates a descriptor before attribute assignment', () => {
  const doc = makeDoc();
  const badIconify = M.shortcutIconNode({ icon: { type: 'iconify', prefix: 'x" onerror="alert(1)', name: 'y' } }, doc);
  assert.strictEqual(badIconify.tagName, 'I');
  assert.strictEqual(badIconify.getAttribute('class'), 'fa-solid fa-globe');
  const badFa = M.shortcutIconNode({ icon: { type: 'fa', classes: 'fixed inset-0 z-50' } }, doc);
  assert.strictEqual(badFa.getAttribute('class'), 'fa-solid fa-globe');
  const good = M.shortcutIconNode({ icon: { type: 'iconify', prefix: 'mdi', name: 'home' } }, doc);
  assert.strictEqual(good.getAttribute('src'), 'https://api.iconify.design/mdi/home.svg');
});

test('render: every accepted FA icon and color renders safely', () => {
  for (const icon of M.FA_ICON_ALLOWLIST) {
    for (const color of COLORS) {
      const doc = makeDoc();
      const container = doc.createElement('div');
      M.appendShortcutCard(container, { id: '1', title: 't', url: 'https://x.test', icon: icon, color: color }, doc, 0);
      assert.strictEqual(byTag(container, 'img').length, 0, 'no img for ' + icon);
      assert.ok(allNodes(container).some((n) => n.tagName === 'I' && n.getAttribute('class') === icon), 'class: ' + icon);
      const tile = allNodes(container).find((n) => (n.getAttribute('class') || '').indexOf('w-12 h-12 rounded-2xl') === 0);
      assert.ok(tile && tile.getAttribute('class').indexOf(color) !== -1, 'color: ' + color);
      assertNoUnsafeAttrs(allNodes(container));
    }
  }
});

test('render: paintShortcutPreview normalizes and never injects nodes', () => {
  const doc = makeDoc();
  const prev = doc.createElement('div');
  M.paintShortcutPreview(prev, EVIL_ICON, 'fixed inset-0 z-50', doc);
  assert.strictEqual(
    prev.getAttribute('class'),
    'w-9 h-9 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-center text-lg overflow-hidden shrink-0 ' + M.SHORTCUT_COLOR_DEFAULT
  );
  assert.strictEqual(prev.children.length, 1, 'exactly one preview child');
  assert.strictEqual(prev.children[0].tagName, 'I');
  assert.strictEqual(prev.children[0].getAttribute('class'), 'fa-solid fa-globe');
  assert.strictEqual(byTag(prev, 'img').length, 0);
  assert.ok(!serialize(prev).includes('attacker.test'));
  assertNoUnsafeAttrs(allNodes(prev));

  M.paintShortcutPreview(prev, 'iconify:simple-icons:openai', 'bg-red-50 text-google-red dark:bg-red-950/40', doc);
  assert.strictEqual(prev.children.length, 1, 'preview content is replaced, not accumulated');
  const img = prev.children[0];
  assert.strictEqual(img.getAttribute('src'), 'https://api.iconify.design/simple-icons/openai.svg');
  assert.strictEqual(img.getAttribute('class'), 'w-5 h-5 object-contain dark:invert');
});

test('render: legacy icons migrate to their exact Iconify image before rendering', () => {
  const legacy = [
    ['4', 'fa-solid fa-robot', 'openai'],
    ['5', 'fa-solid fa-book', 'wikipedia'],
    ['7', 'fa-solid fa-film', 'netflix'],
    ['11', 'fa-solid fa-file-pen', 'notion']
  ];
  const doc = makeDoc();
  const apps = legacy.map(([id, icon]) => ({ id: id, title: 't', url: 'https://x.test', icon: icon, color: '' }));
  // Simulate the approved order: restore copies verbatim, migration runs, render validates.
  const state = { apps: JSON.parse(JSON.stringify(apps)) };
  M.migrateShortcutIcons(state.apps);
  const container = doc.createElement('div');
  M.appendShortcutCard(container, state.apps[0], doc, 0);
  legacy.forEach(([id, , name], i) => {
    assert.strictEqual(state.apps[i].icon, 'iconify:simple-icons:' + name, 'id ' + id + ' migrated');
    assert.strictEqual(M.shortcutViewModel(state.apps[i]).icon.type, 'iconify');
  });
  const imgs = byTag(container, 'img');
  assert.strictEqual(imgs.length, 1);
  assert.strictEqual(imgs[0].getAttribute('src'), 'https://api.iconify.design/simple-icons/openai.svg');
  assert.strictEqual(byTag(container, 'i').filter((n) => n.getAttribute('class') === 'fa-solid fa-globe').length, 0, 'no default globe substitution');
});
