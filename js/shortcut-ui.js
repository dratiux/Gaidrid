// js/shortcut-ui.js — DOM construction for shortcut cards and icon previews.
// Loaded after js/prefs.js and before js/app.js. Every node is created through
// DOM APIs: no untrusted string is ever parsed as HTML, and every attribute
// value comes from an exact allowlist or a literal text assignment.
//
// `doc` is injectable so unit tests can invoke the PRODUCTION builders with a
// minimal stub and inspect the resulting node/attribute tree. When omitted it
// falls back to the page's `document`.

const SHORTCUT_CARD_CLASS = 'group relative flex flex-col items-center p-2 rounded-xl hover:bg-gray-100/70 dark:hover:bg-white/10 transition-all cursor-grab active:cursor-grabbing border border-transparent hover:border-gray-200 dark:hover:border-white/10';
const SHORTCUT_MENU_CLASS = 'absolute top-1 end-1 z-10 opacity-0 group-hover:opacity-100 transition-all';
const SHORTCUT_MENU_BTN_CLASS = 'card-menu-btn w-6 h-6 rounded-full bg-white/95 dark:bg-[#232c38]/95 border border-gray-200/70 dark:border-white/10 shadow-md flex items-center justify-center text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white transition-all';
const SHORTCUT_MENU_DROP_CLASS = 'card-menu hidden absolute end-0 top-7 w-28 bg-white/95 dark:bg-[#232c38]/95 border border-gray-200/70 dark:border-white/10 rounded-xl shadow-float overflow-hidden py-1';
const SHORTCUT_EDIT_BTN_CLASS = 'w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors';
const SHORTCUT_DEL_BTN_CLASS = 'w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50 dark:hover:bg-white/10 transition-colors';
const SHORTCUT_LINK_CLASS = 'app-link flex flex-col items-center w-full cursor-pointer';
const SHORTCUT_TILE_CLASS = 'w-12 h-12 rounded-2xl flex items-center justify-center text-xl mb-1.5 group-hover:scale-105 transition-transform shadow-xs';
const SHORTCUT_TITLE_CLASS = 'text-xs font-medium text-gray-700 dark:text-gray-300 truncate w-full px-1 text-center';
const SHORTCUT_PREVIEW_BASE = 'w-9 h-9 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-center text-lg overflow-hidden shrink-0 ';
const SHORTCUT_ICONIFY_BASE = 'https://api.iconify.design/';
const SHORTCUT_ICON_CARD_CLASS = 'w-6 h-6 object-contain dark:invert';
const SHORTCUT_ICON_PREVIEW_CLASS = 'w-5 h-5 object-contain dark:invert';

function shortcutEl(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.setAttribute('class', className);
  return node;
}

// Re-validate any descriptor before it reaches an attribute. A view model is
// normally already validated by shortcutViewModel(), but re-checking here
// keeps shortcutIconNode() safe when called directly by tests or future code.
function shortcutIconDescriptor(app) {
  const raw = (app && typeof app === 'object') ? app.icon : app;
  if (raw && typeof raw === 'object') {
    if (raw.type === 'iconify') {
      const parsed = parseIconIdentifier('iconify:' + raw.prefix + ':' + raw.name);
      if (parsed && parsed.type === 'iconify') return parsed;
    } else if (raw.type === 'fa') {
      const parsed = parseIconIdentifier(raw.classes);
      if (parsed && parsed.type === 'fa') return parsed;
    }
  }
  return parseIconIdentifier(raw) || { type: 'fa', classes: FA_ICON_DEFAULT };
}

// Build the icon node only from validated data: an allowlisted FA class or a
// strictly validated Iconify prefix/name. No arbitrary src, style or on* attr.
function shortcutIconNode(app, doc, imgClass) {
  const renderDoc = doc || document;
  const desc = shortcutIconDescriptor(app);
  if (desc.type === 'iconify') {
    const img = shortcutEl(renderDoc, 'img', imgClass || SHORTCUT_ICON_CARD_CLASS);
    img.setAttribute('src', SHORTCUT_ICONIFY_BASE + desc.prefix + '/' + desc.name + '.svg');
    img.setAttribute('alt', '');
    return img;
  }
  return shortcutEl(renderDoc, 'i', desc.classes);
}

// Fixed chrome: contains no data from prefs. Kept separate so the card builder
// stays focused on the validated data nodes.
function appendShortcutMenu(card, doc) {
  const menuWrap = shortcutEl(doc, 'div', SHORTCUT_MENU_CLASS);
  const menuBtn = shortcutEl(doc, 'button', SHORTCUT_MENU_BTN_CLASS);
  menuBtn.setAttribute('title', 'Options');
  menuBtn.appendChild(shortcutEl(doc, 'i', 'fa-solid fa-ellipsis-vertical text-[10px]'));
  const dropdown = shortcutEl(doc, 'div', SHORTCUT_MENU_DROP_CLASS);
  const editBtn = shortcutEl(doc, 'button', SHORTCUT_EDIT_BTN_CLASS);
  editBtn.setAttribute('data-act', 'edit');
  editBtn.appendChild(shortcutEl(doc, 'i', 'fa-solid fa-pen text-[9px] text-google-blue'));
  editBtn.appendChild(doc.createTextNode('Edit'));
  const delBtn = shortcutEl(doc, 'button', SHORTCUT_DEL_BTN_CLASS);
  delBtn.setAttribute('data-act', 'del');
  delBtn.appendChild(shortcutEl(doc, 'i', 'fa-solid fa-xmark text-[10px]'));
  delBtn.appendChild(doc.createTextNode('Delete'));
  dropdown.appendChild(editBtn);
  dropdown.appendChild(delBtn);
  menuWrap.appendChild(menuBtn);
  menuWrap.appendChild(dropdown);
  card.appendChild(menuWrap);
}

// Production replacement for renderApps()'s dynamic card markup. Appends to
// `container` and returns the card so app.js can wire the existing handlers.
function appendShortcutCard(container, app, doc, index) {
  const renderDoc = doc || document;
  const vm = (typeof shortcutViewModel === 'function' ? shortcutViewModel(app) : app) || {};
  const card = shortcutEl(renderDoc, 'div', SHORTCUT_CARD_CLASS);
  card.setAttribute('draggable', 'true');
  card.setAttribute('data-index', String(index === undefined || index === null ? '' : index));
  appendShortcutMenu(card, renderDoc);

  // Dynamic data: literal text/attribute assignment and allowlisted classes.
  const link = shortcutEl(renderDoc, 'div', SHORTCUT_LINK_CLASS);
  link.setAttribute('tabindex', '0');
  link.setAttribute('role', 'link');
  link.setAttribute('title', vm.title);
  const tile = shortcutEl(renderDoc, 'div', SHORTCUT_TILE_CLASS + ' ' + vm.color);
  tile.appendChild(shortcutIconNode(vm, renderDoc));
  const titleSpan = shortcutEl(renderDoc, 'span', SHORTCUT_TITLE_CLASS);
  const marquee = shortcutEl(renderDoc, 'span', 'marq');
  marquee.textContent = vm.title;
  titleSpan.appendChild(marquee);
  link.appendChild(tile);
  link.appendChild(titleSpan);
  card.appendChild(link);

  container.appendChild(card);
  return card;
}

// Production replacement for paintIconPreview()'s innerHTML assignment.
function paintShortcutPreview(prev, icon, color, doc) {
  if (!prev) return prev;
  const renderDoc = doc || document;
  const vm = (typeof shortcutViewModel === 'function' ? shortcutViewModel({ icon: icon, color: color }) : { icon: icon, color: color });
  prev.setAttribute('class', SHORTCUT_PREVIEW_BASE + vm.color);
  const node = shortcutIconNode(vm, renderDoc, SHORTCUT_ICON_PREVIEW_CLASS);
  if (typeof prev.replaceChildren === 'function') prev.replaceChildren(node);
  else {
    while (prev.firstChild) prev.removeChild(prev.firstChild);
    prev.appendChild(node);
  }
  return prev;
}
