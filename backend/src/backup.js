import { ADMIN_SETTINGS, COLLECTIONS, COLLECTION_NAMES, HttpError, ID_PATTERN } from './collections.js';

/**
 * Backup files.
 *  - Server backup (type "nagarsaathi-server-backup", version 2): every table, made by
 *    Admin → Backup → Download on the live site.
 *  - Browser backup (type "nagarsaathi-full-backup", version 1): the file the website made
 *    before the server existed (raw localStorage values). Restoring one is how existing
 *    data moves into the database.
 */

export async function exportBackup(repo) {
  const collections = {};
  for (const name of COLLECTION_NAMES) collections[name] = await repo.list(name);
  const reviews = await repo.reviewsByListing();
  collections.listings = collections.listings.map((l) => ({ ...l, reviews: reviews.get(l.id) || [] }));
  return {
    type: 'nagarsaathi-server-backup',
    version: 2,
    createdAt: new Date().toISOString(),
    collections,
    settings: await repo.getSettings(ADMIN_SETTINGS),
    adminLog: await repo.readLog(100000),
    analytics: await repo.readAnalytics(1000000),
  };
}

// Browser backup keys → collections / settings.
const LEGACY_COLLECTIONS = {
  nagarsaathi_listings_v1: 'listings',
  nagarsaathi_emergency_v1: 'emergencyContacts',
  nagarsaathi_centres_v1: 'serviceCentres',
  nagarsaathi_jobseekers_v1: 'jobSeekers',
  nagarsaathi_news_v1: 'newsItems',
  nagarsaathi_ads_v1: 'ads',
  nagarsaathi_contributors_v1: 'contributors',
  nagarsaathi_community_v1: 'communityPosts',
  nagarsaathi_welfare_v1: 'welfareSubmissions',
  nagarsaathi_inquiries_v1: 'inquiries',
  nagarsaathi_highlights_v1: 'highlights',
  nagarsaathi_site_reviews_v1: 'siteReviews',
  nagarsaathi_suggestions_v1: 'suggestions',
  nagarsaathi_testimonials_v1: 'testimonials',
  nagarsaathi_market_v1: 'market',
};
const LEGACY_SETTINGS = {
  nagarsaathi_ad_pricing_v1: 'adPricing',
  nagarsaathi_categories_v1: 'categoryOverrides',
  nagarsaathi_garment_options_v1: 'garmentOptions',
  nagarsaathi_mistri_contact_v1: 'mistriContact',
  nagarsaathi_settings_v1: 'features',
};

const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Legacy category renames the original website applied when loading listings. */
function migrateLegacyListing(listing) {
  let category = listing.category;
  if (category === 'LIC Agents') category = 'Life Insurance';
  if (category === 'Food Catering') category = listing.providerName === 'Gift Hampers Curator' ? 'Gift Hampers Curator' : 'Home Bakers';
  return category === listing.category ? listing : { ...listing, category };
}

/** Converts either backup format to { collections, settings, adminLog, analytics }. */
export function normalizeBackup(payload) {
  if (payload && payload.type === 'nagarsaathi-server-backup' && payload.collections) {
    return {
      collections: payload.collections,
      settings: payload.settings || {},
      adminLog: Array.isArray(payload.adminLog) ? payload.adminLog : [],
      analytics: Array.isArray(payload.analytics) ? payload.analytics : [],
    };
  }
  if (payload && payload.type === 'nagarsaathi-full-backup' && payload.data && typeof payload.data === 'object') {
    const data = payload.data;
    const collections = {};
    for (const [key, name] of Object.entries(LEGACY_COLLECTIONS)) {
      const value = parse(data[key]);
      if (Array.isArray(value)) collections[name] = value;
    }
    if (collections.listings) collections.listings = collections.listings.filter((l) => l && !l.isDemo).map(migrateLegacyListing);
    const settings = {};
    for (const [key, name] of Object.entries(LEGACY_SETTINGS)) {
      const value = parse(data[key]);
      if (value != null) settings[name] = value;
    }
    // Stored as a plain string, not JSON.
    if (typeof data.nagarsaathi_google_client_v1 === 'string' && data.nagarsaathi_google_client_v1.trim()) {
      settings.googleClientId = data.nagarsaathi_google_client_v1.trim();
    }
    const log = parse(data.nagarsaathi_admin_log_v1);
    const analytics = parse(data.nagarsaathi_analytics_v1);
    return { collections, settings, adminLog: Array.isArray(log) ? log : [], analytics: Array.isArray(analytics) ? analytics : [] };
  }
  throw new HttpError(400, 'This is not a NagarSaathi backup file.');
}

const isRecord = (r) => r && typeof r === 'object' && ID_PATTERN.test(String(r.id || ''));

/**
 * Replaces the data in every collection present in the backup (collections missing from
 * the file are left as they are). Runs in one transaction: all or nothing.
 * Returns counts per collection and the number of records skipped as invalid.
 */
export async function restoreBackup(repo, payload) {
  const backup = normalizeBackup(payload);
  const counts = {};
  let skipped = 0;

  await repo.tx(async (q) => {
    for (const name of COLLECTION_NAMES) {
      const records = backup.collections[name];
      if (!Array.isArray(records)) continue;
      if (name === 'listings') await q('DELETE FROM listing_reviews');
      await q(`DELETE FROM ${COLLECTIONS[name].table}`);
      const seen = new Set();
      let count = 0;
      for (const [index, record] of records.entries()) {
        if (!isRecord(record) || seen.has(record.id)) {
          skipped += 1;
          continue;
        }
        seen.add(record.id);
        try {
          await repo.upsert(name, record, { q });
          // Highlights are shown in manual order: keep the order the file lists them in.
          if (name === 'highlights') await q('UPDATE highlights SET position = $1 WHERE id = $2', [index, record.id]);
          count += 1;
        } catch (error) {
          if (error instanceof HttpError) {
            skipped += 1;
            continue;
          }
          throw error;
        }
        if (name === 'listings' && Array.isArray(record.reviews)) {
          for (const review of record.reviews) {
            if (!isRecord(review) || !review.userEmail) continue;
            const rating = Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5)));
            await repo.addListingReview(record.id, { ...review, rating, userEmail: String(review.userEmail).toLowerCase() }, q);
          }
        }
      }
      counts[name] = count;
    }

    for (const [key, value] of Object.entries(backup.settings)) {
      // The automatic-backup schedule stays as it is on this server.
      if (ADMIN_SETTINGS.includes(key) && key !== 'lastAutoBackupAt' && value != null) await repo.setSetting(key, value, q);
    }

    if (backup.adminLog.length) {
      await q('DELETE FROM admin_log');
      // Oldest first, so the newest entries get the highest ids.
      for (const entry of [...backup.adminLog].reverse()) {
        if (!entry || Number.isNaN(Date.parse(entry.t))) continue;
        await q('INSERT INTO admin_log (at, action, detail, actor) VALUES ($1::timestamptz, $2, $3, $4)', [
          entry.t,
          String(entry.a || '').slice(0, 80),
          String(entry.d || '').slice(0, 240),
          String(entry.u || '').slice(0, 80),
        ]);
      }
    }

    const events = backup.analytics.filter((e) => e && typeof e.type === 'string' && !Number.isNaN(Date.parse(e.time)));
    await repo.addAnalytics(events.map(cleanEvent), q);
  });

  return { counts, skipped };
}

export function cleanEvent(e) {
  return {
    type: String(e.type).slice(0, 40),
    label: String(e.label || '').slice(0, 100),
    detail: String(e.detail || '').slice(0, 160),
    time: new Date(e.time).toISOString(),
    session: String(e.session || '').slice(0, 80),
  };
}
