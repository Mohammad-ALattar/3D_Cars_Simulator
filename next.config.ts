import type { NextConfig } from 'next';

const IMMUTABLE = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

const nextConfig: NextConfig = {
  typedRoutes: true,
  poweredByHeader: false,
  // `next dev` only: lets the e2e root domain (platform.test, see playwright.config.ts) and its
  // tenant subdomains load dev resources. *.localhost is allowed by default.
  allowedDevOrigins: ['platform.test', '*.platform.test'],
  // Versioned 3D assets (PLAN §9): a changed file gets a new name, so they can be cached forever.
  async headers() {
    return [
      { source: '/models/:file*', headers: IMMUTABLE },
      { source: '/env/:file*', headers: IMMUTABLE },
    ];
  },
};

export default nextConfig;
