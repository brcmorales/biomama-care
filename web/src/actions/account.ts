'use server';

import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { AUTH_TOKEN_PATTERN, authTokenLooksUsable, consumeAuthToken, issueAuthToken } from '@/lib/auth-tokens';
import { authAttemptAllowed, authRateLimitConfigured } from '@/lib/auth-rate-limit';
import { db } from '@/lib/db';
import { buildLink, sendEmail, siteUrl } from '@/lib/email';
import { resetPasswordMessage } from '@/lib/email-templates';
import { hashPassword } from '@/lib/password';
import { getSessionUser } from '@/lib/session';
import { sendVerificationEmail } from '@/lib/verification';
import { usernameSchema } from '@/lib/account-identity';
import { RECOVERY_CODE_PATTERN } from '@/lib/recovery-code';
import { recoverUsernameAccount } from '@/lib/recovery';

export type AccountFormState = { sent?: boolean; recoveryCode?: string; error?: 'validation' | 'mismatch' | 'invalid' | 'signIn' | 'unavailable' };

// Identical public response for registered, unknown and rate-limited addresses.
export async function requestPasswordResetAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const email = z.string().trim().toLowerCase().email().max(254).safeParse(formData.get('email'));
  if (!email.success) return { error: 'validation' };
  if (!await authAttemptAllowed('reset-request', email.data, await headers())) return { sent: true };

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (user?.email && !user.deletedAt) {
    try {
      const token = await issueAuthToken(user.id, 'PASSWORD_RESET', 3600_000);
      if (token) {
        const msg = resetPasswordMessage(user.language, buildLink(user.language, '/reset-password', token), { siteUrl: siteUrl() });
        await sendEmail({ to: user.email, ...msg });
      }
    } catch {
      console.error('password reset e-mail failed');
    }
  }
  return { sent: true };
}

const resetSchema = z.object({
  token: z.string().regex(AUTH_TOKEN_PATTERN),
  password: z.string().min(12).max(128),
  confirm: z.string().max(128),
});

export async function resetPasswordAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const locale = await getLocale();
  const parsed = resetSchema.safeParse({ token: formData.get('token'), password: formData.get('password'), confirm: formData.get('confirm') });
  if (!parsed.success) return { error: 'validation' };
  if (parsed.data.password !== parsed.data.confirm) return { error: 'mismatch' };
  if (!await authAttemptAllowed('reset-redeem', parsed.data.token, await headers())) return { error: 'invalid' };
  // Invalid random tokens cannot trigger expensive password hashing.
  if (!await authTokenLooksUsable(parsed.data.token, 'PASSWORD_RESET')) return { error: 'invalid' };

  const passwordHash = await hashPassword(parsed.data.password);
  const reset = await db.$transaction(async (tx) => {
    const userId = await consumeAuthToken(tx, parsed.data.token, 'PASSWORD_RESET');
    if (!userId) return false;

    const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true } });
    if (!user?.email) return false;
    await tx.user.update({
      where: { id: userId },
      // Resetting via a mailbox credential also proves mailbox ownership.
      data: { passwordHash, failedLogins: 0, lockedUntil: null, emailVerifiedAt: user?.emailVerifiedAt ?? new Date() },
    });
    await tx.session.deleteMany({ where: { userId } });
    await tx.authToken.deleteMany({ where: { userId } }); // invalidate all previous reset/verification links
    await tx.auditLog.create({ data: { actorId: userId, action: 'password.reset', entity: 'User', entityId: userId } });
    return true;
  });
  if (!reset) return { error: 'invalid' };

  redirect({ href: { pathname: '/login', query: { reset: '1' } }, locale });
  return {};
}

export async function verifyEmailAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const locale = await getLocale();
  const token = z.string().regex(AUTH_TOKEN_PATTERN).safeParse(formData.get('token'));
  if (!token.success) return { error: 'invalid' };
  const viewer = await getSessionUser();
  // Email alone does not activate an account pre-created by someone else. The
  // confirmation must be made by the signed-in owner of that exact account.
  if (!viewer) return { error: 'signIn' };
  if (!viewer.email) return { error: 'invalid' };
  if (!await authAttemptAllowed('verify', token.data, await headers())) return { error: 'invalid' };

  const verifiedUserId = await db.$transaction(async (tx) => {
    const userId = await consumeAuthToken(tx, token.data, 'EMAIL_VERIFY', viewer.id);
    if (!userId) return null;
    await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: userId, action: 'email.verified', entity: 'User', entityId: userId } });
    return userId;
  });
  if (!verifiedUserId) return { error: 'invalid' };

  redirect({ href: { pathname: '/booking', query: { verified: '1' } }, locale });
  return {};
}

export async function resendVerificationAction(): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });
  if (user.email && !user.emailVerifiedAt && await authAttemptAllowed('resend', user.email, await headers())) {
    try {
      await sendVerificationEmail({ ...user, email: user.email });
    } catch {
      console.error('verification e-mail failed');
    }
  }
  return redirect({ href: { pathname: '/booking', query: { verification: 'sent' } }, locale });
}

const recoverySchema = z.object({
  username: usernameSchema,
  code: z.string().trim().regex(RECOVERY_CODE_PATTERN),
  password: z.string().min(12).max(128),
  confirm: z.string().max(128),
});

export async function recoverUsernameAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = recoverySchema.safeParse({
    username: formData.get('username'), code: formData.get('code'),
    password: formData.get('password'), confirm: formData.get('confirm'),
  });
  if (!parsed.success) return { error: 'validation' };
  if (parsed.data.password !== parsed.data.confirm) return { error: 'mismatch' };
  // Recovery must fail closed when the shared throttle is not configured.
  if (process.env.NODE_ENV === 'production' && !authRateLimitConfigured()) return { error: 'unavailable' };
  if (!await authAttemptAllowed('reset-redeem', parsed.data.username, await headers())) return { error: 'invalid' };
  const recoveryCode = await recoverUsernameAccount(parsed.data);
  return recoveryCode ? { recoveryCode } : { error: 'invalid' };
}
