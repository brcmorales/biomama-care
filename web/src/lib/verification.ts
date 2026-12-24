import 'server-only';
import { issueAuthToken } from './auth-tokens';
import { buildLink, emailConfigured, sendEmail, siteUrl } from './email';
import { verifyEmailMessage } from './email-templates';

// Production never waives mailbox verification when email is misconfigured.
// Only local development may book without configured email.
export const emailVerificationRequired = () => process.env.NODE_ENV === 'production' || emailConfigured();

// The authenticated alias account has no mailbox to verify. Do not fabricate an
// emailVerifiedAt timestamp. Preserve the verification policy for legacy mailboxes.
export const bookingIdentityVerified = (user: { username: string | null; email: string | null; emailVerifiedAt: Date | null }) =>
  user.email === null ? Boolean(user.username) : (!emailVerificationRequired() || Boolean(user.emailVerifiedAt));

export async function sendVerificationEmail(
  user: { id: string; email: string; language: string; fullName: string },
  opts: { welcome?: boolean } = {},
): Promise<void> {
  const token = await issueAuthToken(user.id, 'EMAIL_VERIFY', 24 * 3600_000);
  if (!token) return; // throttled
  const msg = verifyEmailMessage(user.language, buildLink(user.language, '/verify-email', token), {
    fullName: user.fullName,
    welcome: opts.welcome ?? false,
    siteUrl: siteUrl(),
  });
  await sendEmail({ to: user.email, ...msg });
}
