import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Server configuration, all from environment variables (see backend/.env.example).
 * Node 20+ loads a .env file with `node --env-file=.env`; the npm scripts do that when it exists.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;

export const isProduction = env.NODE_ENV === 'production';

/** Local data folder used by PGlite (the built-in database for development). */
export const LOCAL_DATA_DIR = resolve(ROOT, env.LOCAL_DATA_DIR || '.data');

function devSecret() {
  // Development only: a random secret kept in .data so logins survive restarts.
  mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  const file = join(LOCAL_DATA_DIR, 'dev-jwt-secret');
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  return readFileSync(file, 'utf8').trim();
}

/** Amazon RDS root certificates (all regions), shipped with the server. */
export const RDS_CA_FILE = resolve(ROOT, 'certs', 'rds-global-bundle.pem');

const WEAK_SECRETS = /^(.)\1*$|change.?me|secret|password|example/i;

function jwtSecret(production) {
  if (env.JWT_SECRET) {
    if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
    if (production && WEAK_SECRETS.test(env.JWT_SECRET)) throw new Error('JWT_SECRET looks like a placeholder. Generate a random one (see DEPLOY.md).');
    return env.JWT_SECRET;
  }
  if (production) throw new Error('JWT_SECRET is required when NODE_ENV=production.');
  return devSecret();
}

/**
 * Builds the configuration. `overrides.production` replaces the NODE_ENV check (the tests use
 * it, so they behave the same whatever NODE_ENV the machine has).
 */
export function loadConfig(overrides = {}) {
  const production = overrides.production ?? isProduction;
  // A production server without DATABASE_URL would keep data on its own disk and lose it on
  // the next deploy. Refuse to start unless that is explicitly wanted.
  if (production && !env.DATABASE_URL && env.ALLOW_LOCAL_DB !== 'true' && !overrides.databaseUrl) {
    throw new Error('DATABASE_URL is required when NODE_ENV=production (set ALLOW_LOCAL_DB=true to use the built-in database anyway).');
  }
  // Production: encrypted, certificate-checked database connections unless explicitly off. A
  // database on the same server (localhost, as on Lightsail) never leaves the machine: no SSL needed.
  const localDb = isLocalDatabase(env.DATABASE_URL);
  const databaseSsl = env.DATABASE_SSL ? env.DATABASE_SSL === 'true' : production && !localDb;
  if (production && env.DATABASE_URL && !databaseSsl && !localDb && env.ALLOW_INSECURE_DB !== 'true') {
    throw new Error('DATABASE_SSL=false is not allowed when NODE_ENV=production: database traffic must be encrypted.');
  }
  const adminSetupCode = (env.ADMIN_SETUP_CODE || '').trim();
  if (adminSetupCode && adminSetupCode.length < 12) throw new Error('ADMIN_SETUP_CODE must be at least 12 characters.');
  return {
    production,
    port: Number(env.PORT) || 4000,
    /** postgres://user:pass@host:5432/db  (Amazon RDS). Empty → local PGlite database in LOCAL_DATA_DIR. */
    databaseUrl: env.DATABASE_URL || '',
    databaseSsl,
    /** Trusted certificates for the database connection. Default: the bundled Amazon RDS ones. */
    databaseCaFile: env.DATABASE_CA_FILE || RDS_CA_FILE,
    jwtSecret: overrides.jwtSecret || jwtSecret(production),
    /** Citizen sessions are sent as cookies; Secure (HTTPS only) in production. */
    secureCookies: production,
    /** Google OAuth Web Client ID: the audience Google ID tokens must be issued for. */
    googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
    /** Comma-separated origins allowed to call the API from another domain. Same-origin needs none. */
    corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    /**
     * Whether the website's "first-time setup" screen may create the admin password (only
     * while no admin exists). In production it also needs ADMIN_SETUP_CODE, which the person
     * setting up must type, so nobody else can claim the admin account of a new site.
     * Without the code, use `npm run create-admin` on the server.
     */
    allowAdminSetup: production ? !!adminSetupCode : env.ALLOW_ADMIN_SETUP !== 'false',
    adminSetupCode,
    /** Number of proxies in front of the server (CloudFront + load balancer), for real client IPs. */
    trustProxy: env.TRUST_PROXY ? Number(env.TRUST_PROXY) : production ? 2 : 0,
    /** If set, every request must carry X-Origin-Secret with this value (CloudFront adds it),
     *  so the API cannot be called directly, bypassing CloudFront. */
    originSecret: env.ORIGIN_SECRET || '',
    /** Automatic daily backups. With BACKUP_S3_BUCKET they go to that private bucket; else to the database. */
    autoBackup: env.AUTO_BACKUP !== 'false',
    backupBucket: (env.BACKUP_S3_BUCKET || '').trim(),
    backupPrefix: env.BACKUP_S3_PREFIX || 'backups/',
    backupKeep: Number(env.BACKUP_KEEP) || 14,
    awsRegion: env.AWS_REGION || env.AWS_DEFAULT_REGION || '',
    /**
     * Folder for photos and business videos (files on this server's disk, see media.js).
     * Production: a permanent folder outside the app, e.g. /var/lib/nagarsaathi/media.
     */
    mediaDir: mediaDir(production, overrides),
    /** Business videos (listing form). */
    videoUploads: env.VIDEO_UPLOADS !== 'false',
    videoMaxBytes: (Number(env.VIDEO_MAX_MB) || 50) * 1024 * 1024,
    ...overrides,
  };
}

/** True when DATABASE_URL points at this same machine (PostgreSQL installed on the server). */
function isLocalDatabase(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '';
  } catch {
    return false;
  }
}

function mediaDir(production, overrides) {
  if (overrides.mediaDir) return overrides.mediaDir;
  if (env.MEDIA_DIR) return resolve(env.MEDIA_DIR);
  // In production the app folder is replaced on every update, so photos and videos must live in
  // a folder of their own.
  if (production) throw new Error('MEDIA_DIR is required when NODE_ENV=production (a permanent folder for photos and videos, e.g. /var/lib/nagarsaathi/media).');
  return join(LOCAL_DATA_DIR, 'media');
}
