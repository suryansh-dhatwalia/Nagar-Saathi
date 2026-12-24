import { KEYS } from '../constants/storageKeys';

/** Live weather via Open-Meteo (free, no API key). */

/** WMO weather code → [emoji, description]. */
export function describeWeatherCode(code) {
  if (code === 0) return ['☀️', 'Clear sky'];
  if (code === 1) return ['🌤️', 'Mostly clear'];
  if (code === 2) return ['⛅', 'Partly cloudy'];
  if (code === 3) return ['☁️', 'Overcast'];
  if (code === 45 || code === 48) return ['🌫️', 'Fog'];
  if (code >= 51 && code <= 57) return ['🌦️', 'Drizzle'];
  if (code >= 61 && code <= 67) return ['🌧️', 'Rain'];
  if (code >= 71 && code <= 77) return ['❄️', 'Snow'];
  if (code >= 80 && code <= 82) return ['🌧️', 'Rain showers'];
  if (code === 85 || code === 86) return ['❄️', 'Snow showers'];
  if (code >= 95) return ['⛈️', 'Thunderstorm'];
  return ['🌡️', 'Weather'];
}

async function getCityCoords(city, signal) {
  if (/^tinsukia$/i.test(city)) return { lat: 27.4922, lon: 95.3468 };
  const cacheKey = KEYS.geoPrefix + city.toLowerCase();
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (cached) return cached;
  } catch {
    /* ignore */
  }
  const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city), { signal });
  const json = await res.json();
  if (!json.results || !json.results[0]) throw new Error('city not found');
  const coords = { lat: json.results[0].latitude, lon: json.results[0].longitude };
  try {
    localStorage.setItem(cacheKey, JSON.stringify(coords));
  } catch {
    /* ignore */
  }
  return coords;
}

/** Fetches current conditions plus a 3-day daily forecast for `city`. */
export async function fetchWeather(city, signal) {
  const { lat, lon } = await getCityCoords(city, signal);
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3';
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('weather http ' + res.status);
  return res.json();
}
