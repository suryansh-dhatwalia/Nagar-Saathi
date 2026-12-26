import { useCallback, useEffect, useState } from 'react';
import {
  adminDeleteUser,
  createAdminAccount,
  deleteAdminAccount,
  downloadServerBackup,
  endUserSessions,
  fetchAdminAccounts,
  fetchServerBackups,
  fetchUsers,
  restoreServerBackup,
  runServerBackup,
  updateAdminAccount,
} from '../../store/actions/cms';
import { handleRemoteError } from '../../store/actions/sync';
import { useStore } from '../../store/store';
import { Card, Field, INPUT } from './CmsPanels';

const BTN = 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl';
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never');

/** Loads data from the server while the panel is open; `reload()` fetches again. */
function useServerList(hidden, fetcher) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (hidden) return undefined;
    let cancelled = false;
    fetcher()
      .then((result) => !cancelled && setData(result))
      .catch((error) => !cancelled && (handleRemoteError(error), setData({ error: true })));
    return () => {
      cancelled = true;
    };
  }, [hidden, version, fetcher]);
  return [data, useCallback(() => setVersion((v) => v + 1), [])];
}

// ---------- Admin accounts ----------

const ROLE_HELP = {
  super: 'Everything: approvals, content, users, settings, backups and other admin accounts.',
  news: 'Only News, Homepage Headlines and News Tags. No approvals, users, settings or backups.',
};
const EMPTY_ACCOUNT = { username: '', displayName: '', role: 'news', password: '', confirm: '' };

export function AdminAccountsPanel({ hidden }) {
  const me = useStore((s) => s.adminAccount);
  const [data, reload] = useServerList(hidden, fetchAdminAccounts);
  const [form, setForm] = useState(EMPTY_ACCOUNT);
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState(null); // account id
  const [reset, setReset] = useState({ password: '', confirm: '' });
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    if (await createAdminAccount(form)) {
      setForm(EMPTY_ACCOUNT);
      reload();
    }
    setBusy(false);
  };
  const change = async (account, changes, message) => {
    if (await updateAdminAccount(account.id, changes, message)) reload();
  };
  const saveReset = async (account) => {
    if (await updateAdminAccount(account.id, reset, `New password set for ${account.username}. They were logged out.`)) {
      setResetFor(null);
      setReset({ password: '', confirm: '' });
    }
  };

  return (
    <div id="admin-panel-accounts" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 xl:grid-cols-[1fr_1.4fr] gap-4`}>
      <form onSubmit={create}>
        <Card title="➕ Add an admin account" help="Give each person their own login. A News Admin can only manage news, homepage headlines and news tags.">
          <div className="space-y-3">
            <Field label="Username *" hint="Small letters, numbers, dot, dash or underscore. Used to log in.">
              <input id="acc-username" autoComplete="off" maxLength={40} {...field('username')} placeholder="e.g. news.desk" className={INPUT} />
            </Field>
            <Field label="Name"><input id="acc-name" maxLength={80} {...field('displayName')} placeholder="e.g. Priya Sharma" className={INPUT} /></Field>
            <Field label="Role *" hint={ROLE_HELP[form.role]}>
              <select id="acc-role" {...field('role')} className={INPUT}>
                <option value="news">📰 News Admin</option>
                <option value="super">🛡️ Super Admin</option>
              </select>
            </Field>
            <Field label="Password *" hint="At least 8 characters. Share it with the person privately.">
              <input id="acc-password" type="password" autoComplete="new-password" {...field('password')} className={INPUT} />
            </Field>
            <Field label="Repeat password *"><input id="acc-confirm" type="password" autoComplete="new-password" {...field('confirm')} className={INPUT} /></Field>
            <button id="acc-create" type="submit" disabled={busy} className={BTN}>{busy ? 'Creating…' : 'Create account'}</button>
          </div>
        </Card>
      </form>
      <Card title="👥 Admin accounts" help="Turning an account off, changing its role or resetting its password logs that person out at once.">
        {!data ? (
          <p className="text-xs text-slate-400">Loading…</p>
        ) : data.error ? (
          <p className="text-xs text-rose-300">Could not load the accounts.</p>
        ) : (
          <ul id="acc-list" className="space-y-2.5">
            {data.accounts.map((account) => {
              const isMe = me && me.username === account.username;
              return (
                <li key={account.id} className={`bg-darkcard border rounded-xl p-3.5 ${account.active ? 'border-darkborder' : 'border-dashed border-slate-600 opacity-75'}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-white">{account.displayName || account.username}</strong>
                    <span className="text-[11px] text-slate-400">@{account.username}</span>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${account.role === 'super' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'}`}>{account.roleName}</span>
                    {!account.active && <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-500/20 text-slate-300">TURNED OFF</span>}
                    {isMe && <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">YOU</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Last login: {when(account.lastLoginAt)} • Created: {when(account.createdAt)}</p>
                  {!isMe && (
                    <div className="flex flex-wrap gap-3 mt-2.5 text-xs font-bold">
                      <button type="button" onClick={() => change(account, { role: account.role === 'super' ? 'news' : 'super' }, 'Role changed. They were logged out.')} className="text-emerald-400 hover:underline">
                        Make {account.role === 'super' ? 'News Admin' : 'Super Admin'}
                      </button>
                      <button type="button" onClick={() => change(account, { active: !account.active }, account.active ? 'Account turned off.' : 'Account turned on.')} className="text-amber-300 hover:underline">
                        {account.active ? 'Turn off' : 'Turn on'}
                      </button>
                      <button type="button" onClick={() => setResetFor(resetFor === account.id ? null : account.id)} className="text-sky-300 hover:underline">Reset password</button>
                      <button type="button" onClick={async () => (await deleteAdminAccount(account)) && reload()} className="text-rose-400 hover:underline">Delete</button>
                    </div>
                  )}
                  {resetFor === account.id && (
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 mt-3">
                      <input type="password" autoComplete="new-password" placeholder="New password" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} className={INPUT} />
                      <input type="password" autoComplete="new-password" placeholder="Repeat" value={reset.confirm} onChange={(e) => setReset({ ...reset, confirm: e.target.value })} className={INPUT} />
                      <button type="button" onClick={() => saveReset(account)} className={BTN}>Save</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-[11px] text-slate-500 mt-3">To change your own password, open “My Password”. There must always be at least one active Super Admin.</p>
      </Card>
    </div>
  );
}

// ---------- Registered users (citizens who signed in with Google) ----------

const COUNT_LABELS = [
  ['usedItems', 'used items'],
  ['donorProfiles', 'donor profile'],
  ['ratings', 'ratings'],
  ['siteReviews', 'site review'],
  ['forumPosts', 'forum posts'],
];

export function UsersPanel({ hidden }) {
  const [users, reload] = useServerList(hidden, fetchUsers);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = Array.isArray(users) ? users.filter((u) => !q || (u.email + ' ' + u.name).toLowerCase().includes(q)) : [];

  return (
    <div id="admin-panel-users" className={`${hidden ? 'hidden ' : ''}space-y-4`}>
      <Card
        title="👤 Registered users"
        help="People who signed in with Google (to rate, review, sell used items or register as a blood donor). People can delete their own profile from the sign-in box; you can also delete one here, e.g. on request."
      >
        <div className="flex flex-wrap items-center gap-2">
          <input id="users-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍 Search by email or name" className={`${INPUT} max-w-sm`} />
          <button type="button" onClick={reload} className="bg-darkcard border border-darkborder text-slate-200 text-xs font-bold px-3 py-2.5 rounded-xl">↻ Refresh</button>
          {Array.isArray(users) && <span className="text-xs text-slate-400">{users.length} account(s)</span>}
        </div>
      </Card>
      {!users ? (
        <p className="text-xs text-slate-400">Loading…</p>
      ) : users.error ? (
        <p className="text-xs text-rose-300">Could not load users.</p>
      ) : (
        <div id="users-list" className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.length === 0 && <p className="text-xs text-slate-400 lg:col-span-2 bg-darkcard border border-darkborder rounded-2xl p-6 text-center">No users found.</p>}
          {list.map((u) => {
            const linked = COUNT_LABELS.filter(([k]) => u.counts[k]).map(([k, label]) => `${u.counts[k]} ${label}`).join(' • ');
            return (
              <div key={u.email} className="apna-card bg-darkcard border border-darkborder rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  {u.picture ? (
                    <img src={u.picture} alt="" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full" />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-emerald-600 text-white font-extrabold flex items-center justify-center">{(u.name || u.email)[0].toUpperCase()}</span>
                  )}
                  <div className="min-w-0">
                    <p className="apna-text-main text-sm font-bold text-white truncate">{u.name || '—'}</p>
                    <p className="text-[11px] text-slate-400 break-all">{u.email}</p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">{linked || 'Nothing posted yet'}</p>
                <p className="text-[11px] text-slate-500">Last sign-in: {when(u.lastLoginAt)} • {u.sessions} active session(s)</p>
                <div className="flex flex-wrap gap-3 mt-2.5 text-xs font-bold">
                  <button type="button" disabled={!u.sessions} onClick={async () => (await endUserSessions(u.email)) && reload()} className="text-amber-300 hover:underline disabled:opacity-40 disabled:no-underline">Log out everywhere</button>
                  <button type="button" onClick={async () => (await adminDeleteUser(u.email)) && reload()} className="text-rose-400 hover:underline">Delete account</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Automatic backups ----------

export function AutoBackupsSection({ hidden }) {
  const [data, reload] = useServerList(hidden, fetchServerBackups);
  const [busy, setBusy] = useState(false);
  const runNow = async () => {
    setBusy(true);
    if (await runServerBackup()) reload();
    setBusy(false);
  };

  return (
    <Card
      id="auto-backups"
      className={hidden ? 'hidden' : ''}
      title="🕒 Automatic daily backups"
      help="The server makes a full backup every day by itself and keeps the newest ones. Download one to keep a copy, or restore one to undo a mistake."
    >
      {!data ? (
        <p className="text-xs text-slate-400">Loading…</p>
      ) : data.error ? (
        <p className="text-xs text-rose-300">Could not load the backups.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-darkcard border border-darkborder rounded-xl p-3">
              <p className="text-slate-400">Last automatic backup</p>
              <p id="auto-backup-last" className="font-extrabold text-white mt-0.5">{when(data.lastAutoBackupAt)}</p>
            </div>
            <div className="bg-darkcard border border-darkborder rounded-xl p-3">
              <p className="text-slate-400">Stored in</p>
              <p className="font-extrabold text-white mt-0.5">{data.storage === 's3' ? 'Amazon S3 (private bucket)' : 'The database'}</p>
            </div>
            <div className="bg-darkcard border border-darkborder rounded-xl p-3">
              <p className="text-slate-400">Kept</p>
              <p className="font-extrabold text-white mt-0.5">Newest {data.keep} backups</p>
            </div>
          </div>
          <button id="auto-backup-now" type="button" onClick={runNow} disabled={busy} className={`${BTN} mt-3`}>{busy ? 'Making backup…' : '💾 Make a backup now'}</button>
          <ul id="auto-backup-list" className="mt-4 divide-y divide-darkborder border border-darkborder rounded-xl overflow-hidden">
            {data.backups.length === 0 && <li className="p-4 text-xs text-slate-400 text-center">No backups yet. The first automatic one is made within an hour of the server starting.</li>}
            {data.backups.map((b) => (
              <li key={b.name} className="p-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-darkcard">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white">{when(b.createdAt)} <span className="text-slate-400 font-normal">• {b.name.includes('-auto-') ? 'automatic' : 'made by an admin'}</span></p>
                  <p className="text-[11px] text-slate-500">{Math.max(1, Math.round(b.sizeBytes / 1024))} KB</p>
                </div>
                <button type="button" onClick={() => downloadServerBackup(b.name)} className="text-xs font-bold text-sky-300 hover:underline">Download</button>
                <button type="button" onClick={async () => (await restoreServerBackup(b)) && reload()} className="text-xs font-bold text-rose-400 hover:underline">Restore</button>
              </li>
            ))}
          </ul>
          {data.storage !== 's3' && (
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 mt-3 leading-relaxed">
              These backups are kept in the database, which protects against mistakes in the admin panel. On AWS, the database also has its own daily snapshots, and you can set BACKUP_S3_BUCKET so a copy is kept in S3 as well (see DEPLOY.md). Download a backup now and then to keep your own copy.
            </p>
          )}
        </>
      )}
    </Card>
  );
}
