import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { db } from './db';

const COOKIE_NAME = 'bc_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

// Only a SHA-256 hash of the token is stored, so a database leak does not expose live sessions.
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export const getSessionUser = cache(async () => {
  // Outside the try/catch on purpose: while building, Next signals "this page is dynamic" by throwing
  // here. Catching that signal would make Next try to pre-render pages that need the visitor and the database.
  const jar = await cookies();
  try {
    const token = jar.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const session = await db.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: { select: { id: true, email: true, fullName: true, role: true, language: true, emailVerifiedAt: true, deletedAt: true } },
      },
    });
    if (!session || session.expiresAt < new Date() || session.user.deletedAt) return null;
    return session.user;
  } catch (error) {
    // Fail closed: if anything goes wrong the visitor is treated as logged out.
    console.error('getSessionUser failed', error);
    return null;
  }
});

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE_NAME);
}
