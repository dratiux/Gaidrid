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

  function addMinimize(win, group) {
    if (!group || group.querySelector('.window-min')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'window-min';
    b.setAttribute('aria-label', 'Minimize');
    b.innerHTML = '<i class="fa-solid fa-minus"></i>';
    b.addEventListener('click', () => minimize(win));
    const close = closeOf(win);
    group.insertBefore(b, close && close.parentElement === group ? close : group.firstChild);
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

  function wire(win) {
    const card = win.getAttribute('aria-modal') === 'true' ? (cardOf(win) || win) : win;
    const close = closeOf(win);
    const group = close ? close.parentElement : null;
    if (group) addMinimize(win, group);
    const handle = group && group.parentElement ? group.parentElement : card;
    draggable(card, handle);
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
      const n = document.querySelectorAll('[role="dialog"]:not([inert])').length;
      const off = (n % 5) * 20;
      positions.set(card, { x: off, y: off });
      card.style.translate = off + 'px ' + off + 'px';
    }
    zTop += 1;
    win.style.zIndex = String(zTop);
  });

  globalThis.GaidridWindows = Object.freeze({ minimize: (id) => minimize(document.getElementById(id)) });
})();
