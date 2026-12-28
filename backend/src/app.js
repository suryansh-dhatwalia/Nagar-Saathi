import express from 'express';
import { createTokens, rateLimiter, verifyGoogleIdToken } from './auth.js';
import { HttpError } from './collections.js';
import { adminRoutes } from './routes/admin.js';
import { publicRoutes } from './routes/public.js';
import { userRoutes } from './routes/user.js';
import { createSessions } from './sessions.js';
import { createBackupStore } from './autoBackup.js';
import { createMediaStore } from './media.js';
import { withPhotoFiles } from './images.js';

/**
 * Builds the Express app. Dependencies are passed in so tests can use an in-memory
 * database and a fake Google verifier.
 */
export function createApp({ config, repo: plainRepo, dbKind = 'postgres', verifyGoogle = verifyGoogleIdToken, backups: providedBackups }) {
  const app = express();
  const media = createMediaStore({ config });
  const repo = withPhotoFiles(plainRepo, media);
  const tokens = createTokens(config.jwtSecret);
  const sessions = createSessions(repo, config);
  const backups = providedBackups || createBackupStore({ repo, config });

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  if (config.originSecret) {
    app.use((req, res, next) => {
      if (req.path === '/api/health' || req.get('x-origin-secret') === config.originSecret) return next();
      res.status(403).json({ error: 'Forbidden.' });
    });
  }

  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    if (config.production) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    const origin = req.get('origin');
    if (origin && config.corsOrigins.includes(origin)) {
      res.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token, X-NS-Client',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
      });
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    next();
  });
  // Photos travel inline as data URLs: 5 listing photos fit comfortably in this limit.
  app.use(express.json({ limit: '30mb' }));

  // ---------- Who is calling ----------

  async function viewerOf(req) {
    if (req.viewer) return req.viewer;
    const viewer = { admin: false, adminId: null, role: '', username: '', adminName: '', email: '', name: '', picture: '' };
    const adminToken = req.get('x-admin-token');
    if (adminToken) {
      const claims = await tokens.verifyAdmin(adminToken);
      if (claims) {
        const { rows } = await repo.query('SELECT id, username, display_name, role, active, token_version FROM admin_users WHERE id = $1', [Number(claims.sub)]);
        // A password or role change bumps token_version, which ends every older session of
        // that account; a disabled account is refused at once.
        if (rows[0] && rows[0].active && rows[0].token_version === claims.tv) {
          viewer.admin = true;
          viewer.adminId = rows[0].id;
          viewer.role = rows[0].role;
          viewer.username = rows[0].username;
          viewer.adminName = rows[0].display_name || rows[0].username;
        }
      }
    }
    const user = await sessions.find(req);
    if (user) {
      viewer.email = user.email;
      viewer.name = user.name || '';
      viewer.picture = user.picture || '';
      viewer.signedInAt = new Date(user.created_at).getTime();
    }
    req.viewer = viewer;
    return viewer;
  }

  const requireAdmin = async (req, res, next) => {
    if ((await viewerOf(req)).admin) return next();
    res.status(401).json({ error: 'Admin login required.', code: 'admin_auth' });
  };
  /** Super Admin only (users, settings, backups, analytics, approvals, ...). */
  const requireSuper = async (req, res, next) => {
    const viewer = await viewerOf(req);
    if (!viewer.admin) return res.status(401).json({ error: 'Admin login required.', code: 'admin_auth' });
    if (viewer.role !== 'super') return res.status(403).json({ error: 'Only a Super Admin can do this.', code: 'forbidden' });
    next();
  };
  const requireUser = async (req, res, next) => {
    // The session is a cookie, so changes must also carry the website's own header: other
    // sites cannot add it (CORS), which stops them from acting as a signed-in visitor.
    if (req.method !== 'GET' && req.get('x-ns-client') !== 'web') {
      return res.status(403).json({ error: 'Request refused. Please reload the page and try again.' });
    }
    if ((await viewerOf(req)).email) return next();
    res.status(401).json({ error: 'Please sign in with Google first.', code: 'user_auth' });
  };

  /** Middleware: at most `limit` requests per window per client IP for this bucket. */
  const limit = (bucket, max, windowMs, message = 'Too many requests. Please try again later.') => {
    const allowed = rateLimiter(max, windowMs);
    return (req, res, next) => (allowed(bucket + ':' + req.ip) ? next() : res.status(429).json({ error: message }));
  };

  /** Google client id: from the server environment, else the one the admin saved. */
  let clientIdCache = { value: '', at: 0 };
  async function googleClientId() {
    if (config.googleClientId) return config.googleClientId;
    if (Date.now() - clientIdCache.at > 60000) {
      const settings = await repo.getSettings(['googleClientId']);
      clientIdCache = { value: String(settings.googleClientId || '').trim(), at: Date.now() };
    }
    return clientIdCache.value;
  }

  const ctx = { config, repo, tokens, sessions, verifyGoogle, googleClientId, viewerOf, requireAdmin, requireSuper, requireUser, limit, dbKind, backups, media };

  const api = express.Router();
  api.get('/health', (req, res) => res.json({ ok: true, database: dbKind, time: new Date().toISOString() }));
  publicRoutes(api, ctx);
  userRoutes(api, ctx);
  adminRoutes(api, ctx);
  api.use((req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use('/api', api);
  app.locals.backups = backups;

  // ---------- Errors ----------

  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json(error.code ? { error: error.message, code: error.code } : { error: error.message });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Upload is too large.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (error.code === '23505') return res.status(409).json({ error: 'This record already exists.' });
    console.error(error);
    res.status(500).json({ error: 'Server error. Please try again.' });
  });

  return app;
}
