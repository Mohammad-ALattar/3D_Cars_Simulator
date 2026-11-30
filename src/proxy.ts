import { NextResponse, type NextRequest } from 'next/server';

import { buildCsp, createNonce } from '@/lib/security/csp';
import { robotsHeaderFor } from '@/lib/seo/rules';
import { decideRoute, routingConfigFromEnv, TENANT_HEADER } from '@/lib/tenancy/routing';

/**
 * Host-based tenancy (PLAN §4). Decisions live in src/lib/tenancy/routing.ts (pure, unit-tested):
 * - www.<root>            → 308 to the apex, path + query preserved
 * - platform host         → as-is; /sites/* 404s in production (allowed in dev + Vercel previews)
 * - {slug}.<root>         → rewrite to /sites/{slug}/...
 * - anything else         → 404
 *
 * Every response also carries this request's Content-Security-Policy with a fresh nonce; Next.js
 * reads it from the request header and applies the nonce to its scripts (src/lib/security/csp.ts).
 * Report-only until Phase 4 step 8 switches it to enforcing.
 */
const CSP_HEADER = 'Content-Security-Policy-Report-Only';

export function proxy(request: NextRequest) {
  const { pathname, search, protocol } = request.nextUrl;
  const decision = decideRoute(
    { host: request.headers.get('host'), pathname, search, protocol },
    // eslint-disable-next-line no-restricted-syntax -- routingConfigFromEnv reads only non-secret routing keys (PLATFORM_ROOT_DOMAIN, VERCEL_*, NODE_ENV)
    routingConfigFromEnv(process.env),
  );

  if (decision.type === 'redirect') return NextResponse.redirect(decision.url, decision.status);
  const robots = robotsHeaderFor(process.env.VERCEL_ENV);

  // The tenant header is set here only; a client-sent value is always dropped.
  const headers = new Headers(request.headers);
  headers.delete(TENANT_HEADER);
  if (decision.tenantSlug) headers.set(TENANT_HEADER, decision.tenantSlug);
  const csp = buildCsp({
    nonce: createNonce(),
    dev: process.env.NODE_ENV === 'development',
    https: protocol === 'https:',
    // eslint-disable-next-line no-restricted-syntax -- public identifiers (image origin, R2 account id), not secrets
    uploadsPublicUrl: process.env.R2_PUBLIC_URL,
    // eslint-disable-next-line no-restricted-syntax -- public identifiers (image origin, R2 account id), not secrets
    r2AccountId: process.env.R2_ACCOUNT_ID,
  });
  headers.set(CSP_HEADER, csp);

  let response: NextResponse;
  if (decision.type === 'next') {
    response = NextResponse.next({ request: { headers } });
  } else {
    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    response = NextResponse.rewrite(url, { request: { headers } });
  }
  // Previews are never indexed (robots.txt says so too, for paths the proxy skips).
  if (robots) response.headers.set('X-Robots-Tag', robots);
  response.headers.set(CSP_HEADER, csp);
  return response;
}

export const config = {
  // Skip Next internals and files with an extension (static assets in /public).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
