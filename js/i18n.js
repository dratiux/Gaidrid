// Gaidrid i18n — English + Arabic UI strings. t() falls back to English.
// Static HTML uses data-i18n / data-i18n-ph / data-i18n-title / data-i18n-aria.
// Numbers stay Latin in both languages (consistent tabular clock/scores).
const I18N = {
en: {
  nav_settings: 'Settings', nav_sports: 'Sports scores', nav_news: 'News / RSS',
  nav_pomo: 'Focus timer', nav_notes: 'Quick notes', nav_tasks: 'Tasks',
  nav_more: 'More',
  search_submit: 'Search', search_ph_short: 'Search or enter URL',
  search_ph: 'Search {engine} or type a URL', search_ph_news: 'Search {engine} News...',
  search_ph_maps: 'Search {engine} Maps...', search_ph_images: 'Search {engine} Images...',
  search_ph_videos: 'Search {engine} Videos...',
  reel_engine_title: 'Scroll or Drag up/down to change search engine',
  reel_mode_title: 'Scroll or Drag up/down to change mode',
  news_all: 'All',
  greet_morning: 'Good Morning', greet_afternoon: 'Good Afternoon', greet_evening: 'Good Evening',
  top_sites: 'Frequently visited', top_sites_enable: 'Enable frequently visited',
  fav_chip_today: 'Today', fav_chip_tomorrow: 'Tomorrow',
  weather_refresh: 'Click to refresh weather', about_title: 'About Gaidrid',
  weather_details: 'Weather details', weather_close: 'Close weather details',
  weather_refresh_now: 'Refresh weather', weather_feels_like: 'Feels like',
  weather_humidity: 'Humidity', weather_high: 'High', weather_low: 'Low',
  weather_wind: 'Wind', weather_precip: 'Precipitation',
  weather_loading: 'Loading weather…', weather_error: "Couldn't load weather",
  weather_no_result: 'City not found.', weather_retry: 'Retry',
  sett_title: 'Gaidrid Settings', sec_general: 'General',
  sett_tab_general: 'General', sett_tab_appearance: 'Appearance', sett_tab_home: 'Home',
  sett_tab_widgets: 'Widgets', sett_tab_data: 'Data',
  your_name: 'Your name', your_name_ph: 'Your name (optional)',
  lang_title: 'Language', lang_desc: 'Interface language', lang_auto: 'Auto',
  freq_title: 'Frequently visited', freq_desc: 'Show most-visited sites under search',
  appear_title: 'Appearance', appear_desc: 'Light, dark, or follow system',
  theme_light: 'Light', theme_dark: 'Dark', theme_auto: 'Auto',
  bg_title: 'Background watermark', bg_desc: 'Engine mark behind the page, or a tinted backdrop',
  bg_auto: 'Auto', bg_mark: 'Engine', bg_plain: 'Plain color', bg_dots: 'Dots', bg_grid: 'Grid', bg_rays: 'Rays',
  bg_wm: 'Show watermark', bg_wm_desc: 'Fade the engine mark in and out',
  accent_title: 'Accent color', accent_desc: 'Links, toggles and highlights',
  accent_blue: 'Blue accent', accent_teal: 'Teal accent', accent_green: 'Green accent', accent_purple: 'Purple accent',
  accent_pink: 'Pink accent', accent_orange: 'Orange accent', accent_red: 'Red accent', accent_navy: 'Navy accent',
  night_title: 'Night schedule', night_desc: 'Force dark within a time window (Auto mode)',
  night_until: 'until', tp_starts: 'Starts', tp_ends: 'Ends',
  sec_home: 'Home', home_sections: 'Home sections',
  sec_clock: 'Clock Customization',
  clock_24: '24-Hour Time Format', clock_24_desc: '05:38 instead of 05:38 AM',
  day_am: 'AM', day_pm: 'PM',
  clock_sec: 'Show Seconds', clock_sec_desc: 'Display live ticking seconds (05:38:12)',
  clock_date: 'Show Date', clock_date_desc: 'Display day and month beneath clock',
  clock_greet: 'Greeting', clock_greet_desc: 'Display contextual greeting ("Good Morning")',
  quote_show: 'Daily quote', quote_show_desc: 'Show the quote under the clock',
  clock_show: 'Clock block', clock_show_desc: 'Show clock, greeting and date',
  topsites_show: 'Top sites block', topsites_show_desc: 'Show frequently visited row',
  move_up: 'Move up', move_down: 'Move down', hide_section: 'Hide', show_section: 'Show',
  hs_search: 'Search bar',
  tpl_title: 'Workspace template', tpl_desc: 'One tap preset for everything below',
  tpl_focus: 'Focus', tpl_full: 'Full', tpl_minimal: 'Minimal', tpl_choose: 'Template',
  sec_weather: 'Weather Preferences',
  weather_widget: 'Show Weather Widget', weather_widget_desc: 'Display weather info in bottom footer',
  weather_geo: 'Use current location', weather_geo_desc: 'Use browser geolocation instead of city',
  weather_city: 'City', weather_city_ph: 'e.g. Cairo, Alexandria, London',
  city_desc: 'Set custom location or leave blank for default',
  weather_unit: 'Temperature Scale', weather_unit_desc: 'Celsius (°C) or Fahrenheit (°F)',
  weather_cond: 'Show Weather Status', weather_cond_desc: 'Display status text (e.g. "Sunny")',
  weather_no_city: 'City Not Found,', weather_cur_loc: 'Current location •',
  sec_sports: 'Sports', def_league: 'Default league',
  sports_auto: 'Auto-refresh scores', sports_auto_desc: 'Update live scores every minute while open',
  sports_finished: 'Show finished matches', sports_finished_desc: 'Hide finished results to focus on live and upcoming',
  sports_fav_hint: 'Tap the star on any team to keep favorites here',
  sec_news: 'News / RSS', news_feeds: 'News feeds', news_none: 'No feeds yet', feed_remove: 'Remove feed',
  news_title: 'News', voice_title: 'Voice search',
  news_add_ph: 'https://example.com/feed.xml', news_add: 'Add',
  news_err_url: 'Enter a valid http(s) feed URL', news_err_read: "Couldn't read a valid feed at this URL",
  news_err_perm: 'Allow site access first, then try again',
  news_reset: 'Reset to defaults',
  news_hint: 'Feeds are read directly in the News window (one-time site access)',
  news_auto: 'Auto-refresh news', news_auto_desc: 'Update the feed every minute while open',
  sec_backup: 'Backup', backup_title: 'Backup settings', backup_desc: 'Export or import a JSON backup',
  backup_export: 'Export', backup_import: 'Import',
  backup_done: 'Backup exported', backup_fail: 'Export failed',
  sync_quota_msg: "Some settings couldn't sync: the sync storage item is over its size limit. Your data is still saved on this device.",
  sync_dismiss: 'Dismiss sync message',
  backup_imported: 'Backup imported from ', backup_invalid: 'Invalid backup file',
  notes_title: 'Quick notes', notes_ph: 'Jot something down...', notes_saved: 'Saved automatically', notes_saving: 'Saving...',
  notes_copy: 'Copy', notes_copied: 'Copied', notes_words: '{w} words · {c} chars',
  weather_forecast: 'Next 3 days',
  ob_tag: 'One Tab. Everything.',
  ob_1: 'Press <b>/</b> anywhere to search',
  ob_2: 'Scroll the reels beside search to swap engine and mode',
  ob_3: 'Make it yours in settings',
  ob_4: 'Press Ctrl K to open the command palette',
  pal_hint_open: 'Open command palette',
  fr_add_shortcuts: 'Add shortcuts', fr_show_top: 'Show frequently visited',
  fr_save_tabs: 'Save these tabs', fr_saved_tabs: 'Saved tabs',
  ob_go: 'Get started', ob_welcome: 'Welcome to Gaidrid',
  add_shortcut: 'Add shortcut', add_app_dialog: 'Add shortcut', edit_shortcut: 'Edit shortcut', save: 'Save',
  app_title_ph: 'e.g. GitHub', app_url_ph: 'https://github.com',
  app_title_required: 'Enter a title', app_url_invalid: 'Enter a valid http(s) URL',
  app_title_l: 'Title', app_url_l: 'URL', app_icon_l: 'Icon', app_color_l: 'Color',
  app_icon_ph: 'Search icons, e.g. github', app_color: 'Tile color',
  drawer_hint: 'Drag and drop items to reorder',
  voice_hint: 'Try saying: "Weather today" or "Google maps"',
  voice_listening: 'Listening...', voice_try: "Try saying 'Google News'",
  news_search_ph: 'Search stories', news_mark_read: 'Mark all read',  news_empty_feeds: 'No feeds yet — add one in settings',
  news_loading: 'Loading feeds',
  news_empty: 'No stories', news_nomatch: 'No stories match',
  news_reading: 'Loading article…', news_load_fail: "Couldn't load this article in reading mode.",
  news_open_tab_hint: 'Use "Open in new tab" to read it on the source site.',
  news_min_read: 'min read', news_open_tab: 'Open in new tab',
  news_back: 'Back to news list', news_retry: 'Retry',
  news_failed: "Couldn't load feeds: ", news_failed_one: "Couldn't load: ",
  sports_load_fail: 'Could not load {what} — check connection',
  news_enable_title: 'Allow site access to load RSS feeds from the web',
  news_enable_btn: 'Enable news access', news_close: 'Close', news_refresh: 'Refresh feeds',
  news_font_dec: 'Smaller text', news_font_inc: 'Larger text',
  news_prev_art: 'Previous article', news_next_art: 'Next article',
  sports_title: 'Sports', sports_favs: 'Favorite Teams',
  sports_matches: 'Matches', sports_table: 'Table',
  sports_today: 'Today', sports_yesterday: 'Yesterday', sports_tomorrow: 'Tomorrow',
  sports_refresh: 'Refresh scores', sports_prev: 'Previous day', sports_next: 'Next day',
  sports_no_matches: 'No {league} matches on this day', sports_no_upcoming: 'No upcoming {league} matches',
  sports_no_table: 'No standings for {league} yet', sports_try_refresh: 'Use the refresh button to try again',
  sports_check_espn: 'Check on ESPN.com', sports_data_by: 'Data by ESPN',
  week_label: 'Week {n}',
  sports_couldnt: "Couldn't refresh",
  sports_fav_empty: 'No starred teams yet', sports_fav_empty_hint: 'Tap the star on any team to keep it here',
  sports_browse: 'Browse matches', sports_fav_team: 'Favorite team',
  fav_toggle: 'Favorite {team}', fav_remove: 'Remove {team} from favorites',
  task_toggle: 'Toggle task', task_delete: 'Delete task',
  pomo_title: 'Focus timer', pomo_focus: 'Focus', pomo_break: 'Break',
  pomo_start: 'Start', pomo_pause: 'Pause', pomo_resume: 'Resume', pomo_skip: 'Skip break', pomo_reset: 'Reset timer',
  pomo_focus_done: 'Focus done — take a break', pomo_break_done: 'Break over — back to focus',
  pomo_notify: 'Notify when finished', pomo_notify_desc: 'System notification (asks permission)',
  pomo_task: 'Task', pomo_none: 'None', pomo_today: 'Today', pomo_week: 'Week', pomo_streak: 'Streak',
  tasks_title: 'Tasks', tasks_ph: 'New task…', tasks_add: 'Add',
  tasks_empty: 'No tasks yet — add one above', tasks_clear: 'Clear completed',
  pal_dialog: 'Command palette',
  pal_perm_title: 'Tabs & bookmarks in palette', pal_perm_desc: 'Lets Ctrl+K search open tabs and bookmarks (asks permission)',
  pal_ph: 'Type a command, or search…', pal_hint: 'Tabs · Bookmarks · Actions · Enter searches',
  pal_actions: 'Actions', pal_tabs: 'Tabs', pal_bookmarks: 'Bookmarks', pal_history: 'History',
  pal_search_for: 'Search {engine} for "{q}"',
  pal_gr_quick: 'Quick', pal_gr_content: 'Content', pal_gr_open: 'Open', pal_gr_search: 'Search',
  pal_sub_settings: 'Appearance, layout, engines, privacy',
  pal_sub_theme: 'Light / Dark / Auto',
  pal_sub_sports: 'Scores, tables, fixtures',
  pal_sub_news: 'Your RSS feeds',
  pal_sub_side: 'Split view on wide screens',
  pal_sub_pomo: 'Focus timer + streak',
  pal_act_settings: 'Open Settings', pal_act_sports: 'Open Sports', pal_act_news: 'Open News',
  pal_act_pomo: 'Open Focus timer', pal_act_notes: 'Open Notes', pal_act_tasks: 'Open Tasks',
  pal_act_side: 'Open side panel', pal_act_theme: 'Cycle theme (Light/Dark/Auto)',
  pal_act_lang: 'Switch language (EN / AR)', pal_act_accent: 'Next accent color',
  pal_gr_workspaces: 'Workspaces', pal_sub_ws_open: 'Restore {n} tabs',
  pal_no_results: 'No matches — Enter searches the web',
  sugg_search_for: ' - Search ', calc_hint: '',
  sugg_grp_quick: 'Quick actions', sugg_grp_history: 'History', sugg_grp_suggest: 'Suggestions',
  sugg_perm_denied: 'Live suggestions are off because site access was declined. Search still works.',
  sugg_fb_1: 'weather today near me', sugg_fb_2: 'latest tech news',
  sugg_fb_3: 'best developer tools', sugg_fb_4: 'github trending repositories',
  sugg_fb_5: 'how to stay productive', sugg_fb_6: 'top chrome extensions',
  // Reserved keys for the approved product expansion (features land in later phases).
  nav_tabs: 'Tab manager', nav_profiles: 'Dashboard profiles',
  pal_tabs_perm_title: 'Open tabs in Command Center', pal_tabs_perm_desc: 'Lets Ctrl+K search open tabs (asks permission)',
  pal_bookmarks_perm_title: 'Bookmarks in Command Center', pal_bookmarks_perm_desc: 'Lets Ctrl+K search bookmarks (asks permission)',
  tm_title: 'Tab manager', tm_search_ph: 'Search open tabs by title or URL', tm_empty: 'No open tabs to show',
  tm_perm_denied: 'Allow the Tabs permission to see open tabs here', tm_refresh: 'Refresh tabs', tm_all: 'All tabs',
  tm_selected: '{n} selected', tm_domain: 'Grouped by domain', tm_duplicate: 'Duplicate', tm_possible: 'Possible match',
  tm_active: 'Active', tm_select_all: 'Select all', tm_clear: 'Clear selection',
  tm_save_ws: 'Save to Workspace', tm_save_close: 'Save & Close Tabs', tm_close: 'Close Selected',
  tm_save_done: 'Saved {n} tab(s) to "{name}"', tm_save_close_confirm: 'Save {n} tab(s) to "{name}" and then close them? The tabs will be closed.',
  tm_close_confirm: 'Close {n} selected tab(s)? This cannot be undone.', tm_closed_done: 'Closed {n} tab(s)',
  tm_no_ws: 'Create a Tab Workspace first', tm_showing: 'Showing {n} of {m}', tm_saved_none: 'No valid web tabs were saved',
  tm_loading: 'Loading tabs…', tm_error: 'Tabs could not be read. Try refreshing.',
  tm_no_match: 'No tabs match your search', tm_untitled: 'Untitled tab',
  tm_select_first: 'Select a tab first', tm_go_settings: 'Allow in Settings',
  pal_act_tabs: 'Open Tab manager', pal_sub_tabs: 'Inspect and organize open tabs',
  pr_title: 'Dashboard profiles', pr_active: 'Active profile', pr_builtin: 'Built-in', pr_custom: 'Custom',
  pr_use_mine: 'Use my layout', pr_update: 'Update this profile from current layout', pr_save_as: 'Save current layout as a new profile',
  pr_reset: 'Reset profile', pr_personal: 'Personal', pr_work: 'Work', pr_study: 'Study', pr_developer: 'Developer', pr_minimal: 'Minimal',
  ob_welcome_title: 'Your personal browser workspace', ob_welcome_body: 'Search, organize and build — right from your new tab.',
  ob_prefs_title: 'Make it yours', ob_prefs_body: 'Set a few essentials now, or change everything later in Settings.',
  ob_features_title: 'One workspace, three pillars', ob_features_body: 'Personal workspace, developer workspace, and a unified command center.',
  ob_perms_title: 'Optional permissions', ob_perms_body: 'Only enable what you use. Nothing is requested here without your action.',
  ob_done_title: 'Ready', ob_done_body: 'Press Ctrl+K anytime to search and act.',
  ob_skip: 'Skip', ob_next: 'Continue', ob_back: 'Back', ob_open_settings: 'Open Settings', ob_enter: 'Enter workspace',
  ob_f_dash: 'Dashboard', ob_f_bookmarks: 'Bookmarks & workspaces', ob_f_palette: 'Command Center',
  ob_f_dash_desc: 'A calm summary of today', ob_f_bookmarks_desc: 'Save links and groups of tabs',
  ob_f_palette_desc: 'Keyboard-first navigation', ob_replay: 'Replay onboarding',
  ar_digits: '0123456789',
  crafted_by: 'CREATED WITH CARE BY DRATIUX',
  doc_title: 'New tab', version_label: 'Version',
  updated_stamp: 'Updated ',
  drawer_title: 'Shortcuts',
  cancel: 'Cancel',
  ok: 'OK', close: 'Close',
  clear_search: 'Clear search',
  close_drawer: 'Close shortcuts drawer', close_add_shortcut: 'Close add shortcut',
  close_voice: 'Close voice search', close_prompt: 'Close input dialog',
  close_settings: 'Close settings', close_notes: 'Close notes',
  close_sports: 'Close sports scores', close_focus: 'Close focus timer',
  close_tasks: 'Close tasks', close_about: 'Close About',
  about_license: 'MIT License', about_notice: 'Third-party notices', about_privacy: 'Privacy policy',
  delete: 'Delete', prompt_default: 'Edit',
  ctx_menu_label: 'Context menu', ctx_add_shortcut: 'Add shortcut', ctx_new_note: 'New note',
  ctx_start_focus: 'Start focus timer', ctx_change_theme: 'Change theme', ctx_paste_search: 'Paste and search',
  ctx_settings: 'Settings', ctx_window: 'Window', ctx_minimize: 'Minimise', ctx_recentre: 'Recentre',
  ctx_close_window: 'Close', ctx_open: 'Open', ctx_edit: 'Edit', ctx_change_colour: 'Change colour',
  ctx_open_new_tab: 'Open in new tab', ctx_toggle_done: 'Toggle done', ctx_mark_read: 'Mark read',
  ctx_mark_unread: 'Mark unread', ctx_copy_link: 'Copy link', ctx_close_tab: 'Close tab',
  ctx_close_others: 'Close others', ctx_copy_url: 'Copy URL',
  ctx_cut: 'Cut', ctx_copy: 'Copy', ctx_paste: 'Paste', ctx_paste_plain: 'Paste as plain text',
  ctx_select_all: 'Select all', ctx_search_selection: 'Search selection', ctx_refresh_weather: 'Refresh weather',
  ctx_paste_blocked: 'Paste (clipboard permission needed)', ctx_paste_plain_blocked: 'Paste as plain text (clipboard permission needed)', ctx_minimized: 'minimised',
  ctx_open_weather: 'Open weather', ctx_hide_weather: 'Hide weather',
  ctx_save_into_workspace: 'Save current tabs into this workspace', ctx_copy_all_links: 'Copy all links',
  ctx_delete_workspace_confirm: 'Delete this workspace?',
  ctx_delete_shortcut_confirm: 'Delete this shortcut?', ctx_delete_task_confirm: 'Delete this task?',
  ctx_close_others_confirm: 'Close every other tab? This cannot be undone.',
  cf_danger_title: 'Are you sure?', cf_danger_ok: 'Delete',
  bkm_title: 'Bookmarks', bkm_all: 'All bookmarks', bkm_empty: 'No bookmarks here yet',
  bkm_enable: 'Enable bookmarks',
  bkm_sett_title: 'Bookmarks', bkm_sett_desc: 'Show your saved bookmarks under top sites',
  bkm_act_open: 'Open in new tab', bkm_act_rename: 'Rename bookmark', bkm_act_delete: 'Remove bookmark',
  bkm_rename: 'Rename "{name}"', bkm_rename_ph: 'New name',
  bkm_del_confirm: 'Remove "{name}" from your bookmarks? This cannot be undone.',
  ws_title: 'Tab workspaces', ws_save: 'Save current tabs', ws_empty: 'No workspaces yet',
  ws_enable: 'Enable tab workspaces',
  ws_sett_title: 'Tab workspaces', ws_sett_desc: 'Save and restore groups of tabs (local only)',
  ws_save_ph: 'Workspace name', ws_name_required: 'Give the workspace a name first',
  ws_saved_empty: 'Nothing to save — only regular web pages are captured.',
  ws_saved: 'Saved "{name}"',
  ws_restore: 'Restore', ws_restore_confirm: 'Open all tabs from "{name}"?',
  ws_restore_done: 'Restored "{name}"', ws_restore_skipped: 'Restored "{name}" ({m} skipped)',
  ws_restore_none: 'Nothing reusable in "{name}" — all links were invalid.',
  ws_del_confirm: 'Delete workspace "{name}"? This only removes the local copy.',
  ws_rename: 'Rename workspace',
  dash_title: 'Today', dash_sett_title: 'Daily dashboard', dash_sett_desc: 'A summary of today, from data already on this device',
  dash_focus: 'Focus', dash_tasks: 'Tasks', dash_news: 'News read', dash_workspaces: 'Workspaces',
  dash_tasks_left: '{n} tasks left', dash_tasks_done: '{n} done',
},
ar: {
  nav_settings: 'الإعدادات', nav_sports: 'الرياضة', nav_news: 'الأخبار',
  nav_pomo: 'مؤقت التركيز', nav_notes: 'ملاحظات سريعة', nav_tasks: 'المهام',
  nav_more: 'المزيد',
  search_submit: 'بحث', search_ph_short: 'ابحث أو اكتب رابطاً',
  search_ph: 'ابحث في {engine} أو اكتب رابطاً', search_ph_news: 'ابحث في أخبار {engine}...',
  search_ph_maps: 'ابحث في خرائط {engine}...', search_ph_images: 'ابحث في صور {engine}...',
  search_ph_videos: 'ابحث في فيديو {engine}...',
  reel_engine_title: 'مرر أو اسحب لتغيير محرك البحث',
  reel_mode_title: 'مرر أو اسحب لتغيير نوع البحث',
  news_all: 'الكل',
  greet_morning: 'صباح الخير', greet_afternoon: 'مساء الخير', greet_evening: 'مساء الخير',
  top_sites: 'الأكثر زيارة', top_sites_enable: 'تفعيل الأكثر زيارة',
  fav_chip_today: 'اليوم', fav_chip_tomorrow: 'غداً',
  weather_refresh: 'اضغط لتحديث الطقس', about_title: 'حول Gaidrid',
  weather_details: 'تفاصيل الطقس', weather_close: 'إغلاق تفاصيل الطقس',
  weather_refresh_now: 'تحديث الطقس', weather_feels_like: 'يبدو كـ',
  weather_humidity: 'الرطوبة', weather_high: 'العظمى', weather_low: 'الصغرى',
  weather_wind: 'الرياح', weather_precip: 'هطول الأمطار',
  weather_loading: 'جارٍ تحميل الطقس…', weather_error: 'تعذّر تحميل الطقس',
  weather_no_result: 'المدينة غير موجودة.', weather_retry: 'إعادة المحاولة',
  sett_title: 'إعدادات Gaidrid', sec_general: 'عام',
  sett_tab_general: 'عام', sett_tab_appearance: 'المظهر', sett_tab_home: 'الرئيسية',
  sett_tab_widgets: 'الأدوات', sett_tab_data: 'البيانات',
  your_name: 'اسمك', your_name_ph: 'اسمك (اختياري)',
  lang_title: 'اللغة', lang_desc: 'لغة الواجهة', lang_auto: 'تلقائي',
  freq_title: 'الأكثر زيارة', freq_desc: 'إظهار المواقع الأكثر زيارة تحت البحث',
  appear_title: 'المظهر', appear_desc: 'فاتح أو داكن أو حسب النظام',
  theme_light: 'فاتح', theme_dark: 'داكن', theme_auto: 'تلقائي',
  bg_title: 'خلفية الصفحة', bg_desc: 'علامة المحرك خلف الصفحة، أو خلفية ملوّنة',
  bg_auto: 'تلقائي', bg_mark: 'المحرك', bg_plain: 'لون بسيط', bg_dots: 'نقاط', bg_grid: 'شبكة', bg_rays: 'أشعة',
  bg_wm: 'إظهار العلامة المائية', bg_wm_desc: 'إظهار علامة المحرك وتلاشيها',
  accent_title: 'لون التمييز', accent_desc: 'الروابط والمفاتيح والإبرازات',
  accent_blue: 'تمييز أزرق', accent_teal: 'تمييز فيروزي', accent_green: 'تمييز أخضر', accent_purple: 'تمييز بنفسجي',
  accent_pink: 'تمييز وردي', accent_orange: 'تمييز برتقالي', accent_red: 'تمييز أحمر', accent_navy: 'تمييز كحلي',
  night_title: 'الوضع الليلي', night_desc: 'فرض الداكن في وقت محدد (الوضع التلقائي)',
  night_until: 'حتى', tp_starts: 'البداية', tp_ends: 'النهاية',
  sec_home: 'الرئيسية', home_sections: 'أقسام الصفحة',
  sec_clock: 'تخصيص الساعة',
  clock_24: 'تنسيق 24 ساعة', clock_24_desc: '05:38 بدل 05:38 AM',
  day_am: 'صباحاً', day_pm: 'مساءً',
  clock_sec: 'إظهار الثواني', clock_sec_desc: 'عرض الثواني الحية (05:38:12)',
  clock_date: 'إظهار التاريخ', clock_date_desc: 'عرض اليوم والشهر تحت الساعة',
  clock_greet: 'التحية', clock_greet_desc: 'عرض تحية حسب الوقت ("صباح الخير")',
  quote_show: 'مقولة اليوم', quote_show_desc: 'إظهار المقولة تحت الساعة',
  clock_show: 'كتلة الساعة', clock_show_desc: 'إظهار الساعة والتحية والتاريخ',
  topsites_show: 'كتلة الأكثر زيارة', topsites_show_desc: 'إظهار صف الأكثر زيارة',
  move_up: 'تحريك لأعلى', move_down: 'تحريك لأسفل', hide_section: 'إخفاء', show_section: 'إظهار',
  hs_search: 'شريط البحث',
  tpl_title: 'قالب مساحة العمل', tpl_desc: 'ضغطة واحدة تضبط كل ما يلي',
  tpl_focus: 'تركيز', tpl_full: 'كامل', tpl_minimal: 'بسيط', tpl_choose: 'قالب',
  sec_weather: 'تفضيلات الطقس',
  weather_widget: 'إظهار الطقس', weather_widget_desc: 'عرض معلومات الطقس بالأسفل',
  weather_geo: 'استخدام موقعي', weather_geo_desc: 'استخدام موقع المتصفح بدل المدينة',
  weather_city: 'المدينة', weather_city_ph: 'مثال: القاهرة، الإسكندرية، لندن',
  city_desc: 'حدد موقعاً مخصصاً أو اتركه فارغاً للافتراضي',
  weather_unit: 'وحدة الحرارة', weather_unit_desc: 'سيليزي (°C) أو فهرنهايت (°F)',
  weather_cond: 'إظهار الحالة', weather_cond_desc: 'عرض نص الحالة (مثال: "مشمس")',
  weather_no_city: 'المدينة غير موجودة،', weather_cur_loc: 'الموقع الحالي •',
  sec_sports: 'الرياضة', def_league: 'الدوري الافتراضي',
  sports_auto: 'تحديث النتائج', sports_auto_desc: 'تحديث النتائج الحية كل دقيقة أثناء الفتح',
  sports_finished: 'إظهار المباريات المنتهية', sports_finished_desc: 'إخفاء النتائج النهائية للتركيز على الحي والقادم',
  sports_fav_hint: 'اضغط النجمة على أي فريق لحفظه في المفضلة',
  sec_news: 'الأخبار', news_feeds: 'مصادر الأخبار', news_none: 'لا فيدات بعد', feed_remove: 'إزالة المصدر',
  news_title: 'الأخبار', voice_title: 'البحث الصوتي',
  news_add_ph: 'https://example.com/feed.xml', news_add: 'إضافة',
  news_err_url: 'أدخل رابط فيد صحيح يبدأ بـ http', news_err_read: 'تعذر قراءة فيد صحيح من هذا الرابط',
  news_err_perm: 'اسمح بالوصول للمواقع أولاً ثم حاول مجدداً',
  news_reset: 'استعادة الافتراضي',
  news_hint: 'تُقرأ الفيدات داخل نافذة الأخبار مباشرة (إذن لمرة واحدة)',
  news_auto: 'تحديث الأخبار', news_auto_desc: 'تحديث الفيد كل دقيقة أثناء الفتح',
  sec_backup: 'النسخ الاحتياطي', backup_title: 'إعدادات النسخ', backup_desc: 'تصدير أو استيراد نسخة JSON',
  backup_export: 'تصدير', backup_import: 'استيراد',
  backup_done: 'تم تصدير النسخة', backup_fail: 'فشل التصدير',
  sync_quota_msg: 'تعذّرت مزامنة بعض الإعدادات: حجم عنصر المزامنة أكبر من الحد المسموح. بياناتك ما زالت محفوظة على هذا الجهاز.',
  sync_dismiss: 'إغلاق رسالة المزامنة',
  backup_imported: 'تم الاستيراد من ', backup_invalid: 'ملف نسخة غير صالح',
  notes_title: 'ملاحظات سريعة', notes_ph: 'اكتب شيئاً...', notes_saved: 'يُحفظ تلقائياً', notes_saving: 'جارٍ الحفظ...',
  notes_copy: 'نسخ', notes_copied: 'تم النسخ', notes_words: '{w} كلمة · {c} حرف',
  weather_forecast: 'الأيام الثلاثة القادمة',
  ob_tag: 'تبويب واحد. كل شيء.',
  ob_1: 'اضغط <b>/</b> في أي مكان للبحث',
  ob_2: 'مرر البكرات بجانب البحث لتبديل المحرك والنوع',
  ob_3: 'خصص كل شيء من الإعدادات',
  ob_4: 'اضغط Ctrl K لفتح لوحة الأوامر',
  pal_hint_open: 'فتح لوحة الأوامر',
  fr_add_shortcuts: 'إضافة اختصارات', fr_show_top: 'إظهار الأكثر زيارة',
  fr_save_tabs: 'حفظ هذه التبويبات', fr_saved_tabs: 'تبويبات محفوظة',
  ob_go: 'ابدأ', ob_welcome: 'مرحباً بك في Gaidrid',
  add_shortcut: 'إضافة اختصار', add_app_dialog: 'إضافة اختصار', edit_shortcut: 'تعديل اختصار', save: 'حفظ',
  app_title_ph: 'مثال: GitHub', app_url_ph: 'https://github.com',
  app_title_required: 'أدخل عنواناً', app_url_invalid: 'أدخل رابط http(s) صالحاً',
  app_title_l: 'العنوان', app_url_l: 'الرابط', app_icon_l: 'الأيقونة', app_color_l: 'اللون',
  app_icon_ph: 'ابحث عن أيقونة، مثال: github', app_color: 'لون البلاطة',
  drawer_hint: 'اسحب وأفلت لإعادة الترتيب',
  voice_hint: 'جرب قول: "الطقس اليوم" أو "خرائط جوجل"',
  voice_listening: 'أستمع...', voice_try: "جرب قول: 'أخبار جوجل'",
  news_search_ph: 'ابحث في الأخبار', news_mark_read: 'تعليم الكل كمقروء',
  news_empty_feeds: 'لا فيدات بعد — أضف واحداً من الإعدادات',
  news_loading: 'جارٍ تحميل الفيدات',
  news_empty: 'لا أخبار', news_nomatch: 'لا نتائج مطابقة',
  news_reading: 'جارٍ تحميل المقال...', news_load_fail: 'تعذر تحميل المقال في وضع القراءة.',
  news_open_tab_hint: 'استخدم "فتح في تبويب" للقراءة على الموقع الأصلي.',
  news_min_read: 'دقائق قراءة', news_open_tab: 'فتح في تبويب',
  news_back: 'عودة لقائمة الأخبار', news_retry: 'إعادة المحاولة',
  news_failed: 'تعذر تحميل الفيدات: ', news_failed_one: 'تعذر التحميل: ',
  sports_load_fail: 'تعذر تحميل {what} — تحقق من الاتصال',
  news_enable_title: 'اسمح بالوصول للمواقع لتحميل الفيدات من الويب',
  news_enable_btn: 'تفعيل الأخبار', news_close: 'إغلاق', news_refresh: 'تحديث الفيدات',
  news_font_dec: 'تصغير الخط', news_font_inc: 'تكبير الخط',
  news_prev_art: 'المقال السابق', news_next_art: 'المقال التالي',
  sports_title: 'الرياضة', sports_favs: 'الفرق المفضلة',
  sports_matches: 'المباريات', sports_table: 'الترتيب',
  sports_today: 'اليوم', sports_yesterday: 'أمس', sports_tomorrow: 'غداً',
  sports_refresh: 'تحديث النتائج', sports_prev: 'اليوم السابق', sports_next: 'اليوم التالي',
  sports_no_matches: 'لا مباريات {league} في هذا اليوم', sports_no_upcoming: 'لا مباريات {league} قادمة',
  sports_no_table: 'لا ترتيب {league} بعد', sports_try_refresh: 'استخدم زر التحديث للمحاولة مجدداً',
  sports_check_espn: 'تابع على ESPN.com', sports_data_by: 'البيانات من ESPN',
  week_label: 'الأسبوع {n}',
  sports_couldnt: 'تعذر التحديث',
  sports_fav_empty: 'لا فرق مفضلة بعد', sports_fav_empty_hint: 'اضغط النجمة على أي فريق لحفظه هنا',
  sports_browse: 'تصفح المباريات', sports_fav_team: 'فريق مفضل',
  fav_toggle: 'مفضّل {team}', fav_remove: 'إزالة {team} من المفضلة',
  task_toggle: 'مفتاح المهمة', task_delete: 'حذف المهمة',
  pomo_title: 'مؤقت التركيز', pomo_focus: 'تركيز', pomo_break: 'راحة',
  pomo_start: 'ابدأ', pomo_pause: 'إيقاف مؤقت', pomo_resume: 'متابعة', pomo_skip: 'تخطي الاستراحة', pomo_reset: 'تصفير المؤقت',
  pomo_focus_done: 'انتهى التركيز — خذ استراحة', pomo_break_done: 'انتهت الاستراحة — عُد للتركيز',
  pomo_notify: 'تنبيه عند الانتهاء', pomo_notify_desc: 'إشعار نظام (يطلب إذناً)',
  pomo_task: 'المهمة', pomo_none: 'بدون', pomo_today: 'اليوم', pomo_week: 'الأسبوع', pomo_streak: 'التتابع',
  tasks_title: 'المهام', tasks_ph: 'مهمة جديدة...', tasks_add: 'إضافة',
  tasks_empty: 'لا مهام بعد — أضف واحدة بالأعلى', tasks_clear: 'مسح المنجز',
  pal_dialog: 'لوحة الأوامر',
  pal_perm_title: 'التبويبات والعلامات في لوحة الأوامر', pal_perm_desc: 'تسمح لـ Ctrl+K بالبحث في التبويبات والعلامات المفتوحة (تطلب إذناً)',
  pal_ph: 'اكتب أمراً أو ابحث...', pal_hint: 'تبويبات · إشارات · أوامر · Enter يبحث',
  pal_actions: 'أوامر', pal_tabs: 'تبويبات', pal_bookmarks: 'إشارات مرجعية', pal_history: 'السجل',
  pal_search_for: 'ابحث في {engine} عن "{q}"',
  pal_gr_quick: 'سريع', pal_gr_content: 'المحتوى', pal_gr_open: 'فتح', pal_gr_search: 'البحث',
  pal_sub_settings: 'المظهر، التصميم، محركات البحث، الخصوصية',
  pal_sub_theme: 'فاتح / داكن / تلقائي',
  pal_sub_sports: 'نتائج، جداول، مباريات',
  pal_sub_news: 'قنواتك عبر RSS',
  pal_sub_side: 'عرض مقسّم على الشاشات العريضة',
  pal_sub_pomo: 'مؤقّت التركيز + التتابع',
  pal_act_settings: 'فتح الإعدادات', pal_act_sports: 'فتح الرياضة', pal_act_news: 'فتح الأخبار',
  pal_act_pomo: 'فتح مؤقت التركيز', pal_act_notes: 'فتح الملاحظات', pal_act_tasks: 'فتح المهام',
  pal_act_side: 'فتح اللوحة الجانبية', pal_act_theme: 'تبديل المظهر (فاتح/داكن/تلقائي)',
  pal_act_lang: 'تبديل اللغة (EN / AR)', pal_act_accent: 'لون التمييز التالي',
  pal_gr_workspaces: 'مساحات العمل', pal_sub_ws_open: 'استعادة {n} تبويب',
  pal_no_results: 'لا نتائج — Enter يبحث في الويب',
  sugg_search_for: ' - ابحث في ', calc_hint: '',
  sugg_grp_quick: 'إجراءات سريعة', sugg_grp_history: 'السجل', sugg_grp_suggest: 'اقتراحات',
  sugg_perm_denied: 'الاقتراحات الحية معطّلة لأن إذن الوصول إلى الموقع رُفض. البحث ما زال يعمل.',
  sugg_fb_1: 'الطقس اليوم بالقرب مني', sugg_fb_2: 'أحدث أخبار التقنية',
  sugg_fb_3: 'أفضل أدوات المطورين', sugg_fb_4: 'مستودعات جيت هاب الرائجة',
  sugg_fb_5: 'كيف أبقى منتجاً', sugg_fb_6: 'أفضل إضافات كروم',
  // مفاتيح التوسعة القادمة (الواجهات تُنفذ في مراحل لاحقة)
  nav_tabs: 'مدير التبويبات', nav_profiles: 'ملفات اللوحة',
  pal_tabs_perm_title: 'التبويبات المفتوحة في مركز الأوامر', pal_tabs_perm_desc: 'يسمح لـ Ctrl+K بالبحث في التبويبات المفتوحة (يطلب إذناً)',
  pal_bookmarks_perm_title: 'العلامات في مركز الأوامر', pal_bookmarks_perm_desc: 'يسمح لـ Ctrl+K بالبحث في العلامات (يطلب إذناً)',
  tm_title: 'مدير التبويبات', tm_search_ph: 'ابحث في التبويبات المفتوحة بالعنوان أو الرابط', tm_empty: 'لا توجد تبويبات مفتوحة',
  tm_perm_denied: 'اسمح بإذن التبويبات لعرض التبويبات المفتوحة هنا', tm_refresh: 'تحديث التبويبات', tm_all: 'كل التبويبات',
  tm_selected: '{n} محدد', tm_domain: 'مجموعة حسب النطاق', tm_duplicate: 'مكرر', tm_possible: 'تطابق محتمل',
  tm_active: 'نشط', tm_select_all: 'تحديد الكل', tm_clear: 'إلغاء التحديد',
  tm_save_ws: 'حفظ في مساحة العمل', tm_save_close: 'حفظ وإغلاق التبويبات', tm_close: 'إغلاق المحدد',
  tm_save_done: 'تم حفظ {n} تبويب في "{name}"', tm_save_close_confirm: 'حفظ {n} تبويب في "{name}" ثم إغلاقها؟ سيتم إغلاق التبويبات.',
  tm_close_confirm: 'إغلاق {n} تبويب محدد؟ لا يمكن التراجع عن هذا.', tm_closed_done: 'تم إغلاق {n} تبويب',
  tm_no_ws: 'أنشئ مساحة عمل أولاً', tm_showing: 'عرض {n} من {m}', tm_saved_none: 'لم يتم حفظ أي تبويب ويب صالح',
  tm_loading: 'جارٍ تحميل التبويبات…', tm_error: 'تعذّر قراءة التبويبات. جرّب التحديث.',
  tm_no_match: 'لا توجد تبويبات مطابقة للبحث', tm_untitled: 'تبويب بدون عنوان',
  tm_select_first: 'اختر تبويباً أولاً', tm_go_settings: 'السماح من الإعدادات',
  pal_act_tabs: 'فتح مدير التبويبات', pal_sub_tabs: 'عرض التبويبات المفتوحة وتنظيمها',
  pr_title: 'ملفات لوحة التحكم', pr_active: 'الملف النشط', pr_builtin: 'مدمج', pr_custom: 'مخصص',
  pr_use_mine: 'استخدام تخطيطي', pr_update: 'تحديث هذا الملف من التخطيط الحالي', pr_save_as: 'حفظ التخطيط الحالي كملف جديد',
  pr_reset: 'إعادة ضبط الملف', pr_personal: 'شخصي', pr_work: 'عمل', pr_study: 'دراسة', pr_developer: 'تطوير', pr_minimal: 'بسيط',
  ob_welcome_title: 'مساحة تصفحك الشخصية', ob_welcome_body: 'ابحث ونظّم وابنِ — من صفحة التبويب الجديد مباشرة.',
  ob_prefs_title: 'اجعلها لك', ob_prefs_body: 'اضبط بعض الأساسيات الآن، أو غيّر كل شيء لاحقاً في الإعدادات.',
  ob_features_title: 'مساحة واحدة، ثلاث ركائز', ob_features_body: 'مساحة شخصية، ومساحة مطور، ومركز أوامر موحد.',
  ob_perms_title: 'أذونات اختيارية', ob_perms_body: 'فعّل ما تستخدمه فقط. لا يُطلب أي إذن هنا دون قيامك بأي إجراء.',
  ob_done_title: 'جاهز', ob_done_body: 'اضغط Ctrl+K في أي وقت للبحث والتنفيذ.',
  ob_skip: 'تخطي', ob_next: 'متابعة', ob_back: 'رجوع', ob_open_settings: 'فتح الإعدادات', ob_enter: 'الدخول إلى المساحة',
  ob_f_dash: 'لوحة اليوم', ob_f_bookmarks: 'العلامات ومساحات العمل', ob_f_palette: 'مركز الأوامر',
  ob_f_dash_desc: 'ملخص هادئ لليوم', ob_f_bookmarks_desc: 'احفظ الروابط ومجموعات التبويبات',
  ob_f_palette_desc: 'تنفيذ سريع بلوحة المفاتيح', ob_replay: 'إعادة تشغيل الجولة التعريفية',
  ar_digits: '٠١٢٣٤٥٦٧٨٩',
  crafted_by: 'أنشئ بعناية بواسطة دراتيوكس',
  doc_title: 'تبويب جديد', version_label: 'الإصدار',
  updated_stamp: 'آخر تحديث ',
  drawer_title: 'الاختصارات',
  cancel: 'إلغاء',
  ok: 'حسناً', close: 'إغلاق',
  clear_search: 'مسح البحث',
  close_drawer: 'إغلاق الاختصارات', close_add_shortcut: 'إغلاق إضافة اختصار',
  close_voice: 'إغلاق البحث الصوتي', close_prompt: 'إغلاق مربع الإدخال',
  close_settings: 'إغلاق الإعدادات', close_notes: 'إغلاق الملاحظات',
  close_sports: 'إغلاق الرياضة', close_focus: 'إغلاق مؤقت التركيز',
  close_tasks: 'إغلاق المهام', close_about: 'إغلاق نافذة حول',
  about_license: 'ترخيص MIT', about_notice: 'إسناد المكتبات الخارجية', about_privacy: 'سياسة الخصوصية',
  delete: 'حذف', prompt_default: 'تعديل',
  ctx_menu_label: 'قائمة السياق', ctx_add_shortcut: 'إضافة اختصار', ctx_new_note: 'ملاحظة جديدة',
  ctx_start_focus: 'بدء مؤقت التركيز', ctx_change_theme: 'تغيير المظهر', ctx_paste_search: 'لصق والبحث',
  ctx_settings: 'الإعدادات', ctx_window: 'نافذة', ctx_minimize: 'تصغير', ctx_recentre: 'إعادة التمركز',
  ctx_close_window: 'إغلاق', ctx_open: 'فتح', ctx_edit: 'تعديل', ctx_change_colour: 'تغيير اللون',
  ctx_open_new_tab: 'فتح في تبويب جديد', ctx_toggle_done: 'تبديل الإنجاز', ctx_mark_read: 'تعليم كمقروء',
  ctx_mark_unread: 'تعليم كغير مقروء', ctx_copy_link: 'نسخ الرابط', ctx_close_tab: 'إغلاق التبويب',
  ctx_close_others: 'إغلاق الأخرى', ctx_copy_url: 'نسخ العنوان',
  ctx_cut: 'قص', ctx_copy: 'نسخ', ctx_paste: 'لصق', ctx_paste_plain: 'لصق كنص عادي',
  ctx_select_all: 'تحديد الكل', ctx_search_selection: 'البحث عن المحدد', ctx_refresh_weather: 'تحديث الطقس',
  ctx_paste_blocked: 'لصق (إذن الحافظة مطلوب)', ctx_paste_plain_blocked: 'لصق كنص عادي (إذن الحافظة مطلوب)', ctx_minimized: 'مصغّر',
  ctx_open_weather: 'فتح الطقس', ctx_hide_weather: 'إخفاء الطقس',
  ctx_save_into_workspace: 'حفظ التبويبات الحالية في مساحة العمل هذه', ctx_copy_all_links: 'نسخ كل الروابط',
  ctx_delete_workspace_confirm: 'حذف مساحة العمل هذه؟',
  ctx_delete_shortcut_confirm: 'حذف هذا الاختصار؟', ctx_delete_task_confirm: 'حذف هذه المهمة؟',
  ctx_close_others_confirm: 'إغلاق كل التبويبات الأخرى؟ لا يمكن التراجع عن هذا.',
  cf_danger_title: 'هل أنت متأكد؟', cf_danger_ok: 'حذف',
  bkm_title: 'العلامات', bkm_all: 'كل العلامات', bkm_empty: 'لا توجد علامات هنا بعد',
  bkm_enable: 'تفعيل العلامات',
  bkm_sett_title: 'العلامات', bkm_sett_desc: 'إظهار العلامات المحفوظة أسفل الأكثر زيارة',
  bkm_act_open: 'فتح في تبويب جديد', bkm_act_rename: 'إعادة تسمية العلامة', bkm_act_delete: 'إزالة العلامة',
  bkm_rename: 'إعادة تسمية "{name}"', bkm_rename_ph: 'الاسم الجديد',
  bkm_del_confirm: 'إزالة "{name}" من علامتك؟ لا يمكن التراجع عن هذا.',
  ws_title: 'مساحات العمل', ws_save: 'حفظ التبويبات الحالية', ws_empty: 'لا توجد مساحات عمل بعد',
  ws_enable: 'تفعيل مساحات العمل',
  ws_sett_title: 'مساحات العمل', ws_sett_desc: 'احفظ واستعد مجموعات من التبويبات (محلياً فقط)',
  ws_save_ph: 'اسم مساحة العمل', ws_name_required: 'أعطِ مساحة العمل اسماً أولاً',
  ws_saved_empty: 'لا شيء للحفظ — يتم التقاط الصفحات العادية فقط.',
  ws_saved: 'تم حفظ "{name}"',
  ws_restore: 'استعادة', ws_restore_confirm: 'فتح جميع تبويبات "{name}"؟',
  ws_restore_done: 'تمت استعادة "{name}"', ws_restore_skipped: 'تمت استعادة "{name}" (تجاوز {m})',
  ws_restore_none: 'لا شيء صالح لإعادة الاستخدام في "{name}" — جميع الروابط غير صالحة.',
  ws_del_confirm: 'حذف مساحة العمل "{name}"؟ هذا يزيل النسخة المحلية فقط.',
  ws_rename: 'إعادة تسمية مساحة العمل',
  dash_title: 'اليوم', dash_sett_title: 'لوحة اليوم', dash_sett_desc: 'ملخص لليوم من بيانات مخزنة على هذا الجهاز',
  dash_focus: 'التركيز', dash_tasks: 'المهام', dash_news: 'أخبار مقروءة', dash_workspaces: 'مساحات العمل',
  dash_tasks_left: 'بقيت {n} مهام', dash_tasks_done: 'أُنجز {n}',
}};

function gaidridLang() {
  if (state.lang && state.lang !== 'auto') return state.lang;
  try {
    const n = String(navigator.language || 'en').toLowerCase();
    return n.indexOf('ar') === 0 ? 'ar' : 'en';
  } catch (e) { return 'en'; }
}
function t(k) {
  const L = gaidridLang();
  const d = I18N[L] || {};
  if (d[k] !== undefined) return d[k];
  const e = (I18N.en || {})[k];
  return e !== undefined ? e : k;
}
// Split a clock reading into the digits and the day-period key. The UI renders
// the period in its own, much smaller span; concatenating it into the display-
// sized time made the Arabic marker as large as the digits.
function formatClock(hours, minutes, seconds, use24Hour, showSeconds) {
  const h = ((Number(hours) % 24) + 24) % 24;
  const mm = String(Number(minutes) || 0).padStart(2, '0');
  const ss = String(Number(seconds) || 0).padStart(2, '0');
  const tail = showSeconds ? ':' + ss : '';
  if (use24Hour) return { time: String(h).padStart(2, '0') + ':' + mm + tail, period: '' };
  return { time: String(h % 12 || 12).padStart(2, '0') + ':' + mm + tail, period: h < 12 ? 'day_am' : 'day_pm' };
}
function localeTag() {
  return gaidridLang() === 'ar' ? 'ar-u-nu-latn' : 'en-US';
}
// Weather condition labels by English text (map keys stay English).
const WX_AR = {
  'Sunny': 'مشمس', 'Clear Night': 'ليل صافٍ',
  'Mainly Clear': 'صحو غالباً', 'Mostly Clear': 'صحو غالباً',
  'Partly Cloudy': 'غائم جزئياً', 'Overcast': 'غائم كلياً',
  'Foggy': 'ضبابي', 'Icy Fog': 'ضباب متجمد',
  'Light Drizzle': 'رذاذ خفيف', 'Drizzle': 'رذاذ',
  'Heavy Drizzle': 'رذاذ غزير', 'Freezing Drizzle': 'رذاذ متجمد',
  'Heavy Freezing Drizzle': 'رذاذ متجمد غزير',
  'Slight Rain': 'مطر خفيف', 'Moderate Rain': 'مطر معتدل',
  'Heavy Rain': 'مطر غزير', 'Freezing Rain': 'مطر متجمد',
  'Heavy Freezing Rain': 'مطر متجمد غزير',
  'Slight Snow': 'ثلج خفيف', 'Snow Fall': 'تساقط ثلج',
  'Heavy Snow': 'ثلج غزير', 'Snow Grains': 'حبيبات ثلج',
  'Rain Showers': 'زخات مطر', 'Heavy Showers': 'زخات غزيرة',
  'Violent Showers': 'زخات عنيفة',
  'Snow Showers': 'زخات ثلج', 'Heavy Snow Showers': 'زخات ثلج غزيرة',
  'Thunderstorm': 'عاصفة رعدية', 'Thunderstorm & Hail': 'عاصفة رعدية وبرد',
  'Heavy Thunderstorm': 'عاصفة رعدية شديدة'
};
const QUOTES_AR = [
  'عقل هادئ، تبويب صافٍ.',
  'التركيز ميزة.',
  'ضجيج أقل، إشارة أقوى.',
  'ابدأ صغيراً، وأنهِ بهدوء.',
  'الانتباه ثمين. أنفقه بحكمة.',
  'تبويب واحد، مهمة واحدة.',
  'تنفس بعمق، وابدأ.',
  'الوضوح يأتي من الحذف.',
  'افعل الشيء الصحيح التالي.',
  'أدوات هادئة، نتائج مدوية.',
  'اجعل اليوم سريع التحميل.',
  'أقل، لكن أفضل.'
];
function wxLabel(en) {
  if (gaidridLang() !== 'ar') return en;
  return WX_AR[en] || en;
}
// Apply to static HTML: text, placeholders, titles, aria-labels. Dictionary
// values are ours (no user input), so innerHTML keeps inline <b> tags.
function applyI18n() {
  const L = gaidridLang();
  document.documentElement.lang = L;
  document.documentElement.dir = L === 'ar' ? 'rtl' : 'ltr';
  try { document.title = t('doc_title'); } catch (e) {}
  try {
    const av = document.getElementById('aboutVersion');
    if (av) {
      // The installed extension manifest is the authoritative runtime source;
      // data-ver is only a fallback for non-extension contexts (tests/docs).
      let runtimeVersion = '';
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
          runtimeVersion = (chrome.runtime.getManifest() || {}).version || '';
        }
      } catch (e) {}
      if (!runtimeVersion) runtimeVersion = av.getAttribute('data-ver') || '';
      av.textContent = t('version_label') + ' ' + runtimeVersion;
    }
  } catch (e) {}
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    try { el.innerHTML = t(el.getAttribute('data-i18n')); } catch (e) {}
  });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    try { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); } catch (e) {}
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    try { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); } catch (e) {}
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    try { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); } catch (e) {}
  });
  paintLangSeg();
  try { if (typeof renderLangOptions === 'function') renderLangOptions(); } catch (e) {}
  try {
    const d = document.getElementById('appsDrawer');
    if (d) {
      const rtl = document.documentElement.dir === 'rtl';
      const want = rtl ? '-translate-x-full' : 'translate-x-full';
      const other = rtl ? 'translate-x-full' : '-translate-x-full';
      if (d.classList.contains(other)) { d.classList.remove(other); d.classList.add(want); }
    }
  } catch (e) {}
  try { if (typeof updateClock === 'function') updateClock(); } catch (e) {}
  try { if (typeof updateTimeButtons === 'function') updateTimeButtons(); } catch (e) {}
  try { if (typeof paintQuote === 'function') paintQuote(); } catch (e) {}
  try { if (typeof renderSectionRows === 'function') renderSectionRows(); } catch (e) {}
  try { if (typeof paintPomoStats === 'function') paintPomoStats(); } catch (e) {}
  try { if (typeof paintTasks === 'function') paintTasks(); } catch (e) {}
  try { if (typeof paintMarquee === 'function') paintMarquee(); } catch (e) {}
  try {
    const si = document.getElementById('searchInput');
    if (si && typeof engineConfig !== 'undefined' && typeof state !== 'undefined') {
      const nm = ((engineConfig[state.searchEngine] || {}).name) || 'Google';
      const narrow = typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(max-width: 419px)').matches;
      const map = { all: narrow ? 'search_ph_short' : 'search_ph', news: 'search_ph_news', maps: 'search_ph_maps', images: 'search_ph_images', videos: 'search_ph_videos' };
      si.placeholder = t(map[state.searchMode] || 'search_ph').replace('{engine}', nm);
    }
  } catch (e) {}
}
function paintLangSeg() {
  const cur = (typeof state !== 'undefined' && state.lang) || 'auto';
  const label = document.getElementById('langFieldLabel');
  if (label) {
    const found = langList().find((l) => l.id === cur);
    label.textContent = found ? found.label : cur;
  }
}
// Language registry: adding a language = one line here + one dictionary below.
function langList() {
  return [
    { id: 'auto', label: t('lang_auto') },
    { id: 'en', label: 'English' },
    { id: 'ar', label: 'العربية' }
  ];
}
function renderLangOptions() {
  const panel = document.getElementById('langPanel');
  if (!panel) return;
  const cur = (typeof state !== 'undefined' && state.lang) || 'auto';
  panel.innerHTML = langList().map((l) =>
    '<button type="button" data-langopt="' + l.id + '" aria-pressed="' + (l.id === cur ? 'true' : 'false') + '" class="nt-select-option">' + l.label + '</button>'
  ).join('');
  paintLangSeg();
}
