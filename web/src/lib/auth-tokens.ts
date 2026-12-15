import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthTokenType } from '@prisma/client';
import { db } from './db';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const THROTTLE_MS = 60_000; // at most one new link per minute per user and type

// Creates a one-time token and returns the RAW value (only ever sent by e-mail; the database keeps its hash).
// Returns null if a link was requested less than a minute ago. Older unused links are invalidated.
export async function issueAuthToken(userId: string, type: AuthTokenType, ttlMs: number): Promise<string | null> {
  const recent = await db.authToken.findFirst({ where: { userId, type, createdAt: { gt: new Date(Date.now() - THROTTLE_MS) } } });
  if (recent) return null;
  await db.authToken.deleteMany({ where: { userId, type, usedAt: null } });
  const token = randomBytes(32).toString('base64url');
  await db.authToken.create({ data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) } });
  return token;
}

// Marks the token as used and returns its user id, or null if unknown, expired or already used.
// The single UPDATE makes the "use once" rule safe even if two requests arrive together.
export async function consumeAuthToken(token: string, type: AuthTokenType): Promise<string | null> {
  const tokenHash = hashToken(token);
  const now = new Date();
  const { count } = await db.authToken.updateMany({ where: { tokenHash, type, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
  if (count !== 1) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash }, select: { userId: true } });
  return row?.userId ?? null;
}
