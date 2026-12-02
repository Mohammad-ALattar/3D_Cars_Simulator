import { type MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { getSite } from '@/features/site/data';
import {
  PLATFORM_SITEMAP_PATHS,
  sitemapEntries,
  surfaceForHost,
  tenantSitemapPaths,
} from '@/lib/seo/rules';
import { getTenantCanonicalOrigin } from '@/lib/seo/tenant';
import { routingConfigFromEnv } from '@/lib/tenancy/routing';
import { platformUrl } from '@/lib/urls';

/** One sitemap per host (see robots.ts). Canonical URLs only. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.VERCEL_ENV === 'preview') return [];
  // eslint-disable-next-line no-restricted-syntax -- routingConfigFromEnv reads only non-secret routing keys (PLATFORM_ROOT_DOMAIN, VERCEL_*, NODE_ENV)
  const surface = surfaceForHost((await headers()).get('host'), routingConfigFromEnv(process.env));
  if (surface.kind === 'platform') {
    return sitemapEntries(platformUrl('/'), PLATFORM_SITEMAP_PATHS);
  }
  if (surface.kind === 'tenant') {
    const site = await getSite(surface.slug);
    if (!site || site.tenant.status !== 'active') return [];
    return sitemapEntries(
      await getTenantCanonicalOrigin(site.tenant),
      tenantSitemapPaths(site),
      site.tenant.enabledLocales,
    );
  }
  return [];
}
