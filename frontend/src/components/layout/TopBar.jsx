import { CITY_OPTIONS } from '../../constants/content';
import { switchActiveCity, toggleTheme } from '../../store/actions/ui';
import { useStore } from '../../store/store';

export default function TopBar() {
  const activeCity = useStore((s) => s.activeCity);
  const theme = useStore((s) => s.theme);
  const emergencyContacts = useStore((s) => s.emergencyContacts);
  const emergencyText =
    emergencyContacts.length > 0
      ? emergencyContacts.slice(0, 3).map((e) => `${e.number} (${e.label})`).join(' • ')
      : '101 (Fire) • 112 (Police) • 108 (Ambulance)';

  return (
    <div className="apna-topbar bg-[#0d1117] text-slate-300 text-xs py-2 px-4 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 overflow-x-auto no-scrollbar whitespace-nowrap">
        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">📍 Active City</span>
          <select
            id="city-location-switcher"
            value={activeCity}
            onChange={(e) => switchActiveCity(e.target.value)}
            aria-label="City Switcher"
            className="max-w-[48vw] sm:max-w-none bg-darkcard text-slate-200 font-semibold px-2.5 py-0.5 rounded border border-darkborder text-[11px] focus:outline-none"
          >
            {CITY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3.5 shrink-0">
          <span className="text-[11px] text-slate-400 hidden sm:inline">🚨 <strong id="top-bar-emergency" className="text-slate-200">{emergencyText}</strong></span>
          <button onClick={toggleTheme} id="theme-toggle-btn" className="bg-darkcard hover:bg-slate-700 text-slate-200 border border-darkborder px-2.5 py-0.5 rounded text-[11px] font-semibold transition">
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </div>
    </div>
  );
}
