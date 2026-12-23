import { z } from 'zod';
import { fail, ok, readJson } from '@/lib/api';
import { registerClient, registrationAvailable } from '@/lib/accounts';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(12).max(128),
  language: z.enum(['en', 'pt']).default('en'),
  acceptPrivacy: z.literal(true), // the person must tick the privacy box in the app
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail('validation', 400);

  if (!registrationAvailable()) return fail('unavailable', 503);
  if (await authAttemptAllowed('register', parsed.data.email, request.headers)) {
    const result = await registerClient(parsed.data); // role is always CLIENT inside
    if (!result.ok) return fail(result.error, 503);
  }
  return ok({ ok: true }, 201); // no token: the person logs in next, like on the website
}
