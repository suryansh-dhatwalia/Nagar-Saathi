import { DEFAULT_LOGO, DEFAULT_SITE_CONTENT } from '../../lib/cms';
import { switchTab } from '../../store/actions/ui';
import { useFeature } from '../../store/selectors';
import { useStore } from '../../store/store';

// Phones: a 4 + 3 grid of tiles (icon above a short label). Tablets: centred pills that wrap.
// Laptops (xl): one row next to the logo. Colours come from #main-nav rules in legacy.css.
const BASE_CLASS =
  'nav-btn relative min-w-0 rounded-lg transition-all flex flex-col items-center justify-center gap-0.5 min-h-[50px] px-1 py-1.5 text-[11px] leading-tight text-center ' +
  'md:flex-row md:gap-1.5 md:min-h-[38px] md:px-3 md:py-1.5 md:text-sm md:whitespace-nowrap lg:px-2.5 lg:text-[13px] 2xl:px-3.5 2xl:text-sm';
const ACTIVE_CLASS = BASE_CLASS + ' apna-nav-pill-active font-bold';
const INACTIVE_CLASS = BASE_CLASS + ' apna-nav-pill font-semibold';

const NAV_ITEMS = [
  { tab: 'home', icon: '🏠', label: 'Home', short: 'Home' },
  { tab: 'news', icon: '📰', label: 'News', short: 'News' },
  { tab: 'directory', icon: '🔍', label: 'Find Services', short: 'Services' },
  { tab: 'community', icon: '🗣️', label: 'Community Forum', short: 'Forum' },
  { tab: 'centres', icon: '🏢', label: 'Service Centres', short: 'Centres' },
  { tab: 'cityguide', icon: '🗺️', label: 'City Guide', short: 'City Guide' },
  { tab: 'contributor', icon: '🤝', label: 'Become a Contributor', short: 'Contribute' },
];

export default function Header() {
  const activeTab = useStore((s) => s.activeTab);
  const activeCity = useStore((s) => s.activeCity);
  const content = useStore((s) => s.siteContent);
  const styledName = content.siteName === DEFAULT_SITE_CONTENT.siteName;
  const communityOn = useFeature('community');

  return (
    <header className="apna-header sticky top-0 z-40 bg-darksurface/95 backdrop-blur-md border-b border-darkborder shadow-md">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-3 gap-y-2 py-2 xl:py-0 xl:h-16">
          <div className="flex items-center gap-2 cursor-pointer shrink-0" onClick={() => switchTab('home')}>
            <div className="leading-tight">
              <div className="ns-brand">
                <img src={content.logo || DEFAULT_LOGO} alt="" />
                <div>
                  <b>{styledName ? <>Nagar<i>Saathi</i></> : content.siteName}</b>
                  {content.tagline && <small>{content.tagline}</small>}
                </div>
              </div>
              <span id="header-brand-emoji" className="hidden">🏙️</span>
              <span id="header-brand-title" className="hidden">{content.siteName}</span>
              <span id="header-city-subtitle" className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{activeCity} Edition</span>
            </div>
          </div>
          <nav id="main-nav" aria-label="Main" className="order-3 xl:order-none w-full xl:w-auto grid grid-cols-12 gap-1.5 md:flex md:flex-wrap md:justify-center xl:flex-nowrap xl:justify-end">
            {NAV_ITEMS.map(({ tab, icon, label, short }, index) => (
              <button
                key={tab}
                onClick={() => switchTab(tab)}
                id={`nav-${tab}`}
                aria-current={activeTab === tab ? 'page' : undefined}
                className={`${index < 4 ? 'col-span-3' : 'col-span-4'} ${activeTab === tab ? ACTIVE_CLASS : INACTIVE_CLASS}`}
              >
                <span aria-hidden="true" className="text-base leading-none md:text-[1em]">{icon}</span>
                <span className="md:hidden">{short}</span>
                <span className="hidden md:inline">{label}</span>
                {tab === 'community' && (
                  <span id="community-soon-tag" className={`${communityOn ? 'hidden ' : ''}absolute -top-1.5 -right-1 md:static text-[9px] font-extrabold bg-amber-500 text-slate-950 px-1.5 py-0.5 rounded-full leading-none`}>SOON</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
