import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthTokenType, Prisma } from '@prisma/client';
import { db } from './db';
import { lockAuthUser } from './auth-user-lock';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const AUTH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const THROTTLE_MS = 60_000;

// Serialize issuance for a given user, even across workers or simultaneous requests.
export async function issueAuthToken(userId: string, type: AuthTokenType, ttlMs: number): Promise<string | null> {
  return db.$transaction(async (tx) => {
    if (!await lockAuthUser(tx, userId)) return null;
    // Mailbox tokens are reserved for existing email accounts; alias accounts
    // never receive or redeem email verification/reset tokens.
    const owner = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!owner?.email) return null;
    const now = new Date();
    const recent = await tx.authToken.findFirst({ where: { userId, type, createdAt: { gt: new Date(now.getTime() - THROTTLE_MS) } } });
    if (recent) return null;
    await tx.authToken.deleteMany({ where: { userId, type, OR: [{ usedAt: null }, { expiresAt: { lte: now } }] } });
    const token = randomBytes(32).toString('base64url');
    await tx.authToken.create({ data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + ttlMs) } });
    return token;
  });
}

// Cheap precheck before expensive password hashing. This is NOT authorization:
// the caller still consumes atomically under a row lock and commits with its mutation.
export async function authTokenLooksUsable(token: string, type: AuthTokenType): Promise<boolean> {
  if (!AUTH_TOKEN_PATTERN.test(token)) return false;
  return Boolean(await db.authToken.findFirst({
    where: { tokenHash: hashToken(token), type, usedAt: null, expiresAt: { gt: new Date() }, user: { email: { not: null }, deletedAt: null } },
    select: { id: true },
  }));
}

// The same transaction MUST also perform the account mutation. A rollback restores
// token usability. Always lock the user first to match issuance/login lock ordering.
export async function consumeAuthToken(tx: Prisma.TransactionClient, token: string, type: AuthTokenType, expectedUserId?: string): Promise<string | null> {
  if (!AUTH_TOKEN_PATTERN.test(token)) return null;
  const tokenHash = hashToken(token);
  const row = await tx.authToken.findUnique({ where: { tokenHash }, select: { userId: true } });
  if (!row || (expectedUserId && row.userId !== expectedUserId) || !await lockAuthUser(tx, row.userId)) return null;
  const now = new Date();
  const { count } = await tx.authToken.updateMany({
    where: { tokenHash, type, usedAt: null, expiresAt: { gt: now }, user: { email: { not: null } } }, data: { usedAt: now },
  });
  return count === 1 ? row.userId : null;
}
