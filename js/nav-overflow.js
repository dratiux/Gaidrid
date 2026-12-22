// js/nav-overflow.js — responsive overflow for the supporting header tools.
// Primary controls (Settings, Shortcuts) stay visible. The supporting tools are
// relocated as whole buttons into a compact menu whenever the dock cannot fit
// beside the Shortcuts button, so there is exactly one control per action and
// no second set of event handlers or badges.
(function () {
  if (typeof document === 'undefined') return;

  const $ = (id) => document.getElementById(id);
  const dock = $('navDock');
  const secondaryWrap = $('navSecondary');
  const menu = $('navOverflowMenu');
  const wrap = $('navOverflowWrap');
  const btn = $('navOverflowBtn');
  const apps = $('appsDrawerBtn');
  if (!dock || !secondaryWrap || !menu || !wrap || !btn || !apps) return;

  const items = Array.prototype.slice.call(dock.querySelectorAll('[data-nav-secondary]'));
  let compact = null;
  let open = false;
  let restoreTo = null;
  let natural = 0;
  let frame = 0;

  // Measured once while every control sits in the dock. Button widths are
  // fixed (w-9), so this stays valid when they are relocated to the menu.
  function measureNatural() {
    const gap = parseFloat(getComputedStyle(secondaryWrap).columnGap) || 0;
    const dockGap = parseFloat(getComputedStyle(dock).columnGap) || 0;
    const settings = $('settingsBtn');
    const divider = dock.querySelector('[aria-hidden="true"]');
    let width = settings ? settings.getBoundingClientRect().width : 36;
    width += divider ? divider.getBoundingClientRect().width : 1;
    width += dockGap * 2;
    items.forEach((el) => { width += el.getBoundingClientRect().width; });
    width += gap * Math.max(0, items.length - 1);
    natural = Math.ceil(width);
  }

  // Real space between the dock's start inset and the Shortcuts button,
  // derived from live geometry rather than a mobile breakpoint. Logical
  // properties keep it correct in RTL.
  function availableWidth() {
    const style = getComputedStyle(dock);
    const start = parseFloat(style.insetInlineStart) || 24;
    const dockGap = parseFloat(style.columnGap) || 0;
    const parentStyle = getComputedStyle(dock.parentElement);
    const endPad = parseFloat(parentStyle.paddingInlineEnd) || 24;
    const appsWidth = apps.getBoundingClientRect().width || 36;
    return document.documentElement.clientWidth - start - appsWidth - endPad - dockGap * 2;
  }

  function visibleItems() {
    return items.filter((el) => !el.hidden && getComputedStyle(el).display !== 'none');
  }

  function closeMenu(restore) {
    if (!open) return;
    open = false;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onKeydown, true);
    const target = restore && restoreTo && restoreTo.isConnected
      ? restoreTo : btn;
    if (target && typeof target.focus === 'function') target.focus();
    restoreTo = null;
  }

  function openMenu() {
    if (!compact || open) return;
    document.dispatchEvent(new CustomEvent('gaidrid:ui-open', { detail: { source: 'nav' } }));
    restoreTo = document.activeElement;
    open = true;
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    const first = visibleItems()[0] || btn;
    first.focus();
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKeydown, true);
  }

  function onOutside(e) {
    if (wrap.contains(e.target)) return;
    closeMenu(true);
  }

  function onKeydown(e) {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeMenu(true);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = visibleItems();
    if (!list.length) return;
    e.preventDefault();
    const index = list.indexOf(document.activeElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    list[(index + step + list.length) % list.length].focus();
  }

  function apply(next) {
    if (next === compact) return;
    compact = next;
    closeMenu(false);
    const target = compact ? menu : secondaryWrap;
    items.forEach((el) => target.appendChild(el));
    wrap.hidden = !compact;
    btn.setAttribute('aria-expanded', 'false');
  }

  // The supporting tools always live in the labelled Tools menu: this keeps
  // one control per action and makes every tool reachable without hover.
  function sync() {
    apply(true);
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; sync(); });
  }

  // Activating a tool closes the menu; the button keeps its own action handler.
  items.forEach((el) => el.addEventListener('click', () => closeMenu(false)));
  btn.addEventListener('click', () => { if (open) closeMenu(true); else openMenu(); });
  document.addEventListener('gaidrid:ui-open', (e) => {
    if (open && (!e.detail || e.detail.source !== 'nav')) closeMenu(false);
  });

  measureNatural();
  sync();
  // One observer replaces per-pixel resize listeners and also catches layout
  // changes caused by language/RTL swaps.
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    observer.observe(dock.parentElement);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', schedule, { passive: true });
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.GaidridNavOverflow = Object.freeze({
      sync: sync, open: openMenu, close: () => closeMenu(true),
      isCompact: () => !!compact, isOpen: () => open
    });
  }
})();
