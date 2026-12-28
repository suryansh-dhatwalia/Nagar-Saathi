// Moves photos that are still stored inside the database records (from older versions of the site)
// into photo files in MEDIA_DIR/photos:  npm run move-photos-to-files
// Safe to run more than once: photos that are already files, and photo links, are left alone.
// Stop the backend first when using the local database on your Mac (only one program can open it).
import { LOCAL_DATA_DIR, loadConfig } from '../src/config.js';
import { migrate, openDatabase } from '../src/db.js';
import { withPhotoFiles } from '../src/images.js';
import { createMediaStore } from '../src/media.js';
import { createRepository } from '../src/repository.js';

const config = loadConfig();
const db = await openDatabase({ ...config, dataDir: LOCAL_DATA_DIR });
await migrate(db);
const repo = withPhotoFiles(createRepository(db), createMediaStore({ config }));
const inline = (v) => typeof v === 'string' && v.startsWith('data:image/');

let moved = 0;
for (const [name, fields] of [['listings', ['photos']], ['market', ['photos']], ['ads', ['imageUrl']], ['newsItems', ['image']]]) {
  for (const record of await repo.list(name)) {
    const count = fields.flatMap((f) => (Array.isArray(record[f]) ? record[f] : [record[f]])).filter(inline).length;
    if (!count) continue;
    await repo.upsert(name, record);
    moved += count;
    console.log(`${name} ${record.id}: ${count} photo(s) moved`);
  }
}
const { siteContent } = await repo.getSettings(['siteContent']);
if (siteContent && inline(siteContent.logo)) {
  await repo.setSetting('siteContent', siteContent);
  moved += 1;
  console.log('Logo moved');
}
console.log(moved ? `Done: ${moved} photo(s) are now files in ${config.mediaDir}/photos.` : 'Nothing to move: no photos are stored inside the database.');
await db.close();
