import { useState } from 'react';
import GoogleButtonHost from '../../components/common/GoogleButtonHost';
import { displayDate, maskEmail, stars } from '../../lib/format';
import { postSiteReview } from '../../store/actions/adminContent';
import { logout } from '../../store/actions/auth';
import { showToast } from '../../store/actions/toast';
import { openLoginModal } from '../../store/actions/ui';
import { isVerifiedUser } from '../../store/selectors';
import { useStore } from '../../store/store';

/** Star picker + feedback box for a signed-in user. Remounted (via key) when their saved review changes. */
function ReviewForm({ user, mine }) {
  const [rating, setRating] = useState(mine ? mine.rating : 0);
  const [text, setText] = useState(mine ? mine.text : '');

  const submit = () => {
    if (!isVerifiedUser(user)) {
      showToast('Please verify ownership of your email using Google Sign-In first.', 'error');
      return;
    }
    postSiteReview(user, rating, text);
  };

  return (
    <>
      <p className="text-xs text-emerald-400 font-semibold mb-2">
        ✔ Verified: {user.name} ({maskEmail(user.email)}) <button onClick={() => logout()} className="ml-2 text-rose-400 underline">Not you?</button>
      </p>
      <div id="sr-stars" className="flex gap-1 mb-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} data-n={n} className={`text-2xl leading-none ${n <= rating ? 'text-amber-400' : 'text-slate-600'}`}>★</button>
        ))}
      </div>
      <textarea
        id="sr-text"
        rows="3"
        maxLength="400"
        placeholder="Write your feedback about NagarSaathi…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="apna-input w-full px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white"
      />
      <button onClick={submit} className="mt-2 w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2.5 rounded-xl text-sm">
        {mine ? 'Update My Review' : 'Post Review'}
      </button>
    </>
  );
}

export default function SiteReviews() {
  const reviews = useStore((s) => s.siteReviews);
  const user = useStore((s) => s.loggedInUser);
  const visible = reviews.filter((r) => !r.hidden);
  const avg = visible.length ? visible.reduce((n, r) => n + r.rating, 0) / visible.length : 0;
  const latest = [...visible].sort((a, b) => b.ts - a.ts).slice(0, 30);
  const signedIn = !!(user && user.verified);
  const mine = signedIn ? reviews.find((r) => r.email === user.email) : null;

  return (
    <div id="home-site-reviews" className="apna-surface bg-darksurface border border-amber-500/30 rounded-2xl p-4 sm:p-5 shadow-md">
      <h2 className="apna-text-main text-base sm:text-lg font-extrabold text-white">⭐ Rate NagarSaathi</h2>
      <div id="sr-summary" className="text-xs text-slate-400 mt-0.5">
        {visible.length ? (
          <>
            <span className="text-amber-400 font-extrabold text-sm">{stars(Math.round(avg))}</span> <strong className="text-white">{avg.toFixed(1)}</strong> / 5 • {visible.length} verified review{visible.length === 1 ? '' : 's'}
          </>
        ) : (
          'Be the first to review NagarSaathi.'
        )}
      </div>
      <div id="sr-form" className="mt-3">
        {signedIn ? (
          <ReviewForm key={`${user.email}|${mine ? mine.ts : ''}`} user={user} mine={mine} />
        ) : (
          <>
            <p className="text-xs text-slate-300 mb-2">
              {user ? 'Your email is not verified. ' : ''}Sign in with a verified email to post a review. On mobile, just choose the Google account already signed in on your phone.
            </p>
            <GoogleButtonHost id="sr-google-btn" className="mb-2" />
            <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl">👤 Sign in to review</button>
          </>
        )}
      </div>
      <div id="sr-list" className="mt-4 space-y-2 max-h-80 overflow-y-auto">
        {latest.map((r) => (
          <div key={r.id} className="bg-darkcard border border-darkborder rounded-xl p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-400 text-sm">{stars(r.rating)}</span>
              <span className="text-[10px] text-emerald-400 font-bold">✔ Verified email</span>
            </div>
            <p className="text-xs text-slate-200 mt-1 break-words">{r.text}</p>
            <p className="text-[10px] text-slate-500 mt-1">{r.name} • {displayDate(r.ts)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
