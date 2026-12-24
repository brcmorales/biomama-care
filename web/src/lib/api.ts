import 'server-only';
import { NextResponse } from 'next/server';
import { userFromToken } from './session';

const NO_STORE = { 'Cache-Control': 'no-store' };
export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: NO_STORE });
export const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export { readJson } from './auth-request';

export function bearerToken(request: Request): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '');
  return match ? match[1] : null;
}

export async function apiUser(request: Request) {
  const token = bearerToken(request);
  if (!token) return null;
  try {
    const user = await userFromToken(token);
    return user?.role === 'CLIENT' ? user : null;
  } catch {
    console.error('apiUser failed');
    return null;
  }
}

export const publicUser = (u: { id: string; email: string | null; username: string | null; fullName: string; role: string; language: string; emailVerifiedAt: Date | null }) => ({
  id: u.id,
  email: u.email,
  username: u.username,
  fullName: u.fullName,
  role: u.role,
  language: u.language,
  emailVerified: !!u.emailVerifiedAt,
});
