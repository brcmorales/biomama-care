import 'server-only';
import { NextResponse } from 'next/server';
import { userFromToken } from './session';

// Helpers shared by the mobile API (/api/v1). The app sends "Authorization: Bearer <token>".
// No CORS headers on purpose: native apps do not need them, and browsers from other sites stay blocked.
const NO_STORE = { 'Cache-Control': 'no-store' };

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: NO_STORE });
export const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

// Reads a small JSON body. Returns undefined when it is too large or not valid JSON.
export async function readJson(request: Request, maxBytes = 10_000): Promise<unknown> {
  try {
    const text = await request.text();
    if (text.length > maxBytes) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function bearerToken(request: Request): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get('authorization') ?? '');
  return match ? match[1] : null;
}

// The signed-in user for this request, or null. Roles always come from the database, never from the request.
export async function apiUser(request: Request) {
  const token = bearerToken(request);
  if (!token) return null;
  try {
    return await userFromToken(token);
  } catch (error) {
    console.error('apiUser failed', error); // fail closed
    return null;
  }
}

export const publicUser = (u: { id: string; email: string; fullName: string; role: string; language: string; emailVerifiedAt: Date | null }) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  role: u.role,
  language: u.language,
  emailVerified: !!u.emailVerifiedAt,
});
