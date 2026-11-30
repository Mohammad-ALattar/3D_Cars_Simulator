import 'server-only';

import { eq } from 'drizzle-orm';
import { type Metadata } from 'next';
import { cache } from 'react';

import { db } from '@/db';
import { domains } from '@/db/schema';
import { env } from '@/env';
import { localeHref, OG_LOCALE, type Locale } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { tenantSiteUrl } from '@/lib/urls';

import { tenantCanonicalOrigin, urlOn } from './canonical';

/** The tenant share image route (src/app/(tenant)/sites/[tenant]/og-image/route.tsx). */
export const TENANT_OG_IMAGE_PATH = '/og-image';

/** Canonical origin of a tenant site (primary verified domain, else subdomain). */
export const getTenantCanonicalOrigin = cache(async (tenant: { id: string; slug: string }) => {
  const rows = await db
    .select({ host: domains.host, verifiedAt: domains.verifiedAt, isPrimary: domains.isPrimary })
    .from(domains)
    .where(eq(domains.tenantId, tenant.id));
  return tenantCanonicalOrigin(
    rows,
    tenantSiteUrl(tenant.slug),
    new URL(env.BETTER_AUTH_URL).protocol,
  );
});

/** Metadata for a tenant page: title, description, canonical, share image (the tenant's own). */
export async function tenantPageMetadata(
  tenant: { id: string; slug: string; name: string; enabledLocales: Locale[] },
  { title, description, path }: { title?: string; description: string; path: string },
): Promise<Metadata> {
  const origin = await getTenantCanonicalOrigin(tenant);
  const locale = await getLocale();
  const url = urlOn(origin, localeHref(locale, path));
  const ogTitle = title ? `${title} · ${tenant.name}` : tenant.name;
  // A page's openGraph replaces the layout's, so the share image is listed explicitly.
  const images = [
    { url: localeHref(locale, TENANT_OG_IMAGE_PATH), width: 1200, height: 630, alt: tenant.name },
  ];
  return {
    ...(title ? { title } : {}),
    description,
    alternates: {
      canonical: url,
      // hreflang for the shop's languages; x-default = the unprefixed URL (it negotiates).
      languages: {
        ...Object.fromEntries(
          tenant.enabledLocales.map((l) => [l, urlOn(origin, localeHref(l, path))]),
        ),
        'x-default': urlOn(origin, path),
      },
    },
    openGraph: {
      title: ogTitle,
      description,
      url,
      siteName: tenant.name,
      type: 'website',
      images,
      locale: OG_LOCALE[locale],
      alternateLocale: tenant.enabledLocales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
    },
    twitter: { card: 'summary_large_image', title: ogTitle, description, images },
  };
}
