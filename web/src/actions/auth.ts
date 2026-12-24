'use server';

import { headers } from 'next/headers';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { registerClient, registrationAvailable } from '@/lib/accounts';
import { checkCredentials } from '@/lib/credentials';
import { createSession, destroySession } from '@/lib/session';
import { emailSchema, usernameSchema } from '@/lib/account-identity';

export type FormState = { error?: 'validation' | 'invalid' | 'chooseAlias' | 'consent' | 'unavailable'; recoveryCode?: string; username?: string };

// Only allow redirects to known internal pages (prevents open redirects).
const SAFE_NEXT = new Set(['/booking', '/admin', '/admin/appointments?f=today']);
const safeNext = (value: FormDataEntryValue | null): string =>
  typeof value === 'string' && SAFE_NEXT.has(value) ? value : '/';

const registerSchema = z.object({
  username: usernameSchema,
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  identifier: usernameSchema,
  password: z.string().min(1).max(128),
  mfaCode: z.string().regex(/^\d{6}$/).optional(),
});

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = await getLocale();

  if (formData.get('acceptPrivacy') !== 'on') return { error: 'consent' };

  const parsed = registerSchema.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: 'validation' };

  if (!registrationAvailable()) return { error: 'unavailable' };
  // A username must be chosen anew if the alias is unavailable or the
  // request is throttled. No email account existence is revealed.
  if (!await authAttemptAllowed('register', parsed.data.username, await headers())) return { error: 'chooseAlias' };
  const result = await registerClient({ ...parsed.data, language: locale });
  if (!result.ok) return { error: result.error };
  return { recoveryCode: result.recoveryCode, username: result.username };
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return performLogin(formData, false);
}

// Separate, explicit transition path for existing email accounts and administrators.
// The primary public login action never accepts an email, even if submitted manually.
export async function legacyLoginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return performLogin(formData, true);
}

async function performLogin(formData: FormData, legacy: boolean): Promise<FormState> {
  const locale = await getLocale();
  const schema = legacy ? loginSchema.extend({ identifier: emailSchema }) : loginSchema;
  const parsed = schema.safeParse({ identifier: formData.get('identifier'), password: formData.get('password'), mfaCode: formData.get('mfaCode') || undefined });
  if (!parsed.success) return { error: 'invalid' };

  // Same generic message for unknown e-mail, wrong password and locked account.
  if (!await authAttemptAllowed('login', parsed.data.identifier, await headers())) return { error: 'invalid' };
  const credentials = await checkCredentials(parsed.data.identifier, parsed.data.password, { channel: 'browser', mfaCode: parsed.data.mfaCode });
  if (!credentials) return { error: 'invalid' };

  await createSession(credentials);
  const user = credentials.user;
  const next = safeNext(formData.get('next'));
  // Never let a client reach /admin through the redirect: the page itself enforces the role anyway.
  if (next === '/admin/appointments?f=today') {
    redirect({ href: user.role === 'ADMIN' ? { pathname: '/admin/appointments', query: { f: 'today' } } : '/', locale });
  }
  redirect({ href: user.role === 'ADMIN' && next === '/' ? '/admin' : next, locale });
  return {};
}

export async function logoutAction(): Promise<void> {
  const locale = await getLocale();
  await destroySession();
  redirect({ href: '/', locale });
}
