import 'server-only';

import { eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { catalog } from '@/db/schema';
import { resolveCatalog } from '@/features/catalog/overrides';
import { type TenantCatalog } from '@/features/catalog/types';

/** Platform defaults merged with the tenant's overrides (docs/CATALOG.md §5), once per request. */
export const getTenantCatalog = cache(async (tenantId: string): Promise<TenantCatalog> => {
  const [row] = await db
    .select({ overrides: catalog.overrides })
    .from(catalog)
    .where(eq(catalog.tenantId, tenantId));
  return resolveCatalog(row?.overrides ?? {});
});
