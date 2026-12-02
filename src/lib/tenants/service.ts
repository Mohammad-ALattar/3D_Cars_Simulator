import { eq } from 'drizzle-orm';

import { type TenantStatus } from '@/config/domain';
import { type Brand, type Contact, DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { isUniqueViolation } from '@/db/errors';
import { db } from '@/db';
import { catalog, platformLeads, tenants } from '@/db/schema';
import { type CatalogOverrides } from '@/features/catalog/overrides';

import { type CreateTenantInput } from './schemas';

export type CreateTenantResult = { ok: true; tenantId: string } | { ok: false; code: 'slug_taken' };

/** Creates a tenant and its catalog row (no overrides) in one transaction. */
export async function createTenant(
  input: CreateTenantInput & {
    brand?: Brand;
    contact?: Contact;
    catalogOverrides?: CatalogOverrides;
    /** Access request this tenant comes from: marked "converted" in the same transaction. */
    fromPlatformLeadId?: string;
  },
): Promise<CreateTenantResult> {
  try {
    return await db.transaction(async (tx) => {
      const [tenant] = await tx
        .insert(tenants)
        .values({
          name: input.name,
          slug: input.slug,
          notificationEmail: input.notificationEmail,
          ...(input.defaultLocale ? { defaultLocale: input.defaultLocale } : {}),
          brand: input.brand ?? DEFAULT_BRAND,
          contact: input.contact ?? EMPTY_CONTACT,
        })
        .returning({ id: tenants.id });
      if (!tenant) throw new Error('Tenant insert returned no row');

      // Empty overrides = the platform default catalog (docs/CATALOG.md).
      await tx
        .insert(catalog)
        .values({ tenantId: tenant.id, overrides: input.catalogOverrides ?? {} });
      if (input.fromPlatformLeadId) {
        await tx
          .update(platformLeads)
          .set({ status: 'converted' })
          .where(eq(platformLeads.id, input.fromPlatformLeadId));
      }
      return { ok: true, tenantId: tenant.id } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error, 'tenants_slug_unique')) return { ok: false, code: 'slug_taken' };
    throw error;
  }
}

/** Suspend or reactivate (D11: billing can suspend later through the same field). */
export async function setTenantStatus(tenantId: string, status: TenantStatus) {
  const updated = await db
    .update(tenants)
    .set({ status })
    .where(eq(tenants.id, tenantId))
    .returning({ id: tenants.id, slug: tenants.slug });
  return updated[0] ?? null;
}
