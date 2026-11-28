import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typedRoutes: true,
  poweredByHeader: false,
  // `next dev` only: lets the e2e root domain (platform.test, see playwright.config.ts) and its
  // tenant subdomains load dev resources. *.localhost is allowed by default.
  allowedDevOrigins: ['platform.test', '*.platform.test'],
};

export default nextConfig;
