import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Native modules must not be bundled: they are loaded from node_modules at runtime.
  serverExternalPackages: ['@node-rs/argon2', '@prisma/client'],
  productionBrowserSourceMaps: false,
  experimental: { serverActions: { bodySizeLimit: '64kb' } },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/:path*', headers: [{key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}, {key: 'Cache-Control', value: 'no-store'}] },
      // Admin pages must never be cached by the browser or by a shared proxy.
      ...['/admin/:path*', '/pt/admin/:path*', '/en/admin/:path*', '/booking', '/pt/booking', '/en/booking', ...['login', 'register', 'forgot-password', 'reset-password', 'verify-email'].flatMap(p => ['/'+p, '/pt/'+p, '/en/'+p])].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
};

export default withNextIntl(nextConfig);
