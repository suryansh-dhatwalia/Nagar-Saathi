import { DEFAULT_CITY } from '../../constants/content';
import { cityLabel } from '../../lib/cms';
import { openLoginModal, switchActiveCity, toggleTheme } from '../../store/actions/ui';
import { useStore } from '../../store/store';

export default function TopBar() {
  const activeCity = useStore((s) => s.activeCity);
  const cities = useStore((s) => s.cities);
  // A city the admin removed stays selectable for whoever still has it chosen.
  const options = cities.some((c) => c.value === activeCity) ? cities : [...cities, { value: activeCity, label: activeCity, live: true }];
  const theme = useStore((s) => s.theme);
  const emergencyContacts = useStore((s) => s.emergencyContacts);
  const user = useStore((s) => s.loggedInUser);
  const signedIn = !!(user && user.email && user.verified);
  const firstName = signedIn ? String(user.name || user.email.split('@')[0]).split(' ')[0] : '';
  const emergencyText =
    emergencyContacts.length > 0
      ? emergencyContacts.slice(0, 3).map((e) => `${e.number} (${e.label})`).join(' • ')
      : '101 (Fire) • 112 (Police) • 108 (Ambulance)';

  return (
    <div className="apna-topbar bg-[#0d1117] text-slate-300 text-xs py-1.5 px-2.5 sm:px-4 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-3 whitespace-nowrap">
        <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto sm:flex-none">
          <span className="shrink-0 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold px-2 py-1 rounded text-[11px] uppercase tracking-wider">
            📍<span className="hidden sm:inline"> Active City</span>
          </span>
          <select
            id="city-location-switcher"
            value={activeCity}
            onChange={(e) => switchActiveCity(e.target.value)}
            aria-label="City Switcher"
            className="topbar-select min-w-0 flex-1 sm:flex-none w-full sm:w-auto bg-darkcard text-slate-200 font-semibold pl-2 pr-1 py-1 min-h-[32px] rounded border border-darkborder text-[12px] sm:text-xs focus:outline-none"
          >
            {options.map((c) => (
              <option key={c.value} value={c.value}>{cityLabel(c, c.value === DEFAULT_CITY)}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-end gap-2 sm:gap-3 min-w-0 w-full sm:w-auto sm:flex-1">
          <span className="text-[11px] text-slate-400 hidden md:block min-w-0 truncate">🚨 <strong id="top-bar-emergency" className="text-slate-200">{emergencyText}</strong></span>
          {/* Google sign-in: always visible, on every screen size */}
          <button
            onClick={openLoginModal}
            id="topbar-signin-btn"
            title={signedIn ? `Signed in as ${user.email}` : 'Sign in with Google'}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] rounded text-xs font-bold transition ${
              signedIn ? 'bg-darkcard hover:bg-slate-700 text-slate-200 border border-darkborder' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {signedIn && user.picture ? (
              <img src={user.picture} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full shrink-0" />
            ) : (
              <span aria-hidden="true">👤</span>
            )}
            <span>{signedIn ? firstName : 'Sign in'}</span>
          </button>
          <button onClick={toggleTheme} id="theme-toggle-btn" className="shrink-0 bg-darkcard hover:bg-slate-700 text-slate-200 border border-darkborder px-2.5 py-1 min-h-[32px] rounded text-xs font-semibold transition">
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </div>
    </div>
  );
}
