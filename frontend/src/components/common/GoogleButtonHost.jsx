import { useEffect, useRef } from 'react';
import { renderGoogleButton } from '../../lib/googleIdentity';
import { useStore } from '../../store/store';

/**
 * Hosts the "Continue with Google" button.
 * Shows a notice when no client id is configured and stays empty for a verified user.
 * `prompt` also shows Google One Tap (used by the login modal).
 * `mountKey` re-renders the button whenever it changes (e.g. each time a modal opens).
 */
export default function GoogleButtonHost({ id, className, prompt = false, mountKey = 0 }) {
  const ref = useRef(null);
  const clientId = useStore((s) => s.googleClientId);
  const verified = useStore((s) => !!(s.loggedInUser && s.loggedInUser.verified));
  const active = !!clientId && !verified;

  useEffect(() => {
    if (active && ref.current) renderGoogleButton(ref.current, clientId, { prompt });
  }, [active, clientId, prompt, mountKey]);

  if (!clientId) {
    return (
      <div id={id} className={className}>
        <p className="text-[11px] text-amber-300">Verified Google Sign-In is not configured yet. Please try again later.</p>
      </div>
    );
  }
  // The key swaps the element so Google's injected markup is dropped after sign-in.
  return <div key={active ? "gsi-on" : "gsi-off"} id={id} className={className} ref={active ? ref : undefined} />;
}
