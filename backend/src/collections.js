/**
 * Registry of the website's data collections and how each maps to its SQL table.
 *
 * Collection names are the website's state field names (listings, jobSeekers, ...), so the
 * API returns data in exactly the shape the website already uses.
 *   columns(record)   → the SQL columns copied out of the record on every write
 *   order             → SQL ORDER BY for lists (matches the order the website shows)
 *   publicWhere       → which rows anonymous visitors may read (null = admin only)
 *   publicFields      → the only fields anonymous visitors get (an allow-list; omit = all,
 *                       used only for content the admin writes). A function gets the record.
 *   ownerField        → field holding the owner's email: the owner gets their own full record
 *   redact(record, viewer) → masks what remains private (emails) after publicFields
 *   maxBytes          → largest accepted record (photos are stored inline as data URLs)
 */

export const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,80}$/;

const text = (value, max = 500) => (value == null ? '' : String(value)).slice(0, max);
const status = (value) => (['pending', 'approved', 'rejected'].includes(value) ? value : 'pending');
const intOr = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Math.round(Number(value)) : fallback);
const isoDateOrNull = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? value : null);

export function maskEmail(email) {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return '';
  return (user || '').slice(0, 2) + '***@' + domain;
}

export const pick = (o, fields) => Object.fromEntries(fields.filter((f) => o[f] !== undefined).map((f) => [f, o[f]]));

/** Every field the website itself writes for a service listing (category-specific ones included). */
export const LISTING_FIELDS = [
  'id', 'city', 'name', 'category', 'garmentItems', 'subCategory', 'schoolClasses', 'playhouseAvailable',
  'schoolEstablishedDate', 'cameraWorkType', 'cameraServices', 'driverDayAmount', 'astrologerClientVisit',
  'courierClientPickup', 'cinemaBookMyShow', 'cinemaSeatTypes', 'providerName', 'templeOpenTime',
  'templeCloseTime', 'templeDayClosed', 'templeBreakStart', 'templeBreakEnd', 'locality', 'phone', 'bio',
  'mapLink', 'photos', 'video', 'contributorHandle', 'status',
];
export const JOB_SEEKER_FIELDS = [
  'id', 'city', 'name', 'address', 'qualification', 'drivingLicence', 'phone', 'languages', 'pastJobInfo',
  'experienceYears', 'doingJobNow', 'status',
];
/** Blood donors: what the donor list shows. Help requests also show their need and notes. */
const WELFARE_PUBLIC = ['id', 'city', 'type', 'typeLabel', 'name', 'phone', 'bloodGroup', 'address', 'consent', 'approved', 'active', 'date', 'lastDonationDate'];
export const WELFARE_FIELDS = [...WELFARE_PUBLIC, 'extra', 'notes'];
const REVIEW_PUBLIC = ['id', 'userName', 'userEmail', 'rating', 'comment', 'date'];

const KB = 1024;
const MB = 1024 * KB;

export const COLLECTIONS = {
  listings: {
    table: 'listings',
    columns: (o) => ({
      city: text(o.city),
      name: text(o.name) || '—',
      category: text(o.category) || '—',
      sub_category: text(o.subCategory),
      locality: text(o.locality),
      phone: text(o.phone, 40),
      contributor_handle: text(o.contributorHandle, 80),
      status: status(o.status),
    }),
    order: 'created_at DESC',
    publicWhere: "status = 'approved'",
    // Reviews live in listing_reviews; they are attached on read, never stored in `data`.
    strip: ['reviews'],
    publicFields: LISTING_FIELDS,
    maxBytes: 8 * MB,
  },
  jobSeekers: {
    table: 'job_seekers',
    columns: (o) => ({
      city: text(o.city),
      name: text(o.name) || '—',
      phone: text(o.phone, 40),
      qualification: text(o.qualification),
      status: status(o.status),
    }),
    order: 'created_at DESC',
    publicWhere: "status = 'approved'",
    publicFields: JOB_SEEKER_FIELDS,
    maxBytes: 200 * KB,
  },
  welfareSubmissions: {
    table: 'welfare_submissions',
    columns: (o) => ({
      city: text(o.city),
      type: ['donate_blood', 'need_blood', 'need_help'].includes(o.type) ? o.type : 'need_help',
      name: text(o.name) || '—',
      phone: text(o.phone, 40),
      blood_group: text(o.bloodGroup, 10),
      consent: o.consent === true,
      // Donors are listed unless the admin turned them off; requests need approval.
      approved: o.type === 'donate_blood' ? o.approved !== false : o.approved === true,
      active: o.active !== false,
      last_donation_date: isoDateOrNull(o.lastDonationDate),
      owner_email: text(o.ownerEmail).toLowerCase(),
    }),
    order: 'created_at DESC',
    // Matches the home page: consenting donors, and approved help requests. Urgent blood
    // requests are only shown to the admin.
    publicWhere: "active AND ((type = 'donate_blood' AND consent AND approved) OR (type = 'need_help' AND approved))",
    // A donor's age and notes (`extra`, `notes`) stay private; help requests show what is needed.
    publicFields: (o) => (o.type === 'need_help' ? WELFARE_FIELDS : WELFARE_PUBLIC),
    // A signed-in donor also gets their own profile back, even when turned off, to manage it.
    ownerColumn: 'owner_email',
    ownerField: 'ownerEmail',
    maxBytes: 200 * KB,
  },
  emergencyContacts: {
    table: 'emergency_contacts',
    columns: (o) => ({ label: text(o.label) || '—', number: text(o.number, 40) }),
    order: 'created_at ASC',
    publicWhere: 'true',
    maxBytes: 50 * KB,
  },
  serviceCentres: {
    table: 'service_centres',
    columns: (o) => ({ city: text(o.city), name: text(o.name) || '—', brand: text(o.brand), category: text(o.category) }),
    order: 'created_at DESC',
    publicWhere: 'true',
    maxBytes: 100 * KB,
  },
  newsItems: {
    table: 'news_items',
    columns: (o) => ({ city: text(o.city), title: text(o.title) || '—', tag: text(o.tag, 80), published: o.published !== false }),
    order: 'created_at DESC',
    // Drafts are seen only in the admin panel.
    publicWhere: 'published',
    publicFields: ['id', 'city', 'title', 'source', 'tag', 'url', 'summary', 'date', 'image', 'published'],
    maxBytes: 600 * KB,
  },
  ads: {
    table: 'ads',
    columns: (o) => ({
      title: text(o.title),
      placement: text(o.placement, 20) || 'both',
      start_date: text(o.start, 10),
      end_date: text(o.end, 10),
    }),
    order: 'created_at DESC',
    publicWhere: 'true',
    // The advertiser's name is for the admin only.
    publicFields: ['id', 'title', 'cta', 'imageUrl', 'placement', 'start', 'end'],
    maxBytes: 4 * MB,
  },
  contributors: {
    table: 'contributors',
    columns: (o) => ({
      handle: text(o.handle, 80) || '—',
      name: text(o.name) || '—',
      phone: text(o.phone, 40),
      area: text(o.area),
      points: intOr(o.points),
      approved_count: intOr(o.approvedCount),
    }),
    order: 'created_at DESC',
    publicWhere: 'true',
    publicFields: ['id', 'handle', 'name', 'area', 'points', 'approvedCount', 'joinedDate'],
    maxBytes: 50 * KB,
  },
  communityPosts: {
    table: 'community_posts',
    columns: (o) => ({
      city: text(o.city),
      title: text(o.title) || '—',
      author_email: text(o.authorEmail).toLowerCase(),
      upvotes: intOr(o.upvotes, 1),
    }),
    order: 'created_at DESC',
    publicWhere: 'true',
    publicFields: ['id', 'city', 'title', 'category', 'area', 'desc', 'authorName', 'authorEmail', 'upvotes', 'date'],
    redact: (o, viewer) => (viewer.email && viewer.email === o.authorEmail ? o : { ...o, authorEmail: maskEmail(o.authorEmail) }),
    maxBytes: 100 * KB,
  },
  inquiries: {
    table: 'ad_inquiries',
    columns: (o) => ({ business: text(o.business), name: text(o.name), phone: text(o.phone, 40) }),
    order: 'created_at DESC',
    publicWhere: null,
    maxBytes: 50 * KB,
  },
  highlights: {
    table: 'highlights',
    columns: (o) => ({ active: o.active !== false }),
    order: 'position ASC, created_at DESC',
    publicWhere: 'true',
    maxBytes: 50 * KB,
  },
  testimonials: {
    table: 'testimonials',
    columns: (o) => ({ active: o.active !== false }),
    order: 'created_at DESC',
    publicWhere: 'true',
    maxBytes: 50 * KB,
  },
  siteReviews: {
    table: 'site_reviews',
    columns: (o) => ({
      email: text(o.email).toLowerCase() || '—',
      rating: Math.min(5, Math.max(1, intOr(o.rating, 5))),
      hidden: o.hidden === true,
    }),
    order: 'created_at ASC',
    publicWhere: 'NOT hidden',
    publicFields: ['id', 'name', 'email', 'rating', 'text', 'ts', 'hidden'],
    redact: (o, viewer) => (viewer.email && viewer.email === o.email ? o : { ...o, email: maskEmail(o.email) }),
    maxBytes: 50 * KB,
  },
  suggestions: {
    table: 'suggestions',
    columns: (o) => ({ type: text(o.type, 80), read: o.read === true }),
    order: 'created_at DESC',
    publicWhere: null,
    maxBytes: 50 * KB,
  },
  market: {
    table: 'market_items',
    columns: (o) => ({
      seller_email: text(o.email).toLowerCase() || '—',
      name: text(o.name) || '—',
      price: Math.max(1, intOr(o.price, 1)),
      status: status(o.status),
    }),
    order: 'created_at DESC',
    publicWhere: "status = 'approved'",
    // Signed-in sellers also see their own pending/rejected items.
    ownerColumn: 'seller_email',
    ownerField: 'email',
    publicFields: ['id', 'name', 'price', 'contact', 'details', 'photos', 'email', 'seller', 'city', 'status', 'created'],
    redact: (o) => ({ ...o, email: maskEmail(o.email) }),
    maxBytes: 4 * MB,
  },
};

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);

/** What a non-admin viewer receives for one record: allowed fields only, emails masked. */
export function publicView(name, record, viewer) {
  const c = COLLECTIONS[name];
  if (c.ownerField && viewer.email && record[c.ownerField] === viewer.email) return record;
  const fields = typeof c.publicFields === 'function' ? c.publicFields(record) : c.publicFields;
  const allowed = fields ? pick(record, fields) : record;
  return c.redact ? c.redact(allowed, viewer) : allowed;
}

/** A listing review as a non-admin sees it (only the reviewer sees their own full email). */
export function publicReview(review, viewer) {
  const allowed = pick(review, REVIEW_PUBLIC);
  return viewer.email && viewer.email === review.userEmail ? allowed : { ...allowed, userEmail: maskEmail(review.userEmail) };
}

/**
 * Settings anyone may read; the rest are admin only. The CMS ones:
 *   siteContent   → name, tagline, logo, contacts, footer, social links, announcement, SEO
 *   cities        → the city picker [{ value, label, live }]
 *   localities    → { city: [area names] } for the Find Services filter
 *   cityGuide     → famous places, markets and offices [{ id, city, type, badge, title, ... }]
 *   newsTags, centreCategories, forumCategories, quickSearches → editable lists
 *   subCategories → { category key: [sub-categories] } (Doctors, Readymade Garments, ...)
 *   subCategoryModes → { category key: 'single' (dropdown, pick one) | 'multi' (checkboxes) }
 */
export const PUBLIC_SETTINGS = [
  'adPricing', 'features', 'categoryOverrides', 'garmentOptions', 'mistriContact', 'googleClientId',
  'siteContent', 'cities', 'localities', 'cityGuide', 'newsTags', 'centreCategories', 'forumCategories', 'quickSearches', 'subCategories', 'subCategoryModes', 'homeCategories', 'comingSoon',
];
export const ADMIN_SETTINGS = [...PUBLIC_SETTINGS, 'lastBackupAt', 'lastAutoBackupAt', 'previewKey'];
/** Settings the server writes itself; the admin "save setting" route refuses them. */
export const SERVER_SETTINGS = ['lastAutoBackupAt', 'previewKey'];
/** Largest value per setting (bytes). The logo lives in siteContent; the rest are small. */
export const SETTING_MAX_BYTES = { siteContent: 900 * KB, cityGuide: 600 * KB };
export const DEFAULT_SETTING_MAX_BYTES = 200 * KB;

/** Best guess of when a record was created: its own timestamp, or the time inside its id. */
export function createdAtOf(record) {
  for (const value of [record.created, record.ts, record.approvedAt]) {
    if (typeof value === 'number' && value > 1e12 && value < 1e13) return new Date(value);
  }
  if (typeof record.created === 'string' && !Number.isNaN(Date.parse(record.created))) return new Date(record.created);
  const match = String(record.id || '').match(/(?:^|-)(1\d{12})(?:-|$)/);
  if (match) return new Date(Number(match[1]));
  return new Date();
}

/** Validates a record for a collection; returns the cleaned record or throws an HttpError. */
export function cleanRecord(name, record) {
  const c = COLLECTIONS[name];
  if (!c) throw new HttpError(404, 'Unknown collection.');
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new HttpError(400, 'Record must be an object.');
  if (!ID_PATTERN.test(String(record.id || ''))) throw new HttpError(400, 'Record id is missing or invalid.');
  const data = { ...record };
  (c.strip || []).forEach((field) => delete data[field]);
  if (Buffer.byteLength(JSON.stringify(data)) > c.maxBytes) throw new HttpError(413, 'Record is too large (too many or too big photos).');
  return data;
}

export class HttpError extends Error {
  /** `code` (optional) lets the website react, e.g. 'login_required' opens the sign-in box. */
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
