import { z } from 'zod';
import { fail, ok, readJson } from '@/lib/api';
import { registerClient, registrationAvailable } from '@/lib/accounts';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';
import { usernameSchema } from '@/lib/account-identity';

export const dynamic = 'force-dynamic';

const schema = z.object({
  username: usernameSchema,
  password: z.string().min(12).max(128),
  language: z.enum(['en', 'pt']).default('en'),
  acceptPrivacy: z.literal(true), // the person must tick the privacy box in the app
}).strict(); // Reject legacy signup payloads containing unnecessary personal data.

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail('validation', 400);

  if (!registrationAvailable()) return fail('unavailable', 503);
  if (!await authAttemptAllowed('register', parsed.data.username, request.headers)) return fail('chooseAlias', 409);
  const result = await registerClient(parsed.data); // role always CLIENT
  if (!result.ok) return fail(result.error, result.error === 'chooseAlias' ? 409 : 503);
  return ok(result, 201); // Recovery code is returned once. No session token.
}
