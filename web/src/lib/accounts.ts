import 'server-only';
import { Prisma } from '@prisma/client';
import { db } from './db';
import { hashPassword } from './password';
import { authRateLimitConfigured } from './auth-rate-limit';
import { legalLaunchReady } from './legal';
import { usernameSchema } from './account-identity';
import { createRecoveryCode, hashRecoveryCode } from './recovery-code';

export type RegisterInput = { username: string; password: string; language: string };

export function registrationAvailable(): boolean {
  return process.env.NODE_ENV !== 'production' || (process.env.BOOKING_PUBLIC_ENABLED === 'true' && authRateLimitConfigured() && legalLaunchReady());
}

// New client sign-ups intentionally collect neither a mailbox nor legal name/telephone.
// The old fullName field is retained as a display label for existing clients.
export async function registerClient(input: RegisterInput): Promise<
  { ok: true; recoveryCode: string; username: string } | { ok: false; error: 'unavailable' | 'chooseAlias' }
> {
  if (!registrationAvailable()) return { ok: false, error: 'unavailable' };
  const normalized = usernameSchema.safeParse(input.username);
  if (!normalized.success) return { ok: false, error: 'chooseAlias' };
  const username = normalized.data;
  const language = input.language === 'pt' ? 'pt' : 'en';
  const passwordHash = await hashPassword(input.password);
  const recoveryCode = createRecoveryCode();
  try {
    await db.user.create({
      data: {
        username,
        fullName: username,
        passwordHash,
        recoveryCodeHash: hashRecoveryCode(recoveryCode),
        language,
        role: 'CLIENT',
        consents: { create: [{ type: 'PRIVACY', version: process.env.PRIVACY_VERSION ?? 'draft-1' }] },
      },
      select: { id: true },
    });
  } catch (error) {
    // No e-mail identities are exposed. Aliases must be unique; the UI returns
    // the same generic failure for a taken alias and a throttled submission.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return { ok: false, error: 'chooseAlias' };
    throw error;
  }
  // The raw recovery code is returned once to the registering user via POST,
  // never in URLs, emails, database rows, or logs.
  return { ok: true, recoveryCode, username };
}
