import { api } from '../../lib/api';
import { downloadBlob } from '../../lib/files';
import { getState, setState } from '../store';
import { logAdmin } from './activityLog';
import { logout } from './auth';
import { handleRemoteError, loadData } from './sync';
import { showToast } from './toast';

/**
 * CMS actions: website content and lists (saved as server settings), admin accounts,
 * registered users, automatic backups, and a citizen deleting their own profile.
 */

// ---------- Website content & lists ----------

/** Saves one CMS setting; resolves to true when the server accepted it. */
async function saveSetting(key, value, stateKey, stateValue, message, detail = '') {
  const before = getState()[stateKey];
  setState({ [stateKey]: stateValue });
  try {
    await api.put(`/admin/settings/${key}`, { value });
    logAdmin(message, detail);
    showToast(message + '.', 'success');
    return true;
  } catch (error) {
    setState({ [stateKey]: before });
    handleRemoteError(error);
    return false;
  }
}

export const saveComingSoon = (page) =>
  saveSetting('comingSoon', page, 'comingSoon', page, page.enabled ? 'Coming Soon mode is ON' : 'Coming Soon mode is OFF: the website is open to everyone');

/** Makes a new secret preview link; older links stop working. Resolves to the new key or ''. */
export async function newPreviewKey() {
  try {
    const { key } = await api.post('/admin/preview-key');
    setState({ previewKey: key });
    showToast('New preview link made. Old links no longer work.', 'success');
    return key;
  } catch (error) {
    handleRemoteError(error);
    return '';
  }
}

export const saveSiteContent = (content) => saveSetting('siteContent', content, 'siteContent', content, 'Website content saved');

export const saveCities = (cities) => saveSetting('cities', cities, 'cities', cities, 'Cities saved', cities.map((c) => c.value).join(', '));

export const saveLocalities = (localities) => saveSetting('localities', localities, 'localities', localities, 'Localities saved');

export const saveCityGuide = (items, detail) => saveSetting('cityGuide', items, 'cityGuide', items, 'City Guide saved', detail);

export function saveList(key, list) {
  const lists = { ...getState().lists, [key]: list };
  return saveSetting(key, list, 'lists', lists, 'List saved', key + ': ' + list.length + ' items');
}

/** Home page category order (category keys). */
export function saveHomeCategories(keys) {
  return saveSetting('homeCategories', keys, 'homeCategories', keys, 'Home page categories saved', keys.length + ' categories');
}

export function saveSubCategories(categoryKey, list) {
  const next = { ...getState().subCategories };
  if (list.length) next[categoryKey] = list;
  else delete next[categoryKey];
  return saveSetting('subCategories', next, 'subCategories', next, 'Sub-categories saved', categoryKey + ': ' + list.length);
}

/** Dropdown (pick one) or checkboxes (tick several) for one category's sub-categories. */
export function saveSubCategoryMode(categoryKey, mode) {
  const next = { ...getState().subCategoryModes, [categoryKey]: mode };
  return saveSetting('subCategoryModes', next, 'subCategoryModes', next, 'Choice type saved', categoryKey + ': ' + (mode === 'single' ? 'dropdown' : 'checkboxes'));
}

// ---------- Admin accounts (Super Admin) ----------

export const fetchAdminAccounts = () => api.get('/admin/accounts');

export async function createAdminAccount(form) {
  try {
    const account = await api.post('/admin/accounts', form);
    showToast(`Admin account "${account.username}" created (${account.roleName}).`, 'success');
    return account;
  } catch (error) {
    showToast(error.message, 'error');
    return null;
  }
}

export async function updateAdminAccount(id, changes, message = 'Admin account updated.') {
  try {
    const account = await api.patch(`/admin/accounts/${id}`, changes);
    showToast(message, 'success');
    return account;
  } catch (error) {
    showToast(error.message, 'error');
    return null;
  }
}

export async function deleteAdminAccount(account) {
  if (!window.confirm(`Delete the admin account "${account.username}"? They will be logged out at once.`)) return false;
  try {
    await api.del(`/admin/accounts/${account.id}`);
    showToast('Admin account deleted.', 'info');
    return true;
  } catch (error) {
    showToast(error.message, 'error');
    return false;
  }
}

// ---------- Registered citizens (Super Admin) ----------

export const fetchUsers = () => api.get('/admin/users');

export async function endUserSessions(email) {
  try {
    const { ended } = await api.del(`/admin/users/${encodeURIComponent(email)}/sessions`);
    showToast(`${email} logged out on ${ended} device(s).`, 'success');
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

export async function adminDeleteUser(email) {
  if (!window.confirm(`Delete the account ${email}?\n\nTheir used items, donor profile, ratings, site review and forum posts are deleted for good.`)) return false;
  try {
    await api.del(`/admin/users/${encodeURIComponent(email)}`);
    showToast('Account deleted: ' + email, 'success');
    loadData();
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

// ---------- Automatic backups (Super Admin) ----------

export const fetchServerBackups = () => api.get('/admin/backups');

export async function runServerBackup() {
  try {
    const made = await api.post('/admin/backups');
    showToast(`Backup saved on the server (${Math.round(made.sizeBytes / 1024)} KB).`, 'success');
    return made;
  } catch (error) {
    handleRemoteError(error);
    return null;
  }
}

export async function downloadServerBackup(name) {
  try {
    const backup = await api.get('/admin/backups/' + encodeURIComponent(name));
    downloadBlob(new Blob([JSON.stringify(backup)], { type: 'application/json' }), name);
  } catch (error) {
    handleRemoteError(error);
  }
}

export async function restoreServerBackup(backup) {
  const when = new Date(backup.createdAt).toLocaleString('en-IN');
  if (!window.confirm(`Restore the backup from ${when}?\n\nThis REPLACES the live website data (for everyone) with the data in that backup.`)) return false;
  try {
    const { counts } = await api.post(`/admin/backups/${encodeURIComponent(backup.name)}/restore`);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    showToast(`Restored ${total} records from ${when}.`, 'success');
    await loadData();
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

// ---------- A citizen's own profile ----------

export const fetchMyAccount = () => api.get('/me');

export function openDeleteAccount() {
  setState({ modals: { ...getState().modals, login: null, deleteAccount: { nonce: Date.now() } } });
}

/**
 * Deletes the signed-in person's profile. Resolves to 'done', 'reauth' (they must sign in
 * with Google again first) or 'error'.
 */
export async function deleteMyAccount(confirmEmail) {
  try {
    await api.post('/me/delete', { confirmEmail });
    setState({ loggedInUser: null, deleteAfterLogin: false, modals: { ...getState().modals, deleteAccount: null } });
    showToast('Your profile and everything linked to it has been deleted.', 'success');
    loadData();
    return 'done';
  } catch (error) {
    if (error.code === 'reauth_required') return 'reauth';
    showToast(error.message, 'error');
    return 'error';
  }
}

/** Signs out and opens Google sign-in; after signing in again, the delete box reopens. */
export async function reverifyForDelete() {
  await logout({ quiet: true });
  setState({ deleteAfterLogin: true, modals: { ...getState().modals, deleteAccount: null, login: { nonce: Date.now() } } });
  showToast('Sign in with Google again to confirm it is you.', 'info');
}
