// Creates the first administrator (or promotes an existing account). Run: npm run admin:create
// The password is typed hidden, never stored in a file or shell history.
// Admin accounts can NEVER be created from the website: this script is the only way.
import { createRequire } from 'node:module';
import readline from 'node:readline';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { hash } = require('@node-rs/argon2');

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    const write = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (s) => (muted && s !== '\r\n' && s !== '\n' ? rl.output.write('*') : write(s));
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
    muted = hidden;
  });
}

const email = (await ask('Admin e-mail: ')).trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Invalid e-mail.'); process.exit(1); }

const db = new PrismaClient();
try {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === 'ADMIN') { console.log('This account is already an admin.'); process.exit(0); }
    await db.user.update({ where: { id: existing.id }, data: { role: 'ADMIN', emailVerifiedAt: existing.emailVerifiedAt ?? new Date() } });
    await db.auditLog.create({ data: { actorId: existing.id, action: 'admin.promoted', entity: 'User', entityId: existing.id } });
    console.log('Existing account promoted to admin (password unchanged).');
  } else {
    const fullName = (await ask('Full name: ')).trim();
    const password = await ask('Password (min 14 characters): ', true);
    const confirm = await ask('Repeat password: ', true);
    if (fullName.length < 2) { console.error('Name too short.'); process.exit(1); }
    if (password.length < 14 || password.length > 128) { console.error('Password must have 14 to 128 characters.'); process.exit(1); }
    if (password !== confirm) { console.error('Passwords do not match.'); process.exit(1); }
    const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const user = await db.user.create({ data: { email, fullName, passwordHash, role: 'ADMIN', language: 'en', emailVerifiedAt: new Date() } });
    await db.auditLog.create({ data: { actorId: user.id, action: 'admin.created', entity: 'User', entityId: user.id } });
    console.log('Admin created. You can now log in on the website.');
  }
} finally {
  await db.$disconnect();
}
