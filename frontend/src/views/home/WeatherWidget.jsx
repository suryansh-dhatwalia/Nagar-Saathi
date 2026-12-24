import { useEffect, useState } from 'react';
import { describeWeatherCode, fetchWeather } from '../../lib/weather';
import { googleWeatherUrl } from '../../lib/urls';
import { useStore } from '../../store/store';

const REFRESH_MS = 30 * 60 * 1000;

function DayCard({ daily, index }) {
  const [emoji, text] = describeWeatherCode(daily.weather_code[index]);
  const label =
    index === 1
      ? 'Tomorrow'
      : new Date(daily.time[index] + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="bg-black/20 rounded-lg p-2">
      <p className="text-[10px] font-bold text-sky-300">{label}</p>
      <p className="text-2xl leading-none my-1">{emoji}</p>
      <p className="text-[11px] font-extrabold text-white">
        {Math.round(daily.temperature_2m_max[index])}° <span className="text-slate-400 font-semibold">/ {Math.round(daily.temperature_2m_min[index])}°</span>
      </p>
      <p className="text-[10px] text-slate-300">{text}</p>
      <p className="text-[10px] text-sky-300">☔ {daily.precipitation_probability_max[index] ?? 0}%</p>
    </div>
  );
}

/** Live weather for the active city (Open-Meteo), refreshed on city change and every 30 minutes. */
export default function WeatherWidget() {
  const activeCity = useStore((s) => s.activeCity);
  // status: 'loading' | 'ok' | 'error'. Keeps the last result visible while a refresh is in flight.
  const [weather, setWeather] = useState({ status: 'loading', data: null, updated: '' });

  useEffect(() => {
    let controller;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const data = await fetchWeather(activeCity, controller.signal);
        const updated =
          'Updated ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) +
          ' • Feels like ' + Math.round(data.current.apparent_temperature) + '°C';
        setWeather({ status: 'ok', data, updated });
      } catch (err) {
        if (err.name !== 'AbortError') setWeather((w) => ({ ...w, status: 'error', data: null }));
      }
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      clearInterval(timer);
      controller?.abort();
    };
  }, [activeCity]);

  const { status, data, updated } = weather;
  const current = data?.current;
  const [currentEmoji, currentText] = current ? describeWeatherCode(current.weather_code) : ['', ''];

  return (
    <div id="home-weather" className="ns-banner apna-surface bg-gradient-to-r from-sky-950 via-darksurface to-cyan-950 border border-sky-500/40 rounded-xl p-2.5 sm:p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">🌦️ Live Weather • <span className="active-city-label">{activeCity}</span></span>
        <a id="weather-more-link" href={googleWeatherUrl(activeCity)} target="_blank" rel="noopener noreferrer" className="bg-sky-500 hover:bg-sky-400 text-slate-950 text-[10px] font-extrabold px-2 py-1 rounded-md shrink-0 transition">Details ↗</a>
      </div>
      <div id="weather-body" className="grid grid-cols-3 gap-2 text-center">
        {status === 'ok' && current ? (
          <>
            <div className="bg-sky-500/15 border border-sky-400/30 rounded-lg p-2">
              <p className="text-[10px] font-bold text-sky-300">Now</p>
              <p className="text-2xl leading-none my-1">{currentEmoji}</p>
              <p className="text-base font-extrabold text-white">{Math.round(current.temperature_2m)}°C</p>
              <p className="text-[10px] text-slate-300">{currentText}</p>
              <p className="text-[10px] text-slate-400">💧{current.relative_humidity_2m}% · 💨{Math.round(current.wind_speed_10m)} km/h</p>
            </div>
            <DayCard daily={data.daily} index={1} />
            <DayCard daily={data.daily} index={2} />
          </>
        ) : status === 'error' ? (
          <p className="col-span-3 text-[11px] text-slate-300 py-3">Live weather is unavailable right now. Tap “Details ↗” for the Google forecast.</p>
        ) : (
          <p className="col-span-3 text-[11px] text-slate-400 py-3">Loading live weather…</p>
        )}
      </div>
      <p id="weather-updated" className="text-[9px] text-slate-500 mt-1.5 text-right">{updated}</p>
    </div>
  );
}
