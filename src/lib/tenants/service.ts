import { type Brand, type Contact, DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { type Film, type Paint, type PpfKit, type VehicleId } from '@/config/domain';
import { isUniqueViolation } from '@/db/errors';
import { db } from '@/db';
import { catalog, tenants } from '@/db/schema';

import { type CreateTenantInput } from './schemas';

export interface CatalogSeed {
  vehicles: VehicleId[];
  ppfKits: PpfKit[];
  paints: Paint[];
  films: Film[];
}

export const EMPTY_CATALOG: CatalogSeed = { vehicles: [], ppfKits: [], paints: [], films: [] };

export type CreateTenantResult = { ok: true; tenantId: string } | { ok: false; code: 'slug_taken' };

/** Creates a tenant and its catalog row in one transaction (PLAN §5: default empty catalog). */
export async function createTenant(
  input: CreateTenantInput & { brand?: Brand; contact?: Contact; catalog?: CatalogSeed },
): Promise<CreateTenantResult> {
  try {
    return await db.transaction(async (tx) => {
      const [tenant] = await tx
        .insert(tenants)
        .values({
          name: input.name,
          slug: input.slug,
          notificationEmail: input.notificationEmail,
          brand: input.brand ?? DEFAULT_BRAND,
          contact: input.contact ?? EMPTY_CONTACT,
        })
        .returning({ id: tenants.id });
      if (!tenant) throw new Error('Tenant insert returned no row');

      await tx.insert(catalog).values({ tenantId: tenant.id, ...(input.catalog ?? EMPTY_CATALOG) });
      return { ok: true, tenantId: tenant.id } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error, 'tenants_slug_unique')) return { ok: false, code: 'slug_taken' };
    throw error;
  }
}
