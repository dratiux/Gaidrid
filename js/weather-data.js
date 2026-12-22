// js/weather-data.js — pure helpers shared by the weather fetch lifecycle and
// the universal details panel. No DOM, no state, no network: safe to unit test.
// The provider is unchanged (Open-Meteo forecast); only the requested fields
// are widened so the panel can show real values instead of invented ones.

function wxFinite(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function wxFormatTemp(celsius, isCelsius) {
  const n = wxFinite(celsius);
  if (n === null) return '—';
  return isCelsius ? Math.round(n) + '°C' : Math.round((n * 9) / 5 + 32) + '°F';
}

// 8-point compass. Direction is derived from the provider's wind_direction_10m
// (meteorological degrees: direction the wind comes FROM).
function wxCompass(degrees) {
  const d = wxFinite(degrees);
  if (d === null) return '';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(((d % 360) + 360) % 360 / 45) % 8];
}

function wxWindLabel(kmh, degrees) {
  const speed = wxFinite(kmh);
  if (speed === null) return '—';
  const dir = wxCompass(degrees);
  return Math.round(speed) + ' km/h' + (dir ? ' · ' + dir : '');
}

// One request for the richer current / daily blocks. The provider ignores a
// `current` block when the legacy `current_weather=true` flag is also sent,
// so only the modern parameter is used here. wxExtract still accepts legacy
// shapes for cached/offline responses.
function wxApiUrl(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,is_day',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code',
    timezone: 'auto',
    forecast_days: '4'
  });
  return 'https://api.open-meteo.com/v1/forecast?' + params.toString();
}

// Normalize either response shape into the live weather fields used by state.
function wxExtract(data) {
  const source = (data && data.current) || (data && data.current_weather) || {};
  const daily = (data && data.daily) || {};
  return {
    tempC: wxFinite(source.temperature_2m !== undefined ? source.temperature_2m : source.temperature),
    weatherCode: wxFinite(source.weather_code !== undefined ? source.weather_code : source.weathercode),
    isDay: source.is_day === undefined ? 1 : source.is_day,
    feelsLike: wxFinite(source.apparent_temperature),
    humidity: wxFinite(source.relative_humidity_2m),
    windKmh: wxFinite(source.wind_speed_10m !== undefined ? source.wind_speed_10m : source.windspeed),
    windDeg: wxFinite(source.wind_direction_10m !== undefined ? source.wind_direction_10m : source.winddirection),
    precipitation: wxFinite(source.precipitation),
    highC: wxFinite(daily.temperature_2m_max && daily.temperature_2m_max[0]),
    lowC: wxFinite(daily.temperature_2m_min && daily.temperature_2m_min[0]),
    forecast: wxExtractForecast(daily)
  };
}

function wxExtractForecast(daily) {
  const times = Array.isArray(daily && daily.time) ? daily.time : [];
  const highs = Array.isArray(daily && daily.temperature_2m_max) ? daily.temperature_2m_max : [];
  const lows = Array.isArray(daily && daily.temperature_2m_min) ? daily.temperature_2m_min : [];
  const codes = Array.isArray(daily && daily.weather_code) ? daily.weather_code : [];
  const out = [];
  for (let i = 1; i < Math.min(4, Math.max(times.length, highs.length, lows.length)); i++) {
    const highC = wxFinite(highs[i]);
    const lowC = wxFinite(lows[i]);
    if (highC === null && lowC === null) continue;
    out.push({
      date: times[i] || '',
      code: wxFinite(codes[i]),
      highC: highC,
      lowC: lowC
    });
  }
  return out;
}

// Values only; labels live in i18n and the panel markup.
function wxDetailValues(fields, isCelsius) {
  return {
    feels: wxFormatTemp(fields && fields.feelsLike, isCelsius),
    humidity: wxFinite(fields && fields.humidity) === null ? '—' : Math.round(fields.humidity) + '%',
    high: wxFormatTemp(fields && fields.highC, isCelsius),
    low: wxFormatTemp(fields && fields.lowC, isCelsius),
    wind: wxWindLabel(fields && fields.windKmh, fields && fields.windDeg)
  };
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    wxFinite: wxFinite, wxFormatTemp: wxFormatTemp, wxCompass: wxCompass,
    wxWindLabel: wxWindLabel, wxApiUrl: wxApiUrl, wxExtract: wxExtract,
    wxDetailValues: wxDetailValues
  });
}
