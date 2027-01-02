import { DEFAULT_GOOGLE_CLIENT_ID } from '../../lib/config';
import { api, setAdminToken } from '../../lib/api';
import { disableGoogleAutoSelect, resetGoogleIdentity } from '../../lib/googleIdentity';
import { isVerifiedUser } from '../selectors';
import { getState, setState } from '../store';
import { logAdmin } from './activityLog';
import { adminSetting, loadData } from './sync';
import { showToast } from './toast';
import { closeModal } from './ui';

// ---------- Citizen sign-in (Google Identity Services) ----------

/**
 * Handles the Google ID token. The server verifies it (Google's signature, audience,
 * expiry, verified email) and starts a 7-day session in an HttpOnly cookie.
 */
export async function handleGoogleCredential(response) {
  try {
    const { user } = await api.post('/auth/google', { credential: response.credential });
    setState({ loggedInUser: user });
    closeModal('login');
    showToast('Email verified: ' + user.email, 'success');
    loadData(); // shows the user's own pending marketplace items
  } catch (error) {
    showToast(error.message || 'Google sign-in could not be verified. Please try again.', 'error');
  }
}

export async function logout({ quiet = false } = {}) {
  disableGoogleAutoSelect();
  try {
    await api.post('/auth/logout'); // ends the session on the server and clears the cookie
  } catch {
    /* offline: the session still expires on the server */
  }
  setState({ loggedInUser: null });
  closeModal('login');
  if (!quiet) showToast('Logged out successfully.', 'info');
  loadData();
}

/** Admin → Site Reviews: sets (or clears) the Google OAuth Client ID for every visitor. */
export function saveGoogleClientId(value) {
  const v = value.trim();
  if (v && !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(v)) {
    showToast('That does not look like a Google Client ID.', 'error');
    return;
  }
  adminSetting('googleClientId', v);
  resetGoogleIdentity();
  setState({ googleClientId: v || DEFAULT_GOOGLE_CLIENT_ID });
  logAdmin(v ? 'Google Client ID saved' : 'Google Client ID removed', v ? v.slice(0, 12) + '…' : '');
  showToast(v ? 'Verified Google sign-in activated.' : 'Google sign-in removed.', 'success');
}

export const currentVerifiedUser = () => (isVerifiedUser(getState().loggedInUser) ? getState().loggedInUser : null);

// ---------- Admin login (checked by the server; wrong attempts are rate-limited there) ----------

async function enterAdmin(token, message) {
  setAdminToken(token);
  // The role is unknown until the server says who this is; never keep the previous admin's.
  setState({ isAdminUnlocked: true, adminAccount: null, adminSubTab: 'dashboard' });
  showToast(message, 'success');
  await loadData(); // the account's role and everything that role may see
  // A load that began before the login is shared and carries no account: ask once more.
  if (!getState().adminAccount) await loadData();
}

/** Resolves to true when the username and password were accepted. */
export async function unlockAdmin(username, password) {
  try {
    const { token } = await api.post('/admin/login', { username: username.trim().toLowerCase(), password: password.trim() });
    await enterAdmin(token, 'Admin Backend unlocked!');
    return true;
  } catch (error) {
    showToast(error.message, 'error');
    return false;
  }
}

/** First-time setup. Resolves to true when the password was created. */
export async function createAdminPassword(password, confirm, setupCode = '') {
  if (password !== confirm) {
    showToast('Passwords do not match.', 'error');
    return false;
  }
  try {
    const { token } = await api.post('/admin/setup', { password, confirm, setupCode });
    await enterAdmin(token, 'Admin password created. Keep it safe!');
    return true;
  } catch (error) {
    showToast(error.message, 'error');
    return false;
  }
}

/** Resolves to true when the password was changed. Other admin sessions are logged out. */
export async function changeAdminPassword(current, next, confirm) {
  try {
    const { token } = await api.post('/admin/password', { current: current.trim(), next, confirm });
    setAdminToken(token);
    showToast('Admin password changed. Use it next time you unlock.', 'success');
    loadData();
    return true;
  } catch (error) {
    showToast(error.message, 'error');
    return false;
  }
}

function endAdminSession(message) {
  logAdmin('Admin logout', message);
  setAdminToken('');
  setState({ isAdminUnlocked: false, adminAccount: null });
  loadData(); // drop admin-only data from this page
}

export function lockAdmin() {
  endAdminSession('Admin logged out');
  showToast('You have been logged out of the admin panel.', 'info');
}

export function autoLockAdmin() {
  endAdminSession('Automatic logout after 30 minutes of inactivity');
  showToast('Admin logged out automatically after 30 minutes of inactivity.', 'info');
}
