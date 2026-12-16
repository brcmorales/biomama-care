import { apiUser, fail, ok, publicUser } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await apiUser(request);
  if (!user) return fail('unauthorized', 401);
  return ok({ user: publicUser(user) });
}
