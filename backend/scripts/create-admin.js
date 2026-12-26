// Creates a Super Admin account, or resets its password:  npm run create-admin
//   ADMIN_USERNAME=priya npm run create-admin   → another Super Admin (default username: admin)
// The password is typed in hidden; it is never stored in shell history. News Admin accounts
// are created in the admin panel (Admin Accounts).
import { createInterface } from 'node:readline';
import { hashPassword, passwordProblem } from '../src/auth.js';
import { LOCAL_DATA_DIR, loadConfig } from '../src/config.js';
import { migrate, openDatabase } from '../src/db.js';

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : '');
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) {
  console.error('ADMIN_USERNAME: 3–40 characters, small letters, numbers, dot, dash or underscore.');
  process.exit(1);
}
const password = process.env.ADMIN_PASSWORD || (await askHidden('New admin password (min 8 characters): '));
const confirm = process.env.ADMIN_PASSWORD || (await askHidden('Repeat the password: '));
const problem = passwordProblem(password, confirm);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const config = loadConfig();
const db = await openDatabase({ ...config, dataDir: LOCAL_DATA_DIR });
await migrate(db);
const hash = await hashPassword(password);
await db.query(
  `INSERT INTO admin_users (username, password_hash, role, display_name) VALUES ($1, $2, 'super', 'Super Admin')
   ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'super', active = true,
     token_version = admin_users.token_version + 1, updated_at = now()`,
  [username, hash],
);
await db.query('INSERT INTO admin_log (action, detail, actor) VALUES ($1, $2, $3)', ['Admin password set', 'Super Admin "' + username + '" from the server command line', username]);
console.log('Super Admin "' + username + '" saved. Existing sessions of this account are logged out.');
await db.close();
