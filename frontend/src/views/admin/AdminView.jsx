import { useState } from 'react';
import { createAdminPassword, lockAdmin, unlockAdmin } from '../../store/actions/auth';
import { downloadFullBackup } from '../../store/actions/backup';
import { switchAdminSubTab } from '../../store/actions/ui';
import { useStore } from '../../store/store';
import { AdsPanel } from './AdsPanel';
import { CentresPanel, ContributorsPanel, EmergencyPanel, InquiriesPanel, LiveListingsPanel, NewsPanel } from './ContentPanels';
import { AnalyticsPanel, BackupPanel, CategoriesPanel } from './DataPanels';
import { PendingJobsPanel, PendingServicesPanel, WelfarePanel } from './ReviewPanels';
import { ControlsPanel, HighlightsPanel, ReviewsPanel, SuggestionsPanel, TestimonialsPanel } from './SitePanels';
import { ActivityPanel, MarketAdminPanel, SecurityPanel } from './SystemPanels';

const TAB_ACTIVE = 'adm-subtab shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white';
const TAB_IDLE = 'adm-subtab apna-card shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold bg-darkcard border border-darkborder text-slate-300';

function LockScreen() {
  const { adminPasswordSet: passwordSet, adminSetupAllowed: setupAllowed, adminSetupNeedsCode: needsCode } = useStore((s) => s.serverMeta);
  const dataStatus = useStore((s) => s.dataStatus);
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState({ next: '', confirm: '', code: '' });
  const [busy, setBusy] = useState(false);

  const handleUnlock = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    if (await unlockAdmin(password)) setPassword('');
    setBusy(false);
  };
  const handleSetup = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    if (await createAdminPassword(setup.next, setup.confirm, setup.code)) setSetup({ next: '', confirm: '', code: '' });
    setBusy(false);
  };

  if (dataStatus !== 'ready') {
    return (
      <div id="admin-lock-screen" className="apna-surface max-w-md mx-auto bg-darksurface rounded-2xl border border-darkborder shadow-xl p-6 sm:p-8 text-center my-6">
        <div className="text-4xl mb-3">🛡️</div>
        <p className="apna-text-sub text-sm text-slate-400">{dataStatus === 'loading' ? 'Connecting to the server…' : '⚠️ The server cannot be reached. Please check your connection and refresh the page.'}</p>
      </div>
    );
  }
  if (!passwordSet && !setupAllowed) {
    return (
      <div id="admin-lock-screen" className="apna-surface max-w-md mx-auto bg-darksurface rounded-2xl border border-darkborder shadow-xl p-6 sm:p-8 text-center my-6">
        <div className="text-4xl mb-3">🛡️</div>
        <h2 className="apna-text-main text-xl font-extrabold text-white">Admin account not created yet</h2>
        <p className="apna-text-sub text-sm text-slate-400 mt-2">For security, the first admin password is created on the server. Run <code className="text-emerald-300">npm run create-admin</code> in the backend folder, then refresh this page.</p>
      </div>
    );
  }

  return (
    <div id="admin-lock-screen" className="apna-surface max-w-md mx-auto bg-darksurface rounded-2xl border border-darkborder shadow-xl p-6 sm:p-8 text-center my-6">
      <div className="text-4xl mb-3">🛡️</div>
      <h2 className="apna-text-main text-xl sm:text-2xl font-extrabold text-white">Admin Backend Access</h2>
      <p id="admin-lock-hint" className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-1 mb-5">
        {passwordSet ? 'Enter the admin password to manage NagarSaathi.' : 'No admin password has been created yet. Create one to secure the admin area.'}
      </p>
      <form id="admin-login-form" onSubmit={handleUnlock} className={`${passwordSet ? '' : 'hidden '}space-y-3`}>
        <input type="password" id="admin-pin-input" maxLength="40" placeholder="Admin password" value={password} onChange={(e) => setPassword(e.target.value)} className="apna-input w-full px-4 py-3 text-center tracking-widest font-extrabold bg-darkcard border border-darkborder rounded-xl text-base text-white focus:outline-none focus:border-emerald-500" />{' '}
        <button type="submit" disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition">
          {busy ? 'Checking…' : 'Unlock Admin Dashboard'}
        </button>
      </form>
      <form id="admin-setup-form" onSubmit={handleSetup} className={`${passwordSet ? 'hidden ' : ''}space-y-3`}>
        <p className="text-xs font-bold text-emerald-300">First-time setup: create your admin password</p>
        {needsCode && (
          <input type="password" id="admin-setup-code" autoComplete="off" placeholder="Setup code (ADMIN_SETUP_CODE on the server)" value={setup.code} onChange={(e) => setSetup({ ...setup, code: e.target.value })} className="apna-input w-full px-4 py-3 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />
        )}
        <input type="password" id="admin-setup-new" autoComplete="new-password" placeholder="New password (min 8 characters)" value={setup.next} onChange={(e) => setSetup({ ...setup, next: e.target.value })} className="apna-input w-full px-4 py-3 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />{' '}
        <input type="password" id="admin-setup-confirm" autoComplete="new-password" placeholder="Repeat password" value={setup.confirm} onChange={(e) => setSetup({ ...setup, confirm: e.target.value })} className="apna-input w-full px-4 py-3 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />{' '}
        <button type="submit" disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition">Create Password &amp; Enter</button>
      </form>
    </div>
  );
}

function Stat({ id, label, value, color }) {
  return (
    <div className="apna-subbox bg-darkcard border border-darkborder rounded-xl p-3">
      <p className="apna-text-muted text-[11px] text-slate-400">{label}</p>
      <p id={id} className={`text-xl font-extrabold ${color} mt-0.5`}>{value}</p>
    </div>
  );
}

function showAdRates() {
  switchAdminSubTab('ads');
  setTimeout(() => {
    document.getElementById('admin-ad-rate-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 120);
}

function WorkspaceHeader() {
  const s = useStore();
  const pendingServices = s.listings.filter((l) => l.status === 'pending').length;
  const pendingJobs = s.jobSeekers.filter((j) => j.status === 'pending').length;
  const live = s.listings.filter((l) => l.status === 'approved').length + s.jobSeekers.filter((j) => j.status === 'approved').length;

  return (
    <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5 sm:p-7 mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-0.5 rounded-full text-[11px] font-bold">
            🔓 Admin Control Center Unlocked
          </span>
          <h1 className="apna-text-main text-xl sm:text-2xl font-extrabold text-white mt-2">NagarSaathi Backend & Verification</h1>
          <p className="apna-text-sub text-xs sm:text-sm text-slate-400 mt-0.5">Verify Service Providers & Job Seekers, upload Ad Posters, update Helplines, Service Centres & News.</p>
        </div>
        <div className="flex flex-wrap gap-2 self-start md:self-auto shrink-0">
          <button onClick={lockAdmin} className="apna-card bg-darkcard hover:border-amber-500 text-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl border border-darkborder transition">
            🚪 Logout
          </button>{' '}
          <button onClick={downloadFullBackup} className="apna-card bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-sky-500 transition">
            💾 Backup Data
          </button>{' '}
          <button onClick={() => switchAdminSubTab('security')} className="apna-card bg-darkcard hover:border-emerald-500 text-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl border border-darkborder transition">
            🔐 Change Password
          </button>{' '}
          <button onClick={showAdRates} className="apna-card bg-darkcard hover:border-amber-500 text-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl border border-darkborder transition">
            💰 Ad Rates
          </button>
        </div>
      </div>
      {/* Admin KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-darkborder">
        <Stat id="stat-pending-services" label="Pending Services" value={pendingServices} color="text-amber-400" />
        <Stat id="stat-pending-jobs" label="Pending Job Seekers" value={pendingJobs} color="text-rose-400" />
        <Stat id="stat-live" label="Live Profiles & Jobs" value={live} color="text-emerald-400" />
        <Stat id="stat-centres" label="Auth. Centres" value={s.serviceCentres.length} color="text-cyan-400" />
        <Stat id="stat-news" label="Published News" value={s.newsItems.length} color="text-sky-400" />
        <Stat id="stat-ads" label="Active Ad Posters" value={s.ads.length} color="text-purple-400" />
      </div>
    </div>
  );
}

function TabBar({ active }) {
  const s = useStore();
  const pendingServices = s.listings.filter((l) => l.status === 'pending').length;
  const pendingJobs = s.jobSeekers.filter((j) => j.status === 'pending').length;
  const pendingMarket = s.market.filter((x) => x.status === 'pending').length;

  const tabs = [
    ['approvals', <>Pending Services (<span id="adm-pending-count">{pendingServices}</span>)</>],
    ['pending-jobs', <>Pending Job Seekers (<span id="adm-pending-jobs-count">{pendingJobs}</span>)</>],
    ['ads', '🖼️ Ad Posters & Pricing'],
    ['welfare', <>🩸 Blood & Needy Forms (<span id="adm-welfare-count">{s.welfareSubmissions.length}</span>)</>],
    ['emergency', '🚨 Emergency Numbers'],
    ['centres', '🏢 Service Centres'],
    ['news', '📰 Manage News'],
    ['live', '✅ Live Listings'],
    ['inquiries', '📩 Ad Inquiries'],
    ['contributors', <>🤝 Contributors (<span id="adm-contrib-count">{s.contributors.length}</span>)</>],
    ['controls', '⚙️ Site Controls'],
    ['reviews', '⭐ Site Reviews'],
    ['suggestions', '💡 Suggestions'],
    ['testimonials', '🎬 Testimonials'],
    ['highlights', '📢 Highlights Scroll'],
    [
      'market',
      <>
        🛍️ Used Items <span id="adm-market-badge" className={`${pendingMarket ? '' : 'hidden '}ml-1 bg-rose-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full`}>{pendingMarket || ''}</span>
      </>,
    ],
    ['security', '🔐 Password'],
    ['activity', '📜 Activity Log'],
    ['backup', '💾 Data Backup'],
    ['categories', '🏷️ Categories'],
    ['analytics', '📊 Analytics'],
  ];

  // Plain-text names for the phone dropdown (counts included).
  const counts = { approvals: pendingServices, 'pending-jobs': pendingJobs, welfare: s.welfareSubmissions.length, contributors: s.contributors.length, market: pendingMarket };
  const textOf = (label) => (typeof label === 'string' ? label : null);
  const NAMES = {
    approvals: 'Pending Services', 'pending-jobs': 'Pending Job Seekers', welfare: '🩸 Blood & Needy Forms', contributors: '🤝 Contributors', market: '🛍️ Used Items',
  };

  return (
    <div className="pb-2 mb-6">
      {/* Phones: one dropdown instead of 21 wrapped buttons */}
      <label className="sm:hidden block">
        <span className="apna-text-sub block text-xs font-bold text-slate-400 mb-1.5">Admin section</span>
        <select
          id="adm-tab-select"
          value={active}
          onChange={(e) => switchAdminSubTab(e.target.value)}
          className="apna-input w-full min-h-[44px] px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm font-bold text-white"
        >
          {tabs.map(([tab, label]) => (
            <option key={tab} value={tab}>
              {textOf(label) || NAMES[tab] + (counts[tab] ? ` (${counts[tab]})` : '')}
            </option>
          ))}
        </select>
      </label>
      <div className="hidden sm:flex flex-wrap items-center gap-2">
        {tabs.map(([tab, label]) => (
          <button key={tab} onClick={() => switchAdminSubTab(tab)} id={`adm-tab-${tab}`} className={active === tab ? TAB_ACTIVE : TAB_IDLE}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Workspace() {
  const sub = useStore((s) => s.adminSubTab);
  const hide = (tab) => sub !== tab;
  return (
    <div id="admin-workspace">
      <WorkspaceHeader />
      {/* Admin Navigation Tabs */}
      <TabBar active={sub} />
      <ControlsPanel hidden={hide('controls')} />
      <ReviewsPanel hidden={hide('reviews')} />
      <SuggestionsPanel hidden={hide('suggestions')} />
      <TestimonialsPanel hidden={hide('testimonials')} />
      <HighlightsPanel hidden={hide('highlights')} />
      <MarketAdminPanel hidden={hide('market')} />
      <SecurityPanel hidden={hide('security')} />
      <ActivityPanel hidden={hide('activity')} />
      <BackupPanel hidden={hide('backup')} />
      <CategoriesPanel hidden={hide('categories')} />
      <PendingServicesPanel hidden={hide('approvals')} />
      <PendingJobsPanel hidden={hide('pending-jobs')} />
      <AdsPanel hidden={hide('ads')} />
      <WelfarePanel hidden={hide('welfare')} />
      <EmergencyPanel hidden={hide('emergency')} />
      <CentresPanel hidden={hide('centres')} />
      <NewsPanel hidden={hide('news')} />
      <LiveListingsPanel hidden={hide('live')} />
      <InquiriesPanel hidden={hide('inquiries')} />
      <ContributorsPanel hidden={hide('contributors')} />
      <AnalyticsPanel hidden={hide('analytics')} />
    </div>
  );
}

export default function AdminView({ hidden }) {
  const unlocked = useStore((s) => s.isAdminUnlocked);
  return (
    <section id="view-admin" className={`${hidden ? 'hidden ' : ''}fade-in max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7`}>
      {/* Admin Security Gate */}
      {!unlocked && <LockScreen />}
      {/* Unlocked Admin Workspace — only rendered after unlocking */}
      {unlocked && <Workspace />}
    </section>
  );
}
