import { NextResponse, type NextRequest } from 'next/server';

import {
  APP_LOCALE_COOKIE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  PUBLIC_PATH_HEADER,
  stripLocale,
} from '@/i18n/locales';
import { buildCsp, createNonce } from '@/lib/security/csp';
import { robotsHeaderFor } from '@/lib/seo/rules';
import { resolveHost } from '@/lib/tenancy/host';
import { tenantLocaleSettings } from '@/lib/tenancy/locale-settings';
import {
  ALL_LOCALES,
  decideRoute,
  routingConfigFromEnv,
  TENANT_HEADER,
} from '@/lib/tenancy/routing';

/**
 * Host-based tenancy and the locale (PLAN §4). Decisions live in src/lib/tenancy/routing.ts (pure,
 * unit-tested):
 * - www.<root>              → 308 to the apex, path + query preserved
 * - a URL without a locale  → 307 to /{locale}… (cookie → Accept-Language → default), Vary set
 * - platform host           → as-is; /sites/* 404s in production (allowed in dev + Vercel
 *                             previews); /dashboard, /admin, /login, /invite are rewritten to
 *                             their locale
 * - {slug}.<root>/{locale}… → rewrite to /{locale}/sites/{slug}/…
 * - anything else           → 404
 *
 * Every response also carries this request's Content-Security-Policy with a fresh nonce; Next.js
 * reads it from the request header and applies the nonce to its scripts (src/lib/security/csp.ts).
 * Enforcing since Phase 4 step 8 (report-only before); violations are still reported.
 */
const CSP_HEADER = 'Content-Security-Policy';
const ONE_YEAR = 60 * 60 * 24 * 365;

export async function proxy(request: NextRequest) {
  const { pathname, search, protocol } = request.nextUrl;
  // eslint-disable-next-line no-restricted-syntax -- routingConfigFromEnv reads only non-secret routing keys (PLATFORM_ROOT_DOMAIN, VERCEL_*, NODE_ENV)
  const config = routingConfigFromEnv(process.env);
  // A tenant's site languages decide where an unprefixed or disabled-locale URL goes.
  const host = resolveHost(request.headers.get('host'), config.rootDomain);
  const locales =
    (host.kind === 'tenant' ? await tenantLocaleSettings(host.slug) : null) ?? ALL_LOCALES;
  const decision = decideRoute(
    {
      host: request.headers.get('host'),
      pathname,
      search,
      protocol,
      acceptLanguage: request.headers.get('accept-language'),
      cookieLocale: request.cookies.get(LOCALE_COOKIE)?.value ?? null,
      appLocale: request.cookies.get(APP_LOCALE_COOKIE)?.value ?? null,
    },
    config,
    locales,
  );

  if (decision.type === 'redirect') {
    const redirect = NextResponse.redirect(decision.url, decision.status);
    if (decision.vary) redirect.headers.set('Vary', decision.vary);
    return redirect;
  }
  const robots = robotsHeaderFor(process.env.VERCEL_ENV);

  // The tenant and locale headers are set here only; client-sent values are always dropped.
  const headers = new Headers(request.headers);
  headers.delete(TENANT_HEADER);
  headers.delete(LOCALE_HEADER);
  headers.delete(PUBLIC_PATH_HEADER);
  if (decision.tenantSlug) headers.set(TENANT_HEADER, decision.tenantSlug);
  if (decision.locale) {
    headers.set(LOCALE_HEADER, decision.locale);
    headers.set(PUBLIC_PATH_HEADER, `${stripLocale(pathname).path}${search}`);
  }
  const csp = buildCsp({
    nonce: createNonce(),
    dev: process.env.NODE_ENV === 'development',
    https: protocol === 'https:',
    // Uploaded images: R2's public URL; without R2 (development), the local driver serves them from
    // the platform origin (/api/dev-uploads), which tenant hosts load cross-origin.
    uploadsPublicUrl:
      // eslint-disable-next-line no-restricted-syntax -- public identifiers (image origin, R2 account id), not secrets
      process.env.R2_PUBLIC_URL ??
      // eslint-disable-next-line no-restricted-syntax -- public platform origin, not a secret
      (process.env.NODE_ENV !== 'production' ? process.env.BETTER_AUTH_URL : undefined),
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
  if (decision.locale && decision.rememberLocale) {
    response.cookies.set(LOCALE_COOKIE, decision.locale, {
      path: '/',
      maxAge: ONE_YEAR,
      sameSite: 'lax',
    });
  }
  return response;
}

export const config = {
  // Skip Next internals and files with an extension (static assets in /public).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
