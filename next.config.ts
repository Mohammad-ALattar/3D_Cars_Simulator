import type { NextConfig } from 'next';

import { securityHeaders } from './src/lib/security/csp';

const IMMUTABLE = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

const nextConfig: NextConfig = {
  // No typedRoutes: public URLs differ from the route tree (host and locale rewrites in proxy.ts:
  // `/ar/services` on a tenant host is `/[locale]/sites/[tenant]/services`), so typed links can't
  // describe them. Links go through localizeHref (src/i18n/locales.ts) and are covered by e2e.
  poweredByHeader: false,
  // Share images read their font from disk (src/lib/og/card.ts): ship it with the server code.
  outputFileTracingIncludes: { '/**': ['./assets/fonts/**'] },
  // `next dev` only: lets the e2e root domain (platform.test, see playwright.config.ts) and its
  // tenant subdomains load dev resources. *.localhost is allowed by default. DEV_ALLOWED_ORIGINS
  // (comma-separated hostnames) adds e.g. this machine's LAN IP for testing on a phone.
  allowedDevOrigins: [
    'platform.test',
    '*.platform.test',
    '*.*.platform.test', // nested-subdomain 404 test
    ...(process.env.DEV_ALLOWED_ORIGINS?.split(',')
      .map((h) => h.trim())
      .filter(Boolean) ?? []),
  ],
  // Versioned 3D assets (PLAN §9): a changed file gets a new name, so they can be cached forever.
  async headers() {
    return [
      { source: '/models/:file*', headers: IMMUTABLE },
      { source: '/env/:file*', headers: IMMUTABLE },
      { source: '/posters/:file*', headers: IMMUTABLE },
      // HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options on every response. The
      // CSP is per request (nonce), so it is set in src/proxy.ts.
      { source: '/:path*', headers: securityHeaders(process.env.NODE_ENV === 'production') },
    ];
  },
};

export default nextConfig;
