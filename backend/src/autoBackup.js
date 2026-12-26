import { exportBackup } from './backup.js';
import { HttpError } from './collections.js';

/**
 * Automatic backups: a full backup file once a day (and on demand from the admin panel).
 *
 *  - With BACKUP_S3_BUCKET set (production): each file goes to that private S3 bucket, so a
 *    copy survives even if the database is lost. The server's AWS role needs s3:PutObject,
 *    s3:GetObject and s3:DeleteObject on it (see DEPLOY.md).
 *  - Without it (your Mac): files are kept in the database table auto_backups. That protects
 *    against mistakes in the admin panel; Amazon RDS's own daily snapshots protect the database.
 *
 * The newest BACKUP_KEEP files (default 14) are kept; older ones are deleted.
 */
const NAME_PATTERN = /^nagarsaathi-(auto|manual)-\d{4}-\d{2}-\d{2}-\d{6}\.json$/;
const HOUR = 60 * 60 * 1000;

export function createBackupStore({ repo, config }) {
  const bucket = config.backupBucket || '';
  const prefix = (config.backupPrefix || 'backups/').replace(/^\/+/, '');
  const keep = Math.max(3, Number(config.backupKeep) || 14);
  let s3Promise = null;

  async function s3() {
    if (!s3Promise) {
      s3Promise = import('@aws-sdk/client-s3').then((m) => ({ m, client: new m.S3Client({ region: config.awsRegion || undefined }) }));
    }
    return s3Promise;
  }

  const fileName = (kind, date) => `nagarsaathi-${kind}-${date.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15).replace(/^(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}.json`;

  /** Makes a backup now. kind: 'auto' (daily) or 'manual' (admin button). */
  async function run(kind = 'auto', actor = '') {
    const backup = await exportBackup(repo);
    const content = JSON.stringify(backup);
    const name = fileName(kind, new Date(backup.createdAt));
    if (bucket) {
      const { m, client } = await s3();
      await client.send(new m.PutObjectCommand({
        Bucket: bucket,
        Key: prefix + name,
        Body: content,
        ContentType: 'application/json',
        ServerSideEncryption: 'AES256',
      }));
    }
    await repo.query(
      `INSERT INTO auto_backups (name, size_bytes, content) VALUES ($1, $2, $3)
       ON CONFLICT (name) DO UPDATE SET size_bytes = EXCLUDED.size_bytes, content = EXCLUDED.content`,
      [name, Buffer.byteLength(content), bucket ? null : content],
    );
    await prune();
    await repo.log(kind === 'auto' ? 'Automatic backup saved' : 'Backup saved on the server', name + ' (' + Math.round(Buffer.byteLength(content) / 1024) + ' KB)' + (bucket ? ' → S3' : ''), actor);
    return { name, sizeBytes: Buffer.byteLength(content), createdAt: backup.createdAt, storage: bucket ? 's3' : 'database' };
  }

  async function prune() {
    const { rows } = await repo.query('SELECT name FROM auto_backups ORDER BY created_at DESC, name DESC OFFSET $1', [keep]);
    for (const { name } of rows) {
      if (bucket) {
        const { m, client } = await s3();
        await client.send(new m.DeleteObjectCommand({ Bucket: bucket, Key: prefix + name })).catch(() => {});
      }
      await repo.query('DELETE FROM auto_backups WHERE name = $1', [name]);
    }
  }

  async function list() {
    const { rows } = await repo.query('SELECT name, size_bytes, created_at, content IS NULL AS in_s3 FROM auto_backups ORDER BY created_at DESC, name DESC');
    return rows.map((r) => ({ name: r.name, sizeBytes: r.size_bytes, createdAt: new Date(r.created_at).toISOString(), storage: r.in_s3 ? 's3' : 'database' }));
  }

  /** The backup file's JSON text. */
  async function read(name) {
    if (!NAME_PATTERN.test(String(name))) throw new HttpError(400, 'Invalid backup name.');
    const { rows } = await repo.query('SELECT content FROM auto_backups WHERE name = $1', [name]);
    if (!rows[0]) throw new HttpError(404, 'Backup not found.');
    if (rows[0].content != null) return rows[0].content;
    const { m, client } = await s3();
    const object = await client.send(new m.GetObjectCommand({ Bucket: bucket, Key: prefix + name }));
    return object.Body.transformToString();
  }

  /**
   * Claims today's automatic backup. Only one server (if several run) and one run per day
   * wins: the claim is a single database update.
   */
  async function claimDaily() {
    const { rows } = await repo.query(
      `INSERT INTO site_settings (key, value) VALUES ('lastAutoBackupAt', to_jsonb($1::text))
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
       WHERE (site_settings.value #>> '{}')::timestamptz < now() - interval '23 hours'
       RETURNING key`,
      [new Date().toISOString()],
    );
    return rows.length > 0;
  }

  /** Checks every hour; makes the daily backup when it is due. Returns a stop function. */
  function schedule(logError = console.error) {
    const tick = async () => {
      try {
        if (await claimDaily()) await run('auto');
      } catch (error) {
        logError('Automatic backup failed:', error.message);
        await repo.log('Automatic backup FAILED', String(error.message || error).slice(0, 200)).catch(() => {});
      }
    };
    const first = setTimeout(tick, 60 * 1000); // a minute after start-up
    const timer = setInterval(tick, HOUR);
    first.unref?.();
    timer.unref?.();
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }

  return { run, list, read, schedule, claimDaily, storage: bucket ? 's3' : 'database', keep };
}
