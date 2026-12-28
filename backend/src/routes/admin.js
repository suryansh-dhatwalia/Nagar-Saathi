import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import archiver from 'archiver';
import { isVideoKey } from '../media.js';
import { accountSummary, deleteAccount, describeCounts } from '../accounts.js';
import { checkPassword, hashPassword, passwordProblem, rateLimiter } from '../auth.js';
import { exportBackup, restoreBackup, cleanEvent } from '../backup.js';
import { ADMIN_SETTINGS, COLLECTIONS, DEFAULT_SETTING_MAX_BYTES, HttpError, ID_PATTERN, SERVER_SETTINGS, SETTING_MAX_BYTES } from '../collections.js';
import { ROLES, ROLE_NAMES, canEditCollection, canEditSetting } from '../permissions.js';
import { body, str } from '../util.js';

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 30 * 1000;
const HOURLY_FAILED_LOGINS = 30;
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/;

let dummy = null;
/** A real bcrypt hash to compare against when the username does not exist (same reply time). */
const dummyHash = () => (dummy ||= hashPassword('not-a-real-account-' + Date.now()));

/** An admin account as the admin panel sees it (never the password hash). */
const accountView = (row) => ({
  id: row.id,
  username: row.username,
  displayName: row.display_name || '',
  role: row.role,
  roleName: ROLE_NAMES[row.role] || row.role,
  active: row.active,
  lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
  createdAt: new Date(row.created_at).toISOString(),
});

/** Admin login and everything the admin panel changes. */
export function adminRoutes(api, { repo, tokens, sessions, viewerOf, requireAdmin, requireSuper, config, limit, backups, media }) {
  const shortLock = rateLimiter(MAX_FAILED_LOGINS - 1, LOCKOUT_MS);
  const hourlyLock = rateLimiter(HOURLY_FAILED_LOGINS, 60 * 60 * 1000);
  const lockedOut = new Map(); // ip → time the lock ends

  /** Logs an admin action with the account that did it. */
  const audit = async (req, action, detail = '') => repo.log(action, detail, (await viewerOf(req)).username);

  // ---------- Login ----------

  /**
   * Username + password. The username may be left out: it then means "admin", the account
   * created by the first-time setup (so the old one-password login still works).
   */
  api.post('/admin/login', async (req, res) => {
    const until = lockedOut.get(req.ip) || 0;
    if (until > Date.now()) {
      throw new HttpError(429, 'Too many wrong attempts. Try again in ' + Math.ceil((until - Date.now()) / 1000) + ' seconds.');
    }
    const input = body(req);
    const username = (str(input.username, 80) || 'admin').toLowerCase();
    const password = str(input.password, 200);
    const { rows: any } = await repo.query('SELECT 1 FROM admin_users LIMIT 1');
    if (!any[0]) throw new HttpError(409, 'No admin password has been created yet.');
    const admin = (await repo.query('SELECT * FROM admin_users WHERE lower(username) = $1', [username])).rows[0];
    // The password is checked even for an unknown or disabled account, so the reply time
    // does not reveal which usernames exist.
    const ok = await checkPassword(password || '-', admin ? admin.password_hash : await dummyHash());
    if (admin && ok && password) {
      if (!admin.active) throw new HttpError(403, 'This admin account is turned off. Ask the Super Admin.');
      lockedOut.delete(req.ip);
      await repo.query('UPDATE admin_users SET last_login_at = now() WHERE id = $1', [admin.id]);
      await repo.log('Admin login', (ROLE_NAMES[admin.role] || admin.role) + ' signed in', admin.username);
      return res.json({ token: await tokens.signAdmin(admin), role: admin.role });
    }
    await repo.log('Failed admin login', 'Wrong username or password from ' + req.ip + ' (username: ' + username.slice(0, 40) + ')');
    const withinShort = shortLock(req.ip);
    const withinHour = hourlyLock(req.ip);
    if (!withinShort || !withinHour) {
      lockedOut.set(req.ip, Date.now() + (withinHour ? LOCKOUT_MS : 15 * 60 * 1000));
      throw new HttpError(429, withinHour ? 'Too many wrong attempts. Locked for 30 seconds.' : 'Too many wrong attempts. Locked for 15 minutes.');
    }
    throw new HttpError(401, 'Wrong username or password.');
  });

  const sameText = (a, b) => {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && timingSafeEqual(x, y);
  };

  /**
   * First-time setup from the website, only while no admin exists. In production it needs the
   * ADMIN_SETUP_CODE set on the server; without one, it is off (use npm run create-admin).
   * Creates the Super Admin account "admin".
   */
  api.post('/admin/setup', limit('admin-setup', 10, 15 * 60 * 1000, 'Too many attempts. Try again in 15 minutes.'), async (req, res) => {
    if (!config.allowAdminSetup) throw new HttpError(403, 'Admin setup from the website is turned off. Run "npm run create-admin" on the server.');
    const { password, confirm, setupCode } = body(req);
    if (config.adminSetupCode && !sameText(setupCode || '', config.adminSetupCode)) {
      await repo.log('Failed admin setup', 'Wrong setup code from ' + req.ip);
      throw new HttpError(403, 'Wrong setup code. Use the ADMIN_SETUP_CODE set on the server.');
    }
    const problem = passwordProblem(password, confirm);
    if (problem) throw new HttpError(400, problem);
    const hash = await hashPassword(password);
    // Inserts only if there is still no admin, so two people cannot both "set up".
    const { rows } = await repo.query(
      `INSERT INTO admin_users (username, password_hash, role, display_name) SELECT 'admin', $1, 'super', 'Super Admin'
       WHERE NOT EXISTS (SELECT 1 FROM admin_users) RETURNING *`,
      [hash],
    );
    if (!rows[0]) throw new HttpError(409, 'An admin password already exists.');
    await repo.log('Admin password created', 'First-time admin setup', 'admin');
    res.status(201).json({ token: await tokens.signAdmin(rows[0]), role: 'super' });
  });

  /** Any admin changes their own password. Their other sessions are logged out. */
  api.post('/admin/password', requireAdmin, async (req, res) => {
    const { current, next, confirm } = body(req);
    const viewer = await viewerOf(req);
    const admin = (await repo.query('SELECT * FROM admin_users WHERE id = $1', [viewer.adminId])).rows[0];
    if (!(await checkPassword(String(current || ''), admin.password_hash))) {
      await audit(req, 'Password change failed', 'Wrong current password');
      throw new HttpError(400, 'Current password is wrong.');
    }
    const problem = passwordProblem(next, confirm);
    if (problem) throw new HttpError(400, problem);
    const { rows } = await repo.query(
      `UPDATE admin_users SET password_hash = $1, token_version = token_version + 1, updated_at = now() WHERE id = $2 RETURNING *`,
      [await hashPassword(next), admin.id],
    );
    await audit(req, 'Password changed', 'Own password updated; other sessions of this account were logged out');
    res.json({ token: await tokens.signAdmin(rows[0]) });
  });

  // ---------- Admin accounts (Super Admin) ----------

  const activeSupers = async (q = repo.query) => (await q("SELECT count(*)::int AS n FROM admin_users WHERE role = 'super' AND active")).rows[0].n;

  api.get('/admin/accounts', requireSuper, async (req, res) => {
    const { rows } = await repo.query('SELECT * FROM admin_users ORDER BY id');
    res.json({ accounts: rows.map(accountView), roles: ROLES.map((r) => ({ value: r, label: ROLE_NAMES[r] })) });
  });

  api.post('/admin/accounts', requireSuper, async (req, res) => {
    const input = body(req);
    const username = str(input.username, 40).toLowerCase();
    if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, 'Username: 3–40 characters, small letters, numbers, dot, dash or underscore.');
    const role = ROLES.includes(input.role) ? input.role : null;
    if (!role) throw new HttpError(400, 'Choose a role.');
    const problem = passwordProblem(input.password, input.confirm);
    if (problem) throw new HttpError(400, problem);
    const { rows } = await repo.query(
      `INSERT INTO admin_users (username, password_hash, role, display_name) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING RETURNING *`,
      [username, await hashPassword(input.password), role, str(input.displayName, 80)],
    );
    if (!rows[0]) throw new HttpError(409, 'This username is already taken.');
    await audit(req, 'Admin account created', username + ' (' + ROLE_NAMES[role] + ')');
    res.status(201).json(accountView(rows[0]));
  });

  /** Changes name, role, on/off or resets the password. Role, on/off and password changes log that account out. */
  api.patch('/admin/accounts/:id', requireSuper, async (req, res) => {
    const viewer = await viewerOf(req);
    const id = Number(req.params.id);
    const input = body(req);
    const result = await repo.tx(async (q) => {
      const current = (await q('SELECT * FROM admin_users WHERE id = $1 FOR UPDATE', [id])).rows[0];
      if (!current) throw new HttpError(404, 'Admin account not found.');
      const next = { display_name: current.display_name, role: current.role, active: current.active, password_hash: current.password_hash };
      const changes = [];
      if (typeof input.displayName === 'string') next.display_name = str(input.displayName, 80);
      if (input.role !== undefined) {
        if (!ROLES.includes(input.role)) throw new HttpError(400, 'Unknown role.');
        next.role = input.role;
      }
      if (typeof input.active === 'boolean') next.active = input.active;
      if (input.password !== undefined) {
        const problem = passwordProblem(input.password, input.confirm);
        if (problem) throw new HttpError(400, problem);
        next.password_hash = await hashPassword(input.password);
        changes.push('password reset');
      }
      if (id === viewer.adminId && (next.role !== 'super' || !next.active)) {
        throw new HttpError(400, 'You cannot remove your own Super Admin role or turn off your own account.');
      }
      if (current.role === 'super' && current.active && (next.role !== 'super' || !next.active) && (await activeSupers(q)) <= 1) {
        throw new HttpError(400, 'Keep at least one active Super Admin.');
      }
      if (next.role !== current.role) changes.push('role → ' + ROLE_NAMES[next.role]);
      if (next.active !== current.active) changes.push(next.active ? 'turned on' : 'turned off');
      if (next.display_name !== current.display_name) changes.push('name → ' + (next.display_name || '—'));
      const logout = next.role !== current.role || next.active !== current.active || next.password_hash !== current.password_hash;
      const { rows } = await q(
        `UPDATE admin_users SET display_name = $1, role = $2, active = $3, password_hash = $4,
           token_version = token_version + $5, updated_at = now() WHERE id = $6 RETURNING *`,
        [next.display_name, next.role, next.active, next.password_hash, logout ? 1 : 0, id],
      );
      return { row: rows[0], changes };
    });
    if (result.changes.length) await audit(req, 'Admin account updated', result.row.username + ': ' + result.changes.join(', '));
    res.json(accountView(result.row));
  });

  api.delete('/admin/accounts/:id', requireSuper, async (req, res) => {
    const viewer = await viewerOf(req);
    const id = Number(req.params.id);
    if (id === viewer.adminId) throw new HttpError(400, 'You cannot delete your own account.');
    const username = await repo.tx(async (q) => {
      const current = (await q('SELECT * FROM admin_users WHERE id = $1 FOR UPDATE', [id])).rows[0];
      if (!current) throw new HttpError(404, 'Admin account not found.');
      if (current.role === 'super' && current.active && (await activeSupers(q)) <= 1) throw new HttpError(400, 'Keep at least one active Super Admin.');
      await q('DELETE FROM admin_users WHERE id = $1', [id]);
      return current.username;
    });
    await audit(req, 'Admin account deleted', username);
    res.status(204).end();
  });

  // ---------- Registered citizens (Super Admin) ----------

  api.get('/admin/users', requireSuper, async (req, res) => {
    const { rows } = await repo.query(
      `SELECT u.email, u.name, u.picture, u.created_at, u.last_login_at,
         (SELECT count(*)::int FROM market_items m WHERE m.seller_email = u.email) AS used_items,
         (SELECT count(*)::int FROM welfare_submissions w WHERE w.owner_email = u.email) AS donor_profiles,
         (SELECT count(*)::int FROM listing_reviews r WHERE r.user_email = u.email) AS ratings,
         (SELECT count(*)::int FROM site_reviews s WHERE s.email = u.email) AS site_reviews,
         (SELECT count(*)::int FROM community_posts c WHERE c.author_email = u.email) AS forum_posts,
         (SELECT count(*)::int FROM user_sessions x WHERE x.email = u.email AND x.revoked_at IS NULL AND x.expires_at > now()) AS sessions
       FROM users u ORDER BY u.last_login_at DESC LIMIT 2000`,
    );
    res.json(rows.map((r) => ({
      email: r.email,
      name: r.name,
      picture: r.picture,
      createdAt: new Date(r.created_at).toISOString(),
      lastLoginAt: new Date(r.last_login_at).toISOString(),
      counts: { usedItems: r.used_items, donorProfiles: r.donor_profiles, ratings: r.ratings, siteReviews: r.site_reviews, forumPosts: r.forum_posts },
      sessions: r.sessions,
    })));
  });

  /** Logs a citizen out on every device (e.g. a misused or lost account). */
  api.delete('/admin/users/:email/sessions', requireSuper, async (req, res) => {
    const email = str(req.params.email, 320).toLowerCase();
    const ended = await sessions.revokeAll(email);
    await audit(req, 'Ended user sessions', email + ' (' + ended + ')');
    res.json({ ended });
  });

  /** Deletes a citizen's account and everything linked to their email. */
  api.delete('/admin/users/:email', requireSuper, async (req, res) => {
    const email = str(req.params.email, 320).toLowerCase();
    const before = await accountSummary(repo, email);
    const counts = await deleteAccount(repo, email);
    if (!counts.account && !Object.values(before).some(Boolean)) throw new HttpError(404, 'No account with this email.');
    await audit(req, 'User account deleted by admin', email + ': ' + describeCounts(counts));
    res.json(counts);
  });

  // ---------- Records ----------

  const collectionOf = async (req) => {
    const name = req.params.collection;
    if (!Object.hasOwn(COLLECTIONS, name)) throw new HttpError(404, 'Unknown collection.');
    if (!ID_PATTERN.test(req.params.id || '')) throw new HttpError(400, 'Invalid id.');
    if (!canEditCollection(await viewerOf(req), name)) throw new HttpError(403, 'Your admin role cannot change this.', 'forbidden');
    return name;
  };

  /** Creates or replaces one record with exactly what the admin panel holds. */
  api.put('/admin/collections/:collection/:id', requireAdmin, async (req, res) => {
    const name = await collectionOf(req);
    const record = body(req);
    if (record.id !== req.params.id) throw new HttpError(400, 'Record id does not match the URL.');
    let removedVideo = '';
    if (name === 'listings') {
      // The admin may keep or remove a listing's video, but never point it at another file.
      const old = await repo.get('listings', record.id);
      const oldVideo = old && old.video && isVideoKey(old.video.key) ? old.video : null;
      if (record.video && (!oldVideo || record.video.key !== oldVideo.key)) throw new HttpError(400, 'A video can only be added from the listing form.');
      record.video = record.video ? oldVideo : null;
      if (oldVideo && !record.video) removedVideo = oldVideo.key;
    }
    await repo.upsert(name, record);
    if (removedVideo) await media.remove(removedVideo);
    res.json({ ok: true });
  });

  api.delete('/admin/collections/:collection/:id', requireAdmin, async (req, res) => {
    const name = await collectionOf(req);
    const old = name === 'listings' ? await repo.get('listings', req.params.id) : null;
    await repo.remove(name, req.params.id);
    if (old && old.video) await media.remove(old.video.key);
    res.status(204).end();
  });

  /** Saves the manual order of the highlights scroll bar (Super Admin and News Admin). */
  api.put('/admin/order/highlights', requireAdmin, async (req, res) => {
    if (!canEditCollection(await viewerOf(req), 'highlights')) throw new HttpError(403, 'Your admin role cannot change this.', 'forbidden');
    const ids = Array.isArray(body(req).ids) ? body(req).ids.filter((id) => ID_PATTERN.test(String(id))) : [];
    await repo.tx(async (q) => {
      for (const [index, id] of ids.entries()) await q('UPDATE highlights SET position = $1 WHERE id = $2', [index, id]);
    });
    res.json({ ok: true });
  });

  /** Coming Soon: makes a new secret preview link. Older links (and browsers that used them) stop working. */
  api.post('/admin/preview-key', requireSuper, async (req, res) => {
    const key = randomBytes(12).toString('base64url');
    await repo.setSetting('previewKey', key);
    await audit(req, 'Coming Soon preview link changed', 'Older preview links no longer work');
    res.json({ key });
  });

  api.put('/admin/settings/:key', requireAdmin, async (req, res) => {
    const key = req.params.key;
    if (!ADMIN_SETTINGS.includes(key) || SERVER_SETTINGS.includes(key)) throw new HttpError(404, 'Unknown setting.');
    if (!canEditSetting(await viewerOf(req), key)) throw new HttpError(403, 'Your admin role cannot change this.', 'forbidden');
    const value = body(req).value;
    const max = SETTING_MAX_BYTES[key] || DEFAULT_SETTING_MAX_BYTES;
    if (value === undefined) throw new HttpError(400, 'Invalid setting value.');
    if (Buffer.byteLength(JSON.stringify(value)) > max) throw new HttpError(413, 'This is too large to save (for a logo, use a smaller image).');
    await repo.setSetting(key, value);
    res.json({ ok: true });
  });

  // ---------- Activity log ----------

  api.post('/admin/log', requireAdmin, async (req, res) => {
    const { action, detail } = body(req);
    await audit(req, str(action, 80) || 'Admin action', str(detail, 240));
    res.status(204).end();
  });

  api.get('/admin/log', requireSuper, async (req, res) => res.json(await repo.readLog()));

  // ---------- Analytics (all visitors, all devices) ----------

  api.get('/admin/analytics', requireSuper, async (req, res) => res.json(await repo.readAnalytics()));

  api.post('/admin/analytics/import', requireSuper, async (req, res) => {
    const events = Array.isArray(body(req).events) ? body(req).events : [];
    const valid = events.filter((e) => e && typeof e.type === 'string' && !Number.isNaN(Date.parse(e.time)));
    await repo.addAnalytics(valid.map(cleanEvent));
    res.json({ imported: valid.length });
  });

  api.delete('/admin/analytics', requireSuper, async (req, res) => {
    await repo.query('DELETE FROM analytics_events');
    await audit(req, 'Analytics reset', '');
    res.status(204).end();
  });

  // ---------- Backup & restore (Super Admin) ----------

  api.get('/admin/backup', requireSuper, async (req, res) => {
    const backup = await exportBackup(repo);
    await repo.setSetting('lastBackupAt', backup.createdAt);
    await audit(req, 'Backup downloaded', '');
    res.set('Content-Disposition', `attachment; filename="nagarsaathi-backup-${backup.createdAt.slice(0, 10)}.json"`);
    res.json(backup);
  });

  // ---------- Download everything: data + photos + videos in one ZIP (Super Admin) ----------
  // A browser download cannot send the admin token, so the panel first asks for a link that works
  // for 10 minutes, signed with the server secret, and then opens it.

  const EXPORT_MINUTES = 10;
  const exportSig = (expires, by) => createHmac('sha256', config.jwtSecret).update(`export|${expires}|${by}`).digest('base64url');

  api.get('/admin/media/stats', requireSuper, (req, res) => res.json(media.stats()));

  api.post('/admin/export-link', requireSuper, async (req, res) => {
    const by = (await viewerOf(req)).username || 'admin';
    const expires = Math.floor(Date.now() / 1000) + EXPORT_MINUTES * 60;
    const query = new URLSearchParams({ expires: String(expires), by, sig: exportSig(expires, by) });
    res.json({ url: `/api/admin/export?${query}`, ...media.stats() });
  });

  api.get('/admin/export', limit('export', 20, 60 * 60 * 1000, 'Too many downloads in one hour. Try again later.'), async (req, res) => {
    const expires = Number(req.query.expires);
    const by = str(req.query.by, 40);
    const expected = Buffer.from(exportSig(expires, by));
    const given = Buffer.from(String(req.query.sig || ''));
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new HttpError(403, 'This download link is not valid. Open it again from the admin panel.');
    if (expires * 1000 < Date.now()) throw new HttpError(403, 'This download link has expired. Open it again from the admin panel.');

    const backup = await exportBackup(repo);
    const files = media.allFiles();
    const day = backup.createdAt.slice(0, 10);
    await repo.setSetting('lastBackupAt', backup.createdAt);
    await repo.log('Everything downloaded (ZIP)', `${files.length} photo and video file(s)`, by);

    res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="nagarsaathi-everything-${day}.zip"`, 'Cache-Control': 'no-store' });
    const zip = archiver('zip', { zlib: { level: 6 }, forceZip64: false });
    zip.on('warning', (error) => console.warn('ZIP: ' + error.message));
    zip.on('error', (error) => {
      console.warn('ZIP download failed: ' + error.message);
      res.destroy(error);
    });
    zip.pipe(res);
    zip.append(
      [
        'NagarSaathi: everything from the website, downloaded ' + backup.createdAt,
        '',
        'data/nagarsaathi-backup.json  All listings, donors, job seekers, used items, news, ads,',
        '                              settings and the activity log. Admin → Data Backup →',
        '                              Restore From File puts them back.',
        'photos/                       Every photo (listings, used items, adverts, news, the logo).',
        'videos/listings/              Every business video.',
        '',
        'The records refer to photos as /api/media/photos/<name> and to videos as',
        'videos/listings/<name>. To put the files back on a server, copy the photos and videos',
        'folders into its MEDIA_DIR (see DEPLOY.md, "Restore photos and videos").',
        '',
      ].join('\n'),
      { name: 'README.txt' },
    );
    zip.append(JSON.stringify(backup, null, 1), { name: 'data/nagarsaathi-backup.json' });
    // Photos and videos are already compressed: store them as they are (faster, same size).
    for (const file of files) zip.file(file.path, { name: file.name, store: true });
    await zip.finalize();
  });

  api.post('/admin/restore', requireSuper, async (req, res) => {
    const result = await restoreBackup(repo, body(req));
    await audit(req, 'Backup restored', Object.entries(result.counts).map(([k, n]) => k + ' ' + n).join(', ') + (result.skipped ? ` (${result.skipped} skipped)` : ''));
    res.json(result);
  });

  /** Automatic daily backups kept on the server (or in S3). */
  api.get('/admin/backups', requireSuper, async (req, res) => {
    const settings = await repo.getSettings(['lastAutoBackupAt', 'lastBackupAt']);
    res.json({ backups: await backups.list(), storage: backups.storage, keep: backups.keep, lastAutoBackupAt: settings.lastAutoBackupAt || null, lastDownloadAt: settings.lastBackupAt || null });
  });

  api.post('/admin/backups', requireSuper, limit('backup-now', 10, 60 * 60 * 1000, 'Too many backups in one hour. Try again later.'), async (req, res) => {
    res.status(201).json(await backups.run('manual', (await viewerOf(req)).username));
  });

  api.get('/admin/backups/:name', requireSuper, async (req, res) => {
    const content = await backups.read(req.params.name);
    await audit(req, 'Backup downloaded', req.params.name);
    res.set({ 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${req.params.name}"` });
    res.send(content);
  });

  api.post('/admin/backups/:name/restore', requireSuper, async (req, res) => {
    const content = await backups.read(req.params.name);
    const result = await restoreBackup(repo, JSON.parse(content));
    await audit(req, 'Backup restored', req.params.name + ': ' + Object.entries(result.counts).map(([k, n]) => k + ' ' + n).join(', '));
    res.json(result);
  });
}
