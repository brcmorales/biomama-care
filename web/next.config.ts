import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Native modules must not be bundled: they are loaded from node_modules at runtime.
  serverExternalPackages: ['@node-rs/argon2', '@prisma/client'],
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Admin pages must never be cached by the browser or by a shared proxy.
      ...['/admin/:path*', '/pt/admin/:path*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
};

export default withNextIntl(nextConfig);
