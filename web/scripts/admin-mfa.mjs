// Operator-only MFA enrollment/rotation. This script connects to the explicitly
// configured database; use only from a trusted, private TTY on the intended environment.
// Never run in CI, redirected output, terminal sharing/recording, or a production build.
import { createRequire } from 'node:module';
import readline from 'node:readline/promises';
import { emitKeypressEvents } from 'node:readline';
import {
  encodeBase32, encryptMfaSecret, generateMfaSecret, matchingTotpCounter, parseMfaKey,
} from '../src/lib/admin-mfa-crypto.mjs';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { verify } = require('@node-rs/argon2');

const operation = process.argv[2];
if (!['enroll', 'rotate'].includes(operation) || process.argv.length !== 3) {
  console.error('Usage: npm run admin:mfa -- enroll | rotate');
  process.exit(1);
}
if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stderr.isTTY) {
  console.error('A private interactive terminal is required. Refusing redirected input or output.');
  process.exit(1);
}
const key = parseMfaKey(process.env.ADMIN_MFA_KEY);
if (!key || !process.env.DATABASE_URL) {
  console.error('Configure ADMIN_MFA_KEY (64 random hex characters) and DATABASE_URL for the intended environment.');
  process.exit(1);
}
const db = new PrismaClient({ log: [] });
let secret = null;

async function ask(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  try { return await rl.question(prompt); } finally { rl.close(); }
}

// Raw input with no terminal echo. Never accept secret arguments or write secret
// prompts/results to logs. Restore terminal mode on completion or interrupt.
function askHidden(prompt, max = 128) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    let value = '';
    let settled = false;
    const previousRaw = input.isRaw;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      input.off('keypress', onKey);
      input.setRawMode(previousRaw);
      input.pause();
      process.stdout.write('\n');
      error ? reject(error) : resolve(value);
    };
    const onKey = (str, k = {}) => {
      if (k.ctrl && k.name === 'c') return finish(new Error('Cancelled'));
      if (k.name === 'return' || k.name === 'enter') return finish();
      if (k.name === 'backspace' || k.name === 'delete') { value = value.slice(0, -1); return; }
      if (typeof str === 'string' && !k.ctrl && !k.meta && !/[\x00-\x1f\x7f]/.test(str) && value.length + str.length <= max) value += str;
    };
    process.stdout.write(prompt);
    emitKeypressEvents(input);
    input.setRawMode(true);
    input.on('keypress', onKey);
    input.resume();
  });
}
function abort(message) {
  // Messages are fixed strings, never raw exceptions, SQL, keys, account identifiers or passwords.
  console.error(message);
  process.exitCode = 1;
}

try {
  console.log('Biomama Care MFA operator tool. Confirm the database is the intended environment.');
  console.log('Do not continue in a recorded terminal. The setup key is displayed only once to this interactive TTY.');
  const confirmation = await ask('Type PRIVATE TERMINAL to continue: ');
  if (confirmation !== 'PRIVATE TERMINAL') throw new Error('Cancelled');

  // Only the operator enters a known owner-controlled admin account, never a public user.
  const email = (await ask('Existing administrator email: ')).trim().toLowerCase();
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true, deletedAt: true, passwordHash: true, mfaEnabled: true, mfaSecretEncrypted: true },
  });
  if (!user || user.deletedAt || user.role !== 'ADMIN') {
    abort('No active administrator account. Never promote a client account.');
  } else if (operation === 'enroll' && (user.mfaEnabled || user.mfaSecretEncrypted)) {
    abort('Administrator already has MFA; use the explicit rotate operation if authorised.');
  } else if (operation === 'rotate' && !user.mfaEnabled && !user.mfaSecretEncrypted) {
    abort('Administrator is not enrolled; use enroll.');
  } else if (!await verify(user.passwordHash, await askHidden('Current administrator password (hidden): ')).catch(() => false)) {
    abort('Password did not match. Use the approved password recovery process.');
  } else if (await ask(operation === 'rotate'
    ? 'Lost/compromised device recovery: type ROTATE to replace the old authenticator and revoke all sessions: '
    : 'Type ENROLL to activate MFA and revoke all current sessions: ') !== operation.toUpperCase()) {
    abort('Cancelled.');
  } else {
    secret = generateMfaSecret();
    // Explicit one-time disclosure to the authenticated operator on this private TTY,
    // not retained by the app or written to a file. The authenticator uses manual-key setup.
    process.stdout.write('\nCreate a time-based entry named Biomama Care in a trusted authenticator.\n');
    process.stdout.write('Algorithm: SHA-1 | Digits: 6 | Period: 30 seconds\n');
    process.stdout.write(`Manual setup key (keep private): ${encodeBase32(secret)}\n\n`);
    const code = await askHidden('Enter current 6-digit authenticator code (hidden): ', 6);
    const counter = matchingTotpCounter(secret, code);
    if (counter === null) {
      abort('Authenticator code invalid. No account changes were made; rerun to generate a new setup key.');
    } else {
      const encrypted = encryptMfaSecret(secret, key, user.id);
      const committed = await db.$transaction(async (tx) => {
        const rows = await tx.$queryRaw`
          SELECT "id" FROM "User" WHERE "id" = CAST(${user.id} AS uuid)
            AND "deletedAt" IS NULL AND "role" = 'ADMIN' FOR UPDATE
        `;
        if (rows.length !== 1) return false;
        const current = await tx.user.findUnique({
          where: { id: user.id },
          select: { role: true, deletedAt: true, passwordHash: true, mfaEnabled: true, mfaSecretEncrypted: true },
        });
        if (!current || current.deletedAt || current.role !== 'ADMIN' ||
          current.passwordHash !== user.passwordHash || current.mfaEnabled !== user.mfaEnabled ||
          current.mfaSecretEncrypted !== user.mfaSecretEncrypted) return false;

        await tx.user.update({ where: { id: user.id }, data: {
          mfaEnabled: true, mfaSecretEncrypted: encrypted, mfaLastCounter: counter,
          failedLogins: 0, lockedUntil: null,
        } });
        await tx.session.deleteMany({ where: { userId: user.id } });
        await tx.authToken.deleteMany({ where: { userId: user.id } });
        await tx.auditLog.create({ data: {
          action: operation === 'rotate' ? 'admin.mfa.rotate.operator' : 'admin.mfa.enroll.operator',
          entity: 'User', entityId: user.id,
          // actorId deliberately null: CLI operator is not an authenticated web User.
        } });
        return true;
      });
      if (!committed) abort('Account configuration changed during setup. No MFA changes made; rerun the procedure.');
      else console.log('MFA configured. Prior sessions and account tokens revoked. Wait for the next 30-second authenticator code before logging in. Remove sensitive terminal scrollback.');
    }
  }
} catch {
  abort('MFA operation failed or cancelled. Check the database/migration and private terminal; no sensitive details are printed.');
} finally {
  secret?.fill(0);
  key.fill(0);
  await db.$disconnect();
}
