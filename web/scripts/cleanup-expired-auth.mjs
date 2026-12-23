// Operator-only maintenance. No customer records, consents, bookings or audit
// history are removed. Default is read-only; apply requires a deliberate opt-in.
import { PrismaClient } from '@prisma/client';
import { pathToFileURL } from 'node:url';

const BATCH = 500;

// Use the database clock rather than a potentially skewed operator clock.
export async function cleanupExpiredAuth(db, { apply = false } = {}) {
  const [{ cutoff }] = await db.$queryRaw`SELECT CURRENT_TIMESTAMP AS cutoff`;
  const where = { expiresAt: { lte: cutoff } };
  if (!apply) {
    const [sessions, tokens, rateBuckets] = await Promise.all([
      db.session.count({ where }),
      db.authToken.count({ where }),
      db.authAttemptBucket.count({ where }),
    ]);
    return { mode: 'dry-run', sessions, tokens, rateBuckets };
  }

  // Fixed, parameterised SQL; row locks avoid concurrent worker collisions.
  // Prisma stores DateTime as UTC timestamps without a zone; explicitly compare
  // to UTC rather than implicitly interpreting timestamps in the session timezone.
  // Each invocation is bounded. Current, unexpired entries cannot be removed.
  const [sessions, tokens, rateBuckets] = await db.$transaction(async (tx) => [
    await tx.$executeRaw`
      DELETE FROM "Session" WHERE "id" IN (
        SELECT "id" FROM "Session" WHERE "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
        ORDER BY "expiresAt", "id" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      ) AND "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
    `,
    await tx.$executeRaw`
      DELETE FROM "AuthToken" WHERE "id" IN (
        SELECT "id" FROM "AuthToken" WHERE "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
        ORDER BY "expiresAt", "id" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      ) AND "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
    `,
    await tx.$executeRaw`
      DELETE FROM "AuthAttemptBucket" WHERE "key" IN (
        SELECT "key" FROM "AuthAttemptBucket" WHERE "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
        ORDER BY "expiresAt", "key" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      ) AND "expiresAt" <= (${cutoff}::timestamptz AT TIME ZONE 'UTC')
    `,
  ]);
  return { mode: 'apply', sessions, tokens, rateBuckets, batchLimitPerTable: BATCH };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !['--dry-run', '--apply'].includes(args[0]))) {
    console.error('Usage: npm run maintenance:auth -- [--dry-run | --apply]');
    process.exitCode = 1;
    return;
  }
  const apply = args[0] === '--apply';
  if (!process.env.DATABASE_URL || (apply && process.env.BIOMAMA_AUTH_CLEANUP_APPROVED !== 'true')) {
    console.error('Require the intended database configuration; apply additionally requires explicit BIOMAMA_AUTH_CLEANUP_APPROVED=true.');
    process.exitCode = 1;
    return;
  }
  const db = new PrismaClient({ log: [] });
  try {
    console.log(JSON.stringify(await cleanupExpiredAuth(db, { apply })));
  } catch {
    console.error('Authentication maintenance failed; review database connectivity and migration status privately.');
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
