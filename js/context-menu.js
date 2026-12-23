// js/context-menu.js — one context menu for the whole workspace.
//
// The item builders below are pure: they take the context kind plus the data
// the caller measured and return a plain item tree. The DOM component at the
// bottom owns rendering, positioning (including RTL), keyboard handling and
// dismissal. Links, images and browser-draggable content keep the native
// browser menu; editable text and text selections get the text menu.

function ctxText(key, fallback) {
  try {
    if (typeof t === 'function') {
      const value = t(key);
      if (value && value !== key) return value;
    }
  } catch (e) {}
  return fallback;
}

function ctxCommand(id, label, icon, extra) {
  return Object.assign({ type: 'command', id: id, label: label, icon: icon }, extra || {});
}

function ctxSeparator() { return { type: 'separator' }; }

function ctxGroup(label, items) { return { type: 'group', label: label, items: items }; }

function contextPageItems(facts) {
  const themeName = facts.themeActive === 'dark' ? ctxText('theme_dark', 'Dark') : ctxText('theme_light', 'Light');
  const items = [
    ctxCommand('page:add-shortcut', ctxText('ctx_add_shortcut', 'Add shortcut'), 'fa-solid fa-plus'),
    ctxCommand('page:new-note', ctxText('ctx_new_note', 'New note'), 'fa-solid fa-note-sticky'),
    ctxCommand('page:start-focus', ctxText('ctx_start_focus', 'Start focus timer'), 'fa-solid fa-stopwatch'),
    ctxCommand('page:change-theme', ctxText('ctx_change_theme', 'Change theme') + ': ' + themeName,
      facts.themeActive === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon')
  ];
  if (facts.clipboardText) {
    items.push(ctxCommand('page:paste-search', ctxText('ctx_paste_search', 'Paste and search'), 'fa-solid fa-magnifying-glass'));
  }
  items.push(ctxCommand('page:settings', ctxText('ctx_settings', 'Settings'), 'fa-solid fa-gear'));
  if (facts.hasWindow) {
    items.push(ctxSeparator());
    items.push(ctxGroup(facts.windowName || ctxText('ctx_window', 'Window'), [
      ctxCommand('window:minimize', ctxText('ctx_minimize', 'Minimise'), 'fa-solid fa-minus'),
      ctxCommand('window:recentre', ctxText('ctx_recentre', 'Recentre'), 'fa-solid fa-crosshairs'),
      ctxCommand('window:close', ctxText('ctx_close_window', 'Close'), 'fa-solid fa-xmark')
    ]));
  }
  return items;
}

function contextShortcutItems() {
  return [
    ctxCommand('shortcut:open', ctxText('ctx_open', 'Open'), 'fa-solid fa-arrow-up-right-from-square'),
    ctxCommand('shortcut:edit', ctxText('ctx_edit', 'Edit'), 'fa-solid fa-pen'),
    ctxCommand('shortcut:color', ctxText('ctx_change_colour', 'Change colour'), 'fa-solid fa-palette'),
    ctxCommand('shortcut:new-tab', ctxText('ctx_open_new_tab', 'Open in new tab'), 'fa-solid fa-window-restore'),
    ctxSeparator(),
    ctxCommand('shortcut:delete', ctxText('delete', 'Delete'), 'fa-solid fa-trash', {
      danger: true, confirm: ctxText('ctx_delete_shortcut_confirm', 'Delete this shortcut?')
    })
  ];
}

function contextWindowItems(facts) {
  const items = [
    ctxCommand('window:minimize', ctxText('ctx_minimize', 'Minimise'), 'fa-solid fa-minus'),
    ctxCommand('window:recentre', ctxText('ctx_recentre', 'Recentre'), 'fa-solid fa-crosshairs'),
    ctxCommand('window:close', ctxText('ctx_close_window', 'Close'), 'fa-solid fa-xmark')
  ];
  if (facts.extraAction) {
    items.push(ctxSeparator());
    items.push(ctxCommand('window:action', facts.extraAction.label, facts.extraAction.icon));
  }
  return items;
}

function contextTextItems(facts) {
  const hasClipboard = !!(facts.clipboardText && String(facts.clipboardText).length);
  const hasSelection = !!(facts.selectedText && String(facts.selectedText).length);
  return [
    ctxCommand('text:cut', ctxText('ctx_cut', 'Cut'), 'fa-solid fa-scissors', { disabled: !hasSelection }),
    ctxCommand('text:copy', ctxText('ctx_copy', 'Copy'), 'fa-solid fa-copy', { disabled: !hasSelection }),
    ctxCommand('text:paste', ctxText('ctx_paste', 'Paste'), 'fa-solid fa-paste', { disabled: !hasClipboard }),
    ctxCommand('text:paste-plain', ctxText('ctx_paste_plain', 'Paste as plain text'), 'fa-solid fa-align-left', { disabled: !hasClipboard }),
    ctxSeparator(),
    ctxCommand('text:select-all', ctxText('ctx_select_all', 'Select all'), 'fa-solid fa-arrow-pointer'),
    ctxCommand('text:search-selection', ctxText('ctx_search_selection', 'Search selection'), 'fa-solid fa-magnifying-glass', { disabled: !hasSelection })
  ];
}

function contextTaskItems() {
  return [
    ctxCommand('task:toggle', ctxText('ctx_toggle_done', 'Toggle done'), 'fa-solid fa-check'),
    ctxCommand('task:edit', ctxText('ctx_edit', 'Edit'), 'fa-solid fa-pen'),
    ctxSeparator(),
    ctxCommand('task:delete', ctxText('delete', 'Delete'), 'fa-solid fa-trash', {
      danger: true, confirm: ctxText('ctx_delete_task_confirm', 'Delete this task?')
    })
  ];
}

function contextNewsItems(facts) {
  return [
    ctxCommand('news:open', ctxText('ctx_open', 'Open'), 'fa-solid fa-arrow-up-right-from-square'),
    ctxCommand('news:mark', facts.read ? ctxText('ctx_mark_unread', 'Mark unread') : ctxText('ctx_mark_read', 'Mark read'), 'fa-solid fa-eye'),
    ctxCommand('news:copy-link', ctxText('ctx_copy_link', 'Copy link'), 'fa-solid fa-link')
  ];
}

function contextTabItems() {
  return [
    ctxCommand('tab:close', ctxText('ctx_close_tab', 'Close tab'), 'fa-solid fa-xmark'),
    ctxCommand('tab:close-others', ctxText('ctx_close_others', 'Close others'), 'fa-solid fa-layer-group'),
    ctxCommand('tab:copy-url', ctxText('ctx_copy_url', 'Copy URL'), 'fa-solid fa-link')
  ];
}

const CONTEXT_BUILDERS = {
  page: contextPageItems,
  shortcut: contextShortcutItems,
  window: contextWindowItems,
  text: contextTextItems,
  task: contextTaskItems,
  news: contextNewsItems,
  tab: contextTabItems
};

// kind: 'page' | 'shortcut' | 'window' | 'text' | 'task' | 'news' | 'tab'
// data: the small facts each context measured (never DOM nodes).
function contextMenuItems(kind, data) {
  const build = CONTEXT_BUILDERS[kind];
  return build ? build(data || {}) : [];
}

(function initContextMenu() {
  if (typeof document === 'undefined') return;

  const actions = new Map();
  let el = null;
  let current = null;
  let commandEls = [];

  function isRtl() { return document.documentElement.dir === 'rtl'; }

  const WINDOW_ACTIONS = {
    tasksModal: { id: 'tasksClearBtn', label: () => ctxText('tasks_clear', 'Clear completed'), icon: 'fa-solid fa-broom' },
    weatherPanel: { id: 'weatherRefreshBtn', label: () => ctxText('ctx_refresh_weather', 'Refresh weather'), icon: 'fa-solid fa-rotate' },
    sportsModal: { id: 'sportsRefreshBtn', label: () => ctxText('sports_refresh', 'Refresh scores'), icon: 'fa-solid fa-rotate' },
    newsModal: { id: 'newsRefreshBtn', label: () => ctxText('news_refresh', 'Refresh feeds'), icon: 'fa-solid fa-rotate' },
    tabManagerModal: { id: 'tmRefreshBtn', label: () => ctxText('tm_refresh', 'Refresh tabs'), icon: 'fa-solid fa-rotate' }
  };

  function textInputType(el) {
    if (!el || el.tagName !== 'INPUT') return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return ['text', 'search', 'url', 'email', 'tel', 'password', 'number'].includes(type);
  }

  function textHost(target) {
    if (!target || !target.closest) return null;
    const el = target.closest('input, textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]');
    if (!el) return null;
    if (el.tagName === 'INPUT' && !textInputType(el)) return null;
    return el;
  }

  function selectedTextFor(target) {
    const host = textHost(target);
    if (host && (host.tagName === 'INPUT' || host.tagName === 'TEXTAREA')) {
      const start = typeof host.selectionStart === 'number' ? host.selectionStart : 0;
      const end = typeof host.selectionEnd === 'number' ? host.selectionEnd : 0;
      return String(host.value || '').slice(start, end);
    }
    try {
      const sel = window.getSelection && window.getSelection();
      return sel ? String(sel) : '';
    } catch (e) { return ''; }
  }

  function textContext(target) {
    const host = textHost(target);
    const selected = selectedTextFor(target);
    if (!host && !selected.trim().length) return null;
    return { kind: 'text', data: { selectedText: selected, editableId: host ? host.id : '' } };
  }

  function registerAction(id, fn) {
    if (typeof id === 'string' && typeof fn === 'function') actions.set(id, fn);
  }

  function run(item, data) {
    const fn = actions.get(item.id);
    if (typeof fn === 'function') fn(data || {});
  }

  function perform(item, data) {
    const payload = data || {};
    close(true);
    if (item.danger && typeof openConfirmModal === 'function') {
      openConfirmModal(item.confirm || ctxText('delete', 'Delete'), ctxText('delete', 'Delete'), () => run(item, payload));
      return;
    }
    run(item, payload);
  }

  function walk(items, out) {
    (items || []).forEach((item) => {
      if (!item) return;
      if (item.type === 'group') walk(item.items, out);
      else out.push(item);
    });
    return out;
  }

  function render(items) {
    const menu = document.createElement('div');
    menu.className = 'ctx-menu';
    menu.id = 'contextMenu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', ctxText('ctx_menu_label', 'Context menu'));
    menu.tabIndex = -1;
    const append = (list, parent) => {
      (list || []).forEach((item) => {
        if (!item) return;
        if (item.type === 'separator') {
          const sep = document.createElement('div');
          sep.className = 'ctx-sep';
          sep.setAttribute('role', 'separator');
          parent.appendChild(sep);
          return;
        }
        if (item.type === 'group') {
          const group = document.createElement('div');
          group.className = 'ctx-group';
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', item.label);
          const head = document.createElement('div');
          head.className = 'ctx-group-label';
          head.setAttribute('aria-hidden', 'true');
          head.textContent = item.label;
          group.appendChild(head);
          append(item.items, group);
          parent.appendChild(group);
          return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ctx-item' + (item.danger ? ' ctx-danger' : '');
        button.setAttribute('role', 'menuitem');
        button.tabIndex = -1;
        button.dataset.ctxId = item.id;
        if (item.disabled) {
          button.setAttribute('aria-disabled', 'true');
          button.disabled = true;
        }
        const icon = document.createElement('i');
        icon.className = 'ctx-icon ' + item.icon;
        icon.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'ctx-label';
        label.textContent = item.label;
        button.appendChild(icon);
        button.appendChild(label);
        if (item.shortcut) {
          const key = document.createElement('span');
          key.className = 'ctx-shortcut';
          key.textContent = item.shortcut;
          button.appendChild(key);
        }
        button.addEventListener('click', () => perform(item, current && current.data));
        parent.appendChild(button);
      });
    };
    append(items, menu);
    return menu;
  }

  function focusFirst() {
    const first = commandEls.find((b) => !b.disabled);
    if (first) first.focus();
    else if (el) el.focus();
  }

  function place(x, y) {
    if (!el) return;
    const m = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    const off = 2;
    let left = isRtl() ? x - m.width - off : x + off;
    let top = y + off;
    // Flip on the inline edges first, then clamp on all four.
    if (left < pad) left = isRtl() ? pad : pad;
    if (left + m.width > vw - pad) left = vw - pad - m.width;
    if (top + m.height > vh - pad) top = y - m.height - off;
    if (top + m.height > vh - pad) top = Math.max(pad, vh - pad - m.height);
    if (top < pad) top = pad;
    if (left < pad) left = pad;
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function close(restoreFocus) {
    if (!el) return;
    const anchor = current && current.anchor;
    el.remove();
    el = null;
    commandEls = [];
    current = null;
    if (restoreFocus && anchor && typeof anchor.focus === 'function') {
      try { anchor.focus(); } catch (e) {}
    }
  }

  function open(options) {
    const o = options || {};
    if (!o.items || !o.items.length) return false;
    close(false);
    el = render(o.items);
    document.body.appendChild(el);
    commandEls = Array.from(el.querySelectorAll('.ctx-item'));
    current = {
      items: o.items,
      data: o.data || {},
      anchor: o.anchor || document.body,
      x: o.x || 0,
      y: o.y || 0
    };
    place(o.x || 0, o.y || 0);
    focusFirst();
    return true;
  }

  function move(delta) {
    if (!commandEls.length) return;
    const usable = commandEls.filter((b) => !b.disabled);
    if (!usable.length) return;
    const at = usable.indexOf(document.activeElement);
    const next = at < 0 ? (delta > 0 ? 0 : usable.length - 1) : (at + delta + usable.length) % usable.length;
    usable[next].focus();
  }

  el = null;
  document.addEventListener('keydown', (e) => {
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(true); return; }
    if (e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); close(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); return; }
    if (e.key === 'Home') { e.preventDefault(); const first = commandEls.find((b) => !b.disabled); if (first) first.focus(); return; }
    if (e.key === 'End') { e.preventDefault(); const last = commandEls.filter((b) => !b.disabled).pop(); if (last) last.focus(); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      const active = document.activeElement;
      if (active && active.classList && active.classList.contains('ctx-item')) { e.preventDefault(); active.click(); }
    }
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (el && !el.contains(e.target)) close(false);
  }, true);
  window.addEventListener('scroll', () => { if (el) close(false); }, true);
  window.addEventListener('resize', () => { if (el) close(false); });

  function isNativeTarget(target) {
    if (!target || !target.closest) return true;
    if (target.closest('a[href], img, video, audio, canvas, iframe')) return true;
    const draggable = target.closest('[draggable="true"]');
    if (draggable && !draggable.closest('#appsGrid [data-index]')) return true;
    return false;
  }

  function topPanelWindow() {
    const list = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], #appsDrawer, #weatherPanel'))
      .filter((w) => !w.hasAttribute('inert') && !w.hasAttribute('aria-hidden') && !w.hidden
        && !w.classList.contains('opacity-0') && !w.classList.contains('pointer-events-none')
        && w.getBoundingClientRect().width > 0);
    list.sort((a, b) => {
      const za = parseInt(getComputedStyle(a).zIndex, 10) || 0;
      const zb = parseInt(getComputedStyle(b).zIndex, 10) || 0;
      return zb - za;
    });
    return list.find((w) => w.querySelector('.window-min') || w.id === 'appsDrawer' || w.id === 'weatherPanel') || null;
  }

  function windowTitle(win) {
    if (!win) return '';
    const h = win.querySelector('.window-title, .weather-panel-title, h3');
    return win.getAttribute('aria-label') || (h && h.textContent.trim()) || win.id;
  }

  function windowFor(node) {
    if (!node || !node.closest) return null;
    return node.closest('[role="dialog"][aria-modal="true"], #appsDrawer, #weatherPanel');
  }

  let clipboardPermissionAsked = false;
  function ensureClipboardPermission() {
    return new Promise((resolve) => {
      try {
        if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.contains) return resolve();
        const wanted = { permissions: ['clipboardRead', 'clipboardWrite'] };
        chrome.permissions.contains(wanted, (granted) => {
          if (granted) return resolve();
          if (clipboardPermissionAsked || !chrome.permissions.request) return resolve();
          clipboardPermissionAsked = true;
          let settled = false;
          const done = () => { if (!settled) { settled = true; resolve(); } };
          setTimeout(done, 300);
          try { chrome.permissions.request(wanted, done); } catch (e) { done(); }
        });
      } catch (e) { resolve(); }
    });
  }

  function readClipboardText() {
    return ensureClipboardPermission().then(() => {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          return Promise.race([
            navigator.clipboard.readText().catch(() => ''),
            new Promise((resolve) => setTimeout(() => resolve(''), 400))
          ]);
        }
      } catch (e) {}
      return '';
    });
  }

  function windowContext(win, atHeader) {
    if (!win) return null;
    if (atHeader) return { kind: 'window', data: { windowId: win.id } };
    const extra = WINDOW_ACTIONS[win.id];
    return {
      kind: 'window',
      data: {
        windowId: win.id,
        windowActionId: extra ? extra.id : '',
        extraAction: extra ? { label: extra.label(), icon: extra.icon } : null
      }
    };
  }

  function rowContext(target) {
    const shortcut = target.closest('#appsGrid [data-index]');
    if (shortcut) return { kind: 'shortcut', data: { appIndex: parseInt(shortcut.getAttribute('data-index'), 10) } };
    const task = target.closest('#tasksList [data-task-row]');
    if (task) return { kind: 'task', data: { taskId: task.getAttribute('data-task-row') } };
    const news = target.closest('#newsList [data-news-idx]');
    if (news) {
      const idx = parseInt(news.getAttribute('data-news-idx'), 10);
      const item = (typeof newsItems !== 'undefined' && newsItems[idx]) || {};
      return { kind: 'news', data: { newsIndex: idx, newsLink: item.link || '', read: !!(item.link && typeof isNewsRead === 'function' && isNewsRead(item.link)) } };
    }
    const tab = target.closest('#tmList [data-tm-row]');
    if (tab) {
      return {
        kind: 'tab',
        data: {
          tabKey: tab.getAttribute('data-tm-key') || '',
          tabId: tab.getAttribute('data-tm-id') || '',
          tabUrl: tab.getAttribute('data-tm-url') || ''
        }
      };
    }
    return null;
  }

  function pageContext() {
    const top = topPanelWindow();
    return {
      kind: 'page',
      data: {
        hasWindow: !!top,
        windowId: top ? top.id : '',
        windowName: top ? windowTitle(top) : '',
        themeActive: document.documentElement.classList.contains('dark') ? 'dark' : 'light'
      }
    };
  }

  function contextAt(target) {
    if (!target || !target.closest) return null;
    const text = textContext(target);
    if (text) return text;
    const row = rowContext(target);
    if (row) return row;
    const head = target.closest('.window-head');
    if (head) {
      const win = windowFor(head);
      if (win) return windowContext(win, true);
    }
    const win = windowFor(target);
    if (win) return windowContext(win, false);
    if (isNativeTarget(target)) return null;
    if (target.closest('input, select, option, [role="slider"], [role="switch"]')) return null;
    if (target.closest('button, [role="button"], [role="tab"], [role="menuitem"], .nt-chip, .nt-segment, [data-league], [data-newsfilter], [data-tasktoggle], [data-taskdel]')) return null;
    return pageContext();
  }

  function openAt(target, x, y, keyboard, knownContext) {
    const ctx = knownContext || contextAt(target);
    if (!ctx) return false;
    const finish = (clipboardText) => {
      const data = Object.assign({}, ctx.data, { clipboardText: clipboardText || '' });
      const items = contextMenuItems(ctx.kind, data);
      if (!items.length) return false;
      let ax = x;
      let ay = y;
      let anchor = target;
      if (keyboard) {
        const r = target.getBoundingClientRect ? target.getBoundingClientRect() : { left: 0, right: 0, bottom: 0 };
        ax = isRtl() ? r.right : r.left;
        ay = r.bottom;
        const inner = target.closest && target.closest('button, a, input, [tabindex]');
        anchor = inner || target;
      } else {
        const inner = target.closest && target.closest('button, a, input, [tabindex]');
        anchor = inner || target;
      }
      if (anchor && anchor !== document.body && !anchor.matches('button, a[href], input, select, textarea, [tabindex]')) {
        anchor.setAttribute('tabindex', '-1');
      }
      return open({ items: items, x: ax, y: ay, anchor: anchor, data: data });
    };
    if (ctx.kind === 'page' || ctx.kind === 'text') return readClipboardText().then(finish);
    return Promise.resolve(finish(''));
  }

  document.addEventListener('contextmenu', (e) => {
    const ctx = contextAt(e.target);
    if (!ctx) {
      if (el) close(false);
      return;
    }
    e.preventDefault();
    if (el && current && current.anchor === e.target) { close(false); return; }
    if (el) close(false);
    openAt(e.target, e.clientX, e.clientY, false, ctx);
  });

  document.addEventListener('keydown', (e) => {
    const isMenuKey = e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10');
    if (!isMenuKey) return;
    const target = document.activeElement;
    if (!target) return;
    const ctx = contextAt(target);
    if (!ctx) return;
    e.preventDefault();
    if (el) close(false);
    openAt(target, 0, 0, true, ctx);
  });

  globalThis.GaidridContextMenu = Object.freeze({
    open: open,
    close: close,
    registerAction: registerAction,
    items: contextMenuItems
  });
})();
