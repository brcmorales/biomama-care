'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { consumeAuthToken, issueAuthToken } from '@/lib/auth-tokens';
import { db } from '@/lib/db';
import { buildLink, sendEmail, siteUrl } from '@/lib/email';
import { resetPasswordMessage } from '@/lib/email-templates';
import { hashPassword } from '@/lib/password';
import { getSessionUser } from '@/lib/session';
import { sendVerificationEmail } from '@/lib/verification';

export type AccountFormState = { sent?: boolean; error?: 'validation' | 'mismatch' | 'invalid' };

// Always answers the same ("if that address exists, we sent a link"): never reveals who is registered.
export async function requestPasswordResetAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const email = z.string().trim().toLowerCase().email().max(254).safeParse(formData.get('email'));
  if (!email.success) return { error: 'validation' };

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (user && !user.deletedAt) {
    try {
      const token = await issueAuthToken(user.id, 'PASSWORD_RESET', 3600_000);
      if (token) {
        const msg = resetPasswordMessage(user.language, buildLink(user.language, '/reset-password', token), { siteUrl: siteUrl() });
        await sendEmail({ to: user.email, ...msg });
      }
    } catch (error) {
      console.error('password reset e-mail failed', error);
    }
  }
  return { sent: true };
}

const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(12).max(128),
  confirm: z.string().max(128),
});

export async function resetPasswordAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const locale = await getLocale();
  const parsed = resetSchema.safeParse({ token: formData.get('token'), password: formData.get('password'), confirm: formData.get('confirm') });
  if (!parsed.success) return { error: 'validation' };
  if (parsed.data.password !== parsed.data.confirm) return { error: 'mismatch' };

  const passwordHash = await hashPassword(parsed.data.password); // before using the token: a failure here keeps the link valid
  const userId = await consumeAuthToken(parsed.data.token, 'PASSWORD_RESET');
  if (!userId) return { error: 'invalid' };

  const user = await db.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
  await db.$transaction([
    db.user.update({
      where: { id: userId },
      // Opening the e-mailed link also proves the mailbox is theirs.
      data: { passwordHash, failedLogins: 0, lockedUntil: null, emailVerifiedAt: user?.emailVerifiedAt ?? new Date() },
    }),
    db.session.deleteMany({ where: { userId } }), // log out every device
    db.auditLog.create({ data: { actorId: userId, action: 'password.reset', entity: 'User', entityId: userId } }),
  ]);

  redirect({ href: { pathname: '/login', query: { reset: '1' } }, locale });
  return {};
}

// Confirming needs a button press (POST): mail scanners that pre-open links cannot use the token up.
export async function verifyEmailAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const locale = await getLocale();
  const token = z.string().min(20).max(200).safeParse(formData.get('token'));
  if (!token.success) return { error: 'invalid' };

  const userId = await consumeAuthToken(token.data, 'EMAIL_VERIFY');
  if (!userId) return { error: 'invalid' };

  await db.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await db.auditLog.create({ data: { actorId: userId, action: 'email.verified', entity: 'User', entityId: userId } });

  const viewer = await getSessionUser();
  redirect({ href: { pathname: viewer ? '/booking' : '/login', query: { verified: '1' } }, locale });
  return {};
}

export async function resendVerificationAction(): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });
  if (!user.emailVerifiedAt) {
    try {
      await sendVerificationEmail(user);
    } catch (error) {
      console.error('verification e-mail failed', error);
    }
  }
  return redirect({ href: { pathname: '/booking', query: { verification: 'sent' } }, locale });
}
