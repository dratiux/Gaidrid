// js/window-manager.js — window chrome for every overlay: minimize/restore,
// dragging, raise-to-front, and bottom-sheet swipe-to-dismiss on mobile/tablet.
// Loaded after modal-focus.js; every chrome.* touch here is DOM only.
(function () {
  if (typeof document === 'undefined') return;

  const MOBILE_BP = 1024;
  const POS_KEY = 'gaidrid-win-pos-v1';
  const NO_MINIMIZE = new Set(['confirmModal', 'promptModal', 'voiceModal', 'onboardModal']);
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
  let zTop = 100;
  let tray = null;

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
  function clampPosToViewport(el, x, y) {
    const r = el.getBoundingClientRect();
    const cur = positions.get(el) || { x: 0, y: 0 };
    const originLeft = r.left - cur.x;
    const originTop = r.top - cur.y;
    const minX = -(originLeft + r.width - 80);
    const maxX = window.innerWidth - originLeft - 80;
    const minY = -(originTop - 12);
    const maxY = window.innerHeight - originTop - 48;
    return {
      x: Math.max(minX, Math.min(x, maxX)),
      y: Math.max(minY, Math.min(y, maxY))
    };
  }

  function isMobile() { return window.innerWidth <= MOBILE_BP; }
  function cardOf(win) { return win && win.querySelector(':scope > div'); }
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

  function removeChip(id) {
    if (!tray || !id) return;
    const chip = tray.querySelector('[data-win="' + id + '"]');
    if (chip) chip.remove();
    if (!tray.children.length) tray.classList.add('hidden');
  }

  const restore = {
    appsDrawer: () => { const b = document.getElementById('appsDrawerBtn'); if (b) b.click(); },
    weatherPanel: () => {
      if (window.GaidridWeatherPanel) window.GaidridWeatherPanel.open();
      else { const b = document.getElementById('weatherWidget'); if (b) b.click(); }
    }
  };

  function addChip(win) {
    const box = trayEl();
    box.classList.remove('hidden');
    if (box.querySelector('[data-win="' + win.id + '"]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.win = win.id;
    b.className = 'window-tray-chip';
    const ic = WINDOW_ICONS[win.id];
    if (ic) {
      const i = document.createElement('i');
      i.className = ic + ' text-[11px] me-1.5';
      i.setAttribute('aria-hidden', 'true');
      b.appendChild(i);
    }
    b.appendChild(document.createTextNode(titleOf(win)));
    b.addEventListener('click', () => {
      removeChip(win.id);
      const fn = restore[win.id];
      if (fn) fn();
      else if (window.GaidridModals) window.GaidridModals.open(win.id);
    });
    box.appendChild(b);
  }

  function closeWindow(win) {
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
  }

  function minimize(win) {
    if (!win) return;
    addChip(win);
    closeWindow(win);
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
      const minX = -(start.originLeft + start.w - 80);
      const maxX = window.innerWidth - start.originLeft - 80;
      const minY = -(start.originTop - 12);
      const maxY = window.innerHeight - start.originTop - 48;
      x = Math.max(minX, Math.min(x, maxX));
      y = Math.max(minY, Math.min(y, maxY));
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

    // Place the mobile grabber at the top of the sticky header in Settings so
    // the sticky block never covers it; otherwise at the top of the card.
    const grabberHost = (win.id === 'settingsModal' && card.querySelector('#settingsSticky')) || card;
    if (!card.querySelector('.window-grabber')) {
      const g = document.createElement('button');
      g.type = 'button';
      g.className = 'window-grabber';
      g.id = 'grabber-' + win.id;
      g.setAttribute('aria-label', 'Close');
      g.setAttribute('data-initial-focus', '');
      g.addEventListener('click', () => {
        if (g.dataset.dragged === '1') {
          delete g.dataset.dragged;
          return;
        }
        closeWindow(win);
      });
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
      (b) => b !== close && !b.classList.contains('window-min') && !MIDDLE_CONTROLS.has(b.id)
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
      if (moved && grabber) grabber.dataset.dragged = '1';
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
    const card = win.getAttribute('aria-modal') === 'true' ? (cardOf(win) || win) : win;
    const close = closeOf(win);
    const header = ensureHeader(win, card, close);
    draggable(card, header);
    const grabber = card.querySelector('.window-grabber');
    sheetDrag(grabber, header, win, card);
    card.addEventListener('pointerdown', () => {
      zTop += 1;
      win.style.zIndex = String(zTop);
      if (window.GaidridModals && window.GaidridModals.raise) window.GaidridModals.raise(win.id);
    }, true);
  }

  document.querySelectorAll('[role="dialog"]').forEach(wire);
  const drawer = document.getElementById('appsDrawer');
  if (drawer) wire(drawer);

  document.addEventListener('gaidrid:window-open', (e) => {
    const id = e && e.detail && e.detail.id;
    const win = id && document.getElementById(id);
    if (!win) return;
    removeChip(id);
    wire(win);
    const card = win.getAttribute('aria-modal') === 'true' ? (cardOf(win) || win) : win;
    if (card) {
      if (isMobile()) {
        positions.set(card, { x: 0, y: 0 });
        card.style.translate = '0px 0px';
      } else if (!positions.has(card)) {
        const saved = !NO_MINIMIZE.has(id) ? loadSavedPositions()[id] : null;
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
          const clamped = clampPosToViewport(card, saved.x, saved.y);
          positions.set(card, clamped);
          card.style.translate = clamped.x + 'px ' + clamped.y + 'px';
        } else {
          positions.set(card, { x: 0, y: 0 });
          card.style.translate = '0px 0px';
        }
      }
    }
    zTop += 1;
    win.style.zIndex = String(zTop);
  });

  window.addEventListener('resize', () => {
    if (!isMobile()) return;
    document.querySelectorAll('[role="dialog"][aria-modal="true"] > div, #appsDrawer, #weatherPanel').forEach((el) => {
      positions.set(el, { x: 0, y: 0 });
      el.style.translate = '';
    });
  });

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

  globalThis.GaidridWindows = Object.freeze({ minimize: (id) => minimize(document.getElementById(id)) });
})();
