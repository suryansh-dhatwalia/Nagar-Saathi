import logo from '../../assets/logo.png';
import { switchTab } from '../../store/actions/ui';
import { useFeature } from '../../store/selectors';
import { useStore } from '../../store/store';

const ACTIVE_CLASS =
  'nav-btn apna-nav-pill-active px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all bg-emerald-950/90 text-emerald-400 border border-emerald-700/40 whitespace-nowrap shrink-0';
const INACTIVE_CLASS = {
  default: 'nav-btn apna-nav-pill px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:bg-darkcard hover:text-white transition-all whitespace-nowrap shrink-0',
  community: 'nav-btn apna-nav-pill px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold text-amber-400 hover:bg-darkcard hover:text-amber-300 transition-all whitespace-nowrap shrink-0',
  contributor: 'nav-btn apna-nav-pill px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold text-cyan-400 hover:bg-darkcard hover:text-cyan-300 transition-all whitespace-nowrap shrink-0',
};

const NAV_ITEMS = [
  { tab: 'home', label: 'Home' },
  { tab: 'news', label: '📰 News' },
  { tab: 'directory', label: '🔍 Find Services' },
  { tab: 'community', label: '🗣️ Community Forum' },
  { tab: 'centres', label: '🏢 Service Centres' },
  { tab: 'cityguide', label: '🗺️ City Guide' },
  { tab: 'contributor', label: '🤝 Become a Contributor' },
];

export default function Header() {
  const activeTab = useStore((s) => s.activeTab);
  const activeCity = useStore((s) => s.activeCity);
  const communityOn = useFeature('community');

  return (
    <header className="apna-header sticky top-0 z-40 bg-darksurface/95 backdrop-blur-md border-b border-darkborder shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2.5">
          <div className="flex items-center gap-2 cursor-pointer shrink-0" onClick={() => switchTab('home')}>
            <div className="leading-tight">
              <div className="ns-brand">
                <img src={logo} alt="" />
                <div>
                  <b>Nagar<i>Saathi</i></b>
                  <small>Your city. Your saathi.</small>
                </div>
              </div>
              <span id="header-brand-emoji" className="hidden">🏙️</span>
              <span id="header-brand-title" className="hidden">NagarSaathi</span>
              <span id="header-city-subtitle" className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{activeCity} Edition</span>
            </div>
          </div>
          <nav id="main-nav" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 flex-grow sm:justify-center">
            {NAV_ITEMS.map(({ tab, label }) => (
              <button
                key={tab}
                onClick={() => switchTab(tab)}
                id={`nav-${tab}`}
                className={activeTab === tab ? ACTIVE_CLASS : INACTIVE_CLASS[tab] || INACTIVE_CLASS.default}
              >
                {label}
                {tab === 'community' && (
                  <>
                    {' '}
                    <span id="community-soon-tag" className={`${communityOn ? 'hidden ' : ''}ml-1 text-[9px] font-extrabold bg-amber-500 text-slate-950 px-1.5 py-0.5 rounded-full align-middle`}>SOON</span>
                  </>
                )}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1.5 shrink-0" />
        </div>
      </div>
    </header>
  );
}
