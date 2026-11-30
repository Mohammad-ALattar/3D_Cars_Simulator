import { type MetadataRoute } from 'next';
import { headers } from 'next/headers';

import { robotsFor, surfaceForHost } from '@/lib/seo/rules';
import { routingConfigFromEnv } from '@/lib/tenancy/routing';

/**
 * One robots.txt per host (files with an extension skip the proxy, so this route sees every
 * host): platform pages, tenant sites, and Disallow-all on previews and unknown hosts.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const host = h.get('host');
  // eslint-disable-next-line no-restricted-syntax -- routingConfigFromEnv reads only non-secret routing keys (PLATFORM_ROOT_DOMAIN, VERCEL_*, NODE_ENV)
  const surface = surfaceForHost(host, routingConfigFromEnv(process.env));
  const proto = h.get('x-forwarded-proto') ?? 'http';
  return robotsFor(surface, {
    preview: process.env.VERCEL_ENV === 'preview',
    sitemapUrl: host && surface.kind !== 'none' ? `${proto}://${host}/sitemap.xml` : null,
  });
}
