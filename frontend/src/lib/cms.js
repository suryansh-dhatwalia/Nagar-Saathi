import { DEFAULT_GARMENT_OPTIONS } from '../constants/categories';
import {
  CENTRE_CATEGORIES,
  CITY_GUIDE_DATA,
  CITY_OPTIONS,
  DEFAULT_CITY,
  DIRECTORY_LOCALITIES,
  DOCTOR_SPECIALIZATIONS,
  FORUM_CATEGORIES,
  NEWS_TAGS,
} from '../constants/content';
import defaultLogo from '../assets/logo.png';

/**
 * Website content managed in the admin panel (CMS). Each part is a server setting; until the
 * admin saves one, the built-in default below is used, so the site looks as it always did.
 */

export const DEFAULT_LOGO = defaultLogo;

export const DEFAULT_SITE_CONTENT = Object.freeze({
  siteName: 'NagarSaathi',
  tagline: 'Your city. Your saathi.',
  logo: '', // data URL uploaded in the CMS; '' = the built-in logo
  helpdeskEmail: 'nagarsaathi.in@gmail.com',
  helpdeskPhone: '',
  whatsapp: '',
  address: '',
  footerAbout:
    'Your hyperlocal city information portal starting in Tinsukia, Assam and built to scale across cities. Find verified Doctors, Physiotherapists, Rent a Car, Car Drivers, Technicians, Authorised Service Centres, City News, and Job Seekers.',
  footerNote: 'Built for Citizens, Employers & Local Businesses.',
  copyright: 'NagarSaathi City Portal (Default: Tinsukia). All rights reserved.',
  facebook: '',
  instagram: '',
  youtube: '',
  twitter: '',
  announcementOn: false,
  announcementText: '',
  announcementLink: '',
  seoTitle: 'NagarSaathi — Tinsukia City Services, Jobs, News & Directory',
  seoDescription:
    'NagarSaathi: find trusted doctors, hospitals, schools, electricians, jobs, blood donors, local news and city services in Tinsukia, Assam — all in one place.',
});

/** City picker. `live: false` cities say "Coming Soon". */
export const DEFAULT_CITIES = CITY_OPTIONS.map((c) => ({
  value: c.value,
  label: c.label.replace(/\s*\((Default|Coming Soon)\)\s*$/, ''),
  live: c.value === DEFAULT_CITY,
}));

export const DEFAULT_LOCALITIES = { [DEFAULT_CITY]: DIRECTORY_LOCALITIES.map((l) => l.value) };

export const DEFAULT_CITY_GUIDE = CITY_GUIDE_DATA.map((item, index) => ({ id: 'cg-' + (index + 1), city: DEFAULT_CITY, ...item }));

export const CITY_GUIDE_TYPES = [
  { value: 'places', label: 'Famous Places' },
  { value: 'markets', label: 'Markets & Shopping' },
  { value: 'govt', label: 'Govt Offices' },
];

export const DEFAULT_LISTS = Object.freeze({
  newsTags: NEWS_TAGS,
  centreCategories: CENTRE_CATEGORIES,
  forumCategories: FORUM_CATEGORIES,
  quickSearches: [
    'doctor in tinsukia | Doctors in Tinsukia',
    'dentist | Dentist & Dental Clinics',
    'physiotherapist | Physiotherapists',
    'rent a car | Rent a Car & Drivers',
    'servant | Domestic Servants & Helpers',
  ],
});

/** Editable lists, in the order the CMS shows them. */
export const LIST_INFO = {
  newsTags: { title: '📰 News tags', help: 'Tags for news posts and the News page filter. "Others" collects any untagged news.', placeholder: 'e.g. Sports' },
  centreCategories: { title: '🏢 Service Centre categories', help: 'Groups on the Service Centres page.', placeholder: 'e.g. Water Purifiers' },
  forumCategories: { title: '🗣️ Community Forum categories', help: 'Issue types people pick when posting.', placeholder: 'e.g. Street Dogs' },
  quickSearches: { title: '🔎 Footer quick searches', help: 'Write "search words | link text", e.g. "dentist | Dentist & Dental Clinics".', placeholder: 'search words | link text' },
};

/** Sub-categories per category key. Any category can have them (one list each). */
export const DEFAULT_SUBCATEGORIES = Object.freeze({
  Doctors: DOCTOR_SPECIALIZATIONS,
  'Readymade Garments': DEFAULT_GARMENT_OPTIONS,
});

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const stringList = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : null);

/** Turns the server settings into the CMS state (defaults where nothing was saved). */
/**
 * Categories shown on the home page under the ad banners, in this order (category keys, i.e. the
 * original names). The rest appear after "View all categories". Admin: Directory → Home Categories.
 */
export const DEFAULT_HOME_CATEGORIES = [
  'Internet Service Provider', 'Home Bakers', 'Sweeper', 'Car Drivers', 'CCTV, Security & Automation',
  'Pest Control', 'Milkman', 'Reel Makers', 'Pandit / Hindu Priest', 'Cameraman',
  'Doctors', 'Pharmacy', 'Hospitals', 'Technicians', 'Electronics Shops',
  'Rent a Car', 'Readymade Garments', 'Schools', 'Physiotherapist', 'Movers and Packers',
];

/** Coming Soon mode (Admin → Site Controls). While on, only people with the preview link see the site. */
export const DEFAULT_COMING_SOON = {
  enabled: false,
  title: 'Coming Soon',
  message: 'Your city’s new home for trusted local services, news, jobs and help is almost ready. We are adding the final touches: see you very soon!',
  launchText: '',
};

export function cmsFromSettings(settings = {}) {
  const lists = {};
  Object.keys(DEFAULT_LISTS).forEach((key) => {
    lists[key] = stringList(settings[key]) || [...DEFAULT_LISTS[key]];
  });
  // Older sites kept the garment types in "garmentOptions".
  const legacyGarments = stringList(settings.garmentOptions);
  const subCategories = isObject(settings.subCategories)
    ? Object.fromEntries(Object.entries(settings.subCategories).map(([k, v]) => [k, stringList(v) || []]).filter(([, v]) => v.length))
    : { ...DEFAULT_SUBCATEGORIES, ...(legacyGarments ? { 'Readymade Garments': legacyGarments } : {}) };
  const cities = Array.isArray(settings.cities) && settings.cities.length
    ? settings.cities.filter((c) => c && c.value).map((c) => ({ value: String(c.value), label: String(c.label || c.value), live: c.live !== false }))
    : DEFAULT_CITIES;
  const savedModes = isObject(settings.subCategoryModes) ? settings.subCategoryModes : {};
  const subCategoryModes = { ...DEFAULT_SUBCATEGORY_MODES };
  Object.entries(savedModes).forEach(([k, v]) => {
    if (v === 'single' || v === 'multi') subCategoryModes[k] = v;
  });
  return {
    siteContent: { ...DEFAULT_SITE_CONTENT, ...(isObject(settings.siteContent) ? settings.siteContent : {}) },
    cities,
    localities: isObject(settings.localities) ? settings.localities : DEFAULT_LOCALITIES,
    cityGuide: Array.isArray(settings.cityGuide) ? settings.cityGuide : DEFAULT_CITY_GUIDE,
    lists,
    subCategories,
    subCategoryModes,
    homeCategories: stringList(settings.homeCategories) || [...DEFAULT_HOME_CATEGORIES],
    comingSoon: { ...DEFAULT_COMING_SOON, ...(isObject(settings.comingSoon) ? settings.comingSoon : {}) },
    previewKey: typeof settings.previewKey === 'string' ? settings.previewKey : '',
  };
}

/** "dentist | Dentist & Dental Clinics" → ['dentist', 'Dentist & Dental Clinics']. */
export function parseQuickSearch(line) {
  const [query, label] = String(line).split('|').map((s) => s.trim());
  return [query, label || query];
}

/** City picker label: "Dibrugarh, Assam (Coming Soon)". */
export const cityLabel = (city, isDefault) => city.label + (isDefault ? ' (Default)' : city.live ? '' : ' (Coming Soon)');

/** Sub-categories for one category key ([] = none). */
export const subCategoriesOf = (subCategories, key) => (subCategories && subCategories[key]) || [];

/**
 * How people choose a category's sub-categories, set per category in Admin → Sub-categories:
 *   'single' → a dropdown, pick one (saved as subCategory), e.g. a doctor's specialization;
 *   'multi'  → checkboxes, tick all that apply (saved as garmentItems), e.g. the items a shop sells.
 * Doctors start as a dropdown; every other category starts with checkboxes.
 */
export const DEFAULT_SUBCATEGORY_MODES = { Doctors: 'single' };
export const subCategoryMode = (modes, key) => (modes && modes[key]) || DEFAULT_SUBCATEGORY_MODES[key] || 'multi';
export const subCategoryIsSingle = (modes, key) => subCategoryMode(modes, key) === 'single';

/** The label above the sub-category choice. */
export function subCategoryLabel(modes, key) {
  if (key === 'Doctors') return subCategoryIsSingle(modes, key) ? '🩺 Doctor Sub-Category / Specialization' : '🩺 Specializations (tick all that apply)';
  if (key === 'Readymade Garments') return subCategoryIsSingle(modes, key) ? 'Main item you sell' : 'Items you sell (tick all that apply)';
  return subCategoryIsSingle(modes, key) ? 'Sub-Category / Type' : 'Sub-categories (tick all that apply)';
}

/**
 * Everything a listing is tagged with: the ticked item types, or the one specialization. Listings
 * saved while garments used a dropdown have a single subCategory; it counts as one ticked item.
 */
export function subTagsOf(item) {
  if (!item) return [];
  const items = Array.isArray(item.garmentItems) ? item.garmentItems.filter((v) => typeof v === 'string' && v) : [];
  if (items.length) return items;
  return item.subCategory ? [item.subCategory] : [];
}
