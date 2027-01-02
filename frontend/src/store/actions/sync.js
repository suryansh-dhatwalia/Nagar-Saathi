import { DEFAULT_AD_PRICING, FEATURE_DEFAULTS } from '../../constants/content';
import { api, setAdminToken } from '../../lib/api';
import { buildCategories } from '../../lib/categories';
import { cmsFromSettings } from '../../lib/cms';
import { DEFAULT_GOOGLE_CLIENT_ID } from '../../lib/config';
import { getState, setState } from '../store';
import { showToast } from './toast';

/**
 * Keeps the website's state in step with the server.
 *  - loadData() fetches everything the current viewer may see (public, signed-in user, admin).
 *  - Admin changes are applied to the screen at once and saved in the background
 *    (adminSave / adminRemove / adminSetting / adminSync). If a save fails, the error is
 *    shown and the data is reloaded from the server, so the screen never shows unsaved data.
 */

const arr = (value) => (Array.isArray(value) ? value : []);

/** Same listing clean-up the original app did on load: drop demo rows, follow category renames. */
function normalizeListings(listings, categories) {
  return arr(listings)
    .filter((l) => !l.isDemo)
    .map((l) => {
      const renamed = categories.find((x) => x.key === l.category && x.name !== x.key);
      return renamed ? { ...l, category: renamed.name } : l;
    });
}

function applyData(data) {
  const settings = data.settings || {};
  const overrides = settings.categoryOverrides && typeof settings.categoryOverrides === 'object' ? settings.categoryOverrides : {};
  const categories = buildCategories(overrides);
  const s = getState();
  const names = new Set(categories.map((c) => c.name));
  setState({
    loggedInUser: signedInUser(data.meta, s.loggedInUser),
    listings: normalizeListings(data.listings, categories),
    jobSeekers: arr(data.jobSeekers),
    welfareSubmissions: arr(data.welfareSubmissions),
    emergencyContacts: arr(data.emergencyContacts),
    serviceCentres: arr(data.serviceCentres),
    newsItems: arr(data.newsItems),
    ads: arr(data.ads),
    contributors: arr(data.contributors),
    communityPosts: arr(data.communityPosts),
    inquiries: arr(data.inquiries),
    highlights: arr(data.highlights),
    testimonials: arr(data.testimonials),
    siteReviews: arr(data.siteReviews),
    suggestions: arr(data.suggestions),
    market: arr(data.market),
    adPricing: { ...DEFAULT_AD_PRICING, ...(settings.adPricing || {}) },
    settings: { ...FEATURE_DEFAULTS, ...(settings.features || {}) },
    categoryOverrides: overrides,
    categories,
    // CMS: site content, cities, localities, city guide, editable lists, sub-categories.
    ...cmsFromSettings(settings),
    adminAccount: (data.meta && data.meta.adminAccount) || null,
    mistriContact: settings.mistriContact || {},
    googleClientId: String((data.meta && data.meta.googleClientId) || settings.googleClientId || DEFAULT_GOOGLE_CLIENT_ID).trim(),
    lastBackupAt: settings.lastBackupAt || null,
    lastAutoBackupAt: settings.lastAutoBackupAt || null,
    adminLog: arr(data.adminLog),
    serverMeta: data.meta || s.serverMeta,
    directory: names.has(s.directory.category) || s.directory.category === 'ALL' ? s.directory : { ...s.directory, category: 'ALL', subCat: 'ALL' },
    dataStatus: 'ready',
    dataVersion: s.dataVersion + 1,
  });
}

/** The signed-in user as the server sees it (the session cookie), keeping the saved photo. */
function signedInUser(meta, current) {
  const user = meta && meta.user;
  if (!meta) return current;
  if (!user) return null;
  if (current && current.email === user.email) return current;
  return { name: user.name || user.email.split('@')[0], email: user.email, picture: user.picture || '', verified: true, via: 'google' };
}

let loading = null;

/** Fetches all data for the current viewer. Concurrent calls share one request. */
export function loadData() {
  if (!loading) {
    loading = api
      .get('/data')
      .then((data) => {
        applyData(data);
        return true;
      })
      .catch((error) => {
        if (getState().dataStatus !== 'ready') setState({ dataStatus: 'error' });
        showToast(error.message || 'Could not load data from the server.', 'error');
        return false;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

/** Shows a failed server call to the user and puts the screen back in step with the server. */
export function handleRemoteError(error) {
  if (error && error.code === 'admin_auth') {
    setAdminToken('');
    setState({ isAdminUnlocked: false, adminAccount: null });
    showToast('Your admin session has ended. Please log in again.', 'error');
    loadData();
    return;
  }
  if (error && error.code === 'user_auth') {
    setState({ loggedInUser: null });
    showToast('Please sign in with Google again.', 'error');
    return;
  }
  showToast((error && error.message) || 'Could not save. Please try again.', 'error');
  loadData();
}

/** Runs a background server call; on failure shows the error and reloads. Resolves to the result or null. */
export const remote = (promise) => promise.catch((error) => {
  handleRemoteError(error);
  return null;
});

const enc = encodeURIComponent;

export const adminSave = (collection, record) => remote(api.put(`/admin/collections/${collection}/${enc(record.id)}`, record));
export const adminRemove = (collection, id) => remote(api.del(`/admin/collections/${collection}/${enc(id)}`));
export const adminSetting = (key, value) => remote(api.put(`/admin/settings/${key}`, { value }));

/**
 * Saves the difference between two versions of a collection: records that are new or
 * changed (a different object) are saved, records that disappeared are deleted.
 */
export function adminSync(collection, before, after) {
  const old = new Map(before.map((r) => [r.id, r]));
  const now = new Map(after.map((r) => [r.id, r]));
  after.forEach((record) => {
    if (old.get(record.id) !== record) adminSave(collection, record);
  });
  before.forEach((record) => {
    if (!now.has(record.id)) adminRemove(collection, record.id);
  });
}

/**
 * Guards a form against double submission while its request is in flight.
 * Returns false at once if the same form is already being sent.
 */
const inFlight = new Set();
export async function submitOnce(key, fn) {
  if (inFlight.has(key)) return false;
  inFlight.add(key);
  try {
    return await fn();
  } finally {
    inFlight.delete(key);
  }
}
