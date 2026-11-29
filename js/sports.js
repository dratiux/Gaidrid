// js/sports.js — Sports window UI split out of app.js (structure review, step 7).
// ESPN scoreboard, standings, favorites, team-meta cache and the live home
// badge. This file loads BEFORE app.js, which defines the classic-script
// global `state`; nothing here may read `state` while parsing. State touches
// live in event-handler closures (bound at load, run after restore) except
// the initial settings paint, which defers to DOMContentLoaded — by then
// app.js (and `state`) is loaded, and syncSettingsUI() re-paints after the
// stored prefs restore, so a first-paint from defaults is harmless.
//
// Pure helpers (SPORTS_CARD, sportsStatusHTML, sportsEventContext,
// sportsRowCells, SPORTS_COLS, migrateSportsFavs, favLiveCount,
// nextFavMatch) are pinned by tests/logic-check.js against THIS file.

/* ---- Sports window (ESPN scoreboard + standings, no key) ---- */
const SPORTS_LEAGUES = [
{ key: 'ucl', label: 'UCL', sport: 'soccer', league: 'uefa.champions', full: 'Champions League', site: 'soccer/scoreboard/_/league/uefa.champions' },
{ key: 'epl', label: 'EPL', sport: 'soccer', league: 'eng.1', full: 'Premier League', site: 'soccer/scoreboard/_/league/eng.1' },
{ key: 'nba', label: 'NBA', sport: 'basketball', league: 'nba', full: 'NBA', site: 'nba/scoreboard' },
{ key: 'nfl', label: 'NFL', sport: 'football', league: 'nfl', full: 'NFL', site: 'nfl/scoreboard' },
{ key: 'laliga', label: 'La Liga', sport: 'soccer', league: 'esp.1', full: 'La Liga', site: 'soccer/scoreboard/_/league/esp.1' },
{ key: 'seriea', label: 'Serie A', sport: 'soccer', league: 'ita.1', full: 'Serie A', site: 'soccer/scoreboard/_/league/ita.1' },
{ key: 'bundesliga', label: 'Bundesliga', sport: 'soccer', league: 'ger.1', full: 'Bundesliga', site: 'soccer/scoreboard/_/league/ger.1' },
{ key: 'ligue1', label: 'Ligue 1', sport: 'soccer', league: 'fra.1', full: 'Ligue 1', site: 'soccer/scoreboard/_/league/fra.1' },
{ key: 'mlb', label: 'MLB', sport: 'baseball', league: 'mlb', full: 'MLB', site: 'mlb/scoreboard' },
{ key: 'nhl', label: 'NHL', sport: 'hockey', league: 'nhl', full: 'NHL', site: 'nhl/scoreboard' }
];
let sportsTab = 'matches';
let sportsCtl = null;
let sportsTimer = null;

/* Per-sport card identity: final-whistle wording, team order, and whether
   events carry a week number (NFL). */
const SPORTS_CARD = {
  soccer: { final: 'FT', order: 'home' },
  basketball: { final: 'Final', order: 'away' },
  football: { final: 'Final', order: 'away', week: true },
  baseball: { final: 'Final', order: 'away' },
  hockey: { final: 'Final', order: 'away' }
};
function sportsCard() { return SPORTS_CARD[(sportsLeague() || {}).sport] || SPORTS_CARD.soccer; }

function sportsLeague() {
  return SPORTS_LEAGUES.find((l) => l.key === state.sportsLeague) || SPORTS_LEAGUES[0];
}
function sportsSelectedDate() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + (state.sportsDay || 0));
  return d;
}
function sportsDayLabel() {
  if (state.sportsDay === 0) return t('sports_today');
  if (state.sportsDay === -1) return t('sports_yesterday');
  if (state.sportsDay === 1) return t('sports_tomorrow');
  return sportsSelectedDate().toLocaleDateString(localeTag(), { weekday: 'short', month: 'short', day: 'numeric' });
}
/* ESPN buckets ?dates= by the US/Eastern calendar day, not the viewer's. One
   local day therefore covers one ET date for US/Eastern users and two for
   everyone else. */
function espnDatesFor(day) {
  const end = new Date(day.getTime());
  end.setDate(end.getDate() + 1);
  const et = (ms) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ms);
    const g = (t) => p.find((x) => x.type === t).value;
    return g('year') + g('month') + g('day');
  };
  const a = et(day.getTime());
  const b = et(end.getTime() - 1);
  return a === b ? [a] : [a, b];
}
function sportsESPNDates() {
  return espnDatesFor(sportsSelectedDate());
}
function sportsOpen() {
  const m = document.getElementById('sportsModal');
  return !!(m && !m.classList.contains('opacity-0'));
}
function openSports(dayOff) {
  modalShow('sportsModal');
  state.sportsDay = (typeof dayOff === 'number') ? Math.max(-7, Math.min(7, dayOff)) : 0;
  fetchSports();
  if (!sportsTimer) sportsTimer = setInterval(() => { if (sportsOpen() && state.sportsAuto !== false && !document.hidden) fetchSports(); }, 60000);
}
function closeSports() {
  const was = sportsOpen();
  modalHide('sportsModal');
  if (was) refreshSportsHome();
}
function paintSportsTabs() {
  const on = 'flex-1 px-2.5 py-1 rounded-md bg-white dark:bg-white/10 text-gray-800 dark:text-white shadow-xs font-semibold';
  const off = 'flex-1 px-2.5 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white';
  const tabs = { matches: 'sportsTabMatches', table: 'sportsTabTable', favs: 'sportsTabFav' };
  Object.keys(tabs).forEach((k) => {
    const el = document.getElementById(tabs[k]);
    if (el) { el.className = sportsTab === k ? on : off; el.setAttribute('aria-selected', sportsTab === k ? 'true' : 'false'); }
  });
  const day = document.getElementById('sportsDayRow');
  if (day) day.classList.toggle('hidden', sportsTab !== 'matches');
  const leagues = document.getElementById('sportsLeagues');
  if (leagues) leagues.classList.toggle('hidden', sportsTab === 'favs');
}
function paintSportsLeagues() {
  const box = document.getElementById('sportsLeagues');
  if (!box) return;
  // Default league first so it never scrolls out of reach.
  const leagues = SPORTS_LEAGUES.slice().sort((a, b) => (a.key === state.sportsLeague ? -1 : b.key === state.sportsLeague ? 1 : 0));
  box.innerHTML = leagues.map((l) => {
    const on = l.key === state.sportsLeague;
    return '<button type="button" data-league="' + l.key + '" aria-pressed="' + (on ? 'true' : 'false') + '" class="px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border '
      + (on ? 'bg-[#212832] text-white border-[#212832] dark:bg-white dark:text-[#212832] dark:border-white'
        : 'bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-gray-200 dark:hover:bg-white/10') + '">'
      + l.label + '</button>';
  }).join('');
  box.querySelectorAll('[data-league]').forEach((b) => b.addEventListener('click', () => {
    state.sportsLeague = b.getAttribute('data-league');
    fetchSports();
  }));
}
function paintSportsDay() {
  const el = document.getElementById('sportsDayLabel');
  if (el) el.textContent = sportsDayLabel();
}
function sportsTeamOf(c, hideScore) {
  const tm = (c && c.team) || {};
  return {
    id: String(tm.id || ''),
    name: tm.shortDisplayName || tm.abbreviation || tm.displayName || '?',
    logo: tm.logo || '',
    score: hideScore ? '' : ((c && c.score) || ''),
    record: (c && c.records && c.records[0] && c.records[0].summary) || ''
  };
}
function parseSportsMatches(data, sport) {
  const rank = (s) => (s === 'in' ? 0 : s === 'pre' ? 1 : 2);
  return ((data && data.events) || []).map((ev) => {
    const comp = ev.competitions && ev.competitions[0];
    const parts = (comp && comp.competitors) || [];
    const home = parts.find((c) => c.homeAway === 'home') || parts[0] || {};
    const away = parts.find(c2 => c2.homeAway === 'away') || parts[1] || {};
    const st = (comp && comp.status) || {};
    const tp = st.type || {};
    const mstate = tp.state || 'pre';
    const links = ev.links || [];
    return {
      id: ev.id,
      date: ev.date,
      state: mstate,
      detail: tp.shortDetail || tp.detail || '',
      context: sportsEventContext(ev, comp, sport),
      url: (links[0] && (links[0].href || (links[0].web && links[0].web.href))) || '',
      home: sportsTeamOf(home, mstate === 'pre'),
      away: sportsTeamOf(away, mstate === 'pre')
    };
  }).sort((a, b) => rank(a.state) - rank(b.state));
}
/* Round / week context shown under the status: competition note (soccer cups)
   or the week number (NFL). Anything missing stays hidden — never invented. */
function sportsEventContext(ev, comp, sport) {
  try {
    if (comp && Array.isArray(comp.notes) && comp.notes[0]) {
      const n = comp.notes[0].headline || comp.notes[0].text || comp.notes[0];
      if (typeof n === 'string' && n.trim()) return n.trim();
    }
    const sp = sport || (sportsLeague() || {}).sport;
    if (sp === 'football' && ev && ev.week && ev.week.number) {
      return t('week_label').replace('{n}', ev.week.number);
    }
  } catch (e) {}
  return '';
}
function sportsLocalWhen(m) {
  if (!m.date) return m.detail || '';
  const d = new Date(m.date);
  if (isNaN(d.getTime())) return m.detail || '';
  const sameDay = d.toDateString() === sportsSelectedDate().toDateString();
  const opts = sameDay
    ? { hour: 'numeric', minute: '2-digit' }
    : { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  try { return d.toLocaleString(localeTag(), opts); } catch (e) { return m.detail || ''; }
}
function sportsStatusHTML(m) {
  if (m.state === 'in') {
    return '<span class="flex items-center gap-1.5 text-[11px] font-bold text-red-500"><span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>' + escHtml(m.detail || 'LIVE') + '</span>';
  }
  const finalWord = sportsCard().final || 'Final';
  if (m.state === 'post') {
    const d = m.detail || '';
    // Postponed/cancelled games are not results — show the status, not a score style.
    if (/postponed|cancelled|canceled|suspended|delayed/i.test(d)) {
      return '<span class="text-[11px] font-semibold text-gray-400">' + escHtml(d) + '</span>';
    }
    // ESPN often repeats the whistle word inside the detail ("FT", "Final/OT").
    let label;
    if (!d || d === finalWord || d === 'Full Time') label = finalWord;
    else if (d.indexOf(finalWord) === 0) label = d;
    else label = finalWord + ' · ' + d;
    return '<span class="text-[11px] font-semibold text-gray-400">' + escHtml(label) + '</span>';
  }
  return '<span class="text-[11px] font-medium text-gray-400">' + escHtml(sportsLocalWhen(m)) + '</span>';
}
function sportsTeamRow(t, opp, decided) {
  const hs = parseFloat(t.score);
  const os = parseFloat(opp);
  const win = decided && !isNaN(hs) && !isNaN(os) && hs > os;
  const scoreCls = win ? 'font-bold text-gray-900 dark:text-white' : 'font-semibold text-gray-500 dark:text-gray-400';
  let right = '';
  if (t.score !== '' && t.score !== undefined) {
    right = '<span class="block text-base tabular-nums ' + scoreCls + '">' + escHtml(t.score) + '</span>'
      + (t.record ? '<span class="block text-[10px] tabular-nums text-gray-400">' + escHtml(t.record) + '</span>' : '');
  } else if (t.record) {
    right = '<span class="block text-[11px] tabular-nums text-gray-400">' + escHtml(t.record) + '</span>';
  }
  const onFav = isFavTeam(t.id);
  const nameCls = win
    ? 'font-bold text-gray-900 dark:text-white'
    : (onFav ? 'font-semibold text-amber-600 dark:text-amber-400' : 'font-medium text-gray-600 dark:text-gray-300');
  return '<div class="flex items-center gap-2.5">'
    + '<img loading="lazy" data-tlogo src="' + t.logo + '" alt="" class="w-6 h-6 object-contain shrink-0">'
    + '<span class="text-sm ' + nameCls + ' truncate min-w-0 flex-1">' + escHtml(t.name) + '</span>'
    + '<span class="ms-auto text-end leading-tight shrink-0 w-11">' + right + '</span>' + sportsFavBtnHTML(t) + '</div>';
}
function sportsMatchHTML(m) {
  const decided = m.state === 'post';
  const card = sportsCard();
  const first = card.order === 'home' ? m.home : m.away;
  const second = card.order === 'home' ? m.away : m.home;
  const cls = 'px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.04] hover:bg-gray-100 dark:hover:bg-white/[0.08] transition-colors ' + (decided ? 'opacity-75 ' : '');
  const open = m.url
    ? '<a href="' + escHtml(m.url) + '" target="_blank" rel="noopener" class="block ' + cls + '">'
    : '<div class="' + cls + '">';
  const close = m.url ? '</a>' : '</div>';
  return open
    + '<div class="mb-1.5 flex items-center gap-2 min-w-0">' + sportsStatusHTML(m) + (m.context ? '<span class="text-[10px] text-gray-400 truncate">' + escHtml(m.context) + '</span>' : '') + '</div>'
    + sportsTeamRow(first, second.score, decided)
    + '<div class="mt-1.5">' + sportsTeamRow(second, first.score, decided) + '</div>' + close;
}
function renderSportsMatches(list) {
  const box = document.getElementById('sportsBody');
  if (!box) return;
  const lg = sportsLeague();
  const favIds = new Set(sportsFavList().map((t) => String(t.id)));
  const sorted = list.slice().sort((a, b) => {
    const fa = favIds.size && (favIds.has(a.home.id || '') || favIds.has(a.away.id || '')) ? 0 : 1;
    const fb = favIds.size && (favIds.has(b.home.id || '') || favIds.has(b.away.id || '')) ? 0 : 1;
    return fa - fb;
  });
  const visible = state.sportsShowFinished === false ? sorted.filter((m) => m.state !== 'post') : sorted;
  const hidden = !visible.length && sorted.length > 0;
  box.innerHTML = visible.length
    ? visible.map((m) => sportsMatchHTML(m)).join('')
    : '<div class="text-center text-xs text-gray-400 py-10">' + escHtml((hidden ? t('sports_no_upcoming') : t('sports_no_matches')).replace('{league}', lg.full)) + '<br><a href="https://www.espn.com/' + lg.site + '" target="_blank" rel="noopener" class="inline-block mt-2 text-google-blue dark:text-[#8AB4F8] hover:underline">' + escHtml(t('sports_check_espn')) + '</a></div>';
  wireSportsLogos(box);
}
function wireSportsLogos(box) {
  box.querySelectorAll('img[data-tlogo]').forEach((img) => {
    const hide = () => img.classList.add('invisible');
    if (img.complete && img.naturalWidth === 0) hide();
    else img.addEventListener('error', hide);
  });
}
function renderSportsError() {
  const box = document.getElementById('sportsBody');
  if (box) box.innerHTML = '<div class="text-center text-xs text-gray-400 py-10">' + escHtml(t('sports_load_fail').replace('{what}', sportsTab === 'table' ? t('sports_table') : t('sports_matches'))) + '<br><span class="text-[11px]">' + escHtml(t('sports_try_refresh')) + '</span></div>';
}
let sportsRenderKey = '';
let sportsLastRender = null;
function sportsKeyStr() {
  return state.sportsLeague + '|' + sportsTab + '|' + (state.sportsDay || 0);
}
function sportsStamp() {
  const now = new Date();
  const h = now.getHours();
  const hh = String(state.use24Hour ? h : (h % 12 || 12)).padStart(2, '0');
  return t('updated_stamp') + localizeDigits(hh + ':' + String(now.getMinutes()).padStart(2, '0'))
    + (state.use24Hour ? '' : ' ' + dayPeriod(h));
}
function repaintSports() {
  const key = sportsKeyStr();
  if (!sportsLastRender || sportsLastRender.key !== key) { fetchSports(); return; }
  const box = document.getElementById('sportsBody');
  const top = box ? box.scrollTop : 0;
  if (sportsLastRender.kind === 'matches') renderSportsMatches(sportsLastRender.list);
  else if (sportsLastRender.kind === 'favs') renderFavTab();
  else renderSportsTable(sportsLastRender.groups, sportsLastRender.cols);
  if (box) box.scrollTop = top;
}
async function fetchSports() {
  paintSportsTabs();
  paintSportsLeagues();
  paintSportsDay();
  const title = document.getElementById('sportsTitle');
  if (title) title.textContent = sportsTab === 'favs' ? t('sports_favs') : ((sportsLeague() || {}).full || t('sports_title'));
  const box = document.getElementById('sportsBody');
  const up = document.getElementById('sportsUpdated');
  const key = sportsKeyStr();
  if (sportsTab === 'favs') {
    sportsRenderKey = key;
    sportsLastRender = { key, kind: 'favs' };
    if (box) box.scrollTop = 0;
    renderFavTab();
    if (up) up.textContent = '';
    const ric = document.querySelector('#sportsRefreshBtn i');
    if (ric) ric.classList.remove('animate-spin');
    return;
  }
  const sameKey = key === sportsRenderKey && !!box && box.childElementCount > 0;
  const top = sameKey ? box.scrollTop : 0;
  sportsRenderKey = key;
  if (box) {
    if (sameKey) box.classList.add('opacity-50', 'pointer-events-none');
    else {
      box.scrollTop = 0;
      box.innerHTML = '<div class="animate-pulse space-y-2"><div class="h-14 rounded-xl bg-gray-100 dark:bg-white/[0.05]"></div><div class="h-14 rounded-xl bg-gray-100 dark:bg-white/[0.05]"></div><div class="h-14 rounded-xl bg-gray-100 dark:bg-white/[0.05]"></div></div>';
    }
  }
  if (up) up.textContent = '';
  const ric = document.querySelector('#sportsRefreshBtn i');
  if (ric) ric.classList.add('animate-spin');
  const lg = sportsLeague();
  const base = 'https://site.api.espn.com/apis/site/v2/sports/' + lg.sport + '/' + lg.league;
  try {
    if (sportsCtl) sportsCtl.abort();
    sportsCtl = new AbortController();
    const signal = sportsCtl.signal;
    if (sportsTab === 'matches') {
      const payloads = await Promise.all(sportsESPNDates().map((d) =>
        fetch(base + '/scoreboard?dates=' + d, { signal })
          .then((r) => (r.ok ? r.json() : null))
          .catch((e) => { if (e && e.name === 'AbortError') throw e; return null; })));
      const valid = payloads.filter((p) => p && Array.isArray(p.events));
      if (!valid.length) { renderSportsError(); return; }
      const events = [];
      valid.forEach((p) => p.events.forEach((ev) => events.push(ev)));
      const sel = sportsSelectedDate().toDateString();
      const day = events.filter((ev) => !ev.date || new Date(ev.date).toDateString() === sel);
      const list = parseSportsMatches({ events: day });
      sportsLastRender = { key, kind: 'matches', list };
      renderSportsMatches(list);
    } else {
      const data = await fetchSportsTableData(lg, signal);
      sportsLastRender = { key, kind: 'table', groups: data.groups, cols: data.cols };
      renderSportsTable(data.groups, data.cols);
    }
    if (up) up.textContent = sportsStamp();
  } catch (e) {
    if (e && e.name !== 'AbortError') {
      if (sameKey && box && box.childElementCount) { if (up) up.textContent = t('sports_couldnt'); }
      else renderSportsError();
    }
  } finally {
    if (ric) ric.classList.remove('animate-spin');
    if (box) {
      box.classList.remove('opacity-50', 'pointer-events-none');
      if (sameKey) box.scrollTop = top;
    }
  }
}
(function gaidridSports() {
  const btn = document.getElementById('sportsBtn');
  if (btn) btn.addEventListener('click', openSports);
  const c = document.getElementById('closeSportsBtn');
  if (c) c.addEventListener('click', closeSports);
  const r = document.getElementById('sportsRefreshBtn');
  if (r) r.addEventListener('click', fetchSports);
  const tm = document.getElementById('sportsTabMatches');
  const tt = document.getElementById('sportsTabTable');
  const tf = document.getElementById('sportsTabFav');
  if (tm) tm.addEventListener('click', () => { sportsTab = 'matches'; fetchSports(); });
  if (tt) tt.addEventListener('click', () => { sportsTab = 'table'; fetchSports(); });
  if (tf) tf.addEventListener('click', () => { sportsTab = 'favs'; fetchSports(); });
  const pv = document.getElementById('sportsPrevDay');
  const nx = document.getElementById('sportsNextDay');
  if (pv) pv.addEventListener('click', () => {
    state.sportsDay = Math.max(-7, (state.sportsDay || 0) - 1);
    fetchSports();
  });
  if (nx) nx.addEventListener('click', () => {
    state.sportsDay = Math.min(7, (state.sportsDay || 0) + 1);
    fetchSports();
  });
})();

/* ---- Home extras: live badge + favorite next-match chip ----
   One quiet background fetch per league that has a favorite team
   (today + tomorrow). Silent on failure; skipped offline. */
let sportsHomeCtl = null;
let sportsHomeTimer = null;
/* Live matches involving favorite teams — ids may be one id or an array. */
function favLiveCount(list, favIds) {
  const set = new Set((Array.isArray(favIds) ? favIds : [favIds]).filter((x) => x !== undefined && x !== null && x !== '').map(String));
  if (!set.size) return 0;
  return (list || []).filter((m) => m && m.state === 'in'
    && (set.has(String((m.home || {}).id || '')) || set.has(String((m.away || {}).id || '')))).length;
}
/* Next upcoming match of favorite team(s) — pure, tested in logic-check. */
function nextFavMatch(list, favIds, now) {
  const set = new Set((Array.isArray(favIds) ? favIds : [favIds]).filter((x) => x !== undefined && x !== null && x !== '').map(String));
  if (!set.size) return null;
  const nowMs = (typeof now === 'number') ? now : Date.now();
  const mine = (list || []).filter((m) => m && m.state === 'pre'
    && (set.has(String((m.home || {}).id || '')) || set.has(String((m.away || {}).id || '')))
    && m.date && new Date(m.date).getTime() >= nowMs - 7200000);
  mine.sort((a, b) => new Date(a.date) - new Date(b.date));
  return mine[0] || null;
}
async function refreshSportsHome() {
  const badge = document.getElementById('sportsLiveBadge');
  const chip = document.getElementById('favMatchChip');
  const hideBadge = () => { if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); } };
  const hideChip = () => { if (chip) { chip.classList.add('hidden'); chip.classList.remove('flex'); chip.onclick = null; } };
  try {
    if (!navigator.onLine) throw 0;
    const favMap = {};
    SPORTS_LEAGUES.forEach((l) => {
      const arr = ((state.sportsFav || {})[l.key] || []).filter((t) => t && t.id);
      if (arr.length) favMap[l.key] = arr;
    });
    const favKeys = Object.keys(favMap);
    if (!favKeys.length) { hideBadge(); hideChip(); return; }
    if (sportsHomeCtl) sportsHomeCtl.abort();
    sportsHomeCtl = new AbortController();
    const signal = sportsHomeCtl.signal;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today.getTime()); tomorrow.setDate(tomorrow.getDate() + 1);
    const dates = Array.from(new Set(espnDatesFor(today).concat(espnDatesFor(tomorrow))));
    const perLeague = await Promise.all(favKeys.map(async (key) => {
      const lg = SPORTS_LEAGUES.find((l) => l.key === key);
      const base = 'https://site.api.espn.com/apis/site/v2/sports/' + lg.sport + '/' + lg.league;
      const payloads = await Promise.all(dates.map((d) =>
        fetch(base + '/scoreboard?dates=' + d, { signal })
          .then((r) => (r.ok ? r.json() : null))
          .catch((e) => { if (e && e.name === 'AbortError') throw e; return null; })));
      const seen = {};
      const events = [];
      payloads.forEach((p) => {
        if (p && Array.isArray(p.events)) p.events.forEach((ev) => {
          if (ev && ev.id && !seen[ev.id]) { seen[ev.id] = true; events.push(ev); }
        });
      });
      return { key, list: parseSportsMatches({ events }, lg.sport) };
    }));
    let live = 0;
    let best = null;
    perLeague.forEach(({ key, list }) => {
      const ids = favMap[key].map((t) => t.id);
      live += favLiveCount(list, ids);
      const nxt = nextFavMatch(list, ids);
      if (nxt && (!best || new Date(nxt.date) < new Date(best.m.date))) {
        const fav = favMap[key].find((t) => String(t.id) === String((nxt.home || {}).id || '') || String(t.id) === String((nxt.away || {}).id || '')) || favMap[key][0];
        best = { key, m: nxt, fav };
      }
    });
    if (badge) {
      badge.textContent = live > 9 ? '9+' : String(live);
      badge.classList.toggle('hidden', !live);
      badge.classList.toggle('flex', !!live);
    }
    if (chip) {
      if (best) {
        const isHome = String((best.m.home || {}).id || '') === String(best.fav.id);
        const opp = isHome ? best.m.away.name : best.m.home.name;
        const d = new Date(best.m.date);
        const chipDay = d.toDateString() === today.toDateString() ? 0 : 1;
        const timeStr = d.toLocaleString(localeTag(), state.use24Hour ? { hour: '2-digit', minute: '2-digit', hour12: false } : { hour: 'numeric', minute: '2-digit' });
        const label = document.getElementById('favMatchLabel');
        if (label) label.textContent = best.fav.name + (isHome ? ' vs ' : ' at ') + opp + ' · ' + (chipDay === 0 ? t('fav_chip_today') : t('fav_chip_tomorrow')) + ' ' + localizeDigits(timeStr);
        chip.classList.remove('hidden');
        chip.classList.add('flex');
        chip.onclick = () => { state.sportsLeague = best.key; openSports(chipDay); };
      } else hideChip();
    }
  } catch (e) {
    hideBadge();
    hideChip();
  }
}
if (!sportsHomeTimer) {
  // ponytail: no call here — state.sportsFav loads async below; the restore,
  // import, modal-close and fav-change paths trigger the first fetch instead.
  // 5-minute poll, skipped while hidden or while the modal owns the data
  sportsHomeTimer = setInterval(() => { if (!document.hidden && !sportsOpen()) refreshSportsHome(); }, 300000);
}

/* ---- Standings data: chain + teams + per-team records (soccer fallback) ---- */
const sportsTableCache = {};
async function fetchJSON(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
const espnHttps = (u) => String(u || '').replace(/^http:/, 'https:');
function sportsStatMap(stats) {
  const m = {};
  (stats || []).forEach((s) => {
    if (!s || !s.name) return;
    m[String(s.name).toLowerCase()] = (s.displayValue !== undefined && s.displayValue !== null && s.displayValue !== '') ? s.displayValue : String(s.value);
  });
  return m;
}
function sportsRowCells(sm) {
  return {
    p: sm.gamesplayed || sm.games || '–',
    w: sm.wins || '–',
    d: sm.draws || sm.ties || '–',
    l: sm.losses || '–',
    pts: sm.points || sm.pts || '–',
    gd: sm.pointdifferential || '–'
  };
}
function sportsRecordURL(tableURL, teamRef) {
  const tid = (((teamRef || '').match(/\/teams\/(\d+)/)) || [])[1];
  const tp = ((tableURL || '').match(/\/types\/(\d+)(?:\/|$)/) || [])[1];
  if (!tid || !tp) return null;
  const noQ = tableURL.split('?')[0];
  const seasonBase = noQ.split('/types/')[0];
  const q = tableURL.includes('?') ? tableURL.slice(tableURL.indexOf('?')) : '';
  return seasonBase + '/types/' + tp + '/teams/' + tid + '/record' + q;
}
async function fetchSportsTableData(lg, signal) {
  const key = lg.sport + '/' + lg.league;
  const now = Date.now();
  const cached = sportsTableCache[key] || {};
  const boot = await fetchJSON('https://sports.core.api.espn.com/v2/sports/' + lg.sport + '/leagues/' + lg.league + '/standings?lang=en&region=us', signal);
  if (!boot || !boot.$ref) return { groups: [] };
  const items = await fetchJSON(espnHttps(boot.$ref), signal);
  const over = ((items.items) || []).find((x) => x.name === 'overall') || items.items[0];
  if (!over) return { groups: [] };
  const tableURL = espnHttps(over.$ref);
  const tbl = await fetchJSON(tableURL, signal);
  const rows = tbl.standings || [];
  if (!cached.metaDone) {
    const idSet = {};
    rows.forEach((row) => {
      const m = (((row.team && row.team.$ref) || '').match(/\/teams\/(\d+)/)) || [];
      if (m[1]) idSet[m[1]] = (row.team && row.team.$ref) || '';
    });
    const sess = sportsMetaCache[key] || {};
    try {
      const stored = await sportsMetaStoreGet();
      Object.keys((stored && stored[key]) || {}).forEach((tid) => { sess[tid] = stored[key][tid]; });
    } catch (e) {}
    const missing = Object.keys(idSet).filter((tid) => !sess[tid]);
    if (missing.length) {
      const fresh = {};
      await Promise.all(missing.map(async (tid) => {
        try {
          const team = await fetchJSON(espnHttps(idSet[tid]), signal);
          fresh[tid] = {
            name: team.shortDisplayName || team.abbreviation || team.displayName || ('#' + tid),
            logo: (team.logos && team.logos[0] && team.logos[0].href) || ''
          };
        } catch (e) { if (e && e.name === 'AbortError') throw e; }
      }));
      Object.keys(fresh).forEach((tid) => { sess[tid] = fresh[tid]; });
      if (Object.keys(fresh).length) sportsMetaStorePut(key, fresh);
    }
    sportsMetaCache[key] = sess;
    cached.metaDone = true;
  }
  const metaOf = (tid) => ((sportsMetaCache[key] || {})[tid]) || { name: '#' + (tid || '?'), logo: '' };
  const jobs = rows.map(async (row) => {
    const teamRef = (row.team && row.team.$ref) || '';
    const tid = ((teamRef.match(/\/teams\/(\d+)/)) || [])[1] || '';
    const meta = metaOf(tid);
    let sm = {};
    const inline = (((row.records || [])[0]) || {}).stats;
    if (inline && inline.length) sm = sportsStatMap(inline);
    else {
      const rc = (cached.records || {})[tid];
      if (rc && now - rc.at < 600000) sm = rc.sm;
      else {
        const url = sportsRecordURL(tableURL, teamRef);
        if (url) {
          try {
            const rec = await fetchJSON(url, signal);
            const it = (rec.items || [])[0] || rec || {};
            sm = sportsStatMap(it.stats);
            cached.records = cached.records || {};
            cached.records[tid] = { sm, at: Date.now() };
          } catch (e) { if (e && e.name === 'AbortError') throw e; sm = {}; }
        }
      }
    }
    const cells = sportsRowCells(sm);
    return { tid: tid || '', name: meta.name, logo: meta.logo, p: cells.p, w: cells.w, d: cells.d, l: cells.l, gd: cells.gd, pts: cells.pts, has: Object.keys(sm).length > 0 };
  });
  const built = await Promise.all(jobs);
  sportsTableCache[key] = cached;
  const usable = built.filter((r) => r.has);
  return { groups: usable.length ? [{ name: '', rows: usable }] : [], cols: SPORTS_COLS[lg.sport] };
}

/* ---- Standings columns per sport (points only meaningful in soccer) ---- */
const SPORTS_COLS = {
  soccer: [['P', 'p'], ['W', 'w'], ['D', 'd'], ['L', 'l'], ['GD', 'gd'], ['Pts', 'pts']],
  basketball: [['GP', 'p'], ['W', 'w'], ['L', 'l']],
  football: [['W', 'w'], ['L', 'l'], ['T', 'd']],
  baseball: [['P', 'p'], ['W', 'w'], ['L', 'l']],
  hockey: [['P', 'p'], ['W', 'w'], ['L', 'l'], ['Pts', 'pts']]
};
function renderSportsTable(groups, cols) {
  const box = document.getElementById('sportsBody');
  if (!box) return;
  cols = cols || [['P', 'p'], ['W', 'w'], ['D', 'd'], ['L', 'l'], ['Pts', 'pts']];
  if (!groups.length) {
    const lg = sportsLeague();
    box.innerHTML = '<div class="text-center text-xs text-gray-400 py-10">' + escHtml(t('sports_no_table').replace('{league}', lg.full)) + '<br><span class="text-[11px]">' + escHtml(t('sports_try_refresh')) + '</span></div>';
    return;
  }
  const tpl = '1fr repeat(' + cols.length + ',28px)';
  box.innerHTML = groups.map((g) => {
    const head = '<div class="grid sticky top-0 z-10 items-center gap-1 px-3.5 pt-1 pb-0.5 bg-white dark:bg-[#232c38] text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1" style="grid-template-columns:' + tpl + '">'
      + '<span>' + escHtml(g.name || (sportsLeague() || {}).full || 'Table') + '</span>'
      + cols.map((c) => '<span class="text-center">' + c[0] + '</span>').join('') + '</div>';
    const rows = g.rows.map((r, i) => {
      const cells = cols.map((c) => '<span class="text-center tabular-nums text-sm ' + (c[0] === 'Pts' ? 'font-bold text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300') + '">' + escHtml(r[c[1]]) + '</span>').join('');
      return '<div class="grid items-center gap-1 px-3.5 py-1.5 rounded-xl ' + (i % 2 ? '' : 'bg-gray-50 dark:bg-white/[0.04]') + '" style="grid-template-columns:' + tpl + '">'
        + '<span class="flex items-center gap-2 min-w-0"><span class="text-[10px] font-bold text-gray-400 w-4 shrink-0">' + (i + 1) + '</span>'
        + '<img loading="lazy" data-tlogo src="' + r.logo + '" alt="" class="w-5 h-5 object-contain shrink-0">'
        + '<span class="text-xs font-medium text-gray-700 dark:text-gray-200 truncate">' + escHtml(r.name) + '</span>'
        + sportsFavBtnHTML({ id: r.tid, name: r.name, logo: r.logo }) + '</span>'
        + cells + '</div>';
    }).join('');
    return '<div class="mb-3">' + head + rows + '</div>';
  }).join('');
  wireSportsLogos(box);
}

/* ---- Sports favorites (multiple teams per league) + Sports settings ---- */
// Old saves stored one team object (or null) per league; normalize to arrays.
function migrateSportsFavs() {
  state.sportsFav = state.sportsFav || {};
  Object.keys(state.sportsFav).forEach((k) => {
    const v = state.sportsFav[k];
    if (!v) state.sportsFav[k] = [];
    else if (Array.isArray(v)) state.sportsFav[k] = v.filter((t) => t && t.id).map((t) => ({ id: String(t.id), name: t.name || '', logo: t.logo || '' }));
    else if (v.id) state.sportsFav[k] = [{ id: String(v.id), name: v.name || '', logo: v.logo || '' }];
    else state.sportsFav[k] = [];
  });
}
function sportsFavList() {
  const lg = sportsLeague() || {};
  const v = (state.sportsFav || {})[lg.key];
  return Array.isArray(v) ? v : [];
}
function isFavTeam(id) {
  if (!id) return false;
  return sportsFavList().some((t) => String(t.id) === String(id));
}
function setSportsFav(id, name, logo) {
  if (!id) return;
  const lg = sportsLeague() || {};
  if (!lg.key) return;
  state.sportsFav = state.sportsFav || {};
  const arr = sportsFavList().slice();
  const i = arr.findIndex((t) => String(t.id) === String(id));
  if (i >= 0) arr.splice(i, 1);
  else arr.push({ id: String(id), name: name || '', logo: logo || '' });
  state.sportsFav[lg.key] = arr;
  repaintSports();
  refreshSportsHome();
}
function sportsFavBtnHTML(tm) {
  const on = isFavTeam(tm.id);
  return '<button type="button" data-favteam="' + escHtml(tm.id || '') + '" data-favname="' + escHtml(tm.name) + '" data-favlogo="' + escHtml(tm.logo) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + escHtml(t('fav_toggle').replace('{team}', tm.name || t('sports_fav_team'))) + '" class="shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-all ' + (on ? 'text-amber-400' : 'text-gray-300 dark:text-gray-600 hover:text-amber-400') + '" title="' + escHtml(t('sports_fav_team')) + '"><i class="fa-solid fa-star text-[10px]"></i></button>';
}
function paintSportsSettings() {
  const on = 'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border bg-[#212832] text-white border-[#212832] dark:bg-white dark:text-[#212832] dark:border-white';
  const off = 'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-gray-200 dark:hover:bg-white/10';
  document.querySelectorAll('[data-defleague]').forEach((b) => {
    b.className = (b.getAttribute('data-defleague') === state.sportsLeague) ? on : off;
  });
  const ab = document.getElementById('sportsAutoBtn');
  if (ab) paintToggle(ab, document.getElementById('sportsAutoCircle'), state.sportsAuto !== false);
  const fb = document.getElementById('sportsFinishedBtn');
  if (fb) paintToggle(fb, document.getElementById('sportsFinishedCircle'), state.sportsShowFinished !== false);
}
(function gaidridSportsFav() {
  const box = document.getElementById('sportsBody');
  if (box) box.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-favteam]') : null;
    if (!b || !box.contains(b)) return;
    e.preventDefault();
    e.stopPropagation();
    setSportsFav(b.getAttribute('data-favteam'), b.getAttribute('data-favname'), b.getAttribute('data-favlogo'));
  });
})();

/* ---- Favorite teams tab (inside the Sports window, no dropdown) ---- */
function renderFavTab() {
  const box = document.getElementById('sportsBody');
  if (!box) return;
  const groups = SPORTS_LEAGUES.map((l) => ({
    lg: l,
    teams: ((state.sportsFav || {})[l.key] || []).filter((t) => t && t.id)
  })).filter((g) => g.teams.length);
  if (!groups.length) {
    box.innerHTML = '<div class="text-center text-xs text-gray-400 py-10">' + escHtml(t('sports_fav_empty')) + '<br><span class="text-[11px]">' + escHtml(t('sports_fav_empty_hint')) + '</span><br><button type="button" data-favbrowse="1" class="inline-block mt-3 px-4 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/15 transition-all">' + escHtml(t('sports_browse')) + '</button></div>';
    return;
  }
  box.innerHTML = groups.map((g) =>
    '<div class="px-1 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">' + escHtml(g.lg.full) + '</div>'
    + g.teams.map((tm) =>
      '<div class="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.04] hover:bg-gray-100 dark:hover:bg-white/[0.08] cursor-pointer transition-colors" data-favopen="' + g.lg.key + '">'
      + (tm.logo ? '<img src="' + escHtml(tm.logo) + '" alt="" class="w-6 h-6 object-contain shrink-0">' : '<span class="w-6 h-6 rounded-full bg-gray-200 dark:bg-white/10 flex items-center justify-center text-[10px] font-bold text-gray-400 shrink-0">' + escHtml((tm.name || '?').trim().charAt(0).toUpperCase()) + '</span>')
      + '<span class="text-sm font-medium text-gray-700 dark:text-gray-200 truncate flex-1">' + escHtml(tm.name || t('sports_fav_team')) + '</span>'
      + '<button type="button" data-favdel="' + g.lg.key + ':' + escHtml(tm.id) + '" aria-label="' + escHtml(t('fav_remove').replace('{team}', tm.name || t('sports_fav_team'))) + '" class="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors"><i class="fa-solid fa-xmark text-[10px]"></i></button>'
      + '</div>').join('')
  ).join('');
}
(function gaidridFavTab() {
  const box = document.getElementById('sportsBody');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const browse = e.target && e.target.closest ? e.target.closest('[data-favbrowse]') : null;
    if (browse && box.contains(browse)) {
      sportsTab = 'matches';
      fetchSports();
      return;
    }
    const del = e.target && e.target.closest ? e.target.closest('[data-favdel]') : null;
    if (del && box.contains(del)) {
      e.stopPropagation();
      const parts = (del.getAttribute('data-favdel') || '').split(':');
      const arr = ((state.sportsFav || {})[parts[0]] || []).filter((t) => t && String(t.id) !== parts[1]);
      state.sportsFav = state.sportsFav || {};
      state.sportsFav[parts[0]] = arr;
      renderFavTab();
      refreshSportsHome();
      if (window.GaidridSave) window.GaidridSave();
      return;
    }
    const row = e.target && e.target.closest ? e.target.closest('[data-favopen]') : null;
    if (row && box.contains(row)) {
      state.sportsLeague = row.getAttribute('data-favopen');
      sportsTab = 'matches';
      fetchSports();
    }
  });
})();
(function gaidridSportsSettings() {
  const dr = document.getElementById('defLeagueRow');
  if (dr) {
    dr.innerHTML = SPORTS_LEAGUES.map((l) =>
      '<button type="button" data-defleague="' + l.key + '" class="px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border">' + l.label + '</button>'
    ).join('');
    dr.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-defleague]') : null;
      if (!b || !dr.contains(b)) return;
      state.sportsLeague = b.getAttribute('data-defleague');
      paintSportsSettings();
      refreshSportsHome();
    });
  }
  const ab = document.getElementById('sportsAutoBtn');
  if (ab) ab.addEventListener('click', () => {
    state.sportsAuto = !(state.sportsAuto !== false);
    paintToggle(ab, document.getElementById('sportsAutoCircle'), state.sportsAuto !== false);
  });
  const fb = document.getElementById('sportsFinishedBtn');
  if (fb) fb.addEventListener('click', () => {
    state.sportsShowFinished = !(state.sportsShowFinished !== false);
    paintToggle(fb, document.getElementById('sportsFinishedCircle'), state.sportsShowFinished !== false);
    repaintSports();
  });
  // Initial paint deferred: `state` is defined by app.js, which loads after
  // this file. syncSettingsUI() re-paints these controls after the stored-prefs
  // restore, so an early paint from defaults would be overwritten anyway.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintSportsSettings);
  else paintSportsSettings();
})();

/* ---- Team meta cache (names+logos persist across sessions) ---- */
const sportsMetaCache = {};
const SPORTS_META_KEY = 'gaidrid-teammeta-v1';
function sportsMetaStoreGet() {
  return new Promise((res) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get(SPORTS_META_KEY, (r) => res((r && r[SPORTS_META_KEY]) || {}));
      } else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(SPORTS_META_KEY, (r) => res((r && r[SPORTS_META_KEY]) || {}));
      } else {
        try { res(JSON.parse(localStorage.getItem(SPORTS_META_KEY) || '{}')); } catch (e) { res({}); }
      }
    } catch (e) { res({}); }
  });
}
function sportsMetaStorePut(leagueKey, fresh) {
  sportsMetaStoreGet().then((all) => {
    all[leagueKey] = Object.assign(all[leagueKey] || {}, fresh);
    const payload = {};
    payload[SPORTS_META_KEY] = all;
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) chrome.storage.sync.set(payload, () => {});
      else if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) chrome.storage.local.set(payload, () => {});
      else { try { localStorage.setItem(SPORTS_META_KEY, JSON.stringify(all)); } catch (e) {} }
    } catch (e) {}
  }).catch(() => {});
}
