import { type MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { PLATFORM_SITEMAP_PATHS, sitemapEntries, surfaceForHost } from '@/lib/seo/rules';
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { routingConfigFromEnv } from '@/lib/tenancy/routing';
import { platformUrl, tenantSiteUrl } from '@/lib/urls';

/** One sitemap per host (see robots.ts). Canonical URLs only. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.VERCEL_ENV === 'preview') return [];
  const surface = surfaceForHost((await headers()).get('host'), routingConfigFromEnv(process.env));
  if (surface.kind === 'platform') {
    return sitemapEntries(platformUrl('/'), PLATFORM_SITEMAP_PATHS);
  }
  if (surface.kind === 'tenant') {
    const tenant = await getTenantBySlug(surface.slug);
    if (!tenant || tenant.status !== 'active') return [];
    return sitemapEntries(tenantSiteUrl(tenant.slug), ['/', '/configure']);
  }
  return [];
}
