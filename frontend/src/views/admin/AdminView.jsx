import { useEffect, useState } from 'react';
import { createAdminPassword, lockAdmin, unlockAdmin } from '../../store/actions/auth';
import { downloadFullBackup } from '../../store/actions/backup';
import { loadData } from '../../store/actions/sync';
import { switchAdminSubTab, switchTab, toggleTheme } from '../../store/actions/ui';
import { DEFAULT_LOGO } from '../../lib/cms';
import { useStore } from '../../store/store';
import { AdsPanel } from './AdsPanel';
import { CitiesPanel, CityGuidePanel, HomeCategoriesPanel, ListsPanel, SiteContentPanel, SubCategoriesPanel } from './CmsPanels';
import { CentresPanel, ContributorsPanel, EmergencyPanel, InquiriesPanel, LiveListingsPanel, NewsPanel } from './ContentPanels';
import { Dashboard } from './Dashboard';
import { AnalyticsPanel, BackupPanel, CategoriesPanel } from './DataPanels';
import { AdminAccountsPanel, AutoBackupsSection, UsersPanel } from './PeoplePanels';
import { PendingJobsPanel, PendingServicesPanel, WelfarePanel } from './ReviewPanels';
import { ControlsPanel, HighlightsPanel, ReviewsPanel, SuggestionsPanel, TestimonialsPanel } from './SitePanels';
import { ActivityPanel, MarketAdminPanel, SecurityPanel } from './SystemPanels';

/**
 * The admin panel (CMS). The sidebar groups every section; each admin sees only the sections
 * their role allows (the server enforces the same rules):
 *   Super Admin → everything.   News Admin → Dashboard, News, Homepage Headlines, News Tags, My Password.
 */
const ALL = ['super', 'news'];
const SUPER = ['super'];

/** Counts shown next to a section name (things waiting for the admin). */
function useBadges() {
  const s = useStore();
  return {
    approvals: s.listings.filter((l) => l.status === 'pending').length,
    'pending-jobs': s.jobSeekers.filter((j) => j.status === 'pending').length,
    welfare: s.welfareSubmissions.filter((w) => w.type !== 'donate_blood' && !w.approved).length,
    market: s.market.filter((x) => x.status === 'pending').length,
    suggestions: s.suggestions.filter((x) => !x.read).length,
    news: s.newsItems.filter((n) => n.published === false).length,
  };
}

export const SECTIONS = [
  { group: 'Overview', items: [{ id: 'dashboard', icon: '📊', label: 'Dashboard', roles: ALL }] },
  {
    group: 'Approvals',
    items: [
      { id: 'approvals', icon: '🧾', label: 'Pending Services', roles: SUPER },
      { id: 'pending-jobs', icon: '💼', label: 'Pending Job Seekers', roles: SUPER },
      { id: 'welfare', icon: '🩸', label: 'Blood & Help Forms', roles: SUPER },
      { id: 'market', icon: '🛍️', label: 'Used Items', roles: SUPER },
      { id: 'contributors', icon: '🤝', label: 'Contributors', roles: SUPER },
    ],
  },
  {
    group: 'News & Home Page',
    items: [
      { id: 'news', icon: '📰', label: 'News', roles: ALL },
      { id: 'highlights', icon: '📢', label: 'Homepage Headlines', roles: ALL },
      { id: 'newstags', icon: '🏷️', label: 'News Tags', roles: ALL },
      { id: 'testimonials', icon: '🎬', label: 'Testimonials', roles: SUPER },
      { id: 'emergency', icon: '🚨', label: 'Emergency Numbers', roles: SUPER },
    ],
  },
  {
    group: 'Directory',
    items: [
      { id: 'live', icon: '✅', label: 'Live Listings', roles: SUPER },
      { id: 'categories', icon: '🗂️', label: 'Categories', roles: SUPER },
      { id: 'homecategories', icon: '🏠', label: 'Home Categories', roles: SUPER },
      { id: 'subcategories', icon: '🧩', label: 'Sub-categories', roles: SUPER },
      { id: 'centres', icon: '🏢', label: 'Service Centres', roles: SUPER },
    ],
  },
  {
    group: 'Website Content',
    items: [
      { id: 'sitecontent', icon: '🎨', label: 'Branding & Contact', roles: SUPER },
      { id: 'cities', icon: '🏙️', label: 'Cities & Localities', roles: SUPER },
      { id: 'cityguide', icon: '🗺️', label: 'City Guide', roles: SUPER },
      { id: 'lists', icon: '📋', label: 'Lists & Menus', roles: SUPER },
      { id: 'controls', icon: '⚙️', label: 'Site Controls', roles: SUPER },
    ],
  },
  {
    group: 'Ads',
    items: [
      { id: 'ads', icon: '🖼️', label: 'Ad Posters & Pricing', roles: SUPER },
      { id: 'inquiries', icon: '📩', label: 'Ad Inquiries', roles: SUPER },
    ],
  },
  {
    group: 'Feedback',
    items: [
      { id: 'reviews', icon: '⭐', label: 'Site Reviews & Sign-in', roles: SUPER },
      { id: 'suggestions', icon: '💡', label: 'Suggestions', roles: SUPER },
    ],
  },
  {
    group: 'People & Access',
    items: [
      { id: 'users', icon: '👤', label: 'Registered Users', roles: SUPER },
      { id: 'accounts', icon: '🛡️', label: 'Admin Accounts', roles: SUPER },
      { id: 'security', icon: '🔐', label: 'My Password', roles: ALL },
    ],
  },
  {
    group: 'System',
    items: [
      { id: 'analytics', icon: '📈', label: 'Analytics', roles: SUPER },
      { id: 'activity', icon: '📜', label: 'Activity Log', roles: SUPER },
      { id: 'backup', icon: '💾', label: 'Backups', roles: SUPER },
    ],
  },
];

/** The sections this role may open, grouped as in the sidebar. */
export function sectionsFor(role) {
  return SECTIONS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length);
}

// ---------- Login ----------

function LockScreen() {
  const { adminPasswordSet: passwordSet, adminSetupAllowed: setupAllowed, adminSetupNeedsCode: needsCode } = useStore((s) => s.serverMeta);
  const dataStatus = useStore((s) => s.dataStatus);
  const [login, setLogin] = useState({ username: '', password: '' });
  const [setup, setSetup] = useState({ next: '', confirm: '', code: '' });
  const [busy, setBusy] = useState(false);

  const handleUnlock = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    if (await unlockAdmin(login.username, login.password)) setLogin({ username: '', password: '' });
    setBusy(false);
  };
  const handleSetup = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    if (await createAdminPassword(setup.next, setup.confirm, setup.code)) setSetup({ next: '', confirm: '', code: '' });
    setBusy(false);
  };

  const box = 'apna-surface max-w-md mx-auto bg-darksurface rounded-2xl border border-darkborder shadow-xl p-6 sm:p-8 text-center my-6';
  if (dataStatus !== 'ready') {
    return (
      <div id="admin-lock-screen" className={box}>
        <div className="text-4xl mb-3">🛡️</div>
        <p className="apna-text-sub text-sm text-slate-400">{dataStatus === 'loading' ? 'Connecting to the server…' : '⚠️ The server cannot be reached. Please check your connection and refresh the page.'}</p>
      </div>
    );
  }
  if (!passwordSet && !setupAllowed) {
    return (
      <div id="admin-lock-screen" className={box}>
        <div className="text-4xl mb-3">🛡️</div>
        <h2 className="apna-text-main text-xl font-extrabold text-white">Admin account not created yet</h2>
        <p className="apna-text-sub text-sm text-slate-400 mt-2">For security, the first admin password is created on the server. Run <code className="text-emerald-300">npm run create-admin</code> in the backend folder, then refresh this page.</p>
      </div>
    );
  }

  const INPUT = 'apna-input w-full px-4 py-3 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';
  return (
    <div id="admin-lock-screen" className={box}>
      <div className="text-4xl mb-3">🛡️</div>
      <h2 className="apna-text-main text-xl sm:text-2xl font-extrabold text-white">Admin Login</h2>
      <p id="admin-lock-hint" className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 mb-5">
        {passwordSet ? 'Log in with your admin username and password.' : 'No admin account exists yet. Create the main (Super Admin) password to secure the admin area.'}
      </p>
      <form id="admin-login-form" onSubmit={handleUnlock} className={`${passwordSet ? '' : 'hidden '}space-y-3 text-left`}>
        <label className="block">
          <span className="block text-xs font-bold text-slate-300 mb-1">Username</span>
          <input id="admin-username-input" autoComplete="username" autoCapitalize="none" maxLength="40" placeholder="Username" value={login.username} onChange={(e) => setLogin({ ...login, username: e.target.value })} className={INPUT} />
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-slate-300 mb-1">Password</span>
          <input type="password" id="admin-pin-input" autoComplete="current-password" maxLength="200" placeholder="Password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} className={INPUT} />
        </label>
        <button type="submit" disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition">
          {busy ? 'Checking…' : 'Log in to the Admin Panel'}
        </button>
      </form>
      <form id="admin-setup-form" onSubmit={handleSetup} className={`${passwordSet ? 'hidden ' : ''}space-y-3`}>
        <p className="text-xs font-bold text-emerald-300">First-time setup: create the Super Admin password (username: admin)</p>
        {needsCode && (
          <input type="password" id="admin-setup-code" autoComplete="off" placeholder="Setup code (ADMIN_SETUP_CODE on the server)" value={setup.code} onChange={(e) => setSetup({ ...setup, code: e.target.value })} className={INPUT} />
        )}
        <input type="password" id="admin-setup-new" autoComplete="new-password" placeholder="New password (min 8 characters)" value={setup.next} onChange={(e) => setSetup({ ...setup, next: e.target.value })} className={INPUT} />{' '}
        <input type="password" id="admin-setup-confirm" autoComplete="new-password" placeholder="Repeat password" value={setup.confirm} onChange={(e) => setSetup({ ...setup, confirm: e.target.value })} className={INPUT} />{' '}
        <button type="submit" disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition">Create Password &amp; Enter</button>
      </form>
    </div>
  );
}

// ---------- Shell ----------

function AdminTopBar({ account, sectionLabel }) {
  const isSuper = account.role === 'super';
  return (
    <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-4 sm:p-5 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold">🛡️ Admin Panel</span>
          <span id="admin-role-badge" className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white ${isSuper ? 'bg-emerald-600' : 'bg-sky-600'}`}>{account.roleName}</span>
        </div>
        <h1 className="apna-text-main text-lg sm:text-2xl font-extrabold text-white mt-1.5">{sectionLabel}</h1>
        <p id="admin-signed-in-as" className="apna-text-sub text-xs text-slate-400">Signed in as <strong className="text-slate-200">{account.name}</strong> (@{account.username})</p>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {isSuper && (
          <button onClick={downloadFullBackup} className="bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition">💾 Download backup</button>
        )}
        <button id="admin-logout" onClick={lockAdmin} className="apna-card bg-darkcard hover:border-amber-500 text-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl border border-darkborder transition">🚪 Logout</button>
      </div>
    </div>
  );
}

/** The grouped list of admin sections (desktop sidebar and the phone menu share it). */
function SectionList({ groups, active, badges, idPrefix, onPick }) {
  return groups.map((g) => (
    <div key={g.group} className="mb-3 last:mb-0">
      <p className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{g.group}</p>
      <ul className="space-y-0.5">
        {g.items.map((item) => (
          <li key={item.id}>
            <button
              id={`${idPrefix}${item.id}`}
              onClick={() => {
                switchAdminSubTab(item.id);
                if (onPick) onPick();
              }}
              aria-current={active === item.id ? 'page' : undefined}
              className={`adm-side-link w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] rounded-xl text-left text-[13px] transition ${active === item.id ? 'adm-side-active bg-emerald-600 text-white font-bold' : 'apna-text-main text-slate-300 hover:bg-darkcard font-semibold'}`}
            >
              <span aria-hidden="true" className="w-5 text-center">{item.icon}</span>
              <span className="flex-1 min-w-0">{item.label}</span>
              {badges[item.id] > 0 && (
                <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${active === item.id ? 'bg-white/25 text-white' : 'bg-rose-600 text-white'}`}>{badges[item.id]}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  ));
}

function Sidebar({ groups, active, badges }) {
  return (
    <nav id="admin-sidebar" aria-label="Admin sections" className="hidden lg:block apna-surface bg-darksurface border border-darkborder rounded-2xl p-3 h-fit sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
      <SectionList groups={groups} active={active} badges={badges} idPrefix="adm-tab-" />
    </nav>
  );
}

/** Phones and tablets: a ☰ Menu button that opens the sections in a side menu. */
function MobileNav({ groups, active, current, badges }) {
  const [open, setOpen] = useState(false);
  const waiting = Object.values(badges).reduce((n, v) => n + (Number(v) || 0), 0);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // the page behind stays still
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <div className="lg:hidden mb-4">
      <button
        id="adm-menu-btn"
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="adm-drawer"
        className="apna-surface w-full min-h-[48px] flex items-center gap-3 px-3.5 py-2.5 bg-darksurface border border-darkborder rounded-xl text-left"
      >
        <span aria-hidden="true" className="relative flex flex-col justify-center gap-[5px] w-6 h-6 shrink-0">
          <span className="block h-[2.5px] w-6 rounded bg-emerald-400" />
          <span className="block h-[2.5px] w-6 rounded bg-emerald-400" />
          <span className="block h-[2.5px] w-6 rounded bg-emerald-400" />
          {waiting > 0 && <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">{waiting}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Menu</span>
          <span className="apna-text-main block text-sm font-extrabold text-white">{`${current.icon} ${current.label}`}</span>
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Admin sections">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="adm-drawer-backdrop absolute inset-0 w-full h-full bg-black/60" />
          <nav id="adm-drawer" className="adm-drawer apna-surface absolute inset-y-0 left-0 w-[86%] max-w-[320px] bg-darksurface border-r border-darkborder shadow-2xl flex flex-col">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-darkborder">
              <p className="apna-text-main text-base font-extrabold text-white">Admin sections</p>
              <button id="adm-drawer-close" type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="w-10 h-10 rounded-full bg-darkcard border border-darkborder text-slate-200 text-lg font-bold">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <SectionList groups={groups} active={active} badges={badges} idPrefix="adm-m-tab-" onPick={() => setOpen(false)} />
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}

/** Shown after login until the server has said which role this account has. */
function AccountLoading() {
  return (
    <div id="admin-account-loading" className="apna-surface max-w-md mx-auto bg-darksurface rounded-2xl border border-darkborder shadow-xl p-6 sm:p-8 text-center my-6">
      <div className="text-4xl mb-3">🛡️</div>
      <p className="apna-text-sub text-sm text-slate-400">Loading your admin account…</p>
      <div className="flex justify-center gap-4 mt-4 text-xs font-bold">
        <button type="button" onClick={loadData} className="text-emerald-400 hover:underline">Try again</button>
        <button type="button" onClick={lockAdmin} className="text-slate-400 hover:underline">Logout</button>
      </div>
    </div>
  );
}

function Workspace({ account }) {
  const requested = useStore((s) => s.adminSubTab);
  const badges = useBadges();
  const groups = sectionsFor(account.role);
  const allowed = groups.flatMap((g) => g.items);
  // A section this role may not open (e.g. an old link) falls back to the dashboard.
  const current = allowed.find((i) => i.id === requested) || allowed[0];
  const sub = current.id;
  const hide = (tab) => sub !== tab;
  const isSuper = account.role === 'super';

  return (
    <div id="admin-workspace" data-role={account.role}>
      <AdminTopBar account={account} sectionLabel={`${current.icon} ${current.label}`} />
      <MobileNav groups={groups} active={sub} current={current} badges={badges} />
      <div className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-5 items-start">
        <Sidebar groups={groups} active={sub} badges={badges} />
        <div id="admin-content" className="min-w-0">
          <Dashboard hidden={hide('dashboard')} role={account.role} badges={badges} />
          <NewsPanel hidden={hide('news')} />
          <HighlightsPanel hidden={hide('highlights')} />
          <ListsPanel hidden={hide('newstags')} only={['newsTags']} panelId="admin-panel-newstags" />
          <SecurityPanel hidden={hide('security')} />
          {/* Super Admin sections are not even built for a News Admin. */}
          {isSuper && (
            <>
              <PendingServicesPanel hidden={hide('approvals')} />
              <PendingJobsPanel hidden={hide('pending-jobs')} />
              <WelfarePanel hidden={hide('welfare')} />
              <MarketAdminPanel hidden={hide('market')} />
              <ContributorsPanel hidden={hide('contributors')} />
              <TestimonialsPanel hidden={hide('testimonials')} />
              <EmergencyPanel hidden={hide('emergency')} />
              <LiveListingsPanel hidden={hide('live')} />
              <CategoriesPanel hidden={hide('categories')} />
              <HomeCategoriesPanel hidden={hide('homecategories')} />
              <SubCategoriesPanel hidden={hide('subcategories')} />
              <CentresPanel hidden={hide('centres')} />
              <SiteContentPanel hidden={hide('sitecontent')} />
              <CitiesPanel hidden={hide('cities')} />
              <CityGuidePanel hidden={hide('cityguide')} />
              <ListsPanel hidden={hide('lists')} only={['centreCategories', 'forumCategories', 'quickSearches']} />
              <ControlsPanel hidden={hide('controls')} />
              <AdsPanel hidden={hide('ads')} />
              <InquiriesPanel hidden={hide('inquiries')} />
              <ReviewsPanel hidden={hide('reviews')} />
              <SuggestionsPanel hidden={hide('suggestions')} />
              <UsersPanel hidden={hide('users')} />
              <AdminAccountsPanel hidden={hide('accounts')} />
              <AnalyticsPanel hidden={hide('analytics')} />
              <ActivityPanel hidden={hide('activity')} />
              <div className={hide('backup') ? 'hidden' : 'space-y-4'}>
                <AutoBackupsSection hidden={hide('backup')} />
                <BackupPanel hidden={hide('backup')} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminView({ hidden }) {
  const unlocked = useStore((s) => s.isAdminUnlocked);
  const account = useStore((s) => s.adminAccount);
  return (
    <div id="view-admin" className={`${hidden ? 'hidden ' : ''}fade-in min-h-screen`}>
      <AdminHeader />
      <section className="max-w-[90rem] mx-auto px-3.5 sm:px-6 lg:px-8 py-6">
        {!unlocked && <LockScreen />}
        {unlocked && (account ? <Workspace account={account} /> : <AccountLoading />)}
      </section>
    </div>
  );
}

/** The admin panel's own slim header: logo + name, theme switch and a link back to the site. */
function AdminHeader() {
  const content = useStore((s) => s.siteContent);
  const theme = useStore((s) => s.theme);
  return (
    <header id="admin-header" className="apna-surface bg-darksurface border-b border-darkborder">
      <div className="max-w-[90rem] mx-auto px-3.5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={content.logo || DEFAULT_LOGO} alt="" className="w-9 h-9 object-contain shrink-0" />
          <div className="min-w-0">
            <p className="apna-text-main text-sm sm:text-base font-extrabold text-white truncate">{content.siteName}</p>
            <p className="apna-text-muted text-[11px] font-bold uppercase tracking-wider text-slate-400">Admin Panel</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={toggleTheme} id="admin-theme-toggle" className="apna-card bg-darkcard hover:bg-slate-700 text-slate-200 border border-darkborder text-xs font-bold px-3 py-2 min-h-[36px] rounded-lg transition">
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
          <button type="button" onClick={() => switchTab('home')} id="admin-header-website" className="apna-card bg-darkcard hover:border-emerald-500 text-slate-200 border border-darkborder text-xs font-bold px-3 py-2 min-h-[36px] rounded-lg transition whitespace-nowrap">
            🌐 <span className="hidden sm:inline">View website</span>
          </button>
        </div>
      </div>
    </header>
  );
}
