import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/collections.js';
import { loadConfig } from '../src/config.js';
import { migrate, openDatabase } from '../src/db.js';
import { SignJWT } from 'jose';
import { createRepository } from '../src/repository.js';
import { join } from 'node:path';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

// Test photos and videos go to a throwaway folder, never the real local data folder.
const MEDIA_DIR = mkdtempSync(join(tmpdir(), 'ns-media-'));


// In-memory PostgreSQL (PGlite) and a fake Google verifier: credential "google:<email>".
const fakeGoogle = async (credential) => {
  const match = /^google:(.+@.+)$/.exec(String(credential));
  if (!match) throw new HttpError(401, 'bad token');
  return { email: match[1].toLowerCase(), name: match[1].split('@')[0], picture: '' };
};

// A tiny picture that starts like a real JPEG (the server checks that photos are real pictures).
const PHOTO = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(72, 1)]).toString('base64');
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
  loadConfig({ production: false, jwtSecret: 'x'.repeat(40), allowAdminSetup: true, adminSetupCode: '', trustProxy: 0, corsOrigins: [], mediaDir: MEDIA_DIR, ...extra });

before(async () => {
  db = await openDatabase({ dataDir: 'memory://' });
  await migrate(db);
  ({ srv: server, url: base } = await startServer(testConfig()));
});

after(async () => {
  // Safe even if setup failed half-way (the real error then stays visible).
  if (server) server.close();
  if (db) await db.close();
  rmSync(MEDIA_DIR, { recursive: true, force: true });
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
    assert.deepEqual(json.meta, { admin: false, adminAccount: null, user: null, adminPasswordSet: false, adminSetupAllowed: true, adminSetupNeedsCode: false, googleClientId: '', video: { enabled: true, maxMb: 50, base: '/api/media/', storage: 'disk' }, previewAccess: false });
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
    const donor1 = await signIn('donor1@example.com');
    assert.equal((await call('POST', '/welfare', { user: donor1, body: { type: 'donate_blood', name: 'Donor', phone: '9000000001', bloodGroup: 'O+', consent: true } })).status, 201);
    await call('POST', '/welfare', { body: { type: 'need_help', name: 'Needy', phone: '9000000002', consent: true, approved: true } });
    await call('POST', '/welfare', { body: { type: 'need_blood', name: 'Urgent', phone: '9000000003', bloodGroup: 'A+' } });
    const pub = (await call('GET', '/data')).json.welfareSubmissions;
    assert.deepEqual(pub.map((w) => w.type), ['donate_blood']);
    assert.equal((await call('GET', '/data', { admin })).json.welfareSubmissions.length, 3);
  });

  test("donor's age and notes stay private; the donor list still works", async () => {
    await call('POST', '/welfare', {
      user: await signIn('private.donor@example.com'),
      body: { type: 'donate_blood', name: 'Private Donor', phone: '9000000004', bloodGroup: 'B+', consent: true, address: 'Chirwapatty', extra: 'Age 34', notes: 'diabetic', hiddenField: 'x' },
    });
    const donor = (await call('GET', '/data')).json.welfareSubmissions.find((w) => w.name === 'Private Donor');
    assert.equal(donor.extra, undefined);
    assert.equal(donor.notes, undefined);
    assert.equal(donor.hiddenField, undefined);
    assert.equal(donor.ownerEmail, undefined, "the donor's email is never public");
    assert.deepEqual([donor.bloodGroup, donor.phone, donor.address], ['B+', '9000000004', 'Chirwapatty']);
    const full = (await call('GET', '/data', { admin })).json.welfareSubmissions.find((w) => w.name === 'Private Donor');
    assert.equal(full.extra, 'Age 34', 'the admin still sees everything');
    assert.equal(full.hiddenField, undefined);
  });

  test('blood donor: sign-in needed; only the donor can turn the profile off or update the date', async () => {
    const anon = await call('POST', '/welfare', { body: { type: 'donate_blood', name: 'Anon', phone: '9000000031', bloodGroup: 'A+', consent: true } });
    assert.equal(anon.status, 401);
    assert.equal(anon.json.code, 'login_required');

    const owner = await signIn('ravi.donor@example.com');
    const other = await signIn('someone.else@example.com');
    const created = await call('POST', '/welfare', {
      user: owner,
      body: { type: 'donate_blood', name: 'Ravi Donor', phone: '9000000032', bloodGroup: 'AB-', consent: true, lastDonationDate: '2026-10-01', ownerEmail: 'evil@example.com' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.ownerEmail, 'ravi.donor@example.com', 'the owner comes from the sign-in, not the form');
    assert.equal(created.json.lastDonationDate, '2026-10-01');
    const id = created.json.id;
    const again = await call('POST', '/welfare', { user: owner, body: { type: 'donate_blood', name: 'Ravi 2', phone: '9000000033', bloodGroup: 'AB-', consent: true } });
    assert.equal(again.status, 409, 'one donor profile per email');

    // Nobody else can change it, and other sites cannot either.
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { user: other, body: { active: false } })).status, 404);
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { body: { active: false } })).status, 401);
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { user: owner, client: false, body: { active: false } })).status, 403);

    // Turn off: gone from the public list, still visible to the donor.
    const off = await call('PATCH', `/welfare/${id}/donor`, { user: owner, body: { active: false } });
    assert.equal(off.status, 200);
    assert.equal(off.json.active, false);
    const publicList = (await call('GET', '/data')).json.welfareSubmissions;
    assert.ok(!publicList.some((w) => w.id === id), 'a turned-off donor is not listed');
    const mine = (await call('GET', '/data', { user: owner })).json.welfareSubmissions.find((w) => w.id === id);
    assert.equal(mine.active, false);
    assert.ok(!(await call('GET', '/data', { user: other })).json.welfareSubmissions.some((w) => w.id === id));

    // Dates: the future is refused; a real date is saved; '' clears it.
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { user: owner, body: { lastDonationDate: '2999-01-01' } })).status, 400);
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { user: owner, body: { lastDonationDate: '2026-02-30' } })).status, 400);
    const on = await call('PATCH', `/welfare/${id}/donor`, { user: owner, body: { active: true, lastDonationDate: '2026-11-15' } });
    assert.deepEqual([on.json.active, on.json.lastDonationDate], [true, '2026-11-15']);
    const listed = (await call('GET', '/data')).json.welfareSubmissions.find((w) => w.id === id);
    assert.equal(listed.lastDonationDate, '2026-11-15');
    assert.equal((await call('PATCH', `/welfare/${id}/donor`, { user: owner, body: { lastDonationDate: '' } })).json.lastDonationDate, null);

    // Help requests cannot be given an owner through the form.
    const help = await call('POST', '/welfare', { body: { type: 'need_help', name: 'Helpme', phone: '9000000034', consent: true, ownerEmail: 'x@example.com' } });
    assert.equal(help.json.ownerEmail, '');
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

  test('News Admin: separate login that can only manage news, headlines and news tags', async () => {
    const made = await call('POST', '/admin/accounts', { admin, body: { username: 'news.desk', displayName: 'News Desk', role: 'news', password: 'Headline#2027', confirm: 'Headline#2027' } });
    assert.equal(made.status, 201);
    assert.equal(made.json.role, 'news');
    assert.equal(made.json.password_hash, undefined, 'never sends the hash');
    assert.equal((await call('POST', '/admin/accounts', { admin, body: { username: 'news.desk', role: 'news', password: 'Another#2027', confirm: 'Another#2027' } })).status, 409);
    const login = await call('POST', '/admin/login', { body: { username: 'NEWS.DESK', password: 'Headline#2027' } });
    assert.equal(login.status, 200, 'username is not case-sensitive');
    const news = login.json.token;

    // Allowed: news (drafts and published), homepage headlines, news tags.
    const draft = { id: 'news-draft-1', title: 'Flyover opens next week', tag: 'Civic', source: 'TMB', url: 'https://example.com/a', published: false };
    assert.equal((await call('PUT', '/admin/collections/newsItems/news-draft-1', { admin: news, body: draft })).status, 200);
    assert.equal((await call('PUT', '/admin/collections/highlights/hl-n1', { admin: news, body: { id: 'hl-n1', text: 'Water supply off on Sunday', active: true } })).status, 200);
    assert.equal((await call('PUT', '/admin/order/highlights', { admin: news, body: { ids: ['hl-n1'] } })).status, 200);
    assert.equal((await call('PUT', '/admin/settings/newsTags', { admin: news, body: { value: ['Civic', 'Sports'] } })).status, 200);
    assert.equal((await call('POST', '/admin/log', { admin: news, body: { action: 'Published news', detail: 'x' } })).status, 204);

    // Refused: everything else.
    for (const [method, path, payload] of [
      ['PUT', '/admin/collections/listings/x1', { id: 'x1', name: 'x', category: 'Doctors' }],
      ['DELETE', '/admin/collections/ads/ad-1'],
      ['PUT', '/admin/settings/siteContent', { value: { siteName: 'Hacked' } }],
      ['PUT', '/admin/settings/features', { value: { community: true } }],
      ['GET', '/admin/backup'],
      ['POST', '/admin/restore', {}],
      ['GET', '/admin/backups'],
      ['GET', '/admin/log'],
      ['GET', '/admin/analytics'],
      ['GET', '/admin/accounts'],
      ['POST', '/admin/accounts', { username: 'evil', role: 'super', password: 'Evil#20270', confirm: 'Evil#20270' }],
      ['GET', '/admin/users'],
      ['DELETE', '/admin/users/a%40b.com'],
    ]) {
      const res = await call(method, path, { admin: news, body: payload });
      assert.equal(res.status, 403, `${method} ${path} must be refused for a News Admin`);
    }

    // What the News Admin's page receives: drafts, but no private data.
    const data = (await call('GET', '/data', { admin: news })).json;
    assert.equal(data.meta.adminAccount.role, 'news');
    assert.deepEqual(data.meta.adminAccount.permissions, ['news']);
    assert.ok(data.newsItems.some((n) => n.id === 'news-draft-1'), 'sees drafts');
    assert.deepEqual(data.inquiries, []);
    assert.deepEqual(data.suggestions, []);
    assert.equal(data.adminLog, undefined);
    assert.ok(data.listings.every((l) => l.status === 'approved'), 'no pending listings');
    assert.equal(data.settings.lastBackupAt, undefined);
    // The public never sees drafts; the Super Admin does.
    assert.ok(!(await call('GET', '/data')).json.newsItems.some((n) => n.id === 'news-draft-1'));
    assert.ok((await call('GET', '/data', { admin })).json.newsItems.some((n) => n.id === 'news-draft-1'));
    const published = await call('PUT', '/admin/collections/newsItems/news-draft-1', { admin: news, body: { ...draft, published: true } });
    assert.equal(published.status, 200);
    assert.ok((await call('GET', '/data')).json.newsItems.some((n) => n.id === 'news-draft-1'), 'published news is public');

    // The log records which account did it.
    const log = (await call('GET', '/admin/log', { admin })).json;
    assert.ok(log.some((r) => r.a === 'Published news' && r.u === 'news.desk'));

    // Turning the account off ends its session at once.
    const id = made.json.id;
    assert.equal((await call('PATCH', `/admin/accounts/${id}`, { admin, body: { active: false } })).status, 200);
    assert.equal((await call('GET', '/data', { admin: news })).json.meta.admin, false, 'old token no longer works');
    assert.equal((await call('POST', '/admin/login', { body: { username: 'news.desk', password: 'Headline#2027' } })).status, 403);
    assert.equal((await call('PATCH', `/admin/accounts/${id}`, { admin, body: { active: true, password: 'Fresh#Head2027', confirm: 'Fresh#Head2027' } })).status, 200);
    assert.equal((await call('POST', '/admin/login', { body: { username: 'news.desk', password: 'Fresh#Head2027' } })).status, 200, 'password reset works');
  });

  test('admin accounts: the last Super Admin cannot be removed, demoted or turned off', async () => {
    const { accounts } = (await call('GET', '/admin/accounts', { admin })).json;
    const me = accounts.find((a) => a.username === 'admin');
    assert.equal(me.role, 'super');
    assert.equal((await call('DELETE', `/admin/accounts/${me.id}`, { admin })).status, 400, 'not yourself');
    assert.equal((await call('PATCH', `/admin/accounts/${me.id}`, { admin, body: { role: 'news' } })).status, 400);
    assert.equal((await call('PATCH', `/admin/accounts/${me.id}`, { admin, body: { active: false } })).status, 400);
    assert.equal((await call('POST', '/admin/accounts', { admin, body: { username: 'X!', role: 'news', password: 'Headline#2027', confirm: 'Headline#2027' } })).status, 400);
    const second = await call('POST', '/admin/accounts', { admin, body: { username: 'priya', role: 'super', password: 'Second#Admin27', confirm: 'Second#Admin27' } });
    assert.equal(second.status, 201);
    assert.equal((await call('DELETE', `/admin/accounts/${second.json.id}`, { admin })).status, 204);
  });

  test('a signed-in user deletes their own profile after confirming their email', async () => {
    const carol = await signIn('carol@example.com');
    const item = { name: 'Old study table', price: 1500, contact: '9876543210', details: 'Wooden table, good condition', photos: [PHOTO] };
    assert.equal((await call('POST', '/market', { user: carol, body: item })).status, 201);
    assert.equal((await call('POST', '/site-reviews', { user: carol, body: { rating: 5, text: 'Very useful site' } })).status, 201);
    assert.equal((await call('POST', '/welfare', { user: carol, body: { type: 'donate_blood', name: 'Carol', phone: '9876500000', bloodGroup: 'O+', consent: true } })).status, 201);

    const me = await call('GET', '/me', { user: carol });
    assert.equal(me.status, 200);
    assert.deepEqual(me.json.counts, { usedItems: 1, donorProfiles: 1, ratings: 0, siteReviews: 1, forumPosts: 0 });
    assert.equal(me.json.recentSignIn, true);
    assert.equal((await call('GET', '/me')).status, 401, 'needs sign-in');

    assert.equal((await call('POST', '/me/delete', { user: carol, body: { confirmEmail: 'carol@example.com' }, client: false })).status, 403, 'other sites cannot do it');
    const wrong = await call('POST', '/me/delete', { user: carol, body: { confirmEmail: 'someone@example.com' } });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.json.code, 'confirm_email');

    // An old sign-in must be renewed first (the email is verified by Google again).
    await db.query("UPDATE user_sessions SET created_at = now() - interval '1 hour' WHERE email = 'carol@example.com'");
    const stale = await call('POST', '/me/delete', { user: carol, body: { confirmEmail: 'carol@example.com' } });
    assert.equal(stale.status, 401);
    assert.equal(stale.json.code, 'reauth_required');
    assert.equal((await call('GET', '/me', { user: carol })).json.recentSignIn, false);

    const fresh = await signIn('carol@example.com');
    const done = await call('POST', '/me/delete', { user: fresh, body: { confirmEmail: ' Carol@Example.com ' } });
    assert.equal(done.status, 200);
    assert.deepEqual(done.json, { usedItems: 1, donorProfiles: 1, ratings: 0, siteReviews: 1, forumPosts: 0, account: 1 });
    assert.match(done.cookie, /ns_session=;/, 'cookie cleared');

    assert.equal((await call('GET', '/data', { user: fresh })).json.meta.user, null, 'signed out everywhere');
    assert.equal((await call('GET', '/data', { user: carol })).json.meta.user, null);
    const all = (await call('GET', '/data', { admin })).json;
    assert.ok(!all.market.some((m) => m.email === 'carol@example.com'));
    assert.ok(!all.siteReviews.some((r) => r.email === 'carol@example.com'));
    assert.ok(!all.welfareSubmissions.some((w) => w.ownerEmail === 'carol@example.com'));
    assert.ok((await call('GET', '/admin/log', { admin })).json.some((r) => r.a === 'User deleted own account'));
  });

  test('Super Admin sees registered users and can delete an account', async () => {
    const dave = await signIn('dave@example.com');
    assert.equal((await call('POST', '/site-reviews', { user: dave, body: { rating: 4, text: 'Good portal' } })).status, 201);
    const users = (await call('GET', '/admin/users', { admin })).json;
    const row = users.find((u) => u.email === 'dave@example.com');
    assert.equal(row.counts.siteReviews, 1);
    assert.equal(row.sessions, 1);
    assert.equal((await call('GET', '/admin/users')).status, 401);
    const removed = await call('DELETE', '/admin/users/dave%40example.com', { admin });
    assert.equal(removed.status, 200);
    assert.equal(removed.json.siteReviews, 1);
    assert.equal((await call('GET', '/data', { user: dave })).json.meta.user, null);
    assert.equal((await call('DELETE', '/admin/users/nobody%40example.com', { admin })).status, 404);
  });

  test('automatic backups: made, listed, downloaded and restored; once a day', async () => {
    const made = await call('POST', '/admin/backups', { admin });
    assert.equal(made.status, 201);
    assert.match(made.json.name, /^nagarsaathi-manual-\d{4}-\d{2}-\d{2}-\d{6}\.json$/);
    assert.equal(made.json.storage, 'database');
    const listed = (await call('GET', '/admin/backups', { admin })).json;
    assert.equal(listed.storage, 'database');
    assert.ok(listed.backups.some((b) => b.name === made.json.name && b.sizeBytes > 100));
    const file = await call('GET', '/admin/backups/' + made.json.name, { admin });
    assert.equal(file.status, 200);
    assert.equal(file.json.type, 'nagarsaathi-server-backup');
    assert.equal((await call('GET', '/admin/backups/..%2Fetc%2Fpasswd', { admin })).status, 400);
    assert.equal((await call('POST', `/admin/backups/${made.json.name}/restore`, { admin })).status, 200);

    const { createBackupStore } = await import('../src/autoBackup.js');
    const store = createBackupStore({ repo: createRepository(db), config: { backupKeep: 3 } });
    await db.query("DELETE FROM site_settings WHERE key = 'lastAutoBackupAt'");
    assert.equal(await store.claimDaily(), true, 'first run of the day');
    assert.equal(await store.claimDaily(), false, 'not twice in a day');
    for (let i = 0; i < 4; i += 1) {
      await store.run('auto');
      await new Promise((r) => setTimeout(r, 1100)); // names have one-second precision
    }
    assert.equal((await store.list()).length, 3, 'keeps only the newest BACKUP_KEEP files');
  });

  test('CMS settings: site content is public, size-limited and admin-only to change', async () => {
    const content = { siteName: 'NagarSaathi', tagline: 'Your city. Your saathi.', helpdeskEmail: 'support@nagarsaathi.in' };
    assert.equal((await call('PUT', '/admin/settings/siteContent', { admin, body: { value: content } })).status, 200);
    assert.equal((await call('PUT', '/admin/settings/cities', { admin, body: { value: [{ value: 'Tinsukia', label: 'Tinsukia, Assam', live: true }] } })).status, 200);
    const settings = (await call('GET', '/data')).json.settings;
    assert.deepEqual(settings.siteContent, content);
    assert.equal(settings.cities.length, 1);
    assert.equal((await call('PUT', '/admin/settings/siteContent', { body: { value: content } })).status, 401);
    assert.equal((await call('PUT', '/admin/settings/siteContent', { admin, body: { value: { logo: 'x'.repeat(1000 * 1024) } } })).status, 413);
    assert.equal((await call('PUT', '/admin/settings/lastAutoBackupAt', { admin, body: { value: '2000-01-01' } })).status, 404);
  });

  test('business videos: upload link, upload, listing, playback, removal', async () => {
    const origin = base.replace(/\/api$/, '');
    // 5 MB of varied bytes, so seeking into the middle is exercised.
    const bytes = Buffer.alloc(5 * 1024 * 1024 + 123);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + (i >> 11)) & 255;
    assert.equal((await call('POST', '/media/upload-ticket', { body: { type: 'image/png', size: 10 } })).status, 400);
    assert.equal((await call('POST', '/media/upload-ticket', { body: { type: 'video/mp4', size: 51 * 1024 * 1024 } })).status, 413);
    const ticket = await call('POST', '/media/upload-ticket', { body: { type: 'video/mp4', size: bytes.length } });
    assert.equal(ticket.status, 200);
    assert.match(ticket.json.key, /^videos\/unclaimed\/[0-9a-f-]{36}\.mp4$/);
    const put = (url, data, type = 'video/mp4') => fetch(origin + url, { method: 'PUT', headers: { 'Content-Type': type }, body: data });
    // A changed signature, a wrong type, or more bytes than announced are refused.
    assert.equal((await put(ticket.json.url.replace(/sig=[^&]+/, 'sig=forged'), bytes)).status, 403);
    assert.equal((await put(ticket.json.url, bytes, 'video/webm')).status, 400);
    const oversize = await put(ticket.json.url, Buffer.alloc(bytes.length + 10)).catch(() => null); // the server hangs up
    assert.ok(!oversize || oversize.status !== 204);
    assert.equal((await put(ticket.json.url, bytes)).status, 204);
    assert.equal((await put(ticket.json.url, bytes)).status, 409); // each upload link works once

    const listing = { name: 'Video Shop', category: 'Electronics Shops', phone: '9000000077', photos: [PHOTO, PHOTO], contributorHandle: handle };
    // Only a key this server issued for an upload can be attached; the browser cannot name a file.
    assert.equal((await call('POST', '/listings', { body: { ...listing, videoKey: 'videos/listings/00000000-0000-0000-0000-000000000000.mp4' } })).status, 400);
    assert.equal((await call('POST', '/listings', { body: { ...listing, videoKey: '../../etc/passwd' } })).status, 400);
    const sneaky = await call('POST', '/listings', { body: { ...listing, phone: '9000000078', video: { key: 'videos/listings/x.mp4' } } });
    assert.equal(sneaky.json.video, null);
    const made = await call('POST', '/listings', { body: { ...listing, videoKey: ticket.json.key } });
    assert.equal(made.status, 201);
    const video = made.json.video;
    assert.match(video.key, /^videos\/listings\/[0-9a-f-]{36}\.mp4$/);
    assert.deepEqual([video.type, video.size], ['video/mp4', bytes.length]);
    // The same upload cannot be attached twice.
    assert.equal((await call('POST', '/listings', { body: { ...listing, phone: '9000000079', videoKey: ticket.json.key } })).status, 400);

    // Pending: not in the public data. Approved: public, and the video plays (with seeking).
    assert.ok(!(await call('GET', '/data')).json.listings.some((l) => l.id === made.json.id));
    assert.equal((await call('PUT', `/admin/collections/listings/${made.json.id}`, { admin, body: { ...made.json, status: 'approved' } })).status, 200);
    const pub = (await call('GET', '/data')).json.listings.find((l) => l.id === made.json.id);
    assert.deepEqual(pub.video, video);
    const play = await fetch(origin + '/api/media/' + video.key, { headers: { Range: 'bytes=0-99' } });
    assert.equal(play.status, 206);
    assert.equal(play.headers.get('content-range'), `bytes 0-99/${bytes.length}`);
    assert.deepEqual(Buffer.from(await play.arrayBuffer()), bytes.subarray(0, 100));
    const middle = await fetch(origin + '/api/media/' + video.key, { headers: { Range: 'bytes=3000000-3000999' } });
    assert.deepEqual(Buffer.from(await middle.arrayBuffer()), bytes.subarray(3000000, 3001000));
    const tail = await fetch(origin + '/api/media/' + video.key, { headers: { Range: 'bytes=-50' } });
    assert.deepEqual(Buffer.from(await tail.arrayBuffer()), bytes.subarray(bytes.length - 50));
    const open = await fetch(origin + '/api/media/' + video.key, { headers: { Range: 'bytes=0-' } }); // players ask like this
    assert.equal(open.status, 206);
    assert.equal((await open.arrayBuffer()).byteLength, bytes.length);
    const whole = await fetch(origin + '/api/media/' + video.key);
    assert.equal(whole.status, 200);
    assert.ok(Buffer.from(await whole.arrayBuffer()).equals(bytes));
    assert.equal((await fetch(origin + '/api/media/' + video.key, { headers: { Range: `bytes=${bytes.length}-` } })).status, 416);
    assert.equal((await fetch(origin + '/api/media/' + ticket.json.key)).status, 404); // unclaimed files are never served

    // The admin can remove the video but not point the listing at another file.
    const other = { ...pub, ...made.json, status: 'approved', video: { ...video, key: 'videos/listings/11111111-1111-1111-1111-111111111111.mp4' } };
    assert.equal((await call('PUT', `/admin/collections/listings/${made.json.id}`, { admin, body: other })).status, 400);
    assert.equal((await call('DELETE', `/admin/collections/listings/${made.json.id}`, { admin })).status, 204);
    assert.equal((await fetch(origin + '/api/media/' + video.key)).status, 404); // deleted with its listing
  });

  test('coming soon: secret preview link', async () => {
    assert.equal((await call('GET', '/data')).json.meta.previewAccess, false);
    assert.equal((await call('PUT', '/admin/settings/comingSoon', { admin, body: { value: { enabled: true, title: 'Launching soon' } } })).status, 200);
    const pub = (await call('GET', '/data')).json;
    assert.equal(pub.settings.comingSoon.enabled, true);
    // The key itself is never public, and cannot be set to a chosen value.
    assert.equal((await call('PUT', '/admin/settings/previewKey', { admin, body: { value: 'easy' } })).status, 404);
    assert.equal((await call('POST', '/admin/preview-key')).status, 401);
    const { key } = (await call('POST', '/admin/preview-key', { admin })).json;
    assert.match(key, /^[\w-]{16}$/);
    assert.ok(!JSON.stringify((await call('GET', '/data')).json).includes(key));

    assert.equal((await call('POST', '/preview', { body: { key: 'wrong' } })).status, 403);
    const opened = await call('POST', '/preview', { body: { key } });
    assert.equal(opened.status, 200);
    assert.match(opened.cookie, /ns_preview=.*HttpOnly/);
    const cookie = opened.cookie.split(';')[0];
    assert.equal((await call('GET', '/data', { user: cookie })).json.meta.previewAccess, true);
    // A new link cuts off browsers that used the old one.
    await call('POST', '/admin/preview-key', { admin });
    assert.equal((await call('GET', '/data', { user: cookie })).json.meta.previewAccess, false);
    assert.equal((await call('GET', '/data', { admin })).json.meta.previewAccess, true);
    await call('PUT', '/admin/settings/comingSoon', { admin, body: { value: { enabled: false } } });
  });

  test('photos are saved as files; the admin downloads everything as one ZIP', async () => {
    const origin = base.replace(/\/api$/, '');
    const fileOf = (url) => join(MEDIA_DIR, url.replace('/api/media/', ''));
    const photoUrl = /^\/api\/media\/photos\/[0-9a-f-]{36}\.jpg$/;

    // A listing's photos become files; the record keeps only their addresses.
    const listing = { name: 'Photo Shop', category: 'Doctors', phone: '9000000088', photos: [PHOTO, PHOTO], contributorHandle: handle };
    const made = await call('POST', '/listings', { body: listing });
    assert.equal(made.status, 201);
    made.json.photos.forEach((p) => assert.match(p, photoUrl));
    assert.ok(existsSync(fileOf(made.json.photos[0])));
    const stored = (await db.query('SELECT data FROM listings WHERE id = $1', [made.json.id])).rows[0].data;
    assert.ok(!JSON.stringify(stored).includes('data:image'));
    const shown = await fetch(origin + made.json.photos[0]);
    assert.equal(shown.status, 200);
    assert.match(shown.headers.get('content-type'), /image\/jpeg/);
    assert.match(shown.headers.get('cache-control'), /immutable/);

    // Something that only claims to be a photo is refused.
    const fake = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    assert.equal((await call('POST', '/listings', { body: { ...listing, phone: '9000000089', photos: [fake, fake] } })).status, 400);
    assert.equal((await fetch(origin + '/api/media/../.env')).status, 404);
    assert.equal((await fetch(origin + '/api/media/videos/unclaimed/x.mp4')).status, 404);

    // The admin replaces a photo: the dropped file is deleted, the new one written.
    const [keep, drop] = made.json.photos;
    assert.equal((await call('PUT', `/admin/collections/listings/${made.json.id}`, { admin, body: { ...made.json, status: 'approved', photos: [keep, PHOTO] } })).status, 200);
    assert.ok(existsSync(fileOf(keep)) && !existsSync(fileOf(drop)));

    // The logo is a file too; changing it removes the old one.
    assert.equal((await call('PUT', '/admin/settings/siteContent', { admin, body: { value: { name: 'NagarSaathi', logo: PHOTO } } })).status, 200);
    const logo = (await call('GET', '/data')).json.settings.siteContent.logo;
    assert.match(logo, photoUrl);

    // Download everything: only a Super Admin can get the link, and it works for a while only.
    assert.equal((await call('POST', '/admin/export-link')).status, 401);
    const link = await call('POST', '/admin/export-link', { admin });
    assert.equal(link.status, 200);
    assert.ok(link.json.photos >= 3);
    assert.equal((await fetch(origin + link.json.url.replace(/sig=[^&]+/, 'sig=forged'))).status, 403);
    assert.equal((await fetch(origin + link.json.url.replace(/expires=\d+/, 'expires=1'))).status, 403);
    const zip = await fetch(origin + link.json.url);
    assert.equal(zip.status, 200);
    assert.match(zip.headers.get('content-disposition'), /nagarsaathi-everything-\d{4}-\d{2}-\d{2}\.zip/);
    const zipFile = join(MEDIA_DIR, 'test-download.zip');
    writeFileSync(zipFile, Buffer.from(await zip.arrayBuffer()));
    const names = execFileSync('unzip', ['-Z1', zipFile]).toString().trim().split('\n');
    assert.ok(names.includes('README.txt') && names.includes('data/nagarsaathi-backup.json'));
    for (const p of [keep, logo]) assert.ok(names.includes(p.replace('/api/media/', '')), p);
    assert.ok(!names.includes(drop.replace('/api/media/', '')));
    const inside = JSON.parse(execFileSync('unzip', ['-p', zipFile, 'data/nagarsaathi-backup.json']).toString());
    assert.equal(inside.type, 'nagarsaathi-server-backup');
    assert.ok(inside.collections.listings.some((l) => l.id === made.json.id));
    assert.deepEqual(execFileSync('unzip', ['-p', zipFile, keep.replace('/api/media/', '')]), readFileSync(fileOf(keep)));
    rmSync(zipFile);

    // Deleting the listing deletes its photo files.
    assert.equal((await call('DELETE', `/admin/collections/listings/${made.json.id}`, { admin })).status, 204);
    assert.ok(!existsSync(fileOf(keep)));
  });

  test('admin login locks after 5 wrong passwords', async () => {
    assert.equal((await call('POST', '/admin/login', { body: { username: 'news.desk', password: 'wrong-password' } })).status, 401);
    assert.equal((await call('POST', '/admin/login', { body: { username: 'no-such-admin', password: 'Assam#Tea2027' } })).status, 401, 'unknown username');
    for (let i = 0; i < 2; i += 1) assert.equal((await call('POST', '/admin/login', { body: { password: 'wrong' } })).status, 401);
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
