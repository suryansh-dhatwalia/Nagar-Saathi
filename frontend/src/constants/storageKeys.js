/**
 * localStorage / sessionStorage keys.
 * Site data now lives on the server; the browser only keeps the chosen city, the signed-in
 * user's session, the contributor name, weather cache and a few UI preferences. The data
 * keys below are still needed to read old browser backups and to migrate a browser's
 * existing data to the server (Admin → Backup).
 */
export const KEYS = {
  activeCity: 'nagarsaathi_active_city',
  listings: 'nagarsaathi_listings_v1',
  emergency: 'nagarsaathi_emergency_v1',
  centres: 'nagarsaathi_centres_v1',
  jobSeekers: 'nagarsaathi_jobseekers_v1',
  news: 'nagarsaathi_news_v1',
  ads: 'nagarsaathi_ads_v1',
  adPricing: 'nagarsaathi_ad_pricing_v1',
  contributors: 'nagarsaathi_contributors_v1',
  community: 'nagarsaathi_community_v1',
  welfare: 'nagarsaathi_welfare_v1',
  loggedUser: 'nagarsaathi_logged_user_v1',
  activeContributorHandle: 'nagarsaathi_active_contrib_handle',
  inquiries: 'nagarsaathi_inquiries_v1',

  categories: 'nagarsaathi_categories_v1',
  garmentOptions: 'nagarsaathi_garment_options_v1',
  mistriContact: 'nagarsaathi_mistri_contact_v1',
  backupMeta: 'nagarsaathi_last_backup_v1',
  adminPassword: 'nagarsaathi_admin_pw_v1',
  adminLog: 'nagarsaathi_admin_log_v1',
  highlights: 'nagarsaathi_highlights_v1',
  siteReviews: 'nagarsaathi_site_reviews_v1',
  suggestions: 'nagarsaathi_suggestions_v1',
  suggestionRate: 'nagarsaathi_sug_rate',
  testimonials: 'nagarsaathi_testimonials_v1',
  googleClientId: 'nagarsaathi_google_client_v1',
  settings: 'nagarsaathi_settings_v1',
  market: 'nagarsaathi_market_v1',
  analytics: 'nagarsaathi_analytics_v1',
  analyticsSession: 'nagarsaathi_analytics_session', // sessionStorage
  geoPrefix: 'nagarsaathi_geo_',
  userToken: 'nagarsaathi_user_session_v1', // old session token (now an HttpOnly cookie); removed on load
};

/** Every key that belongs to the app starts with this prefix (used by backup/restore). */
export const KEY_PREFIX = 'nagarsaathi';
