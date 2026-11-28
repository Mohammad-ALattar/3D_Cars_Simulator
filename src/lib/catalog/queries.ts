import 'server-only';

import { eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { catalog } from '@/db/schema';
import { type CatalogOptions } from '@/features/configurator/state/url';

export interface TenantCatalog {
  options: CatalogOptions;
  /** paint id → hex (the swatch hex IS the 3D colour). */
  paints: Record<string, string>;
}

/** The tenant's own catalog (D12). Only enabled films are offered. */
export const getTenantCatalog = cache(async (tenantId: string): Promise<TenantCatalog | null> => {
  const [row] = await db.select().from(catalog).where(eq(catalog.tenantId, tenantId));
  if (!row) return null;
  return {
    options: {
      vehicles: row.vehicles,
      ppfKits: row.ppfKits,
      paints: row.paints.map((p) => p.id),
      films: row.films.filter((f) => f.enabled).map((f) => f.id),
    },
    paints: Object.fromEntries(row.paints.map((p) => [p.id, p.hex])),
  };
});
