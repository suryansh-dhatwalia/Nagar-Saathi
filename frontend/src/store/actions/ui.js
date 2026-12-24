import { CAT } from '../../constants/categories';
import { categoryKey } from '../../lib/categories';
import { trackAnalytics } from '../../lib/analytics';
import { isProfileAd, adIsActive } from '../../lib/ads';
import { DIRECTORY_FILTERS_RESET } from '../initialState';
import { getState, setState } from '../store';
import { showToast } from './toast';

let nonceCounter = 0;
const nextNonce = () => ++nonceCounter;

// ---------- Modals ----------

/** Opens a modal. `payload` is merged into the open value together with a fresh nonce. */
export function openModal(name, payload = {}) {
  setState({ modals: { ...getState().modals, [name]: { ...payload, nonce: nextNonce() } } });
}

export function closeModal(name) {
  setState({ modals: { ...getState().modals, [name]: null } });
}

export const openLoginModal = () => openModal('login');
export const openAdvertiseModal = () => openModal('advertise');
export const openLegalModal = (type) => setState({ modals: { ...getState().modals, legal: type } });
export const openWelfareModal = (type) => openModal('welfare', { type });
export const openJobSeekerModal = () => openModal('jobSeekerForm');
export const openServiceModal = () => openModal('serviceForm');

function randomActiveProfileAdId() {
  const profileAds = getState().ads.filter((a) => isProfileAd(a) && adIsActive(a));
  const picked = profileAds[Math.floor(Math.random() * profileAds.length)];
  return picked ? picked.id : null;
}

export function openListingProfile(id) {
  const item = getState().listings.find((l) => l.id === id);
  if (!item) return;
  trackAnalytics('profile', item.name || item.category, item.category || '');
  setState({ modals: { ...getState().modals, profile: { kind: 'listing', id, adId: randomActiveProfileAdId(), nonce: nextNonce() } } });
}

export function openJobSeekerProfile(id) {
  if (!getState().jobSeekers.some((j) => j.id === id)) return;
  setState({ modals: { ...getState().modals, profile: { kind: 'jobseeker', id, adId: randomActiveProfileAdId(), nonce: nextNonce() } } });
}

/** Opens a profile from a shared `#listing=<id>` / `#jobseeker=<id>` link. */
export function openProfileFromHash() {
  const match = window.location.hash.match(/^#(listing|jobseeker)=(.+)$/);
  if (!match) return;
  const id = decodeURIComponent(match[2]);
  const s = getState();
  if (match[1] === 'listing' && s.listings.some((l) => l.id === id)) openListingProfile(id);
  if (match[1] === 'jobseeker' && s.jobSeekers.some((j) => j.id === id)) openJobSeekerProfile(id);
}

// ---------- Navigation ----------

/** Shows a top-level page. `subFilter` pre-selects a City Guide tab. */
export function switchTab(tabName, subFilter = null) {
  trackAnalytics('page', tabName);
  const patch = { activeTab: tabName };
  if (tabName === 'directory') patch.directoryShuffle = getState().directoryShuffle + 1;
  if (tabName === 'cityguide' && subFilter) patch.cityGuideFilter = subFilter;
  setState(patch);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function switchAdminSubTab(subTab) {
  setState({ adminSubTab: subTab });
}

/** Opens the admin page on a given sub-tab (used by the "Admin: …" shortcut buttons). */
export function openAdminAt(subTab) {
  switchTab('admin');
  switchAdminSubTab(subTab);
}

export function switchActiveCity(cityName) {
  setState({ activeCity: cityName || 'Tinsukia' });
  showToast(`Active location set to ${getState().activeCity}`, 'info');
}

export function toggleTheme() {
  setState({ theme: getState().theme === 'dark' ? 'light' : 'dark' });
}

export function cycleNewsBanner() {
  const { newsItems, newsBannerIndex } = getState();
  if (newsItems.length === 0) return;
  setState({ newsBannerIndex: (newsBannerIndex + 1) % newsItems.length });
}

// ---------- Directory ----------

export function setDirectoryFilters(patch) {
  const s = getState();
  const next = { ...s.directory, ...patch };
  // The specialization filter is Doctors-only.
  if (categoryKey(s.categories, next.category) !== CAT.DOCTORS) next.doctorSub = 'ALL';
  setState({ directory: next, directoryShuffle: s.directoryShuffle + 1 });
}

export function reshuffleDirectory() {
  setState({ directoryShuffle: getState().directoryShuffle + 1 });
}

export function resetDirectoryFilters() {
  setState({ directory: { ...DIRECTORY_FILTERS_RESET }, directoryShuffle: getState().directoryShuffle + 1 });
}

/** Category tile / banner click: open Find Services filtered to that category. */
export function filterByCategory(categoryName) {
  switchTab('directory');
  setDirectoryFilters({ category: categoryName });
}

/** Home search bar: open Find Services with the query in its search box and other filters cleared. */
export function searchDirectory(query) {
  switchTab('directory');
  setState({ directory: { ...DIRECTORY_FILTERS_RESET, search: query.trim() } });
}
