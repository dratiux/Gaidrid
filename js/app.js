// State Management
const NEWS_DEFAULTS = [
    { name: 'Hacker News', url: 'https://news.ycombinator.com/rss', builtin: true },
    { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', builtin: true },
    { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/rss.xml', builtin: true },
    { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss', builtin: true },
    { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', builtin: true },
    { name: 'NPR News', url: 'https://feeds.npr.org/1001/rss.xml', builtin: true }
];
const state = {
            use24Hour: false,
            showSeconds: false,
            showDate: true,
            showGreeting: true,
            showWeather: true,
            showCondition: true,
            weatherLocation: 'Cairo',
            isCelsius: true,
            tempC: 28,
            weatherCode: 0,
            isDay: 1, // 1 for day, 0 for night
            // Live weather details. Not in collectPrefs/SYNC_KEYS: they are
            // derived from the provider on every fetch, never persisted.
            wxStatus: 'loading', // loading | ready | unavailable | error
            wxFeelsC: null, wxHumidity: null, wxHighC: null, wxLowC: null,
            wxWindKmh: null, wxWindDeg: null, wxPrecip: null,
            wxDisplayLocation: '',
            searchEngine: 'google',
            searchMode: 'all',
            userName: '',
            useGeolocation: false,
            geoLat: null,
            geoLon: null,
            geoAt: 0,
            notes: '',
            history: [],
            // Permission-backed home widgets start off: a fresh install must
            // not show dashed "Enable…" placeholders for sections it never
            // turned on. Each is opt-in from Settings (which asks for its
            // permission) or a workspace template.
            showTopSites: false,
            themeMode: 'auto',
            accent: 'blue',
            bgStyle: 'auto', bgWatermark: true, bgOpacity: 0.08,
            autoNight: false,
            autoNightStart: '22:00',
            autoNightEnd: '07:00',
            sportsLeague: 'ucl',
            sportsDay: 0,
            sportsFav: {},
            sportsAuto: true,
            sportsShowFinished: true,
            pomoNotify: true,
            pomoEndsAt: 0, pomoMode: 'focus', pomoRunning: false, pomoDuration: 25,
            newsFeeds: JSON.parse(JSON.stringify(NEWS_DEFAULTS)),
            newsAuto: true,
            newsRead: [],
            newsFilter: 'all',
            newsFontStep: 0,
            lang: 'auto',
            sectionOrder: ['clock', 'search', 'topsites', 'bookmarks', 'workspaces', 'dashboard'],
            showClock: true,
            showSearch: true,
            showQuote: true,
            showBookmarks: false,
            showWorkspaces: false,
            showDashboard: false,
            workspaces: [],
            tasks: [],
            activeTask: null,
            pomoStats: {},
            palettePerm: 'unknown',
            // Three real defaults; the drawer's editor adds the rest.
            apps: [
                { id: '1', title: 'YouTube', url: 'https://youtube.com', icon: 'fa-brands fa-youtube', color: 'bg-red-50 text-google-red dark:bg-red-950/40' },
                { id: '2', title: 'GitHub', url: 'https://github.com', icon: 'fa-brands fa-github', color: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100' },
                { id: '3', title: 'X / Twitter', url: 'https://x.com', icon: 'fa-brands fa-x-twitter', color: 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100' }
            ]
        };

        // Command Center permissions are installation-local: re-derived from
        // permissions.contains on load and never saved into portable prefs.
        // permSync records confirmed contains() observations and derives the
        // deprecated combined state.palettePerm from them; the imported legacy
        // value is never an authority. Generations prevent stale async results.
        const palPerms = { tabs: 'unknown', bookmarks: 'unknown' };
        const permSync = createPermSync();

        // Engine table, modes and bangs live in js/search.js (loaded first).
        let visibleModes = modesList;

        // DOM Elements Initialization
        const bgWatermarkImg = document.getElementById('bgWatermark');
        let offlineMode = false;       // true while the connection is down (dino screen)
        let dinoMoon = null;           // game's moon state (inverted XOR system dark), follows while offline
        let dinoWatermark = false;     // dino.svg currently shown as watermark

        // Side panel context (sidepanel.html frames this page with ?sidepanel=1):
        // navigation must open a new tab instead of replacing the panel.
        const IS_PANEL = /[?&]sidepanel=1/.test(location.search);
        function navTo(url) {
            if (IS_PANEL) window.open(url, '_blank', 'noopener');
            else window.location.href = url;
        }
        const digitalClock = document.getElementById('digitalClock');
        const digitalDate = document.getElementById('digitalDate');
        const digitalGreeting = document.getElementById('digitalGreeting');
        const searchForm = document.getElementById('searchForm');
        const searchInput = document.getElementById('searchInput');
        const clearSearchBtn = document.getElementById('clearSearchBtn');
        const voiceSearchBtn = document.getElementById('voiceSearchBtn');
        const engineReel = document.getElementById('engineReel');
        const engineArrowUp = document.getElementById('engineArrowUp');
        const engineArrowDown = document.getElementById('engineArrowDown');
        const modeReel = document.getElementById('modeReel');
        const arrowUp = document.getElementById('arrowUp');
        const arrowDown = document.getElementById('arrowDown');
        const suggestionsBox = document.getElementById('suggestionsBox');
        const suggestionsList = document.getElementById('suggestionsList');
        const appsDrawerBtn = document.getElementById('appsDrawerBtn');
        const closeDrawerBtn = document.getElementById('closeDrawerBtn');
        const appsDrawer = document.getElementById('appsDrawer');
        const appsOverlay = document.getElementById('appsOverlay');
        const appsGrid = document.getElementById('appsGrid');
        const addAppForm = document.getElementById('addAppForm');
        const appTitleInput = document.getElementById('appTitleInput');
        const appUrlInput = document.getElementById('appUrlInput');
        const appIconInput = document.getElementById('appIconInput');
        const openAddAppBtn = document.getElementById('openAddAppBtn');
        const closeAddAppBtn = document.getElementById('closeAddAppBtn');
        const cancelAddAppBtn = document.getElementById('cancelAddAppBtn');
        const closeVoiceBtn = document.getElementById('closeVoiceBtn');
        const voiceStatusText = document.getElementById('voiceStatusText');
        const settingsBtn = document.getElementById('settingsBtn');
        const infoBtn = document.getElementById('infoBtn');
        const closeSettingsBtn = document.getElementById('closeSettingsBtn');
        const showWeatherBtn = document.getElementById('showWeatherBtn');
        const weatherToggleCircle = document.getElementById('weatherToggleCircle');
        const showConditionBtn = document.getElementById('showConditionBtn');
        const conditionToggleCircle = document.getElementById('conditionToggleCircle');

        const weatherCodeMap = {
            0: { day: { label: 'Sunny', icon: 'fa-sun', color: 'text-amber-400 animate-spin-slow' }, night: { label: 'Clear Night', icon: 'fa-moon', color: 'text-indigo-300' } },
            1: { day: { label: 'Mainly Clear', icon: 'fa-cloud-sun', color: 'text-amber-300' }, night: { label: 'Mostly Clear', icon: 'fa-cloud-moon', color: 'text-slate-300' } },
            2: { day: { label: 'Partly Cloudy', icon: 'fa-cloud-sun', color: 'text-sky-400' }, night: { label: 'Partly Cloudy', icon: 'fa-cloud-moon', color: 'text-slate-400' } },
            3: { day: { label: 'Overcast', icon: 'fa-cloud', color: 'text-gray-400' }, night: { label: 'Overcast', icon: 'fa-cloud', color: 'text-gray-400' } },
            45: { day: { label: 'Foggy', icon: 'fa-smog', color: 'text-gray-400' }, night: { label: 'Foggy', icon: 'fa-smog', color: 'text-gray-400' } },
            48: { day: { label: 'Icy Fog', icon: 'fa-smog', color: 'text-cyan-300' }, night: { label: 'Icy Fog', icon: 'fa-smog', color: 'text-cyan-300' } },
            51: { day: { label: 'Light Drizzle', icon: 'fa-cloud-rain', color: 'text-sky-400' }, night: { label: 'Light Drizzle', icon: 'fa-cloud-rain', color: 'text-sky-400' } },
            53: { day: { label: 'Drizzle', icon: 'fa-cloud-rain', color: 'text-blue-400' }, night: { label: 'Drizzle', icon: 'fa-cloud-rain', color: 'text-blue-400' } },
            55: { day: { label: 'Heavy Drizzle', icon: 'fa-cloud-showers-heavy', color: 'text-blue-500' }, night: { label: 'Heavy Drizzle', icon: 'fa-cloud-showers-heavy', color: 'text-blue-500' } },
            56: { day: { label: 'Freezing Drizzle', icon: 'fa-snowflake', color: 'text-cyan-300' }, night: { label: 'Freezing Drizzle', icon: 'fa-snowflake', color: 'text-cyan-300' } },
            57: { day: { label: 'Heavy Freezing Drizzle', icon: 'fa-snowflake', color: 'text-cyan-400' }, night: { label: 'Heavy Freezing Drizzle', icon: 'fa-snowflake', color: 'text-cyan-400' } },
            61: { day: { label: 'Slight Rain', icon: 'fa-cloud-rain', color: 'text-blue-400' }, night: { label: 'Slight Rain', icon: 'fa-cloud-rain', color: 'text-blue-400' } },
            63: { day: { label: 'Moderate Rain', icon: 'fa-cloud-showers-heavy', color: 'text-[#1a73e8]' }, night: { label: 'Moderate Rain', icon: 'fa-cloud-showers-heavy', color: 'text-[#1a73e8]' } },
            65: { day: { label: 'Heavy Rain', icon: 'fa-cloud-showers-water', color: 'text-blue-600' }, night: { label: 'Heavy Rain', icon: 'fa-cloud-showers-water', color: 'text-blue-600' } },
            66: { day: { label: 'Freezing Rain', icon: 'fa-snowflake', color: 'text-cyan-300' }, night: { label: 'Freezing Rain', icon: 'fa-snowflake', color: 'text-cyan-300' } },
            67: { day: { label: 'Heavy Freezing Rain', icon: 'fa-snowflake', color: 'text-cyan-400' }, night: { label: 'Heavy Freezing Rain', icon: 'fa-snowflake', color: 'text-cyan-400' } },
            71: { day: { label: 'Slight Snow', icon: 'fa-snowflake', color: 'text-sky-200' }, night: { label: 'Slight Snow', icon: 'fa-snowflake', color: 'text-sky-200' } },
            73: { day: { label: 'Snow Fall', icon: 'fa-snowflake', color: 'text-sky-300' }, night: { label: 'Snow Fall', icon: 'fa-snowflake', color: 'text-sky-300' } },
            75: { day: { label: 'Heavy Snow', icon: 'fa-snowflake', color: 'text-blue-100' }, night: { label: 'Heavy Snow', icon: 'fa-snowflake', color: 'text-blue-100' } },
            77: { day: { label: 'Snow Grains', icon: 'fa-snowflake', color: 'text-sky-200' }, night: { label: 'Snow Grains', icon: 'fa-snowflake', color: 'text-sky-200' } },
            80: { day: { label: 'Rain Showers', icon: 'fa-cloud-sun-rain', color: 'text-blue-400' }, night: { label: 'Rain Showers', icon: 'fa-cloud-moon-rain', color: 'text-indigo-400' } },
            81: { day: { label: 'Heavy Showers', icon: 'fa-cloud-showers-heavy', color: 'text-blue-500' }, night: { label: 'Heavy Showers', icon: 'fa-cloud-showers-heavy', color: 'text-blue-500' } },
            82: { day: { label: 'Violent Showers', icon: 'fa-cloud-showers-water', color: 'text-blue-700' }, night: { label: 'Violent Showers', icon: 'fa-cloud-showers-water', color: 'text-blue-700' } },
            85: { day: { label: 'Snow Showers', icon: 'fa-snowflake', color: 'text-sky-200' }, night: { label: 'Snow Showers', icon: 'fa-snowflake', color: 'text-sky-200' } },
            86: { day: { label: 'Heavy Snow Showers', icon: 'fa-snowflake', color: 'text-sky-300' }, night: { label: 'Heavy Snow Showers', icon: 'fa-snowflake', color: 'text-sky-300' } },
            95: { day: { label: 'Thunderstorm', icon: 'fa-cloud-bolt', color: 'text-amber-500' }, night: { label: 'Thunderstorm', icon: 'fa-cloud-bolt', color: 'text-purple-400' } },
            96: { day: { label: 'Thunderstorm & Hail', icon: 'fa-cloud-bolt', color: 'text-purple-400' }, night: { label: 'Thunderstorm & Hail', icon: 'fa-cloud-bolt', color: 'text-purple-400' } },
            99: { day: { label: 'Heavy Thunderstorm', icon: 'fa-bolt-lightning', color: 'text-red-500' }, night: { label: 'Heavy Thunderstorm', icon: 'fa-bolt-lightning', color: 'text-red-500' } }
        };

        // One provider, one request shape, one place that applies the response.
        // The panel never fetches on open: it renders this latest live state.
        function setWeatherStatus(status) {
            state.wxStatus = status;
            updateWeatherUI();
        }

        function applyWeatherData(data, locationText) {
            const fields = wxExtract(data);
            if (fields.tempC === null || fields.weatherCode === null) return false;
            state.tempC = fields.tempC;
            state.weatherCode = fields.weatherCode;
            state.isDay = fields.isDay;
            state.wxFeelsC = fields.feelsLike;
            state.wxHumidity = fields.humidity;
            state.wxHighC = fields.highC;
            state.wxLowC = fields.lowC;
            state.wxWindKmh = fields.windKmh;
            state.wxWindDeg = fields.windDeg;
            state.wxPrecip = fields.precipitation;
            state.wxForecast = Array.isArray(fields.forecast) ? fields.forecast : [];
            if (locationText) {
                state.wxDisplayLocation = locationText;
                const el = document.getElementById('weatherLocation');
                if (el) { el.textContent = locationText; el.classList.remove('hidden'); }
            }
            setWeatherStatus('ready');
            return true;
        }

        async function fetchLiveWeather(city, fromGeo) {
            if (state.useGeolocation && !fromGeo && typeof navigator !== 'undefined' && navigator.geolocation) {
                fetchGeoWeather(false);
                return;
            }
            if (!city) return;
            setWeatherStatus('loading');
            try {
                // 1. Geocoding API to get precise lat/lon for the city
                const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
                const geoRes = await fetch(geoUrl);
                const geoData = await geoRes.json();

                if (!geoData.results || geoData.results.length === 0) {
                    setWeatherStatus('unavailable');
                    return;
                }

                const { latitude, longitude, name, country } = geoData.results[0];
                const displayLocation = country ? `${name}, ${country}` : name;
                state.weatherLocation = name;

                // 2. Forecast API: current conditions + today's range in one call
                const weatherRes = await fetch(wxApiUrl(latitude, longitude));
                const weatherData = await weatherRes.json();
                if (!applyWeatherData(weatherData, displayLocation)) setWeatherStatus('unavailable');
            } catch (err) {
                console.error('Failed to fetch weather:', err);
                setWeatherStatus('error');
            }
        }

        function updateWeatherUI() {
            const ready = state.wxStatus === 'ready';
            const entry = weatherCodeMap[state.weatherCode] || weatherCodeMap[0];
            const isDaytime = state.isDay === 1;
            const info = entry[isDaytime ? 'day' : 'night'] || entry.day || { label: 'Clear', icon: 'fa-sun', color: 'text-amber-400' };
            // Never show a condition icon when data is absent, loading or failed.
            // Failure is its own state (bolt cloud, amber), not a cloudy day.
            const failed = state.wxStatus === 'error' || state.wxStatus === 'unavailable';
            const neutral = state.wxStatus === 'loading'
                ? { icon: 'fa-circle-notch animate-spin', color: 'text-gray-400' }
                : failed ? { icon: 'fa-cloud-bolt', color: 'text-amber-500' }
                : { icon: 'fa-cloud', color: 'text-gray-400' };
            const view = ready ? info : neutral;
            const label = ready ? wxLabel(info.label) : '';
            const temp = ready ? wxFormatTemp(state.tempC, state.isCelsius) : '—';

            const conditionEl = document.getElementById('weatherCondition');
            if (conditionEl) conditionEl.textContent = label;

            // Temperature is readable without opening the panel.
            const compact = document.getElementById('weatherTempCompact');
            if (compact) {
                // Keep the capsule width stable when data is missing.
                compact.textContent = ready ? temp : (state.wxStatus === 'loading' ? '…' : '--');
                compact.classList.remove('hidden');
            }
            const trigger = document.getElementById('weatherWidget');
            if (trigger) {
                trigger.setAttribute('data-weather-status', state.wxStatus);
                trigger.classList.toggle('weather-trigger-error', failed);
            }

            if (typeof GaidridWeatherPanel !== 'undefined') {
                const loc = (state.lang && state.lang !== 'auto') ? state.lang : (String(navigator.language || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en');
                const forecast = (state.wxForecast || []).map((d) => {
                    const entryF = weatherCodeMap[d.code] || weatherCodeMap[0];
                    const infoF = (entryF && entryF.day) || { icon: 'fa-cloud', color: 'text-gray-400' };
                    let labelF = '';
                    try {
                        if (d.date) labelF = new Date(d.date + 'T12:00:00').toLocaleDateString(loc, { weekday: 'short' });
                    } catch (e) {}
                    return {
                        label: labelF,
                        icon: infoF.icon + ' ' + infoF.color,
                        high: wxFormatTemp(d.highC, state.isCelsius),
                        low: wxFormatTemp(d.lowC, state.isCelsius)
                    };
                });
                GaidridWeatherPanel.render({
                    status: state.wxStatus,
                    icon: `${view.icon} ${view.color}`,
                    condition: label,
                    temp: temp,
                    location: state.wxDisplayLocation || state.weatherLocation || '',
                    details: wxDetailValues({
                        feelsLike: state.wxFeelsC, humidity: state.wxHumidity,
                        highC: state.wxHighC, lowC: state.wxLowC,
                        windKmh: state.wxWindKmh, windDeg: state.wxWindDeg
                    }, state.isCelsius),
                    forecast: forecast
                });
            }
        }

        // Automatic Weather Refresh Timers & Visibility Handlers
        // 1. Refresh every 10 minutes automatically
        setInterval(() => {
            if (state.weatherLocation) {
                fetchLiveWeather(state.weatherLocation);
            }
        }, 10 * 60 * 1000);

        // 2. Refresh immediately when switching back to tab
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && state.weatherLocation) {
                fetchLiveWeather(state.weatherLocation);
            }
        });

        // Weather location input: one 'input' listener (this used to be
        // registered twice — the merge keeps every original effect): keep
        // state in sync, mirror the text into the weather widget (hide when
        // emptied), debounce the live fetch, and drive city suggestions.
        let weatherFetchTimeout;
        const weatherLocationInput = document.getElementById('weatherLocationInput');
        if (weatherLocationInput) {
            const weatherLocation = document.getElementById('weatherLocation');
            weatherLocationInput.addEventListener('input', (e) => {
                const loc = e.target.value.trim();
                state.weatherLocation = loc;
                if (loc) {
                    state.wxDisplayLocation = loc;
                    if (weatherLocation) {
                        weatherLocation.textContent = loc;
                        weatherLocation.classList.remove('hidden');
                    }
                } else {
                    state.wxDisplayLocation = '';
                    if (weatherLocation) weatherLocation.classList.add('hidden');
                }
                clearTimeout(weatherFetchTimeout);
                if (loc) {
                    weatherFetchTimeout = setTimeout(() => {
                        fetchLiveWeather(loc);
                    }, 500);
                }
                showCitySuggestions(e.target.value);
            });

            weatherLocationInput.addEventListener('focus', () => {
                if (weatherLocationInput.value.trim()) {
                    showCitySuggestions(weatherLocationInput.value);
                }
            });
        }

        // The compact icon opens the details panel (wired in weather-panel.js).
        // Manual refresh now lives inside that panel and uses the same fetch
        // path, so no refresh behaviour is lost when the widget was relocated.
        function refreshWeather() {
            if (state.useGeolocation) fetchGeoWeather(true);
            else fetchLiveWeather(state.weatherLocation || 'Cairo', true);
        }
        document.addEventListener('gaidrid:weather-refresh', refreshWeather);

        // Initialize Live Weather on Load
        fetchLiveWeather(state.weatherLocation);
        const unitC = document.getElementById('unitC');
        const unitF = document.getElementById('unitF');

        // Clock Control Elements
        const clockFormatBtn = document.getElementById('clockFormatBtn');
        const clockToggleCircle = document.getElementById('clockToggleCircle');
        const showSecondsBtn = document.getElementById('showSecondsBtn');
        const secondsToggleCircle = document.getElementById('secondsToggleCircle');
        const showDateBtn = document.getElementById('showDateBtn');
        const dateToggleCircle = document.getElementById('dateToggleCircle');
        const showGreetingBtn = document.getElementById('showGreetingBtn');
        const greetingToggleCircle = document.getElementById('greetingToggleCircle');

        function updateClock() {
            const now = new Date();
            // Latin digits and a separate period span: Arabic-Indic digits stay
            // for other readouts, but the clock reads cleanly in both languages.
            const c = formatClock(now.getHours(), now.getMinutes(), now.getSeconds(),
                state.use24Hour, state.showSeconds);
            digitalClock.textContent = c.time;
            if (c.period) {
                const period = document.createElement('span');
                period.className = 'clock-period';
                period.dir = 'rtl';
                period.textContent = t(c.period);
                digitalClock.appendChild(period);
            }

            // Date Visibility
            if (state.showDate) {
                digitalDate.classList.remove('hidden');
                const options = { weekday: 'long', day: 'numeric', month: 'short' };
                digitalDate.textContent = now.toLocaleDateString(localeTag(), options);
            } else {
                digitalDate.classList.add('hidden');
            }

            // Contextual Greeting
            if (state.showGreeting) {
                digitalGreeting.classList.remove('hidden');
                let greeting = t('greet_morning');
                const currentHour = now.getHours();
                if (currentHour >= 12 && currentHour < 17) greeting = t('greet_afternoon');
                else if (currentHour >= 17 || currentHour < 5) greeting = t('greet_evening');
                const nm = (state.userName || '').trim();
                digitalGreeting.textContent = nm ? greeting + ', ' + nm : greeting;
            } else {
                digitalGreeting.classList.add('hidden');
            }
        }

        setInterval(updateClock, 1000);
        updateClock();

        // Clock Event Listeners
        clockFormatBtn.addEventListener('click', () => {
            state.use24Hour = !state.use24Hour;
            syncSettingsUI();
        });

        showSecondsBtn.addEventListener('click', () => {
            state.showSeconds = !state.showSeconds;
            syncSettingsUI();
        });

        showDateBtn.addEventListener('click', () => {
            state.showDate = !state.showDate;
            syncSettingsUI();
        });

        showGreetingBtn.addEventListener('click', () => {
            state.showGreeting = !state.showGreeting;
            syncSettingsUI();
        });

        const showQuoteBtn = document.getElementById('showQuoteBtn');
        if (showQuoteBtn) showQuoteBtn.addEventListener('click', () => {
            state.showQuote = !state.showQuote;
            syncSettingsUI();
        });

        // Weather Customization Handlers
        showWeatherBtn.addEventListener('click', () => {
            state.showWeather = !state.showWeather;
            syncSettingsUI();
        });

        showConditionBtn.addEventListener('click', () => {
            state.showCondition = !state.showCondition;
            syncSettingsUI();
        });

        // Popular City Suggestions List & Auto-complete
        const popularCities = [
            'Alexandria', 'Cairo', 'Giza', 'Luxor', 'Aswan', 'Sharm El Sheikh', 'Hurghada',
            'London', 'New York', 'Paris', 'Tokyo', 'Dubai', 'Riyadh', 'Istanbul', 'Berlin',
            'Rome', 'Madrid', 'Toronto', 'Sydney', 'Barcelona', 'Amsterdam', 'Singapore',
            'Los Angeles', 'Chicago', 'Miami', 'Seoul', 'Bangkok', 'Beijing', 'Vienna'
        ];

        const citySuggestionsBox = document.getElementById('citySuggestionsBox');
        const citySuggestionsList = document.getElementById('citySuggestionsList');

        function showCitySuggestions(query) {
            if (!citySuggestionsBox || !citySuggestionsList) return;
            const matches = popularCities.filter(c => c.toLowerCase().includes(query.toLowerCase()));
            if (matches.length === 0 || !query.trim()) {
                citySuggestionsBox.classList.add('hidden');
                return;
            }
            citySuggestionsList.innerHTML = matches.map(city => `
                <div class="city-suggestion-item px-3.5 py-2 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer text-xs text-gray-700 dark:text-gray-200 flex items-center justify-between transition-colors">
                    <span>${city}</span>
                    <i class="fa-solid fa-location-dot text-[10px] text-google-blue/70"></i>
                </div>
            `).join('');
            citySuggestionsBox.classList.remove('hidden');

            document.querySelectorAll('.city-suggestion-item').forEach(item => {
                item.addEventListener('click', () => {
                    const selectedCity = item.querySelector('span').textContent;
                    if (weatherLocationInput) weatherLocationInput.value = selectedCity;
                    state.weatherLocation = selectedCity;
                    citySuggestionsBox.classList.add('hidden');
                    // Fetch new city weather immediately on selection
                    fetchLiveWeather(selectedCity);
                });
            });
        }

        // Close city suggestions on outside click
        document.addEventListener('click', (e) => {
            if (weatherLocationInput && citySuggestionsBox && !weatherLocationInput.contains(e.target) && !citySuggestionsBox.contains(e.target)) {
                citySuggestionsBox.classList.add('hidden');
            }
        });

        // Engine Reel Lists
        const enginesList = ['google', 'youtube', 'bing', 'duckduckgo', 'brave', 'yahoo', 'ecosia'];

        // One detent is exactly one item. Derive it from the rendered item so
        // mobile's shorter reels step correctly instead of using 48px blindly.
        function reelStep(el) {
            const item = el && el.firstElementChild;
            const h = item ? item.getBoundingClientRect().height : 0;
            return h > 0 ? h : 48;
        }

        function updateEngineReelArrows() {
            if (!engineArrowUp || !engineArrowDown) return;
            const currentIndex = enginesList.indexOf(state.searchEngine);

            if (currentIndex <= 0) {
                engineArrowUp.classList.add('hidden');
            } else {
                engineArrowUp.classList.remove('hidden');
            }

            if (currentIndex >= enginesList.length - 1) {
                engineArrowDown.classList.add('hidden');
            } else {
                engineArrowDown.classList.remove('hidden');
            }
        }

        function updateInputPlaceholder() {
            const engineName = engineConfig[state.searchEngine]?.name || 'Google';
            const fill = (s) => s.replace('{engine}', engineName);
            if (state.searchMode === 'all') {
                const narrow = typeof window !== 'undefined' && window.matchMedia
                    && window.matchMedia('(max-width: 419px)').matches;
                searchInput.placeholder = narrow ? t('search_ph_short') : fill(t('search_ph'));
            } else if (state.searchMode === 'news') {
                searchInput.placeholder = fill(t('search_ph_news'));
            } else if (state.searchMode === 'maps') {
                searchInput.placeholder = fill(t('search_ph_maps'));
            } else if (state.searchMode === 'images') {
                searchInput.placeholder = fill(t('search_ph_images'));
            } else if (state.searchMode === 'videos') {
                searchInput.placeholder = fill(t('search_ph_videos'));
            }
        }

        window.addEventListener('resize', updateInputPlaceholder, { passive: true });

        function setSearchEngine(engineKey, scrollReel = true) {
            if (!engineConfig[engineKey]) return;
            state.searchEngine = engineKey;

            // Update background watermark with smooth fade (assets/engines)
            if (bgWatermarkImg && !offlineMode) {
                const icons = (window.GaidridConfig && window.GaidridConfig.engineIcons) || {};
                swapWatermark(bgWatermarkImg,
                    icons[engineKey] || ('assets/engines/' + engineKey + '.svg'),
                    (engineConfig[engineKey] && engineConfig[engineKey].name) || engineKey);
            }

            // Update Placeholder
            updateInputPlaceholder();

            // Update Arrow Limits
            updateEngineReelArrows();

            // Hide result-type modes this engine doesn't support
            const supported = engineConfig[engineKey].modes || modesList;
            visibleModes = supported;
            document.querySelectorAll('#modeReel [data-mode]').forEach((el) => {
                el.classList.toggle('hidden', !supported.includes(el.getAttribute('data-mode')));
            });
            // Re-align reel/badge to the visible mode set (may shift when maps is hidden)
            setSearchMode(supported.includes(state.searchMode) ? state.searchMode : 'all', true);

            // Scroll Reel to centered mode element if triggered programmatically
            if (scrollReel && engineReel) {
                const targetIdx = enginesList.indexOf(engineKey);
                if (targetIdx !== -1) {
                    engineReel.scrollTo({
                        top: targetIdx * reelStep(engineReel),
                        behavior: 'smooth'
                    });
                }
            }
        }

        updateEngineReelArrows();

        // Exposed for top-level features (command palette) living outside this scope.
        window.GaidridEngineName = function () {
            try { return (engineConfig[state.searchEngine] || {}).name || 'Google'; } catch (e) { return 'Google'; }
        };


        // Quantized wheel: one detent = exactly one item (no more double-skip)
        let engineWheelAcc = 0;
        let engineWheelLock = false;
        let engineWheelLast = 0;
        function engineStep(dir) {
            const max = enginesList.length - 1;
            const step = reelStep(engineReel);
            const next = Math.min(Math.max(Math.round(engineReel.scrollTop / step) + dir, 0), max);
            engineReel.scrollTo({ top: next * step, behavior: 'smooth' });
        }

        if (engineReel) {
            engineReel.addEventListener('wheel', (e) => {
                e.preventDefault();
                const now = Date.now();
                const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
                if (now - engineWheelLast > 800) engineWheelAcc = 0;
                engineWheelLast = now;
                engineWheelAcc += d;
                if (engineWheelLock) return;
                engineWheelLock = true;
                const run = () => {
                    if (Math.abs(engineWheelAcc) >= 25) {
                        engineStep(engineWheelAcc > 0 ? 1 : -1);
                        engineWheelAcc = 0;
                        setTimeout(run, 170);
                    } else { engineWheelLock = false; }
                };
                run();
            }, { passive: false });
        }

        // Settle state after drag release / wheel steps
        if (engineReel) {
            let engineSettleTimeout;
            engineReel.addEventListener('scroll', () => {
                clearTimeout(engineSettleTimeout);
                engineSettleTimeout = setTimeout(() => {
                    const index = Math.round(engineReel.scrollTop / reelStep(engineReel));
                    const activeEngine = enginesList[Math.min(Math.max(index, 0), enginesList.length - 1)];
                    if (activeEngine && activeEngine !== state.searchEngine) {
                        setSearchEngine(activeEngine, false);
                    }
                }, 180);
            });
        }

        // Click engine item in reel (delegated: covers custom engines added later)
        if (engineReel) engineReel.addEventListener('click', (e) => {
            const item = e.target && e.target.closest ? e.target.closest('[data-engine]') : null;
            if (!item || !engineReel.contains(item)) return;
            e.stopPropagation();
            setSearchEngine(item.getAttribute('data-engine'), true);
            searchInput.focus();
        });

        // Mouse Drag Support for Engine Reel
        let isEngineDragging = false;
        let startEngineY, engineScrollTop;

        if (engineReel) {
            engineReel.addEventListener('mousedown', (e) => {
                isEngineDragging = true;
                startEngineY = e.pageY - engineReel.offsetTop;
                engineScrollTop = engineReel.scrollTop;
            });

            engineReel.addEventListener('mouseleave', () => isEngineDragging = false);
            engineReel.addEventListener('mouseup', () => {
                isEngineDragging = false;
                const step = reelStep(engineReel);
                engineReel.scrollTo({ top: Math.round(engineReel.scrollTop / step) * step, behavior: 'smooth' });
            });

            engineReel.addEventListener('mousemove', (e) => {
                if(!isEngineDragging) return;
                e.preventDefault();
                const y = e.pageY - engineReel.offsetTop;
                const walk = (y - startEngineY) * 1.5;
                engineReel.scrollTop = engineScrollTop - walk;
            });
        }

        // Mode Reel Drag & Scroll Sync
        function updateReelArrows() {
            if (!arrowUp || !arrowDown) return;
            const currentIndex = visibleModes.indexOf(state.searchMode);

            // Hide Up Arrow when at top item ('all')
            if (currentIndex <= 0) {
                arrowUp.classList.add('hidden');
            } else {
                arrowUp.classList.remove('hidden');
            }

            // Hide Down Arrow at last visible item
            if (currentIndex >= visibleModes.length - 1) {
                arrowDown.classList.add('hidden');
            } else {
                arrowDown.classList.remove('hidden');
            }
        }

        function setSearchMode(mode, scrollReel = true) {
            state.searchMode = mode;
            
            // Update Placeholder
            updateInputPlaceholder();

            // Update arrow limits
            updateReelArrows();

            // Scroll Reel to centered mode element if triggered programmatically
            if (scrollReel && modeReel) {
                const targetIdx = visibleModes.indexOf(mode);
                if (targetIdx !== -1) {
                    modeReel.scrollTo({
                        top: targetIdx * reelStep(modeReel),
                        behavior: 'smooth'
                    });
                }
            }
        }

        // Initial setup for arrow limit visibility
        updateReelArrows();


        // Quantized wheel: one detent = exactly one item (no more double-skip)
        let modeWheelAcc = 0;
        let modeWheelLock = false;
        let modeWheelLast = 0;
        function modeStep(dir) {
            const max = visibleModes.length - 1;
            const step = reelStep(modeReel);
            const next = Math.min(Math.max(Math.round(modeReel.scrollTop / step) + dir, 0), max);
            modeReel.scrollTo({ top: next * step, behavior: 'smooth' });
        }

        
         modeReel.addEventListener('wheel', (e) => {
                e.preventDefault();
                const now = Date.now();
                const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
                if (now - modeWheelLast > 800) modeWheelAcc = 0;
                modeWheelLast = now;
                modeWheelAcc += d;
                if (modeWheelLock) return;
                modeWheelLock = true;
                const run = () => {
                    if (Math.abs(modeWheelAcc) >= 25) {
                        modeStep(modeWheelAcc > 0 ? 1 : -1);
                        modeWheelAcc = 0;
                        setTimeout(run, 170);
                    } else { modeWheelLock = false; }
                };
                run();
            }, { passive: false });
        

        // Settle state after drag release / wheel steps
        let modeSettleTimeout;
        modeReel.addEventListener('scroll', () => {
            clearTimeout(modeSettleTimeout);
            modeSettleTimeout = setTimeout(() => {
                const index = Math.round(modeReel.scrollTop / reelStep(modeReel));
                const activeMode = visibleModes[Math.min(Math.max(index, 0), visibleModes.length - 1)];
                if (activeMode && activeMode !== state.searchMode) {
                    setSearchMode(activeMode, false);
                }
            }, 180);
        });

        // Click direct mode item in reel
        document.querySelectorAll('#modeReel .mode-reel-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const mode = item.getAttribute('data-mode');
                setSearchMode(mode, true);
                searchInput.focus();
            });
        });

        // Mouse Drag Support for Reel
        let isDragging = false;
        let startY, scrollTop;

        modeReel.addEventListener('mousedown', (e) => {
            isDragging = true;
            startY = e.pageY - modeReel.offsetTop;
            scrollTop = modeReel.scrollTop;
        });

        modeReel.addEventListener('mouseleave', () => isDragging = false);
        modeReel.addEventListener('mouseup', () => {
            isDragging = false;
            const step = reelStep(modeReel);
            modeReel.scrollTo({ top: Math.round(modeReel.scrollTop / step) * step, behavior: 'smooth' });
        });

        modeReel.addEventListener('mousemove', (e) => {
            if(!isDragging) return;
            e.preventDefault();
            const y = e.pageY - modeReel.offsetTop;
            const walk = (y - startY) * 1.5;
            modeReel.scrollTop = scrollTop - walk;
        });

        // Set when the user explicitly picks a "... - Search" row for a URL-like
        // query; submit then searches it instead of visiting it.
        let forceSearchOnce = false;

        // isUrlLike + gotoUrl retired: url-like detection and navigation live
        // in js/search.js (isUrlLike global; decideSearch handles the nav).

        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const forceSearch = forceSearchOnce;
            forceSearchOnce = false;

            // Bangs ("!yt cats" → YouTube, saved engine untouched), URL-like
            // navigation and mode URL selection all live in decideSearch()
            // (js/search.js), unit-tested against this exact flow.
            const d = decideSearch(searchInput.value, state.searchEngine, state.searchMode, forceSearch);
            if (d.type !== 'search' && d.type !== 'nav') return;
            pushHistory(d.query);

            navTo(d.url);
        });

        // Search Input Suggestions Toggle. The render is debounced: fetch is
        // still aborted per render (refreshLiveSuggestions), and the input
        // event itself must not stall the clear button.
        let suggDebounce = null;
        searchInput.addEventListener('input', (e) => {
            const val = e.target.value;
            if (val.length > 0) {
                clearSearchBtn.classList.remove('hidden');
            } else {
                clearSearchBtn.classList.add('hidden');
                if (suggDebounce) { clearTimeout(suggDebounce); suggDebounce = null; }
                suggestionsBox.classList.add('hidden');
                return;
            }
            if (suggDebounce) clearTimeout(suggDebounce);
            const engine = state.searchEngine;
            withSuggestPermission(engine, function (ok) {
                if (!ok) { suggestPermissionDenied(engine); return; }
                if (!val.length || searchInput.value !== val) return;
                suggDebounce = setTimeout(function () { suggDebounce = null; showSuggestions(val); }, 150);
            });
        });

        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            clearSearchBtn.classList.add('hidden');
            suggestionsBox.classList.add('hidden');
            searchInput.focus();
        });

        // The pill advertises the palette shortcut; the hint is also a button.
        const paletteHint = document.getElementById('paletteHint');
        if (paletteHint) paletteHint.addEventListener('click', () => {
            if (typeof openPalette === 'function') openPalette();
        });

        let suggActive = -1;
        let suggSeq = 0;
        let suggCtl = null;

        // Live suggestions are cross-origin, so each engine's suggest host is
        // an optional host permission. It is requested on first use from the
        // input handler (a user gesture) and never widened to all sites.
        // Cache per engine: pending requests share one prompt.
        const suggPerm = Object.create(null);      // engine -> 'pending' | 'granted' | 'denied'
        const suggPermWait = Object.create(null);  // engine -> queued callbacks
        const suggPermNotified = Object.create(null);
        function withSuggestPermission(engine, cb) {
            const origin = typeof suggestOrigin === 'function' ? suggestOrigin(engine) : null;
            if (!origin || typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) {
                cb(true);
                return;
            }
            const cur = suggPerm[engine];
            if (cur === 'granted') { cb(true); return; }
            if (cur === 'denied') { cb(false); return; }
            if (cur === 'pending') {
                (suggPermWait[engine] = suggPermWait[engine] || []).push(cb);
                return;
            }
            suggPerm[engine] = 'pending';
            suggPermWait[engine] = [cb];
            const settle = function (ok) {
                suggPerm[engine] = ok ? 'granted' : 'denied';
                const wait = suggPermWait[engine] || [];
                suggPermWait[engine] = [];
                wait.forEach(function (fn) { try { fn(ok); } catch (e) {} });
            };
            try {
                chrome.permissions.request({ origins: [origin] }, function (granted) {
                    const err = chrome.runtime && chrome.runtime.lastError;
                    settle(!!granted && !err);
                });
            } catch (e) { settle(false); }
        }
        function suggestPermissionDenied(engine) {
            suggestionsBox.classList.add('hidden');
            if (suggPermNotified[engine]) return;
            suggPermNotified[engine] = true;
            if (typeof wsNotify === 'function') wsNotify(t('sugg_perm_denied'));
        }

        // Mouse takes over from keyboard: avoids two highlighted rows at once.
        if (suggestionsList) suggestionsList.addEventListener('mousemove', () => {
            if (suggActive !== -1) { suggActive = -1; paintSuggActive(); }
        });

        function escHtml(s) {
            return String(s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        }

        function suggEngineName() {
            return (engineConfig[state.searchEngine] && engineConfig[state.searchEngine].name) || 'Google';
        }

        function paintSuggActive() {
            document.querySelectorAll('.suggestion-item').forEach(function (el, i) {
                const on = i === suggActive;
                el.classList.toggle('sugg-active', on);
                // Keep the keyboard cursor visible while the dropdown scrolls;
                // mouse hover also moves suggActive, so only scroll when the
                // row is genuinely offscreen.
                if (on && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
            });
        }

        // Match highlighting: wrap the first case-insensitive occurrence of
        // needle in <mark>. Content is always HTML-escaped, so labels stay
        // XSS-safe (data-val carries the raw value for submit).
        function suggHighlight(text, needle) {
            const s = String(text);
            const n = String(needle || '');
            if (!n || s.toLowerCase() === n.toLowerCase()) return escHtml(s);
            const idx = s.toLowerCase().indexOf(n.toLowerCase());
            if (idx === -1) return escHtml(s);
            return escHtml(s.slice(0, idx)) + '<mark>' + escHtml(s.slice(idx, idx + n.length)) + '</mark>' + escHtml(s.slice(idx + n.length));
        }

        function rowFromText(text, query) {
            const engineName = suggEngineName();
            const suffix = t('sugg_search_for') + engineName;
            const isCalc = text.indexOf('= ') === 0;
            const content = isCalc ? text : text.replace(suffix, '');
            const isSuffixed = !isCalc && content !== text;
            const act = isCalc ? 'calc' : (isSuffixed ? 'search' : (isUrlLike(content) ? 'url' : 'search'));
            const icon = isCalc ? '<i class="fa-solid fa-calculator text-google-blue text-xs"></i>'
                : act === 'url' ? '<i class="fa-solid fa-globe text-gray-400 text-xs"></i>'
                : '<i class="fa-solid fa-magnifying-glass text-gray-400 text-xs"></i>';
            const label = isCalc ? escHtml(text)
                : suggHighlight(content, query) + (isSuffixed ? '<span class="sugg-suffix text-gray-400 dark:text-gray-500">' + escHtml(suffix) + '</span>' : '');
            return { act: act, content: content, icon: icon, label: label };
        }

        function rowHtml(r) {
            return '<div class="suggestion-item px-5 py-2.5 hover:bg-gray-50 dark:hover:bg-white/10 flex items-center gap-3 cursor-pointer text-sm text-gray-700 dark:text-gray-200" data-act="' + r.act + '" data-val="' + escHtml(r.content) + '">'
                + r.icon + '<span>' + r.label + '</span></div>';
        }

        // Trim tail groups so the rendered list never exceeds `cap` rows.
        function capSuggGroups(groups, cap) {
            let n = groups.reduce(function (a, g) { return a + g.rows.length; }, 0);
            for (let i = groups.length - 1; n > cap && i >= 0; i--) {
                const over = n - cap;
                if (groups[i].rows.length > over) { groups[i].rows = groups[i].rows.slice(0, groups[i].rows.length - over); n -= over; }
                else { n -= groups[i].rows.length; groups.splice(i, 1); }
            }
            return groups;
        }

        // Grouped suggestion list (Visit / History / Suggestions headers).
        // One flat array of .suggestion-item rows drives keyboard nav; the
        // non-interactive group headers are not counted in paintSuggActive.
        function renderSuggGroups(groups, query) {
            capSuggGroups(groups, 8);
            suggestionsList.innerHTML = groups.map(function (g) {
                return '<div class="sugg-group px-5 pt-2.5 pb-1 text-xs font-semibold text-gray-400 dark:text-gray-500">' + escHtml(g.title) + '</div>'
                    + g.rows.map(rowHtml).join('');
            }).join('');

            suggestionsBox.classList.remove('hidden');
            suggActive = -1;
            paintSuggActive();

            document.querySelectorAll('.suggestion-item').forEach(function (el) {
                el.addEventListener('click', function () {
                    const act = el.getAttribute('data-act');
                    const raw = el.getAttribute('data-val');
                    if (act === 'bang') { fillBang(raw); return; }
                    if (act === 'calc') {
                        searchInput.value = raw.slice(2);
                        suggestionsBox.classList.add('hidden');
                        searchInput.focus();
                        return;
                    }
                    if (act === 'search' && isUrlLike(raw)) forceSearchOnce = true;
                    searchInput.value = raw;
                    searchForm.dispatchEvent(new Event('submit'));
                });
            });
        }

        // Rows offered when the query itself looks like a URL: visit it, or search for it.
        function urlSuggestionRows(query) {
            if (!isUrlLike(query)) return [];
            return [query, query + t('sugg_search_for') + suggEngineName()];
        }

        // Engine bang cheat-sheet: "!yt" rows fill the input instead of searching.
        function fillBang(bang) {
            if (!bang) return;
            const cur = searchInput.value;
            const m = cur.match(/^!(\w*)([\s\S]*)$/);
            const after = (m && m[2] ? m[2].trim() : '');
            searchInput.value = bang + (after ? ' ' + after : ' ');
            suggestionsBox.classList.add('hidden');
            searchInput.focus();
        }
        function renderBangHelp(query) {
            const m = query.match(/^!(\w*)([\s\S]*)$/);
            const typed = m ? m[1] : '';
            const full = query.match(/^!(\w+)\s+([\s\S]+)$/);
            // Complete bang with a query: one row, submit parses it (existing path).
            if (full && BANGS[full[1]] && engineConfig[BANGS[full[1]]]) {
                renderSuggGroups([{ title: t('sugg_grp_quick'), rows: [rowFromText(query, query)] }], query);
                return;
            }
            const rows = Object.keys(BANGS)
                .filter((k) => k.indexOf(typed) === 0 && engineConfig[BANGS[k]])
                .map((k) => ({
                    act: 'bang',
                    content: '!' + k,
                    icon: '<i class="fa-solid fa-bolt text-google-blue text-xs"></i>',
                    label: '!<span dir="ltr">' + suggHighlight(k, typed) + '</span> — ' + escHtml(engineConfig[BANGS[k]].name)
                }));
            if (!rows.length) {
                renderSuggGroups([{ title: t('sugg_grp_quick'), rows: [rowFromText(query, query)] }], query);
                return;
            }
            renderSuggGroups([{ title: t('sugg_grp_quick'), rows: rows }], query);
        }

        // Curated fallback suggestions shown while local/live feeds are
        // empty. Lazy (i18n-aware): the language may settle after boot.
        function suggFallbacks() {
            return ['sugg_fb_1', 'sugg_fb_2', 'sugg_fb_3', 'sugg_fb_4', 'sugg_fb_5', 'sugg_fb_6'].map(t);
        }

        // Recent searches containing the query (most recent first), skipping
        // an exact case-insensitive repeat of what's already typed.
        function suggHistoryRows(query) {
            const q = query.toLowerCase();
            return (state.history || []).filter(function (item) {
                return item.toLowerCase().indexOf(q) !== -1 && item.toLowerCase() !== q;
            });
        }

        function showSuggestions(query) {
            if (query.charAt(0) === '!') { renderBangHelp(query); return; }
            const calc = tryCalc(query);
            if (calc !== null) {
                renderSuggGroups([(
                    { title: t('sugg_grp_quick'), rows: [rowFromText('= ' + calc, query)] }
                )], query);
                return;
            }
            const q = query.toLowerCase();
            const groups = [];
            // Quick actions: visit the URL / run a search with the current engine.
            const quick = urlSuggestionRows(query).map(function (txt) { return rowFromText(txt, query); });
            if (quick.length) groups.push({ title: t('sugg_grp_quick'), rows: quick });
            // History: recent searches containing the query (most recent first).
            const hist = suggHistoryRows(q);
            if (hist.length) {
                groups.push({ title: t('sugg_grp_history'), rows: hist.map(function (h) { return rowFromText(h, query); }) });
            }
            // Suggestions: curated fallbacks matching the query.
            const matches = suggFallbacks().filter(function (item) { return item.toLowerCase().indexOf(q) !== -1; });
            if (matches.length) {
                groups.push({ title: t('sugg_grp_suggest'), rows: matches.map(function (s) { return rowFromText(s, query); }) });
            }
            if (groups.length) {
                renderSuggGroups(groups, query);
            } else {
                // Nothing worth showing yet. A lone "search what you typed"
                // row only repeats Enter, so keep the panel closed and let
                // live suggestions open it if they arrive.
                suggestionsBox.classList.add('hidden');
                if (suggestionsList) suggestionsList.innerHTML = '';
            }
            refreshLiveSuggestions(query);
        }

        // suggestUrl + parseSuggest now live in js/search.js.

        // Pinned quick-actions group when the query looks URL-like (stays on
        // top of live results in refreshLiveSuggestions).
        function urlSuggestionGroups(query) {
            const rows = urlSuggestionRows(query).map(function (txt) { return rowFromText(txt, query); });
            return rows.length ? [{ title: t('sugg_grp_quick'), rows: rows }] : [];
        }

        async function refreshLiveSuggestions(query) {
            const url = suggestUrl(state.searchEngine, query);
            if (!url) return;
            if (suggPerm[state.searchEngine] === 'denied') return;
            const seq = ++suggSeq;
            if (suggCtl) suggCtl.abort();
            suggCtl = new AbortController();
            const timer = setTimeout(function () { suggCtl.abort(); }, 2000);
            try {
                const res = await fetch(url, { signal: suggCtl.signal });
                const data = await res.json();
                const items = parseSuggest(state.searchEngine, data).slice(0, 7);
                if (seq !== suggSeq) return;
                if (searchInput.value.trim() !== query || !items.length) return;
                const q = query.toLowerCase();
                const groups = urlSuggestionGroups(query);
                const taken = {};
                groups.forEach(function (g) { g.rows.forEach(function (r) { taken[r.content.toLowerCase()] = true; }); });
                suggHistoryRows(query).slice(0, 2).forEach(function (h) {
                    if (!taken[h.toLowerCase()]) {
                        taken[h.toLowerCase()] = true;
                        groups.push({ title: t('sugg_grp_history'), rows: [rowFromText(h, query)] });
                    }
                });
                groups.push({ title: t('sugg_grp_suggest'), rows: items.filter(function (i) {
                    return !taken[String(i).toLowerCase()];
                }).map(function (i) { return rowFromText(i, query); }) });
                renderSuggGroups(groups, q);
            } catch (err) { /* keep local list */ }
            finally { clearTimeout(timer); }
        }

        // Close suggestions on outside click
        document.addEventListener('click', (e) => {
            if (!searchForm.contains(e.target)) {
                suggestionsBox.classList.add('hidden');
            }
        });

        // Drawer hides toward its edge: right in LTR, left in RTL.
        function drawerHiddenCls() {
            try { return document.documentElement.dir === 'rtl' ? '-translate-x-full' : 'translate-x-full'; } catch (e) { return 'translate-x-full'; }
        }
        function openDrawer() {
            if (appsDrawer) {
                appsDrawer.classList.remove('translate-x-full', '-translate-x-full');
                appsDrawer.removeAttribute('inert');
                appsDrawer.removeAttribute('aria-hidden');
                try { document.dispatchEvent(new CustomEvent('gaidrid:window-open', { detail: { id: 'appsDrawer' } })); } catch (e) {}
            }
            if (appsOverlay) appsOverlay.classList.remove('opacity-0', 'pointer-events-none');
        }

        function closeDrawer() {
            if (appsDrawer) {
                appsDrawer.classList.add(drawerHiddenCls());
                appsDrawer.setAttribute('inert', '');
                appsDrawer.setAttribute('aria-hidden', 'true');
            }
            if (appsOverlay) appsOverlay.classList.add('opacity-0', 'pointer-events-none');
        }

        if (appsDrawerBtn) appsDrawerBtn.addEventListener('click', openDrawer);
        if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
        if (appsOverlay) appsOverlay.addEventListener('click', closeDrawer);

        let draggedIndex = null;

        function renderApps() {
            if (!appsGrid) return;
            appsGrid.replaceChildren();

            state.apps.forEach((app, index) => {
                // DOM building lives in js/shortcut-ui.js; `vm` holds the
                // validated values that the event handlers below must use.
                const vm = shortcutViewModel(app);
                const appCard = appendShortcutCard(appsGrid, app, document, index);

                // Shortcut open (div-based: no native link drag, same gestures)
                const linkEl = appCard.querySelector('.app-link');
                linkEl.addEventListener('click', () => {
                    if (vm.url) window.open(vm.url, '_blank', 'noopener');
                });
                linkEl.addEventListener('auxclick', (e) => {
                    if (e.button === 1) {
                        e.preventDefault();
                        if (vm.url) window.open(vm.url, '_blank', 'noopener');
                    }
                });
                linkEl.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (vm.url) window.open(vm.url, '_blank', 'noopener');
                        return;
                    }
                    if (!e.altKey) return;
                    const rtl = document.documentElement.dir === 'rtl';
                    let delta = 0;
                    if (e.key === 'ArrowLeft') delta = rtl ? 1 : -1;
                    else if (e.key === 'ArrowRight') delta = rtl ? -1 : 1;
                    else if (e.key === 'ArrowUp') delta = -3;
                    else if (e.key === 'ArrowDown') delta = 3;
                    if (!delta) return;
                    const next = Math.max(0, Math.min(state.apps.length - 1, index + delta));
                    if (next === index) return;
                    e.preventDefault();
                    const moved = state.apps.splice(index, 1)[0];
                    state.apps.splice(next, 0, moved);
                    renderApps();
                    if (window.GaidridSave) window.GaidridSave();
                    const target = appsGrid.querySelectorAll('.app-link')[next];
                    if (target) target.focus();
                });

                // Drag and Drop Events (lifted card + highlighted drop target)
                function clearDropTargets() {
                    document.querySelectorAll('#appsGrid .drop-target').forEach((el) => {
                        el.classList.remove('drop-target', 'is-drop-target');
                    });
                }

                appCard.addEventListener('dragstart', (e) => {
                    draggedIndex = index;
                    closeCardMenus();
                    appCard.classList.add('drag-ghost-prep');
                    e.dataTransfer.effectAllowed = 'move';
                    try { e.dataTransfer.setData('text/plain', String(index)); } catch (err) {}
                    requestAnimationFrame(() => {
                        appCard.classList.remove('drag-ghost-prep');
                        if (draggedIndex === index) appCard.classList.add('is-dragging');
                    });
                });

                appCard.addEventListener('dragend', () => {
                    appCard.classList.remove('drag-ghost-prep', 'is-dragging');
                    draggedIndex = null;
                    clearDropTargets();
                });

                appCard.addEventListener('dragenter', (e) => {
                    e.preventDefault();
                    if (draggedIndex === null || draggedIndex === index) return;
                    if (!appCard.classList.contains('is-drop-target')) {
                        clearDropTargets();
                        appCard.classList.add('drop-target', 'is-drop-target');
                    }
                });

                appCard.addEventListener('dragleave', (e) => {
                    if (e.relatedTarget && appCard.contains(e.relatedTarget)) return;
                    appCard.classList.remove('drop-target', 'is-drop-target');
                });

                appCard.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                });

                appCard.addEventListener('drop', (e) => {
                    e.preventDefault();
                    clearDropTargets();
                    if (draggedIndex !== null && draggedIndex !== index) {
                        const from = draggedIndex;
                        draggedIndex = null;
                        const draggedItem = state.apps.splice(from, 1)[0];
                        state.apps.splice(index, 0, draggedItem);
                        renderApps();
                        if (window.GaidridSave) window.GaidridSave();
                    }
                });
            });
            requestAnimationFrame(() => { if (typeof paintMarquee === 'function') paintMarquee(); });
        }

        renderApps();

        // Add / Edit Shortcut Modal
        let editingAppId = null;

        function paintIconPreview() {
            const prev = document.getElementById('appIconPreview');
            if (!prev) return;
            const hidden = document.getElementById('appIconInput');
            const colorHidden = document.getElementById('appColorInput');
            const val = (hidden ? hidden.value : '').trim() || 'fa-solid fa-globe';
            const color = (colorHidden ? colorHidden.value : '').trim() || 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40';
            paintShortcutPreview(prev, val, color, document);
        }

        /* Inline validation lives in a reserved slot under each input, so a
           message never overlaps the row below or clips at narrow widths.
           Native bubbles are disabled on the form (novalidate) for the same
           reason — they are viewport overlays, not part of the modal flow. */
        function setAppFieldError(id, msg) {
            const slot = document.querySelector('[data-error-for="' + id + '"]');
            if (slot) slot.textContent = msg || '';
            const input = document.getElementById(id);
            if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        }
        function validAppUrl(raw) {
            try {
                const u = new URL(raw);
                return u.protocol === 'http:' || u.protocol === 'https:';
            } catch (e) { return false; }
        }
        function clearAppErrors() {
            setAppFieldError('appTitleInput', '');
            setAppFieldError('appUrlInput', '');
        }

        function openAddAppModal(app) {
            editingAppId = (app && app.id) || null;
            clearAppErrors();
            const titleEl = document.getElementById('addAppTitle');
            const subEl = document.getElementById('addAppSubmit');
            if (titleEl) titleEl.textContent = editingAppId ? t('edit_shortcut') : t('add_shortcut');
            if (subEl) subEl.textContent = editingAppId ? t('save') : t('add_shortcut');
            appTitleInput.value = app ? app.title : '';
            appUrlInput.value = app ? app.url : '';
            const hidden = document.getElementById('appIconInput');
            if (hidden) hidden.value = app ? app.icon : 'fa-solid fa-globe';
            const s = document.getElementById('appIconSearch');
            if (s) s.value = '';
            const r = document.getElementById('appIconResults');
            if (r) { r.innerHTML = ''; r.classList.add('hidden'); }
            const hc = document.getElementById('appColorInput');
            if (hc) hc.value = (app && app.color) ? app.color : 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40';
            paintColorRow();
            paintIconPreview();
            modalShow('addAppModal');
        }

        function closeAddAppModal() {
            editingAppId = null;
            modalHide('addAppModal');
            addAppForm.reset();
            clearAppErrors();
        }

        openAddAppBtn.addEventListener('click', () => openAddAppModal(null));
        closeAddAppBtn.addEventListener('click', closeAddAppModal);
        cancelAddAppBtn.addEventListener('click', closeAddAppModal);

        [appTitleInput, appUrlInput].forEach((input) => {
            input.addEventListener('input', () => setAppFieldError(input.id, ''));
        });

        addAppForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = appTitleInput.value.trim();
            const url = appUrlInput.value.trim();
            const titleBad = !title;
            const urlBad = !validAppUrl(url);
            setAppFieldError('appTitleInput', titleBad ? t('app_title_required') : '');
            setAppFieldError('appUrlInput', urlBad ? t('app_url_invalid') : '');
            if (titleBad || urlBad) return;
            const icon = appIconInput.value.trim() || 'fa-solid fa-globe';
            const colorEl = document.getElementById('appColorInput');
            const color = (colorEl ? colorEl.value : '').trim() || 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40';

            if (title && url) {
                if (editingAppId) {
                    const it = state.apps.find((a) => a.id === editingAppId);
                    if (it) { it.title = title; it.url = url; it.icon = icon; it.color = color; }
                } else {
                    state.apps.push({
                        id: Date.now().toString(),
                        title,
                        url,
                        icon,
                        color
                    });
                }
                editingAppId = null;
                renderApps();
                closeAddAppModal();
            }
        });

        let voiceRecog = null;
        function stopVoiceRecog() {
            try { if (voiceRecog && voiceRecog.stop) voiceRecog.stop(); } catch (e) {}
            voiceRecog = null;
        }
        function openVoiceModal() {
            modalShow('voiceModal');
            voiceStatusText.textContent = t('voice_listening');

            // Simulate Web Speech Recognition
            if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                try {
                    stopVoiceRecog();
                    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                    const recognition = new SpeechRecognition();
                    voiceRecog = recognition;
                    recognition.onresult = (event) => {
                        try { searchInput.value = event.results[0][0].transcript; } catch (e) {}
                        stopVoiceRecog();
                        closeVoiceModal();
                        searchForm.dispatchEvent(new Event('submit'));
                    };
                    recognition.onerror = () => { stopVoiceRecog(); voiceStatusText.textContent = t('voice_try'); };
                    recognition.onend = () => { voiceRecog = null; };
                    recognition.start();
                } catch (e) { voiceStatusText.textContent = t('voice_try'); }
            } else {
                // Fallback simulation delay
                setTimeout(() => {
                    voiceStatusText.textContent = t('voice_try');
                }, 2000);
            }
        }

        function closeVoiceModal() {
            stopVoiceRecog();
            modalHide('voiceModal');
        }

        voiceSearchBtn.addEventListener('click', openVoiceModal);
        closeVoiceBtn.addEventListener('click', closeVoiceModal);

        function openSettings() {
            modalShow('settingsModal');
        }

        function closeSettings() {
            closeTimePicker();
            modalHide('settingsModal');
        }

        if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
        if (infoBtn) infoBtn.addEventListener('click', openAbout);
        if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', closeSettings);


        // Temperature Unit Switcher
        function setTemperatureUnit(isC) {
            state.isCelsius = isC;
            if (unitC) unitC.setAttribute('aria-pressed', String(isC));
            if (unitF) unitF.setAttribute('aria-pressed', String(!isC));
            const unitLabel = document.getElementById('unitFieldLabel');
            if (unitLabel) unitLabel.textContent = isC ? '°C' : '°F';
            // One formatter for the trigger, the panel and every detail value.
            updateWeatherUI();
        }

        unitC.addEventListener('click', () => setTemperatureUnit(true));
        unitF.addEventListener('click', () => setTemperatureUnit(false));

        // Keyboard shortcuts: "/" focuses search, Ctrl+K opens the command palette
        document.addEventListener('keydown', (e) => {
            if (e.key === '/' && document.activeElement !== searchInput && !gaidridTyping() && !gaidridModalOpen()) {
                e.preventDefault();
                searchInput.focus();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && !gaidridTyping() && !gaidridModalOpen()) {
                e.preventDefault();
                if (typeof openPalette === 'function') openPalette();
            }
        });

/* ---- Gaidrid additions: config override + persistence ---- */
(function gaidridInit() {
  var cfg = window.GaidridConfig || {};
  try {
    if (cfg.engines) Object.assign(engineConfig, cfg.engines);
    if (Array.isArray(cfg.extraCities) && cfg.extraCities.length && typeof popularCities !== 'undefined') {
      for (const c of cfg.extraCities) if (!popularCities.includes(c)) popularCities.push(c);
    }
    if (cfg.defaults) Object.assign(state, cfg.defaults);
  } catch (e) { console.warn('GaidridConfig override failed:', e); }

  const KEY = PREFS_KEY; // js/prefs.js — must stay in sync with the localStorage mirror
  const hasChromeStorage = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  const syncStore = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) || null;
  // Sync subset and Local/Sync precedence live in js/prefs.js helpers.
  const mem = {
    get: (k) => new Promise((res) => {
      const bulkKey = (typeof SYNC_BULK_KEY === 'string') ? SYNC_BULK_KEY : null;
      const fromLocal = (cb) => {
        if (hasChromeStorage) chrome.storage.local.get(k, (r) => cb(r && r[k]));
        else { try { cb(JSON.parse(localStorage.getItem(k) || 'null')); } catch (e) { cb(null); } }
      };
      const fromSync = (syncValue, bulkValue) => fromLocal((localValue) => {
        res(mergePrefsSnapshots(localValue, syncValue, bulkValue));
      });
      if (!syncStore) { fromSync(null, null); return; }
      const read = (key, done) => {
        try { syncStore.get(key, (r) => {
          if (chrome.runtime && chrome.runtime.lastError) done(null);
          else done(r && r[key]);
        }); } catch (e) { done(null); }
      };
      read(k, (syncValue) => {
        if (!bulkKey) { fromSync(syncValue, null); return; }
        read(bulkKey, (bulkValue) => fromSync(syncValue, bulkValue));
      });
    }),
    set: (obj) => new Promise((res) => {
      try { for (const k of Object.keys(obj)) { try { localStorage.setItem(k, JSON.stringify(obj[k])); } catch (e) {} } } catch (e) {}
      const writeLocal = () => {
        if (hasChromeStorage) chrome.storage.local.set(obj, () => res());
        else { try { for (const k of Object.keys(obj)) localStorage.setItem(k, JSON.stringify(obj[k])); } catch (e) {} res(); }
      };
      if (!syncStore) { writeLocal(); return; }
      const bulkKey = (typeof SYNC_BULK_KEY === 'string') ? SYNC_BULK_KEY : null;
      const payloads = [];
      const subset = pickSyncPrefs(obj[KEY]);
      if (subset && Object.keys(subset).length) payloads.push({ [KEY]: subset });
      const bulk = (bulkKey && typeof pickSyncBulkPrefs === 'function') ? pickSyncBulkPrefs(obj[KEY]) : null;
      if (bulk && Object.keys(bulk).length) payloads.push({ [bulkKey]: bulk });
      if (!payloads.length) { writeLocal(); return; }
      let left = payloads.length;
      let reported = false;
      const done = () => { if (--left === 0) writeLocal(); };
      const report = (err) => {
        if (reported) return;
        reported = true;
        try { if (typeof syncWriteFailed === 'function') syncWriteFailed(err); } catch (e) {}
      };
      payloads.forEach((payload) => {
        try {
          syncStore.set(payload, () => {
            const err = chrome.runtime && chrome.runtime.lastError;
            if (err) report(err);
            done();
          });
        } catch (e) { report(e); done(); }
      });
    })
  };
  // Serialization core is collectPrefs() in js/prefs.js (unit-tested); the
  // only app-side input is the live dark flag.
  function collect() {
    return collectPrefs(state, document.documentElement.classList.contains('dark'));
  }
  function persistNow() { mem.set({ [KEY]: collect() }).catch(() => {}); }
  // Save readiness gate (js/persist.js): no prefs write — including the 5s
  // snapshot — until onboarding initialization has resolved. Requests made
  // before then are buffered into one pending flag and flushed at start().
  const saveGate = createSaveGate(persistNow);
  function startPersistence() { saveGate.start(); }
  window.addEventListener('beforeunload', saveGate.flush);
  window.addEventListener('pagehide', saveGate.flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGate.flush(); });
  window.GaidridSave = saveGate.queue;
  window.GaidridCollect = collect;

  /* ---- Installation-local onboarding state -----------------------------
     chrome.storage.local is the single source of truth. localStorage is only
     a fallback for non-extension contexts, with deterministic precedence:
     a valid local value wins; a valid fallback migrates to local once and is
     then deleted. This key is NEVER written into the portable prefs object. */
  let onboardRuntimeState = null;
  function readOnboardFallback() {
    try { return JSON.parse(localStorage.getItem(ONBOARD_KEY) || 'null'); } catch (e) { return null; }
  }
  function clearOnboardFallback() {
    try { localStorage.removeItem(ONBOARD_KEY); } catch (e) {}
  }
  // `strict` is used only by the completion path: a failed completion write
  // must reject so the caller can keep the dialog open. Startup and fallback
  // migration keep the established best-effort behavior (and log the error).
  function writeOnboardLocal(st, strict) {
    return new Promise((resolve, reject) => {
      const fail = (err) => {
        if (strict) { reject(err); return; }
        console.warn('[Gaidrid] onboarding local write failed:', err);
        resolve();
      };
      if (hasChromeStorage) {
        try {
          chrome.storage.local.set({ [ONBOARD_KEY]: st }, () => {
            const err = chrome.runtime && chrome.runtime.lastError;
            if (err) { fail(new Error(err.message || String(err))); return; }
            resolve();
          });
        } catch (e) { fail(e); }
      } else {
        try {
          localStorage.setItem(ONBOARD_KEY, JSON.stringify(st));
          resolve();
        } catch (e) { fail(e); }
      }
    });
  }
  function onboardingStorageLoad() {
    return new Promise((resolve) => {
      const from = (local) => {
        const r = resolveOnboardState(local, readOnboardFallback());
        if (r.dropFallback) clearOnboardFallback();
        if (!r.writeLocal || !hasChromeStorage) { resolve(r.state); return; }
        writeOnboardLocal(r.state).then(() => resolve(r.state));
      };
      if (hasChromeStorage) {
        try {
          chrome.storage.local.get(ONBOARD_KEY, (res) => {
            void (chrome.runtime && chrome.runtime.lastError);
            from((res && res[ONBOARD_KEY]) || null);
          });
        } catch (e) { from(null); }
      } else from(null);
    });
  }

  function applyRestoredState(p) {
    if (!p) {
      if (typeof applyTheme === 'function') applyTheme();
      if (typeof applyBgStyle === 'function') applyBgStyle();
      // Fresh install: paint the settings controls from the in-memory
      // defaults so toggles cannot disagree with the hidden sections.
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (typeof showFirstRunRow === 'function') showFirstRunRow(true);
      if (typeof applyI18n === 'function') applyI18n();
      return;
    }
    if (typeof showFirstRunRow === 'function') showFirstRunRow(false);
    try {
      // Restore merge (live keys win, dark→themeMode legacy seed) is the pure
      // restorePrefs() in js/prefs.js (unit-tested); corrupt non-object values
      // now degrade to first-run instead of assigning array indices into state.
      restorePrefs(state, sanitizePrefs(p));
      migrateSportsFavs();
      if (typeof applyTheme === 'function') applyTheme();
      applyBgStyle();
      if (state.searchEngine && engineConfig[state.searchEngine]) setSearchEngine(state.searchEngine, true);
      if (state.searchMode) setSearchMode(state.searchMode, true);
      if (typeof migrateTileIcons === 'function') migrateTileIcons();
      if (typeof renderApps === 'function') renderApps();
      const wl = document.getElementById('weatherLocationInput');
      if (wl && state.weatherLocation) wl.value = state.weatherLocation;
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (typeof renderTopSites === 'function') renderTopSites();
      if (typeof renderBookmarks === 'function') renderBookmarks();
      if (typeof renderWorkspaces === 'function') renderWorkspaces();
      if (typeof renderDashboard === 'function') renderDashboard();
      if (typeof fetchLiveWeather === 'function') fetchLiveWeather(state.weatherLocation || 'Cairo');
      refreshSportsHome();
      refreshNewsHome();
      if (typeof pomoRestore === 'function') pomoRestore();
      if (typeof applyI18n === 'function') applyI18n();
    } catch (e) { console.warn('Gaidrid restore failed:', e); }
  }

  // Onboarding initialization runs BEFORE persistence starts. A fresh install
  // gets { completed:false, step:'welcome' } written to local storage before
  // the autosave can create portable prefs; a reload resumes onboarding even
  // though prefs now exist. Existing users are marked completed, never shown.
  let startupDone = false;
  function finishStartup(localState, prefs) {
    if (startupDone) return;
    startupDone = true;
    let decision;
    try { decision = onboardInit(localState, !!sanitizePrefs(prefs)); }
    catch (e) {
      console.warn('Gaidrid onboarding decision failed:', e);
      decision = { state: freshOnboardState(), write: true, show: !sanitizePrefs(prefs) };
    }
    writeOnboardLocal(decision.state).then(() => {
      onboardRuntimeState = decision.state;
      if (decision.show && typeof showOnboarding === 'function') showOnboarding();
      startPersistence();
      applyRestoredState(prefs);
      // Clear any stale 2.3.x 'granted' before observing permissions, so the
      // legacy field can never claim access that has since been revoked.
      if (typeof syncLegacyPalettePerm === 'function') syncLegacyPalettePerm();
      // Read-only; never requests a permission. The two Settings toggles are
      // the only place a Command Center permission is requested.
      if (typeof checkPalettePerm === 'function') checkPalettePerm();
    });
  }
  // One idempotent completion operation for every dismissal path. The promise
  // is cached while pending/settled, so repeated clicks never queue competing
  // writes. A failed write clears the cache so the user can retry.
  let completionPromise = null;
  function completeOnboarding() {
    if (completionPromise) return completionPromise;
    const next = (typeof completedOnboardState === 'function')
      ? completedOnboardState()
      : onboardWithStep(onboardRuntimeState, 'complete');
    if (!next) return Promise.reject(new Error('onboarding state unavailable'));
    completionPromise = writeOnboardLocal(next, true).then(() => {
      onboardRuntimeState = next;
      return next;
    }).catch((err) => {
      completionPromise = null;
      throw err;
    });
    return completionPromise;
  }
  window.GaidridOnboarding = Object.freeze({ complete: completeOnboarding });

  Promise.all([onboardingStorageLoad(), mem.get(KEY)])
    .then((v) => finishStartup(v[0], v[1]))
    .catch((e) => { console.warn('Gaidrid startup init failed:', e); finishStartup(null, null); });
})();

/* ---- Gaidrid P0/P1: settings sync, keyboard, geo weather, locale wiring ---- */
function paintToggle(btn, circle, on) {
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  const rtl = document.documentElement.dir === 'rtl';
  circle.style.transform = on ? (rtl ? 'translateX(-24px)' : 'translateX(24px)') : 'translateX(0px)';
  btn.className = on ? 'w-12 h-6 bg-google-blue rounded-full p-1 transition-colors relative shrink-0'
    : 'w-12 h-6 bg-gray-200 dark:bg-white/10 rounded-full p-1 transition-colors relative shrink-0';
}

/* Engine bang cheat-sheet: "!yt" rows fill the input instead of searching. */

function paintAccents() {
  const cur = state.accent || 'blue';
  document.querySelectorAll('#accentSwatches [data-accent]').forEach((b) => {
    b.setAttribute('aria-checked', String(b.getAttribute('data-accent') === cur));
  });
}

/* ---- Custom night-schedule time picker helpers ---- */
let timePickTarget = null; // 'autoNightStart' | 'autoNightEnd' while the picker is open

function fmtNightTime(hhmm) {
  const p = String(hhmm || '00:00').split(':');
  const h = parseInt(p[0], 10) || 0;
  const m = (p[1] || '00').slice(-2).padStart(2, '0');
  if (state.use24Hour) return localizeDigits((h < 10 ? '0' + h : h) + ':' + m);
  return localizeDigits((h % 12 || 12) + ':' + m + ' ' + dayPeriod(h));
}

function updateTimeButtons() {
  const s = document.getElementById('autoNightStartLabel');
  if (s) s.textContent = fmtNightTime(state.autoNightStart || '22:00');
  const e = document.getElementById('autoNightEndLabel');
  if (e) e.textContent = fmtNightTime(state.autoNightEnd || '07:00');
}

function paintTimePicker() {
  const panel = document.getElementById('timePickerPanel');
  if (!panel || panel.classList.contains('hidden') || !timePickTarget) return;
  const hhmm = state[timePickTarget] || (timePickTarget === 'autoNightEnd' ? '07:00' : '22:00');
  const p = hhmm.split(':');
  const h = parseInt(p[0], 10);
  const m = parseInt(p[1], 10);
  const title = document.getElementById('timePickerTitle');
  if (title) title.textContent = timePickTarget === 'autoNightEnd' ? t('tp_ends') : t('tp_starts');
  const preview = document.getElementById('timePickerPreview');
  if (preview) preview.textContent = fmtNightTime(hhmm);
  document.querySelectorAll('#timePickerHours [data-h]').forEach((b) => b.classList.toggle('time-pick-on', +b.getAttribute('data-h') === h));
  document.querySelectorAll('#timePickerMinutes [data-m]').forEach((b) => b.classList.toggle('time-pick-on', +b.getAttribute('data-m') === m));
}

function closeTimePicker() {
  const panel = document.getElementById('timePickerPanel');
  if (!panel || panel.classList.contains('hidden')) return false;
  panel.classList.add('hidden');
  timePickTarget = null;
  ['autoNightStartBtn', 'autoNightEndBtn'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.setAttribute('aria-expanded', 'false');
  });
  return true;
}

function syncSettingsUI() {
  paintToggle(clockFormatBtn, clockToggleCircle, state.use24Hour);
  paintToggle(showSecondsBtn, secondsToggleCircle, state.showSeconds);
  paintToggle(showDateBtn, dateToggleCircle, state.showDate);
  paintToggle(showGreetingBtn, greetingToggleCircle, state.showGreeting);
  paintToggle(showWeatherBtn, weatherToggleCircle, state.showWeather);
  paintToggle(showConditionBtn, conditionToggleCircle, state.showCondition);
  const geoBtn = document.getElementById('useGeoBtn');
  if (geoBtn) paintToggle(geoBtn, document.getElementById('geoToggleCircle'), !!state.useGeolocation);
  const stb = document.getElementById('showTopBtn');
  if (stb) paintToggle(stb, document.getElementById('showTopCircle'), state.showTopSites !== false);
  const stkb = document.getElementById('showBkmBtn');
  if (stkb) paintToggle(stkb, document.getElementById('showBkmCircle'), state.showBookmarks !== false);
  const stb2 = document.getElementById('showWsBtn');
  if (stb2) paintToggle(stb2, document.getElementById('showWsCircle'), state.showWorkspaces !== false);
  const std = document.getElementById('showDashBtn');
  if (std) paintToggle(std, document.getElementById('showDashCircle'), state.showDashboard === true);
  const ptb = document.getElementById('palTabsBtn');
  if (ptb) paintToggle(ptb, document.getElementById('palTabsCircle'), palPerms.tabs === 'granted');
  const pbb = document.getElementById('palBookmarksBtn');
  if (pbb) paintToggle(pbb, document.getElementById('palBookmarksCircle'), palPerms.bookmarks === 'granted');
  if (typeof GaidridWeatherPanel !== 'undefined') {
    GaidridWeatherPanel.setEnabled(state.showWeather !== false);
  }
  const wc = document.getElementById('weatherCondition');
  if (wc) wc.classList.toggle('hidden', !state.showCondition);
  const un = document.getElementById('userNameInput');
  if (un && un.value !== (state.userName || '')) un.value = state.userName || '';
  syncNotesArea();
  if (typeof setTemperatureUnit === 'function') setTemperatureUnit(!!state.isCelsius);
  paintThemeSeg();
  paintAccents();
  paintBgStyle();
  const qsb = document.getElementById('showQuoteBtn');
  if (qsb) paintToggle(qsb, document.getElementById('quoteToggleCircle'), state.showQuote !== false);
  renderSectionRows();
  const anb = document.getElementById('autoNightBtn');
  if (anb) paintToggle(anb, document.getElementById('autoNightCircle'), !!state.autoNight);
  const pnb = document.getElementById('pomoNotifyBtn');
  if (pnb) paintToggle(pnb, document.getElementById('pomoNotifyCircle'), !!state.pomoNotify);
  const ant = document.getElementById('autoNightTimes');
  if (ant) { ant.classList.toggle('hidden', !state.autoNight); ant.classList.toggle('flex', !!state.autoNight); }
  updateTimeButtons();
  if (window.repaintTimePicker) window.repaintTimePicker();
  paintSportsSettings();
  paintNewsSettings();
  if (typeof paintPomoTaskSelect === 'function') paintPomoTaskSelect();
  updateClock();
}

/* Settings navigation: one group visible at a time. Groups are marked in the
   markup; the first tab is the default so opening Settings is predictable. */
(function gaidridSettingsTabs() {
  const tabs = document.getElementById('settingsTabs');
  if (!tabs) return;
  const groups = Array.prototype.slice.call(document.querySelectorAll('[data-settings-group]'));
  function show(name) {
    tabs.querySelectorAll('[data-settings-tab]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.getAttribute('data-settings-tab') === name));
    });
    groups.forEach((g) => g.classList.toggle('hidden', g.getAttribute('data-settings-group') !== name));
  }
  tabs.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-settings-tab]') : null;
    if (b) show(b.getAttribute('data-settings-tab'));
  });
  show('general');
})();

function fetchByCoords(latitude, longitude) {
  const label = (typeof t === 'function' ? t('weather_cur_loc') : 'Current location');
  setWeatherStatus('loading');
  fetch(wxApiUrl(latitude, longitude))
    .then((weatherRes) => weatherRes.json())
    .then((weatherData) => {
      if (!applyWeatherData(weatherData, label)) setWeatherStatus('unavailable');
    })
    .catch((err) => {
      console.error('Failed to fetch weather:', err);
      setWeatherStatus('error');
    });
}

function fetchGeoWeather(userInitiated) {
  const FRESH_MS = 6 * 60 * 60 * 1000;
  // Fresh cache: never touch the browser API (no prompts, ever)
  if (state.geoLat !== null && state.geoLon !== null && Date.now() - (state.geoAt || 0) < FRESH_MS) {
    fetchByCoords(state.geoLat, state.geoLon);
    return;
  }
  // Passive paths (page load / auto-refresh / tab switch): silent city fallback
  if (!userInitiated) {
    fetchLiveWeather(state.weatherLocation || 'Cairo', true);
    return;
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    fetchLiveWeather(state.weatherLocation || 'Cairo', true);
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => {
    state.geoLat = pos.coords.latitude;
    state.geoLon = pos.coords.longitude;
    state.geoAt = Date.now();
    fetchByCoords(state.geoLat, state.geoLon);
  }, (err) => {
    // Denied once: respect it, switch the feature off instead of nagging
    if (err && err.code === 1) {
      state.useGeolocation = false;
      state.geoLat = null;
      state.geoLon = null;
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
    }
    fetchLiveWeather(state.weatherLocation || 'Cairo', true);
  }, { maximumAge: FRESH_MS, timeout: 8000 });
}

(function gaidridP1() {
  const un = document.getElementById('userNameInput');
  if (un) {
    if (state.userName) un.value = state.userName;
    un.addEventListener('input', (e) => { state.userName = e.target.value; updateClock(); });
  }
  const geoBtn = document.getElementById('useGeoBtn');
  if (geoBtn) geoBtn.addEventListener('click', () => {
    state.useGeolocation = !state.useGeolocation;
    paintToggle(geoBtn, document.getElementById('geoToggleCircle'), state.useGeolocation);
    if (state.useGeolocation) fetchGeoWeather(true);
    else fetchLiveWeather(state.weatherLocation || 'Cairo', true);
  });
  // Weather goes stale otherwise: silent refresh every 30 min while visible.
  // fromGeo=true keeps it passive (cache/geolocation-cache first, never prompts).
  let weatherRefreshTimer = null;
  if (!weatherRefreshTimer) {
    weatherRefreshTimer = setInterval(() => {
      if (!document.hidden && !offlineMode && state.showWeather !== false) {
        fetchLiveWeather(state.weatherLocation || 'Cairo', true);
      }
    }, 30 * 60 * 1000);
  }

  // Global Escape: closes drawer, modals, suggestions
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (onboardingIsOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      finishOnboarding();
      return;
    }
    suggestionsBox.classList.add('hidden');
    if (typeof citySuggestionsBox !== 'undefined' && citySuggestionsBox) citySuggestionsBox.classList.add('hidden');
    suggActive = -1;
    // Esc closes custom dropdowns first, then the time picker, then everything else.
    if (typeof closeDropdowns === 'function' && closeDropdowns()) {
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      return;
    }
    if (closeTimePicker()) {
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      return;
    }
    if (typeof GaidridModals !== 'undefined' && GaidridModals.closeTop()) return;
    closeDrawer(); closeCardMenus();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  });

  // Suggestion keyboard nav: ArrowUp/ArrowDown/Enter in search suggestions
  searchInput.addEventListener('keydown', (e) => {
    const items = document.querySelectorAll('.suggestion-item');
    if (suggestionsBox.classList.contains('hidden') || !items.length || gaidridModalOpen()) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      suggActive = (suggActive + 1) % items.length;
      paintSuggActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      suggActive = (suggActive - 1 + items.length) % items.length;
      paintSuggActive();
    } else if (e.key === 'Enter' && suggActive >= 0) {
      e.preventDefault();
      const el = items[suggActive];
      const raw = el.getAttribute('data-val');
      const act = el.getAttribute('data-act');
      if (act === 'bang') { fillBang(raw); return; }
      if (act === 'calc') {
        searchInput.value = raw.slice(2);
        suggestionsBox.classList.add('hidden');
        return;
      }
      if (act === 'search' && isUrlLike(raw)) forceSearchOnce = true;
      searchInput.value = raw;
      searchForm.dispatchEvent(new Event('submit'));
    }
  });
})();

/* ---- Smooth watermark crossfade (img keeps Tailwind transition-all duration-500) ---- */
let wmTimer = null;
let wmSeq = 0;
function swapWatermark(img, src, alt) {
  if (!img) return;
  if (img.getAttribute('src') === src) {
    img.alt = alt;
    img.style.opacity = '';
    return;
  }
  const seq = ++wmSeq;
  clearTimeout(wmTimer);
  const pre = new Image();
  let done = false;
  const go = () => {
    if (done || seq !== wmSeq) return;
    done = true;
    img.style.opacity = '0';
    wmTimer = setTimeout(() => {
      if (seq !== wmSeq) return;
      img.src = src;
      img.alt = alt;
      img.style.opacity = '';
    }, 300);
  };
  pre.onload = go;
  pre.onerror = go;
  pre.src = src;
  setTimeout(go, 1200);
}

/* ---- Offline mode: hide search + top sites + sports button, center the dino game, dino watermark ---- */
function warmThemeRaster() {
  if (warmThemeRaster._done) return;
  const root = document.documentElement;
  const body = document.body;
  if (!body) return;
  warmThemeRaster._done = true;
  const cur = root.classList.contains('dark');
  const flip = (val) => {
    root.classList.toggle('dark', val);
    try {
      const fd = document.getElementById('dinoFrame').contentDocument;
      if (fd && fd.documentElement) fd.documentElement.classList.toggle('gaidrid-dark', val);
    } catch (e) {}
  };
  // mask one warm-up cycle in a deep dip: first moon flip then pays warm ~80ms, not cold ~240ms
  body.style.animation = 'gaidrid-theme-warm 0.5s ease';
  setTimeout(() => { body.style.animation = ''; }, 550);
  setTimeout(() => {
    flip(!cur);
    setTimeout(() => flip(cur), 80);
  }, 180);
}
function applyOfflineMode(off) {
  if (off === offlineMode) return;
  offlineMode = off;
  if (off) dinoMoon = null;
  document.documentElement.classList.toggle('offline-mode', off);
  applyTheme();
  applyBgStyle();
  const frame = document.getElementById('dinoFrame');
  if (off) {
    warmThemeRaster();
    if (frame) {
      if (!frame.getAttribute('src')) {
        frame.setAttribute('src', 'offline-game.html');
        frame.addEventListener('load', () => {
          observeDinoMoon();
          try { frame.contentWindow.focus(); } catch (e) {}
        }, { once: true });
      } else {
        observeDinoMoon();
        try { frame.contentWindow.focus(); } catch (e) {}
      }
    }
    if (bgWatermarkImg) {
      swapWatermark(bgWatermarkImg, 'assets/dino.svg', 'Offline');
      dinoWatermark = true;
    }
  } else if (dinoWatermark && bgWatermarkImg) {
    const icons = (window.GaidridConfig && window.GaidridConfig.engineIcons) || {};
    const eng = engineConfig[state.searchEngine] || engineConfig.google;
    swapWatermark(bgWatermarkImg,
      icons[state.searchEngine] || ('assets/engines/' + state.searchEngine + '.svg'),
      eng.name);
    dinoWatermark = false;
  }
}
/* navigator.onLine only says the browser has a live interface: an unplugged
   cable with Wi-Fi still up, or an ISP outage, both leave it true and fire no
   event. Probe a tiny cookie-free HTTPS endpoint to decide real reachability.
   The response body is never read — only whether the network answered. */
const CONNECTIVITY_ENDPOINT = 'https://cp.cloudflare.com/generate_204';
let connectivity = navigator.onLine;   // last decided state (fast path)
let connectivityCheck = null;          // in-flight probe, so ticks never stack

function probeConnectivity() {
  if (connectivityCheck) return connectivityCheck;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  connectivityCheck = fetch(CONNECTIVITY_ENDPOINT + '?_=' + Date.now(), {
    mode: 'no-cors',
    cache: 'no-store',
    credentials: 'omit',
    signal: controller.signal,
  }).then(() => true, () => false).then((ok) => {
    clearTimeout(timer);
    connectivityCheck = null;
    if (ok !== connectivity) {
      connectivity = ok;
      applyOfflineMode(!ok);
    }
    return ok;
  });
  return connectivityCheck;
}

window.addEventListener('offline', () => applyOfflineMode(true));
window.addEventListener('online', () => probeConnectivity());
applyOfflineMode(!navigator.onLine);
probeConnectivity(); // reachability on load; navigator.onLine alone is not enough
setInterval(() => {
  if (document.visibilityState === 'visible') probeConnectivity();
}, 60000);

/* ---- About modal (logo-first) ---- */
function openAbout() { modalShow('aboutModal'); }
function closeAbout() { modalHide('aboutModal'); }
(function gaidridAbout() {
  const c = document.getElementById('closeAboutBtn');
  if (c) c.addEventListener('click', closeAbout);
})();

/* ---- Gaidrid features: history, top sites, backup, notes, onboarding ---- */
function pushHistory(q) {
  q = (q || '').trim();
  if (!q) return;
  state.history = state.history || [];
  state.history = [q].concat(state.history.filter(function (h) { return h.toLowerCase() !== q.toLowerCase(); })).slice(0, 15);
}

function renderTopSites() {
  const wrapEl = document.getElementById('topSitesWrap');
  if (wrapEl && !state.showTopSites) { wrapEl.classList.add('hidden'); return; }
  try {
    if (typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.contains) {
      chrome.permissions.contains({ permissions: ['topSites'] }, (ok) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          const w = document.getElementById('topSitesWrap');
          if (w) w.classList.add('hidden');
          return;
        }
        if (ok) renderTopSitesGranted();
        else showTopSitesEnable();
      });
      return;
    }
  } catch (e) {}
  renderTopSitesGranted();
}
function showTopSitesEnable() {
  const wrap = document.getElementById('topSitesWrap');
  const grid = document.getElementById('topSitesGrid');
  const btn = document.getElementById('topSitesEnable');
  if (!wrap) return;
  if (grid) grid.classList.add('hidden');
  if (btn) btn.classList.remove('hidden');
  wrap.classList.remove('hidden');
}
function renderTopSitesGranted() {
  const wrap = document.getElementById('topSitesWrap');
  const grid = document.getElementById('topSitesGrid');
  if (!wrap || !grid) return;
  grid.classList.remove('hidden');
  const en = document.getElementById('topSitesEnable');
  if (en) en.classList.add('hidden');
  if (!state.showTopSites || typeof chrome === 'undefined' || !chrome.topSites) { wrap.classList.add('hidden'); return; }
  try {
    chrome.topSites.get(function (sites) {
      const list = (sites || []).slice(0, 8);
      if (!list.length) { wrap.classList.add('hidden'); return; }
      grid.innerHTML = list.map(topTileHTML).join('');
      grid.querySelectorAll('img[data-fav]').forEach((img) => {
        const showLetter = () => {
          const box = img.parentElement;
          const l = box ? box.querySelector('[data-letter]') : null;
          if (l) l.classList.remove('hidden');
          img.remove();
        };
        if (img.complete && img.naturalWidth === 0) showLetter();
        else img.addEventListener('error', showLetter);
      });
      wrap.classList.remove('hidden');
      requestAnimationFrame(() => {
        if (typeof paintMarquee === 'function') paintMarquee();
      });
      setTimeout(() => { if (typeof paintMarquee === 'function') paintMarquee(); }, 800);
    });
  } catch (e) { wrap.classList.add('hidden'); }
}

/* ---- Generic prompt / confirm modals (shared by bookmarks, workspaces,
      any destructive or value-entry flow). Lightweight in-page confirms:
      RTL-safe, i18n-aware, no blocking window.confirm. ---- */
function modalShow(m) {
  const el = document.getElementById(m);
  if (!el) return;
  if (typeof GaidridModals !== 'undefined' && GaidridModals.open(m)) return;
  el.classList.remove('opacity-0', 'pointer-events-none');
}
function modalHide(m) {
  const el = document.getElementById(m);
  if (!el) return;
  if (typeof GaidridModals !== 'undefined' && GaidridModals.close(m)) return;
  el.classList.add('opacity-0', 'pointer-events-none');
}
let gaidridPromptFn = null;    // pending on-ok for the prompt modal
let gaidridConfirmFn = null;   // pending on-ok for the confirm modal
function openPromptModal(opts, onOk) {
  try {
    const o = opts || {};
    const title = document.getElementById('promptTitle');
    const input = document.getElementById('promptInput');
    if (title) title.textContent = o.title || t('prompt_default');
    if (input) {
      input.value = o.value != null ? o.value : '';
      input.placeholder = o.placeholder || '';
    }
    gaidridPromptFn = typeof onOk === 'function' ? onOk : null;
    modalShow('promptModal');
    if (input && typeof input.select === 'function') input.select();
  } catch (e) {}
}
function closePromptModal() { gaidridPromptFn = null; modalHide('promptModal'); }
function openConfirmModal(message, okLabel, onOk) {
  try {
    const el = document.getElementById('confirmText');
    if (el) el.textContent = message || '';
    const ok = document.getElementById('confirmOkBtn');
    if (ok) ok.textContent = okLabel && okLabel !== '' ? okLabel : t('cf_danger_ok');
    gaidridConfirmFn = typeof onOk === 'function' ? onOk : null;
    modalShow('confirmModal');
  } catch (e) {}
}
function closeConfirmModal() { gaidridConfirmFn = null; modalHide('confirmModal'); }
(function gaidridGenericModals() {
  const $ = (id) => document.getElementById(id);
  const closeP = $('closePromptBtn');
  if (closeP) closeP.addEventListener('click', closePromptModal);
  const cancelP = $('promptCancelBtn');
  if (cancelP) cancelP.addEventListener('click', closePromptModal);
  const submitP = $('promptSubmitBtn');
  if (submitP) submitP.addEventListener('click', () => {
    const input = $('promptInput');
    const v = input ? input.value.trim() : '';
    const fn = gaidridPromptFn;
    closePromptModal();
    if (typeof fn === 'function') fn(v);
  });
  const inp = $('promptInput');
  if (inp) inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (submitP) submitP.click(); }
  });
  const cancelC = $('confirmCancelBtn');
  if (cancelC) cancelC.addEventListener('click', closeConfirmModal);
  const okC = $('confirmOkBtn');
  if (okC) okC.addEventListener('click', () => {
    const fn = gaidridConfirmFn;
    closeConfirmModal();
    if (typeof fn === 'function') fn();
  });
})();

/* ---- Visual Bookmarks (P2) ---------------------------------------------
   Live from chrome.bookmarks — the extension never stores a copy of
   browser bookmark data. Folders double as the "groups" (filter only).
   Optional 'bookmarks' permission, requested only on explicit activation. */
function bkmTree() { return window.__bkmTree || { items: [], folders: [] }; }
function renderBookmarks() {
  const wrap = document.getElementById('bookmarksWrap');
  const grid = document.getElementById('bkmGrid');
  const empty = document.getElementById('bkmEmpty');
  const en = document.getElementById('bkmEnable');
  const sel = document.getElementById('bkmFolderSelect');
  if (!wrap) return;
  if (state.showBookmarks === false) {
    if (grid) grid.classList.add('hidden');
    if (empty) empty.classList.add('hidden');
    if (en) en.classList.add('hidden');
    wrap.classList.add('hidden');
    return;
  }
  const paintState = (mode, items) => {
    // An empty section is not content: keep the heading and "No … yet" off
    // the page until there is something to show.
    if (mode === 'empty') { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');
    if (en) en.classList.toggle('hidden', mode !== 'prompt');
    if (grid) { grid.classList.toggle('hidden', mode !== 'grid'); }
    if (empty) empty.classList.add('hidden');
    if (sel) sel.classList.toggle('hidden', mode !== 'grid');
    if (grid && mode === 'grid') {
      grid.innerHTML = items.map((it, i) => bkmTileHTML(it, i)).join('');
      requestAnimationFrame(() => { if (typeof paintMarquee === 'function') paintMarquee(); });
    }
  };
  try {
    if (typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.contains) {
      chrome.permissions.contains({ permissions: ['bookmarks'] }, (ok) => {
        if (chrome.runtime && chrome.runtime.lastError) { paintState('hidden', []); wrap.classList.add('hidden'); return; }
        if (!ok) return paintState('prompt', []);
        loadBkmTree((mode, items) => paintState(mode, items));
      });
      return;
    }
  } catch (e) {}
  // No chrome API (preview): render an empty prompt-less state.
  paintState(bkmTree().items.length ? 'grid' : 'empty', bkmTree().items);
}
function loadBkmTree(cb) {
  const apply = (mode, items) => { try { cb(mode, items); } catch (e) {} };
  const modeOf = (list) => bookmarkViewState({ show: true, perm: true, items: list || [] }).mode;
  try {
    if (typeof chrome === 'undefined' || !chrome.bookmarks || !chrome.bookmarks.getTree) {
      apply(modeOf(bkmTree().items), bkmTree().items); return;
    }
    // Trust the full tree; getRecent is only a fallback when getTree is
    // unavailable (non-Chromium builds).
    chrome.bookmarks.getTree((tree) => {
      if (chrome.runtime && chrome.runtime.lastError) tree = null;
      const norm = normalizeBookmarkTree(tree);
      if (!norm.items.length && tree == null) {
        try {
          chrome.bookmarks.getRecent((recent) => {
            window.__bkmTree = normalizeBookmarkTree({ children: (recent || []).filter((n) => n && n.url) });
            paintBkmFolders();
            const selEl = document.getElementById('bkmFolderSelect');
            apply(modeOf(bkmTree().items), bookmarkItemsFiltered(bkmTree().items, selEl ? selEl.value : ''));
          });
        } catch (err) {
          apply(modeOf(bkmTree().items), bkmTree().items);
        }
        return;
      }
      window.__bkmTree = norm;
      paintBkmFolders();
      const selEl = document.getElementById('bkmFolderSelect');
      apply(modeOf(bkmTree().items), bookmarkItemsFiltered(bkmTree().items, selEl ? selEl.value : ''));
    });
  } catch (e) {
    apply(modeOf(bkmTree().items), bkmTree().items);
  }
}
function paintBkmFolders() {
  const sel = document.getElementById('bkmFolderSelect');
  if (!sel) return;
  const cur = sel.value || '';
  const folders = bookmarkFilterFolders(bkmTree().folders);
  sel.innerHTML = folders.map((f) =>
    '<option value="' + escHtml(f.id) + '">' + escHtml(f.id ? (f.title || f.id) : t('bkm_all')) + '</option>'
  ).join('');
  if (cur) sel.value = cur;
}
function bkmTileHTML(it, idx) {
  const letter = (typeof tileLetter === 'function') ? tileLetter(it.title) : '\u2022';
  const iconBox = '<span class="relative w-9 h-9 rounded-2xl bg-white dark:bg-white/[0.07] border border-gray-200/60 dark:border-white/10 shadow-xs flex items-center justify-center overflow-hidden shrink-0"><span class="text-sm font-bold text-gray-500 dark:text-gray-300">' + escHtml(letter) + '</span></span>';
  const actions =
    '<span class="absolute top-0.5 end-0 hidden group-hover:flex items-center gap-0.5 bg-white/95 dark:bg-[#232c38]/95 rounded-full border border-gray-200/60 dark:border-white/10 shadow-md ps-1 pe-0.5">'
    + '<button type="button" data-bkmtile="' + escHtml(it.id) + ':open" data-i18n-aria="bkm_act_open" aria-label="' + escHtml(t('bkm_act_open')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-google-blue transition-colors"><i class="fa-solid fa-up-right-from-square text-[9px]"></i></button>'
    + '<button type="button" data-bkmtile="' + escHtml(it.id) + ':rename" data-i18n-aria="bkm_act_rename" aria-label="' + escHtml(t('bkm_act_rename')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"><i class="fa-solid fa-pen text-[9px]"></i></button>'
    + '<button type="button" data-bkmtile="' + escHtml(it.id) + ':del" data-i18n-aria="bkm_act_delete" aria-label="' + escHtml(t('bkm_act_delete')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><i class="fa-solid fa-trash-can text-[9px]"></i></button>'
    + '</span>';
  return '<a href="' + escHtml(it.url) + '" class="group relative flex flex-col items-center gap-1.5 w-16 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 transition-all">'
    + '<span class="absolute top-1 end-1.5 text-[9px] font-bold text-gray-300 dark:text-gray-600">' + (idx + 1) + '</span>'
    + iconBox
    + '<span class="text-xs text-gray-500 dark:text-gray-400 truncate w-full text-center"><span class="marq">' + escHtml(it.title) + '</span></span>'
    + actions + '</a>';
}
function findBkmItem(id) {
  const list = bkmTree().items || [];
  for (const it of list) if (it.id === id) return it;
  return null;
}
(function gaidridBookmarks() {
  const wrap = document.getElementById('bookmarksWrap');
  // Settings toggle: explicit activation asks for the 'bookmarks' permission.
  const tog = document.getElementById('showBkmBtn');
  if (tog) tog.addEventListener('click', () => {
    const turnOn = state.showBookmarks === false;
    const apply = (on) => {
      state.showBookmarks = on;
      paintToggle(tog, document.getElementById('showBkmCircle'), state.showBookmarks !== false);
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (on) renderBookmarks(); else document.getElementById('bookmarksWrap').classList.add('hidden');
      if (window.GaidridSave) window.GaidridSave();
    };
    try {
      if (turnOn && typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.request) {
        chrome.permissions.request({ permissions: ['bookmarks'] }, (granted) => {
          if (chrome.runtime && chrome.runtime.lastError) granted = false;
          apply(!!granted);
        });
        return;
      }
    } catch (e) {}
    apply(turnOn);
  });
  // In-view enable prompt.
  const en = document.getElementById('bkmEnable');
  if (en) en.addEventListener('click', () => {
    try {
      chrome.permissions.request({ permissions: ['bookmarks'] }, () => {
        void (chrome.runtime && chrome.runtime.lastError);
        state.showBookmarks = true;
        renderBookmarks();
        if (window.GaidridSave) window.GaidridSave();
      });
    } catch (e) { renderBookmarks(); }
  });
  // Folder filter (groups = browser bookmark folders).
  const sel = document.getElementById('bkmFolderSelect');
  if (sel && wrap) sel.addEventListener('change', () => {
    const mode = bookmarkViewState({ show: state.showBookmarks !== false, perm: true, items: bookmarkItemsFiltered(bkmTree().items, sel.value) });
    if (mode.mode === 'grid') {
      document.getElementById('bkmGrid').classList.remove('hidden');
      document.getElementById('bkmEmpty').classList.add('hidden');
      document.getElementById('bkmGrid').innerHTML = mode.items.map((it, i) => bkmTileHTML(it, i)).join('');
      requestAnimationFrame(() => { if (typeof paintMarquee === 'function') paintMarquee(); });
    } else if (mode.mode === 'empty') {
      document.getElementById('bkmGrid').classList.add('hidden');
      document.getElementById('bkmEmpty').classList.remove('hidden');
    } else {
      renderBookmarks();
    }
  });
  // Tile actions: open / rename / delete (delegated, survives re-renders).
  const grid = document.getElementById('bkmGrid');
  if (grid) {
    grid.addEventListener('click', (e) => {
      const el = e.target && e.target.closest ? e.target.closest('[data-bkmtile]') : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const parts = (el.getAttribute('data-bkmtile') || '').split(':');
      const it = findBkmItem(parts[0]);
      if (!it) return;
      if (parts[1] === 'open') {
        try { chrome.tabs && chrome.tabs.create({ url: it.url }); } catch (err) { window.open(it.url, '_blank', 'noopener'); }
      } else if (parts[1] === 'rename') {
        openPromptModal(
          { title: t('bkm_rename').replace('{name}', it.title), value: it.title, placeholder: t('bkm_rename_ph') },
          (v) => {
            if (!v) return;
            try { chrome.bookmarks.update(it.id, { title: v }, () => void (chrome.runtime && chrome.runtime.lastError)); } catch (err) {}
            loadBkmTree((mode, items) => {
              const el2 = document.getElementById('bkmGrid');
              if (el2 && mode === 'grid') { el2.innerHTML = items.map((it2, i) => bkmTileHTML(it2, i)).join(''); requestAnimationFrame(() => { if (typeof paintMarquee === 'function') paintMarquee(); }); }
            });
          }
        );
      } else if (parts[1] === 'del') {
        openConfirmModal(
          t('bkm_del_confirm').replace('{name}', it.title),
          t('delete'),
          () => {
            try { chrome.bookmarks.remove(it.id, () => void (chrome.runtime && chrome.runtime.lastError)); } catch (err) {}
            loadBkmTree();
            renderBookmarks();
          }
        );
      }
    });
    // Tile clicks outside the action buttons fall through to the native
    // <a href> navigation — no preventDefault needed there.
  }
})();

/* ---- Tab Workspaces (P2) ------------------------------------------------
    Local-only snapshots of eligible tabs ({title, url} pairs). The
    'tabs' permission (read tab titles/urls) is requested only on explicit
    activation, mirroring the 'bookmarks' / 'topSites' patterns. Restoring
    opens fresh tabs; invalid (non-http) snapshot URLs are skipped. */
function wsList() { return Array.isArray(state.workspaces) ? state.workspaces : []; }
function renderWorkspaces() {
  if (typeof renderDashboard === 'function') renderDashboard();
  const wrap = document.getElementById('workspacesWrap');
  const list = document.getElementById('wsList');
  const empty = document.getElementById('wsEmpty');
  const en = document.getElementById('wsEnable');
  if (!wrap) return;
  if (state.showWorkspaces === false) {
    if (list) list.classList.add('hidden');
    if (empty) empty.classList.add('hidden');
    if (en) en.classList.add('hidden');
    wrap.classList.add('hidden');
    return;
  }
  const paintState = (mode, workspaces) => {
    wrap.classList.remove('hidden');
    if (en) en.classList.toggle('hidden', mode !== 'prompt');
    if (list) list.classList.toggle('hidden', mode !== 'list');
    // No heading or "No workspaces yet" when empty: the Save button is the
    // one real action, so the section reads as a single "+" row.
    const head = wrap.querySelector('.workspaces-head .nt-section-label');
    if (head) head.classList.toggle('hidden', mode === 'empty');
    if (empty) empty.classList.add('hidden');
    if (list && mode === 'list') {
      list.innerHTML = workspaces.map((ws) => wsRowCardHTML(ws)).join('');
    }
  };
  try {
    if (typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.contains) {
      chrome.permissions.contains({ permissions: ['tabs'] }, (ok) => {
        if (chrome.runtime && chrome.runtime.lastError) { paintState('hidden', []); wrap.classList.add('hidden'); return; }
        if (!ok) return paintState('prompt', []);
        const view = workspaceViewState({ show: true, perm: true, workspaces: sanitizeWorkspaceList(wsList()) });
        paintState(view.mode, view.workspaces);
      });
      return;
    }
  } catch (e) {}
  // No chrome API (preview): list sanitized local workspaces if any.
  const view = workspaceViewState({ show: true, perm: true, workspaces: sanitizeWorkspaceList(wsList()) });
  paintState(view.mode === 'prompt' ? 'empty' : view.mode, view.workspaces);
}
function wsRowCardHTML(ws) {
  const n = ws.tabs.length;
  return '<div data-ws-name="' + escHtml(ws.name) + '" role="button" tabindex="0" aria-label="' + escHtml(t('ws_restore')) + ': ' + escHtml(ws.name) + '" class="group flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10 cursor-pointer">'
    + '<span class="w-9 h-9 shrink-0 rounded-2xl bg-white dark:bg-white/[0.07] border border-gray-200/60 dark:border-white/10 shadow-xs flex items-center justify-center"><i class="fa-solid fa-folder text-[11px] text-gray-400"></i></span>'
    + '<span class="flex-1 min-w-0">'
    + '<span class="block text-xs font-medium text-gray-700 dark:text-gray-200 truncate">' + escHtml(ws.name) + '</span>'
    + '<span class="block text-[10px] text-gray-400 truncate">' + n + ' &middot; ' + escHtml(ws.tabs.map((tb) => tb.title || tb.url).join(', ')) + '</span>'
    + '</span>'
    + '<span class="hidden group-hover:flex items-center gap-0.5 bg-white/95 dark:bg-[#232c38]/95 rounded-full border border-gray-200/60 dark:border-white/10 shadow-md ps-1 pe-0.5 shrink-0">'
    + '<button type="button" data-wstile="' + escHtml(ws.name) + ':rename" data-i18n-aria="ws_rename" aria-label="' + escHtml(t('ws_rename')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"><i class="fa-solid fa-pen text-[9px]"></i></button>'
    + '<button type="button" data-wstile="' + escHtml(ws.name) + ':del" data-i18n-aria="delete" aria-label="' + escHtml(t('delete')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><i class="fa-solid fa-trash-can text-[9px]"></i></button>'
    + '</span>'
    + '</div>';
}
function saveCurrentTabs(name) {
  const doSave = (name) => {
    try {
      const tabs = window.__gaidridPendingTabs || [];
      if (!tabs.length) { openConfirmModal(t('ws_saved_empty'), t('ok'), () => {}); renderWorkspaces(); return; }
      const ws = sanitizeWorkspace({ id: String(Date.now()), name: name, tabs: tabs, savedAt: Date.now() });
      if (!ws) return;
      const list = sanitizeWorkspaceList(wsList());
      list.unshift(ws);
      state.workspaces = sanitizeWorkspaceList(list);
      renderWorkspaces();
      if (window.GaidridSave) window.GaidridSave();
      wsNotify(t('ws_saved').replace('{name}', ws.name));
    } catch (e) { renderWorkspaces(); }
  };
  openPromptModal({ title: t('ws_save'), placeholder: t('ws_save_ph'), value: name ? name : '' }, (v) => {
    if (!workspaceName(v)) { wsNotify(t('ws_name_required')); return; }
    doSave(v);
  });
}
function openWorkspaceTabs(ws) {
  const plan = workspaceRestorePlan(ws);
  const open = () => {
    let opened = 0;
    plan.valid.forEach((u) => {
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url: u.url, active: false });
        else { window.open(u.url, '_blank', 'noopener'); }
        opened++;
      } catch (e) {}
    });
    const msg = plan.skipped.length
      ? t('ws_restore_skipped').replace('{name}', ws.name).replace('{m}', String(plan.skipped.length))
      : t('ws_restore_done').replace('{name}', ws.name);
    wsNotify(opened ? msg : t('ws_restore_none').replace('{name}', ws.name));
  };
  if (restoresNeedConfirm(plan.valid.length)) {
    openConfirmModal(t('ws_restore_confirm').replace('{name}', ws.name), t('ws_restore'), open);
  } else open();
}
function findWsByName(name) {
  const list = sanitizeWorkspaceList(wsList());
  for (const w of list) if (w.name === name) return w;
  return null;
}
/* Small non-blocking toast for workspace feedback (reuses the marquee-free path). */
function wsNotify(msg) {
  let el = document.getElementById('wsToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('opacity-0', 'pointer-events-none');
  if (el.__wsT) clearTimeout(el.__wsT);
  el.__wsT = setTimeout(() => el.classList.add('opacity-0', 'pointer-events-none'), 2400);
}

/* Dismissible Sync warning. The storage adapter calls syncWriteFailed() only
   when chrome.storage.sync reports an error. A quota rejection is the one the
   user can act on; the Local copy has already been committed either way. */
let syncNoticeWarned = false;
function showSyncNotice(msg) {
  const el = document.getElementById('syncNotice');
  const txt = document.getElementById('syncNoticeText');
  if (!el || !txt) return;
  txt.textContent = msg;
  el.classList.remove('hidden');
  el.classList.add('flex');
}
function hideSyncNotice() {
  const el = document.getElementById('syncNotice');
  if (!el) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
}
function syncWriteFailed(err) {
  const msg = String((err && err.message) || err || '');
  if (!/quota|QUOTA_BYTES|MAX_ITEMS|MAX_WRITE/i.test(msg)) {
    console.warn('[Gaidrid] Sync write failed:', msg);
    return;
  }
  if (syncNoticeWarned) return;
  syncNoticeWarned = true;
  showSyncNotice(t('sync_quota_msg'));
}
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('#syncNoticeClose') : null;
  if (b) hideSyncNotice();
});
(function gaidridWorkspaces() {
  const wrap = document.getElementById('workspacesWrap');
  const list = document.getElementById('wsList');
  // Settings toggle: explicit activation asks for the 'tabs' permission.
  const tog = document.getElementById('showWsBtn');
  if (tog) tog.addEventListener('click', () => {
    const turnOn = state.showWorkspaces === false;
    const apply = (on) => {
      state.showWorkspaces = on;
      paintToggle(tog, document.getElementById('showWsCircle'), state.showWorkspaces !== false);
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (on) renderWorkspaces(); else document.getElementById('workspacesWrap').classList.add('hidden');
      if (window.GaidridSave) window.GaidridSave();
    };
    try {
      if (turnOn && typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.request) {
        chrome.permissions.request({ permissions: ['tabs'] }, (granted) => {
          if (chrome.runtime && chrome.runtime.lastError) granted = false;
          apply(!!granted);
        });
        return;
      }
    } catch (e) {}
    apply(turnOn);
  });
  // In-view enable prompt.
  const en = document.getElementById('wsEnable');
  if (en) en.addEventListener('click', () => {
    try {
      chrome.permissions.request({ permissions: ['tabs'] }, () => {
        void (chrome.runtime && chrome.runtime.lastError);
        state.showWorkspaces = true;
        renderWorkspaces();
        if (window.GaidridSave) window.GaidridSave();
      });
    } catch (e) { renderWorkspaces(); }
  });
  // Save current tabs (capture happens at click time, with the permission now granted).
  const sb = document.getElementById('wsSaveBtn');
  if (sb) sb.addEventListener('click', () => {
    const capture = (cb) => {
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
          chrome.tabs.query({}, (tabs) => {
            void (chrome.runtime && chrome.runtime.lastError);
            const snap = [];
            (tabs || []).forEach((b) => {
              const u = b && typeof b.url === 'string' ? b.url : '';
              if (validTabUrl(u)) snap.push({ title: (typeof b.title === 'string' && b.title.trim()) ? b.title.trim() : '', url: u });
            });
            cb(snap);
          });
          return;
        }
      } catch (e) {}
      cb([]);
    };
    capture((snap) => { window.__gaidridPendingTabs = snap; saveCurrentTabs(''); });
  });
  // Row actions: rename / delete stay on their buttons; clicking the card
  // itself restores its tabs. Both are delegated so re-renders keep working.
  if (list) {
    list.addEventListener('click', (e) => {
      const action = e.target && e.target.closest ? e.target.closest('[data-wstile]') : null;
      if (action) {
        e.preventDefault();
        e.stopPropagation();
        const parts = (action.getAttribute('data-wstile') || '').split(':');
        const name = parts.slice(0, -1).join(':');
        const act = parts[parts.length - 1];
        const ws = findWsByName(name);
        if (!ws) return;
        if (act === 'rename') {
          openPromptModal(
            { title: t('ws_rename'), value: ws.name, placeholder: t('ws_save_ph') },
            (v) => {
              const nm = workspaceName(v);
              if (!nm || nm === ws.name) return;
              const list2 = sanitizeWorkspaceList(wsList()).map((w) => (w.name === ws.name ? sanitizeWorkspace({ id: w.id, name: nm, tabs: w.tabs, savedAt: w.savedAt }) : w)).filter(Boolean);
              state.workspaces = sanitizeWorkspaceList(list2);
              renderWorkspaces();
              if (window.GaidridSave) window.GaidridSave();
            }
          );
        } else if (act === 'del') {
          openConfirmModal(
            t('ws_del_confirm').replace('{name}', ws.name),
            t('delete'),
            () => {
              state.workspaces = sanitizeWorkspaceList(wsList()).filter((w) => w.name !== ws.name);
              renderWorkspaces();
              if (window.GaidridSave) window.GaidridSave();
            }
          );
        }
        return;
      }
      const card = e.target && e.target.closest ? e.target.closest('[data-ws-name]') : null;
      if (!card) return;
      const targetWs = findWsByName(card.getAttribute('data-ws-name'));
      if (targetWs) openWorkspaceTabs(targetWs);
    });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target && e.target.closest ? e.target.closest('[data-ws-name]') : null;
      if (!card || e.target !== card) return;
      e.preventDefault();
      const targetWs = findWsByName(card.getAttribute('data-ws-name'));
      if (targetWs) openWorkspaceTabs(targetWs);
    });
  }
})();

/* ---- Smart Tab Manager (Phase 2) -----------------------------------------
   Pure decisions live in js/tab-manager.js; this controller owns the browser
   side effects. chrome.tabs is touched ONLY after the existing 'tabs'
   permission is confirmed by contains(); no permission is ever requested here
   (the Settings toggle remains the sole opt-in). Workspace writes go through
   the frozen window.Gaidrid bridge — no new bridge method, no new prefs key. */
var gaidridTabManagerLoad = null;
var gaidridTabManagerDetach = null;
var gaidridTabManagerAttach = null;
function openTabManager() {
  if (typeof modalShow === 'function') modalShow('tabManagerModal');
  if (typeof gaidridTabManagerAttach === 'function') gaidridTabManagerAttach();
  if (typeof gaidridTabManagerLoad === 'function') gaidridTabManagerLoad();
}
function closeTabManager() {
  if (typeof modalHide === 'function') modalHide('tabManagerModal');
  if (typeof gaidridTabManagerDetach === 'function') gaidridTabManagerDetach();
}
(function gaidridTabManager() {
  const $ = (id) => document.getElementById(id);
  const modal = $('tabManagerModal');
  if (!modal || typeof tabManagerViewModel !== 'function') return;
  const ui = {
    search: $('tmSearch'), group: $('tmGroupBtn'),
    selectAll: $('tmSelectAllBtn'), clearSel: $('tmClearSelBtn'),
    refresh: $('tmRefreshBtn'), close: $('tmCloseBtn'), settings: $('tmSettingsBtn'),
    meta: $('tmMeta'), selectedLabel: $('tmSelectedLabel'), list: $('tmList'),
    save: $('tmSaveBtn'), saveClose: $('tmSaveCloseBtn'), closeSel: $('tmCloseSelBtn')
  };
  const panels = {
    loading: 'tmLoading', denied: 'tmDenied', error: 'tmError',
    empty: 'tmEmpty', 'no-match': 'tmNoMatch', list: 'tmList'
  };
  let tabs = [];
  let selected = [];
  let query = '';
  let group = false;
  let seq = 0;
  let phase = { loading: false, perm: 'unknown', permUnavailable: false, queryOk: null };
  let listening = false;
  let deb = null;

  const bridge = () => (typeof window !== 'undefined' ? window.Gaidrid : null);
  const translate = (k, vars) => { const g = bridge(); return g ? g.t(k, vars) : k; };
  const notify = (msg) => { if (typeof wsNotify === 'function') wsNotify(msg); };
  const isOpen = () => !modal.classList.contains('opacity-0');
  const load = () => { if (typeof gaidridTabManagerLoad === 'function') gaidridTabManagerLoad(); };
  const vmNow = () => tabManagerViewModel({ tabs: tabs, selected: selected, query: query, groupByDomain: group });

  function queryTabs() {
    return new Promise((resolve) => {
      try {
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) {
          resolve({ ok: false, unavailable: true, tabs: [] });
          return;
        }
        chrome.tabs.query({}, (list) => {
          if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, unavailable: false, tabs: [] }); return; }
          resolve({ ok: true, unavailable: false, tabs: Array.isArray(list) ? list : [] });
        });
      } catch (e) { resolve({ ok: false, unavailable: true, tabs: [] }); }
    });
  }
  function loadAfterPermissionCheck(requestSeq) {
    if (requestSeq !== seq || !isOpen()) return;
    phase.perm = bridge() ? bridge().perm('tabs') : 'unknown';
    if (phase.perm !== 'granted') {
      phase.loading = false;
      tabs = [];
      selected = [];
      paint();
      return;
    }
    queryTabs().then((res) => {
      if (requestSeq !== seq || !isOpen()) return;
      phase.loading = false;
      phase.permUnavailable = !!res.unavailable;
      phase.queryOk = res.ok;
      tabs = res.tabs.map((tab, i) => tabMetadata(tab, i));
      selected = reconcileSelection(selected, tabs);
      paint();
    });
  }
  gaidridTabManagerLoad = function () {
    const mine = ++seq;
    phase = { loading: true, perm: bridge() ? bridge().perm('tabs') : 'unknown', permUnavailable: false, queryOk: null };
    paint();
    const observed = typeof refreshPalettePerm === 'function' ? refreshPalettePerm('tabs') : Promise.resolve(null);
    Promise.resolve(observed).then(() => loadAfterPermissionCheck(mine)).catch(() => {
      if (mine !== seq || !isOpen()) return;
      phase = { loading: false, perm: 'unknown', permUnavailable: true, queryOk: false };
      paint();
    });
  };

  function paint() {
    const vm = vmNow();
    selected = vm.selected;
    const panel = tabManagerPanelState({
      loading: phase.loading, perm: phase.perm, permUnavailable: phase.permUnavailable,
      queryOk: phase.queryOk, total: vm.total, shown: vm.shown
    });
    Object.keys(panels).forEach((k) => {
      const el = $(panels[k]);
      if (el) el.classList.toggle('hidden', k !== panel);
    });
    if (ui.meta) ui.meta.textContent = (panel === 'list' || panel === 'no-match')
      ? translate('tm_showing', { n: vm.shown, m: vm.total }) : '';
    if (ui.group) {
      ui.group.setAttribute('aria-pressed', group ? 'true' : 'false');
      ui.group.classList.toggle('is-selected-neutral', group);
    }
    renderRows(vm, panel);
    paintSelection();
  }

  function tabRowHTML(tab, vm, api) {
    const title = tab.title || tab.hostname || tab.url || translate('tm_untitled');
    const sub = tab.hostname || tab.url;
    const fav = tab.favicon
      ? '<img data-tm-fav src="' + api.esc(tab.favicon) + '" alt="" class="w-4 h-4 object-contain shrink-0">'
      : '<i class="fa-solid fa-globe text-[11px] text-gray-400 w-4 text-center shrink-0"></i>';
    const badges = [
      tab.active ? '<span class="text-[10px] font-medium text-google-blue">' + api.esc(translate('tm_active')) + '</span>' : '',
      vm.duplicateFlags[tab.key] ? '<span class="text-[10px] font-medium text-google-yellow">' + api.esc(translate('tm_duplicate')) + '</span>' : ''
    ].filter(Boolean).join(' ');
    return '<label data-tm-row="1" data-tm-key="' + api.esc(tab.key) + '" data-tm-id="' + api.esc(String(tab.id == null ? '' : tab.id)) + '" data-tm-url="' + api.esc(tab.url || '') + '" tabindex="-1" class="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer">'
      + '<input type="checkbox" data-tm-key="' + api.esc(tab.key) + '"' + (vm.selected.indexOf(tab.key) !== -1 ? ' checked' : '') + ' class="w-4 h-4 shrink-0">'
      + fav
      + '<span class="flex-1 min-w-0"><span class="block text-xs font-medium text-gray-700 dark:text-gray-200 truncate">' + api.esc(title) + '</span>'
      + '<span class="block text-[10px] text-gray-400 truncate">' + api.esc(sub) + '</span></span>'
      + '<span class="flex items-center gap-1.5 shrink-0">' + badges + '</span>'
      + '</label>';
  }

  function renderRows(vm, panel) {
    if (!ui.list) return;
    if (panel !== 'list') { ui.list.innerHTML = ''; return; }
    const api = bridge();
    const sections = vm.groups ? vm.groups : [{ domain: '', tabs: vm.visible }];
    ui.list.innerHTML = sections.map((sec) => {
      const head = vm.groups
        ? '<div class="text-[10px] font-semibold uppercase tracking-wider text-gray-400 pt-1">' + api.esc(sec.domain || translate('tm_untitled')) + '</div>'
        : '';
      return head + sec.tabs.map((tab) => tabRowHTML(tab, vm, api)).join('');
    }).join('');
  }

  // Selection-only repaint keeps checkbox focus intact during keyboard use.
  function paintSelection() {
    const chosen = new Set(vmNow().selected);
    if (ui.selectedLabel) ui.selectedLabel.textContent = translate('tm_selected', { n: chosen.size });
    [ui.save, ui.saveClose, ui.closeSel].forEach((b) => { if (b) b.disabled = chosen.size === 0; });
    if (!ui.list) return;
    ui.list.querySelectorAll('input[data-tm-key]').forEach((cb) => {
      const on = chosen.has(cb.getAttribute('data-tm-key'));
      cb.checked = on;
      const row = cb.closest('label');
      if (row) row.classList.toggle('is-selected-neutral', on);
    });
  }

  function requireSelection() {
    if (selected.length) return true;
    notify(translate('tm_select_first'));
    return false;
  }
  function requirePermission() {
    const g = bridge();
    if (g && g.perm('tabs') === 'granted') return true;
    load();
    return false;
  }
  function askName(cb) {
    if (typeof openPromptModal !== 'function') return;
    openPromptModal({ title: translate('ws_save'), placeholder: translate('ws_save_ph'), value: '' }, (v) => {
      if (!workspaceName(v)) { notify(translate('ws_name_required')); return; }
      cb(v);
    });
  }
  function saveWorkspaceSnapshot(name, onDone) {
    const g = bridge();
    if (!g) { onDone(null); return; }
    const built = buildTabWorkspace(name, tabs, selected, { now: Date.now() });
    if (!built.workspace) { notify(translate('tm_saved_none')); onDone(null); return; }
    const list = (g.read('workspaces') || []).slice();
    list.unshift(built.workspace);
    if (g.patch({ workspaces: sanitizeWorkspaceList(list) }) !== true) {
      notify(translate('tm_no_ws'));
      onDone(null);
      return;
    }
    g.save();
    if (typeof renderWorkspaces === 'function') renderWorkspaces();
    notify(translate('tm_save_done', { n: built.tabs.length, name: built.workspace.name }));
    onDone({ ok: true, savedKeys: built.keys, skipped: built.skipped });
  }
  function closeTabs(keys) {
    const g = bridge();
    if (!g || g.perm('tabs') !== 'granted') return;
    const ids = [];
    keys.forEach((k) => {
      const row = tabs.find((x) => x.key === k);
      if (row && row.closeable) ids.push(row.id);
    });
    if (!ids.length) return;
    try {
      if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.remove) return;
      chrome.tabs.remove(ids, () => {
        void (chrome.runtime && chrome.runtime.lastError);
        notify(translate('tm_closed_done', { n: ids.length }));
        load();
      });
    } catch (e) { notify(translate('tm_error')); }
  }

  // One shared handler reference makes add/removeListener symmetric.
  const changeHandler = () => {
    clearTimeout(deb);
    deb = setTimeout(() => { if (isOpen()) load(); }, 180);
  };
  gaidridTabManagerAttach = function () {
    if (listening || typeof chrome === 'undefined' || !chrome.tabs) return;
    try {
      chrome.tabs.onRemoved.addListener(changeHandler);
      chrome.tabs.onUpdated.addListener(changeHandler);
      chrome.tabs.onActivated.addListener(changeHandler);
      listening = true;
    } catch (e) {}
  };
  gaidridTabManagerDetach = function () {
    clearTimeout(deb);
    if (!listening) return;
    try {
      chrome.tabs.onRemoved.removeListener(changeHandler);
      chrome.tabs.onUpdated.removeListener(changeHandler);
      chrome.tabs.onActivated.removeListener(changeHandler);
    } catch (e) {}
    listening = false;
  };

  if ($('tabsBtn')) $('tabsBtn').addEventListener('click', openTabManager);
  if (ui.close) ui.close.addEventListener('click', closeTabManager);
  if (ui.refresh) ui.refresh.addEventListener('click', () => { if (isOpen()) load(); });
  if (ui.settings) ui.settings.addEventListener('click', () => {
    closeTabManager();
    if (typeof clickBtn === 'function') clickBtn('settingsBtn');
  });
  if (ui.search) ui.search.addEventListener('input', () => { query = ui.search.value || ''; paint(); });
  if (ui.group) ui.group.addEventListener('click', () => { group = !group; paint(); });
  if (ui.selectAll) ui.selectAll.addEventListener('click', () => {
    selected = selectTabs(selected, vmNow().visible.map((t) => t.key));
    paintSelection();
  });
  if (ui.clearSel) ui.clearSel.addEventListener('click', () => { selected = []; paintSelection(); });
  if (ui.list) {
    ui.list.addEventListener('change', (e) => {
      const cb = e.target && e.target.matches && e.target.matches('input[data-tm-key]') ? e.target : null;
      if (!cb) return;
      selected = toggleTabSelection(selected, cb.getAttribute('data-tm-key'));
      paintSelection();
    });
    // Broken/missing favicons fall back to the globe glyph without inline JS.
    ui.list.addEventListener('error', (e) => {
      const img = e.target && e.target.matches && e.target.matches('img[data-tm-fav]') ? e.target : null;
      if (!img || !img.parentNode) return;
      const i = document.createElement('i');
      i.className = 'fa-solid fa-globe text-[11px] text-gray-400 w-4 text-center shrink-0';
      img.parentNode.replaceChild(i, img);
    }, true);
  }
  if (ui.save) ui.save.addEventListener('click', () => {
    if (!requireSelection() || !requirePermission()) return;
    askName((name) => saveWorkspaceSnapshot(name, () => {}));
  });
  if (ui.saveClose) ui.saveClose.addEventListener('click', () => {
    if (!requireSelection() || !requirePermission()) return;
    const g = bridge();
    const keys = selected.slice();
    askName((name) => {
      g.confirm(translate('tm_save_close_confirm', { n: keys.length, name: name }), () => {
        saveWorkspaceSnapshot(name, (saved) => {
          const decision = tabCloseDecision(saved, keys);
          if (decision.reason === 'ready') closeTabs(decision.close);
        });
      });
    });
  });
  if (ui.closeSel) ui.closeSel.addEventListener('click', () => {
    if (!requireSelection() || !requirePermission()) return;
    const g = bridge();
    const keys = selected.slice();
    g.confirm(translate('tm_close_confirm', { n: keys.length }), () => closeTabs(keys));
  });

  // Small action surface for the shared context menu. It reuses the same
  // permission checks and close path as the toolbar buttons.
  window.GaidridTabManagerActions = Object.freeze({
    closeTab: (key) => { if (requirePermission()) closeTabs([key]); },
    closeOthers: (key) => {
      if (!requirePermission()) return;
      closeTabs(tabs.filter((t) => t.key !== key && t.closeable).map((t) => t.key));
    },
    copyUrl: (key) => {
      const found = tabs.find((t) => t.key === key);
      if (found && found.url && navigator.clipboard) navigator.clipboard.writeText(found.url).catch(() => {});
    }
  });
})();

/* ---- Daily dashboard (opt-in; reads local data only, never fetches) ------ */
function renderDashboard() {
  const wrap = document.getElementById('dashboardWrap');
  const box = document.getElementById('dashboardRows');
  if (!wrap || !box) return;
  const view = dashboardViewState(state.showDashboard === true);
  wrap.classList.toggle('hidden', view.mode !== 'show');
  if (view.mode !== 'show') return;
  const s = dashboardSummary({
    tasks: state.tasks, pomoStats: state.pomoStats,
    newsRead: state.newsRead, workspaces: state.workspaces
  }, pomoDayStr(new Date()));
  const cell = (tool, label, value) =>
    '<button type="button" data-dash-tool="' + tool + '" class="text-start px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">'
    /* min-w-0: grid columns default to a 1fr min-content floor, which lets a
       long label push the whole card past the column (and the 2-col grid
       off the 375px viewport). */
    + '<div class="text-[10px] text-gray-400 truncate min-w-0">' + escHtml(label) + '</div>'
    + '<div class="text-sm font-semibold text-gray-700 dark:text-gray-200 tabular-nums">' + escHtml(value) + '</div>'
    + '</button>';
  const cells = [];
  // Zero focus minutes are not a stat; hide the cell until there is history.
  if (s.focusToday > 0) cells.push(cell('pomo', t('dash_focus'), String(s.focusToday)));
  cells.push(cell('tasks', t('dash_tasks'),
    s.tasksOpen ? t('dash_tasks_left').replace('{n}', String(s.tasksOpen))
      : t('dash_tasks_done').replace('{n}', String(s.tasksDone))));
  if (s.newsRead > 0) cells.push(cell('news', t('dash_news'), String(s.newsRead)));
  if (s.workspaces > 0) cells.push(cell('workspaces', t('dash_workspaces'), String(s.workspaces)));
  box.innerHTML = cells.join('');
}
(function gaidridDashboard() {
  const rows = document.getElementById('dashboardRows');
  if (rows) rows.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-dash-tool]') : null;
    if (!b) return;
    const tool = b.getAttribute('data-dash-tool');
    if (tool === 'workspaces') {
      const w = document.getElementById('workspacesWrap');
      if (w) { w.classList.remove('hidden'); w.scrollIntoView({ block: 'center' }); }
      return;
    }
    const id = { pomo: 'pomoBtn', tasks: 'tasksBtn', news: 'newsBtn' }[tool];
    const target = id ? document.getElementById(id) : null;
    if (target) target.click();
  });
  const btn = document.getElementById('showDashBtn');
  if (btn) btn.addEventListener('click', () => {
    state.showDashboard = state.showDashboard !== true;
    paintToggle(btn, document.getElementById('showDashCircle'), state.showDashboard === true);
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    renderDashboard();
    if (window.GaidridSave) window.GaidridSave();
  });
})();

function closeNotes() { modalHide('notesModal'); }
function openNotes() { syncNotesArea(); modalShow('notesModal'); }
function syncNotesArea() {
  const na = document.getElementById('notesArea');
  if (na && (state.notes || '') !== na.value) na.value = state.notes || '';
}
function showOnboarding() { modalShow('onboardModal'); }
function hideOnboarding() { modalHide('onboardModal'); }
function onboardingIsOpen() {
  const m = document.getElementById('onboardModal');
  return !!(m && !m.classList.contains('opacity-0') && !m.hasAttribute('inert'));
}
// Shared by Get Started, backdrop and Escape. The dialog is closed only after
// the installation-local completion write has succeeded.
function finishOnboarding(onSuccess) {
  const api = window.GaidridOnboarding;
  if (!api || typeof api.complete !== 'function') {
    console.warn('[Gaidrid] onboarding completion API unavailable');
    return;
  }
  api.complete().then(() => {
    hideOnboarding();
    if (typeof onSuccess === 'function') onSuccess();
  }).catch((err) => {
    // No UI change: the dialog stays open and the user can retry.
    console.warn('[Gaidrid] onboarding completion failed:', err);
  });
}

/* First run: a single quiet row of actions so the page is never an empty room.
   It is shown only when no portable prefs exist yet and disappears after an
   action (or on the next load, because the action saved prefs). */
function showFirstRunRow(show) {
  const row = document.getElementById('firstRunRow');
  if (!row) return;
  row.classList.toggle('hidden', !show);
  row.classList.toggle('flex', !!show);
}
(function gaidridFirstRun() {
  const row = document.getElementById('firstRunRow');
  if (!row) return;
  const dismiss = () => showFirstRunRow(false);
  const add = document.getElementById('frAddShortcuts');
  if (add) add.addEventListener('click', () => {
    const b = document.getElementById('openAddAppBtn');
    if (b) b.click();
    dismiss();
  });
  const top = document.getElementById('frShowTopSites');
  if (top) top.addEventListener('click', () => {
    try {
      if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) return;
      chrome.permissions.request({ permissions: ['topSites'] }, (granted) => {
        if (chrome.runtime && chrome.runtime.lastError) granted = false;
        if (!granted) return;
        state.showTopSites = true;
        if (typeof syncSettingsUI === 'function') syncSettingsUI();
        if (typeof renderTopSites === 'function') renderTopSites();
        if (window.GaidridSave) window.GaidridSave();
        dismiss();
      });
    } catch (e) {}
  });
  const save = document.getElementById('frSaveTabs');
  if (save) save.addEventListener('click', () => {
    try {
      if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) return;
      chrome.permissions.request({ permissions: ['tabs'] }, (granted) => {
        if (chrome.runtime && chrome.runtime.lastError) granted = false;
        if (!granted) return;
        state.showWorkspaces = true;
        if (typeof syncSettingsUI === 'function') syncSettingsUI();
        if (typeof renderWorkspaces === 'function') renderWorkspaces();
        const b = document.getElementById('wsSaveBtn');
        if (b) b.click();
        dismiss();
      });
    } catch (e) {}
  });
})();

(function gaidridFeatures() {
  const showTopBtn = document.getElementById('showTopBtn');
  if (showTopBtn) showTopBtn.addEventListener('click', () => {
    const turnOn = !state.showTopSites;
    const applyTop = (on) => {
      state.showTopSites = on;
      paintToggle(showTopBtn, document.getElementById('showTopCircle'), state.showTopSites);
      renderTopSites();
    };
    try {
      if (turnOn && typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.request) {
        chrome.permissions.request({ permissions: ['topSites'] }, (granted) => {
          if (chrome.runtime && chrome.runtime.lastError) granted = false;
          applyTop(!!granted);
        });
        return;
      }
      if (!turnOn && typeof chrome !== 'undefined' && chrome.permissions && chrome.permissions.remove) {
        try { chrome.permissions.remove({ permissions: ['topSites'] }); } catch (e) {}
      }
    } catch (e) {}
    applyTop(turnOn);
  });
  renderTopSites();

  const topEn = document.getElementById('topSitesEnable');
  if (topEn) topEn.addEventListener('click', () => {
    try {
      chrome.permissions.request({ permissions: ['topSites'] }, () => {
        void (chrome.runtime && chrome.runtime.lastError);
        renderTopSites();
      });
    } catch (e) { renderTopSites(); }
  });

  const notesBtn = document.getElementById('notesBtn');
  if (notesBtn) notesBtn.addEventListener('click', openNotes);
  const cn = document.getElementById('closeNotesBtn');
  if (cn) cn.addEventListener('click', closeNotes);
  let notesT = null;
  let notesSaveState = ''; // '' until the first edit, then saving/saved
  const na = document.getElementById('notesArea');
  const ns = document.getElementById('notesSaved');
  const nc = document.getElementById('notesCount');
  const ncp = document.getElementById('notesCopyBtn');
  const paintNotesCount = () => {
    if (!nc || !na) return;
    const val = na.value || '';
    const words = val.trim() ? val.trim().split(/\s+/).length : 0;
    nc.textContent = t('notes_words').replace('{w}', String(words)).replace('{c}', String(val.length));
  };
  const paintNotesSave = () => {
    if (!ns) return;
    ns.textContent = notesSaveState === 'saving' ? t('notes_saving') : notesSaveState === 'saved' ? t('notes_saved') : '';
    ns.classList.toggle('hidden', !notesSaveState);
  };
  if (na) {
    if (state.notes) na.value = state.notes;
    paintNotesCount();
    na.addEventListener('input', () => {
      state.notes = na.value;
      paintNotesCount();
      notesSaveState = 'saving';
      paintNotesSave();
      clearTimeout(notesT);
      notesT = setTimeout(() => {
        if (window.GaidridSave) window.GaidridSave();
        notesSaveState = 'saved';
        paintNotesSave();
      }, 600);
    });
  }
  if (ncp && na) {
    let copyT = null;
    ncp.addEventListener('click', () => {
      if (!na.value || !navigator.clipboard || !navigator.clipboard.writeText) return;
      navigator.clipboard.writeText(na.value).then(() => {
        ncp.textContent = t('notes_copied');
        clearTimeout(copyT);
        copyT = setTimeout(() => { ncp.textContent = t('notes_copy'); }, 1400);
      }).catch(() => {});
    });
  }

  const od = document.getElementById('onboardDoneBtn');
  if (od) od.addEventListener('click', () => finishOnboarding(() => {
    if (window.GaidridSave) window.GaidridSave();
    searchInput.focus();
  }));
})();

/* ---- Splash screen: hide after load (click skips, failsafe removes) ---- */
(function gaidridSplash() {
  const hide = () => {
    const s = document.getElementById('splash');
    if (!s || s.classList.contains('hide')) return;
    s.classList.add('hide');
    setTimeout(() => { const el = document.getElementById('splash'); if (el) el.remove(); }, 600);
  };
  const sp = document.getElementById('splash');
  if (sp) sp.addEventListener('click', hide);
  window.addEventListener('load', () => setTimeout(hide, 900));
  setTimeout(hide, 3000);
})();

/* ---- Instant answers: offline calculator (no eval; recursive-descent parser) ---- */
function tryCalc(q) {
  const expr = String(q || '').trim().replace(/,/g, '');
  if (!expr || !/[0-9)]/.test(expr) || !/[+\-*/%^]/.test(expr)) return null;
  if (!/^[0-9+\-*/%^().\s]+$/.test(expr)) return null;
  try {
    const toks = [];
    const re = /\s*(\d+\.?\d*|\.\d+|[+\-*/%^()])\s*/g;
    let m;
    let len = 0;
    while ((m = re.exec(expr)) !== null) { toks.push(m[1]); len += m[0].length; }
    if (!toks.length || len !== expr.length) return null;
    let p = 0;
    const peek = () => toks[p];
    function parseE() {
      let v = parseT();
      while (peek() === '+' || peek() === '-') { const op = toks[p++]; const r = parseT(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function parseT() {
      let v = parseF();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        const op = toks[p++];
        const r = parseF();
        if (op === '*') v *= r;
        else if (op === '/') { if (r === 0) return NaN; v /= r; }
        else v %= r;
      }
      return v;
    }
    function parseF() {
      let neg = false;
      while (peek() === '+' || peek() === '-') { if (peek() === '-') neg = !neg; p++; }
      let v = parseP();
      if (peek() === '^') { p++; v = Math.pow(v, parseF()); }
      return neg ? -v : v;
    }
    function parseP() {
      const tok = toks[p++];
      if (tok === '(') { const v = parseE(); if (toks[p++] !== ')') throw new Error('paren'); return v; }
      const n = parseFloat(tok);
      if (isNaN(n)) throw new Error('num');
      return n;
    }
    const v = parseE();
    if (p !== toks.length || typeof v !== 'number' || isNaN(v) || !isFinite(v)) return null;
    return fmtNum(v);
  } catch (e) { return null; }
}
function fmtNum(v) {
  if (Object.is(v, -0)) v = 0;
  return parseFloat(v.toPrecision(10)).toString();
}

/* ---- Focus timer -------------------------------------------------------
   Timestamp-based and alarm-backed: pomoEndsAt survives reloads, and
   chrome.alarms finishes the session while the page is closed. */
const ALARM_NAME = 'gaidrid-focus-timer';
let pomoTimer = null;
let pomoStarted = false;

function pomoLeftSeconds() {
  if (state.pomoRunning) return focusSecondsLeft(state.pomoEndsAt, Date.now());
  if (typeof state.pomoLeftCached === 'number' && state.pomoLeftCached > 0) return state.pomoLeftCached;
  return state.pomoMode === 'break' ? FOCUS_BREAK_MIN * 60 : focusDurationSeconds(state.pomoDuration);
}
function pomoAlarmSet(endsAt) {
  try {
    if (typeof chrome === 'undefined' || !chrome.alarms || !endsAt) return;
    chrome.alarms.create(ALARM_NAME, { when: endsAt });
  } catch (e) {}
}
function pomoAlarmClear() {
  try { if (typeof chrome !== 'undefined' && chrome.alarms) chrome.alarms.clear(ALARM_NAME); } catch (e) {}
}
function pomoTrayText() {
  const label = (typeof titleOf === 'function') ? null : null;
  return state.pomoRunning ? focusFormatClock(pomoLeftSeconds()) : '';
}
function pomoPaint() {
  const left = pomoLeftSeconds();
  const clock = localizeDigits(focusFormatClock(left));
  const timeEl = document.getElementById('pomoTime');
  const l = document.getElementById('pomoLabel');
  const ic = document.getElementById('pomoToggleIcon');
  const tb = document.getElementById('pomoToggle');
  const lbl = document.getElementById('pomoToggleLabel');
  const skip = document.getElementById('pomoSkip');
  const menu = document.getElementById('pomoMenuTime');
  const action = focusButtonLabel(state.pomoRunning, pomoStarted, state.pomoMode);
  if (timeEl) timeEl.textContent = clock;
  if (l) l.textContent = state.pomoMode === 'focus' ? t('pomo_focus') : t('pomo_break');
  if (ic) ic.className = state.pomoRunning ? 'fa-solid fa-pause text-[10px]' : 'fa-solid fa-play text-[10px]';
  if (tb) tb.title = t('pomo_' + action);
  if (lbl) {
    lbl.setAttribute('data-i18n', 'pomo_' + action);
    lbl.textContent = t('pomo_' + action);
  }
  if (skip) skip.classList.toggle('hidden', state.pomoMode !== 'break');
  if (menu) {
    menu.textContent = state.pomoRunning ? clock : '';
    menu.classList.toggle('hidden', !state.pomoRunning);
  }
  document.querySelectorAll('#pomoDurations [data-pomo-min]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-pomo-min')) === Number(state.pomoDuration)));
  });
  const chip = document.querySelector('#windowTray [data-win="pomoModal"] .window-tray-label');
  if (chip) chip.textContent = state.pomoRunning ? t('pomo_title') + ' ' + clock : t('pomo_title');
}
function pomoChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.22 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.2);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.22);
    });
    setTimeout(() => { if (ctx.close) ctx.close(); }, 900);
  } catch (e) {}
}
function hasNotifyPerm() {
  return new Promise((res) => {
    if (typeof chrome === 'undefined' || !chrome.notifications || !chrome.permissions || !chrome.permissions.contains) { res(true); return; }
    try { chrome.permissions.contains({ permissions: ['notifications'] }, (g) => res(!!g)); } catch (e) { res(false); }
  });
}
function ensureNotifyPerm() {
  return hasNotifyPerm().then((g) => {
    if (g) return true;
    return new Promise((res) => {
      if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) { res(true); return; }
      try { chrome.permissions.request({ permissions: ['notifications'] }, (x) => res(!!x)); } catch (e) { res(false); }
    });
  });
}
function pomoNotifyDone(msg) {
  if (state.pomoNotify !== false) {
    try {
      if (typeof chrome !== 'undefined' && chrome.notifications) {
        hasNotifyPerm().then((g) => {
          if (!g) return;
          chrome.notifications.create('gaidrid-pomo', {
            type: 'basic', iconUrl: 'assets/icons/icon128.png',
            title: 'Gaidrid · Focus timer', message: msg, priority: 1
          });
        });
      }
    } catch (e) {}
  }
  pomoChime();
}
function pomoCreditTask() {
  const task = taskList().find((tk) => tk.id === state.activeTask);
  if (!task || task.done) return;
  state.tasks = taskList().map((tk) => (tk.id === task.id ? { id: tk.id, text: tk.text, done: true } : tk));
  state.activeTask = null;
  if (typeof paintTasks === 'function') paintTasks();
}
function pomoFinish(firedMode) {
  const mode = firedMode || state.pomoMode;
  const next = focusFinishState(mode, state.pomoDuration, Date.now());
  pomoAlarmClear();
  clearInterval(pomoTimer);
  state.pomoLeftCached = 0;
  state.pomoMode = next.mode;
  state.pomoEndsAt = next.running ? next.endsAt : 0;
  state.pomoRunning = next.running;
  pomoStarted = false;
  if (next.doneFocus) { recordPomoSession(); pomoCreditTask(); }
  pomoPaint();
  if (next.doneFocus) pomoNotifyDone(t('pomo_focus_done'));
  if (window.GaidridSave) window.GaidridSave();
}
function pomoStart() {
  const seconds = pomoLeftSeconds() || focusDurationSeconds(state.pomoDuration);
  state.pomoEndsAt = Date.now() + seconds * 1000;
  state.pomoRunning = true;
  pomoStarted = true;
  state.pomoLeftCached = 0;
  pomoAlarmSet(state.pomoEndsAt);
  clearInterval(pomoTimer);
  pomoTimer = setInterval(pomoTick, 1000);
  pomoPaint();
  if (window.GaidridSave) window.GaidridSave();
}
function pomoPause() {
  state.pomoLeftCached = pomoLeftSeconds();
  state.pomoRunning = false;
  state.pomoEndsAt = 0;
  pomoAlarmClear();
  clearInterval(pomoTimer);
  pomoPaint();
  if (window.GaidridSave) window.GaidridSave();
}
function pomoTick() {
  if (!state.pomoRunning) return;
  if (Date.now() < state.pomoEndsAt) { pomoPaint(); return; }
  pomoFinish(state.pomoMode);
}
function pomoRestore() {
  const restored = focusRestore(state, Date.now());
  state.pomoDuration = restored.duration;
  state.pomoMode = restored.mode;
  state.pomoEndsAt = restored.endsAt;
  state.pomoRunning = restored.running;
  pomoStarted = restored.running;
  if (restored.expired) {
    pomoFinish(restored.expiredMode);
    return;
  }
  if (restored.running) {
    pomoAlarmSet(restored.endsAt);
    clearInterval(pomoTimer);
    pomoTimer = setInterval(pomoTick, 1000);
  }
  pomoPaint();
}
function pomoSkipBreakNow() {
  const idle = focusSkipBreak(state.pomoDuration);
  state.pomoMode = idle.mode;
  state.pomoEndsAt = 0;
  state.pomoRunning = false;
  pomoStarted = false;
  state.pomoLeftCached = 0;
  pomoAlarmClear();
  clearInterval(pomoTimer);
  pomoPaint();
  if (window.GaidridSave) window.GaidridSave();
}

/* ---- Daily quote (local rotation, no network) ---- */
const QUOTES = [
  'Calm mind, clear tab.',
  'Focus is a feature.',
  'Less noise, more signal.',
  'Start small, finish calm.',
  'Attention is precious. Spend it well.',
  'One tab, one task.',
  'Breathe in, begin.',
  'Clarity comes from subtraction.',
  'Do the next right thing.',
  'Quiet tools, loud results.',
  'Make today load fast.',
  'Less, but better.'
];
function paintQuote() {
  const el = document.getElementById('quoteText');
  if (!el) return;
  const day = Math.floor(Date.now() / 86400000);
  const arr = (typeof gaidridLang === 'function' && gaidridLang() === 'ar') ? QUOTES_AR : QUOTES;
  el.textContent = '\u201C' + arr[day % arr.length] + '\u201D';
}
paintQuote();

/* ---- Theme modes: light / dark / auto ---- */
function syncDinoTheme(dark) {
  try {
    const f = document.getElementById('dinoFrame');
    if (f && f.contentDocument) f.contentDocument.documentElement.classList.toggle('gaidrid-dark', dark);
  } catch (e) {}
}
function readDinoMoon() {
  const f = document.getElementById('dinoFrame');
  try {
    if (!f || !f.contentDocument) return;
    const sysDark = f.contentWindow.matchMedia('(prefers-color-scheme: dark)').matches;
    dinoMoon = f.contentDocument.documentElement.classList.contains('inverted') !== sysDark;
    // defer the parent re-theme one frame so the game's own invert frame paints alone
    if (readDinoMoon._c) cancelAnimationFrame(readDinoMoon._c);
    readDinoMoon._c = requestAnimationFrame(() => {
      readDinoMoon._c = requestAnimationFrame(() => applyTheme());
    });
  } catch (e) {}
}
function observeDinoMoon() {
  const f = document.getElementById('dinoFrame');
  try {
    const d = f && f.contentDocument;
    if (!d || !d.documentElement) return;
    readDinoMoon();
    if (d.__moonObserved) return;
    d.__moonObserved = true;
    new MutationObserver(readDinoMoon).observe(d.documentElement, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}
}
// Localize Western digits (Arabic-Indic in Arabic). Digits live in the dict
// so app.js stays Arabic-free for the audit gate.
function localizeDigits(s) {
  const out = String(s);
  if (typeof gaidridLang !== 'function' || gaidridLang() !== 'ar') return out;
  const map = t('ar_digits');
  return out.replace(/[0-9]/g, (d) => map[+d] || d);
}
// Day period word, localized via the day_am / day_pm dictionary keys.
function dayPeriod(h) {
  if (typeof gaidridLang === 'function' && gaidridLang() === 'ar') return h < 12 ? t('day_am') : t('day_pm');
  return h < 12 ? 'AM' : 'PM';
}
// Tab favicon follows the resolved page theme. Every theme change flows
// through applyTheme() — manual toggles, Auto + prefers-color-scheme changes,
// the night window and the offline/dino override — so a single swap keeps the
// icon legible on both light and dark tab bars. The two SVGs have identical
// geometry, so nothing clips or distorts.
function syncFavicon(dark) {
  const link = document.querySelector('link[rel="icon"]');
  if (!link || typeof faviconForDark !== 'function') return;
  const href = faviconForDark(dark);
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
}
// nightNow(s, e) now lives in js/night-window.js; the dark decision itself
// is the pure resolveThemeDark() in js/theme.js (unit-tested).
function applyTheme() {
  const dark = resolveThemeDark(
    state.themeMode || 'auto',
    !!state.autoNight,
    state.autoNightStart, state.autoNightEnd,
    !!offlineMode, dinoMoon,
    window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : null,
    nightNow
  );
  const root = document.documentElement;
  root.setAttribute('data-accent', state.accent || 'blue');
  syncFavicon(dark);
  const changed = root.classList.toggle('dark', dark);
  if (changed && !root.classList.contains('theme-swap')) {
    root.classList.add('theme-swap');
    clearTimeout(applyTheme.swapT);
    applyTheme.swapT = setTimeout(() => root.classList.remove('theme-swap'), 700);
  }
  syncDinoTheme(dark);
}

/* ---- Background custom layer: preset swatches (Backdrop) + watermark
   show/opacity. Preset art lives in css/gaidrid.css keyed on
   html[data-bgstyle] (set on documentElement so theme-init.js can pre-paint
   it before <body> exists); the watermark wrapper is a separate z-0 layer on
   top. The offline dino iframe owns its own theme, so its look is untouched
   by the backdrop. ---- */
const BG_STYLES = ['auto', 'plain', 'dots', 'grid', 'rays'];
function resolveBgStyle(s) {
  return BG_STYLES.indexOf(s) !== -1 ? s : 'auto';
}
function resolveBgOpacity(op) {
  return (typeof op === 'number' && isFinite(op) && op >= 0 && op <= 1) ? op : 0.08;
}
function applyBgStyle() {
  const root = document.documentElement;
  const s = resolveBgStyle(state.bgStyle);
  root.setAttribute('data-bgstyle', s);
  const op = 0.08;
  root.style.setProperty('--bgw-op', String(op));
  if (state.bgWatermark === false) root.setAttribute('data-wmoff', '');
  else root.removeAttribute('data-wmoff');
  const wrap = document.getElementById('bgWrap');
  if (wrap) {
    // Inline opacity matches the pre-paint variable (kept in sync by theme-init)
    // and overrides the CSS var while the app is running.
    wrap.style.opacity = state.bgWatermark === false ? '' : String(op);
  }
}
function paintBgStyle() {
  const cur = resolveBgStyle(state.bgStyle);
  document.querySelectorAll('#bgStyles [data-bgstyle]').forEach((b) => {
    const on = b.getAttribute('data-bgstyle') === cur;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.classList.toggle('shadow-md', on);
    b.classList.toggle('is-selected', on);
  });
  const btn = document.getElementById('bgWmBtn');
  const cir = document.getElementById('bgWmCircle');
  if (btn && cir) paintToggle(btn, cir, state.bgWatermark !== false);
}

function paintThemeSeg() {
  const m = state.themeMode || 'auto';
  const map = { light: 'themeLight', dark: 'themeDark', auto: 'themeAuto' };
  Object.keys(map).forEach((k) => {
    const b = document.getElementById(map[k]);
    if (b) b.setAttribute('aria-pressed', String(k === m));
  });
  const label = document.getElementById('themeFieldLabel');
  if (label) label.textContent = t('theme_' + m);
}

(function gaidridV2() {
  pomoRestore();
  const pt = document.getElementById('pomoToggle');
  if (pt) pt.addEventListener('click', () => { if (state.pomoRunning) pomoPause(); else pomoStart(); });
  // Switch rows: on touch the whole row is the target; the track stays 48x24.
  document.querySelectorAll('.nt-switch-row').forEach((row) => {
    const btn = row.querySelector('button');
    if (btn) row.addEventListener('click', (e) => { if (!e.target.closest('button')) btn.click(); });
  });
  const ps = document.getElementById('pomoSkip');
  if (ps) ps.addEventListener('click', pomoSkipBreakNow);
  document.querySelectorAll('#pomoDurations [data-pomo-min]').forEach((b) => {
    b.addEventListener('click', () => {
      state.pomoDuration = Number(b.getAttribute('data-pomo-min')) || 25;
      pomoSkipBreakNow();
      if (window.GaidridSave) window.GaidridSave();
    });
  });
  const pr = document.getElementById('pomoReset');
  if (pr) pr.addEventListener('click', pomoSkipBreakNow);
  const pnb = document.getElementById('pomoNotifyBtn');
  if (pnb) pnb.addEventListener('click', async () => {
    if (!state.pomoNotify) {
      if (!(await ensureNotifyPerm())) return;
    }
    state.pomoNotify = !state.pomoNotify;
    syncSettingsUI();
    if (window.GaidridSave) window.GaidridSave();
  });

  document.addEventListener('keydown', (e) => {
    if (!/^[1-8]$/.test(e.key)) return;
    if (gaidridTyping() || gaidridModalOpen()) return;
    const links = document.querySelectorAll('#topSitesGrid a');
    const a = links[parseInt(e.key, 10) - 1];
    if (a && a.href) navTo(a.href);
  });

  // In the side panel, top-site tiles must open a new tab (an iframe cannot
  // navigate to sites that send X-Frame-Options).
  if (IS_PANEL) document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('#topSitesGrid a') : null;
    if (a && a.href) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); }
  });

  const seg = (id, mode) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => {
      state.themeMode = mode;
      applyTheme();
      paintThemeSeg();
      if (window.GaidridSave) window.GaidridSave();
    });
  };
  seg('themeLight', 'light');
  seg('themeDark', 'dark');
  seg('themeAuto', 'auto');
function setLang(v) {
  const value = v || 'auto';
  if (state.lang === value) return;
  state.lang = value;
  renderLangOptions();
  applyI18n();
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
  if (typeof repaintSports === 'function') repaintSports();
  if (typeof renderNewsList === 'function' && newsOpen()) renderNewsList();
  if (typeof refreshSportsHome === 'function') refreshSportsHome();
  if (typeof fetchLiveWeather === 'function') fetchLiveWeather(state.weatherLocation || 'Cairo');
  if (window.repaintTimePicker) window.repaintTimePicker();
  if (window.GaidridSave) window.GaidridSave();
}
  const langField = document.getElementById('langField');
  const langPanel = document.getElementById('langPanel');
  if (langField && langPanel) {
    langField.addEventListener('click', (e) => {
      e.stopPropagation();
      renderLangOptions();
      const opening = langPanel.classList.contains('hidden');
      closeDropdowns();
      if (opening) langPanel.classList.remove('hidden');
    });
    langPanel.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-langopt]') : null;
      if (!b) return;
      setLang(b.getAttribute('data-langopt') || 'auto');
      closeDropdowns();
    });
  }
  const taskField = document.getElementById('taskField');
  const taskPanel = document.getElementById('taskPanel');
  if (taskField && taskPanel) {
    taskField.addEventListener('click', (e) => {
      e.stopPropagation();
      paintPomoTaskSelect();
      const opening = taskPanel.classList.contains('hidden');
      closeDropdowns();
      if (opening) taskPanel.classList.remove('hidden');
    });
    taskPanel.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-taskopt]') : null;
      if (!b) return;
      state.activeTask = b.getAttribute('data-taskopt') || null;
      paintPomoTaskSelect();
      closeDropdowns();
      if (window.GaidridSave) window.GaidridSave();
    });
  }
  // Shared dropdown fields (theme, template, unit, backup) follow the same
  // open/close behaviour as the language picker.
  document.querySelectorAll('[data-select-field]').forEach((field) => {
    field.addEventListener('click', (e) => {
      e.stopPropagation();
      const panel = document.querySelector('[data-select-panel="' + field.getAttribute('data-select-field') + '"]');
      if (!panel) return;
      const opening = panel.classList.contains('hidden');
      closeDropdowns();
      if (opening) panel.classList.remove('hidden');
    });
  });
  document.querySelectorAll('[data-select-panel]').forEach((panel) => {
    panel.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('.nt-select-option')) closeDropdowns();
    });
  });
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && (e.target.closest('#langField') || e.target.closest('#taskField') || e.target.closest('[data-select-field]') || e.target.closest('[data-select-panel]'))) return;
    closeDropdowns();
  });
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').addEventListener) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.themeMode === 'auto') applyTheme(); });
  }
  paintThemeSeg();

  // Night schedule toggle (time fields use the custom picker wired below).
  const anb = document.getElementById('autoNightBtn');
  if (anb) anb.addEventListener('click', () => {
    state.autoNight = !state.autoNight;
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    applyTheme();
    if (window.GaidridSave) window.GaidridSave();
  });
  // Re-evaluate the night window while the tab stays open.
  setInterval(() => { if (state.themeMode === 'auto' && state.autoNight) applyTheme(); }, 30000);

  // Accent color swatches.
  const sw = document.getElementById('accentSwatches');
  if (sw) sw.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-accent]') : null;
    if (!b) return;
    state.accent = b.getAttribute('data-accent') || 'blue';
    applyTheme();
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    if (window.GaidridSave) window.GaidridSave();
  });

  // Background preset swatches + watermark show/opacity.
  const bgs = document.getElementById('bgStyles');
  if (bgs) bgs.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-bgstyle]') : null;
    if (!b) return;
    state.bgStyle = b.getAttribute('data-bgstyle') || 'auto';
    applyBgStyle();
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    if (window.GaidridSave) window.GaidridSave();
  });
  const bgw = document.getElementById('bgWmBtn');
  const bgwC = document.getElementById('bgWmCircle');
  if (bgw && bgwC) bgw.addEventListener('click', () => {
    state.bgWatermark = state.bgWatermark === false ? true : false;
    applyBgStyle();
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    if (window.GaidridSave) window.GaidridSave();
  });
})();

/* ---- Home personalization: sections + templates ---- */
// Top-level HTML escaper (the search IIFE has its own scoped copy).
function escHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function paintSections() {
  const order = Array.isArray(state.sectionOrder) ? state.sectionOrder : ['clock', 'search', 'topsites'];
  const map = { clock: document.getElementById('clockBlock'), search: document.getElementById('searchWrap'), topsites: document.getElementById('topSitesWrap'), bookmarks: document.getElementById('bookmarksWrap'), workspaces: document.getElementById('workspacesWrap'), dashboard: document.getElementById('dashboardWrap') };
  order.forEach((id, i) => { const el = map[id]; if (el) el.style.order = i; });
  if (map.clock) map.clock.classList.toggle('hidden', state.showClock === false);
  if (map.search) map.search.classList.toggle('hidden', state.showSearch === false);
  if (map.bookmarks && state.showBookmarks === false) map.bookmarks.classList.add('hidden');
  if (map.workspaces && state.showWorkspaces === false) map.workspaces.classList.add('hidden');
  if (map.dashboard) map.dashboard.classList.toggle('hidden', state.showDashboard !== true);
  const q = document.getElementById('quoteText');
  if (q) q.classList.toggle('hidden', state.showQuote === false);
}
function renderSectionRows() {
  const box = document.getElementById('sectionRows');
  if (!box) { paintSections(); return; }
  const allow = ['clock', 'search', 'topsites', 'bookmarks', 'workspaces', 'dashboard'];
  let order = Array.isArray(state.sectionOrder) ? state.sectionOrder.filter((id) => allow.indexOf(id) !== -1) : [];
  allow.forEach((id) => { if (order.indexOf(id) === -1) order.push(id); });
  state.sectionOrder = order;
  const names = { clock: t('clock_show'), search: t('hs_search'), topsites: t('topsites_show'), bookmarks: t('bkm_sett_title'), workspaces: t('ws_sett_title'), dashboard: t('dash_sett_title') };
  const eyeOf = (id) => {
    const on = id === 'clock' ? state.showClock !== false : id === 'search' ? state.showSearch !== false : id === 'bookmarks' ? state.showBookmarks !== false : id === 'workspaces' ? state.showWorkspaces !== false : id === 'dashboard' ? state.showDashboard === true : state.showTopSites !== false;
    return '<button type="button" data-seceye="' + id + '" aria-label="' + escHtml(t(on ? 'hide_section' : 'show_section')) + '" class="w-6 h-6 rounded-full flex items-center justify-center transition-colors ' + (on ? 'text-google-blue' : 'text-gray-300 dark:text-gray-600 hover:text-gray-500') + '"><i class="fa-solid fa-eye' + (on ? '' : '-slash') + ' text-[10px]"></i></button>';
  };
  box.innerHTML = order.map((id) =>
    '<div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
    + '<span class="text-xs font-medium text-gray-700 dark:text-gray-200 truncate flex-1">' + escHtml(names[id] || id) + '</span>'
    + '<span class="flex items-center gap-1 shrink-0">'
    + '<button type="button" data-secmove="' + id + ':-1" aria-label="' + escHtml(t('move_up')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"><i class="fa-solid fa-chevron-up text-[10px]"></i></button>'
    + '<button type="button" data-secmove="' + id + ':1" aria-label="' + escHtml(t('move_down')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"><i class="fa-solid fa-chevron-down text-[10px]"></i></button>'
    + eyeOf(id) + '</span></div>'
  ).join('');
  paintSections();
}
/* One-tap workspace presets. Pure map + thin applier (tested in logic-check). */
const TEMPLATES = {
  full: { themeMode: 'auto', accent: 'blue', showSeconds: true, showTopSites: true, showQuote: true, showClock: true, showSearch: true, showBookmarks: true, showWorkspaces: true, showDashboard: false, sectionOrder: ['clock', 'search', 'topsites', 'bookmarks', 'workspaces', 'dashboard'] },
  minimal: { themeMode: 'auto', accent: 'navy', showSeconds: false, showTopSites: false, showQuote: false, showClock: true, showSearch: true, showBookmarks: false, showWorkspaces: false, showDashboard: false, sectionOrder: ['clock', 'search'] },
  focus: { themeMode: 'dark', accent: 'teal', showSeconds: false, showTopSites: false, showQuote: false, showClock: true, showSearch: false, showBookmarks: false, showWorkspaces: false, showDashboard: false, sectionOrder: ['clock'] }
};
function applyTemplate(name) {
  const tpl = TEMPLATES[name];
  if (!tpl) return false;
  Object.keys(tpl).forEach((k) => { state[k] = tpl[k]; });
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof paintThemeSeg === 'function') paintThemeSeg();
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
  if (typeof renderTopSites === 'function') renderTopSites();
  if (typeof renderBookmarks === 'function') renderBookmarks();
  if (typeof renderWorkspaces === 'function') renderWorkspaces();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (window.GaidridSave) window.GaidridSave();
  return true;
}
(function gaidridHome() {
  const box = document.getElementById('sectionRows');
  if (box) box.addEventListener('click', (e) => {
    const mv = e.target && e.target.closest ? e.target.closest('[data-secmove]') : null;
    if (mv && box.contains(mv)) {
      const parts = (mv.getAttribute('data-secmove') || '').split(':');
      const order = (state.sectionOrder || []).slice();
      const i = order.indexOf(parts[0]);
      const j = i + parseInt(parts[1], 10);
      if (i < 0 || j < 0 || j >= order.length) return;
      order.splice(i, 1);
      order.splice(j, 0, parts[0]);
      state.sectionOrder = order;
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (window.GaidridSave) window.GaidridSave();
      return;
    }
    const eye = e.target && e.target.closest ? e.target.closest('[data-seceye]') : null;
    if (eye && box.contains(eye)) {
      const id = eye.getAttribute('data-seceye');
      if (id === 'clock') state.showClock = !state.showClock;
      else if (id === 'search') state.showSearch = !state.showSearch;
      else if (id === 'topsites') state.showTopSites = !state.showTopSites;
      else if (id === 'bookmarks') state.showBookmarks = !state.showBookmarks;
      else if (id === 'workspaces') state.showWorkspaces = !state.showWorkspaces;
      else if (id === 'dashboard') state.showDashboard = !state.showDashboard;
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
      if (id === 'topsites' && typeof renderTopSites === 'function') renderTopSites();
      else if (id === 'bookmarks' && typeof renderBookmarks === 'function') renderBookmarks();
      else if (id === 'workspaces' && typeof renderWorkspaces === 'function') renderWorkspaces();
      else if (id === 'dashboard' && typeof renderDashboard === 'function') renderDashboard();
      if (window.GaidridSave) window.GaidridSave();
    }
  });
  let activeTemplate = null;
  const paintTemplateSeg = () => {
    [['tplFull', 'full'], ['tplMinimal', 'minimal'], ['tplFocus', 'focus']].forEach(([id, name]) => {
      const b = document.getElementById(id);
      if (b) b.setAttribute('aria-pressed', String(activeTemplate === name));
    });
    const label = document.getElementById('tplFieldLabel');
    if (label) label.textContent = activeTemplate ? t('tpl_' + activeTemplate) : t('tpl_choose');
  };
  [['tplFull', 'full'], ['tplMinimal', 'minimal'], ['tplFocus', 'focus']].forEach(([id, name]) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => { activeTemplate = name; paintTemplateSeg(); applyTemplate(name); });
  });
  paintTemplateSeg();
  renderSectionRows();
})();

/* ---- Command palette (Ctrl+K): actions, tabs, bookmarks, history ----
   Tabs/bookmarks use optional permissions; without them the palette still
   offers actions, history and web search. */
let palActive = -1;
let palRows = [];
let palGroups = [];
let palQuery = '';
let palSeq = 0;
function paletteOpen() {
  const m = document.getElementById('paletteModal');
  return !!(m && !m.classList.contains('opacity-0'));
}
function openPalette() {
  const m = document.getElementById('paletteModal');
  const input = document.getElementById('paletteInput');
  if (!m || !input) return;
  input.value = '';
  renderPalette('');
  modalShow('paletteModal');
  checkPalettePerm();
}
function closePalette() { modalHide('paletteModal'); }
function clickBtn(id) {
  const b = document.getElementById(id);
  if (b) b.click();
}
function cycleTheme() {
  const order = ['light', 'dark', 'auto'];
  const cur = state.themeMode || 'auto';
  state.themeMode = order[(order.indexOf(cur) + 1) % order.length];
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof paintThemeSeg === 'function') paintThemeSeg();
  if (window.GaidridSave) window.GaidridSave();
}
// The context menu offers the two explicit themes only: auto is a Settings
// choice, and showing the resolved one keeps the next click predictable.
function toggleThemeQuick() {
  state.themeMode = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof paintThemeSeg === 'function') paintThemeSeg();
  if (window.GaidridSave) window.GaidridSave();
}
function toggleLangQuick() {
  const cur = (state.lang && state.lang !== 'auto') ? state.lang : (String(navigator.language || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  state.lang = cur === 'ar' ? 'en' : 'ar';
  if (typeof applyI18n === 'function') applyI18n();
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
  if (window.GaidridSave) window.GaidridSave();
}
function cycleAccentQuick() {
  const order = ['blue', 'teal', 'green', 'purple', 'pink', 'orange', 'red', 'navy'];
  const cur = state.accent || 'blue';
  state.accent = order[(order.indexOf(cur) + 1) % order.length];
  if (typeof applyAccent === 'function') applyAccent();
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
  if (window.GaidridSave) window.GaidridSave();
}
function openSidePanelNow() {
  try {
    if (typeof chrome === 'undefined' || !chrome.sidePanel || !chrome.sidePanel.open) return false;
    if (chrome.windows && chrome.windows.getCurrent) {
      chrome.windows.getCurrent({}, (w) => {
        if (chrome.runtime && chrome.runtime.lastError) return;
        try { chrome.sidePanel.open({ windowId: w.id }).catch(() => {}); } catch (e) {}
      });
    } else {
      try { chrome.sidePanel.open({}).catch(() => {}); } catch (e) {}
    }
    return true;
  } catch (e) { return false; }
}
// Action groups for the palette. Sub-labels make multi-word actions greppable
// without changing what a match means (filtering stays on the label only).
function paletteActionGroups() {
  return [
    {
      group: 'quick', label: t('pal_gr_quick'), icon: 'fa-solid fa-gear',
      rows: [
        { kind: 'action', icon: 'fa-solid fa-gear', label: t('pal_act_settings'), sub: t('pal_sub_settings'), run: () => clickBtn('settingsBtn') },
        { kind: 'action', icon: 'fa-solid fa-circle-half-stroke', label: t('pal_act_theme'), sub: t('pal_sub_theme'), run: () => cycleTheme() },
        { kind: 'action', icon: 'fa-solid fa-language', label: t('pal_act_lang'), run: () => toggleLangQuick() },
        { kind: 'action', icon: 'fa-solid fa-palette', label: t('pal_act_accent'), run: () => cycleAccentQuick() },
        { kind: 'action', icon: 'fa-solid fa-layer-group', label: t('pal_act_tabs'), sub: t('pal_sub_tabs'), run: () => openTabManager() }
      ]
    },
    {
      group: 'content', label: t('pal_gr_content'), icon: 'fa-solid fa-newspaper',
      rows: [
        { kind: 'action', icon: 'fa-solid fa-trophy', label: t('pal_act_sports'), sub: t('pal_sub_sports'), run: () => clickBtn('sportsBtn') },
        { kind: 'action', icon: 'fa-solid fa-newspaper', label: t('pal_act_news'), sub: t('pal_sub_news'), run: () => clickBtn('newsBtn') },
        { kind: 'action', icon: 'fa-solid fa-columns', label: t('pal_act_side'), sub: t('pal_sub_side'), run: () => openSidePanelNow() }
      ]
    },
    {
      group: 'open', label: t('pal_gr_open'), icon: 'fa-solid fa-list-check',
      rows: [
        { kind: 'action', icon: 'fa-solid fa-stopwatch', label: t('pal_act_pomo'), sub: t('pal_sub_pomo'), run: () => clickBtn('pomoBtn') },
        { kind: 'action', icon: 'fa-solid fa-note-sticky', label: t('pal_act_notes'), run: () => clickBtn('notesBtn') },
        { kind: 'action', icon: 'fa-solid fa-list-check', label: t('pal_act_tasks'), run: () => clickBtn('tasksBtn') }
      ]
    }
  ];
}
// Match highlighting for palette rows: <mark> around the first case-
// insensitive occurrence. Always HTML-escaped; sub-labels are never
// highlighted (they are contextual, not searched).
function palHi(label, needle) {
  const s = String(label || '');
  const n = String(needle || '');
  if (!n || s.toLowerCase() === n.toLowerCase()) return escHtml(s);
  const idx = s.toLowerCase().indexOf(n.toLowerCase());
  if (idx === -1) return escHtml(s);
  return escHtml(s.slice(0, idx)) + '<mark>' + escHtml(s.slice(idx, idx + n.length)) + '</mark>' + escHtml(s.slice(idx + n.length));
}
function doPaletteSearch(q) {
  const si = document.getElementById('searchInput');
  const form = document.getElementById('searchForm');
  if (si) si.value = q;
  if (form) form.dispatchEvent(new Event('submit'));
}
// Cap the palette to `cap` rows, trimming tail groups first (the web-search
// row is dropped before history before tabs). Mirrors capSuggGroups.
function capPalGroups(groups, cap) {
  let n = groups.reduce(function (a, g) { return a + g.rows.length; }, 0);
  for (let i = groups.length - 1; n > cap && i >= 0; i--) {
    const over = n - cap;
    if (groups[i].rows.length > over) { groups[i].rows = groups[i].rows.slice(0, groups[i].rows.length - over); n -= over; }
    else { n -= groups[i].rows.length; groups.splice(i, 1); }
  }
  return groups;
}
async function renderPalette(q) {
  const box = document.getElementById('paletteList');
  if (!box) return;
  const seq = ++palSeq;
  const needle = String(q || '').trim().toLowerCase();
  palQuery = needle;
  // Each browser source is read only when ITS optional permission is already
  // granted. Palette open never prompts; activation lives in Settings.
  const actions = [];
  paletteActionGroups().forEach((g) => {
    const rows = g.rows.filter((a) => !needle || a.label.toLowerCase().indexOf(needle) !== -1);
    if (rows.length) actions.push({ group: g.group, label: g.label, icon: g.icon, rows: rows });
  });
  let tabs = [];
  let marks = [];
  if (palPerms.tabs === 'granted') {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        tabs = await new Promise((res) => {
          try { chrome.tabs.query({}, (ts) => { void (chrome.runtime && chrome.runtime.lastError); res(ts || []); }); }
          catch (e) { res([]); }
        });
      }
    } catch (e) {}
  }
  if (palPerms.bookmarks === 'granted' && needle) {
    try {
      if (typeof chrome !== 'undefined' && chrome.bookmarks && chrome.bookmarks.search) {
        marks = await new Promise((res) => {
          try { chrome.bookmarks.search(needle, (ms) => { void (chrome.runtime && chrome.runtime.lastError); res(ms || []); }); }
          catch (e) { res([]); }
        });
      }
    } catch (e) {}
  }
  const groups = paletteGroups(actions, {
    tabsPerm: palPerms.tabs, bookmarksPerm: palPerms.bookmarks,
    needle: needle, tabs: tabs, bookmarks: marks,
    tabsTitle: t('pal_tabs'), bookmarksTitle: t('pal_bookmarks')
  });
  groups.forEach((g) => g.rows.forEach((r) => {
    if (r.kind === 'tab') {
      const id = r.id, w = r.windowId;
      r.run = () => {
        try {
          chrome.tabs.update(id, { active: true });
          if (w !== undefined && chrome.windows) chrome.windows.update(w, { focused: true });
        } catch (e) {}
      };
    } else if (r.kind === 'bookmark') {
      const url = r.url;
      r.run = () => { try { chrome.tabs.create({ url: url }); } catch (e) {} };
    }
  }));
  {
    const rows = [];
    (wsList() || []).forEach((w) => {
      if (!w || !w.name) return;
      if (needle && w.name.toLowerCase().indexOf(needle) === -1) return;
      if (rows.length >= 4) return;
      rows.push({
        kind: 'action', icon: 'fa-solid fa-folder-open', label: w.name,
        sub: t('pal_sub_ws_open').replace('{n}', String((w.tabs || []).length)),
        run: () => restoreWorkspace(w)
      });
    });
    if (rows.length) groups.push({ key: 'workspaces', title: t('pal_gr_workspaces'), icon: 'fa-solid fa-folder-open', rows: rows });
  }
  {
    const rows = [];
    (state.history || []).forEach((h) => {
      const s = String(h);
      if (needle && s.toLowerCase().indexOf(needle) === -1) return;
      if (rows.length >= 5) return;
      rows.push({ kind: 'history', icon: 'fa-solid fa-history', label: s, run: () => doPaletteSearch(h) });
    });
    if (rows.length) groups.push({ key: 'history', title: t('pal_history'), icon: 'fa-solid fa-history', rows: rows });
  }
  if (needle) {
    const eng = (window.GaidridEngineName ? window.GaidridEngineName() : 'Google');
    groups.push({
      key: 'search', title: t('pal_gr_search'), icon: 'fa-solid fa-magnifying-glass',
      rows: [{
        kind: 'search', icon: 'fa-solid fa-magnifying-glass',
        label: t('pal_search_for').replace('{engine}', eng).replace('{q}', q.trim()),
        run: () => doPaletteSearch(q.trim())
      }]
    });
  }
  capPalGroups(groups, 12);
  palGroups = groups;
  palRows = [];
  palGroups.forEach((g) => g.rows.forEach((r) => palRows.push(r)));
  palActive = palRows.length ? 0 : -1;
  if (seq !== palSeq) return;
  paintPalette();
}
function paintPalette() {
  const box = document.getElementById('paletteList');
  if (!box) return;
  if (!palRows.length) {
    box.innerHTML = '<div class="py-6 text-center text-xs text-gray-400">' + escHtml(t('pal_no_results')) + '</div>';
    return;
  }
  let ri = -1;
  box.innerHTML = palGroups.map((g) =>
    '<div class="pal-group">'
    + '<div class="pal-group-h"><i class="' + g.icon + '" aria-hidden="true"></i><span>' + escHtml(g.title) + '</span></div>'
    + g.rows.map((r) => {
        const i = ++ri;
        return '<div data-pal="' + i + '" role="option" tabindex="-1"' + (i === palActive ? ' class="pal-row pal-active"' : ' class="pal-row"') + '>'
          + '<i class="' + r.icon + '" aria-hidden="true"></i>'
          + '<span class="pal-label">' + palHi(r.label, palQuery)
          + (r.sub ? '<span class="pal-sub">' + escHtml(r.sub) + '</span>' : '') + '</span>'
          + '</div>';
      }).join('')
    + '</div>'
  ).join('');
  box.querySelectorAll('[data-pal]').forEach((el) => {
    el.addEventListener('click', () => runPalette(+el.getAttribute('data-pal')));
  });
}
function runPalette(i) {
  const r = palRows[i];
  if (!r) return;
  closePalette();
  try { r.run(); } catch (e) {}
}
// contains() is the only source of truth. Failures and missing APIs are
// treated as "not granted" so a mirror can never report false access.
function containsPalettePerm(permission) {
  return new Promise((res) => {
    try {
      if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.contains) { res(false); return; }
      chrome.permissions.contains({ permissions: [permission] }, (has) => {
        res(!chrome.runtime || !chrome.runtime.lastError ? !!has : false);
      });
    } catch (e) { res(false); }
  });
}

// Update the deprecated 2.3.x field from CONFIRMED contains() results only.
// It is never read back into 2.4.0 permission state.
function syncLegacyPalettePerm(opts) {
  const next = permSync.snapshot();
  if (next === state.palettePerm) return;
  state.palettePerm = next;
  // During a backup import the single post-success save is the only allowed
  // persistence operation; callers pass noSave to avoid an early queued write.
  if (!(opts && opts.noSave) && window.GaidridSave) window.GaidridSave();
}

function repaintPalettePerms() {
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
  const input = document.getElementById('paletteInput');
  if (input && paletteOpen()) renderPalette(input.value);
}

// One permission, re-observed via contains(). Stale async results carry
// applied:false and are ignored, so they cannot overwrite newer state.
function refreshPalettePerm(name) {
  return permSync.observe(name, containsPalettePerm).then((r) => {
    if (!r.applied) return r;
    const next = palettePermAfterCheck(r.has);
    const changed = palPerms[name] !== next;
    palPerms[name] = next;
    syncLegacyPalettePerm();
    if (changed) repaintPalettePerms();
    return r;
  });
}

// Palette open (and startup) only OBSERVES permissions — no request() here.
function checkPalettePerm() {
  refreshPalettePerm('tabs');
  refreshPalettePerm('bookmarks');
}

// Called by applyImportedPrefs(): an imported palettePerm is untrusted. Reset
// observations synchronously (mirror becomes 'unknown' immediately), then
// re-check both permissions independently. Export can never see stale data.
function refreshPalettePermsAfterImport(opts) {
  const noSave = !!(opts && opts.noSave);
  const pending = permSync.refreshAll(containsPalettePerm);
  syncLegacyPalettePerm({ noSave: noSave });
  return pending.then(() => {
    ['tabs', 'bookmarks'].forEach((name) => {
      const has = permSync.observed()[name];
      if (has !== null) palPerms[name] = palettePermAfterCheck(has);
    });
    syncLegacyPalettePerm({ noSave: noSave });
    repaintPalettePerms();
    return permSync.snapshot();
  });
}
(function gaidridPalette() {
  const input = document.getElementById('paletteInput');
  if (!input) return;
  const list = document.getElementById('paletteList');
  // Two independent opt-ins. Each activation touches exactly ONE permission.
  const bindPermToggle = (btnId, circleId, name) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const permission = palettePermForToggle(name);
    btn.addEventListener('click', () => {
      if (!permission) return;
      const repaint = () => {
        if (typeof syncSettingsUI === 'function') syncSettingsUI();
        if (paletteOpen()) renderPalette(input.value);
      };
      if (palPerms[name] === 'granted') {
        try {
          if (chrome.permissions && chrome.permissions.remove) {
            chrome.permissions.remove({ permissions: [permission] }, () => {
              void (chrome.runtime && chrome.runtime.lastError);
              refreshPalettePerm(name);
              repaint();
            });
            return;
          }
        } catch (e) {}
        refreshPalettePerm(name);
        repaint();
        return;
      }
      try {
        if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) return;
        chrome.permissions.request({ permissions: [permission] }, () => {
          void (chrome.runtime && chrome.runtime.lastError);
          // The request result is not treated as state; contains() decides.
          refreshPalettePerm(name);
          repaint();
        });
      } catch (e) {}
    });
  };
  bindPermToggle('palTabsBtn', 'palTabsCircle', 'tabs');
  bindPermToggle('palBookmarksBtn', 'palBookmarksCircle', 'bookmarks');
  let deb = null;
  // Mouse takes over from keyboard: avoids two highlighted rows at once.
  if (list) list.addEventListener('mousemove', () => {
    if (palActive !== -1) { palActive = -1; paintPalette(); }
  });
  input.addEventListener('input', () => {
    clearTimeout(deb);
    deb = setTimeout(() => renderPalette(input.value), 120);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (palRows.length) { palActive = (palActive + 1) % palRows.length; paintPalette(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (palRows.length) { palActive = (palActive - 1 + palRows.length) % palRows.length; paintPalette(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (palActive >= 0) runPalette(palActive);
      else { const q = input.value.trim(); if (q) { closePalette(); doPaletteSearch(q); } }
    }
  });
})();

/* ---- Tasks: tiny todo list linked to the focus timer ---- */
function openTasks() {
  if (!document.getElementById('tasksModal')) return;
  modalShow('tasksModal');
  paintTasks();
}
function closeTasks() { modalHide('tasksModal'); }
function taskList() {
  return Array.isArray(state.tasks) ? state.tasks : [];
}
function paintTasks() {
  const box = document.getElementById('tasksList');
  if (box) {
    const list = taskList();
    box.innerHTML = list.length ? list.map((tk) =>
      '<div data-task-row="' + escHtml(tk.id) + '" tabindex="-1" class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
      + '<button type="button" data-tasktoggle="' + escHtml(tk.id) + '" aria-label="' + escHtml(t('task_toggle')) + '" class="w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ' + (tk.done ? 'bg-google-blue border-google-blue text-white' : 'border-gray-300 dark:border-white/20 text-transparent hover:border-google-blue') + '"><i class="fa-solid fa-check text-[10px]"></i></button>'
      + '<span class="text-xs flex-1 truncate ' + (tk.done ? 'line-through text-gray-400' : 'text-gray-700 dark:text-gray-200') + '">' + escHtml(tk.text) + '</span>'
      + '<button type="button" data-taskdel="' + escHtml(tk.id) + '" aria-label="' + escHtml(t('task_delete')) + '" class="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors shrink-0"><i class="fa-solid fa-xmark text-[10px]"></i></button>'
      + '</div>'
    ).join('') : '<div class="text-center text-xs text-gray-400 py-6">' + escHtml(t('tasks_empty')) + '</div>';
  }
  paintPomoTaskSelect();
  if (typeof renderDashboard === 'function') renderDashboard();
}
function paintPomoTaskSelect() {
  const open = taskList().filter((tk) => !tk.done);
  const cur = state.activeTask && open.some((tk) => tk.id === state.activeTask) ? state.activeTask : '';
  const label = document.getElementById('taskFieldLabel');
  if (label) {
    const found = open.find((tk) => tk.id === cur);
    label.textContent = found ? found.text.slice(0, 24) : t('pomo_none');
  }
  const panel = document.getElementById('taskPanel');
  if (panel) {
    panel.innerHTML = '<button type="button" data-taskopt="" aria-pressed="' + (!cur ? 'true' : 'false') + '" class="nt-select-option">' + escHtml(t('pomo_none')) + '</button>'
      + open.map((tk) => '<button type="button" data-taskopt="' + escHtml(tk.id) + '" aria-pressed="' + (tk.id === cur ? 'true' : 'false') + '" class="nt-select-option">' + escHtml(tk.text) + '</button>').join('');
  }
  if (state.activeTask !== cur) {
    state.activeTask = cur || null;
    if (window.GaidridSave) window.GaidridSave();
  }
}
/* Shared closer for the custom dropdowns (language, task). */
function closeDropdowns() {
  let closed = false;
  ['langPanel', 'taskPanel'].forEach((id) => {
    const p = document.getElementById(id);
    if (p && !p.classList.contains('hidden')) { p.classList.add('hidden'); closed = true; }
  });
  document.querySelectorAll('[data-select-panel]').forEach((p) => {
    if (!p.classList.contains('hidden')) { p.classList.add('hidden'); closed = true; }
  });
  return closed;
}
function addTask(text) {
  const v = String(text || '').trim().slice(0, 120);
  if (!v) return false;
  const list = taskList().slice(-49);
  list.push({ id: 't' + Date.now().toString(36), text: v, done: false });
  state.tasks = list;
  paintTasks();
  if (window.GaidridSave) window.GaidridSave();
  return true;
}
(function gaidridTasks() {
  const open = document.getElementById('tasksBtn');
  if (open) open.addEventListener('click', openTasks);
  const c = document.getElementById('closeTasksBtn');
  if (c) c.addEventListener('click', closeTasks);
  const input = document.getElementById('tasksInput');
  const add = document.getElementById('tasksAddBtn');
  const doAdd = () => {
    if (!input) return;
    if (addTask(input.value)) input.value = '';
    else if (input) input.focus();
  };
  if (add) add.addEventListener('click', doAdd);
  if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAdd(); });
  const box = document.getElementById('tasksList');
  if (box) box.addEventListener('click', (e) => {
    const tg = e.target && e.target.closest ? e.target.closest('[data-tasktoggle]') : null;
    const del = e.target && e.target.closest ? e.target.closest('[data-taskdel]') : null;
    if (!tg && !del) return;
    const id = (tg || del).getAttribute(tg ? 'data-tasktoggle' : 'data-taskdel');
    let list = taskList();
    if (tg) list = list.map((tk) => (tk.id === id ? { id: tk.id, text: tk.text, done: !tk.done } : tk));
    else {
      list = list.filter((tk) => tk.id !== id);
      if (state.activeTask === id) state.activeTask = null;
    }
    state.tasks = list;
    paintTasks();
    if (window.GaidridSave) window.GaidridSave();
  });
  const clr = document.getElementById('tasksClearBtn');
  if (clr) clr.addEventListener('click', () => {
    const open = taskList().filter((tk) => !tk.done);
    if (state.activeTask && !open.some((tk) => tk.id === state.activeTask)) state.activeTask = null;
    state.tasks = open;
    paintTasks();
    if (window.GaidridSave) window.GaidridSave();
  });
})();

/* ---- Focus stats: sessions per day, week total, streak (all local) ---- */
function pomoDayStr(d) {
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function recordPomoSession() {
  const k = pomoDayStr(new Date());
  const s = (state.pomoStats && typeof state.pomoStats === 'object') ? state.pomoStats : {};
  s[k] = (s[k] || 0) + 1;
  const cut = new Date();
  cut.setDate(cut.getDate() - 62);
  const cutoff = pomoDayStr(cut);
  Object.keys(s).forEach((key) => { if (key < cutoff) delete s[key]; });
  state.pomoStats = s;
  paintPomoStats();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (window.GaidridSave) window.GaidridSave();
}
// Consecutive active days ending today (or yesterday) — pure, tested.
function pomoStreak(stats, todayStr) {
  const s = stats || {};
  const has = (ds) => (s[ds] || 0) > 0;
  const parts = String(todayStr).split('-').map(Number);
  const base = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  let start = has(pomoDayStr(base)) ? base : new Date(base.getTime() - 86400000);
  if (!has(pomoDayStr(start))) return 0;
  let n = 0;
  let d = start;
  while (has(pomoDayStr(d))) { n++; d = new Date(d.getTime() - 86400000); }
  return n;
}
function pomoWeekCount(stats, todayStr) {
  const s = stats || {};
  const parts = String(todayStr).split('-').map(Number);
  const base = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1).getTime();
  let n = 0;
  for (let i = 0; i < 7; i++) n += s[pomoDayStr(new Date(base - i * 86400000))] || 0;
  return n;
}
function paintPomoStats() {
  const el = document.getElementById('pomoStats');
  if (!el) return;
  const s = state.pomoStats || {};
  const today = pomoDayStr(new Date());
  el.textContent = t('pomo_today') + ': ' + (s[today] || 0) + ' · ' + t('pomo_week') + ': ' + pomoWeekCount(s, today) + ' · ' + t('pomo_streak') + ': ' + pomoStreak(s, today);
}

/* ---- Custom time picker for the night schedule (replaces the native time input) ---- */
(function gaidridTimePicker() {
  const panel = document.getElementById('timePickerPanel');
  const startBtn = document.getElementById('autoNightStartBtn');
  const endBtn = document.getElementById('autoNightEndBtn');
  const hoursCol = document.getElementById('timePickerHours');
  const minutesCol = document.getElementById('timePickerMinutes');
  if (!panel || !startBtn || !endBtn || !hoursCol || !minutesCol) return;

  const HOURS = [];
  for (let h = 0; h < 24; h++) HOURS.push(h);
  const MINUTES = [];
  for (let m = 0; m < 60; m++) MINUTES.push(m);
  const itemCls = 'py-1.5 rounded-lg text-xs tabular-nums text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors';

  const curTime = () => state[timePickTarget] || (timePickTarget === 'autoNightEnd' ? '07:00' : '22:00');

  function renderCols() {
    hoursCol.innerHTML = HOURS.map((h) => {
      const label = state.use24Hour ? localizeDigits(h < 10 ? '0' + h : h) : localizeDigits(((h % 12) || 12) + ' ' + dayPeriod(h));
      return '<button type="button" data-h="' + h + '" class="' + itemCls + '">' + label + '</button>';
    }).join('');
    minutesCol.innerHTML = MINUTES.map((m) => '<button type="button" data-m="' + m + '" class="' + itemCls + '">' + (m < 10 ? '0' + m : m) + '</button>').join('');
  }

  function openPicker(t) {
    timePickTarget = t;
    renderCols();
    panel.classList.remove('hidden');
    paintTimePicker();
    startBtn.setAttribute('aria-expanded', String(t === 'autoNightStart'));
    endBtn.setAttribute('aria-expanded', String(t === 'autoNightEnd'));
    const on = hoursCol.querySelector('.time-pick-on');
    if (on) hoursCol.scrollTop = Math.max(0, on.offsetTop - hoursCol.clientHeight / 2 + on.offsetHeight / 2);
  }

  function commit(hhmm) {
    state[timePickTarget] = hhmm;
    updateTimeButtons();
    paintTimePicker();
    applyTheme();
    if (window.GaidridSave) window.GaidridSave();
  }

  hoursCol.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-h]') : null;
    if (!b || !timePickTarget) return;
    commit(b.getAttribute('data-h') + ':' + curTime().split(':')[1]);
  });
  minutesCol.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-m]') : null;
    if (!b || !timePickTarget) return;
    commit(curTime().split(':')[0] + ':' + String(b.getAttribute('data-m')).padStart(2, '0'));
  });

  const toggle = (t) => {
    if (timePickTarget === t && !panel.classList.contains('hidden')) closeTimePicker();
    else openPicker(t);
  };
  startBtn.addEventListener('click', () => toggle('autoNightStart'));
  endBtn.addEventListener('click', () => toggle('autoNightEnd'));

  // Clicking anywhere else in settings closes the picker.
  document.addEventListener('click', (e) => {
    if (panel.classList.contains('hidden')) return;
    if (!panel.contains(e.target) && !startBtn.contains(e.target) && !endBtn.contains(e.target)) closeTimePicker();
  });

  // Re-render labels (12/24h) when settings repaint while the picker is open.
  window.repaintTimePicker = () => {
    if (timePickTarget && !panel.classList.contains('hidden')) openPicker(timePickTarget);
  };

  updateTimeButtons();
})();

/* ---- Pomodoro modal wiring ---- */
function openPomo() {
  if (!document.getElementById('pomoModal')) return;
  modalShow('pomoModal');
  paintPomoStats();
  paintPomoTaskSelect();
}
function closePomo() { modalHide('pomoModal'); }
(function gaidridPomo() {
  const b = document.getElementById('pomoBtn');
  if (b) b.addEventListener('click', openPomo);
  const c = document.getElementById('closePomoBtn');
  if (c) c.addEventListener('click', closePomo);
})();

/* ---- Click outside any modal closes it ---- */
(function gaidridOutsideClose() {
  const pairs = [
    ['settingsModal', closeSettings],
    ['addAppModal', closeAddAppModal],
    ['voiceModal', closeVoiceModal],
    ['notesModal', closeNotes],
    ['pomoModal', closePomo],
    ['sportsModal', closeSports],
    ['newsModal', closeNews],
    ['tasksModal', closeTasks],
    ['paletteModal', closePalette],
    ['aboutModal', closeAbout],
    ['promptModal', closePromptModal],
    ['confirmModal', closeConfirmModal],
    ['tabManagerModal', closeTabManager]
  ];
  pairs.forEach(([id, fn]) => {
    const m = document.getElementById(id);
    if (m) m.addEventListener('click', (e) => { if (e.target === m) fn(); });
  });
  const ob = document.getElementById('onboardModal');
  if (ob) ob.addEventListener('click', (e) => {
    if (e.target === ob) finishOnboarding(() => { if (window.GaidridSave) window.GaidridSave(); });
  });
})();

/* ---- Backup (collapsible section): export / import JSON ---- */
function collectExport() {
  // The legacy mirror is derived from live permission observations at export
  // time — never from a value restored by a backup import. If a refresh is
  // still pending, snapshot() is 'unknown', never a false 'granted'.
  const safe = permSync.snapshot();
  if (state.palettePerm !== safe) {
    state.palettePerm = safe;
    if (window.GaidridSave) window.GaidridSave();
  }
  const prefs = window.GaidridCollect ? backupSafePalettePerm(window.GaidridCollect(), safe)
    : backupSafePalettePerm({}, safe);
  return {
    app: 'Gaidrid', kind: 'newtab-backup', version: 1,
    exportedAt: new Date().toISOString(),
    prefs: prefs
  };
}
// Import is validated and normalized by js/backup.js BEFORE state is touched.
// Only the strict BACKUP_STATE_FIELDS allowlist can enter `state`; permission
// mirrors, derived theme flags and live weather stay under app control.
function applyImportedPrefs(data) {
  return backupApplyImport({
    data: data,
    state: state,
    apply: () => {
      if (typeof sanitizeWorkspaceList === 'function') state.workspaces = sanitizeWorkspaceList(state.workspaces);
      migrateSportsFavs();
      applyTheme();
      applyBgStyle();
      if (state.searchEngine && engineConfig[state.searchEngine]) setSearchEngine(state.searchEngine, true);
      if (state.searchMode) setSearchMode(state.searchMode, true);
      // Render-time validation rejects legacy FA icons, so translate them to
      // their Iconify identities before the first post-import render.
      if (typeof migrateTileIcons === 'function') migrateTileIcons();
      if (typeof renderApps === 'function') renderApps();
      syncSettingsUI();
      renderTopSites();
      if (typeof applyI18n === 'function') applyI18n();
    },
    // Irreversible side effects start only after the failure-prone phase above
    // succeeded. An imported palettePerm is stale data, not permission evidence:
    // re-observe both permissions with save suppressed so the single save below
    // is the only persistence operation this import queues.
    onSuccess: () => {
      fetchLiveWeather(state.weatherLocation || 'Cairo');
      refreshSportsHome();
      refreshNewsHome();
      refreshPalettePermsAfterImport({ noSave: true });
    },
    restore: () => {
      // Best-effort UI reset from the restored state. backupApplyImport()
      // reports a recovery failure explicitly if this also throws.
      if (typeof applyTheme === 'function') applyTheme();
      if (typeof applyBgStyle === 'function') applyBgStyle();
      if (typeof applyI18n === 'function') applyI18n();
      if (typeof renderApps === 'function') renderApps();
      syncSettingsUI();
      renderTopSites();
    },
    persist: () => { if (window.GaidridSave) window.GaidridSave(); }
  });
}
(function gaidridBackup() {
  const exp = document.getElementById('exportBtn');
  const imp = document.getElementById('importBtn');
  const file = document.getElementById('importFileInput');
  const status = document.getElementById('backupStatus');
  const say = (t) => { if (status) status.textContent = t; };
  if (exp) exp.addEventListener('click', () => {
    try {
      const blob = new Blob([JSON.stringify(collectExport(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'gaidrid-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      say(t('backup_done'));
    } catch (e) { say(t('backup_fail')); }
  });
  if (imp && file) {
    imp.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        let data = null;
        let result = null;
        try {
          data = JSON.parse(rd.result);
          result = applyImportedPrefs(data);
        } catch (e) {
          result = { ok: false, reason: String((e && e.message) || e) };
        }
        if (result && result.ok) {
          const report = backupReportText(result.report);
          // The save is debounced and unconfirmed: state "queued", never
          // "saved". English-only detail keeps this task within i18n scope.
          const saveNote = result.saveQueued ? ' · save queued' : ' · save not queued';
          const sideNote = result.sideEffectError ? ' · ' + result.sideEffectError : '';
          say(t('backup_imported') + ((data && data.exportedAt) || 'file')
            + (report ? ' · ' + report : '') + saveNote + sideNote);
        } else {
          const reason = (result && result.reason) || 'bad file';
          if (result && result.recoveryError) {
            console.warn('Gaidrid import UI recovery failed:', result.recoveryError);
            say(t('backup_invalid') + ' · ' + reason + ' · reload recommended');
          } else {
            say(t('backup_invalid') + ' · ' + reason);
          }
        }
        file.value = '';
      };
      rd.readAsText(f);
    });
  }
})();

/* ---- Iconify icon search (no key, debounced, abortable) ---- */
(function gaidridIconSearch() {
  const input = document.getElementById('appIconSearch');
  const box = document.getElementById('appIconResults');
  const hidden = document.getElementById('appIconInput');
  if (!input || !box || !hidden) return;
  let debT = null;
  let ctl = null;
  input.addEventListener('input', () => {
    const q = input.value.trim();
    clearTimeout(debT);
    if (ctl) ctl.abort();
    if (q.length < 2) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    debT = setTimeout(async () => {
      try {
        ctl = new AbortController();
        const res = await fetch('https://api.iconify.design/search?query=' + encodeURIComponent(q) + '&limit=24', { signal: ctl.signal });
        const data = await res.json();
        const icons = (data && Array.isArray(data.icons) ? data.icons : []).slice(0, 24);
        if (!icons.length) { box.classList.add('hidden'); return; }
        box.innerHTML = icons.map((n) => {
          const ix = n.indexOf(':');
          const prefix = n.slice(0, ix);
          const name = n.slice(ix + 1);
          return '<button type="button" data-icon="iconify:' + n + '" class="aspect-square rounded-lg bg-gray-50 dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 hover:border-google-blue flex items-center justify-center p-1.5 transition-all" title="' + n + '">'
            + '<img loading="lazy" src="https://api.iconify.design/' + prefix + '/' + name + '.svg" alt="" class="w-6 h-6 object-contain dark:invert pointer-events-none"></button>';
        }).join('');
        box.classList.remove('hidden');
        box.querySelectorAll('[data-icon]').forEach((b) => b.addEventListener('click', () => {
          hidden.value = b.getAttribute('data-icon');
          paintIconPreview();
          box.classList.add('hidden');
        }));
      } catch (e) { /* offline / aborted: manual entry still works */ }
    }, 300);
  });
})();

/* ---- Marquee for overflowing titles + favicon helper ---- */
function paintMarquee() {
  const rtl = document.documentElement.dir === 'rtl';
  document.querySelectorAll('.marq').forEach((el) => {
    el.classList.remove('marquee');
    el.style.removeProperty('--shift');
    el.style.textOverflow = '';
    if (el.scrollWidth > el.clientWidth + 4) {
      // Overflow hides to the left in RTL, to the right in LTR — slide toward it.
      el.style.setProperty('--shift', ((rtl ? 1 : -1) * (el.scrollWidth - el.clientWidth)) + 'px');
      el.style.textOverflow = 'clip';
      el.classList.add('marquee');
    }
  });
}
function favImg(url) {
  try {
    const host = new URL(url).hostname;
    if (!host) return '';
    return '<img loading="lazy" data-fav="1" src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64" alt="" class="w-5 h-5 object-contain shrink-0">';
  } catch (e) { return ''; }
}
(function gaidridMarquee() {
  paintMarquee();
  let rzT = null;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(paintMarquee, 250); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintMarquee());
})();

/* ---- Top-site tile: clip-box title, fitted favicon, letter fallback ---- */
function topTileHTML(s, idx) {
  const label = s.title || s.url;
  // Shared letter fallback (js/bookmarks.js, loaded first); fall back to the
  // same regex if that module is unavailable (standalone evals).
  const letter = (typeof tileLetter === 'function') ? tileLetter(label)
    : (((label || '').trim().match(/[A-Za-z0-9\u00C0-\u024F\u0600-\u06FF]/) || ['•'])[0].toUpperCase());
  const fav = favImg(s.url);
  const letterSpan = '<span data-letter class="text-sm font-bold text-gray-500 dark:text-gray-300' + (fav ? ' hidden' : '') + '">' + escHtml(letter) + '</span>';
  const iconBox = '<span class="relative w-9 h-9 rounded-2xl bg-white dark:bg-white/[0.07] border border-gray-200/60 dark:border-white/10 shadow-xs flex items-center justify-center overflow-hidden">' + letterSpan + fav + '</span>';
  /* `block` is essential: truncate/min-w-0/width have no effect on an inline
     span, so without it long labels escape the 64px tile and touch the next
     one. The inner marquee span is a block of the same width, so the clip box
     and the animated text share one geometry at every viewport width. */
  const titleBox = '<span class="block text-xs text-gray-500 dark:text-gray-400 truncate w-full min-w-0 text-center"><span class="marq block w-full">' + escHtml(label) + '</span></span>';
  return '<a href="' + escHtml(s.url) + '" class="group relative flex flex-col items-center gap-1.5 w-16 py-2 rounded-xl shrink-0 min-w-0 hover:bg-gray-100 dark:hover:bg-white/10 transition-all">'
    + '<span class="absolute top-1 end-1.5 text-[9px] font-bold text-gray-300 dark:text-gray-600">' + (idx + 1) + '</span>'
    + iconBox + titleBox + '</a>';
}

/* ---- Tile color presets (same look as default shortcuts) ---- */
const APPCOLORS = [
  'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40',
  'bg-red-50 text-google-red dark:bg-red-950/40',
  'bg-orange-50 text-orange-600 dark:bg-orange-950/40',
  'bg-yellow-50 text-amber-600 dark:bg-yellow-950/40',
  'bg-green-50 text-google-green dark:bg-green-950/40',
  'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40',
  'bg-purple-50 text-purple-600 dark:bg-purple-950/40',
  'bg-pink-50 text-pink-600 dark:bg-pink-950/40',
  'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'
];
function paintColorRow() {
  const row = document.getElementById('appColorRow');
  const hidden = document.getElementById('appColorInput');
  if (!row || !hidden) return;
  const cur = hidden.value;
  row.innerHTML = APPCOLORS.map((c) => {
    const on = c === cur;
    return '<button type="button" data-color="' + c + '" title="Tile color" aria-checked="' + (on ? 'true' : 'false') + '" class="color-swatch ' + c + '">'
      + '<span class="color-swatch-dot"></span></button>';
  }).join('');
  row.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
    hidden.value = b.getAttribute('data-color');
    paintColorRow();
    paintIconPreview();
  }));
}

/* ---- Shortcut guards: typing anywhere or any modal/drawer open silences globals ---- */
function gaidridTyping() {
  const ae = document.activeElement;
  return !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
}
function gaidridModalOpen() {
  const ids = ['settingsModal', 'addAppModal', 'voiceModal', 'notesModal', 'pomoModal', 'aboutModal', 'onboardModal', 'tasksModal', 'paletteModal', 'sportsModal', 'newsModal', 'promptModal', 'confirmModal', 'tabManagerModal'];
  for (const id of ids) {
    const m = document.getElementById(id);
    if (m && !m.classList.contains('opacity-0')) return true;
  }
  if (typeof appsDrawer !== 'undefined' && appsDrawer && !appsDrawer.classList.contains('translate-x-full') && !appsDrawer.classList.contains('-translate-x-full')) return true;
  return false;
}

/* ---- One-time tile upgrade: stale FA approximations -> real brand marks ----
   The mapping itself is the pure migrateShortcutIcons() helper in js/prefs.js;
   this wrapper keeps the app.js call site and state ownership unchanged. */
function migrateTileIcons() {
  return migrateShortcutIcons(state.apps);
}

/* ---- Card 3-dots menu (single delegated handler survives re-renders) ---- */
function closeCardMenus() {
  document.querySelectorAll('#appsGrid .card-menu').forEach((m) => m.classList.add('hidden'));
}
(function gaidridCardMenu() {
  const grid = document.getElementById('appsGrid');
  if (!grid) return;
  grid.addEventListener('mouseout', (e) => {
    const card = e.target && e.target.closest ? e.target.closest('[data-index]') : null;
    if (!card || !grid.contains(card)) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;
    closeCardMenus();
  });
  grid.addEventListener('click', (e) => {
    const menuBtn = e.target && e.target.closest ? e.target.closest('.card-menu-btn') : null;
    if (menuBtn) {
      e.stopPropagation();
      const menu = menuBtn.parentElement.querySelector('.card-menu');
      const willOpen = menu.classList.contains('hidden');
      closeCardMenus();
      if (willOpen) menu.classList.remove('hidden');
      return;
    }
    const act = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!act) return;
    e.stopPropagation();
    const card = act.closest('[data-index]');
    const idx = card ? parseInt(card.getAttribute('data-index'), 10) : -1;
    closeCardMenus();
    if (idx < 0 || !state.apps[idx]) return;
    if (act.getAttribute('data-act') === 'del') {
      state.apps.splice(idx, 1);
      renderApps();
    } else {
      openAddAppModal(state.apps[idx]);
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && (e.target.closest('#appsGrid') || e.target.closest('#openAddAppBtn'))) return;
    closeCardMenus();
  });
})();

/* ---- Narrow feature-module bridge (js/bridge.js) ----------------------
   Only the keys and operations future modules actually need. No state
   object, no chrome handle, no arbitrary mutation path. The bridge itself
   freezes the API and enforces the whitelist on read/patch. */
(function gaidridBridge() {
  if (typeof createBridge !== 'function') return;
  const bridgeKeys = Object.freeze([
    'profilesCustom', 'activeProfile', 'profileSnapshot', 'dashboardWidgets',
    'workspaces', 'notes', 'tasks', 'sectionOrder',
    'showClock', 'showSearch', 'showQuote', 'showTopSites', 'showBookmarks', 'showWorkspaces', 'showDashboard'
  ]);
  const adapter = {
    read: (key) => state[key],
    patch: (p) => {
      Object.assign(state, p);
      if (typeof paintSections === 'function') paintSections();
      if (window.GaidridSave) window.GaidridSave();
      return true;
    },
    save: () => { if (window.GaidridSave) window.GaidridSave(); },
    t: (key) => t(key),
    esc: (s) => escHtml(s),
    confirm: (message, onOk) => openConfirmModal(message, t('ok'), onOk),
    toast: (message) => wsNotify(message),
    modal: (id, open) => { if (open) modalShow(id); else modalHide(id); },
    navTo: (url) => {
      try {
        if (/[?&]sidepanel=1/.test(location.search)) window.open(url, '_blank', 'noopener');
        else window.location.href = url;
      } catch (e) {}
    },
    // Read-only; installation-local permission state is never persisted.
    perm: (name) => (name === 'tabs' ? palPerms.tabs : (name === 'bookmarks' ? palPerms.bookmarks : 'unknown'))
  };
  window.Gaidrid = createBridge(adapter, bridgeKeys);
})();

/* Open Field: the widget region fades only where more content can be
   scrolled. At either extreme the edge fade collapses so the first or last
   widget is fully visible. Presentation only; no feature state is touched. */
(function () {
  const box = document.getElementById('ofLower');
  if (!box) return;
  const up = document.getElementById('ofScrollUp');
  const down = document.getElementById('ofScrollDown');
  const sync = () => {
    const max = box.scrollHeight - box.clientHeight;
    const atTop = box.scrollTop <= 1;
    const atBottom = max <= 1 || box.scrollTop >= max - 1;
    box.classList.toggle('of-at-top', atTop);
    box.classList.toggle('of-at-bottom', atBottom);
    if (up) up.classList.toggle('is-visible', max > 1 && !atTop);
    if (down) down.classList.toggle('is-visible', max > 1 && !atBottom);
  };
  box.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync, { passive: true });
  // Widgets are rendered after this script runs; resync whenever their DOM
  // changes so the indicators reflect the real scrollable range immediately.
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(sync).observe(box, { childList: true, subtree: true });
  }
  sync();
})();

/* ---- Context-menu actions ------------------------------------------------
   One registry owned by js/context-menu.js. Each action closes over the same
   state and helpers the visible controls use, so the menu cannot drift from
   the product's own behaviour. Destructive entries are confirmed by the menu
   before these run. */
(function gaidridContextActions() {
  const reg = window.GaidridContextMenu && window.GaidridContextMenu.registerAction;
  if (typeof reg !== 'function') return;
  const save = () => { if (window.GaidridSave) window.GaidridSave(); };
  const copy = (text) => {
    if (!text || !navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      if (typeof wsNotify === 'function') wsNotify(t('notes_copied'));
    }).catch(() => {});
  };

  reg('page:add-shortcut', () => openAddAppModal(null));
  reg('window:minimize', (d) => { if (window.GaidridWindows) window.GaidridWindows.minimize(d.windowId); });
  reg('window:recentre', (d) => { if (window.GaidridWindows) window.GaidridWindows.recentre(d.windowId); });
  reg('window:close', (d) => { if (window.GaidridWindows) window.GaidridWindows.close(d.windowId); });
  reg('page:new-note', () => { if (typeof openNotes === 'function') openNotes(); });
  reg('page:start-focus', () => { if (typeof openPomo === 'function') openPomo(); });
  reg('page:change-theme', () => toggleThemeQuick());
  reg('page:settings', () => openSettings());
  reg('window:action', (d) => {
    const b = d.windowActionId && document.getElementById(d.windowActionId);
    if (b) b.click();
  });
  reg('topsite:open', (d) => { if (d.url) window.location.href = d.url; });
  reg('topsite:new-tab', (d) => { if (d.url) window.open(d.url, '_blank', 'noopener'); });
  reg('topsite:copy-link', (d) => copy(d.url));
  reg('topsite:add-shortcut', (d) => openAddAppModal({ title: d.title || '', url: d.url || '' }));
  reg('workspace:restore', (d) => {
    const card = [...document.querySelectorAll('#wsList [data-ws-name]')].find((c) => c.getAttribute('data-ws-name') === d.name);
    if (card) card.click();
  });
  reg('workspace:rename', (d) => {
    const b = [...document.querySelectorAll('#wsList [data-wstile]')].find((x) => x.getAttribute('data-wstile') === d.name + ':rename');
    if (b) b.click();
  });
  reg('workspace:save-current', (d) => {
    const ws = findWsByName(d.name);
    if (!ws) return;
    const apply = (captured) => {
      const tabs = (captured || []).filter((tb) => tb && validTabUrl(tb.url))
        .map((tb) => ({ title: String(tb.title || ''), url: String(tb.url) }));
      if (!tabs.length) { if (typeof wsNotify === 'function') wsNotify(t('ws_saved_empty')); return; }
      state.workspaces = sanitizeWorkspaceList(wsList()).map((w) => (w.name === d.name
        ? sanitizeWorkspace({ id: w.id, name: w.name, tabs: tabs, savedAt: Date.now() }) : w)).filter(Boolean);
      renderWorkspaces();
      save();
      if (typeof wsNotify === 'function') wsNotify(t('ws_saved').replace('{name}', d.name));
    };
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({}, (tabs) => { void (chrome.runtime && chrome.runtime.lastError); apply(tabs || []); });
        return;
      }
    } catch (e) {}
    apply(window.__gaidridPendingTabs || []);
  });
  reg('workspace:copy-links', (d) => {
    const ws = findWsByName(d.name);
    if (ws) copy((ws.tabs || []).map((tb) => tb.url).filter(Boolean).join('\n'));
  });
  reg('workspace:delete', (d) => {
    const ws = findWsByName(d.name);
    if (!ws) return;
    openConfirmModal(t('ws_del_confirm').replace('{name}', ws.name), t('delete'), () => {
      state.workspaces = sanitizeWorkspaceList(wsList()).filter((w) => w.name !== d.name);
      renderWorkspaces();
      save();
    });
  });
  reg('dashboard:open', (d) => {
    const b = document.querySelector('#dashboardRows [data-dash-tool="' + String(d.tool || '').replace(/["\\]/g, '') + '"]');
    if (b) b.click();
  });
  reg('weather:open', () => { const b = document.getElementById('weatherWidget'); if (b) b.click(); });
  reg('weather:refresh', () => { const b = document.getElementById('weatherRefreshBtn'); if (b) b.click(); });
  reg('weather:hide', () => {
    state.showWeather = false;
    if (typeof syncSettingsUI === 'function') syncSettingsUI();
    save();
  });
  const insertText = (text, plain) => {
    const value = String(text || '');
    if (!value) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && typeof active.setRangeText === 'function') {
      active.setRangeText(value, active.selectionStart, active.selectionEnd, 'end');
      active.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (!plain && document.execCommand) {
      try { if (document.execCommand('paste')) return; } catch (e) {}
    }
    if (document.execCommand) {
      try { document.execCommand('insertText', false, value); } catch (e) {}
    }
  };
  reg('text:cut', () => { try { document.execCommand('cut'); } catch (e) {} });
  reg('text:copy', () => { try { document.execCommand('copy'); } catch (e) {} });
  reg('text:paste', (d) => insertText(d.clipboardText, false));
  reg('text:paste-plain', (d) => insertText(d.clipboardText, true));
  reg('text:select-all', () => {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && active.select) active.select();
    else { try { document.execCommand('selectAll'); } catch (e) {} }
  });
  reg('text:search-selection', (d) => {
    const text = String((d && d.selectedText) || '').trim();
    if (!text) return;
    const input = document.getElementById('searchInput');
    const form = document.getElementById('searchForm');
    if (input) {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  reg('page:paste-search', (d) => {
    const text = String((d && d.clipboardText) || '').trim();
    if (!text) return;
    const input = document.getElementById('searchInput');
    const form = document.getElementById('searchForm');
    if (input) {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  reg('shortcut:open', (d) => {
    const app = state.apps[d.appIndex];
    if (app && app.url) window.location.href = app.url;
  });
  reg('shortcut:edit', (d) => {
    const app = state.apps[d.appIndex];
    if (app) openAddAppModal(app);
  });
  reg('shortcut:color', (d) => {
    const app = state.apps[d.appIndex];
    if (!app) return;
    openAddAppModal(app);
    requestAnimationFrame(() => {
      const row = document.getElementById('appColorRow');
      const first = row && row.querySelector('button');
      if (first) first.focus();
    });
  });
  reg('shortcut:new-tab', (d) => {
    const app = state.apps[d.appIndex];
    if (app && app.url) window.open(app.url, '_blank', 'noopener');
  });
  reg('shortcut:delete', (d) => {
    if (!state.apps[d.appIndex]) return;
    state.apps.splice(d.appIndex, 1);
    renderApps();
    save();
  });

  reg('task:toggle', (d) => {
    state.tasks = taskList().map((tk) => (tk.id === d.taskId ? { id: tk.id, text: tk.text, done: !tk.done } : tk));
    paintTasks();
    save();
  });
  reg('task:edit', (d) => {
    const task = taskList().find((tk) => tk.id === d.taskId);
    if (!task) return;
    openPromptModal({ title: t('prompt_default'), value: task.text }, (value) => {
      const text = String(value || '').trim().slice(0, 120);
      if (!text) return;
      state.tasks = taskList().map((tk) => (tk.id === d.taskId ? { id: tk.id, text: text, done: tk.done } : tk));
      paintTasks();
      save();
    });
  });
  reg('task:delete', (d) => {
    state.tasks = taskList().filter((tk) => tk.id !== d.taskId);
    if (state.activeTask === d.taskId) state.activeTask = null;
    paintTasks();
    save();
  });

  reg('news:open', (d) => { if (typeof openArticle === 'function') openArticle(d.newsIndex); });
  reg('news:mark', (d) => {
    const link = d.newsLink;
    if (!link) return;
    if (isNewsRead(link)) state.newsRead = (state.newsRead || []).filter((l) => l !== link);
    else markNewsRead(link);
    renderNewsList();
    save();
  });
  reg('news:copy-link', (d) => copy(d.newsLink));

  reg('tab:close', (d) => {
    if (!window.GaidridTabManagerActions) return;
    openConfirmModal(t('tm_close_confirm').replace('{n}', '1'), t('delete'), () => window.GaidridTabManagerActions.closeTab(d.tabKey));
  });
  reg('tab:close-others', (d) => {
    if (!window.GaidridTabManagerActions) return;
    openConfirmModal(t('ctx_close_others_confirm'), t('delete'), () => window.GaidridTabManagerActions.closeOthers(d.tabKey));
  });
  reg('tab:copy-url', (d) => {
    if (window.GaidridTabManagerActions) window.GaidridTabManagerActions.copyUrl(d.tabKey);
    else copy(d.tabUrl);
  });
})();
