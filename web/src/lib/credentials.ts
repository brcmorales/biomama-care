import 'server-only';
import { db } from './db';
import { getDummyHash, verifyPassword } from './password';
import { lockAuthUser } from './auth-user-lock';
import { identifierSchema, identifierWhere } from './account-identity';
import { issueSessionToken } from './session';
import { adminMfaRequired, checkAdminMfa } from './admin-mfa';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

type LoginOptions = { channel: 'browser' | 'api'; mfaCode?: string };
const userSelect = {
  id: true, email: true, username: true, fullName: true, role: true, language: true,
  emailVerifiedAt: true, passwordHash: true, failedLogins: true, lockedUntil: true,
  deletedAt: true,
  mfaEnabled: true, mfaSecretEncrypted: true, mfaLastCounter: true,
} as const;

// Verify the password outside the lock (Argon2 is expensive), then re-read under
// a row lock. TOTP replay prevention, failed-attempt tracking and session creation
// happen in the SAME transaction. Reset/rotation uses the identical user row lock.
export async function checkCredentials(identifier: string, password: string, options: LoginOptions) {
  const parsed = identifierSchema.safeParse(identifier);
  if (!parsed.success) return null;
  const user = await db.user.findUnique({ where: identifierWhere(parsed.data), select: userSelect });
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

    // The mobile API is for clients only. Do not mint an admin bearer token.
    if (current.role === 'ADMIN' && options.channel !== 'browser') return null;

    const requiresMfa = current.role === 'ADMIN' && adminMfaRequired(current.mfaEnabled);
    const counter = passwordOk && requiresMfa ? checkAdminMfa(current, options.mfaCode, now.getTime()) : null;

    if (!passwordOk || (requiresMfa && counter === null)) {
      const failed = current.failedLogins + 1;
      await tx.user.update({
        where: { id: current.id },
        data: failed >= MAX_FAILED_LOGINS
          ? { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }
          : { failedLogins: failed },
      });
      return null;
    }

    await tx.user.update({
      where: { id: current.id },
      data: {
        failedLogins: 0, lockedUntil: null,
        ...(counter !== null ? { mfaLastCounter: counter } : {}),
      },
    });
    const session = await issueSessionToken(tx, current.id, current.role, counter !== null ? now : null);
    // Construct a strict allowlist; never spread MFA secrets/counter into a response.
    const publicUser = {
      id: current.id, email: current.email, username: current.username, fullName: current.fullName,
      role: current.role, language: current.language, emailVerifiedAt: current.emailVerifiedAt,
    };
    return { user: publicUser, ...session };
  });
}
