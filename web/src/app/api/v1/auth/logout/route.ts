import { bearerToken, ok } from '@/lib/api';
import { revokeSessionToken } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (token) await revokeSessionToken(token); // the token stops working on the server, not just in the app
  return ok({ ok: true });
}
