import 'server-only';
import { Prisma } from '@prisma/client';
import { db } from './db';
import { hashPassword } from './password';
import { sendVerificationEmail } from './verification';
import { emailConfigured } from './email';
import { authRateLimitConfigured } from './auth-rate-limit';
import { legalLaunchReady } from './legal';

export type RegisterInput = { fullName: string; email: string; phone?: string; password: string; language: string };

export function registrationAvailable(): boolean {
  return process.env.NODE_ENV !== 'production' || (emailConfigured() && authRateLimitConfigured() && legalLaunchReady());
}

// Shared by the website and the mobile API. The role is ALWAYS 'CLIENT': it is never taken from a request.
export async function registerClient(input: RegisterInput): Promise<{ ok: true } | { ok: false; error: 'unavailable' }> {
  if (!registrationAvailable()) return { ok: false, error: 'unavailable' };
  const language = input.language === 'pt' ? 'pt' : 'en';
  const passwordHash = await hashPassword(input.password);

  let created: { id: string; email: string; language: string; fullName: string };
  try {
    created = await db.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone,
        language,
        role: 'CLIENT',
        consents: { create: [{ type: 'PRIVACY', version: process.env.PRIVACY_VERSION ?? 'draft-1' }] },
      },
      select: { id: true, email: true, language: true, fullName: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return { ok: true }; // indistinguishable from successful registration
    throw error;
  }

  // A failed e-mail must never break sign-up: the client can ask for a new link later.
  try {
    await sendVerificationEmail(created, { welcome: true });
  } catch {
    console.error('verification e-mail failed');
  }
  return { ok: true };
}
