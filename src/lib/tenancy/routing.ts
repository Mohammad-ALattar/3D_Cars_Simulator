import { resolveHost, TENANT_SITES_PREFIX, tenantRewritePath } from './host';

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
 */
export type RouteDecision =
  | { type: 'next'; tenantSlug?: string }
  | { type: 'rewrite'; pathname: string; tenantSlug?: string }
  | { type: 'redirect'; url: string; status: 308 };

export const TENANT_HEADER = 'x-tenant-slug';

// `_`-prefixed folders are private in the App Router, so this path can never match a route.
export const NOT_FOUND_PATH = '/_not-found-internal';

export function decideRoute(
  request: { host: string | null; pathname: string; search: string; protocol: string },
  config: RoutingConfig,
): RouteDecision {
  const hostname = request.host?.toLowerCase().replace(/:\d+$/, '') ?? '';
  const isExtraPlatformHost = config.extraPlatformHosts.some((h) => h.toLowerCase() === hostname);
  const resolution = isExtraPlatformHost
    ? ({ kind: 'platform' } as const)
    : resolveHost(request.host, config.rootDomain);

  switch (resolution.kind) {
    case 'www':
      // Absolute URL. Local caveat: `next dev` builds request.url from its bind origin
      // (http://localhost:PORT) and relativizes redirects to that origin, so with
      // PLATFORM_ROOT_DOMAIN=localhost:PORT, www.localhost loops in dev. Real hosts are unaffected
      // (e2e uses platform.test for this reason).
      return {
        type: 'redirect',
        status: 308,
        url: `${request.protocol}//${config.rootDomain}${request.pathname}${request.search}`,
      };
    case 'platform': {
      const isSitesTree =
        request.pathname === TENANT_SITES_PREFIX ||
        request.pathname.startsWith(`${TENANT_SITES_PREFIX}/`);
      if (isSitesTree && !config.allowDirectSites) {
        return { type: 'rewrite', pathname: NOT_FOUND_PATH };
      }
      const slug = isSitesTree ? request.pathname.split('/')[2] : undefined;
      return slug ? { type: 'next', tenantSlug: slug } : { type: 'next' };
    }
    case 'tenant':
      return {
        type: 'rewrite',
        pathname: tenantRewritePath(resolution.slug, request.pathname),
        tenantSlug: resolution.slug,
      };
    case 'unknown':
      return { type: 'rewrite', pathname: NOT_FOUND_PATH };
  }
}
