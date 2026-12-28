import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { LOCAL_DATA_DIR, loadConfig } from './config.js';
import { migrate, openDatabase } from './db.js';
import { createRepository } from './repository.js';

const config = loadConfig();
if (config.production && !config.originSecret && config.trustProxy > 1) {
  console.warn('Warning: ORIGIN_SECRET is not set, so the API can be called directly, bypassing CloudFront (see DEPLOY.md).');
}
const db = await openDatabase({ ...config, dataDir: LOCAL_DATA_DIR });
await migrate(db, console.log);
const app = createApp({ config, repo: createRepository(db), dbKind: db.kind });

// Optional: also serve the built website from this server (one-server setups such as
// EC2 / Lightsail). With CloudFront + S3 hosting the website, leave STATIC_DIR unset.
if (process.env.STATIC_DIR) {
  const dir = resolve(process.env.STATIC_DIR);
  if (!existsSync(dir)) throw new Error('STATIC_DIR does not exist: ' + dir);
  // Clean addresses, as on CloudFront: /privacy serves privacy.html; /privacy.html redirects to /privacy.
  app.use((req, res, next) => {
    const clean = { '/privacy.html': '/privacy', '/terms.html': '/terms' }[req.path];
    return clean ? res.redirect(301, clean) : next();
  });
  app.use(express.static(dir, { index: 'index.html', extensions: ['html'], maxAge: '1h' }));
  app.use((req, res) => res.sendFile(resolve(dir, 'index.html')));
}

// Automatic daily backup (see src/autoBackup.js).
const stopBackups = config.autoBackup ? app.locals.backups.schedule() : () => {};
if (config.production && !config.backupBucket) {
  console.log('Automatic backups are kept in the database. Also keep Lightsail snapshots on, and download "everything" from the admin panel now and then (see DEPLOY.md).');
}

const server = app.listen(config.port, () => {
  console.log(`NagarSaathi API on http://localhost:${config.port}/api (database: ${db.kind === 'pglite' ? 'local PGlite in ' + LOCAL_DATA_DIR : 'PostgreSQL'}; photos and videos in ${config.mediaDir})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopBackups();
    server.close(() => db.close().finally(() => process.exit(0)));
  });
}
