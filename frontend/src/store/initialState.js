import { DEFAULT_AD_PRICING, DEFAULT_CITY, FEATURE_DEFAULTS } from '../constants/content';
import { KEYS } from '../constants/storageKeys';
import { buildCategories } from '../lib/categories';
import { cmsFromSettings } from '../lib/cms';
import { DEFAULT_GOOGLE_CLIENT_ID } from '../lib/config';
import { todayStr } from '../lib/dates';
import { readJSONOr, readString } from '../lib/storage';

/**
 * Site data comes from the server (see actions/sync.js → loadData). Until it arrives the
 * lists are empty. The browser keeps only per-device choices: city, signed-in user and
 * contributor name.
 */
function emptyData() {
  return {
    listings: [],
    emergencyContacts: [],
    serviceCentres: [],
    jobSeekers: [],
    newsItems: [],
    ads: [],
    adPricing: { ...DEFAULT_AD_PRICING },
    contributors: [],
    communityPosts: [],
    welfareSubmissions: [],
    inquiries: [],
    highlights: [],
    siteReviews: [],
    suggestions: [],
    testimonials: [],
    market: [],
    adminLog: [],
  };
}

function loadDeviceState() {
  const user = readJSONOr(KEYS.loggedUser, null);
  return {
    activeCity: readString(KEYS.activeCity, '') || DEFAULT_CITY,
    // Shown until the server answers; loadData() then keeps it only if the session cookie is valid.
    loggedInUser: user,
    currentContributorHandle: readString(KEYS.activeContributorHandle, ''),
  };
}

export const emptyAdForm = () => ({
  title: '',
  cta: '',
  placement: 'both',
  start: todayStr(),
  duration: '1',
  customEnd: '',
  advertiser: '',
  imageData: '',
  fileInputKey: 0,
});

export const DIRECTORY_FILTERS_RESET = { search: '', category: 'ALL', subCat: 'ALL', locality: 'ALL' };

export function createInitialState() {
  return {
    ...emptyData(),
    ...loadDeviceState(),

    // Settings managed by the admin (from the server).
    categoryOverrides: {},
    categories: buildCategories({}),
    settings: { ...FEATURE_DEFAULTS },
    mistriContact: {},
    googleClientId: DEFAULT_GOOGLE_CLIENT_ID,
    lastBackupAt: null,
    lastAutoBackupAt: null,
    ...cmsFromSettings({}),
    adminAccount: null, // { username, name, role, roleName, permissions } while an admin is signed in

    // Server sync status.
    dataStatus: 'loading', // 'loading' | 'ready' | 'error'
    dataVersion: 0, // bumped each time data is (re)loaded from the server
    serverMeta: { admin: false, adminPasswordSet: true, adminSetupAllowed: false },

    // Session / UI state (never persisted).
    theme: 'light',
    activeTab: typeof window !== 'undefined' && /^\/admin\/?$/.test(window.location.pathname) ? 'admin' : 'home',
    adminSubTab: 'dashboard',
    cityGuideFilter: 'all',
    newsFilter: 'ALL',
    bloodFilter: 'ALL',
    newsBannerIndex: 0,
    clockTick: 0, // bumped hourly so date-based views (ad schedules) re-render
    directory: { ...DIRECTORY_FILTERS_RESET },
    directoryShuffle: 0,
    isAdminUnlocked: false,
    sellAfterLogin: false,
    donorAfterLogin: false, // "Become a Donor" pressed while signed out
    photoViewer: null, // { photos: string[], index } while a photo is shown full screen
    deleteAfterLogin: false, // "Delete my profile" needs a fresh Google sign-in first
    adForm: emptyAdForm(),
    // Every modal is `null` when closed. Open values carry a `nonce` that changes on each open,
    // so always-mounted modals can re-run their "on open" logic.
    modals: {
      profile: null, // { kind: 'listing' | 'jobseeker', id, adId }
      jobSeekerForm: null, // { nonce }
      serviceForm: null, // { nonce }
      advertise: null, // { nonce }
      sell: null, // { nonce }
      marketDetail: null, // { id, photo }
      login: null, // { nonce }
      welfare: null, // { type, nonce }
      legal: null, // 'terms' | 'privacy' | 'verification'
      adminEdit: null, // { type, id }
      categoryDelete: null, // category key
      adDuration: null, // ad id
      contributorRequired: null, // { nonce }
      thankYou: null, // { name, handle }
      deleteAccount: null, // { nonce }
    },
    toasts: [],
  };
}
