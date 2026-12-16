import { z } from 'zod';
import { fail, ok, publicUser, readJson } from '@/lib/api';
import { checkCredentials } from '@/lib/credentials';
import { db } from '@/lib/db';
import { issueSessionToken } from '@/lib/session';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail('invalid', 401); // same answer as a wrong password

  const credentials = await checkCredentials(parsed.data.email, parsed.data.password);
  if (!credentials) return fail('invalid', 401); // unknown e-mail, wrong password or locked: one message

  const user = await db.user.findUnique({
    where: { id: credentials.id },
    select: { id: true, email: true, fullName: true, role: true, language: true, emailVerifiedAt: true },
  });
  if (!user) return fail('invalid', 401);

  const { token, expiresAt } = await issueSessionToken(user.id);
  return ok({ token, expiresAt: expiresAt.toISOString(), user: publicUser(user) });
}
