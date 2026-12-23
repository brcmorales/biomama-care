import 'server-only';
import { db } from './db';
import { getDummyHash, verifyPassword } from './password';
import { lockAuthUser } from './auth-user-lock';
import { issueSessionToken } from './session';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const userSelect = {
  id: true, email: true, fullName: true, role: true, language: true,
  emailVerifiedAt: true, passwordHash: true, failedLogins: true, lockedUntil: true,
  deletedAt: true,
} as const;

// Verify outside the lock (Argon2 is expensive), then re-read under a row lock.
// The session is created in the SAME transaction, so a concurrent password reset
// cannot issue a session authenticated by an already-replaced password.
export async function checkCredentials(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email }, select: userSelect });
  const locked = !!user?.lockedUntil && user.lockedUntil > new Date();

  if (!user || user.deletedAt || locked) {
    await verifyPassword(await getDummyHash(), password);
    return null;
  }
  const passwordOk = await verifyPassword(user.passwordHash, password);

  return db.$transaction(async (tx) => {
    if (!await lockAuthUser(tx, user.id)) return null;
    const current = await tx.user.findUnique({ where: { id: user.id }, select: userSelect });
    const now = new Date();
    if (!current || current.deletedAt || current.passwordHash !== user.passwordHash ||
        (current.lockedUntil && current.lockedUntil > now)) return null;

    if (!passwordOk) {
      const failed = current.failedLogins + 1;
      await tx.user.update({
        where: { id: current.id },
        data: failed >= MAX_FAILED_LOGINS
          ? { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }
          : { failedLogins: failed },
      });
      return null;
    }

    await tx.user.update({ where: { id: current.id }, data: { failedLogins: 0, lockedUntil: null } });
    const session = await issueSessionToken(tx, current.id, current.role);
    const { passwordHash: _hash, failedLogins: _failures, lockedUntil: _lock, deletedAt: _deleted, ...publicUser } = current;
    return { user: publicUser, ...session };
  });
}
