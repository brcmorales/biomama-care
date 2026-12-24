import { z } from 'zod';
import { fail, ok, publicUser, readJson } from '@/lib/api';
import { checkCredentials } from '@/lib/credentials';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';
import { identifierSchema } from '@/lib/account-identity';

export const dynamic = 'force-dynamic';

const schema = z.object({
  identifier: identifierSchema.optional(),
  email: identifierSchema.optional(), // retained for legacy mobile clients
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail('invalid', 401); // same answer as a wrong password

  const identifier = parsed.data.identifier ?? parsed.data.email;
  if (!identifier || (parsed.data.identifier && parsed.data.email)) return fail('invalid', 401);
  if (!await authAttemptAllowed('login', identifier, request.headers)) return fail('invalid', 401);
  const credentials = await checkCredentials(identifier, parsed.data.password, { channel: 'api' });
  if (!credentials) return fail('invalid', 401);

  return ok({ token: credentials.token, expiresAt: credentials.expiresAt.toISOString(), user: publicUser(credentials.user) });
}
