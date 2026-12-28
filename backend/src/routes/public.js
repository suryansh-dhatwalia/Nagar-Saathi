import { cleanEvent } from '../backup.js';
import { HttpError, JOB_SEEKER_FIELDS, publicView, LISTING_FIELDS, WELFARE_FIELDS } from '../collections.js';
import { ROLE_NAMES, permissionsOf } from '../permissions.js';
import { timingSafeEqual } from 'node:crypto';
import { readCookie } from '../sessions.js';
import { body, donationDate, formFields, httpUrl, idOr, makeId, photoList, required, str, todayDisplayDate } from '../util.js';

const WELFARE_LABELS = { donate_blood: '🩸 Blood Donor', need_blood: '🆘 Urgent Blood Request', need_help: '🆘 Help Request' };
const MINUTE = 60 * 1000;
const PREVIEW_COOKIE = 'ns_preview';
const PREVIEW_DAYS = 180;

function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
const HOUR = 60 * MINUTE;

/** Routes anyone can call: reading the site, and the public forms (all saved as "pending"). */
export function publicRoutes(api, { repo, viewerOf, limit, config, googleClientId, media }) {
  const submitLimit = limit('submit', 30, 10 * MINUTE, 'Too many submissions from your network. Please try again in a few minutes.');
  const videoLimit = limit('video', 8, HOUR, 'Too many video uploads from your network. Please try again later.');
  const previewLimit = limit('preview', 10, 10 * MINUTE, 'Too many tries. Please wait a few minutes.');

  /** Whether this browser opened the current secret preview link (only matters in Coming Soon mode). */
  async function hasPreviewAccess(req) {
    const given = readCookie(req, PREVIEW_COOKIE);
    if (!given) return false;
    const { previewKey } = await repo.getSettings(['previewKey']);
    return sameSecret(given, previewKey);
  }

  async function insertNew(name, record, logAction) {
    if (!(await repo.upsert(name, record, { insertOnly: true }))) throw new HttpError(409, 'This record already exists.');
    await repo.log(logAction, '');
    return record;
  }

  /** Everything the website shows. Admins also get pending items, inquiries, suggestions and the log. */
  api.get('/data', async (req, res) => {
    const viewer = await viewerOf(req);
    const data = await repo.snapshot(viewer);
    const { rows } = await repo.query('SELECT count(*)::int AS n FROM admin_users');
    data.meta = {
      admin: viewer.admin,
      // The signed-in admin account (the panel shows only what this role may use).
      adminAccount: viewer.admin
        ? { username: viewer.username, name: viewer.adminName, role: viewer.role, roleName: ROLE_NAMES[viewer.role] || viewer.role, permissions: permissionsOf(viewer) }
        : null,
      // Who the session cookie belongs to (the page cannot read the cookie itself).
      user: viewer.email ? { email: viewer.email, name: viewer.name, picture: viewer.picture } : null,
      adminPasswordSet: rows[0].n > 0,
      adminSetupAllowed: config.allowAdminSetup && rows[0].n === 0,
      adminSetupNeedsCode: !!config.adminSetupCode,
      // The Client ID the server verifies sign-ins against (GOOGLE_CLIENT_ID, else the admin setting),
      // so the website's Google button always uses the same one.
      googleClientId: await googleClientId(),
      // Business video uploads: whether they are on, the size limit and where videos are served.
      video: { enabled: media.enabled, maxMb: Math.round(media.maxBytes / 1024 / 1024), base: media.publicBase, storage: media.storage },
      // Coming Soon mode: true when this browser may see the real website anyway.
      previewAccess: viewer.admin || (await hasPreviewAccess(req)),
    };
    res.json(data);
  });

  // ---------- Service listings ----------

  api.post('/listings', submitLimit, async (req, res) => {
    const input = body(req);
    const handle = required(str(input.contributorHandle, 80), 'Contributor Name is required.');
    const { rows } = await repo.query('SELECT data FROM contributors WHERE lower(handle) = lower($1)', [handle]);
    if (!rows[0]) throw new HttpError(400, 'Contributor Name not found. Please register as a Contributor first and use your unique name.');
    const listing = {
      ...formFields(input, LISTING_FIELDS),
      mapLink: httpUrl(input.mapLink),
      id: idOr(input.id, 'lst'),
      name: required(str(input.name, 200), 'Name is required.'),
      category: required(str(input.category, 200), 'Category is required.'),
      phone: str(input.phone, 40),
      photos: photoList(input.photos, { min: 2, max: 5, message: 'Please add 2 to 5 photos.' }),
      // Only a video this server handed out an upload link for; never one named by the browser.
      video: input.videoKey ? await media.claim(String(input.videoKey)) : null,
      contributorHandle: rows[0].data.handle,
      reviews: [],
      status: 'pending',
    };
    res.status(201).json(await insertNew('listings', listing, 'Public: service submitted for review'));
  });

  // ---------- Business videos ----------

  /** Step 1: the browser asks where to upload (a short-lived link). */
  api.post('/media/upload-ticket', videoLimit, async (req, res) => {
    const input = body(req);
    res.json(await media.uploadTicket({ type: String(input.type || ''), size: Number(input.size) }));
  });

  /** Step 2: the upload itself, saved as a file on the server. */
  api.put('/media/upload/*key', async (req, res) => {
    await media.receive(req, req.params.key.join('/'));
    res.status(204).end();
  });

  /** Photos and listing videos (videos with seeking). Each address is unique and never changes. */
  api.get('/media/*key', (req, res, next) => {
    const file = media.fileFor(req.params.key.join('/'));
    if (!file) return next();
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(file, { cacheControl: false, dotfiles: 'deny' }, (error) => {
      if (!error || res.headersSent) return;
      if (error.status && error.status < 500) return res.status(error.status).end(); // e.g. 416: a range past the end
      next(error);
    });
  });

  // ---------- Coming Soon preview link ----------

  /** Opening the secret preview link: a right key lets this browser see the real website. */
  api.post('/preview', previewLimit, async (req, res) => {
    const key = str(body(req).key, 100);
    const { previewKey } = await repo.getSettings(['previewKey']);
    if (!key || !sameSecret(key, previewKey)) throw new HttpError(403, 'This preview link is not valid any more. Ask the admin for the new one.');
    res.append('Set-Cookie', `${PREVIEW_COOKIE}=${encodeURIComponent(key)}; ${['Path=/api', 'HttpOnly', 'SameSite=Lax', config.secureCookies ? 'Secure' : '', `Max-Age=${PREVIEW_DAYS * 86400}`].filter(Boolean).join('; ')}`);
    res.json({ ok: true });
  });

  // ---------- Job seekers ----------

  api.post('/job-seekers', submitLimit, async (req, res) => {
    const input = body(req);
    const seeker = {
      ...formFields(input, JOB_SEEKER_FIELDS),
      id: idOr(input.id, 'js'),
      name: required(str(input.name, 200), 'Name is required.'),
      phone: required(str(input.phone, 40), 'Phone number is required.'),
      contributorHandle: '',
      status: 'pending',
    };
    res.status(201).json(await insertNew('jobSeekers', seeker, 'Public: job seeker form submitted'));
  });

  // ---------- Blood donors, blood requests & help requests ----------

  api.post('/welfare', submitLimit, async (req, res) => {
    const input = body(req);
    const type = input.type;
    if (!WELFARE_LABELS[type]) throw new HttpError(400, 'Unknown form type.');
    // Donors sign in with Google, so only they can later turn their profile off or update it.
    let ownerEmail = '';
    if (type === 'donate_blood') {
      const viewer = await viewerOf(req);
      if (!viewer.email) throw new HttpError(401, 'Please sign in with Google to register as a blood donor.', 'login_required');
      if (req.get('x-ns-client') !== 'web') throw new HttpError(403, 'Request refused.');
      const { rows } = await repo.query("SELECT 1 FROM welfare_submissions WHERE owner_email = $1 AND type = 'donate_blood'", [viewer.email]);
      if (rows.length) throw new HttpError(409, 'You already have a blood donor profile. Update it from “My donor profile”.');
      ownerEmail = viewer.email;
    }
    const record = {
      ...formFields(input, WELFARE_FIELDS),
      id: idOr(input.id, 'wf'),
      type,
      typeLabel: WELFARE_LABELS[type],
      name: required(str(input.name, 200), 'Name is required.'),
      phone: required(str(input.phone, 40), 'Phone number is required.'),
      consent: type === 'need_blood' ? false : input.consent === true,
      // Donors appear at once (as before); help and blood requests wait for the admin.
      approved: type === 'donate_blood',
      active: true,
      lastDonationDate: type === 'donate_blood' ? donationDate(input.lastDonationDate) : null,
      ownerEmail,
      date: todayDisplayDate(),
    };
    res.status(201).json(await insertNew('welfareSubmissions', record, 'Public: blood/help form submitted'));
  });

  // ---------- Contributors ----------

  /**
   * Registers a contributor. A returning contributor gets their handle back only when both the
   * phone number and the registered name match, so a phone number alone reveals nothing.
   */
  api.post('/contributors', submitLimit, async (req, res) => {
    const input = body(req);
    const name = required(str(input.name, 120), 'Name is required.');
    const phone = required(str(input.phone, 40), 'Phone number is required.');
    const area = str(input.area, 200);
    const existing = await repo.query('SELECT data FROM contributors WHERE phone = $1 LIMIT 1', [phone]);
    if (existing.rows[0]) {
      const found = existing.rows[0].data;
      const same = (a) => String(a || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (same(found.name) !== same(name)) {
        throw new HttpError(409, 'This phone number is already registered. Enter the same name you registered with to see your Contributor Name.');
      }
      return res.json({ result: 'existing', contributor: { name: found.name, handle: found.handle } });
    }

    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 14) || 'citizen';
    const { rows } = await repo.query('SELECT count(*)::int AS n FROM contributors');
    for (let counter = rows[0].n + 1, tries = 0; tries < 50; counter += 1, tries += 1) {
      const handle = `@${base}_tsk${String(counter).padStart(2, '0')}`;
      const taken = await repo.query('SELECT 1 FROM contributors WHERE lower(handle) = lower($1)', [handle]);
      if (taken.rows.length) continue;
      const contributor = { id: makeId('con'), name, handle, phone, area, points: 0, approvedCount: 0, joinedDate: todayDisplayDate() };
      try {
        await insertNew('contributors', contributor, 'Public: contributor registered');
      } catch (error) {
        if (error.code === '23505') continue; // someone took this handle a moment ago
        throw error;
      }
      return res.status(201).json({ result: 'new', contributor: publicView('contributors', contributor, {}) });
    }
    throw new HttpError(503, 'Could not create a unique contributor name. Please try again.');
  });

  // ---------- Advertising enquiries ----------

  api.post('/inquiries', submitLimit, async (req, res) => {
    const input = body(req);
    const inquiry = {
      id: idOr(input.id, 'inq'),
      business: required(str(input.business, 200), 'Business name is required.'),
      name: str(input.name, 200),
      phone: required(str(input.phone, 40), 'Phone number is required.'),
      slot: str(input.slot, 200),
      message: str(input.message, 2000) || 'Interested in advertising poster.',
      date: todayDisplayDate(),
    };
    res.status(201).json(await insertNew('inquiries', inquiry, 'Public: advertising enquiry received'));
  });

  // ---------- Suggestion box ----------

  api.post('/suggestions', limit('suggest', 3, HOUR, 'You have sent several suggestions recently. Please try again later.'), async (req, res) => {
    const input = body(req);
    if (input.website) return res.status(201).json({}); // honeypot filled: a bot. Pretend success.
    const text = str(input.text, 3000);
    if (text.length < 5) throw new HttpError(400, 'Please write your suggestion.');
    const now = Date.now();
    const entry = { id: idOr(input.id, 'sg'), type: str(input.type, 80), text, name: str(input.name, 200), contact: str(input.contact, 200), ts: now, read: false };
    res.status(201).json(await insertNew('suggestions', entry, 'Public: suggestion received'));
  });

  // ---------- Community forum upvotes ----------

  api.post('/community/:id/upvote', limit('upvote', 60, HOUR), async (req, res) => {
    const settings = await repo.getSettings(['features']);
    if (!(settings.features && settings.features.community)) throw new HttpError(403, 'Community Forum is coming soon.');
    const { rows } = await repo.query(
      `UPDATE community_posts SET upvotes = upvotes + 1, data = jsonb_set(data, '{upvotes}', to_jsonb(upvotes + 1)), updated_at = now()
       WHERE id = $1 RETURNING upvotes`,
      [req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, 'Post not found.');
    res.json({ upvotes: rows[0].upvotes });
  });

  // ---------- Analytics ----------

  api.post('/analytics', limit('analytics', 600, HOUR), async (req, res) => {
    const events = Array.isArray(body(req).events) ? body(req).events.slice(0, 50) : [];
    const valid = events.filter((e) => e && typeof e.type === 'string' && !Number.isNaN(Date.parse(e.time)));
    await repo.addAnalytics(valid.map(cleanEvent));
    res.status(204).end();
  });
}
