'use server';

import { Prisma } from '@prisma/client';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { db } from '@/lib/db';
import { getDummyHash, hashPassword, verifyPassword } from '@/lib/password';
import { createSession, destroySession } from '@/lib/session';
import { sendVerificationEmail } from '@/lib/verification';

export type FormState = { error?: 'validation' | 'invalid' | 'emailTaken' | 'consent' };

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

// Only allow redirects to known internal pages (prevents open redirects).
const SAFE_NEXT = new Set(['/booking', '/admin']);
const safeNext = (value: FormDataEntryValue | null): string =>
  typeof value === 'string' && SAFE_NEXT.has(value) ? value : '/';

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = await getLocale();

  if (formData.get('acceptPrivacy') !== 'on') return { error: 'consent' };

  const parsed = registerSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phone: formData.get('phone') || undefined,
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: 'validation' };

  const { fullName, email, phone, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  let created: { id: string; email: string; language: string; fullName: string };
  try {
    created = await db.user.create({
      data: {
        email,
        passwordHash,
        fullName,
        phone,
        language: locale,
        role: 'CLIENT', // never taken from the request
        consents: { create: [{ type: 'PRIVACY', version: process.env.PRIVACY_VERSION ?? 'draft-1' }] },
      },
      select: { id: true, email: true, language: true, fullName: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // TODO: once e-mail verification exists, answer generically to avoid revealing registered e-mails.
      return { error: 'emailTaken' };
    }
    throw error;
  }

  // A failed e-mail must never break sign-up: the client can ask for a new link later.
  try {
    await sendVerificationEmail(created, { welcome: true });
  } catch (error) {
    console.error('verification e-mail failed', error);
  }

  redirect({ href: { pathname: '/login', query: { registered: '1' } }, locale });
  return {};
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = await getLocale();
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { error: 'invalid' };

  const { email, password } = parsed.data;
  const user = await db.user.findUnique({ where: { email } });
  const now = new Date();
  const locked = !!user?.lockedUntil && user.lockedUntil > now;

  const passwordOk =
    user && !locked && !user.deletedAt
      ? await verifyPassword(user.passwordHash, password)
      : (await verifyPassword(await getDummyHash(), password), false);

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
    // Same message for unknown e-mail, wrong password and locked account.
    return { error: 'invalid' };
  }

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id);
  const next = safeNext(formData.get('next'));
  // Never let a client reach /admin through the redirect: the page itself enforces the role anyway.
  redirect({ href: user.role === 'ADMIN' && next === '/' ? '/admin' : next, locale });
  return {};
}

export async function logoutAction(): Promise<void> {
  const locale = await getLocale();
  await destroySession();
  redirect({ href: '/', locale });
}
