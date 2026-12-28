import { useEffect, useRef, useState } from 'react';
import { fetchAnalytics, summarizeAnalytics } from '../../lib/analytics';
import { saveMistriContact } from '../../store/actions/adminContent';
import { switchAdminSubTab } from '../../store/actions/ui';
import {
  backupAnalyticsJson,
  downloadEverything,
  downloadFullBackup,
  mediaStats,
  exportAnalyticsCsv,
  hasBrowserData,
  lastBackupTime,
  resetAnalytics,
  restoreAnalyticsJson,
  restoreFullBackup,
  uploadBrowserData,
} from '../../store/actions/backup';
import { handleRemoteError } from '../../store/actions/sync';
import { addCategory, deletedDefaultCategories, renameCategory, requestDeleteCategory, restoreCategory } from '../../store/actions/categories';
import { useStore } from '../../store/store';

/** Hidden file input + the button that opens it; the input is cleared after each pick. */
function FilePickerButton({ id, className, label, onFile }) {
  const inputRef = useRef(null);
  const handleChange = (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) onFile(file);
  };
  return (
    <>
      <button onClick={() => inputRef.current?.click()} className={className}>{label}</button>{' '}
      <input ref={inputRef} id={id} type="file" accept="application/json,.json" className="hidden" onChange={handleChange} />
    </>
  );
}

// ---------- Backup ----------

const sizeText = (bytes) => (bytes >= 1024 * 1024 * 1024 ? (bytes / 1024 / 1024 / 1024).toFixed(1) + ' GB' : bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB');

/** Download everything (data + photos + videos) as one ZIP, to keep on your own computer or drive. */
function EverythingCard() {
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    mediaStats().then((s) => live && setStats(s), () => live && setStats(false));
    return () => {
      live = false;
    };
  }, []);
  const total = stats ? stats.photoBytes + stats.videoBytes : 0;
  const start = async () => {
    setBusy(true);
    await downloadEverything();
    setTimeout(() => setBusy(false), 3000);
  };
  return (
    <div id="backup-everything-card" className="apna-surface bg-darksurface border border-emerald-500/40 rounded-2xl p-4 sm:p-5">
      <h3 className="apna-text-main text-base font-extrabold text-white">📦 Download everything: data, photos and videos</h3>
      <p className="apna-text-sub text-xs text-slate-400 mt-1">One ZIP file with the full data backup, every photo (listings, used items, adverts, news, logo) and every business video, all stored on your Lightsail server. Save it on your computer or an external drive to keep a complete copy on one device.</p>
      <div className="grid grid-cols-3 gap-2 mt-3" id="backup-media-stats">
        <div className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">Photos</p><p className="text-lg font-extrabold text-white">{stats ? stats.photos : '…'}</p></div>
        <div className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">Videos</p><p className="text-lg font-extrabold text-white">{stats ? stats.videos : '…'}</p></div>
        <div className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">Size</p><p className="text-lg font-extrabold text-white">{stats ? sizeText(total) : '…'}</p></div>
      </div>
      <button id="backup-everything" onClick={start} disabled={busy} className="mt-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-extrabold px-4 py-2.5 rounded-xl">
        {busy ? 'Starting download…' : '⬇ Download everything (ZIP)'}
      </button>
      <p className="text-[11px] text-slate-400 mt-2">The download link works for 10 minutes. Large sites can take a while: keep the tab open until your browser says the download is finished.</p>
    </div>
  );
}

export function BackupPanel({ hidden }) {
  const listings = useStore((s) => s.listings);
  const jobSeekers = useStore((s) => s.jobSeekers);
  const welfare = useStore((s) => s.welfareSubmissions);
  const market = useStore((s) => s.market);
  useStore((s) => s.lastBackupAt);
  const cards = [
    ['Services', listings.length],
    ['Job Seekers', jobSeekers.length],
    ['Blood / Help Forms', welfare.length],
    ['Used Items', market.length],
  ];
  const last = lastBackupTime();
  const browserData = !hidden && hasBrowserData();

  return (
    <div id="admin-panel-backup" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      {!hidden && <EverythingCard />}
      <div className="apna-surface bg-darksurface border border-sky-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">💾 Data Backup &amp; Restore</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Download one file with everything in the database: services, job seekers, blood donors, help requests, news, ads, centres, contributors, reviews, categories, the activity log and analytics. Keep it somewhere safe (Google Drive / WhatsApp to yourself).</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3" id="backup-stats">
          {cards.map(([label, value]) => (
            <div key={label} className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">{label}</p><p className="text-lg font-extrabold text-white">{value}</p></div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button onClick={downloadFullBackup} className="bg-sky-600 hover:bg-sky-500 text-white text-sm font-extrabold px-4 py-2.5 rounded-xl">⬇ Download Full Backup</button>{' '}
          <FilePickerButton id="backup-restore-file" label="↥ Restore From File" onFile={restoreFullBackup} className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold px-4 py-2.5 rounded-xl" />
        </div>
        <p id="backup-last" className="text-xs text-slate-400 mt-3">{last ? 'Last backup downloaded: ' + new Date(last).toLocaleString('en-IN') : '⚠️ No backup has been downloaded yet.'}</p>
        <p className="text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs leading-relaxed mt-3"><strong>Important:</strong> all data is saved on the server for every visitor. The server also keeps automatic daily backups, and Lightsail snapshots copy the whole server (data, photos and videos). Restoring a file <strong>replaces the live website data</strong> with the file's data, so download a fresh backup before you restore.</p>
        {browserData && (
          <div className="mt-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3">
            <p className="text-xs text-indigo-200 leading-relaxed"><strong>Old data found in this browser.</strong> This browser still holds data saved before the website had a server. Copy it to the server once so everyone can see it.</p>
            <button onClick={uploadBrowserData} className="mt-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold px-3 py-2 rounded-lg">⇪ Copy this browser's data to the server</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Categories, garment checkboxes & Mistrikhoj contact ----------

function CategoryRow({ category, count }) {
  const [emoji, setEmoji] = useState(category.emoji);
  const [name, setName] = useState(category.name);
  return (
    <div className="flex flex-wrap items-center gap-2 bg-darkcard border border-darkborder rounded-xl p-2.5">
      <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} className="apna-input w-14 px-2 py-1.5 bg-darksurface border border-darkborder rounded-lg text-sm text-center text-white" />
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className="apna-input flex-1 min-w-[150px] px-3 py-1.5 bg-darksurface border border-darkborder rounded-lg text-sm text-white" />
      <span className="text-[11px] text-slate-400 shrink-0">{count} listings</span>
      <button onClick={() => renameCategory(category.key, name, emoji)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg">Save</button>
      <button onClick={() => requestDeleteCategory(category.key)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold px-2.5 py-1.5 rounded-lg">🗑 Delete</button>
      {category.name !== category.key && (
        <button onClick={() => renameCategory(category.key, category.key, emoji)} title={'Restore original name: ' + category.key} className="bg-darksurface border border-darkborder text-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-lg">↺ Original</button>
      )}
    </div>
  );
}

function MistriContactForm() {
  const saved = useStore((s) => s.mistriContact) || {};
  const [phone, setPhone] = useState(saved.phone || '');
  const [email, setEmail] = useState(saved.email || '');
  return (
    <div className="flex flex-wrap gap-2">
      <input id="admin-mistri-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" className="rounded-lg px-3 py-2 bg-darkcard border border-darkborder text-sm text-white apna-input" />
      <input id="admin-mistri-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email ID" className="rounded-lg px-3 py-2 bg-darkcard border border-darkborder text-sm text-white apna-input" />
      <button onClick={() => saveMistriContact(phone, email)} className="bg-emerald-600 text-white text-xs font-extrabold px-4 py-2 rounded-lg">Save contact</button>
    </div>
  );
}

export function CategoriesPanel({ hidden }) {
  const categories = useStore((s) => s.categories);
  const listings = useStore((s) => s.listings);
  const dataVersion = useStore((s) => s.dataVersion);
  const [newCat, setNewCat] = useState({ emoji: '', name: '' });
  const deleted = deletedDefaultCategories();

  const addCat = () => {
    if (addCategory(newCat.name, newCat.emoji)) setNewCat({ emoji: '', name: '' });
  };

  return (
    <div id="admin-panel-categories" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">🏷️ Rename Categories</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Change a category's name or emoji. All existing listings move to the new name automatically, and special forms (Doctors, Schools, Temples, etc.) keep working.</p>
        <div id="admin-cat-list" className="mt-3 space-y-2">
          {categories.map((c) => (
            <CategoryRow key={`${c.key}|${c.name}|${c.emoji}`} category={c} count={listings.filter((l) => l.category === c.name).length} />
          ))}
        </div>
        <p className="mt-5 text-xs text-slate-300 bg-violet-500/10 border border-violet-500/30 rounded-xl p-3">
          🧩 Sub-categories (Doctor specializations, Readymade Garments item types, and any other category) are managed in{' '}
          <button type="button" onClick={() => switchAdminSubTab('subcategories')} className="font-extrabold text-violet-300 underline">Sub-categories</button>.
        </p>
        <div className="mt-5 space-y-2">
          <h3 className="apna-text-main text-sm font-extrabold text-white">📞 Mistrikhoj contact us</h3>
          <MistriContactForm key={dataVersion} />
        </div>
        <div id="admin-cat-deleted" className="mt-4">
          {deleted.length > 0 && (
            <>
              <p className="text-xs font-bold text-slate-400 mb-1.5">Deleted categories (tap to restore)</p>
              <div className="flex flex-wrap gap-2">
                {deleted.map((g) => (
                  <button key={g.key} onClick={() => restoreCategory(g.key)} className="bg-darkcard border border-darkborder hover:border-emerald-500 text-slate-300 text-xs font-bold px-3 py-1.5 rounded-xl">↺ {g.emoji + ' ' + g.name}</button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="apna-surface bg-darksurface border border-emerald-500/30 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-sm font-extrabold text-white">➕ Add a New Category</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          <input id="admin-cat-new-emoji" value={newCat.emoji} onChange={(e) => setNewCat({ ...newCat, emoji: e.target.value })} maxLength="4" placeholder="🙂" className="apna-input w-16 px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-center text-white" />{' '}
          <input id="admin-cat-new-name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} maxLength="40" placeholder="Category name" className="apna-input flex-1 min-w-[160px] px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white" />{' '}
          <button onClick={addCat} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2 rounded-xl">Add Category</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Analytics ----------

function PortalCounts() {
  const s = useStore();
  const approved = s.listings.filter((l) => l.status === 'approved');
  const jsApproved = s.jobSeekers.filter((j) => j.status === 'approved');
  const byType = (type) => s.welfareSubmissions.filter((w) => w.type === type);
  const helpRequests = byType('need_help');
  const cards = [
    ['Live Services', approved.length, 'text-emerald-400'],
    ['Pending Services', s.listings.filter((l) => l.status === 'pending').length, 'text-amber-400'],
    ['Job Seekers (live)', jsApproved.length, 'text-cyan-400'],
    ['Job Seekers Available Now', jsApproved.filter((j) => !j.doingJobNow).length, 'text-sky-400'],
    ['Pending Job Seekers', s.jobSeekers.filter((j) => j.status === 'pending').length, 'text-amber-400'],
    ['Blood Donors', byType('donate_blood').length, 'text-rose-400'],
    ['Blood Requests', byType('need_blood').length, 'text-rose-300'],
    ['Help Requests', helpRequests.length + ' (' + helpRequests.filter((h) => h.approved).length + ' approved)', 'text-emerald-300'],
    ['News Items', s.newsItems.length, 'text-purple-400'],
    ['Ad Posters', s.ads.length, 'text-pink-400'],
    ['Service Centres', s.serviceCentres.length, 'text-teal-400'],
    ['Emergency Contacts', s.emergencyContacts.length, 'text-orange-400'],
    ['Contributors', s.contributors.length, 'text-indigo-400'],
    ['Community Posts', s.communityPosts.length, 'text-blue-400'],
    ['Inquiries', s.inquiries.length, 'text-slate-300'],
    ['Categories', s.categories.length, 'text-lime-400'],
    ['Live Highlights', s.highlights.filter((h) => h.active !== false).length, 'text-amber-300'],
    ['Site Reviews', s.siteReviews.length, 'text-yellow-300'],
    ['Unread Suggestions', s.suggestions.filter((x) => !x.read).length, 'text-sky-300'],
    ['Testimonials', s.testimonials.length, 'text-purple-300'],
  ];
  const byCat = {};
  approved.forEach((l) => {
    byCat[l.category] = (byCat[l.category] || 0) + 1;
  });
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 1;
  const emptyCats = s.categories.filter((c) => !byCat[c.name]).length;

  return (
    <div id="analytics-counts">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map(([label, value, color]) => (
          <div key={label} className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">{label}</p><p className={`text-xl font-extrabold ${color}`}>{value}</p></div>
        ))}
      </div>
      <div className="apna-card bg-darkcard border border-darkborder rounded-xl p-4 mt-3">
        <h4 className="text-white text-sm font-bold mb-3">Live Services by Category <span className="text-slate-400 font-normal text-xs">({emptyCats} categories have no listing yet)</span></h4>
        {rows.length ? (
          rows.map(([cat, n]) => (
            <div key={cat} className="flex items-center gap-2 mb-1.5 text-xs">
              <span className="w-40 shrink-0 text-slate-300 truncate">{cat}</span>
              <div className="flex-1 bg-darksurface rounded-full h-2 overflow-hidden"><div className="bg-emerald-500 h-2" style={{ width: `${Math.max(4, Math.round((n / max) * 100))}%` }}></div></div>
              <span className="w-6 text-right font-bold text-white">{n}</span>
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400">No live services yet.</p>
        )}
      </div>
    </div>
  );
}

function Bars({ data, empty }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="text-slate-500 text-xs">{empty}</p>;
  return rows.map(([name, count]) => (
    <div key={name}>
      <div className="flex justify-between gap-3 text-xs mb-1"><span className="text-slate-300 truncate">{name}</span><strong className="text-white">{count}</strong></div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.max(3, (count / max) * 100)}%` }}></div></div>
    </div>
  ));
}

function AnalyticsDashboard() {
  const { kpis, pages, categories, searches, recent } = summarizeAnalytics();
  const searchRows = Object.entries(searches).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return (
    <>
      <div><h4 className="text-white text-sm font-extrabold mb-2">📦 Portal Counts</h4><PortalCounts /></div>
      <h4 className="text-white text-sm font-extrabold -mb-2">👁️ Website Visits</h4>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3" id="analytics-kpis">
        {kpis.map(([label, value, color]) => (
          <div key={label} className="bg-darkcard border border-darkborder rounded-xl p-3"><p className="text-slate-400 text-[11px]">{label}</p><p className={`${color} text-2xl font-extrabold mt-1`}>{value}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="apna-card bg-darkcard border border-darkborder rounded-xl p-4"><h4 className="text-white text-sm font-bold mb-3">Top Pages</h4><div id="analytics-pages" className="space-y-3"><Bars data={pages} empty="No page views recorded yet." /></div></div>
        <div className="apna-card bg-darkcard border border-darkborder rounded-xl p-4"><h4 className="text-white text-sm font-bold mb-3">Popular Categories</h4><div id="analytics-categories" className="space-y-3"><Bars data={categories} empty="No category selections recorded yet." /></div></div>
        <div className="apna-card bg-darkcard border border-darkborder rounded-xl p-4">
          <h4 className="text-white text-sm font-bold mb-3">Top Search Terms</h4>
          <div id="analytics-searches" className="space-y-2">
            {searchRows.length ? (
              searchRows.map(([term, count]) => (
                <div key={term} className="flex justify-between gap-3 text-xs border-b border-darkborder pb-2"><span className="text-slate-300">{term}</span><strong className="text-amber-300">{count}</strong></div>
              ))
            ) : (
              <p className="text-slate-500 text-xs">No searches recorded yet.</p>
            )}
          </div>
        </div>
        <div className="apna-card bg-darkcard border border-darkborder rounded-xl p-4">
          <h4 className="text-white text-sm font-bold mb-3">Recent Activity</h4>
          <div id="analytics-recent" className="space-y-2 max-h-80 overflow-y-auto">
            {recent.length ? (
              recent.map((e, i) => (
                <div key={`${e.time}-${i}`} className="border-b border-darkborder pb-2">
                  <div className="flex justify-between gap-2 text-xs"><strong className="text-slate-200">{e.type}: {e.label}</strong><span className="text-slate-500 shrink-0">{new Date(e.time).toLocaleString()}</span></div>
                  {e.detail && <p className="text-slate-500 text-[11px] mt-1">{e.detail}</p>}
                </div>
              ))
            ) : (
              <p className="text-slate-500 text-xs">No activity recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function AnalyticsPanel({ hidden }) {
  // The dashboard is a snapshot loaded from the server when the tab opens or ↻ Refresh is pressed.
  const [refreshKey, setRefreshKey] = useState(0);
  const [request, setRequest] = useState(0);
  const [loadedRequest, setLoadedRequest] = useState(-1);
  const loading = loadedRequest !== request;
  useEffect(() => {
    if (hidden) return undefined;
    let cancelled = false;
    fetchAnalytics()
      .catch(handleRemoteError)
      .finally(() => {
        if (cancelled) return;
        setLoadedRequest(request);
        setRefreshKey((k) => k + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [hidden, request]);
  const refresh = () => setRequest((k) => k + 1);
  const restore = async (file) => {
    if (await restoreAnalyticsJson(file)) refresh();
  };
  const reset = async () => {
    if (await resetAnalytics()) refresh();
  };

  return (
    <div id="admin-panel-analytics" className={`${hidden ? 'hidden ' : ''}space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-white text-lg font-extrabold">📊 Website Analytics</h3>
          <p className="text-slate-400 text-xs mt-1">Page views, visits, searches, popular categories and profile views from every visitor (latest 5,000 events).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={refresh} className="px-3 py-2 rounded-lg bg-darkcard border border-darkborder text-slate-200 text-xs font-bold">{loading ? '…' : '↻ Refresh'}</button>{' '}
          <button onClick={exportAnalyticsCsv} className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">⬇ Export CSV</button>{' '}
          <button onClick={backupAnalyticsJson} className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold">💾 Backup Data</button>{' '}
          <FilePickerButton id="analytics-restore-file" label="↥ Restore Backup" onFile={restore} className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold" />{' '}
          <button onClick={reset} className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">Reset Analytics</button>
        </div>
      </div>
      {!hidden && <AnalyticsDashboard key={refreshKey} />}
      <p className="text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs leading-relaxed"><strong>Storage note:</strong> Analytics from all phones and computers are saved on the server. <strong>Backup Data</strong> downloads a JSON copy; <strong>Restore Backup</strong> adds a saved copy back (duplicates are skipped).</p>
    </div>
  );
}
