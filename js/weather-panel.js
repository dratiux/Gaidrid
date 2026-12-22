// js/weather-panel.js — presentation and focus lifecycle for the universal
// weather details panel. One panel for mobile, tablet and desktop; only the CSS
// presentation changes with viewport. Data always comes from app.js state.
(function () {
  if (typeof document === 'undefined') return;

  const $ = (id) => document.getElementById(id);
  const text = (key) => (typeof t === 'function' ? t(key) : key);
  const trigger = $('weatherWidget');
  const panel = $('weatherPanel');
  const closeBtn = $('weatherCloseBtn');
  const refreshBtn = $('weatherRefreshBtn');
  const statusEl = $('weatherStatus');
  const detailsEl = $('weatherDetails');
  const forecastEl = $('weatherForecast');
  const tempEl = $('weatherTemp');
  const conditionEl = $('weatherCondition');
  const locationEl = $('weatherLocation');
  const triggerIcon = $('weatherIcon');
  const panelIcon = $('weatherPanelIcon');
  const fields = {
    feels: $('wxFeels'), humidity: $('wxHumidity'), high: $('wxHigh'),
    low: $('wxLow'), wind: $('wxWind')
  };

  let isOpen = false;
  let enabled = true;
  let restoreTo = null;

  function focusables() {
    if (!panel || typeof GaidridModals === 'undefined') return [];
    return GaidridModals.focusables(panel);
  }

  function render(view) {
    const v = view || {};
    const status = v.status || 'idle';
    const ready = status === 'ready';
    const iconClass = v.icon || 'fa-solid fa-cloud text-gray-400';
    if (triggerIcon) triggerIcon.className = 'fa-solid ' + iconClass + ' text-base transition-all duration-300';
    // Panel hero icon uses the same state, never a second data source.
    if (panelIcon) panelIcon.className = 'fa-solid ' + iconClass;

    const failed = status === 'error' || status === 'unavailable';
    if (tempEl) tempEl.textContent = ready ? (v.temp || '—') : (status === 'loading' ? '—' : '');
    // Clear a stale condition when a later fetch fails.
    if (conditionEl) conditionEl.textContent = ready ? (v.condition || '') : '';
    if (locationEl && v.location) locationEl.textContent = v.location;

    // A failed fetch keeps the detail grid (with dashes) so the panel does not
    // collapse to a fraction of its height.
    if (detailsEl) detailsEl.hidden = !(ready || failed);
    Object.keys(fields).forEach((key) => {
      if (fields[key] && (ready ? v.details : failed)) fields[key].textContent = ready ? ((v.details || {})[key] || '—') : '—';
    });
    if (forecastEl) {
      const days = ready && Array.isArray(v.forecast) ? v.forecast : [];
      forecastEl.hidden = !days.length;
      forecastEl.replaceChildren();
      days.forEach((d) => {
        const row = document.createElement('div');
        row.className = 'weather-forecast-day';
        const name = document.createElement('span');
        name.textContent = d.label || '';
        const ic = document.createElement('i');
        ic.className = 'fa-solid ' + (d.icon || 'fa-cloud text-gray-400');
        ic.setAttribute('aria-hidden', 'true');
        const range = document.createElement('strong');
        range.setAttribute('dir', 'ltr');
        range.textContent = (d.high || '—') + ' / ' + (d.low || '—');
        row.appendChild(name);
        row.appendChild(ic);
        row.appendChild(range);
        forecastEl.appendChild(row);
      });
    }

    const messages = {
      loading: text('weather_loading'),
      error: text('weather_error'),
      unavailable: text('weather_no_result')
    };
    const message = messages[status] || '';
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.hidden = !message;
      statusEl.classList.toggle('weather-status-error', failed);
    }
    if (refreshBtn) {
      const rLabel = failed ? text('weather_retry') : text('weather_refresh_now');
      refreshBtn.setAttribute('title', rLabel);
      refreshBtn.setAttribute('aria-label', rLabel);
    }
    if (trigger) {
      const label = ready && v.condition && v.temp
        ? v.condition + ', ' + v.temp + ' — ' + text('weather_details')
        : text('weather_details');
      trigger.setAttribute('title', label);
      trigger.setAttribute('aria-label', label);
    }
  }

  function open() {
    if (!panel || isOpen || !enabled) return false;
    restoreTo = document.activeElement;
    document.dispatchEvent(new CustomEvent('gaidrid:ui-open', { detail: { source: 'weather' } }));
    isOpen = true;
    panel.hidden = false;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    try { document.dispatchEvent(new CustomEvent('gaidrid:window-open', { detail: { id: 'weatherPanel' } })); } catch (e) {}
    // Focus the close control when it is visible (desktop), otherwise the
    // first control of the bottom sheet (the grabber). Tab stays inside.
    const visibleClose = closeBtn && closeBtn.getClientRects().length ? closeBtn : null;
    (visibleClose || focusables()[0] || panel).focus();
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKeydown, true);
    return true;
  }

  function close() {
    if (!panel || !isOpen) return false;
    isOpen = false;
    panel.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onKeydown, true);
    const target = restoreTo && restoreTo.isConnected && document.contains(restoreTo)
      ? restoreTo : (trigger || $('searchInput'));
    if (target && typeof target.focus === 'function') target.focus();
    restoreTo = null;
    return true;
  }

  function onOutside(e) {
    if (!isOpen) return;
    if (panel.contains(e.target) || (trigger && trigger.contains(e.target))) return;
    close();
  }

  function onKeydown(e) {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) { e.preventDefault(); panel.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !panel.contains(active))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
      e.preventDefault(); first.focus();
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (!enabled && isOpen) close();
    if (trigger) trigger.hidden = !enabled;
  }

  if (trigger) trigger.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (refreshBtn) refreshBtn.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('gaidrid:weather-refresh'));
  });
  document.addEventListener('gaidrid:ui-open', (e) => {
    if (isOpen && (!e.detail || e.detail.source !== 'weather')) close();
  });

  if (typeof globalThis !== 'undefined') {
    globalThis.GaidridWeatherPanel = Object.freeze({
      render: render, open: open, close: close, setEnabled: setEnabled,
      isOpen: () => isOpen
    });
  }
})();
