// Unit tests for js/weather-data.js: pure helpers shared by the weather fetch
// lifecycle and the universal details panel. No DOM, no network.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScript } = require('./lib.js');

const { wxFinite, wxFormatTemp, wxCompass, wxWindLabel, wxApiUrl,
  wxExtract, wxDetailValues } =
  loadScript('js/weather-data.js', ['wxFinite', 'wxFormatTemp', 'wxCompass',
    'wxWindLabel', 'wxApiUrl', 'wxExtract', 'wxDetailValues']);

// VM objects have a different realm prototype; deepStrictEqual needs plain data.
const plain = (x) => JSON.parse(JSON.stringify(x));

test('weather: temperature formatting respects the unit preference', () => {
  assert.strictEqual(wxFormatTemp(28, true), '28°C');
  assert.strictEqual(wxFormatTemp(28, false), '82°F');
  assert.strictEqual(wxFormatTemp(null, true), '—');
  assert.strictEqual(wxFormatTemp(undefined, false), '—');
});

test('weather: values that are not numbers are never treated as data', () => {
  assert.strictEqual(wxFinite(''), null);
  assert.strictEqual(wxFinite('12.5'), 12.5);
  assert.strictEqual(wxFinite('n/a'), null);
  assert.strictEqual(wxCompass(null), '');
});

test('weather: compass mapping wraps and covers eight points', () => {
  assert.strictEqual(wxCompass(0), 'N');
  assert.strictEqual(wxCompass(45), 'NE');
  assert.strictEqual(wxCompass(270), 'W');
  assert.strictEqual(wxCompass(360), 'N');
  assert.strictEqual(wxWindLabel(12, 270), '12 km/h · W');
  assert.strictEqual(wxWindLabel(null, 270), '—');
});

test('weather: one forecast request asks for every displayed field', () => {
  const url = wxApiUrl(30, 31);
  assert.ok(url.startsWith('https://api.open-meteo.com/v1/forecast?'));
  for (const key of ['latitude=30', 'longitude=31',
    'apparent_temperature', 'relative_humidity_2m', 'wind_speed_10m',
    'wind_direction_10m', 'temperature_2m_max', 'temperature_2m_min']) {
    assert.ok(url.includes(key), 'missing ' + key);
  }
  assert.ok(!url.includes('current_weather'), 'legacy flag suppresses the current block');
});

test('weather: current + daily fields are extracted from the provider shape', () => {
  const fields = wxExtract({
    current: {
      temperature_2m: 28, weather_code: 2, is_day: 1,
      apparent_temperature: 31, relative_humidity_2m: 55,
      wind_speed_10m: 12, wind_direction_10m: 270, precipitation: 0
    },
    daily: { temperature_2m_max: [33], temperature_2m_min: [22] }
  });
  assert.deepStrictEqual(plain(fields), {
    tempC: 28, weatherCode: 2, isDay: 1, feelsLike: 31, humidity: 55,
    windKmh: 12, windDeg: 270, precipitation: 0, highC: 33, lowC: 22,
    forecast: []
  });
});

test('weather: multi-day forecast extracts up to 3 upcoming days', () => {
  const fields = wxExtract({
    current: { temperature_2m: 28, weather_code: 0 },
    daily: {
      time: ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'],
      temperature_2m_max: [29, 30, 31, 27],
      temperature_2m_min: [18, 19, 20, 17],
      weather_code: [0, 2, 3, 61]
    }
  });
  assert.deepStrictEqual(plain(fields.forecast), [
    { date: '2026-12-23', code: 2, highC: 30, lowC: 19 },
    { date: '2026-12-24', code: 3, highC: 31, lowC: 20 },
    { date: '2026-12-25', code: 61, highC: 27, lowC: 17 }
  ]);
});

test('weather: legacy current_weather responses still normalize', () => {
  const fields = wxExtract({ current_weather: { temperature: 28, weathercode: 0, is_day: 0, windspeed: 5, winddirection: 90 } });
  assert.equal(fields.tempC, 28);
  assert.equal(fields.weatherCode, 0);
  assert.equal(fields.isDay, 0);
  assert.equal(fields.windKmh, 5);
  assert.equal(fields.feelsLike, null);
  assert.equal(fields.highC, null);
});

test('weather: detail values are formatted once for the panel', () => {
  assert.deepStrictEqual(plain(wxDetailValues({
    feelsLike: 31, humidity: 55, highC: 33, lowC: 22, windKmh: 12, windDeg: 270
  }, true)), {
    feels: '31°C', humidity: '55%', high: '33°C', low: '22°C', wind: '12 km/h · W'
  });
  assert.deepStrictEqual(plain(wxDetailValues({}, false)), {
    feels: '—', humidity: '—', high: '—', low: '—', wind: '—'
  });
});
