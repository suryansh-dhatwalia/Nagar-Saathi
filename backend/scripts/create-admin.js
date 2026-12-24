// Creates the admin account, or resets its password:  npm run create-admin
// The password is typed in hidden; it is never stored in shell history.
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
  `INSERT INTO admin_users (username, password_hash) VALUES ('admin', $1)
   ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash,
     token_version = admin_users.token_version + 1, updated_at = now()`,
  [hash],
);
await db.query('INSERT INTO admin_log (action, detail) VALUES ($1, $2)', ['Admin password set', 'From the server command line']);
console.log('Admin password saved. Existing admin sessions are logged out.');
await db.close();
