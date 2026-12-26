import { useEffect, useState } from 'react';
import { deleteMyAccount, fetchMyAccount, reverifyForDelete } from '../../store/actions/cms';
import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('deleteAccount');

const PARTS = [
  ['usedItems', '🛍️ Used items for sale'],
  ['donorProfiles', '🩸 Blood donor profile'],
  ['ratings', '⭐ Ratings on services'],
  ['siteReviews', '💬 Website review'],
  ['forumPosts', '🗣️ Community forum posts'],
];

/**
 * "Delete my profile": the signed-in person deletes their account and everything linked to
 * their Google-verified email. They confirm by typing their email; if their sign-in is older
 * than 15 minutes, they sign in with Google again first (that re-verifies the email).
 */
export default function DeleteAccountModal() {
  const openState = useStore((s) => s.modals.deleteAccount);
  const user = useStore((s) => s.loggedInUser);
  const [info, setInfo] = useState(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const nonce = openState ? openState.nonce : 0;

  useEffect(() => {
    if (!nonce) return undefined;
    let cancelled = false;
    setInfo(null);
    setTyped('');
    setNeedsReauth(false);
    fetchMyAccount()
      .then((data) => {
        if (cancelled) return;
        setInfo(data);
        setNeedsReauth(!data.recentSignIn);
      })
      .catch(() => !cancelled && setInfo({ error: true }));
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  if (!openState || !user) return null;
  const email = user.email;
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const handleDelete = async (event) => {
    event.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    const result = await deleteMyAccount(typed);
    setBusy(false);
    if (result === 'reauth') setNeedsReauth(true);
  };

  return (
    <div id="delete-account-modal" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="apna-surface bg-darksurface border border-rose-500/40 rounded-2xl max-w-md w-full shadow-2xl my-8 fade-in overflow-hidden">
        <div className="bg-rose-700 p-5 text-white flex items-start justify-between gap-3">
          <div>
            <h3 id="delete-account-title" className="text-lg font-extrabold">🗑️ Delete my profile</h3>
            <p className="text-xs text-rose-100 mt-1 break-all">{email}</p>
          </div>
          <button onClick={close} aria-label="Close" className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center font-bold shrink-0">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <p className="apna-text-main text-sm font-bold text-white">This permanently deletes:</p>
            {!info ? (
              <p className="text-xs text-slate-400 mt-2">Checking what is linked to your email…</p>
            ) : info.error ? (
              <p className="text-xs text-rose-300 mt-2">Could not load your details. Please close this box and try again.</p>
            ) : (
              <ul id="delete-account-counts" className="mt-2 space-y-1 text-xs text-slate-300">
                {PARTS.map(([key, label]) => (
                  <li key={key} className="flex justify-between gap-3 border-b border-darkborder pb-1">
                    <span>{label}</span>
                    <strong className="text-white">{info.counts[key] || 0}</strong>
                  </li>
                ))}
                <li className="flex justify-between gap-3"><span>👤 Your sign-in account</span><strong className="text-white">1</strong></li>
              </ul>
            )}
            <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
              Service listings, job seeker profiles and contributor names are not linked to an email. To remove one, write to the helpdesk email in the footer.
            </p>
          </div>

          {needsReauth ? (
            <div id="delete-account-reauth" className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs text-amber-200 leading-relaxed">
                <strong>Verify your email first.</strong> For your safety, sign in with Google again (it confirms the email is yours). This box opens again right after.
              </p>
              <button type="button" onClick={reverifyForDelete} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold py-2.5 rounded-xl">
                Verify with Google
              </button>
            </div>
          ) : (
            <form onSubmit={handleDelete} className="space-y-2.5">
              <label htmlFor="delete-account-email" className="block text-xs font-bold text-slate-300">
                Type your email to confirm: <span className="text-white break-all">{email}</span>
              </label>
              <input
                id="delete-account-email"
                type="email"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={email}
                className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-rose-400"
              />
              <button type="submit" id="delete-account-confirm" disabled={!matches || busy || !info || info.error} className="w-full bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-extrabold py-2.5 rounded-xl">
                {busy ? 'Deleting…' : 'Delete everything permanently'}
              </button>
            </form>
          )}
          <button type="button" onClick={close} className="w-full text-xs font-bold text-slate-400 hover:text-white py-1">Cancel, keep my profile</button>
        </div>
      </div>
    </div>
  );
}
