// js/window-manager.js — window chrome for every overlay: minimize/restore,
// dragging, and raise-to-front. Multiple windows may stay open together.
// Loaded after modal-focus.js; every chrome.* touch here is DOM only.
(function () {
  if (typeof document === 'undefined') return;

  const positions = new WeakMap();
  const titles = new WeakMap();
  let zTop = 100;
  let tray = null;

  function cardOf(win) { return win && win.querySelector(':scope > div'); }
  function closeOf(win) {
    return win && win.querySelector('button[id^="close"], #tmCloseBtn, #weatherCloseBtn, #closeDrawerBtn');
  }
  function titleOf(win) {
    if (titles.has(win)) return titles.get(win);
    const h = win.querySelector('h3, .weather-panel-title, [id$="Title"]');
    const label = (h && h.textContent.trim()) || win.getAttribute('aria-label') || win.id;
    titles.set(win, label);
    return label;
  }

  function trayEl() {
    if (tray) return tray;
    tray = document.createElement('div');
    tray.id = 'windowTray';
    tray.className = 'window-tray hidden';
    document.body.appendChild(tray);
    return tray;
  }

  const restore = {
    appsDrawer: () => { const b = document.getElementById('appsDrawerBtn'); if (b) b.click(); },
    weatherPanel: () => { const b = document.getElementById('weatherWidget'); if (b) b.click(); }
  };

  function addChip(win) {
    const box = trayEl();
    box.classList.remove('hidden');
    if (box.querySelector('[data-win="' + win.id + '"]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.win = win.id;
    b.className = 'window-tray-chip';
    b.textContent = titleOf(win);
    b.addEventListener('click', () => {
      b.remove();
      if (!box.children.length) box.classList.add('hidden');
      const fn = restore[win.id];
      if (fn) fn();
      else if (window.GaidridModals) window.GaidridModals.open(win.id);
    });
    box.appendChild(b);
  }

  function minimize(win) {
    if (!win) return;
    addChip(win);
    if (win.id === 'appsDrawer') {
      const b = document.getElementById('closeDrawerBtn');
      if (b) b.click();
    } else if (win.id === 'weatherPanel') {
      win.hidden = true;
      const t = document.getElementById('weatherWidget');
      if (t) t.setAttribute('aria-expanded', 'false');
    } else if (window.GaidridModals) {
      window.GaidridModals.close(win.id);
    }
  }

  function draggable(el, handle) {
    if (!el || !handle || el.dataset.winDrag) return;
    el.dataset.winDrag = '1';
    let start = null;
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, select, textarea, a, [role="tab"]')) return;
      const r = el.getBoundingClientRect();
      const pos = positions.get(el) || { x: 0, y: 0 };
      start = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, r };
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!start) return;
      let x = start.px + (e.clientX - start.x);
      let y = start.py + (e.clientY - start.y);
      x = Math.max(-(start.r.left + start.r.width - 80), Math.min(x, window.innerWidth - start.r.left - 80));
      y = Math.max(-(start.r.top - 40), Math.min(y, window.innerHeight - start.r.top - 40));
      positions.set(el, { x, y });
      el.style.translate = x + 'px ' + y + 'px';
    });
    const end = (e) => {
      if (!start) return;
      start = null;
      try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  function ensureHeader(win, card, close) {
    let header = null;
    let controls = null;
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
      header = document.createElement('div');
      controls = document.createElement('div');
      header.appendChild(controls);
      card.insertBefore(header, card.firstChild);
    }
    header.classList.add('window-head');
    controls.classList.add('window-controls');
    if (!card.querySelector(':scope > .window-grabber')) {
      const g = document.createElement('button');
      g.type = 'button';
      g.className = 'window-grabber';
      g.id = 'grabber-' + win.id;
      g.setAttribute('aria-label', 'Close');
      g.setAttribute('data-initial-focus', '');
      g.addEventListener('click', () => closeWindow(win));
      card.insertBefore(g, card.firstChild);
    }

    // One close button, one refresh (where it exists), one minimize, in that
    // order, all in the same row.
    if (!close) {
      close = document.createElement('button');
      close.type = 'button';
      close.className = 'window-close';
      close.setAttribute('aria-label', 'Close');
      close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      close.addEventListener('click', () => {
        if (window.GaidridModals) window.GaidridModals.close(win.id);
      });
    }
    close.classList.remove('absolute', 'top-4', 'end-4', 'top-0', 'end-0');
    const refresh = card.querySelector('button[id*="Refresh"], button[id="newsRefreshBtn"], button[id="sportsRefreshBtn"], button[id="tmRefreshBtn"]');
    [refresh, close].forEach((b) => { if (b && !controls.contains(b)) controls.appendChild(b); });

    if (!controls.querySelector('.window-min')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'window-min';
      b.setAttribute('aria-label', 'Minimize');
      b.innerHTML = '<i class="fa-solid fa-minus"></i>';
      b.addEventListener('click', () => minimize(win));
      controls.insertBefore(b, close);
    }

    const title = header.querySelector('h1, h2, h3, .weather-panel-title, [id$="Title"]')
      || card.querySelector('h1, h2, h3, .weather-panel-title, [id$="Title"]');
    if (title) {
      title.classList.add('window-title');
      if (!header.contains(title)) header.insertBefore(title, controls);
    } else {
      const h = document.createElement('h3');
      h.className = 'window-title';
      h.textContent = titleOf(win);
      header.insertBefore(h, controls);
    }
    return header;
  }

  function closeWindow(win) {
    if (win.id === 'appsDrawer') { const b = document.getElementById('closeDrawerBtn'); if (b) b.click(); }
    else if (win.id === 'weatherPanel') { const b = document.getElementById('weatherCloseBtn'); if (b) b.click(); }
    else if (window.GaidridModals) window.GaidridModals.close(win.id);
  }

  function sheetDrag(grabber, win, card) {
    let start = null;
    grabber.addEventListener('pointerdown', (e) => {
      const pos = positions.get(card) || { x: 0, y: 0 };
      start = { y: e.clientY, x: pos.x, py: pos.y };
      try { grabber.setPointerCapture(e.pointerId); } catch (err) {}
    });
    grabber.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dy = Math.max(0, e.clientY - start.y);
      card.style.translate = start.x + 'px ' + (start.py + dy) + 'px';
    });
    grabber.addEventListener('pointerup', (e) => {
      if (!start) return;
      const dy = e.clientY - start.y;
      const pos = positions.get(card) || { x: 0, y: 0 };
      start = null;
      card.style.translate = pos.x + 'px ' + pos.y + 'px';
      if (dy < 80) return;
      closeWindow(win);
    });
  }

  function wire(win) {
    const card = win.getAttribute('aria-modal') === 'true' ? (cardOf(win) || win) : win;
    const close = closeOf(win);
    const header = ensureHeader(win, card, close);
    draggable(card, header);
    const grabber = card.querySelector(':scope > .window-grabber');
    if (grabber) sheetDrag(grabber, win, card);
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
    const win = document.getElementById(e.detail.id);
    if (!win) return;
    wire(win);
    const card = cardOf(win);
    if (card && !positions.has(card)) {
      positions.set(card, { x: 0, y: 0 });
      card.style.translate = '0px 0px';
    }
    zTop += 1;
    win.style.zIndex = String(zTop);
  });


  // On phones/tablets a bottom sheet closes when the user taps outside it.
  document.addEventListener('pointerdown', (e) => {
    if (window.innerWidth > 1024) return;
    if (e.target.closest('[role="dialog"][aria-modal="true"] > div, #appsDrawer, #weatherPanel, #windowTray, #navDock, #weatherWidget, #infoBtn')) return;
    if (window.GaidridModals && window.GaidridModals.depth()) window.GaidridModals.closeTop();
    if (drawer && !drawer.classList.contains('translate-x-full') && !drawer.classList.contains('-translate-x-full')) {
      const b = document.getElementById('closeDrawerBtn'); if (b) b.click();
    }
    const wp = document.getElementById('weatherPanel');
    if (wp && !wp.hidden) { const b = document.getElementById('weatherCloseBtn'); if (b) b.click(); }
  }, true);

  globalThis.GaidridWindows = Object.freeze({ minimize: (id) => minimize(document.getElementById(id)) });
})();
