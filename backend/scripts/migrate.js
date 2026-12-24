// Creates or updates the database tables. The server also does this on every start.
import { LOCAL_DATA_DIR, loadConfig } from '../src/config.js';
import { migrate, openDatabase } from '../src/db.js';

const config = loadConfig();
const db = await openDatabase({ ...config, dataDir: LOCAL_DATA_DIR });
await migrate(db, console.log);
console.log('Database is up to date.');
await db.close();
