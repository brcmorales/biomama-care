import 'server-only';
import { db } from './db';
import { hashPassword } from './password';
import { lockAuthUser } from './auth-user-lock';
import { usernameSchema } from './account-identity';
import { createRecoveryCode, hashRecoveryCode, RECOVERY_CODE_PATTERN } from './recovery-code';

// Only username clients have these codes. Verify the high-entropy secret before
// expensive Argon2 work, then consume/rotate alongside the password change,
// session revocation and audit entry under the same user lock as login.
export async function recoverUsernameAccount(input: { username: string; code: string; password: string }) {
  const normalized = usernameSchema.safeParse(input.username);
  if (!normalized.success || !RECOVERY_CODE_PATTERN.test(input.code) ||
      input.password.length < 12 || input.password.length > 128) return null;
  const oldHash = hashRecoveryCode(input.code);
  const user = await db.user.findFirst({
    where: { username: normalized.data, recoveryCodeHash: oldHash, role: 'CLIENT', email: null, deletedAt: null },
    select: { id: true },
  });
  if (!user) return null;
  const passwordHash = await hashPassword(input.password);
  const recoveryCode = createRecoveryCode();
  const replaced = await db.$transaction(async (tx) => {
    if (!await lockAuthUser(tx, user.id)) return false;
    const { count } = await tx.user.updateMany({
      where: { id: user.id, role: 'CLIENT', email: null, username: normalized.data, recoveryCodeHash: oldHash, deletedAt: null },
      data: { passwordHash, recoveryCodeHash: hashRecoveryCode(recoveryCode), failedLogins: 0, lockedUntil: null },
    });
    if (count !== 1) return false;
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.authToken.deleteMany({ where: { userId: user.id } });
    await tx.auditLog.create({ data: { actorId: user.id, action: 'password.recovery-code', entity: 'User', entityId: user.id } });
    return true;
  });
  return replaced ? recoveryCode : null;
}
