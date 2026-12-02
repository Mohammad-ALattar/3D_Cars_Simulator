import type { NextConfig } from 'next';

import { securityHeaders } from './src/lib/security/csp';

const IMMUTABLE = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

const nextConfig: NextConfig = {
  typedRoutes: true,
  poweredByHeader: false,
  // `next dev` only: lets the e2e root domain (platform.test, see playwright.config.ts) and its
  // tenant subdomains load dev resources. *.localhost is allowed by default. DEV_ALLOWED_ORIGINS
  // (comma-separated hostnames) adds e.g. this machine's LAN IP for testing on a phone.
  allowedDevOrigins: [
    'platform.test',
    '*.platform.test',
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
