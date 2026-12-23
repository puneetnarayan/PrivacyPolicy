// Makes the APP_LOGIN_HASH value for the website login (see middleware.js).
// Run: node tools/make-login-hash.mjs   It asks for the email and password,
// prints the value, and saves nothing.
import { createInterface } from 'node:readline';
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const input = createInterface({ input: process.stdin });
const answers = [];
process.stdout.write('Email: ');
for await (const line of input) {
  answers.push(line);
  if (answers.length === 2) break;
  process.stdout.write('Password: ');
}
input.close();
const [email, password] = answers;
if (!email || !password) { console.error('\nBoth an email and a password are needed.'); process.exit(1); }
const salt = randomBytes(16);
const hash = pbkdf2Sync(email.trim().toLowerCase() + '\n' + password, salt, 100000, 32, 'sha256');
console.log('\nAPP_LOGIN_HASH = ' + salt.toString('base64url') + '.' + hash.toString('base64url'));
