// js/modal-focus.js — visibility and focus lifecycle for every aria-modal dialog.
// Loaded before app.js; all dialog markup is already parsed at this point.
// Closed dialogs are inert so keyboard and assistive technology cannot reach
// them, while the existing opacity classes are kept for the visual transition.
(function () {
  const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const stack = [];
  let listening = false;

  function dialogs() {
    return Array.prototype.slice.call(
      document.querySelectorAll('[role="dialog"][aria-modal="true"]')
    );
  }

  function isFocusable(el) {
    if (!el || !el.isConnected || el.disabled) return false;
    if (el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    if (!el.getClientRects().length) return false;
    return el.matches(FOCUSABLE);
  }

  function focusables(dialog) {
    return Array.prototype.slice.call(dialog.querySelectorAll(FOCUSABLE)).filter(isFocusable);
  }

  function initialTarget(dialog) {
    const usable = (el) => isFocusable(el) && !el.matches('.window-min, .window-grabber');
    const preferred = dialog.querySelector('[data-initial-focus]');
    if (usable(preferred)) return preferred;
    return focusables(dialog).filter(usable)[0] || dialog;
  }

  function markClosed(dialog) {
    dialog.setAttribute('inert', '');
    dialog.setAttribute('aria-hidden', 'true');
    dialog.classList.add('opacity-0', 'pointer-events-none');
  }

  function markOpen(dialog) {
    dialog.removeAttribute('inert');
    dialog.removeAttribute('aria-hidden');
    dialog.classList.remove('opacity-0', 'pointer-events-none');
  }

  function captureTrigger(dialog) {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected && !dialog.contains(active)) return active;
    return document.getElementById('searchInput') || null;
  }

  function clearSilent() {
    document.querySelectorAll('.focus-silent').forEach((el) => el.classList.remove('focus-silent'));
  }

  function focus(el, silent) {
    if (!el || typeof el.focus !== 'function') return;
    if (silent) el.classList.add('focus-silent');
    el.focus();
  }

  function open(dialogId) {
    const dialog = document.getElementById(dialogId);
    if (!dialog) return false;
    if (stack.some((e) => e.id === dialogId)) {
      raise(dialogId);
      markOpen(dialog);
      focus(initialTarget(dialog), true);
      try { document.dispatchEvent(new CustomEvent('gaidrid:window-open', { detail: { id: dialogId } })); } catch (e) {}
      return true;
    }
    const trigger = captureTrigger(dialog);
    const parent = stack[stack.length - 1];
    if (parent) parent.lastFocus = trigger && parent.dialog.contains(trigger) ? trigger : initialTarget(parent.dialog);
    markOpen(dialog);
    // Windows stay open together: the parent is not made inert.
    try { if (dialog.style) dialog.style.zIndex = String(50 + stack.length); } catch (e) {}
    stack.push({ id: dialogId, dialog: dialog, trigger: trigger, parent: parent, lastFocus: null });
    focus(initialTarget(dialog), true);
    try { document.dispatchEvent(new CustomEvent('gaidrid:window-open', { detail: { id: dialogId } })); } catch (e) {}
    return true;
  }

  function close(dialogId) {
    const idx = stack.findIndex((e) => e.id === dialogId);
    if (idx < 0) {
      const dialog = document.getElementById(dialogId);
      if (dialog) markClosed(dialog);
      return false;
    }
    const entry = stack.splice(idx, 1)[0];
    markClosed(entry.dialog);
    try { document.dispatchEvent(new CustomEvent('gaidrid:window-close', { detail: { id: dialogId } })); } catch (e) {}
    const parent = stack[stack.length - 1];
    if (parent) {
      focus(parent.lastFocus || initialTarget(parent.dialog));
    } else {
      const fallback = document.getElementById('searchInput');
      const target = entry.trigger && entry.trigger.isConnected && isFocusable(entry.trigger)
        ? entry.trigger : fallback;
      focus(target);
    }
    return true;
  }

  function raise(dialogId) {
    const idx = stack.findIndex((e) => e.id === dialogId);
    if (idx < 0) return false;
    const entry = stack.splice(idx, 1)[0];
    stack.push(entry);
    return true;
  }

  function closeTop() {
    const top = stack[stack.length - 1];
    return top ? close(top.id) : false;
  }

  function onKeydown(e) {
    clearSilent();
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key !== 'Tab') return;
    const items = focusables(top.dialog);
    if (!items.length) {
      e.preventDefault();
      focus(top.dialog);
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !top.dialog.contains(active))) {
      e.preventDefault();
      focus(last);
    } else if (!e.shiftKey && (active === last || !top.dialog.contains(active))) {
      e.preventDefault();
      focus(first);
    }
  }

  function init() {
    if (listening) return;
    listening = true;
    dialogs().forEach(markClosed);
    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('pointerdown', clearSilent, true);
  }

  init();
  globalThis.GaidridModals = Object.freeze({
    open: open,
    close: close,
    closeTop: closeTop,
    raise: raise,
    focusables: focusables,
    initialTarget: initialTarget,
    focusInitial: (id, silent) => {
      const dialog = document.getElementById(id);
      if (dialog) focus(initialTarget(dialog), silent !== false);
    },
    isOpen: (id) => stack.some((e) => e.id === id),
    depth: () => stack.length
  });
})();
