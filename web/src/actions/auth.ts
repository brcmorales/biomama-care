'use server';

import { headers } from 'next/headers';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { registerClient, registrationAvailable } from '@/lib/accounts';
import { checkCredentials } from '@/lib/credentials';
import { createSession, destroySession } from '@/lib/session';

export type FormState = { error?: 'validation' | 'invalid' | 'emailTaken' | 'consent' | 'unavailable' };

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
  mfaCode: z.string().regex(/^\d{6}$/).optional(),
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

  if (!registrationAvailable()) return { error: 'unavailable' };
  // Same response for existing addresses and throttled attempts; never disclose account existence.
  if (await authAttemptAllowed('register', parsed.data.email, await headers())) {
    const result = await registerClient({ ...parsed.data, language: locale });
    if (!result.ok) return { error: result.error };
  }

  redirect({ href: { pathname: '/login', query: { registered: '1' } }, locale });
  return {};
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = await getLocale();
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password'), mfaCode: formData.get('mfaCode') || undefined });
  if (!parsed.success) return { error: 'invalid' };

  // Same generic message for unknown e-mail, wrong password and locked account.
  if (!await authAttemptAllowed('login', parsed.data.email, await headers())) return { error: 'invalid' };
  const credentials = await checkCredentials(parsed.data.email, parsed.data.password, { channel: 'browser', mfaCode: parsed.data.mfaCode });
  if (!credentials) return { error: 'invalid' };

  await createSession(credentials);
  const user = credentials.user;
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
