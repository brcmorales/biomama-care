// One-time operator-approved Netlify production release migration.
// No automatic migration when the explicit release flag is absent.
// Never log connection strings, account data, or raw database/CLI errors.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const marker = 'username-release-2026-12-24';
if (!process.env.BIOMAMA_RELEASE_MIGRATION) {
  console.log('Production migration not requested; skipping.');
  process.exit(0);
}
function stop(message) { throw new Error(message); }
let db;
const expected = readdirSync(new URL('../prisma/migrations/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
try {
  if (process.env.BIOMAMA_RELEASE_MIGRATION !== marker ||
      process.env.CONTEXT !== 'production' || process.env.BRANCH !== 'main') stop('Release context was not authorized.');
  if ((process.env.AUTH_RATE_LIMIT_SECRET?.length ?? 0) < 32) stop('Authentication abuse control is not configured.');
  if (process.env.BOOKING_PUBLIC_ENABLED === 'true' || process.env.ACCOUNT_PUBLIC_ENABLED === 'true') stop('Registration and booking must be closed during migration.');
  const endpoint = process.env.BIOMAMA_RELEASE_DB_ENDPOINT;
  const uri = new URL(process.env.DATABASE_URL || '');
  const host = /^([a-z0-9-]+?)(-pooler)?(\.c-[0-9]+)?\.eu-central-1\.aws\.neon\.tech$/.exec(uri.hostname);
  if (!endpoint || !/^ep-[a-z0-9-]+$/.test(endpoint) ||
      !['postgres:', 'postgresql:'].includes(uri.protocol) ||
      !host || host[1] !== endpoint ||
      uri.pathname !== '/neondb' || uri.searchParams.get('sslmode') !== 'require') stop('Database identity or TLS configuration did not match the approved production endpoint.');
  // Use a direct Neon connection for migration, rather than a PgBouncer pool.
  uri.hostname = endpoint + (host[3] ?? '') + '.eu-central-1.aws.neon.tech';
  uri.searchParams.delete('pgbouncer');
  const direct = uri.toString();
  db = new PrismaClient({ datasourceUrl: direct, log: [] });
  const applied = await db.$queryRaw`SELECT migration_name, finished_at IS NOT NULL AS complete, rolled_back_at IS NOT NULL AS reverted FROM "_prisma_migrations" ORDER BY migration_name`;
  if (applied.some((r) => !r.complete || r.reverted) ||
      applied.map((r) => r.migration_name).some((n, i) => n !== expected[i])) stop('Unexpected migration history; inspect manually.');
  if (applied.length === expected.length) {
    console.log('All release migrations are already applied; no changes.');
  } else {
    if (applied.length !== 2) stop('Unexpected partially migrated schema; inspect manually.');
    const clients = await db.$queryRaw`SELECT count(*)::int AS n FROM "User" WHERE role = 'CLIENT' AND "deletedAt" IS NULL`;
    const admins = await db.$queryRaw`SELECT count(*)::int AS n FROM "User" WHERE role = 'ADMIN' AND "deletedAt" IS NULL`;
    const bookings = await db.$queryRaw`SELECT count(*)::int AS n FROM "Appointment"`;
    const counts = process.env.BIOMAMA_RELEASE_EXPECTED_COUNTS;
    if (!counts || !/^\d+,\d+,\d+$/.test(counts) || [clients[0].n, admins[0].n, bookings[0].n].join(',') !== counts) stop('Database changed since the verified backup; stop and review.');
    const bad = await db.$queryRaw`SELECT count(*)::int AS n FROM "Appointment" WHERE "startsAt" >= "endsAt"`;
    const overlap = await db.$queryRaw`SELECT count(*)::int AS n FROM "Appointment" a JOIN "Appointment" b ON a.id < b.id AND a."startsAt" < b."endsAt" AND a."endsAt" > b."startsAt" WHERE a.status IN ('PENDING','CONFIRMED') AND b.status IN ('PENDING','CONFIRMED')`;
    if (bad[0].n || overlap[0].n) stop('Existing appointments require review.');
    await db.$disconnect();
    db = undefined;
    const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: direct }, encoding: 'utf8', stdio: ['ignore','pipe','pipe'], timeout: 120000,
    });
    if (result.status !== 0) stop('Prisma deployment failed. No automatic retries; inspect migration status securely.');
    db = new PrismaClient({ datasourceUrl: direct, log: [] });
    const after = await db.$queryRaw`SELECT migration_name, finished_at IS NOT NULL AS complete, rolled_back_at IS NOT NULL AS reverted FROM "_prisma_migrations" ORDER BY migration_name`;
    if (after.length !== expected.length || after.some((r, i) => !r.complete || r.reverted || r.migration_name !== expected[i])) stop('Post-migration verification failed; inspect securely.');
    console.log('All migrations applied and verified. No account or appointment rows modified by this release step.');
  }
} catch {
  console.error('Production release migration stopped; review the approved environment and migration status. No sensitive error detail logged.');
  process.exitCode = 1;
} finally {
  await db?.$disconnect();
}
