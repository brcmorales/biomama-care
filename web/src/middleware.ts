import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production';
  // Require a fresh nonce for Next's initial scripts. Styles still need inline
  // attributes for existing React components; CSP never permits third-party JS.
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
  // next-intl copies request headers into its rewrite/NextResponse.next.
  request.headers.set('Content-Security-Policy', csp);
  request.headers.set('x-nonce', nonce);
  const response = intl(request);
  response.headers.set('Content-Security-Policy', csp);
  // Layout renders authenticated state on every locale page, so do not share it.
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
