import 'server-only';

import { eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { catalog, tenants } from '@/db/schema';
import { resolveCatalog } from '@/features/catalog/overrides';
import { type TenantCatalog } from '@/features/catalog/types';
import { type Locale } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';

/**
 * Platform defaults merged with the tenant's overrides (docs/CATALOG.md §5), once per request, with
 * its text in the request's locale (falling back to the tenant's default locale).
 */
export const getTenantCatalog = cache(
  async (tenantId: string, locale?: Locale): Promise<TenantCatalog> => {
    const [row] = await db
      .select({ overrides: catalog.overrides, defaultLocale: tenants.defaultLocale })
      .from(tenants)
      .leftJoin(catalog, eq(catalog.tenantId, tenants.id))
      .where(eq(tenants.id, tenantId));
    const fallback = row?.defaultLocale ?? 'en';
    return resolveCatalog(row?.overrides ?? {}, {
      locale: locale ?? (await getLocale()),
      fallback,
    });
  },
);
