import { ADMIN_SETTINGS, COLLECTIONS, COLLECTION_NAMES, PUBLIC_SETTINGS, cleanRecord, createdAtOf, publicReview, publicView } from './collections.js';
import { isSuper, readsFullCollection } from './permissions.js';

const quote = (name) => `"${name}"`;
const MAX_LOG_ROWS = 1000;

/** All database reads and writes. `q` is a query function: db.query, or one inside a transaction. */
export function createRepository(db) {
  const query = (sql, params) => db.query(sql, params);

  /**
   * Inserts or updates one record. With insertOnly, an existing id is left alone and
   * false is returned (used for public submissions, which must never overwrite).
   */
  async function upsert(name, record, { q = query, insertOnly = false, createdAt } = {}) {
    const c = COLLECTIONS[name];
    const data = cleanRecord(name, record);
    const cols = c.columns(data);
    const names = ['id', ...Object.keys(cols), 'data', 'created_at'];
    const params = [data.id, ...Object.values(cols), JSON.stringify(data), (createdAt || createdAtOf(data)).toISOString()];
    const placeholders = names.map((n, i) => (n === 'data' ? `$${i + 1}::jsonb` : n === 'created_at' ? `$${i + 1}::timestamptz` : `$${i + 1}`));
    const onConflict = insertOnly
      ? 'DO NOTHING'
      : 'DO UPDATE SET ' + [...Object.keys(cols), 'data'].map((n) => `${quote(n)} = EXCLUDED.${quote(n)}`).join(', ') + ', updated_at = now()';
    const sql = `INSERT INTO ${c.table} (${names.map(quote).join(', ')}) VALUES (${placeholders.join(', ')})
      ON CONFLICT (id) ${onConflict} RETURNING id`;
    const { rows } = await q(sql, params);
    return rows.length > 0;
  }

  async function get(name, id, q = query) {
    const { rows } = await q(`SELECT data FROM ${COLLECTIONS[name].table} WHERE id = $1`, [id]);
    return rows[0] ? rows[0].data : null;
  }

  async function remove(name, id, q = query) {
    const { rows } = await q(`DELETE FROM ${COLLECTIONS[name].table} WHERE id = $1 RETURNING id`, [id]);
    return rows.length > 0;
  }

  async function list(name, { where = '', params = [], q = query } = {}) {
    const c = COLLECTIONS[name];
    const { rows } = await q(`SELECT data FROM ${c.table} ${where ? 'WHERE ' + where : ''} ORDER BY ${c.order}`, params);
    return rows.map((r) => r.data);
  }

  // ---------- Listing reviews ----------

  async function addListingReview(listingId, review, q = query) {
    await q(
      `INSERT INTO listing_reviews (id, listing_id, user_email, rating, data) VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [review.id, listingId, review.userEmail, review.rating, JSON.stringify(review)],
    );
  }

  async function reviewsByListing(q = query) {
    const { rows } = await q('SELECT listing_id, data FROM listing_reviews ORDER BY created_at DESC');
    const map = new Map();
    rows.forEach((r) => {
      if (!map.has(r.listing_id)) map.set(r.listing_id, []);
      map.get(r.listing_id).push(r.data);
    });
    return map;
  }

  // ---------- Settings ----------

  async function getSettings(keys, q = query) {
    const { rows } = await q('SELECT key, value FROM site_settings WHERE key = ANY($1::text[])', [keys]);
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async function setSetting(key, value, q = query) {
    await q(
      `INSERT INTO site_settings (key, value) VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value)],
    );
  }

  // ---------- Activity log ----------

  /** `actor` is the admin account's username ('' for public forms and the system). */
  async function log(action, detail = '', actor = '', q = query) {
    await q('INSERT INTO admin_log (action, detail, actor) VALUES ($1, $2, $3)', [
      String(action).slice(0, 80),
      String(detail || '').slice(0, 240),
      String(actor || '').slice(0, 80),
    ]);
  }

  async function readLog(limit = MAX_LOG_ROWS, q = query) {
    const { rows } = await q('SELECT at, action, detail, actor FROM admin_log ORDER BY at DESC, id DESC LIMIT $1', [limit]);
    // Same shape as the website's original log entries: { t, a, d }, plus u (who).
    return rows.map((r) => ({ t: new Date(r.at).toISOString(), a: r.action, d: r.detail, u: r.actor || '' }));
  }

  // ---------- Analytics ----------

  async function addAnalytics(events, q = query) {
    for (const e of events) {
      await q(
        `INSERT INTO analytics_events (at, type, label, detail, session) VALUES ($1::timestamptz, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [e.time, e.type, e.label, e.detail, e.session],
      );
    }
  }

  async function readAnalytics(limit = 5000, q = query) {
    const { rows } = await q('SELECT at, type, label, detail, session FROM analytics_events ORDER BY at DESC LIMIT $1', [limit]);
    return rows.reverse().map((r) => ({ type: r.type, label: r.label, detail: r.detail, time: new Date(r.at).toISOString(), session: r.session }));
  }

  // ---------- Everything a visitor may see ----------

  /**
   * The website's whole data set for one viewer.
   * viewer = { admin, role, email } (email of the signed-in Google user, or ''). A Super Admin
   * gets everything; a News Admin gets the news collections in full and the rest as the public.
   */
  async function snapshot(viewer) {
    const out = {};
    const superAdmin = isSuper(viewer);
    for (const name of COLLECTION_NAMES) {
      const c = COLLECTIONS[name];
      if (superAdmin || readsFullCollection(viewer, name)) {
        out[name] = await list(name);
        continue;
      }
      if (c.publicWhere == null) {
        out[name] = [];
        continue;
      }
      const own = c.ownerColumn && viewer.email;
      const records = await list(name, {
        where: own ? `(${c.publicWhere}) OR ${quote(c.ownerColumn)} = $1` : c.publicWhere,
        params: own ? [viewer.email] : [],
      });
      out[name] = records.map((r) => publicView(name, r, viewer));
    }

    const reviews = await reviewsByListing();
    out.listings = out.listings.map((l) => ({
      ...l,
      reviews: (reviews.get(l.id) || []).map((r) => (superAdmin ? r : publicReview(r, viewer))),
    }));

    out.settings = await getSettings(superAdmin ? ADMIN_SETTINGS : PUBLIC_SETTINGS);
    if (superAdmin) out.adminLog = await readLog();
    return out;
  }

  return {
    query,
    tx: (fn) => db.tx(fn),
    upsert,
    get,
    remove,
    list,
    addListingReview,
    reviewsByListing,
    getSettings,
    setSetting,
    log,
    readLog,
    addAnalytics,
    readAnalytics,
    snapshot,
  };
}
