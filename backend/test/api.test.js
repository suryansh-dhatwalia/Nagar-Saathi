import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/collections.js';
import { loadConfig } from '../src/config.js';
import { migrate, openDatabase } from '../src/db.js';
import { SignJWT } from 'jose';
import { createRepository } from '../src/repository.js';

// In-memory PostgreSQL (PGlite) and a fake Google verifier: credential "google:<email>".
const fakeGoogle = async (credential) => {
  const match = /^google:(.+@.+)$/.exec(String(credential));
  if (!match) throw new HttpError(401, 'bad token');
  return { email: match[1].toLowerCase(), name: match[1].split('@')[0], picture: '' };
};

const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(100);
let server;
let base;
let db;

/**
 * Calls the API like the website does. `user` is a session cookie ("ns_session=...");
 * `client: false` leaves out the website's X-NS-Client header (as another site would).
 */
async function call(method, path, { body, admin, user, client = true, to = base } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (client) headers['X-NS-Client'] = 'web';
  if (admin) headers['X-Admin-Token'] = admin;
  if (user) headers.Cookie = user;
  const res = await fetch(to + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie') || '' };
}

/** Signs in through the fake Google verifier; returns the session cookie to send back. */
async function signIn(email) {
  const res = await call('POST', '/auth/google', { body: { credential: 'google:' + email } });
  assert.equal(res.status, 200);
  return res.cookie.split(';')[0];
}

async function startServer(config) {
  const app = createApp({ config, repo: createRepository(db), dbKind: db.kind, verifyGoogle: fakeGoogle });
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  return { srv, url: `http://127.0.0.1:${srv.address().port}/api` };
}

// `production: false` keeps the tests independent of the machine's NODE_ENV (with
// NODE_ENV=production, the production checks used to stop the tests before they started).
const testConfig = (extra = {}) =>
  loadConfig({ production: false, jwtSecret: 'x'.repeat(40), allowAdminSetup: true, adminSetupCode: '', trustProxy: 0, corsOrigins: [], ...extra });

before(async () => {
  db = await openDatabase({ dataDir: 'memory://' });
  await migrate(db);
  ({ srv: server, url: base } = await startServer(testConfig()));
});

after(async () => {
  // Safe even if setup failed half-way (the real error then stays visible).
  if (server) server.close();
  if (db) await db.close();
});

describe('NagarSaathi API', () => {
  let admin;
  let alice;
  let bob;
  let handle;

  test('starts with defaults and no admin', async () => {
    const { status, json } = await call('GET', '/data');
    assert.equal(status, 200);
    assert.equal(json.emergencyContacts.length, 5);
    assert.deepEqual(json.meta, { admin: false, user: null, adminPasswordSet: false, adminSetupAllowed: true, adminSetupNeedsCode: false, googleClientId: '' });
  });

  test('first-time admin setup works once', async () => {
    assert.equal((await call('POST', '/admin/setup', { body: { password: 'short', confirm: 'short' } })).status, 400);
    const ok = await call('POST', '/admin/setup', { body: { password: 'Tinsukia#2026', confirm: 'Tinsukia#2026' } });
    assert.equal(ok.status, 201);
    admin = ok.json.token;
    const again = await call('POST', '/admin/setup', { body: { password: 'Another#2026', confirm: 'Another#2026' } });
    assert.equal(again.status, 409);
  });

  test('admin routes refuse visitors, signed-in citizens and forged tokens', async () => {
    const citizen = await signIn('citizen@example.com');
    const forged = await new SignJWT({ kind: 'admin', sub: '1', tv: 0 }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(new TextEncoder().encode('y'.repeat(40)));
    const tampered = admin.slice(0, -2) + (admin.endsWith('A') ? 'BB' : 'AA');
    for (const who of [{}, { user: citizen }, { admin: forged }, { admin: tampered }, { admin: 'not-a-token' }]) {
      assert.equal((await call('PUT', '/admin/collections/listings/lst-1', { ...who, body: { id: 'lst-1' } })).status, 401);
      assert.equal((await call('GET', '/admin/backup', who)).status, 401);
      assert.equal((await call('POST', '/admin/restore', { ...who, body: {} })).status, 401);
      assert.equal((await call('PUT', '/admin/settings/features', { ...who, body: { value: {} } })).status, 401);
      assert.equal((await call('GET', '/admin/analytics', who)).status, 401);
      assert.equal((await call('DELETE', '/admin/users/citizen@example.com/sessions', who)).status, 401);
      const data = (await call('GET', '/data', who)).json;
      assert.equal(data.meta.admin, false);
      assert.equal(data.adminLog, undefined);
      assert.deepEqual(data.inquiries, []);
      assert.deepEqual(data.suggestions, []);
    }
  });

  test('contributor registration: a phone number alone reveals nobody', async () => {
    const first = await call('POST', '/contributors', { body: { name: 'Rahul Sharma', phone: '9876543210', area: 'Hijuguri' } });
    assert.equal(first.status, 201);
    assert.equal(first.json.result, 'new');
    assert.match(first.json.contributor.handle, /^@rahul_sharma_tsk01$/);
    assert.equal(first.json.contributor.phone, undefined);
    handle = first.json.contributor.handle;

    const stranger = await call('POST', '/contributors', { body: { name: 'Someone', phone: '9876543210' } });
    assert.equal(stranger.status, 409);
    assert.equal(stranger.json.contributor, undefined);
    assert.doesNotMatch(JSON.stringify(stranger.json), /Rahul|rahul_sharma|Hijuguri/);

    const owner = await call('POST', '/contributors', { body: { name: ' rahul  SHARMA ', phone: '9876543210' } });
    assert.equal(owner.json.result, 'existing');
    assert.deepEqual(owner.json.contributor, { name: 'Rahul Sharma', handle });

    const pub = await call('GET', '/data');
    assert.deepEqual(Object.keys(pub.json.contributors[0]).sort(), ['approvedCount', 'area', 'handle', 'id', 'joinedDate', 'name', 'points']);
  });

  test('listing goes pending → approved', async () => {
    const listing = { id: 'lst-1766400000000-aa', name: 'Star Electronics', category: 'Electronics Shops', phone: '9000000000', photos: [PHOTO, PHOTO], status: 'approved' };
    const badHandle = await call('POST', '/listings', { body: { ...listing, contributorHandle: '@nobody' } });
    assert.equal(badHandle.status, 400);
    const created = await call('POST', '/listings', { body: { ...listing, contributorHandle: handle.toUpperCase() } });
    assert.equal(created.status, 201);
    assert.equal(created.json.status, 'pending', 'visitors cannot self-approve');
    assert.equal((await call('POST', '/listings', { body: { ...listing, contributorHandle: handle } })).status, 409);

    assert.equal((await call('GET', '/data')).json.listings.length, 0, 'pending is hidden from the public');
    const adminView = await call('GET', '/data', { admin });
    assert.equal(adminView.json.listings[0].status, 'pending');

    const put = await call('PUT', `/admin/collections/listings/${listing.id}`, { admin, body: { ...adminView.json.listings[0], status: 'approved' } });
    assert.equal(put.status, 200);
    assert.equal((await call('GET', '/data')).json.listings[0].name, 'Star Electronics');
  });

  test('Google sign-in, ratings and email privacy', async () => {
    assert.equal((await call('POST', '/auth/google', { body: { credential: 'nonsense' } })).status, 401);
    const a = await call('POST', '/auth/google', { body: { credential: 'google:Alice@Example.com' } });
    assert.equal(a.status, 200);
    assert.equal(a.json.user.email, 'alice@example.com');
    assert.equal(a.json.token, undefined, 'no token for page scripts: the session is a cookie');
    alice = a.cookie.split(';')[0];
    bob = await signIn('bob@example.com');
    assert.equal((await call('GET', '/data', { user: alice })).json.meta.user.email, 'alice@example.com');

    assert.equal((await call('POST', '/listings/lst-1766400000000-aa/reviews', { body: { rating: 5 } })).status, 401);
    const review = await call('POST', '/listings/lst-1766400000000-aa/reviews', { user: alice, body: { rating: 4, comment: 'Good', userEmail: 'fake@x.com' } });
    assert.equal(review.status, 201);
    assert.equal(review.json.userEmail, 'alice@example.com', 'email comes from the verified session');

    const pub = (await call('GET', '/data')).json.listings[0].reviews[0];
    assert.equal(pub.userEmail, 'al***@example.com');
    const own = (await call('GET', '/data', { user: alice })).json.listings[0].reviews[0];
    assert.equal(own.userEmail, 'alice@example.com');
  });

  test('site review: one per email, edit keeps admin hide', async () => {
    const first = await call('POST', '/site-reviews', { user: alice, body: { rating: 5, text: 'Great portal!' } });
    assert.equal(first.status, 201);
    await call('PUT', `/admin/collections/siteReviews/${first.json.id}`, { admin, body: { ...first.json, hidden: true } });
    const second = await call('POST', '/site-reviews', { user: alice, body: { rating: 3, text: 'Changed my mind' } });
    assert.equal(second.json.id, first.json.id);
    assert.equal(second.json.hidden, true);
    assert.equal((await call('GET', '/data')).json.siteReviews.length, 0);
  });

  test('marketplace: only the owner sees pending items and can delete', async () => {
    const item = { name: 'Old cycle', price: 1500, contact: '9123456789', details: 'Hero cycle, good condition', photos: [PHOTO] };
    const created = await call('POST', '/market', { user: alice, body: item });
    assert.equal(created.status, 201);
    const id = created.json.id;
    assert.equal((await call('GET', '/data')).json.market.length, 0);
    assert.equal((await call('GET', '/data', { user: bob })).json.market.length, 0);
    assert.equal((await call('GET', '/data', { user: alice })).json.market[0].id, id);
    assert.equal((await call('DELETE', `/market/${id}`, { user: bob })).status, 403);
    assert.equal((await call('DELETE', `/market/${id}`, { user: alice })).status, 204);
  });

  test('session cookie: HttpOnly, SameSite, expiry, logout and revocation', async () => {
    const res = await call('POST', '/auth/google', { body: { credential: 'google:carol@example.com' } });
    const cookie = res.cookie;
    assert.match(cookie, /^ns_session=[\w-]{40,};/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Path=\/api/);
    assert.match(cookie, /Max-Age=604800/, '7 days');
    assert.doesNotMatch(cookie, /Secure/, 'plain http in development');
    const carol = cookie.split(';')[0];

    // Only a hash of the token is stored.
    const { rows } = await db.query('SELECT token_hash FROM user_sessions WHERE email = $1', ['carol@example.com']);
    assert.notEqual(rows[0].token_hash, carol.split('=')[1]);

    // Another site cannot act as Carol: it cannot add the website's header.
    const review = { body: { rating: 5, text: 'Nice portal!' }, user: carol };
    assert.equal((await call('POST', '/site-reviews', { ...review, client: false })).status, 403);
    assert.equal((await call('POST', '/auth/google', { body: { credential: 'google:carol@example.com' }, client: false })).status, 403);
    assert.equal((await call('POST', '/site-reviews', review)).status, 201);

    // A wrong or made-up cookie is nobody.
    assert.equal((await call('GET', '/data', { user: 'ns_session=madeup' })).json.meta.user, null);

    // Logout ends the session on the server, even if the cookie was copied.
    const out = await call('POST', '/auth/logout', { user: carol });
    assert.equal(out.status, 204);
    assert.match(out.cookie, /ns_session=;.*Max-Age=0/);
    assert.equal((await call('GET', '/data', { user: carol })).json.meta.user, null);
    assert.equal((await call('POST', '/site-reviews', review)).status, 401);

    // Expired sessions stop working.
    const later = await signIn('carol@example.com');
    await db.query("UPDATE user_sessions SET expires_at = now() - interval '1 minute' WHERE email = $1", ['carol@example.com']);
    assert.equal((await call('GET', '/data', { user: later })).json.meta.user, null);

    // The admin can log a user out everywhere.
    const phone = await signIn('carol@example.com');
    const laptop = await signIn('carol@example.com');
    const revoked = await call('DELETE', '/admin/users/carol@example.com/sessions', { admin });
    assert.deepEqual(revoked.json, { ended: 2 });
    for (const c of [phone, laptop]) assert.equal((await call('GET', '/data', { user: c })).json.meta.user, null);
  });

  test('public data holds only allowed fields', async () => {
    // A form can send extra fields; they are not stored, so they cannot leak.
    await call('POST', '/job-seekers', {
      body: { name: 'Ravi', phone: '9000000009', address: 'Bordoloi Nagar', qualification: '10th', languages: 'Assamese', aadhaar: '1234 5678 9012', status: 'approved' },
    });
    const adminData = (await call('GET', '/data', { admin })).json;
    const seeker = adminData.jobSeekers.find((j) => j.name === 'Ravi');
    assert.equal(seeker.aadhaar, undefined, 'unknown fields are dropped on submit');
    assert.equal(seeker.status, 'pending');
    await call('PUT', `/admin/collections/jobSeekers/${seeker.id}`, { admin, body: { ...seeker, status: 'approved', adminNote: 'called him' } });

    await call('PUT', '/admin/collections/ads/ad-1', { admin, body: { id: 'ad-1', title: 'Sale', cta: 'Visit', advertiser: 'Mr Private 98xxxx', placement: 'both', imageUrl: 'https://x/y.jpg' } });

    const listing = (await call('GET', '/data', { admin })).json.listings[0];
    await call('PUT', `/admin/collections/listings/${listing.id}`, { admin, body: { ...listing, internalNote: 'owes money' } });

    const pub = (await call('GET', '/data')).json;
    const pubSeeker = pub.jobSeekers.find((j) => j.name === 'Ravi');
    assert.equal(pubSeeker.adminNote, undefined);
    assert.equal(pubSeeker.contributorHandle, undefined);
    assert.equal(pubSeeker.address, 'Bordoloi Nagar', 'what the job page shows is still there');
    assert.equal(pub.ads[0].advertiser, undefined);
    assert.equal(pub.ads[0].title, 'Sale');
    assert.equal(pub.listings[0].internalNote, undefined);
    assert.equal(pub.listings[0].name, 'Star Electronics');
  });

  test('listing map links must be http(s)', async () => {
    const res = await call('POST', '/listings', {
      body: { id: 'lst-1766400000001-bb', name: 'Bad Link', category: 'Doctors', photos: [PHOTO, PHOTO], contributorHandle: handle, mapLink: 'javascript:alert(1)' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.json.mapLink, '');
  });

  test('blood donors are listed at once; help requests wait for approval', async () => {
    await call('POST', '/welfare', { body: { type: 'donate_blood', name: 'Donor', phone: '9000000001', bloodGroup: 'O+', consent: true } });
    await call('POST', '/welfare', { body: { type: 'need_help', name: 'Needy', phone: '9000000002', consent: true, approved: true } });
    await call('POST', '/welfare', { body: { type: 'need_blood', name: 'Urgent', phone: '9000000003', bloodGroup: 'A+' } });
    const pub = (await call('GET', '/data')).json.welfareSubmissions;
    assert.deepEqual(pub.map((w) => w.type), ['donate_blood']);
    assert.equal((await call('GET', '/data', { admin })).json.welfareSubmissions.length, 3);
  });

  test("donor's age and notes stay private; the donor list still works", async () => {
    await call('POST', '/welfare', {
      body: { type: 'donate_blood', name: 'Private Donor', phone: '9000000004', bloodGroup: 'B+', consent: true, address: 'Chirwapatty', extra: 'Age 34', notes: 'diabetic', hiddenField: 'x' },
    });
    const donor = (await call('GET', '/data')).json.welfareSubmissions.find((w) => w.name === 'Private Donor');
    assert.equal(donor.extra, undefined);
    assert.equal(donor.notes, undefined);
    assert.equal(donor.hiddenField, undefined);
    assert.deepEqual([donor.bloodGroup, donor.phone, donor.address], ['B+', '9000000004', 'Chirwapatty']);
    const full = (await call('GET', '/data', { admin })).json.welfareSubmissions.find((w) => w.name === 'Private Donor');
    assert.equal(full.extra, 'Age 34', 'the admin still sees everything');
    assert.equal(full.hiddenField, undefined);
  });

  test('marketplace: other people see a masked email and no admin notes', async () => {
    const created = await call('POST', '/market', { user: alice, body: { name: 'Old table', price: 900, contact: '9123456780', details: 'Wooden table, sturdy', photos: [PHOTO] } });
    const item = created.json;
    await call('PUT', `/admin/collections/market/${item.id}`, { admin, body: { ...item, status: 'approved', reviewNote: 'checked' } });
    const seen = (await call('GET', '/data', { user: bob })).json.market.find((m) => m.id === item.id);
    assert.equal(seen.email, 'al***@example.com');
    assert.equal(seen.reviewNote, undefined);
    const own = (await call('GET', '/data', { user: alice })).json.market.find((m) => m.id === item.id);
    assert.equal(own.email, 'alice@example.com');
  });

  test("Google Client ID: the server's own ID reaches the website, else the admin setting", async () => {
    await call('PUT', '/admin/settings/googleClientId', { admin, body: { value: 'admin-set.apps.googleusercontent.com' } });
    const fromEnv = await startServer(testConfig({ googleClientId: 'env-set.apps.googleusercontent.com' }));
    try {
      assert.equal((await call('GET', '/data', { to: fromEnv.url })).json.meta.googleClientId, 'env-set.apps.googleusercontent.com');
    } finally {
      fromEnv.srv.close();
    }
    const fromAdmin = await startServer(testConfig());
    try {
      assert.equal((await call('GET', '/data', { to: fromAdmin.url })).json.meta.googleClientId, 'admin-set.apps.googleusercontent.com');
    } finally {
      fromAdmin.srv.close();
    }
    await call('PUT', '/admin/settings/googleClientId', { admin, body: { value: '' } });
  });

  test('settings: public ones visible, admin-only hidden', async () => {
    await call('PUT', '/admin/settings/adPricing', { admin, body: { value: { homeMonth: 3000, homeYear: 1, profileYear: 2 } } });
    assert.equal((await call('GET', '/data')).json.settings.adPricing.homeMonth, 3000);
    assert.equal((await call('PUT', '/admin/settings/notAKey', { admin, body: { value: 1 } })).status, 404);
  });

  test('backup export and restore of the old browser backup format', async () => {
    const backup = await call('GET', '/admin/backup', { admin });
    assert.equal(backup.json.type, 'nagarsaathi-server-backup');
    assert.equal(backup.json.collections.listings.find((l) => l.name === 'Star Electronics').reviews.length, 1);

    const legacy = {
      type: 'nagarsaathi-full-backup',
      version: 1,
      createdAt: new Date().toISOString(),
      data: {
        nagarsaathi_listings_v1: JSON.stringify([
          { id: 'lst-1700000000000', name: 'Old LIC', category: 'LIC Agents', status: 'approved', photos: [], reviews: [{ id: 'rev-1', userEmail: 'x@y.com', userName: 'X', rating: 5, comment: 'ok' }] },
          { id: 'lst-demo', name: 'Demo', category: 'Doctors', isDemo: true },
        ]),
        nagarsaathi_ad_pricing_v1: JSON.stringify({ homeMonth: 1, homeYear: 2, profileYear: 3 }),
        nagarsaathi_google_client_v1: 'abc.apps.googleusercontent.com',
        nagarsaathi_admin_log_v1: JSON.stringify([{ t: new Date().toISOString(), a: 'Old action', d: '' }]),
      },
    };
    const restored = await call('POST', '/admin/restore', { admin, body: legacy });
    assert.equal(restored.status, 200);
    assert.equal(restored.json.counts.listings, 1);
    const pub = (await call('GET', '/data')).json;
    assert.equal(pub.listings[0].category, 'Life Insurance');
    assert.equal(pub.listings[0].reviews.length, 1);
    assert.equal(pub.settings.googleClientId, 'abc.apps.googleusercontent.com');
    // Collections missing from the file are kept.
    assert.equal(pub.emergencyContacts.length, 5);

    const back = await call('POST', '/admin/restore', { admin, body: backup.json });
    assert.equal(back.status, 200);
    assert.equal((await call('GET', '/data')).json.listings[0].name, 'Star Electronics');
  });

  test('password change logs out old admin sessions', async () => {
    const changed = await call('POST', '/admin/password', { admin, body: { current: 'Tinsukia#2026', next: 'Assam#Tea2027', confirm: 'Assam#Tea2027' } });
    assert.equal(changed.status, 200);
    assert.equal((await call('GET', '/admin/log', { admin })).status, 401, 'old token no longer works');
    admin = changed.json.token;
    assert.equal((await call('GET', '/admin/log', { admin })).status, 200);
  });

  test('admin login locks after 5 wrong passwords', async () => {
    for (let i = 0; i < 4; i += 1) assert.equal((await call('POST', '/admin/login', { body: { password: 'wrong' } })).status, 401);
    assert.equal((await call('POST', '/admin/login', { body: { password: 'wrong' } })).status, 429);
    assert.equal((await call('POST', '/admin/login', { body: { password: 'Assam#Tea2027' } })).status, 429, 'locked even with the right password');
  });

  test('analytics are collected from every visitor', async () => {
    const now = new Date().toISOString();
    await call('POST', '/analytics', { body: { events: [{ type: 'page', label: 'home', time: now, session: 's1' }, { type: 'page', label: 'home', time: now, session: 's1' }] } });
    const events = (await call('GET', '/admin/analytics', { admin })).json;
    assert.equal(events.filter((e) => e.session === 's1').length, 1, 'exact duplicates are dropped');
  });
});

describe('Production protections', () => {
  test('setup from the website needs the server setup code', async () => {
    await db.query('DELETE FROM admin_users');
    const { srv, url } = await startServer(testConfig({ allowAdminSetup: true, adminSetupCode: 'tinsukia-setup-2026' }));
    try {
      assert.equal((await call('GET', '/data', { to: url })).json.meta.adminSetupNeedsCode, true);
      const body = { password: 'Strong#Pass2026', confirm: 'Strong#Pass2026' };
      assert.equal((await call('POST', '/admin/setup', { to: url, body })).status, 403);
      assert.equal((await call('POST', '/admin/setup', { to: url, body: { ...body, setupCode: 'wrong-code-123' } })).status, 403);
      assert.equal((await call('POST', '/admin/setup', { to: url, body: { ...body, setupCode: 'tinsukia-setup-2026' } })).status, 201);
    } finally {
      srv.close();
    }
  });

  test('secure cookies and HSTS in production mode', async () => {
    const { srv, url } = await startServer(testConfig({ production: true, secureCookies: true, databaseUrl: 'postgres://not-used-here' }));
    try {
      const res = await call('POST', '/auth/google', { to: url, body: { credential: 'google:dave@example.com' } });
      assert.match(res.cookie, /; Secure/);
      const health = await fetch(url + '/health');
      assert.match(health.headers.get('strict-transport-security') || '', /max-age=31536000/);
    } finally {
      srv.close();
    }
  });
});
