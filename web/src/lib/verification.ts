import 'server-only';
import { issueAuthToken } from './auth-tokens';
import { buildLink, emailConfigured, sendEmail, siteUrl } from './email';
import { verifyEmailMessage } from './email-templates';

// With no e-mail service configured we cannot ask people to verify, so booking is not blocked.
export const emailVerificationRequired = emailConfigured;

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
