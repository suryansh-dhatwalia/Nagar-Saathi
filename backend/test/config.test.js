import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { RDS_CA_FILE, loadConfig } from '../src/config.js';
import { withoutSslParams } from '../src/db.js';

// loadConfig reads process.env each time; these tests set it and put it back afterwards.
const KEYS = ['DATABASE_URL', 'DATABASE_SSL', 'JWT_SECRET', 'ADMIN_SETUP_CODE', 'ALLOW_ADMIN_SETUP', 'ALLOW_LOCAL_DB', 'DATABASE_CA_FILE', 'MEDIA_DIR'];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const setEnv = (values) => {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, values);
};
afterEach(() => setEnv(Object.fromEntries(Object.entries(saved).filter(([, v]) => v !== undefined))));

const GOOD = { DATABASE_URL: 'postgres://u:p@db.example.com:5432/nagarsaathi', JWT_SECRET: 'b7f4c2e9a1d84f6b9c3e5a7d2f8b1c4e6a9d3f7b2c5e8a1d4f6b9c2e5a8d1f3b', MEDIA_DIR: '/var/lib/nagarsaathi/media' };

describe('Production configuration', () => {
  test('refuses to start without a database or JWT secret', () => {
    setEnv({ JWT_SECRET: GOOD.JWT_SECRET });
    assert.throws(() => loadConfig({ production: true }), /DATABASE_URL is required/);
    setEnv({ DATABASE_URL: GOOD.DATABASE_URL });
    assert.throws(() => loadConfig({ production: true }), /JWT_SECRET is required/);
  });

  test('refuses short or placeholder JWT secrets', () => {
    setEnv({ ...GOOD, JWT_SECRET: 'too-short' });
    assert.throws(() => loadConfig({ production: true }), /at least 32/);
    setEnv({ ...GOOD, JWT_SECRET: 'change-me-change-me-change-me-change-me' });
    assert.throws(() => loadConfig({ production: true }), /placeholder/);
  });

  test('database: encrypted and certificate-checked by default, unencrypted refused', () => {
    setEnv(GOOD);
    const config = loadConfig({ production: true });
    assert.equal(config.databaseSsl, true);
    assert.equal(config.databaseCaFile, RDS_CA_FILE);
    setEnv({ ...GOOD, DATABASE_SSL: 'false' });
    assert.throws(() => loadConfig({ production: true }), /must be encrypted/);
  });

  test('a database on the same server (Lightsail) needs no encryption; photos need MEDIA_DIR', () => {
    setEnv({ ...GOOD, DATABASE_URL: 'postgres://nagarsaathi:pw@localhost:5432/nagarsaathi' });
    const config = loadConfig({ production: true });
    assert.equal(config.databaseSsl, false);
    assert.equal(config.mediaDir, '/var/lib/nagarsaathi/media');
    setEnv({ ...GOOD, DATABASE_URL: 'postgres://nagarsaathi:pw@127.0.0.1/nagarsaathi', MEDIA_DIR: '' });
    assert.throws(() => loadConfig({ production: true }), /MEDIA_DIR is required/);
  });

  test('URL settings cannot switch the certificate check off', () => {
    assert.equal(
      withoutSslParams('postgres://u:p@db.example.com:5432/app?sslmode=no-verify&application_name=ns'),
      'postgres://u:p@db.example.com:5432/app?application_name=ns',
    );
    assert.equal(withoutSslParams('postgres://u:p@h/app?sslrootcert=/tmp/x&sslmode=disable'), 'postgres://u:p@h/app');
  });

  test('first-time admin setup from the website is off in production without a setup code', () => {
    setEnv({ ...GOOD, ALLOW_ADMIN_SETUP: 'true' });
    assert.equal(loadConfig({ production: true }).allowAdminSetup, false, 'ALLOW_ADMIN_SETUP alone is not enough');
    setEnv({ ...GOOD, ADMIN_SETUP_CODE: 'short' });
    assert.throws(() => loadConfig({ production: true }), /at least 12/);
    setEnv({ ...GOOD, ADMIN_SETUP_CODE: 'tinsukia-setup-2026' });
    assert.equal(loadConfig({ production: true }).allowAdminSetup, true);
    assert.equal(loadConfig({ production: true }).secureCookies, true);
  });

  test('development needs no settings', () => {
    setEnv({});
    const config = loadConfig({ production: false });
    assert.equal(config.databaseUrl, '');
    assert.equal(config.allowAdminSetup, true);
    assert.equal(config.secureCookies, false);
    assert.ok(config.jwtSecret.length >= 32);
  });
});
