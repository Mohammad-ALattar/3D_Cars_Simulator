import 'server-only';

import { env } from '@/env';
import { localeHref, type Locale } from '@/i18n/locales';

/** Absolute platform URL for a path (invite links in emails). */
export function platformUrl(path: string): string {
  return new URL(path, env.BETTER_AUTH_URL).toString();
}

/**
 * Public URL of a tenant site: {slug}.PLATFORM_ROOT_DOMAIN with the platform's protocol.
 * Vercel previews have no wildcard subdomains, so there it's the direct /sites/:slug path.
 */
export function tenantSiteUrl(slug: string): string {
  if (env.VERCEL_ENV === 'preview') return platformUrl(`/sites/${slug}`);
  const { protocol } = new URL(env.BETTER_AUTH_URL);
  return `${protocol}//${slug}.${env.PLATFORM_ROOT_DOMAIN}`;
}

/** Absolute URL of a tenant page in a locale (`/ar/configure` on the tenant host). */
export function tenantPageUrl(slug: string, locale: Locale, path: string): string {
  if (env.VERCEL_ENV === 'preview') {
    return platformUrl(`/${locale}/sites/${slug}${path === '/' ? '' : path}`);
  }
  return `${tenantSiteUrl(slug)}${localeHref(locale, path)}`;
}
