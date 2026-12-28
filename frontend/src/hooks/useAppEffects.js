import { api } from '../lib/api';
import { showToast } from '../store/actions/toast';
import { DEFAULT_LOGO } from '../lib/cms';
import { openDeleteAccount } from '../store/actions/cms';
import { openDonorFlow } from '../store/actions/people';
import { useEffect } from 'react';
import { trackAnalytics } from '../lib/analytics';
import { setCredentialHandler } from '../lib/googleIdentity';
import { autoLockAdmin, handleGoogleCredential } from '../store/actions/auth';
import { loadData } from '../store/actions/sync';
import { isAdminAddress, openModal, openProfileFromHash } from '../store/actions/ui';
import { isVerifiedUser } from '../store/selectors';
import { getState, setState, startPersistence, useStore } from '../store/store';

const ADMIN_IDLE_LIMIT_MS = 30 * 60 * 1000;
const ADMIN_IDLE_CHECK_MS = 30 * 1000;
const CLOCK_TICK_MS = 60 * 60 * 1000;

/** Opening /preview?key=…: lets this browser see the real site while Coming Soon is on. */
async function openPreviewLink() {
  if (!/^\/preview\/?$/.test(window.location.pathname)) return;
  const key = new URLSearchParams(window.location.search).get('key') || '';
  window.history.replaceState(null, '', '/');
  if (!key) return;
  try {
    await api.post('/preview', { key });
    showToast('Preview unlocked: this browser now sees the full website.', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

/** One-time start-up work: load data from the server, persistence, Google sign-in, analytics and deep links. */
let startedUp = false;

function useStartup() {
  useEffect(() => {
    const stopPersistence = startPersistence();
    setCredentialHandler(handleGoogleCredential);
    // Guarded so React StrictMode's double effect run in development counts one page view.
    if (!startedUp) {
      startedUp = true;
      trackAnalytics('page', getState().activeTab);
      // A secret /preview?key=… link (Coming Soon mode) is checked first, so the data already
      // reflects it. Shared #listing=… links can only open once the listings have arrived.
      openPreviewLink().then(() => loadData()).then(() => openProfileFromHash());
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

/** "Become a Donor" pressed while signed out: continue once Google sign-in succeeds. */
function useDonorAfterLogin() {
  const verified = useStore((s) => isVerifiedUser(s.loggedInUser));
  const wantDonor = useStore((s) => s.donorAfterLogin);
  useEffect(() => {
    if (!verified || !wantDonor) return;
    setState({ donorAfterLogin: false });
    // After the data reload that follows sign-in, so an existing donor profile is found.
    setTimeout(openDonorFlow, 600);
  }, [verified, wantDonor]);
}

/** "Delete my profile" needed a fresh Google sign-in: reopen the delete box once signed in. */
function useDeleteAfterLogin() {
  const verified = useStore((s) => isVerifiedUser(s.loggedInUser));
  const wantDelete = useStore((s) => s.deleteAfterLogin);
  useEffect(() => {
    if (!verified || !wantDelete) return;
    setState({ deleteAfterLogin: false });
    setTimeout(openDeleteAccount, 400);
  }, [verified, wantDelete]);
}

/** Browser tab title, description and icon follow the CMS (Admin → Website Content). */
function useSiteHead() {
  const content = useStore((s) => s.siteContent);
  useEffect(() => {
    if (content.seoTitle) document.title = content.seoTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description && content.seoDescription) description.setAttribute('content', content.seoDescription);
    let icon = document.querySelector('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement('link');
      icon.rel = 'icon';
      document.head.appendChild(icon);
    }
    icon.href = content.logo || DEFAULT_LOGO;
  }, [content.seoTitle, content.seoDescription, content.logo]);
}

/** Back/Forward between /admin and the website switches the page to match the address. */
function useAdminAddress() {
  const onAdmin = useStore((s) => s.activeTab === 'admin');
  // Search engines are told not to list the admin login page.
  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', onAdmin ? 'noindex, nofollow' : 'index, follow');
  }, [onAdmin]);
  useEffect(() => {
    const onPop = () => {
      const wantAdmin = isAdminAddress();
      const { activeTab } = getState();
      if (wantAdmin && activeTab !== 'admin') setState({ activeTab: 'admin' });
      else if (!wantAdmin && activeTab === 'admin') setState({ activeTab: 'home' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}

export default function useAppEffects() {
  useAdminAddress();
  useStartup();
  useThemeClass();
  useClockTick();
  useAdminIdleLock();
  useSellAfterLogin();
  useDonorAfterLogin();
  useDeleteAfterLogin();
  useSiteHead();
}
