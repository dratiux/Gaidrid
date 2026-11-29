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
            showTopSites: true,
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
            pomoNotify: false,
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
            showBookmarks: true,
            showWorkspaces: true,
            showDashboard: false,
            workspaces: [],
            tasks: [],
            activeTask: null,
            pomoStats: {},
            palettePerm: 'unknown',
            apps: [
                { id: '1', title: 'YouTube', url: 'https://youtube.com', icon: 'fa-brands fa-youtube', color: 'bg-red-50 text-google-red dark:bg-red-950/40' },
                { id: '2', title: 'GitHub', url: 'https://github.com', icon: 'fa-brands fa-github', color: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100' },
                { id: '3', title: 'X / Twitter', url: 'https://x.com', icon: 'fa-brands fa-x-twitter', color: 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100' },
                { id: '6', title: 'Reddit', url: 'https://reddit.com', icon: 'fa-brands fa-reddit-alien', color: 'bg-orange-50 text-orange-600 dark:bg-orange-950/40' },
                { id: '8', title: 'Spotify', url: 'https://spotify.com', icon: 'fa-brands fa-spotify', color: 'bg-green-50 text-google-green dark:bg-green-950/40' },
                { id: '9', title: 'Amazon', url: 'https://amazon.com', icon: 'fa-brands fa-amazon', color: 'bg-yellow-50 text-amber-600 dark:bg-yellow-950/40' },
                { id: '10', title: 'LinkedIn', url: 'https://linkedin.com', icon: 'fa-brands fa-linkedin-in', color: 'bg-blue-50 text-[#1a73e8] dark:bg-blue-950/40' },
                { id: '12', title: 'Stack Overflow', url: 'https://stackoverflow.com', icon: 'fa-brands fa-stack-overflow', color: 'bg-orange-50 text-orange-500 dark:bg-orange-950/40' }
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

        // Mode Colors Map
        const modeColors = {
            // Mode identity colors are fixed (paired with the fixed circle backgrounds
            // in the mode reel); only site chrome follows the accent color.
            all: { bg: 'bg-[#1a73e8]/10', text: 'text-[#1a73e8]' },
            news: { bg: 'bg-google-yellow/10', text: 'text-google-yellow' },
            maps: { bg: 'bg-google-green/10', text: 'text-google-green' },
            images: { bg: 'bg-[#1a73e8]/10', text: 'text-[#1a73e8]' },
            videos: { bg: 'bg-google-red/10', text: 'text-google-red' }
        };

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
        const activeModeBadge = document.getElementById('activeModeBadge');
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
            const neutral = state.wxStatus === 'loading'
                ? { icon: 'fa-circle-notch animate-spin', color: 'text-gray-400' }
                : { icon: 'fa-cloud', color: 'text-gray-400' };
            const view = ready ? info : neutral;
            const label = ready ? wxLabel(info.label) : '';
            const temp = ready ? wxFormatTemp(state.tempC, state.isCelsius) : '—';

            const conditionEl = document.getElementById('weatherCondition');
            if (conditionEl) conditionEl.textContent = label;

            if (typeof GaidridWeatherPanel !== 'undefined') {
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
                    }, state.isCelsius)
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
            let hours = now.getHours();
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            
            let timeStr = '';
            if (!state.use24Hour) {
                const ampm = ' ' + dayPeriod(hours);
                hours = hours % 12 || 12;
                timeStr = `${String(hours).padStart(2, '0')}:${minutes}${state.showSeconds ? ':' + seconds : ''}${ampm}`;
            } else {
                timeStr = `${String(hours).padStart(2, '0')}:${minutes}${state.showSeconds ? ':' + seconds : ''}`;
            }

            digitalClock.textContent = localizeDigits(timeStr);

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
                searchInput.placeholder = fill(t('search_ph'));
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

            // Update Badge — every mode gets a tag, including the search icon
            // ("Search"), so the label vocabulary matches Maps / Videos / News.
            const badgeColors = modeColors[mode] || modeColors.all;
            activeModeBadge.textContent = modeName(mode);
            activeModeBadge.className = `text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full me-1 transition-all ${badgeColors.bg} ${badgeColors.text}`;
            activeModeBadge.classList.remove('hidden');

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
            suggDebounce = setTimeout(function () { suggDebounce = null; showSuggestions(val); }, 150);
        });

        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            clearSearchBtn.classList.add('hidden');
            suggestionsBox.classList.add('hidden');
            searchInput.focus();
        });

        let suggActive = -1;
        let suggSeq = 0;
        let suggCtl = null;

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
                renderSuggGroups([{ title: t('sugg_grp_quick'), rows: [rowFromText(query + t('sugg_search_for') + suggEngineName(), query)] }], query);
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
            if (appsDrawer) appsDrawer.classList.remove('translate-x-full', '-translate-x-full');
            if (appsOverlay) appsOverlay.classList.remove('opacity-0', 'pointer-events-none');
        }

        function closeDrawer() {
            if (appsDrawer) appsDrawer.classList.add(drawerHiddenCls());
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
                    }
                });

                // Drag and Drop Events (lifted card + highlighted drop target)
                function clearDropTargets() {
                    document.querySelectorAll('#appsGrid .drop-target').forEach((el) => {
                        el.classList.remove('drop-target', 'is-drop-target', 'bg-google-blue/10', 'scale-105');
                    });
                }

                appCard.addEventListener('dragstart', (e) => {
                    draggedIndex = index;
                    closeCardMenus();
                    appCard.classList.add('opacity-60', 'scale-110', 'shadow-float', 'is-dragging', 'z-10');
                    e.dataTransfer.effectAllowed = 'move';
                    try { e.dataTransfer.setData('text/plain', String(index)); } catch (err) {}
                });

                appCard.addEventListener('dragend', () => {
                    appCard.classList.remove('opacity-60', 'scale-110', 'shadow-float', 'is-dragging', 'z-10');
                    draggedIndex = null;
                    clearDropTargets();
                });

                appCard.addEventListener('dragenter', (e) => {
                    e.preventDefault();
                    if (draggedIndex === null || draggedIndex === index) return;
                    clearDropTargets();
                    appCard.classList.add('drop-target', 'is-drop-target', 'bg-google-blue/10', 'scale-105');
                });

                appCard.addEventListener('dragleave', () => {
                    appCard.classList.remove('drop-target', 'is-drop-target', 'bg-google-blue/10', 'scale-105');
                });

                appCard.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                });

                appCard.addEventListener('drop', (e) => {
                    e.preventDefault();
                    clearDropTargets();
                    if (draggedIndex !== null && draggedIndex !== index) {
                        const draggedItem = state.apps.splice(draggedIndex, 1)[0];
                        state.apps.splice(index, 0, draggedItem);
                        renderApps();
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
            if (isC) {
                unitC.className = "px-2.5 py-1 rounded-md bg-white dark:bg-white/10 text-gray-800 dark:text-white shadow-xs font-semibold";
                unitF.className = "px-2.5 py-1 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white";
            } else {
                unitF.className = "px-2.5 py-1 rounded-md bg-white dark:bg-white/10 text-gray-800 dark:text-white shadow-xs font-semibold";
                unitC.className = "px-2.5 py-1 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white";
            }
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
      const fromLocal = (cb) => {
        if (hasChromeStorage) chrome.storage.local.get(k, (r) => cb(r && r[k]));
        else { try { cb(JSON.parse(localStorage.getItem(k) || 'null')); } catch (e) { cb(null); } }
      };
      const fromSync = (syncValue) => fromLocal((localValue) => {
        res(mergePrefsSnapshots(localValue, syncValue));
      });
      if (syncStore) {
        try { syncStore.get(k, (r) => {
          if (chrome.runtime && chrome.runtime.lastError) fromSync(null);
          else fromSync(r && r[k]);
        }); } catch (e) { fromSync(null); }
      } else fromSync(null);
    }),
    set: (obj) => new Promise((res) => {
      try { for (const k of Object.keys(obj)) { try { localStorage.setItem(k, JSON.stringify(obj[k])); } catch (e) {} } } catch (e) {}
      const writeLocal = () => {
        if (hasChromeStorage) chrome.storage.local.set(obj, () => res());
        else { try { for (const k of Object.keys(obj)) localStorage.setItem(k, JSON.stringify(obj[k])); } catch (e) {} res(); }
      };
      if (syncStore) {
        const subset = pickSyncPrefs(obj[KEY]);
        if (subset && Object.keys(subset).length) {
          try { syncStore.set({ [KEY]: subset }, () => {
            void (chrome.runtime && chrome.runtime.lastError);
            writeLocal();
          }); } catch (e) { writeLocal(); }
        } else writeLocal();
      } else writeLocal();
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
      if (typeof applyI18n === 'function') applyI18n();
      return;
    }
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
    const on = b.getAttribute('data-accent') === cur;
    b.classList.toggle('is-selected-neutral', on);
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
window.addEventListener('offline', () => applyOfflineMode(true));
window.addEventListener('online', () => applyOfflineMode(false));
applyOfflineMode(!navigator.onLine);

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
    wrap.classList.remove('hidden');
    if (en) en.classList.toggle('hidden', mode !== 'prompt');
    if (grid) { grid.classList.toggle('hidden', mode !== 'grid'); }
    if (empty) empty.classList.toggle('hidden', mode !== 'empty');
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
    + '<span class="text-[11px] text-gray-500 dark:text-gray-400 truncate w-full text-center"><span class="marq">' + escHtml(it.title) + '</span></span>'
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
    if (empty) empty.classList.toggle('hidden', mode !== 'empty');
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
    return '<label class="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer">'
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
  const cell = (label, value) =>
    '<div class="px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
    /* min-w-0: grid columns default to a 1fr min-content floor, which lets a
       long label push the whole card past the column (and the 2-col grid
       off the 375px viewport). */
    + '<div class="text-[10px] text-gray-400 truncate min-w-0">' + escHtml(label) + '</div>'
    + '<div class="text-sm font-semibold text-gray-700 dark:text-gray-200 tabular-nums">' + value + '</div>'
    + '</div>';
  box.innerHTML = [
    cell(t('dash_focus'), s.focusToday),
    cell(t('dash_tasks'), s.tasksOpen + '/' + (s.tasksOpen + s.tasksDone)),
    cell(t('dash_news'), s.newsRead),
    cell(t('dash_workspaces'), s.workspaces)
  ].join('');
}
(function gaidridDashboard() {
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
  const na = document.getElementById('notesArea');
  const ns = document.getElementById('notesSaved');
  if (na) {
    if (state.notes) na.value = state.notes;
    na.addEventListener('input', () => {
      state.notes = na.value;
      if (ns) ns.textContent = t('notes_saving');
      clearTimeout(notesT);
      notesT = setTimeout(() => { if (window.GaidridSave) window.GaidridSave(); if (ns) ns.textContent = 'Saved automatically'; }, 600);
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

/* ---- Pomodoro (25 focus / 5 break, silent) ---- */
const POMO_FOCUS = 25 * 60;
const POMO_BREAK = 5 * 60;
let pomoMode = 'focus';
let pomoLeft = POMO_FOCUS;
let pomoOn = false;
let pomoTimer = null;
let pomoEndsAt = 0;
function pomoPaint() {
  const timeEl = document.getElementById('pomoTime');
  const l = document.getElementById('pomoLabel');
  const ic = document.getElementById('pomoToggleIcon');
  const tb = document.getElementById('pomoToggle');
  if (timeEl) timeEl.textContent = localizeDigits(String(Math.floor(pomoLeft / 60)).padStart(2, '0') + ':' + String(pomoLeft % 60).padStart(2, '0'));
  if (l) l.textContent = pomoMode === 'focus' ? t('pomo_focus') : t('pomo_break');
  if (ic) ic.className = pomoOn ? 'fa-solid fa-pause text-[10px]' : 'fa-solid fa-play text-[10px]';
  if (tb) tb.title = pomoOn ? t('pomo_pause') : t('pomo_start');
}
function pomoTick() {
  // Timestamp-based: stays accurate when background tabs throttle intervals.
  pomoLeft = Math.max(0, Math.round((pomoEndsAt - Date.now()) / 1000));
  if (pomoLeft > 0) { pomoPaint(); return; }
  const was = pomoMode;
  pomoMode = pomoMode === 'focus' ? 'break' : 'focus';
  pomoLeft = pomoMode === 'focus' ? POMO_FOCUS : POMO_BREAK;
  pomoEndsAt = Date.now() + pomoLeft * 1000;
  pomoPaint();
  if (was === 'focus') recordPomoSession();
  pomoNotifyDone(pomoMode === 'break' ? 'Focus done — take a break' : 'Break over — back to focus');
}
/* Timer-end notification: optional permission, asked once at toggle time. */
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
  if (!state.pomoNotify) return;
  try {
    if (typeof chrome === 'undefined' || !chrome.notifications) return;
    hasNotifyPerm().then((g) => {
      if (!g) return;
      chrome.notifications.create('gaidrid-pomo', { type: 'basic', iconUrl: 'assets/icons/icon128.png', title: 'Gaidrid · Focus timer', message: msg, priority: 1 });
    });
  } catch (e) {}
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
// Search mode display name (badge), localized.
function modeName(m) {
  const map = { all: t('mode_all'), news: t('mode_news'), maps: t('mode_maps'), images: t('mode_images'), videos: t('mode_videos') };
  return map[m] || m;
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
  const op = resolveBgOpacity(state.bgOpacity);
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
  const range = document.getElementById('bgOpacityRange');
  if (range) {
    range.value = resolveBgOpacity(state.bgOpacity);
    range.disabled = state.bgWatermark === false;
  }
}

function paintThemeSeg() {
  const on = 'px-2.5 py-1 rounded-md bg-white dark:bg-white/10 text-gray-800 dark:text-white shadow-xs font-semibold';
  const off = 'px-2.5 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white';
  const m = state.themeMode || 'auto';
  const map = { light: 'themeLight', dark: 'themeDark', auto: 'themeAuto' };
  Object.keys(map).forEach((k) => {
    const b = document.getElementById(map[k]);
    if (b) b.className = (k === m) ? on : off;
  });
}

(function gaidridV2() {
  pomoPaint();
  const pt = document.getElementById('pomoToggle');
  if (pt) pt.addEventListener('click', () => {
    pomoOn = !pomoOn;
    if (pomoOn) {
      pomoEndsAt = Date.now() + pomoLeft * 1000;
      pomoTimer = setInterval(pomoTick, 1000);
    } else clearInterval(pomoTimer);
    pomoPaint();
  });
  const pr = document.getElementById('pomoReset');
  if (pr) pr.addEventListener('click', () => {
    pomoOn = false;
    clearInterval(pomoTimer);
    pomoLeft = pomoMode === 'focus' ? POMO_FOCUS : POMO_BREAK;
    pomoEndsAt = Date.now() + pomoLeft * 1000;
    pomoPaint();
  });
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
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && (e.target.closest('#langField') || e.target.closest('#taskField'))) return;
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
  const bgor = document.getElementById('bgOpacityRange');
  if (bgor) bgor.addEventListener('input', () => {
    const v = parseFloat(bgor.value);
    state.bgOpacity = isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.08;
    applyBgStyle();
    if (window.GaidridSave) window.GaidridSave();
    // The settings repaint is trailing-debounced: a drag fires an 'input' per
    // pixel, and syncSettingsUI re-paints the whole settings panel.
    clearTimeout(bgor._syncT);
    bgor._syncT = setTimeout(() => { if (typeof syncSettingsUI === 'function') syncSettingsUI(); }, 150);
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
  [['tplFull', 'full'], ['tplMinimal', 'minimal'], ['tplFocus', 'focus']].forEach(([id, name]) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => applyTemplate(name));
  });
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
      group: 'workspace', label: t('pal_gr_workspace'), icon: 'fa-solid fa-list-check',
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
      '<div class="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
      + '<button type="button" data-tasktoggle="' + escHtml(tk.id) + '" aria-label="' + escHtml(t('task_toggle')) + '" class="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ' + (tk.done ? 'bg-google-blue border-google-blue text-white' : 'border-gray-300 dark:border-white/20 text-transparent hover:border-google-blue') + '"><i class="fa-solid fa-check text-[10px]"></i></button>'
      + '<span class="text-xs flex-1 truncate ' + (tk.done ? 'line-through text-gray-400' : 'text-gray-700 dark:text-gray-200') + '">' + escHtml(tk.text) + '</span>'
      + '<button type="button" data-taskdel="' + escHtml(tk.id) + '" aria-label="' + escHtml(t('task_delete')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors shrink-0"><i class="fa-solid fa-xmark text-[10px]"></i></button>'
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
    panel.innerHTML = '<button type="button" data-taskopt="" class="w-full text-start px-3 py-1.5 text-xs transition-colors ' + (!cur ? 'font-semibold text-google-blue bg-google-blue/10' : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10') + '">' + escHtml(t('pomo_none')) + '</button>'
      + open.map((tk) => '<button type="button" data-taskopt="' + escHtml(tk.id) + '" class="w-full text-start px-3 py-1.5 text-xs truncate transition-colors ' + (tk.id === cur ? 'font-semibold text-google-blue bg-google-blue/10' : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10') + '">' + escHtml(tk.text) + '</button>').join('');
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
  const titleBox = '<span class="block text-[11px] text-gray-500 dark:text-gray-400 truncate w-full min-w-0 text-center"><span class="marq block w-full">' + escHtml(label) + '</span></span>';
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
    return '<button type="button" data-color="' + c + '" title="Tile color" class="w-8 h-8 rounded-xl flex items-center justify-center transition-all ' + c + (on ? ' is-selected' : ' hover:scale-105') + '">'
      + '<span class="w-3 h-3 rounded-full bg-current"></span></button>';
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

/* ---- News / RSS: optional host permission, feeds, reading mode ---- */
// NEWS_ORIGINS now lives in js/news.js (loaded before this file).
let newsTimer = null;
let newsCtl = null;
let newsArticleCtl = null;
let newsItems = [];
let newsView = 'list';
function hasNewsPerm() {
  return new Promise((res) => {
    if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.contains) { res(true); return; }
    try { chrome.permissions.contains({ origins: NEWS_ORIGINS }, (g) => res(!!g)); } catch (e) { res(false); }
  });
}
function requestNewsPerm() {
  return new Promise((res) => {
    if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) { res(true); return; }
    try { chrome.permissions.request({ origins: NEWS_ORIGINS }, (g) => res(!!g)); } catch (e) { res(false); }
  });
}
function newsOpen() {
  const m = document.getElementById('newsModal');
  return !!(m && !m.classList.contains('opacity-0'));
}
function showNewsList() {
  newsView = 'list';
  const list = document.getElementById('newsList');
  const art = document.getElementById('newsArticle');
  const back = document.getElementById('newsBackBtn');
  const refresh = document.getElementById('newsRefreshBtn');
  const foot = document.getElementById('newsArticleFoot');
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  const pw = document.getElementById('newsProgressWrap');
  const sw = document.getElementById('newsSearchWrap');
  const fw = document.getElementById('newsFilters');
  if (list) list.classList.remove('hidden');
  if (art) art.classList.add('hidden');
  if (back) back.classList.add('hidden');
  if (refresh) refresh.classList.remove('hidden');
  if (foot) foot.classList.add('hidden');
  if (fd) { fd.classList.add('hidden'); fd.classList.remove('flex'); }
  if (fi) { fi.classList.add('hidden'); fi.classList.remove('flex'); }
  if (pw) pw.classList.add('hidden');
  if (sw) sw.classList.remove('hidden');
  if (fw) fw.classList.remove('hidden');
}
function openNews() {
  modalShow('newsModal');
  if (newsView === 'list') fetchNews();
  if (!newsTimer) newsTimer = setInterval(() => { if (newsOpen() && newsView === 'list' && state.newsAuto !== false && !document.hidden) fetchNews(); }, 60000);
}
function closeNews() {
  const was = newsOpen();
  modalHide('newsModal');
  if (was) refreshNewsHome();
}
/* ---- News home extra: unread badge (same idea as the sports live badge) ----
   Quiet background fetch of every feed; silent on failure or without access. */
let newsHomeCtl = null;
let newsHomeTimer = null;
async function refreshNewsHome() {
  const badge = document.getElementById('newsLiveBadge');
  try {
    if (!navigator.onLine) throw 0;
    if (!state.newsFeeds.length) throw 0;
    if (!(await hasNewsPerm())) throw 0;
    if (newsHomeCtl) newsHomeCtl.abort();
    newsHomeCtl = new AbortController();
    const data = await loadNewsItems(newsHomeCtl.signal);
    if (!data) return;
    const n = countNewsUnread(data.items, state.newsRead);
    if (badge) {
      badge.textContent = n > 9 ? '9+' : String(n);
      badge.classList.toggle('hidden', !n);
      badge.classList.toggle('flex', !!n);
    }
  } catch (e) {
    if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
  }
}
if (!newsHomeTimer) {
  // ponytail: no call here — feeds/read state loads async below; the restore,
  // import, modal-close and settings paths trigger the first fetch instead.
  // 5-minute poll, skipped while hidden or while the modal owns the data
  newsHomeTimer = setInterval(() => { if (!document.hidden && !newsOpen()) refreshNewsHome(); }, 300000);
}
function feedItemImg(n, baseUrl) {
  const pick = (el) => (el && (el.getAttribute('url') || el.getAttribute('href') || '')) || '';
  let raw = '';
  const thumbs = n.getElementsByTagName('media:thumbnail');
  if (thumbs.length) raw = pick(thumbs[0]);
  if (!raw) {
    const contents = n.getElementsByTagName('media:content');
    for (const c of contents) {
      const u = pick(c);
      const typeStr = (c.getAttribute('type') || '') + ' ' + u;
      if (/image|\.jpe?g|\.png|\.webp|\.gif/i.test(typeStr)) { raw = u; break; }
    }
  }
  if (!raw) {
    const encs = n.getElementsByTagName('enclosure');
    for (const e of encs) {
      const u = pick(e);
      if ((e.getAttribute('type') || '').indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(u)) { raw = u; break; }
    }
  }
  if (!raw) {
    for (const tag of ['description', 'content:encoded', 'content', 'summary']) {
      const el = n.getElementsByTagName(tag)[0];
      if (!el) continue;
      const m = (el.textContent || '').match(/<img[^>]+src=["']?([^"'\s>]+)/i);
      if (m) { raw = m[1].replace(/&amp;/g, '&'); break; }
    }
  }
  if (!raw) return '';
  try { raw = new URL(raw, baseUrl).href; } catch (e) { return ''; }
  return /^https?:/i.test(raw) ? raw : '';
}
function parseFeed(xmlText, sourceName, feedUrl) {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('invalid feed xml');
  const nodes = Array.from(doc.querySelectorAll('item, entry')).slice(0, 10);
  const txt = (n, sel) => { const e = n.querySelector(sel); return e ? (e.textContent || '').trim() : ''; };
  return nodes.map((n) => {
    const linkEl = n.querySelector('link');
    const rawLink = linkEl ? ((linkEl.getAttribute('href') || linkEl.textContent || '').trim()) : '';
    const dateTxt = txt(n, 'pubDate') || txt(n, 'published') || txt(n, 'updated');
    const ts = dateTxt ? Date.parse(dateTxt) : 0;
    return { title: txt(n, 'title') || '(untitled)', link: resolveNewsLink(rawLink, feedUrl), feed: feedUrl, ts: ts || 0, source: sourceName, img: feedItemImg(n, feedUrl) };
  }).filter((it) => !!it.link);
}
/* newsFeedName + the pure news helpers (countNewsUnread, resolveNewsLink,
   newsReadMins, filterNewsItems) now live in js/news.js. */
/* Fetch + parse every feed, newest first — shared by the window and the badge. */
async function loadNewsItems(signal) {
  const results = await Promise.allSettled(state.newsFeeds.map(async (f) => {
    const res = await fetch(f.url, { signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return parseFeed(await res.text(), newsFeedName(f), f.url);
  }));
  if (signal && signal.aborted) return null;
  const items = [];
  const failed = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value);
    else if (!(r.reason && r.reason.name === 'AbortError')) failed.push(newsFeedName(state.newsFeeds[i]));
  });
  items.sort((a, b) => b.ts - a.ts);
  return { items, failed };
}
function isNewsRead(link) {
  return (state.newsRead || []).indexOf(link) !== -1;
}
function markNewsRead(link) {
  if (!link || isNewsRead(link)) return;
  state.newsRead = (state.newsRead || []).concat([link]).slice(-300);
  if (typeof renderDashboard === 'function') renderDashboard();
  if (window.GaidridSave) window.GaidridSave();
}
async function fetchNews() {
  const box = document.getElementById('newsList');
  if (!box) return;
  if (!(await hasNewsPerm())) {
    box.innerHTML = '<div class="py-6 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-3">' + escHtml(t('news_enable_title')) + '</p>'
      + '<button type="button" id="newsEnableBtn" class="px-4 py-2 rounded-xl bg-google-blue text-white text-xs font-semibold hover:bg-blue-600 transition-all">' + escHtml(t('news_enable_btn')) + '</button></div>';
    const eb = document.getElementById('newsEnableBtn');
    if (eb) eb.addEventListener('click', async () => { if (await requestNewsPerm()) fetchNews(); });
    return;
  }
  if (!state.newsFeeds.length) {
    box.innerHTML = '<div class="py-6 text-center text-sm text-gray-400">' + escHtml(t('news_empty_feeds')) + '</div>';
    return;
  }
  box.innerHTML = '<div class="flex items-center justify-center gap-2 py-6 text-xs text-gray-400"><i class="fa-solid fa-circle-notch animate-spin"></i>' + escHtml(t('news_loading')) + '&hellip;</div>';
  if (newsCtl) newsCtl.abort();
  newsCtl = new AbortController();
  const signal = newsCtl.signal;
  const data = await loadNewsItems(signal);
  if (!data) return;
  const items = data.items;
  const failed = data.failed;
  if (!items.length && failed.length) {
    box.innerHTML = '<div class="py-6 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-1">' + escHtml(t('news_failed')) + escHtml(failed.join(', ')) + '</p>'
      + '<button type="button" id="newsRetryBtn" class="mt-2 px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/[0.06] text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-white/10 hover:bg-gray-200 dark:hover:bg-white/10 transition-all">' + escHtml(t('news_retry')) + '</button></div>';
    const rb = document.getElementById('newsRetryBtn');
    if (rb) rb.addEventListener('click', fetchNews);
    return;
  }
  items.sort((a, b) => b.ts - a.ts);
  newsAll = items;
  newsWarn = failed.length ? '<div class="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-700 dark:text-amber-300">' + escHtml(t('news_failed_one')) + escHtml(failed.join(', ')) + '</div>' : '';
  renderNewsList();
}
function wireNewsImgs(box) {
  box.querySelectorAll('img').forEach((img) => {
    const hide = () => img.classList.add('invisible');
    if (img.complete && img.naturalWidth === 0) hide();
    else img.addEventListener('error', hide);
  });
}
let newsAll = [];
let newsWarn = '';
function paintNewsFilters() {
  const wrap = document.getElementById('newsFilters');
  if (wrap) {
    const feeds = state.newsFeeds || [];
    wrap.classList.toggle('hidden', !feeds.length);
    const cur = state.newsFilter || 'all';
    const btn = (key, label) => '<button type="button" data-newsfilter="' + escHtml(key) + '" class="px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all '
      + (cur === key ? 'bg-[#212832] text-white dark:bg-white dark:text-[#212832]' : 'bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10') + '">'
      + escHtml(label) + '</button>';
    wrap.innerHTML = btn('all', t('news_all')) + feeds.map((f) => btn(f.url, newsFeedName(f))).join('');
  }
  const mr = document.getElementById('newsMarkRead');
  if (mr) mr.classList.toggle('hidden', !newsAll.some((it) => !isNewsRead(it.link)));
}
function renderNewsList() {
  const box = document.getElementById('newsList');
  if (!box) return;
  paintNewsFilters();
  const q = (document.getElementById('newsSearchInput') || {}).value || '';
  const cur = state.newsFilter || 'all';
  const pool = cur === 'all' ? newsAll : newsAll.filter((it) => it.feed === cur);
  newsItems = filterNewsItems(pool, q);
  const s = document.getElementById('newsSearchWrap');
  if (s) s.classList.toggle('hidden', !newsAll.length && !q);
  if (!newsItems.length) {
    box.innerHTML = newsWarn + '<div class="py-6 text-center text-sm text-gray-400">' + escHtml(newsAll.length ? t('news_nomatch') : t('news_empty')) + '</div>';
    return;
  }
  box.innerHTML = newsWarn + newsItems.map((it, i) => {
    const d = it.ts ? new Date(it.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    return '<button type="button" data-news-idx="' + i + '" class="w-full text-start px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-all">'
      + '<div class="flex gap-3 items-start">'
      + '<div class="min-w-0 flex-1">'
      + '<div class="flex items-center gap-2 mb-0.5">'
      + (!isNewsRead(it.link) ? '<span class="news-unread w-1.5 h-1.5 rounded-full bg-google-blue shrink-0"></span>' : '')
      + '<span class="text-[10px] font-bold uppercase tracking-wider text-google-blue truncate">' + escHtml(it.source) + '</span>'
      + '<span class="text-[10px] text-gray-400 ms-auto shrink-0">' + escHtml(d) + '</span></div>'
      + '<div class="text-sm font-medium text-gray-800 dark:text-gray-100 leading-snug">' + escHtml(it.title) + '</div>'
      + '</div>'
      + (it.img ? '<img src="' + escHtml(it.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-14 h-14 rounded-lg object-cover shrink-0 bg-gray-100 dark:bg-white/10">' : '')
      + '</div></button>';
  }).join('');
  wireNewsImgs(box);
}
function sanitizeArticle(html, baseUrl) {
  const box = document.createElement('div');
  box.innerHTML = html;
  box.querySelectorAll('script,style,iframe,object,embed,form,input,button,video,audio,canvas,svg,nav,header,footer').forEach((el) => el.remove());
  const allow = { P: 1, BR: 1, H1: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, STRONG: 1, EM: 1, I: 1, B: 1, CODE: 1, PRE: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1, HR: 1, SPAN: 1, DIV: 1 };
  const keep = { A: ['href'], IMG: ['src', 'alt'] };
  Array.from(box.querySelectorAll('*')).forEach((el) => {
    if (!allow[el.tagName]) { el.replaceWith(...el.childNodes); return; }
    const okAttrs = keep[el.tagName] || [];
    Array.from(el.attributes).forEach((a) => { if (!okAttrs.includes(a.name)) el.removeAttribute(a.name); });
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      let final = '';
      try { final = new URL(href, baseUrl).href; } catch (e) {}
      if (/^https?:/i.test(final)) el.setAttribute('href', final);
      else el.removeAttribute('href');
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    } else if (el.tagName === 'IMG') {
      let src = '';
      try { src = new URL(el.getAttribute('src') || '', baseUrl).href; } catch (e) {}
      if (/^(https?:|data:image\/)/i.test(src)) el.setAttribute('src', src);
      else el.remove();
    }
  });
  return box.innerHTML;
}
async function openArticle(idx) {
  const item = newsItems[idx];
  if (!item) return;
  newsView = 'article';
  const list = document.getElementById('newsList');
  const art = document.getElementById('newsArticle');
  const back = document.getElementById('newsBackBtn');
  const refresh = document.getElementById('newsRefreshBtn');
  const foot = document.getElementById('newsArticleFoot');
  const srcEl = document.getElementById('newsArticleSource');
  const openTab = document.getElementById('newsOpenTab');
  if (list) list.classList.add('hidden');
  if (back) back.classList.remove('hidden');
  if (refresh) refresh.classList.add('hidden');
  if (foot) foot.classList.remove('hidden');
  if (srcEl) srcEl.textContent = item.source;
  if (openTab) openTab.setAttribute('href', item.link);
  if (!art) return;
  art.classList.remove('hidden');
  art.innerHTML = '<div class="flex items-center justify-center gap-2 py-6 text-xs text-gray-400"><i class="fa-solid fa-circle-notch animate-spin"></i>' + escHtml(t('news_reading')) + '</div>';
  if (newsArticleCtl) newsArticleCtl.abort();
  newsArticleCtl = new AbortController();
  let content = '';
  let title = item.title;
  try {
    const res = await fetch(item.link, { signal: newsArticleCtl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // DOMParser docs inherit the page baseURI — resolve relative URLs against the
    // article URL first, otherwise Readability would resolve them to the wrong origin
    ['href', 'src'].forEach((attr) => {
      doc.querySelectorAll('[' + attr + ']').forEach((el) => {
        const v = el.getAttribute(attr) || '';
        if (!v || /^(https?:|data:|mailto:|#)/i.test(v)) return;
        try { el.setAttribute(attr, new URL(v, item.link).href); } catch (e) {}
      });
    });
    let parsed = null;
    if (typeof Readability !== 'undefined') {
      try { parsed = new Readability(doc).parse(); } catch (e) { parsed = null; }
    }
    if (!parsed || !parsed.content) throw new Error('no readable content');
    content = sanitizeArticle(parsed.content, item.link);
    title = parsed.title || title;
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    content = '<div class="py-4 text-center"><p class="text-sm text-gray-500 dark:text-gray-400 mb-1">' + escHtml(t('news_load_fail')) + '</p>'
      + '<p class="text-xs text-gray-400">' + escHtml(t('news_open_tab_hint')) + '</p></div>';
  }
  const mins = newsReadMins(title + ' ' + String(content).replace(/<[^>]+>/g, ' '));
  art.innerHTML = '<div class="text-[10px] font-bold uppercase tracking-wider text-google-blue mb-1">' + escHtml(item.source) + (mins ? ' · ~' + mins + ' ' + escHtml(t('news_min_read')) : '') + '</div>'
    + '<h2 class="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 leading-snug">' + escHtml(title) + '</h2>'
    + '<div class="article-body text-sm text-gray-700 dark:text-gray-300 leading-relaxed">' + content + '</div>';
  applyNewsFont();
  const bar = document.getElementById('newsProgress');
  if (bar) bar.style.width = '0%';
  art.scrollTop = 0;
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  const pw = document.getElementById('newsProgressWrap');
  const sw = document.getElementById('newsSearchWrap');
  const fw = document.getElementById('newsFilters');
  if (fd) { fd.classList.remove('hidden'); fd.classList.add('flex'); }
  if (fi) { fi.classList.remove('hidden'); fi.classList.add('flex'); }
  if (pw) pw.classList.remove('hidden');
  if (sw) sw.classList.add('hidden');
  if (fw) fw.classList.add('hidden');
}
function applyNewsFont() {
  const art = document.getElementById('newsArticle');
  const bd = art ? art.querySelector('.article-body') : null;
  if (bd) bd.style.fontSize = (14 + (state.newsFontStep || 0)) + 'px';
}
(function gaidridNews() {
  const btn = document.getElementById('newsBtn');
  if (btn) btn.addEventListener('click', openNews);
  const c = document.getElementById('closeNewsBtn');
  if (c) c.addEventListener('click', closeNews);
  const r = document.getElementById('newsRefreshBtn');
  if (r) r.addEventListener('click', () => { showNewsList(); fetchNews(); });
  const b = document.getElementById('newsBackBtn');
  if (b) b.addEventListener('click', showNewsList);
  const list = document.getElementById('newsList');
  if (list) list.addEventListener('click', (e) => {
    const btn2 = e.target && e.target.closest ? e.target.closest('[data-news-idx]') : null;
    if (!btn2 || !list.contains(btn2)) return;
    const idx = parseInt(btn2.getAttribute('data-news-idx'), 10);
    const item = newsItems[idx];
    if (item && item.link && !isNewsRead(item.link)) {
      markNewsRead(item.link);
      const dot = btn2.querySelector('.news-unread');
      if (dot) dot.remove();
      paintNewsFilters();
    }
    openArticle(idx);
  });
  const filt = document.getElementById('newsFilters');
  if (filt) filt.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-newsfilter]') : null;
    if (!b || !filt.contains(b)) return;
    state.newsFilter = b.getAttribute('data-newsfilter') || 'all';
    if (window.GaidridSave) window.GaidridSave();
    renderNewsList();
  });
  const si = document.getElementById('newsSearchInput');
  if (si) {
    let newsSearchT = null;
    si.addEventListener('input', () => {
      clearTimeout(newsSearchT);
      newsSearchT = setTimeout(renderNewsList, 150);
    });
  }
  const mr = document.getElementById('newsMarkRead');
  if (mr) mr.addEventListener('click', () => {
    const links = newsAll.map((it) => it.link).filter(Boolean);
    state.newsRead = Array.from(new Set((state.newsRead || []).concat(links))).slice(-300);
    if (window.GaidridSave) window.GaidridSave();
    renderNewsList();
    const badge = document.getElementById('newsLiveBadge');
    if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
  });
  const stepFont = (d) => {
    state.newsFontStep = Math.max(-2, Math.min(2, (state.newsFontStep || 0) + d));
    if (window.GaidridSave) window.GaidridSave();
    applyNewsFont();
  };
  const fd = document.getElementById('newsFontDec');
  const fi = document.getElementById('newsFontInc');
  if (fd) fd.addEventListener('click', () => stepFont(-1));
  if (fi) fi.addEventListener('click', () => stepFont(1));
  const art = document.getElementById('newsArticle');
  if (art) art.addEventListener('scroll', () => {
    const bar = document.getElementById('newsProgress');
    if (!bar) return;
    const max = art.scrollHeight - art.clientHeight;
    bar.style.width = (max > 0 ? Math.min(100, (art.scrollTop / max) * 100) : 0) + '%';
  });
})();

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
  paintSportsSettings();
})();

function paintNewsSettings() {
  const box = document.getElementById('newsFeedsList');
  if (box) {
    if (!state.newsFeeds.length) {
      box.innerHTML = '<div class="text-xs text-gray-400 px-1">' + escHtml(t('news_none')) + '</div>';
    } else {
      box.innerHTML = state.newsFeeds.map((f, i) =>
        '<div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-100 dark:border-white/10">'
        + '<div class="min-w-0"><div class="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate">' + escHtml(newsFeedName(f)) + '</div>'
        + '<div class="text-[10px] text-gray-400 truncate">' + escHtml(f.url) + '</div></div>'
        + '<button type="button" data-delfeed="' + i + '" aria-label="' + escHtml(t('feed_remove')) + '" class="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all shrink-0"><i class="fa-solid fa-xmark text-[10px]"></i></button>'
        + '</div>').join('');
    }
  }
  const nb = document.getElementById('newsAutoBtn');
  if (nb) paintToggle(nb, document.getElementById('newsAutoCircle'), state.newsAuto !== false);
}
(function gaidridNewsSettings() {
  const box = document.getElementById('newsFeedsList');
  if (box) box.addEventListener('click', (e) => {
    const d = e.target && e.target.closest ? e.target.closest('[data-delfeed]') : null;
    if (!d || !box.contains(d)) return;
    state.newsFeeds.splice(parseInt(d.getAttribute('data-delfeed'), 10), 1);
    paintNewsSettings();
    if (window.GaidridSave) window.GaidridSave();
    refreshNewsHome();
  });
  const input = document.getElementById('newsFeedInput');
  const err = document.getElementById('newsFeedErr');
  const add = document.getElementById('newsFeedAdd');
  const sayErr = (t) => { if (err) { err.textContent = t; err.classList.remove('hidden'); } };
  const doAdd = async () => {
    if (!input) return;
    const raw = (input.value || '').trim();
    let u = null;
    try { u = new URL(raw); } catch (e) {}
    if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) { sayErr(t('news_err_url')); return; }
    if (err) err.classList.add('hidden');
    if (state.newsFeeds.some((f) => f.url === u.href)) { input.value = ''; return; }
    if (add) add.disabled = true;
    try {
      // Verify the feed is readable before adding, and take its real title.
      if (!(await hasNewsPerm())) {
        if (!(await requestNewsPerm())) { sayErr(t('news_err_perm')); return; }
      }
      const res = await fetch(u.href);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const xml = await res.text();
      parseFeed(xml, 'verify', u.href);
      let name = u.hostname.replace(/^www\./, '');
      try {
        const doc = new DOMParser().parseFromString(xml, 'text/xml');
        if (!doc.querySelector('parsererror')) {
          const titleEl = doc.querySelector('channel > title, feed > title');
          if (titleEl && titleEl.textContent.trim()) name = titleEl.textContent.trim().slice(0, 60);
        }
      } catch (e) {}
      state.newsFeeds.push({ name, url: u.href, builtin: false });
      input.value = '';
      paintNewsSettings();
      if (window.GaidridSave) window.GaidridSave();
      refreshNewsHome();
    } catch (e) {
      sayErr(t('news_err_read'));
    } finally {
      if (add) add.disabled = false;
    }
  };
  if (add) add.addEventListener('click', doAdd);
  if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAdd(); });
  const rst = document.getElementById('newsFeedsReset');
  if (rst) rst.addEventListener('click', () => {
    state.newsFeeds = JSON.parse(JSON.stringify(NEWS_DEFAULTS));
    state.newsFilter = 'all';
    paintNewsSettings();
    if (window.GaidridSave) window.GaidridSave();
    refreshNewsHome();
  });
  const ab = document.getElementById('newsAutoBtn');
  if (ab) ab.addEventListener('click', () => {
    state.newsAuto = !(state.newsAuto !== false);
    paintToggle(ab, document.getElementById('newsAutoCircle'), state.newsAuto !== false);
  });
  paintNewsSettings();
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
