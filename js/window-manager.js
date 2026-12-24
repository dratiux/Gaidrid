// js/window-manager.js — window chrome for every overlay: minimize/restore,
// dragging, raise-to-front, and bottom-sheet swipe-to-dismiss on mobile/tablet.
// Loaded after modal-focus.js; every chrome.* touch here is DOM only.
(function () {
  if (typeof document === 'undefined') return;

  const MOBILE_BP = 1024;
  const POS_KEY = 'gaidrid-win-pos-v1';
  // Cascade by the header height so each new header clears the previous one.
  const CASCADE_STEP = 53;
  const CASCADE_SLOTS = 12;
  // Keep this much of the header itself (not the card) reachable on screen.
  const MIN_HEADER_W = 240;
  const MIN_HEADER_H = 44;
  const NO_MINIMIZE = new Set(['confirmModal', 'promptModal', 'voiceModal', 'onboardModal', 'addAppModal']);
  const MIDDLE_CONTROLS = new Set(['openAddAppBtn', 'sportsRefreshBtn', 'newsRefreshBtn', 'tmRefreshBtn', 'weatherRefreshBtn']);
  const WINDOW_ICONS = {
    settingsModal: 'fa-solid fa-gear',
    appsDrawer: 'fa-solid fa-grip',
    weatherPanel: 'fa-solid fa-cloud-sun',
    sportsModal: 'fa-solid fa-trophy',
    newsModal: 'fa-solid fa-newspaper',
    pomoModal: 'fa-solid fa-stopwatch',
    tasksModal: 'fa-solid fa-list-check',
    notesModal: 'fa-solid fa-note-sticky',
    tabManagerModal: 'fa-solid fa-layer-group',
    paletteModal: 'fa-solid fa-terminal',
    aboutModal: 'fa-solid fa-circle-info',
    addAppModal: 'fa-solid fa-plus'
  };
  const positions = new WeakMap();
  const tracked = new Map();
  let zTop = 100;
  let openSeq = 0;
  let tray = null;
  document.documentElement.style.setProperty('--window-z-top', String(zTop));

  function loadSavedPositions() {
    try { return JSON.parse(localStorage.getItem(POS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveWindowPos(id, pos) {
    if (!id) return;
    try {
      const map = loadSavedPositions();
      if (!pos || (pos.x === 0 && pos.y === 0)) delete map[id];
      else map[id] = { x: Math.round(pos.x), y: Math.round(pos.y) };
      localStorage.setItem(POS_KEY, JSON.stringify(map));
    } catch (e) {}
  }
  // Clamp a translate so the header itself stays reachable on every edge.
  // The previous clamp reserved space for the card, but the header starts
  // ~25px inside it, so a bottom-parked window lost half its close button.
  function clampPosToViewport(el, x, y) {
    const cur = positions.get(el) || { x: 0, y: 0 };
    const head = el.querySelector('.window-head') || el;
    const hr = head.getBoundingClientRect();
    const headOriginLeft = hr.left - cur.x;
    const headOriginTop = hr.top - cur.y;
    const minX = MIN_HEADER_W - headOriginLeft - hr.width;
    const maxX = window.innerWidth - MIN_HEADER_W - headOriginLeft;
    const minY = MIN_HEADER_H - headOriginTop - hr.height;
    const maxY = window.innerHeight - MIN_HEADER_H - headOriginTop;
    const loX = Math.min(minX, maxX);
    const hiX = Math.max(minX, maxX);
    return {
      x: Math.max(loX, Math.min(x, hiX)),
      y: Math.max(minY, Math.min(y, maxY))
    };
  }

  function isMobile() { return window.innerWidth <= MOBILE_BP; }
  function cardOf(win) { return win && win.querySelector(':scope > div'); }
  function cardFor(win) {
    if (!win) return null;
    return win.getAttribute('aria-modal') === 'true' ? (cardOf(win) || win) : win;
  }
  function isPanel(win) { return !!win && !NO_MINIMIZE.has(win.id); }
  function isWindowVisible(win) {
    if (!win || win.hasAttribute('inert') || win.hasAttribute('aria-hidden') || win.hidden) return false;
    if (win.classList.contains('opacity-0') || win.classList.contains('pointer-events-none')) return false;
    const r = win.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function openWindowEls() {
    const out = [];
    document.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach((w) => { if (isWindowVisible(w)) out.push(w); });
    ['appsDrawer', 'weatherPanel'].forEach((id) => {
      const w = document.getElementById(id);
      if (w && isWindowVisible(w)) out.push(w);
    });
    return out;
  }
  function rectContains(outer, inner, tol) {
    const t = tol || 1;
    return inner.left >= outer.left - t && inner.top >= outer.top - t
      && inner.right <= outer.right + t && inner.bottom <= outer.bottom + t;
  }
  // Pick a cascade slot one step past the furthest existing window that
  // neither sits fully inside nor fully covers another open window. Falls
  // back to one that at least never covers an existing header completely.
  function cascadeOffsetFor(card) {
    const cur = positions.get(card) || { x: 0, y: 0 };
    const r = card.getBoundingClientRect();
    const origin = { left: r.left - cur.x, top: r.top - cur.y, width: r.width, height: r.height };
    const ownHead = card.querySelector('.window-head');
    const headRect = ownHead ? ownHead.getBoundingClientRect() : r;
    const headOffset = { left: headRect.left - r.left, top: headRect.top - r.top, width: headRect.width, height: headRect.height };
    const otherCards = openWindowEls().map(cardFor).filter((c) => c && c !== card && c.getClientRects().length);
    const others = otherCards.map((c) => c.getBoundingClientRect());
    const headers = otherCards.map((c) => {
      const h = c.querySelector('.window-head');
      return h ? h.getBoundingClientRect() : c.getBoundingClientRect();
    });
    const offsets = otherCards.map((c) => positions.get(c) || { x: 0, y: 0 });
    const last = offsets.length ? Math.max(...offsets.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))) : -CASCADE_STEP;
    const firstSlot = ((Math.round(last / CASCADE_STEP) + 1) % CASCADE_SLOTS + CASCADE_SLOTS) % CASCADE_SLOTS;
    const candidate = (slot) => {
      const n = slot * CASCADE_STEP;
      const c = clampPosToViewport(card, n, n);
      return {
        x: c.x, y: c.y,
        rect: { left: origin.left + c.x, top: origin.top + c.y, right: origin.left + c.x + origin.width, bottom: origin.top + c.y + origin.height },
        head: { left: origin.left + c.x + headOffset.left, top: origin.top + c.y + headOffset.top, right: origin.left + c.x + headOffset.left + headOffset.width, bottom: origin.top + c.y + headOffset.top + headOffset.height }
      };
    };
    for (let n = 0; n < CASCADE_SLOTS; n++) {
      const c = candidate((firstSlot + n) % CASCADE_SLOTS);
      const inside = others.some((o) => rectContains(o, c.rect));
      const covers = others.some((o) => rectContains(c.rect, o));
      // A new window must never swallow an existing header, and its own header
      // should not land fully inside an existing window.
      const coversHeader = headers.some((h) => rectContains(c.rect, h));
      const headInside = others.some((o) => rectContains(o, c.head));
      if (!inside && !covers && !coversHeader && !headInside) return c;
    }
    return null;
  }
  function closeOf(win) {
    return win && win.querySelector('button[id^="close"], #tmCloseBtn, #weatherCloseBtn, #closeDrawerBtn');
  }
  function titleOf(win) {
    if (!win) return '';
    const h = win.querySelector('.window-head .window-title, h3, .weather-panel-title, [id$="Title"]');
    return win.getAttribute('aria-label') || (h && h.textContent.trim()) || win.id;
  }

  function trayEl() {
    if (tray) return tray;
    tray = document.createElement('div');
    tray.id = 'windowTray';
    tray.className = 'window-tray hidden';
    document.body.appendChild(tray);
    return tray;
  }

  function track(win) {
    let entry = tracked.get(win.id);
    if (!entry) {
      entry = { id: win.id, seq: ++openSeq, minimized: false };
      tracked.set(win.id, entry);
    }
    return entry;
  }

  function untrack(id, force) {
    const entry = tracked.get(id);
    if (!entry) return;
    if (!force && entry.minimized) return;
    tracked.delete(id);
    removeChip(id);
  }

  function removeChip(id) {
    if (!tray || !id) return;
    const chip = tray.querySelector('[data-win="' + id + '"]');
    if (chip) chip.remove();
    refreshTray();
  }

  const restore = {
    appsDrawer: () => { const b = document.getElementById('appsDrawerBtn'); if (b) b.click(); },
    weatherPanel: () => {
      if (window.GaidridWeatherPanel) window.GaidridWeatherPanel.open();
      else { const b = document.getElementById('weatherWidget'); if (b) b.click(); }
    }
  };

  function restoreWindow(win) {
    const fn = restore[win.id];
    if (fn) fn();
    else if (window.GaidridModals) window.GaidridModals.open(win.id);
  }

  function activateTracked(id) {
    const target = document.getElementById(id);
    if (!target) { untrack(id, true); return; }
    const entry = tracked.get(id);
    if (!entry || entry.minimized || !isWindowVisible(target)) {
      if (entry) entry.minimized = false;
      refreshTray();
      restoreWindow(target);
    } else {
      raiseWindow(target);
    }
  }

  // The tray is a desktop affordance. In sheet mode the header switcher is
  // the control, so no tray is rendered over the sheet content.
  // The switcher is the sheet-mode route back to a minimised panel, but
  // with a single window open its menu would list only that window.
  function syncSwitchButton(win, show) {
    const controls = win.querySelector('.window-controls');
    if (!controls) return;
    let sw = controls.querySelector('.window-switch');
    if (!show) { if (sw) sw.remove(); return; }
    if (sw) return;
    sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'window-switch';
    sw.setAttribute('aria-label', 'Switch windows');
    sw.innerHTML = '<i class="fa-solid fa-layer-group"></i>';
    sw.addEventListener('click', (e) => { e.stopPropagation(); openWindowSwitcher(sw); });
    const min = controls.querySelector('.window-min');
    if (min && min.nextSibling) controls.insertBefore(sw, min.nextSibling);
    else controls.insertBefore(sw, controls.firstChild);
  }

  function refreshWindowSwitchers() {
    const multiple = tracked.size > 1;
    tracked.forEach((entry, id) => {
      const win = document.getElementById(id);
      if (win && isPanel(win)) syncSwitchButton(win, multiple);
    });
    document.querySelectorAll('.window-switch').forEach((sw) => {
      const win = sw.closest('[role="dialog"], #appsDrawer, #weatherPanel');
      if (win && !tracked.has(win.id)) sw.remove();
    });
  }

  function refreshTray() {
    refreshWindowSwitchers();
    if (isMobile()) {
      if (tray) { tray.replaceChildren(); tray.classList.add('hidden'); }
      return;
    }
    const box = trayEl();
    [...box.querySelectorAll('[data-win]')].forEach((chip) => {
      if (!tracked.has(chip.dataset.win)) chip.remove();
    });
    tracked.forEach((entry, id) => {
      const win = document.getElementById(id);
      if (!win) return;
      let chip = box.querySelector('[data-win="' + id + '"]');
      if (!chip) {
        chip = document.createElement('button');
        chip.type = 'button';
        chip.dataset.win = id;
        chip.className = 'window-tray-chip';
        const i = document.createElement('i');
        i.className = (WINDOW_ICONS[id] || 'fa-solid fa-window-restore') + ' text-[11px] me-1.5';
        i.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'window-tray-label';
        chip.appendChild(i);
        chip.appendChild(label);
        chip.addEventListener('click', () => activateTracked(id));
        box.appendChild(chip);
      }
      const label = chip.querySelector('.window-tray-label');
      if (label) label.textContent = titleOf(win);
      chip.classList.toggle('is-minimized', !!entry.minimized);
      chip.setAttribute('aria-label', titleOf(win) + (entry.minimized ? ' (minimised)' : ''));
      chip.setAttribute('aria-pressed', entry.minimized ? 'false' : 'true');
    });
    const anyMinimized = [...tracked.values()].some((entry) => entry.minimized);
    box.classList.toggle('hidden', !anyMinimized);
  }

  function addChip(win) {
    if (!win || !win.id || !isPanel(win)) return;
    track(win);
    refreshTray();
  }

  function oldestOpenWindow(excludeId) {
    return openWindowEls().filter((w) => w.id !== excludeId && isPanel(w))
      .sort((a, b) => ((tracked.get(a.id) || {}).seq || 0) - ((tracked.get(b.id) || {}).seq || 0))[0] || null;
  }

  function zOf(win) { return parseInt(getComputedStyle(win).zIndex, 10) || 0; }
  function bumpZ(win) {
    zTop += 1;
    win.style.zIndex = String(zTop);
    document.documentElement.style.setProperty('--window-z-top', String(zTop));
  }

  // Width of a window's header that is both on screen and not under a window
  // with a higher z-index. Measured at several header rows so a window that
  // merely clips the header's edge does not count as fully buried.
  function exposedHeaderWidth(win) {
    const card = cardFor(win);
    const head = card && (card.querySelector('.window-head') || card);
    if (!head) return 0;
    const hr = head.getBoundingClientRect();
    const left = Math.max(hr.left, 0);
    const right = Math.min(hr.right, window.innerWidth);
    if (right <= left) return 0;
    const z = zOf(win);
    const higher = openWindowEls().filter((other) => other !== win && zOf(other) > z)
      .map((other) => cardFor(other).getBoundingClientRect());
    // The tray and the dock also sit above windows: a header strip under
    // them cannot be grabbed, so they count as covering occluders too.
    [tray, document.getElementById('navDock')].forEach((el) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) higher.push(r);
    });
    let best = 0;
    [0.25, 0.5, 0.75].forEach((fy) => {
      const y = hr.top + hr.height * fy;
      const intervals = [];
      higher.forEach((o) => {
        if (o.top <= y && o.bottom >= y) {
          const l = Math.max(left, o.left);
          const r = Math.min(right, o.right);
          if (r > l) intervals.push([l, r]);
        }
      });
      intervals.sort((a, b) => a[0] - b[0]);
      let covered = 0;
      let curL = -1;
      let curR = -1;
      intervals.forEach((pair) => {
        if (pair[0] > curR) { covered += Math.max(0, curR - curL); curL = pair[0]; curR = pair[1]; }
        else curR = Math.max(curR, pair[1]);
      });
      covered += Math.max(0, curR - curL);
      best = Math.max(best, right - left - covered);
    });
    return best;
  }

  // Keep the "no window buried" promise after every open or raise: a window
  // with less than one header control row exposed is minimised (its tray chip
  // keeps it one click away) rather than left invisible under the stack.
  function settleReachability(preferredId) {
    for (let pass = 0; pass < 12; pass++) {
      const buried = openWindowEls().filter((w) => w.id !== preferredId && isPanel(w) && exposedHeaderWidth(w) < MIN_HEADER_H)
        .sort((a, b) => ((tracked.get(a.id) || {}).seq || 0) - ((tracked.get(b.id) || {}).seq || 0));
      if (!buried.length) return;
      minimize(buried[0]);
    }
  }

  function openWindowSwitcher(anchor) {
    if (!window.GaidridContextMenu || !window.GaidridContextMenu.open) return;
    const entries = [...tracked.values()].filter((entry) => document.getElementById(entry.id))
      .sort((a, b) => b.seq - a.seq);
    if (!entries.length) return;
    const items = entries.map((entry) => {
      const win = document.getElementById(entry.id);
      const suffix = entry.minimized ? ' · ' + (typeof ctxText === 'function' ? ctxText('ctx_minimized', 'minimised') : 'minimised') : '';
      return { type: 'command', id: 'switch:' + entry.id, label: titleOf(win) + suffix, icon: WINDOW_ICONS[entry.id] || 'fa-solid fa-window-restore' };
    });
    entries.forEach((entry) => {
      if (window.GaidridContextMenu.registerAction) {
        window.GaidridContextMenu.registerAction('switch:' + entry.id, () => activateTracked(entry.id));
      }
    });
    const r = anchor.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    window.GaidridContextMenu.open({ items: items, x: rtl ? r.right : r.left, y: r.bottom, anchor: anchor, data: {} });
  }

  function raiseWindow(win) {
    if (!win) return;
    bumpZ(win);
    const id = win.id;
    if (win.getAttribute('aria-modal') === 'true' && window.GaidridModals) {
      window.GaidridModals.raise(id);
      window.GaidridModals.focusInitial(id, true);
    } else {
      const target = win.querySelector('button, a[href], input, [tabindex]:not([tabindex="-1"])');
      if (target) target.focus();
    }
    addChip(win);
    settleReachability(id);
  }

  function closeWindow(win, keepChip) {
    if (!win) return;
    if (win.id === 'appsDrawer') {
      const b = document.getElementById('closeDrawerBtn');
      if (b) b.click();
    } else if (win.id === 'weatherPanel') {
      if (window.GaidridWeatherPanel) window.GaidridWeatherPanel.close();
      else {
        const b = document.getElementById('weatherCloseBtn');
        if (b) b.click();
      }
    } else if (window.GaidridModals) {
      window.GaidridModals.close(win.id);
    }
    const card = cardFor(win);
    if (card) positions.delete(card);
    if (!keepChip) untrack(win.id, true);
  }

  function minimize(win) {
    if (!win) return;
    const entry = track(win);
    entry.minimized = true;
    addChip(win);
    closeWindow(win, true);
  }

  function draggable(el, handle) {
    if (!el || !handle || el.dataset.winDrag) return;
    el.dataset.winDrag = '1';
    let start = null;
    handle.addEventListener('pointerdown', (e) => {
      if (isMobile()) return;
      if (e.target.closest('button, input, select, textarea, a, [role="tab"]')) return;
      const r = el.getBoundingClientRect();
      const pos = positions.get(el) || { x: 0, y: 0 };
      const originLeft = r.left - pos.x;
      const originTop = r.top - pos.y;
      start = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, originLeft, originTop, w: r.width };
      el.classList.add('window-dragging');
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!start) return;
      let x = start.px + (e.clientX - start.x);
      let y = start.py + (e.clientY - start.y);
      const clamped = clampPosToViewport(el, x, y);
      x = clamped.x;
      y = clamped.y;
      positions.set(el, { x, y });
      el.style.translate = x + 'px ' + y + 'px';
    });
    const end = (e) => {
      if (!start) return;
      start = null;
      el.classList.remove('window-dragging');
      const winId = el.id || (el.closest('[id]') && el.closest('[id]').id);
      if (winId && !NO_MINIMIZE.has(winId)) saveWindowPos(winId, positions.get(el));
      try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
    };
    handle.addEventListener('dblclick', (e) => {
      if (isMobile() || e.target.closest('button, input, select, textarea, a, [role="tab"]')) return;
      positions.set(el, { x: 0, y: 0 });
      el.style.translate = '0px 0px';
      const winId = el.id || (el.closest('[id]') && el.closest('[id]').id);
      if (winId) saveWindowPos(winId, null);
    });
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  function ensureHeader(win, card, close) {
    let header = null;
    let controls = null;
    let actions = null;
    let createdHeader = false;
    const group = close ? close.parentElement : null;

    if (group && group !== card) {
      const hasTitle = !!group.querySelector('h1, h2, h3, .weather-panel-title, [id$="Title"]');
      if (hasTitle) {
        header = group;
        controls = document.createElement('div');
        header.appendChild(controls);
      } else {
        controls = group;
        header = group.parentElement || group;
      }
    } else {
      createdHeader = true;
      header = document.createElement('div');
      controls = document.createElement('div');
      header.appendChild(controls);
      card.insertBefore(header, card.firstChild);
    }

    header.classList.add('window-head');
    controls.classList.add('window-controls');
    if (isPanel(win)) syncSwitchButton(win, tracked.size > 1);

    // Place the mobile grabber at the top of the sticky header in Settings so
    // the sticky block never covers it; otherwise at the top of the card.
    const grabberHost = (win.id === 'settingsModal' && card.querySelector('#settingsSticky')) || card;
    if (isPanel(win) && !card.querySelector('.window-grabber')) {
      const g = document.createElement('button');
      g.type = 'button';
      g.className = 'window-grabber';
      g.id = 'grabber-' + win.id;
      g.setAttribute('aria-label', 'Close');
      g.addEventListener('click', () => {
        if (g.dataset.dragged === '1') {
          delete g.dataset.dragged;
          return;
        }
        closeWindow(win);
      });
      g.addEventListener('pointerdown', () => { delete g.dataset.dragged; });
      grabberHost.insertBefore(g, grabberHost.firstChild);
    }

    if (!close) {
      close = document.createElement('button');
      close.type = 'button';
      close.className = 'window-close';
      close.setAttribute('aria-label', 'Close');
      close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      close.addEventListener('click', () => closeWindow(win));
    }
    close.classList.remove('absolute', 'top-4', 'end-4', 'top-0', 'end-0');

    // Keep font-size buttons in .window-actions; keep add/refresh controls
    // inside .window-controls between minimize and close.
    const actionBtns = Array.from(controls.querySelectorAll('button')).filter(
      (b) => b !== close && !b.classList.contains('window-min') && !b.classList.contains('window-switch') && !MIDDLE_CONTROLS.has(b.id)
    );
    if (actionBtns.length) {
      actions = header.querySelector('.window-actions');
      if (!actions) {
        actions = document.createElement('div');
        actions.className = 'window-actions';
        header.insertBefore(actions, controls);
      }
      actionBtns.forEach((b) => actions.appendChild(b));
    }
    if (!controls.contains(close)) controls.appendChild(close);

    if (!NO_MINIMIZE.has(win.id) && !controls.querySelector('.window-min')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'window-min';
      b.setAttribute('aria-label', 'Minimize');
      b.innerHTML = '<i class="fa-solid fa-minus"></i>';
      b.addEventListener('click', () => minimize(win));
      controls.insertBefore(b, controls.firstChild);
    }

    const title = !createdHeader
      ? header.querySelector('h1, h2, h3, .weather-panel-title, [id$="Title"]')
      : null;
    if (title) {
      title.classList.add('window-title');
    } else if (!header.querySelector('.window-title')) {
      const h = document.createElement('h3');
      h.className = 'window-title';
      h.textContent = titleOf(win);
      header.insertBefore(h, actions || controls);
    }
    return header;
  }

  function sheetDrag(grabber, header, win, card) {
    if (!card || card.dataset.sheetDrag) return;
    card.dataset.sheetDrag = '1';
    let start = null;
    let activeTarget = null;

    const onDown = (e) => {
      if (!isMobile()) return;
      if (e.target.closest('button:not(.window-grabber), input, select, textarea, a, [role="tab"]')) return;
      start = { y: e.clientY, dy: 0, moved: false };
      activeTarget = e.currentTarget;
      card.style.transition = 'none';
      try { activeTarget.setPointerCapture(e.pointerId); } catch (err) {}
    };
    const onMove = (e) => {
      if (!start) return;
      const raw = e.clientY - start.y;
      const dy = Math.max(0, raw);
      if (Math.abs(raw) > 5) start.moved = true;
      start.dy = dy;
      card.style.translate = '0px ' + dy + 'px';
    };
    const onEnd = (e, cancelled) => {
      if (!start) return;
      const { dy, moved } = start;
      const target = activeTarget;
      start = null;
      activeTarget = null;
      card.style.transition = '';
      card.style.translate = '';
      if (moved && grabber && !cancelled && target === grabber) grabber.dataset.dragged = '1';
      else if (grabber) delete grabber.dataset.dragged;
      try { if (target) target.releasePointerCapture(e.pointerId); } catch (err) {}
      if (!cancelled && dy >= 80) closeWindow(win);
    };

    [grabber, header].forEach((el) => {
      if (!el) return;
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', (e) => onEnd(e, false));
      el.addEventListener('pointercancel', (e) => onEnd(e, true));
    });
  }

  function wire(win) {
    if (!win || win.dataset.winWired) return;
    win.dataset.winWired = '1';
    const card = cardFor(win);
    const close = closeOf(win);
    const header = ensureHeader(win, card, close);
    if (isPanel(win)) {
      draggable(card, header);
      const grabber = card.querySelector('.window-grabber');
      sheetDrag(grabber, header, win, card);
    }
    card.addEventListener('pointerdown', () => {
      bumpZ(win);
      if (window.GaidridModals && window.GaidridModals.raise) window.GaidridModals.raise(win.id);
      settleReachability(win.id);
    }, true);
  }

  // On small screens a cascade cannot keep several full-width sheets
  // reachable, so only one panel is open at a time; the tray switches.
  function stackOneAtATime(opened) {
    if (!isMobile() || !isPanel(opened)) return;
    openWindowEls().forEach((w) => {
      if (w !== opened && isPanel(w)) minimize(w);
    });
  }

  function recenter(win) {
    if (!win) return;
    const card = cardFor(win);
    if (!card) return;
    positions.set(card, { x: 0, y: 0 });
    card.style.translate = '0px 0px';
    if (win.id && !NO_MINIMIZE.has(win.id)) saveWindowPos(win.id, null);
  }

  function reclampOpenWindows() {
    openWindowEls().forEach((win) => {
      const card = cardFor(win);
      if (!card) return;
      if (isMobile()) {
        positions.set(card, { x: 0, y: 0 });
        card.style.translate = '0px 0px';
        return;
      }
      const p = positions.get(card) || { x: 0, y: 0 };
      const c = clampPosToViewport(card, p.x, p.y);
      positions.set(card, c);
      card.style.translate = c.x + 'px ' + c.y + 'px';
    });
  }

  document.querySelectorAll('[role="dialog"]').forEach(wire);
  const drawer = document.getElementById('appsDrawer');
  if (drawer) wire(drawer);
  ['closeDrawerBtn', 'weatherCloseBtn'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => {
      const target = id === 'closeDrawerBtn' ? 'appsDrawer' : 'weatherPanel';
      const entry = tracked.get(target);
      if (entry && !entry.minimized) untrack(target, true);
    });
  });
  const weatherEl = document.getElementById('weatherPanel');
  if (typeof MutationObserver !== 'undefined' && (drawer || weatherEl)) {
    const dropClosedChips = () => {
      if (drawer && drawer.inert) untrack('appsDrawer');
      if (weatherEl && weatherEl.hidden) untrack('weatherPanel');
    };
    const observer = new MutationObserver(dropClosedChips);
    if (drawer) observer.observe(drawer, { attributes: true, attributeFilter: ['inert', 'aria-hidden'] });
    if (weatherEl) observer.observe(weatherEl, { attributes: true, attributeFilter: ['hidden', 'class'] });
  }

  document.addEventListener('gaidrid:window-close', (e) => {
    const id = e && e.detail && e.detail.id;
    const win = id && document.getElementById(id);
    const card = win && cardFor(win);
    if (card) positions.delete(card);
    const entry = tracked.get(id);
    if (entry && !entry.minimized) untrack(id, true);
  });

  document.addEventListener('gaidrid:window-open', (e) => {
    const id = e && e.detail && e.detail.id;
    const win = id && document.getElementById(id);
    if (!win) return;
    wire(win);
    const entry = isPanel(win) ? track(win) : null;
    if (entry) entry.minimized = false;
    const card = cardFor(win);
    if (card) {
      if (NO_MINIMIZE.has(id)) {
        positions.set(card, { x: 0, y: 0 });
        card.style.translate = '0px 0px';
      } else if (isMobile()) {
        positions.set(card, { x: 0, y: 0 });
        card.style.translate = '0px 0px';
      } else if (!positions.has(card)) {
        const saved = loadSavedPositions()[id];
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
          const clamped = clampPosToViewport(card, saved.x, saved.y);
          positions.set(card, clamped);
          card.style.translate = clamped.x + 'px ' + clamped.y + 'px';
        } else {
          let c = cascadeOffsetFor(card);
          let guard = 0;
          while (!c && guard++ < CASCADE_SLOTS) {
            const oldest = oldestOpenWindow(id);
            if (!oldest) break;
            minimize(oldest);
            c = cascadeOffsetFor(card);
          }
          if (!c) c = { x: 0, y: 0 };
          positions.set(card, { x: c.x, y: c.y });
          card.style.translate = c.x + 'px ' + c.y + 'px';
        }
      }
    }
    bumpZ(win);
    stackOneAtATime(win);
    if (entry) addChip(win);
    settleReachability(id);
    if (isPanel(win) && window.GaidridModals && window.GaidridModals.focusInitial) {
      window.GaidridModals.focusInitial(id, true);
    }
  });

  let viewportT = null;
  const onViewportChange = () => {
    clearTimeout(viewportT);
    viewportT = setTimeout(() => {
      if (isMobile()) {
        const panels = openWindowEls().filter(isPanel).sort((a, b) => {
          const za = parseInt(getComputedStyle(a).zIndex, 10) || 0;
          const zb = parseInt(getComputedStyle(b).zIndex, 10) || 0;
          return zb - za;
        });
        panels.slice(1).forEach(minimize);
      }
      reclampOpenWindows();
      settleReachability(null);
      refreshTray();
    }, 50);
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);

  // On phones/tablets a bottom sheet closes when the user taps outside it.
  document.addEventListener('pointerdown', (e) => {
    if (!isMobile()) return;
    if (e.target.closest('[role="dialog"][aria-modal="true"] > div, #appsDrawer, #weatherPanel, #windowTray, #navDock, #weatherWidget, #infoBtn')) return;
    if (window.GaidridModals && window.GaidridModals.depth()) window.GaidridModals.closeTop();
    if (drawer && !drawer.classList.contains('translate-x-full') && !drawer.classList.contains('-translate-x-full')) {
      const b = document.getElementById('closeDrawerBtn'); if (b) b.click();
    }
    const wp = document.getElementById('weatherPanel');
    if (wp && !wp.hidden) closeWindow(wp);
  }, true);

  globalThis.GaidridWindows = Object.freeze({
    minimize: (id) => minimize(document.getElementById(id)),
    recentre: (id) => recenter(document.getElementById(id)),
    close: (id) => closeWindow(document.getElementById(id))
  });
})();
