import { HttpError } from '../collections.js';
import { body, idOr, photoList, required, str, todayDisplayDate } from '../util.js';

const MAX_MARKET_ITEMS_PER_SELLER = 10;

/** Routes for citizens signed in with Google (their email is verified on the server). */
export function userRoutes(api, { repo, sessions, verifyGoogle, googleClientId, viewerOf, requireUser, limit }) {
  /** Exchanges a Google ID token for a NagarSaathi session (an HttpOnly cookie, 7 days). */
  api.post('/auth/google', limit('google', 30, 10 * 60 * 1000), async (req, res) => {
    if (req.get('x-ns-client') !== 'web') throw new HttpError(403, 'Request refused. Please reload the page and try again.');
    const profile = await verifyGoogle(body(req).credential, await googleClientId());
    const name = profile.name || profile.email.split('@')[0];
    await repo.query(
      `INSERT INTO users (email, name, picture) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, picture = EXCLUDED.picture, last_login_at = now()`,
      [profile.email, name, profile.picture],
    );
    await sessions.start(res, profile.email);
    res.json({ user: { name, email: profile.email, verified: true, via: 'google', picture: profile.picture } });
  });

  /** Ends this browser's session (works even if it already expired). */
  api.post('/auth/logout', async (req, res) => {
    await sessions.end(req, res);
    res.status(204).end();
  });

  const userLimit = limit('user-write', 30, 10 * 60 * 1000);

  // ---------- Ratings on service listings ----------

  api.post('/listings/:id/reviews', requireUser, userLimit, async (req, res) => {
    const viewer = await viewerOf(req);
    const input = body(req);
    const listing = await repo.get('listings', req.params.id);
    if (!listing || listing.status !== 'approved') throw new HttpError(404, 'Listing not found.');
    const rating = Math.round(Number(input.rating));
    if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Choose a rating from 1 to 5 stars.');
    const review = {
      id: idOr(input.id, 'rev'),
      userName: viewer.name || viewer.email.split('@')[0],
      userEmail: viewer.email,
      rating,
      comment: str(input.comment, 1000),
      date: todayDisplayDate(),
    };
    await repo.addListingReview(listing.id, review);
    res.status(201).json(review);
  });

  // ---------- Website reviews (one per email; posting again replaces it) ----------

  api.post('/site-reviews', requireUser, userLimit, async (req, res) => {
    const viewer = await viewerOf(req);
    const input = body(req);
    const rating = Math.round(Number(input.rating));
    if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Please select a star rating.');
    const text = str(input.text, 2000);
    if (text.length < 5) throw new HttpError(400, 'Please write a short comment (at least 5 characters).');
    const { rows } = await repo.query('SELECT data FROM site_reviews WHERE email = $1', [viewer.email]);
    const existing = rows[0] ? rows[0].data : null;
    const record = {
      id: existing ? existing.id : idOr(input.id, 'sr'),
      email: viewer.email,
      name: viewer.name || viewer.email.split('@')[0],
      rating,
      text,
      ts: Date.now(),
      hidden: existing ? existing.hidden === true : false, // editing does not undo an admin's hide
    };
    await repo.upsert('siteReviews', record);
    await repo.log('Public: site review posted', rating + '★ by ' + viewer.email);
    res.status(201).json(record);
  });

  // ---------- Community forum ----------

  api.post('/community', requireUser, userLimit, async (req, res) => {
    const settings = await repo.getSettings(['features']);
    if (!(settings.features && settings.features.community)) throw new HttpError(403, 'Community Forum is coming soon.');
    const viewer = await viewerOf(req);
    const input = body(req);
    const post = {
      id: idOr(input.id, 'post'),
      city: str(input.city, 80),
      title: required(str(input.title, 200), 'Title is required.'),
      category: str(input.category, 80),
      area: str(input.area, 200),
      desc: str(input.desc, 5000),
      authorName: viewer.name,
      authorEmail: viewer.email,
      upvotes: 1,
      date: todayDisplayDate(),
    };
    if (!(await repo.upsert('communityPosts', post, { insertOnly: true }))) throw new HttpError(409, 'This post already exists.');
    res.status(201).json(post);
  });

  // ---------- Used-items marketplace ----------

  api.post('/market', requireUser, userLimit, async (req, res) => {
    const viewer = await viewerOf(req);
    const input = body(req);
    const name = str(input.name, 200);
    const contact = str(input.contact, 40);
    const details = str(input.details, 5000);
    const price = Math.round(Number(input.price));
    if (name.length < 3) throw new HttpError(400, 'Enter the product name.');
    if (contact.replace(/\D/g, '').length < 10) throw new HttpError(400, 'Enter a valid contact number (at least 10 digits).');
    if (!(price > 0) || price > 10000000) throw new HttpError(400, 'Enter a valid sale price.');
    if (details.length < 10) throw new HttpError(400, 'Please describe the product (at least 10 characters).');
    const photos = photoList(input.photos, { min: 1, max: 3, message: 'Please add 1 to 3 photos.' });
    const { rows } = await repo.query('SELECT count(*)::int AS n FROM market_items WHERE seller_email = $1', [viewer.email]);
    if (rows[0].n >= MAX_MARKET_ITEMS_PER_SELLER) throw new HttpError(400, 'You already have 10 items posted. Delete sold items to add more.');
    const record = {
      id: idOr(input.id, 'mk'),
      name,
      price,
      contact,
      details,
      photos,
      email: viewer.email,
      seller: viewer.name,
      status: 'pending',
      created: Date.now(),
    };
    if (!(await repo.upsert('market', record, { insertOnly: true }))) throw new HttpError(409, 'This item already exists.');
    await repo.log('Public: used item submitted', name + ' • ₹' + price.toLocaleString('en-IN') + ' by ' + viewer.email);
    res.status(201).json(record);
  });

  /** The seller deletes their own item (e.g. once sold). Only the verified owner may. */
  api.delete('/market/:id', requireUser, async (req, res) => {
    const viewer = await viewerOf(req);
    const item = await repo.get('market', req.params.id);
    if (!item) throw new HttpError(404, 'Item not found.');
    if (item.email !== viewer.email) throw new HttpError(403, 'Only the seller, signed in with the verified email, can delete this post.');
    await repo.remove('market', item.id);
    await repo.log('Public: used item deleted by seller', item.name + ' by ' + item.email);
    res.status(204).end();
  });
}
