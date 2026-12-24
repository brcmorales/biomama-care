import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma, Role } from '@prisma/client';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { db } from './db';
import { adminMfaEnrollmentUsable, adminMfaRequired } from './admin-mfa';

const COOKIE_NAME = 'bc_session';
const CLIENT_TTL_MS = 1000 * 60 * 60 * 24 * 14;
const ADMIN_TTL_MS = 1000 * 60 * 60 * 8;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type IssuedSession = { token: string; expiresAt: Date };

// Must run inside a transaction holding the account row lock. Roles are read
// from the database by the login caller, not accepted from the browser.
export async function issueSessionToken(tx: Prisma.TransactionClient, userId: string, role: Role, mfaVerifiedAt: Date | null): Promise<IssuedSession> {
  if (role === 'ADMIN' && process.env.NODE_ENV === 'production' && !mfaVerifiedAt) {
    throw new Error('Refusing administrative session without MFA');
  }
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (role === 'ADMIN' ? ADMIN_TTL_MS : CLIENT_TTL_MS));
  await tx.session.deleteMany({ where: { userId, expiresAt: { lte: now } } });
  await tx.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt, mfaVerifiedAt } });
  return { token, expiresAt };
}

const sessionUserSelect = { id: true, email: true, username: true, fullName: true, role: true, language: true, emailVerifiedAt: true, deletedAt: true, mfaEnabled: true, mfaSecretEncrypted: true } as const;

export async function userFromToken(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: sessionUserSelect } },
  });
  if (!session || session.expiresAt <= new Date() || session.user.deletedAt) return null;
  // Cap existing admin sessions as well, including sessions issued before this change.
  if (session.user.role === 'ADMIN') {
    if (Date.now() - session.createdAt.getTime() >= ADMIN_TTL_MS) return null;
    if (adminMfaRequired(session.user.mfaEnabled) &&
        (!session.mfaVerifiedAt || !adminMfaEnrollmentUsable(session.user))) return null;
  }
  const { mfaEnabled: _enabled, mfaSecretEncrypted: _secret, ...user } = session.user;
  return user;
}

export async function revokeSessionToken(token: string): Promise<void> {
  if (!TOKEN_PATTERN.test(token)) return;
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function createSession({ token, expiresAt }: IssuedSession): Promise<void> {
  const jar = await cookies();
  const previous = jar.get(COOKIE_NAME)?.value;
  if (previous && previous !== token) await revokeSessionToken(previous);
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export const getSessionUser = cache(async () => {
  const jar = await cookies();
  try {
    const token = jar.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return await userFromToken(token);
  } catch {
    console.error('getSessionUser failed');
    return null;
  }
});

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) await revokeSessionToken(token);
  jar.delete(COOKIE_NAME);
}
