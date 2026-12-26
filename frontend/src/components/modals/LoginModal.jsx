import { openDeleteAccount } from '../../store/actions/cms';
import { MyDonorProfile } from '../../views/home/WelfareLists';
import { logout } from '../../store/actions/auth';
import { closeModal } from '../../store/actions/ui';
import { useStore } from '../../store/store';
import GoogleButtonHost from '../common/GoogleButtonHost';

const close = () => closeModal('login');

/** Google-verified email sign-in (used for reviews, the forum and the marketplace). */
export default function LoginModal() {
  const openState = useStore((s) => s.modals.login);
  const user = useStore((s) => s.loggedInUser);
  const signedIn = !!(user && user.email);

  return (
    <div id="email-login-modal" className={`${openState ? '' : 'hidden '}fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div className="bg-emerald-700 p-5 text-white flex items-center justify-between gap-3">
          <div>
            <span className="bg-white/20 text-white text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">Citizen Verification</span>
            <h3 className="text-lg font-extrabold mt-1">Login with Email ID</h3>
          </div>
          <button onClick={close} className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center font-bold shrink-0">
            ✕
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-300">
            Verify your email to rate NagarSaathi, review service profiles and share feedback. On mobile, just pick the Google account already signed in on your phone.
          </p>
          {/* Re-mounting on every open re-renders the button and re-shows One Tap, as the original did. */}
          <GoogleButtonHost id="google-signin-box" className="space-y-2" prompt={!!openState} mountKey={openState ? openState.nonce : 0} />
          <p className="text-[11px] text-slate-400 leading-relaxed">
            By continuing with Google you agree to our{' '}
            <a href="/terms" target="_blank" rel="noopener" className="underline hover:text-emerald-400">Terms &amp; Conditions</a> and{' '}
            <a href="/privacy" target="_blank" rel="noopener" className="underline hover:text-emerald-400">Privacy Policy</a>. We receive only your name, email and profile picture.
          </p>
          <div id="logged-in-account-box" className={`${signedIn ? '' : 'hidden '}bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-4 space-y-2`}>
            <p className="text-xs text-emerald-300 font-bold">Currently Logged In As:</p>
            <p id="logged-in-user-display" className="text-sm font-extrabold text-white">
              {signedIn ? `${user.name} (${user.email})` : ''}
            </p>
            <MyDonorProfile inModal />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => logout()} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition">
                Logout Email
              </button>
              <button type="button" id="open-delete-account" onClick={openDeleteAccount} className="text-rose-300 hover:text-rose-200 underline text-xs font-bold px-1 py-1.5">
                🗑️ Delete my profile
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
