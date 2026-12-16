import 'server-only';
import type { Role } from '@prisma/client';
import { db } from './db';
import { getDummyHash, verifyPassword } from './password';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

// Shared by the website and the mobile API: one place for the password check and the lockout rules.
// Returns null for unknown e-mail, wrong password, locked or deleted account (the caller shows one generic message).
export async function checkCredentials(email: string, password: string): Promise<{ id: string; role: Role } | null> {
  const user = await db.user.findUnique({ where: { email } });
  const now = new Date();
  const locked = !!user?.lockedUntil && user.lockedUntil > now;

  const passwordOk =
    user && !locked && !user.deletedAt
      ? await verifyPassword(user.passwordHash, password)
      : (await verifyPassword(await getDummyHash(), password), false); // same time spent either way

  if (!user || !passwordOk) {
    if (user && !locked) {
      const failed = user.failedLogins + 1;
      await db.user.update({
        where: { id: user.id },
        data:
          failed >= MAX_FAILED_LOGINS
            ? { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }
            : { failedLogins: failed },
      });
    }
    return null;
  }

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  return { id: user.id, role: user.role };
}
