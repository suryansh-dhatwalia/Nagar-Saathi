import { useEffect } from 'react';
import { trackAnalytics } from '../lib/analytics';
import { setCredentialHandler } from '../lib/googleIdentity';
import { autoLockAdmin, handleGoogleCredential } from '../store/actions/auth';
import { loadData } from '../store/actions/sync';
import { openModal, openProfileFromHash } from '../store/actions/ui';
import { isVerifiedUser } from '../store/selectors';
import { getState, setState, startPersistence, useStore } from '../store/store';

const ADMIN_IDLE_LIMIT_MS = 30 * 60 * 1000;
const ADMIN_IDLE_CHECK_MS = 30 * 1000;
const CLOCK_TICK_MS = 60 * 60 * 1000;

/** One-time start-up work: load data from the server, persistence, Google sign-in, analytics and deep links. */
let startedUp = false;

function useStartup() {
  useEffect(() => {
    const stopPersistence = startPersistence();
    setCredentialHandler(handleGoogleCredential);
    // Guarded so React StrictMode's double effect run in development counts one page view.
    if (!startedUp) {
      startedUp = true;
      trackAnalytics('page', 'home');
      // Shared #listing=… links can only open once the listings have arrived.
      loadData().then(() => openProfileFromHash());
    }
    return () => {
      if (typeof stopPersistence === 'function') stopPersistence();
    };
  }, []);
}

/** Mirrors the theme onto <html class="dark">, as Tailwind's class strategy expects. */
function useThemeClass() {
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
}

/** Bumps `clockTick` hourly so date-based UI (ad schedules) refreshes on long-lived tabs. */
function useClockTick() {
  useEffect(() => {
    const timer = setInterval(() => setState({ clockTick: getState().clockTick + 1 }), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);
}

/** Locks the admin panel after 30 minutes without a click, key press or touch. */
function useAdminIdleLock() {
  useEffect(() => {
    let lastActive = Date.now();
    const markActive = () => {
      lastActive = Date.now();
    };
    const events = ['click', 'keydown', 'touchstart'];
    events.forEach((name) => document.addEventListener(name, markActive, { passive: true }));
    const timer = setInterval(() => {
      if (getState().isAdminUnlocked && Date.now() - lastActive > ADMIN_IDLE_LIMIT_MS) autoLockAdmin();
    }, ADMIN_IDLE_CHECK_MS);
    return () => {
      events.forEach((name) => document.removeEventListener(name, markActive));
      clearInterval(timer);
    };
  }, []);
}

/** "Sell" pressed while signed out: open the sell form once Google sign-in succeeds. */
function useSellAfterLogin() {
  const verified = useStore((s) => isVerifiedUser(s.loggedInUser));
  const wantSell = useStore((s) => s.sellAfterLogin);
  useEffect(() => {
    if (!verified || !wantSell) return;
    setState({ sellAfterLogin: false });
    // Not cleared on re-render: clearing the flag above re-runs this effect.
    setTimeout(() => openModal('sell'), 200);
  }, [verified, wantSell]);
}

export default function useAppEffects() {
  useStartup();
  useThemeClass();
  useClockTick();
  useAdminIdleLock();
  useSellAfterLogin();
}
