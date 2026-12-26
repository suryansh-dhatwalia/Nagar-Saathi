import { switchAdminSubTab } from '../../store/actions/ui';
import { useStore } from '../../store/store';

/** The admin panel's first page: what needs attention, key numbers, and quick links. */

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never');

function Tile({ id, label, value, tone, onClick, hint }) {
  const tones = {
    alert: 'border-rose-500/40 text-rose-300',
    warn: 'border-amber-500/40 text-amber-300',
    ok: 'border-emerald-500/30 text-emerald-300',
    info: 'border-sky-500/30 text-sky-300',
  };
  return (
    <button id={id} type="button" onClick={onClick} className={`apna-card text-left bg-darkcard border rounded-2xl p-4 hover:-translate-y-0.5 transition ${tones[tone] || tones.info}`}>
      <p className="apna-text-sub text-[11px] font-bold text-slate-400">{label}</p>
      <p className="text-2xl font-extrabold mt-0.5">{value}</p>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </button>
  );
}

function QuickLink({ section, children }) {
  return (
    <button type="button" onClick={() => switchAdminSubTab(section)} className="apna-card bg-darkcard border border-darkborder hover:border-emerald-500 rounded-xl px-3.5 py-3 text-left text-xs font-bold text-slate-200 transition">
      {children}
    </button>
  );
}

export function Dashboard({ hidden, role, badges }) {
  const s = useStore();
  if (hidden) return null;
  const isSuper = role === 'super';
  const news = s.newsItems;
  const drafts = news.filter((n) => n.published === false).length;
  const liveHeadlines = s.highlights.filter((h) => h.active !== false).length;
  const waiting = isSuper
    ? [
        ['dash-pending-services', 'Services to approve', badges.approvals, 'approvals'],
        ['dash-pending-jobs', 'Job seekers to approve', badges['pending-jobs'], 'pending-jobs'],
        ['dash-pending-market', 'Used items to approve', badges.market, 'market'],
        ['dash-pending-welfare', 'Blood / help requests', badges.welfare, 'welfare'],
        ['dash-unread-suggestions', 'Unread suggestions', badges.suggestions, 'suggestions'],
        ['dash-inquiries', 'Ad inquiries', s.inquiries.length, 'inquiries'],
      ]
    : [];
  const totalWaiting = waiting.reduce((sum, [, , n]) => sum + n, 0);

  return (
    <div id="admin-panel-dashboard" className="space-y-5">
      {isSuper && (
        <section>
          <h2 className="apna-text-main text-sm font-extrabold text-white mb-2">{totalWaiting ? `⏳ Needs your attention (${totalWaiting})` : '✅ Nothing is waiting for approval'}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {waiting.map(([id, label, value, section]) => (
              <Tile key={id} id={id} label={label} value={value} tone={value ? 'alert' : 'ok'} onClick={() => switchAdminSubTab(section)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="apna-text-main text-sm font-extrabold text-white mb-2">📊 On the website now</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Tile id="dash-news" label="Published news" value={news.length - drafts} hint={drafts ? `${drafts} draft(s)` : ''} tone="info" onClick={() => switchAdminSubTab('news')} />
          <Tile id="dash-headlines" label="Homepage headlines" value={liveHeadlines} tone="info" onClick={() => switchAdminSubTab('highlights')} />
          {isSuper && (
            <>
              <Tile id="dash-live" label="Live services" value={s.listings.filter((l) => l.status === 'approved').length} tone="ok" onClick={() => switchAdminSubTab('live')} />
              <Tile id="dash-donors" label="Blood donors listed" value={s.welfareSubmissions.filter((w) => w.type === 'donate_blood' && w.active !== false && w.approved !== false).length} tone="ok" onClick={() => switchAdminSubTab('welfare')} />
              <Tile id="dash-jobs" label="Live job seekers" value={s.jobSeekers.filter((j) => j.status === 'approved').length} tone="ok" onClick={() => switchAdminSubTab('pending-jobs')} />
              <Tile id="dash-ads" label="Ad posters" value={s.ads.length} tone="info" onClick={() => switchAdminSubTab('ads')} />
            </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5">
          <h2 className="apna-text-main text-sm font-extrabold text-white mb-3">⚡ Quick actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <QuickLink section="news">📰 Add or edit news</QuickLink>
            <QuickLink section="highlights">📢 Homepage headlines</QuickLink>
            <QuickLink section="newstags">🏷️ News tags</QuickLink>
            {isSuper ? (
              <>
                <QuickLink section="sitecontent">🎨 Logo, contacts & footer</QuickLink>
                <QuickLink section="subcategories">🧩 Sub-categories</QuickLink>
                <QuickLink section="cityguide">🗺️ City Guide</QuickLink>
                <QuickLink section="accounts">🛡️ Admin accounts</QuickLink>
                <QuickLink section="backup">💾 Backups</QuickLink>
              </>
            ) : (
              <QuickLink section="security">🔐 Change my password</QuickLink>
            )}
          </div>
        </section>

        {isSuper ? (
          <section className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="apna-text-main text-sm font-extrabold text-white">📜 Latest activity</h2>
              <button type="button" onClick={() => switchAdminSubTab('activity')} className="text-xs font-bold text-emerald-400 hover:underline">See all</button>
            </div>
            <ul id="dash-activity" className="space-y-2">
              {s.adminLog.slice(0, 7).map((r, i) => (
                <li key={`${r.t}-${i}`} className="text-xs flex flex-wrap gap-x-2 border-b border-darkborder pb-1.5">
                  <span className="text-slate-500 w-28 shrink-0">{when(r.t)}</span>
                  <span className="font-bold text-slate-200">{r.a}</span>
                  {r.u && <span className="text-sky-300">@{r.u}</span>}
                  <span className="text-slate-400 min-w-0 break-words">{r.d}</span>
                </li>
              ))}
              {s.adminLog.length === 0 && <li className="text-xs text-slate-400">No activity yet.</li>}
            </ul>
            <p id="dash-backup-status" className="text-[11px] text-slate-400 mt-3">
              💾 Last automatic backup: <strong className="text-slate-200">{when(s.lastAutoBackupAt)}</strong> • Last download: <strong className="text-slate-200">{when(s.lastBackupAt)}</strong>
            </p>
          </section>
        ) : (
          <section className="apna-surface bg-darksurface border border-sky-500/30 rounded-2xl p-4 sm:p-5">
            <h2 className="apna-text-main text-sm font-extrabold text-white mb-2">📰 Your role: News Admin</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              You can add, edit, publish and unpublish news (drafts stay hidden until you publish), manage the scrolling headlines on the home page, and edit the news tags. Other parts of the admin panel are managed by the Super Admin.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
