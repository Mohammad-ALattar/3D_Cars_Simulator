import { DEFAULT_LOCALE, isLocale, LOCALES, stripLocale, type Locale } from '@/i18n/locales';
import { negotiateLocale } from '@/i18n/negotiate';

import { resolveHost, TENANT_SITES_PREFIX } from './host';

/** Pure routing decisions for src/proxy.ts (unit-tested without a server). */

export interface RoutingConfig {
  rootDomain: string;
  /** Extra hosts served as the platform: Vercel preview deployment URLs (*.vercel.app). */
  extraPlatformHosts: string[];
  /**
   * Allow direct /sites/:slug on the platform host. Dev and Vercel previews only: previews have no
   * wildcard subdomains, so this is how tenant sites are reached there. Production keeps the 404.
   */
  allowDirectSites: boolean;
}

/** Which locales a site offers (per tenant from Phase 4 step 6; the platform offers all). */
export interface LocaleSettings {
  enabled: readonly Locale[];
  default: Locale;
}
export const ALL_LOCALES: LocaleSettings = { enabled: LOCALES, default: DEFAULT_LOCALE };

export function routingConfigFromEnv(env: Record<string, string | undefined>): RoutingConfig {
  const rootDomain = env.PLATFORM_ROOT_DOMAIN;
  if (!rootDomain) throw new Error('PLATFORM_ROOT_DOMAIN is not set');
  const isPreview = env.VERCEL_ENV === 'preview';
  return {
    rootDomain,
    extraPlatformHosts: isPreview
      ? [env.VERCEL_URL, env.VERCEL_BRANCH_URL].filter((h): h is string => Boolean(h))
      : [],
    allowDirectSites: isPreview || env.NODE_ENV === 'development',
  };
}

/**
 * `tenantSlug`: the tenant the request is for, as derived from the host (or from a direct
 * /sites/:slug path in dev/previews). The proxy forwards it as TENANT_HEADER, always overwriting any
 * client-sent value; server code (e.g. lead submission) trusts only that header (PLAN §8).
 * `locale`: forwarded as LOCALE_HEADER. `rememberLocale`: the URL named a locale the visitor's
 * cookie doesn't hold yet; the proxy stores it, so later unprefixed links land in the same language.
 */
export type RouteDecision =
  | { type: 'next'; tenantSlug?: string; locale?: Locale; rememberLocale?: boolean }
  | {
      type: 'rewrite';
      pathname: string;
      tenantSlug?: string;
      locale?: Locale;
      rememberLocale?: boolean;
    }
  | { type: 'redirect'; url: string; status: 307 | 308; vary?: string };

export const TENANT_HEADER = 'x-tenant-slug';

/** Unmatched internal path: renders the localized 404 (app/[locale]/[...rest]). */
export const notFoundPath = (locale: Locale) => `/${locale}/_not-found-internal`;

/**
 * Platform app pages without a locale in the URL: the dashboard, sign-in and invitations (in the
 * user's language: the app-locale cookie, else their public-site choice, else the browser's), and
 * the admin (English only). They have their own root layout (app/(app)), and get their locale in
 * the header.
 */
const APP_PATHS = ['/dashboard', '/admin', '/login', '/invite'];
const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
const isAppPath = (path: string) => APP_PATHS.some((p) => isUnder(path, p));

/** Negotiated, never permanent: the target depends on the cookie and Accept-Language (D6). */
const LOCALE_VARY = 'Accept-Language, Cookie';

interface RouteRequest {
  host: string | null;
  pathname: string;
  search: string;
  protocol: string;
  acceptLanguage?: string | null;
  cookieLocale?: string | null;
  /** The app pages' language cookie (APP_LOCALE_COOKIE): the signed-in user's choice. */
  appLocale?: string | null;
}

export function decideRoute(
  request: RouteRequest,
  config: RoutingConfig,
  locales: LocaleSettings = ALL_LOCALES,
): RouteDecision {
  const hostname = request.host?.toLowerCase().replace(/:\d+$/, '') ?? '';
  const isExtraPlatformHost = config.extraPlatformHosts.some((h) => h.toLowerCase() === hostname);
  const resolution = isExtraPlatformHost
    ? ({ kind: 'platform' } as const)
    : resolveHost(request.host, config.rootDomain);

  const negotiated = () =>
    negotiateLocale({
      cookie: request.cookieLocale,
      acceptLanguage: request.acceptLanguage ?? null,
      enabled: locales.enabled,
      fallback: locales.default,
    });
  const origin = `${request.protocol}//${request.host ?? config.rootDomain}`;
  const toLocale = (locale: Locale, path: string): RouteDecision => ({
    type: 'redirect',
    status: 307,
    vary: LOCALE_VARY,
    url: `${origin}/${locale}${path === '/' ? '' : path}${request.search}`,
  });
  const { locale: urlLocale, path } = stripLocale(request.pathname);
  const remember = (locale: Locale) => request.cookieLocale !== locale;

  switch (resolution.kind) {
    case 'www':
      // Permanent: the apex is the only platform host. Absolute URL. Local caveat: `next dev`
      // builds request.url from its bind origin (http://localhost:PORT) and relativizes redirects
      // to that origin, so with PLATFORM_ROOT_DOMAIN=localhost:PORT, www.localhost loops in dev.
      // Real hosts are unaffected (e2e uses platform.test for this reason).
      return {
        type: 'redirect',
        status: 308,
        url: `${request.protocol}//${config.rootDomain}${request.pathname}${request.search}`,
      };

    case 'platform': {
      if (isUnder(request.pathname, '/api')) return { type: 'next' };
      if (urlLocale === null && isAppPath(path)) {
        if (isUnder(path, '/admin')) return { type: 'next', locale: DEFAULT_LOCALE };
        const appLocale = negotiateLocale({
          cookie: isLocale(request.appLocale) ? request.appLocale : request.cookieLocale,
          acceptLanguage: request.acceptLanguage ?? null,
          enabled: LOCALES,
          fallback: DEFAULT_LOCALE,
        });
        return { type: 'next', locale: appLocale };
      }
      // App pages live without a prefix only.
      if (urlLocale !== null && isAppPath(path)) {
        return {
          type: 'redirect',
          status: 307,
          url: `${origin}${path}${request.search}`,
        };
      }
      const isSitesTree = isUnder(path, TENANT_SITES_PREFIX);
      if (isSitesTree && !config.allowDirectSites) {
        return { type: 'rewrite', pathname: notFoundPath(urlLocale ?? negotiated()) };
      }
      if (urlLocale === null) return toLocale(negotiated(), path);
      const slug = isSitesTree ? path.split('/')[2] : undefined;
      return {
        type: 'next',
        locale: urlLocale,
        rememberLocale: remember(urlLocale),
        ...(slug ? { tenantSlug: slug } : {}),
      };
    }

    case 'tenant': {
      const slug = resolution.slug;
      // CSP reports from tenant pages go to the shared endpoint; other platform routes don't exist.
      if (request.pathname === '/api/csp-report') return { type: 'next' };
      if (isUnder(request.pathname, '/api') || isAppPath(request.pathname)) {
        return { type: 'rewrite', pathname: notFoundPath(urlLocale ?? negotiated()) };
      }
      if (urlLocale === null) return toLocale(negotiated(), path);
      if (!locales.enabled.includes(urlLocale)) return toLocale(locales.default, path);
      return {
        type: 'rewrite',
        pathname: `/${urlLocale}${TENANT_SITES_PREFIX}/${slug}${path === '/' ? '' : path}`,
        tenantSlug: slug,
        locale: urlLocale,
        rememberLocale: remember(urlLocale),
      };
    }

    case 'unknown':
      return { type: 'rewrite', pathname: notFoundPath(negotiated()) };
  }
}
