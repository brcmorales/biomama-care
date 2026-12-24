import 'server-only';
import { createHmac, randomInt } from 'node:crypto';
import { isIP } from 'node:net';
import { db } from './db';

type Scope = 'login' | 'register' | 'reset-request' | 'reset-redeem' | 'verify' | 'resend' | 'booking';
const WINDOW_MS = 15 * 60_000;
const limits: Record<Scope, { account: number; ip: number }> = {
  login: { account: 10, ip: 60 },
  register: { account: 3, ip: 20 },
  'reset-request': { account: 3, ip: 20 },
  'reset-redeem': { account: 6, ip: 30 },
  verify: { account: 6, ip: 30 },
  resend: { account: 3, ip: 20 },
  booking: { account: 10, ip: 60 },
};

const secret = () => process.env.AUTH_RATE_LIMIT_SECRET;
export const authRateLimitConfigured = () => (secret()?.length ?? 0) >= 32;

// Never trust forwarded headers by default. Only configure a header after confirming
// the ingress overwrites it and cannot be bypassed; otherwise use the provider WAF for IP limits.
function trustedIp(headers: Pick<Headers, 'get'>): string | null {
  const name = process.env.AUTH_TRUSTED_IP_HEADER;
  if (!name || !/^[a-z0-9-]+$/i.test(name)) return null;
  const value = headers.get(name)?.trim();
  if (!value || !isIP(value)) return null;
  // Canonicalise IPv6 to prevent alternative literal spellings evading the same bucket.
  if (isIP(value) === 6) {
    try { return new URL(`http://[${value}]`).hostname.toLowerCase(); } catch { return null; }
  }
  return value;
}

async function permit(key: string, limit: number): Promise<boolean> {
  const now = Date.now();
  const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const expiresAt = new Date(windowStart + WINDOW_MS);
  const id = createHmac('sha256', secret()!).update(JSON.stringify([windowStart, key])).digest('hex');

  // Single parameterised UPSERT: applies across workers without lost increments.
  // Once full, do not update the row further. No raw email, IP, or token is stored.
  // Prisma DateTime is stored as a UTC timestamp without a zone. Explicitly
  // convert raw SQL timestamps so the database session timezone cannot skew expiry.
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "AuthAttemptBucket" ("key", "count", "expiresAt")
    VALUES (${id}, 1, (${expiresAt}::timestamptz AT TIME ZONE 'UTC'))
    ON CONFLICT ("key") DO UPDATE
      SET "count" = "AuthAttemptBucket"."count" + 1
      WHERE "AuthAttemptBucket"."count" < ${limit}
    RETURNING "count"
  `;
  return rows.length === 1;
}

// The migration and secret must be configured for full production enforcement.
// Without a secret, existing users retain login/recovery (per-user lockout/token throttle
// still applies). New production registrations are separately blocked.
export async function authAttemptAllowed(scope: Scope, account: string, headers: Pick<Headers, 'get'>): Promise<boolean> {
  if (!authRateLimitConfigured()) return true;
  const ip = trustedIp(headers);
  if (ip && !await permit(`${scope}:ip:${ip}`, limits[scope].ip)) return false;
  const allowed = await permit(`${scope}:account:${account}`, limits[scope].account);
  // Opportunistic bounded cleanup; production also needs a scheduled expiry job.
  if (randomInt(100) === 0) {
    try {
      await db.$executeRaw`
        DELETE FROM "AuthAttemptBucket" WHERE "key" IN (
          SELECT "key" FROM "AuthAttemptBucket"
          WHERE "expiresAt" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
          ORDER BY "expiresAt" LIMIT 500
        )
      `;
    } catch { console.error('auth rate-limit cleanup failed'); }
  }
  return allowed;
}
