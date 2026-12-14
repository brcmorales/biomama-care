import 'server-only';
import { notFound } from 'next/navigation';
import { redirect } from '@/i18n/navigation';
import { getSessionUser } from './session';

// Server-side admin guard. Call it at the top of EVERY admin page and EVERY admin server action:
// hiding a link is never protection. A logged-in non-admin gets a 404 (the admin area is not revealed).
export async function requireAdmin(locale: string) {
  const user = await getSessionUser();
  if (!user) redirect({ href: { pathname: '/login', query: { next: '/admin' } }, locale });
  if (user!.role !== 'ADMIN') notFound();
  return user!;
}
