import { timingSafeEqual } from 'node:crypto';
import { checkPassword, hashPassword, passwordProblem, rateLimiter } from '../auth.js';
import { exportBackup, restoreBackup, cleanEvent } from '../backup.js';
import { ADMIN_SETTINGS, COLLECTIONS, HttpError, ID_PATTERN } from '../collections.js';
import { body, str } from '../util.js';

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 30 * 1000;
const HOURLY_FAILED_LOGINS = 30;

/** Admin login and everything the admin panel changes. */
export function adminRoutes(api, { repo, tokens, sessions, viewerOf, requireAdmin, config, limit }) {
  const shortLock = rateLimiter(MAX_FAILED_LOGINS - 1, LOCKOUT_MS);
  const hourlyLock = rateLimiter(HOURLY_FAILED_LOGINS, 60 * 60 * 1000);
  const lockedOut = new Map(); // ip → time the lock ends

  const adminRow = async () => (await repo.query('SELECT * FROM admin_users ORDER BY id LIMIT 1')).rows[0];

  // ---------- Login ----------

  api.post('/admin/login', async (req, res) => {
    const until = lockedOut.get(req.ip) || 0;
    if (until > Date.now()) {
      throw new HttpError(429, 'Too many wrong attempts. Try again in ' + Math.ceil((until - Date.now()) / 1000) + ' seconds.');
    }
    const password = str(body(req).password, 200);
    const admin = await adminRow();
    if (!admin) throw new HttpError(409, 'No admin password has been created yet.');
    if (password && (await checkPassword(password, admin.password_hash))) {
      lockedOut.delete(req.ip);
      await repo.log('Admin login', 'Admin panel unlocked');
      return res.json({ token: await tokens.signAdmin(admin) });
    }
    await repo.log('Failed admin login', 'Wrong password from ' + req.ip);
    const withinShort = shortLock(req.ip);
    const withinHour = hourlyLock(req.ip);
    if (!withinShort || !withinHour) {
      lockedOut.set(req.ip, Date.now() + (withinHour ? LOCKOUT_MS : 15 * 60 * 1000));
      throw new HttpError(429, withinHour ? 'Too many wrong attempts. Locked for 30 seconds.' : 'Too many wrong attempts. Locked for 15 minutes.');
    }
    throw new HttpError(401, 'Wrong password.');
  });

  const sameText = (a, b) => {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && timingSafeEqual(x, y);
  };

  /**
   * First-time setup from the website, only while no admin exists. In production it needs the
   * ADMIN_SETUP_CODE set on the server; without one, it is off (use npm run create-admin).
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
      `INSERT INTO admin_users (username, password_hash) SELECT 'admin', $1
       WHERE NOT EXISTS (SELECT 1 FROM admin_users) RETURNING *`,
      [hash],
    );
    if (!rows[0]) throw new HttpError(409, 'An admin password already exists.');
    await repo.log('Admin password created', 'First-time admin setup');
    res.status(201).json({ token: await tokens.signAdmin(rows[0]) });
  });

  api.post('/admin/password', requireAdmin, async (req, res) => {
    const { current, next, confirm } = body(req);
    const viewer = await viewerOf(req);
    const admin = (await repo.query('SELECT * FROM admin_users WHERE id = $1', [viewer.adminId])).rows[0];
    if (!(await checkPassword(String(current || ''), admin.password_hash))) {
      await repo.log('Password change failed', 'Wrong current password');
      throw new HttpError(400, 'Current password is wrong.');
    }
    const problem = passwordProblem(next, confirm);
    if (problem) throw new HttpError(400, problem);
    const { rows } = await repo.query(
      `UPDATE admin_users SET password_hash = $1, token_version = token_version + 1, updated_at = now() WHERE id = $2 RETURNING *`,
      [await hashPassword(next), admin.id],
    );
    await repo.log('Password changed', 'Admin password updated; other admin sessions were logged out');
    res.json({ token: await tokens.signAdmin(rows[0]) });
  });

  /** Logs a citizen out on every device (e.g. a misused or lost account). */
  api.delete('/admin/users/:email/sessions', requireAdmin, async (req, res) => {
    const email = str(req.params.email, 320).toLowerCase();
    const ended = await sessions.revokeAll(email);
    await repo.log('Ended user sessions', email + ' (' + ended + ')');
    res.json({ ended });
  });

  // ---------- Records ----------

  const collectionOf = (req) => {
    const name = req.params.collection;
    if (!Object.hasOwn(COLLECTIONS, name)) throw new HttpError(404, 'Unknown collection.');
    if (!ID_PATTERN.test(req.params.id || '')) throw new HttpError(400, 'Invalid id.');
    return name;
  };

  /** Creates or replaces one record with exactly what the admin panel holds. */
  api.put('/admin/collections/:collection/:id', requireAdmin, async (req, res) => {
    const name = collectionOf(req);
    const record = body(req);
    if (record.id !== req.params.id) throw new HttpError(400, 'Record id does not match the URL.');
    await repo.upsert(name, record);
    res.json({ ok: true });
  });

  api.delete('/admin/collections/:collection/:id', requireAdmin, async (req, res) => {
    const name = collectionOf(req);
    await repo.remove(name, req.params.id);
    res.status(204).end();
  });

  /** Saves the manual order of the highlights scroll bar. */
  api.put('/admin/order/highlights', requireAdmin, async (req, res) => {
    const ids = Array.isArray(body(req).ids) ? body(req).ids.filter((id) => ID_PATTERN.test(String(id))) : [];
    await repo.tx(async (q) => {
      for (const [index, id] of ids.entries()) await q('UPDATE highlights SET position = $1 WHERE id = $2', [index, id]);
    });
    res.json({ ok: true });
  });

  api.put('/admin/settings/:key', requireAdmin, async (req, res) => {
    const key = req.params.key;
    if (!ADMIN_SETTINGS.includes(key)) throw new HttpError(404, 'Unknown setting.');
    const value = body(req).value;
    if (value === undefined || Buffer.byteLength(JSON.stringify(value)) > 200 * 1024) throw new HttpError(400, 'Invalid setting value.');
    await repo.setSetting(key, value);
    res.json({ ok: true });
  });

  // ---------- Activity log ----------

  api.post('/admin/log', requireAdmin, async (req, res) => {
    const { action, detail } = body(req);
    await repo.log(str(action, 80) || 'Admin action', str(detail, 240));
    res.status(204).end();
  });

  api.get('/admin/log', requireAdmin, async (req, res) => res.json(await repo.readLog()));

  // ---------- Analytics (all visitors, all devices) ----------

  api.get('/admin/analytics', requireAdmin, async (req, res) => res.json(await repo.readAnalytics()));

  api.post('/admin/analytics/import', requireAdmin, async (req, res) => {
    const events = Array.isArray(body(req).events) ? body(req).events : [];
    const valid = events.filter((e) => e && typeof e.type === 'string' && !Number.isNaN(Date.parse(e.time)));
    await repo.addAnalytics(valid.map(cleanEvent));
    res.json({ imported: valid.length });
  });

  api.delete('/admin/analytics', requireAdmin, async (req, res) => {
    await repo.query('DELETE FROM analytics_events');
    await repo.log('Analytics reset', '');
    res.status(204).end();
  });

  // ---------- Backup & restore ----------

  api.get('/admin/backup', requireAdmin, async (req, res) => {
    const backup = await exportBackup(repo);
    await repo.setSetting('lastBackupAt', backup.createdAt);
    await repo.log('Backup downloaded', '');
    res.set('Content-Disposition', `attachment; filename="nagarsaathi-backup-${backup.createdAt.slice(0, 10)}.json"`);
    res.json(backup);
  });

  api.post('/admin/restore', requireAdmin, async (req, res) => {
    const result = await restoreBackup(repo, body(req));
    await repo.log('Backup restored', Object.entries(result.counts).map(([k, n]) => k + ' ' + n).join(', ') + (result.skipped ? ` (${result.skipped} skipped)` : ''));
    res.json(result);
  });
}
