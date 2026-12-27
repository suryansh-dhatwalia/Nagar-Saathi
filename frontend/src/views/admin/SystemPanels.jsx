import { useState } from 'react';
import { displayDate, formatINR } from '../../lib/format';
import { changeAdminPassword } from '../../store/actions/auth';
import { exportActivityCsv } from '../../store/actions/backup';
import { adminDeleteMarketItem, approveMarketItem, marketPhotosOf, rejectMarketItem } from '../../store/actions/market';
import { openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const NONE = (text) => <p className="text-xs text-slate-400">{text}</p>;

function MarketRow({ item, action }) {
  const photo = marketPhotosOf(item)[0];
  return (
    <div className="flex items-center gap-2 bg-darkcard border border-darkborder rounded-xl p-2.5">
      {photo && <img src={photo} alt="" onClick={() => openPhotoViewer(marketPhotosOf(item), 0)} className="w-12 h-12 object-cover rounded-lg cursor-zoom-in" />}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-white truncate">{item.name} • {formatINR(item.price)}</p>
        <p className="text-[10px] text-slate-400 truncate">{item.email}</p>
      </div>
      <button onClick={() => adminDeleteMarketItem(item.id)} className="text-xs font-bold text-rose-400 hover:underline">{action}</button>
    </div>
  );
}

export function MarketAdminPanel({ hidden }) {
  const market = useStore((s) => s.market);
  const pending = market.filter((x) => x.status === 'pending');
  const live = market.filter((x) => x.status === 'approved');
  const rejected = market.filter((x) => x.status === 'rejected');

  return (
    <div id="admin-panel-market" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-violet-500/40 rounded-2xl p-4 sm:p-5">
        <h3 className="apna-text-main text-base font-extrabold text-white">🛍️ Used Items: Approvals</h3>
        <p className="apna-text-sub text-xs text-slate-400 mt-1">Check each post (photos, price, details, seller email) before approving. Approved posts go live on the Home page and Used Items page.</p>
        <h4 className="apna-text-main text-sm font-bold text-amber-300 mt-4 mb-2">⏳ Waiting for approval</h4>
        <div id="adm-market-pending" className="space-y-3">
          {pending.length
            ? pending.map((it) => (
                <div key={it.id} className="apna-card bg-darkcard border border-amber-500/40 rounded-xl p-3">
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {marketPhotosOf(it).map((p, i) => (
                      <img key={i} src={p} alt="" onClick={() => openPhotoViewer(marketPhotosOf(it), i)} className="w-24 h-24 object-cover rounded-lg border border-darkborder shrink-0 cursor-zoom-in" />
                    ))}
                  </div>
                  <p className="apna-text-main text-sm font-bold text-white">{it.name} • <span className="text-emerald-400">{formatINR(it.price)}</span></p>
                  <p className="text-xs text-slate-300 mt-1 whitespace-pre-wrap break-words">{it.details}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Contact: {it.contact} • Seller: {it.seller || ''} &lt;{it.email}&gt; • {displayDate(it.created)}</p>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => approveMarketItem(it.id)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2 rounded-lg">✅ Approve</button>
                    <button onClick={() => rejectMarketItem(it.id)} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold px-4 py-2 rounded-lg">🚫 Reject</button>
                  </div>
                </div>
              ))
            : NONE('Nothing waiting for approval.')}
        </div>
        <h4 className="apna-text-main text-sm font-bold text-emerald-300 mt-5 mb-2">✅ Live items</h4>
        <div id="adm-market-live" className="space-y-2">
          {live.length ? live.map((it) => <MarketRow key={it.id} item={it} action="Remove" />) : NONE('No live items.')}
        </div>
        <h4 className="apna-text-main text-sm font-bold text-slate-300 mt-5 mb-2">🚫 Rejected</h4>
        <div id="adm-market-rejected" className="space-y-2">
          {rejected.length ? rejected.map((it) => <MarketRow key={it.id} item={it} action="Delete" />) : NONE('None.')}
        </div>
      </div>
    </div>
  );
}

const EMPTY_PASSWORDS = { current: '', next: '', confirm: '' };

export function SecurityPanel({ hidden }) {
  const account = useStore((s) => s.adminAccount);
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  const [busy, setBusy] = useState(false);
  const field = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });
  const save = async () => {
    if (busy) return;
    setBusy(true);
    if (await changeAdminPassword(values.current, values.next, values.confirm)) setValues(EMPTY_PASSWORDS);
    setBusy(false);
  };
  const INPUT = 'apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white';

  return (
    <div id="admin-panel-security" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <div className="apna-surface bg-darksurface border border-emerald-500/40 rounded-2xl p-4 sm:p-5 max-w-lg">
        <h3 className="apna-text-main text-base font-extrabold text-white">🔐 Change My Password</h3>
        <p id="sec-status" className="text-xs text-slate-400 mt-1">Changes the password of the account you are logged in with{account ? ` (@${account.username})` : ''}. Your other sessions are logged out.</p>
        <div className="space-y-2 mt-3">
          <input id="sec-current" type="password" autoComplete="current-password" placeholder="Current password" className={INPUT} {...field('current')} />{' '}
          <input id="sec-new" type="password" autoComplete="new-password" placeholder="New password (min 8 characters)" className={INPUT} {...field('next')} />{' '}
          <input id="sec-confirm" type="password" autoComplete="new-password" placeholder="Repeat new password" className={INPUT} {...field('confirm')} />
        </div>
        <button onClick={save} disabled={busy} className="mt-3 disabled:opacity-60 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold px-4 py-2.5 rounded-xl">Save New Password</button>
        <p className="text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs leading-relaxed mt-4">The password is stored on the server as a secure hash (bcrypt). Changing it logs out every other admin session. Forgot it? Run <code>npm run create-admin</code> on the server to set a new one.</p>
      </div>
    </div>
  );
}

const actionColor = (action) => (/^Public/.test(action) ? 'text-sky-400' : /Failed/.test(action) ? 'text-rose-400' : 'text-emerald-400');

export function ActivityPanel({ hidden }) {
  const log = useStore((s) => s.adminLog);
  const [filter, setFilter] = useState('');
  const q = filter.toLowerCase().trim();
  const rows = hidden ? [] : log.filter((r) => !q || (r.a + ' ' + r.d + ' ' + (r.u || '')).toLowerCase().includes(q)).slice(0, 400);

  return (
    <div id="admin-panel-activity" className={`${hidden ? 'hidden ' : ''}space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="apna-text-main text-base font-extrabold text-white">📜 Activity Log</h3>
          <p className="apna-text-sub text-xs text-slate-400">Every admin action (with the admin account that did it) and public form submission is recorded here (latest 1000).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input id="act-filter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="🔍 Filter…" className="apna-input px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-xs text-white" />{' '}
          <button onClick={exportActivityCsv} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-xl">⬇ Export CSV</button>
        </div>
      </div>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl overflow-hidden">
        <div id="act-list" className="divide-y divide-darkborder max-h-[60vh] overflow-y-auto">
          {rows.length ? (
            rows.map((r, i) => (
              <div key={`${r.t}-${i}`} className="px-4 py-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="text-[11px] text-slate-500 shrink-0 w-36">{new Date(r.t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                <span className={`text-xs font-bold ${actionColor(r.a)}`}>{r.a}</span>
                {r.u && <span className="text-[11px] font-bold text-sky-300">@{r.u}</span>}
                <span className="text-xs text-slate-300 break-words min-w-0">{r.d}</span>
              </div>
            ))
          ) : (
            <p className="p-5 text-center text-xs text-slate-400">No activity recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
