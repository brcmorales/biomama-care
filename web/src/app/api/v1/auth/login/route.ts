import { z } from 'zod';
import { fail, ok, publicUser, readJson } from '@/lib/api';
import { checkCredentials } from '@/lib/credentials';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail('invalid', 401); // same answer as a wrong password

  if (!await authAttemptAllowed('login', parsed.data.email, request.headers)) return fail('invalid', 401);
  const credentials = await checkCredentials(parsed.data.email, parsed.data.password, { channel: 'api' });
  if (!credentials) return fail('invalid', 401);

  return ok({ token: credentials.token, expiresAt: credentials.expiresAt.toISOString(), user: publicUser(credentials.user) });
}
