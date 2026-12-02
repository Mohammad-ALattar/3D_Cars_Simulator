import { type MetadataRoute } from 'next';

import { localeHref, LOCALES, type Locale } from '@/i18n/locales';
import { resolveHost } from '@/lib/tenancy/host';
import { type RoutingConfig } from '@/lib/tenancy/routing';

/** Pure SEO rules (unit-tested): which surface a host is, robots and sitemap per surface. */

export type Surface = { kind: 'platform' } | { kind: 'tenant'; slug: string } | { kind: 'none' };

/** Host → surface, with the same rules as the proxy (preview hosts are the platform). */
export function surfaceForHost(host: string | null, config: RoutingConfig): Surface {
  const hostname = host?.toLowerCase().replace(/:\d+$/, '') ?? '';
  if (config.extraPlatformHosts.some((h) => h.toLowerCase() === hostname)) {
    return { kind: 'platform' };
  }
  const r = resolveHost(host, config.rootDomain);
  if (r.kind === 'platform') return r;
  if (r.kind === 'tenant') return r;
  return { kind: 'none' };
}

/** X-Robots-Tag for every response (the proxy): previews are never indexed. */
export function robotsHeaderFor(vercelEnv: string | undefined): string | null {
  return vercelEnv === 'preview' ? 'noindex, nofollow' : null;
}

/** Public tenant pages that have content (gallery and contact only when filled in). */
export function tenantSitemapPaths(site: { hasGallery: boolean; hasContact: boolean }): string[] {
  return [
    '/',
    '/configure',
    '/services',
    ...(site.hasGallery ? ['/gallery'] : []),
    ...(site.hasContact ? ['/contact'] : []),
  ];
}

/** Public platform pages, in sitemap order. */
export const PLATFORM_SITEMAP_PATHS = ['/', '/features', '/how-it-works', '/request-access'];
/** Never indexed on the platform host. */
export const PLATFORM_DISALLOW = [
  '/dashboard',
  '/admin',
  '/login',
  '/invite',
  '/api',
  ...LOCALES.flatMap((l) => [`/${l}/dev`, `/${l}/dashboard`, `/${l}/admin`, `/${l}/login`]),
];

export function robotsFor(
  surface: Surface,
  opts: { preview: boolean; sitemapUrl: string | null },
): MetadataRoute.Robots {
  if (opts.preview || surface.kind === 'none') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      ...(surface.kind === 'platform' ? { disallow: PLATFORM_DISALLOW } : { disallow: ['/dev'] }),
    },
    ...(opts.sitemapUrl ? { sitemap: opts.sitemapUrl } : {}),
  };
}

/** Absolute sitemap entries under `base`, one per page and locale: `https://host/en/services`,
 * `https://host/ar/services`. */
export function sitemapEntries(
  base: string,
  paths: string[],
  locales: readonly Locale[] = LOCALES,
): MetadataRoute.Sitemap {
  const root = base.replace(/\/$/, '');
  const at = (locale: Locale, p: string) => `${root}${localeHref(locale, p)}`;
  return locales.flatMap((locale) =>
    paths.map((p) => ({
      url: at(locale, p),
      // Each page lists its translations (hreflang in the sitemap) and the negotiating URL.
      alternates: {
        languages: {
          ...Object.fromEntries(locales.map((l) => [l, at(l, p)])),
          'x-default': `${root}${p === '/' ? '/' : p}`,
        },
      },
    })),
  );
}
