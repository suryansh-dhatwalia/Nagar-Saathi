import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

/**
 * Opens the database and returns a small common interface:
 *   query(sql, params) → { rows }     tx(fn) → runs fn(query) in a transaction     close()
 *
 * - With DATABASE_URL (Amazon RDS / any PostgreSQL): uses the `pg` connection pool.
 * - Without it: uses PGlite, a full PostgreSQL that runs inside Node and stores its files
 *   in `dataDir` (or in memory when dataDir is 'memory://', used by the tests).
 */
export async function openDatabase({ databaseUrl, databaseSsl, databaseCaFile, dataDir }) {
  if (databaseUrl) {
    const { default: pg } = await import('pg');
    // Encrypted connections always check the server's certificate (against the Amazon RDS
    // root certificates by default) and its host name. There is no "accept any certificate".
    const ssl = databaseSsl ? { ca: readFileSync(databaseCaFile, 'utf8'), rejectUnauthorized: true } : false;
    const pool = new pg.Pool({ connectionString: withoutSslParams(databaseUrl), ssl, max: 10 });
    return {
      kind: 'postgres',
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn((sql, params) => client.query(sql, params));
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK').catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const db = dataDir === 'memory://' ? new PGlite() : new PGlite(join(dataDir, 'pgdata'));
  await db.waitReady;
  return {
    kind: 'pglite',
    query: (sql, params) => db.query(sql, params),
    exec: (sql) => db.exec(sql),
    tx: (fn) => db.transaction((t) => fn((sql, params) => t.query(sql, params))),
    close: () => db.close(),
  };
}

/**
 * Drops sslmode/sslrootcert/... from the URL: `pg` lets them override the `ssl` setting above,
 * and some of them (e.g. sslmode=no-verify) would switch the certificate check off.
 */
export function withoutSslParams(databaseUrl) {
  try {
    const url = new URL(databaseUrl);
    for (const key of [...url.searchParams.keys()]) if (/^ssl/i.test(key) || key === 'uselibpqcompat') url.searchParams.delete(key);
    return url.toString();
  } catch {
    return databaseUrl;
  }
}

/** Applies every migrations/*.sql file not applied yet, in name order, each in a transaction. */
export async function migrate(db, log = () => {}) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    await db.tx(async (q) => {
      // Split on semicolons at line ends: our migrations keep one statement per `;\n`.
      for (const statement of sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) {
        if (statement.replace(/^\s*--.*$/gm, '').trim()) await q(statement);
      }
      await q('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    log('Applied migration ' + file);
  }
}
