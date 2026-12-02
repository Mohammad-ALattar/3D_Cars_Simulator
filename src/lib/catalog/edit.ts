import 'server-only';

import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { catalog, tenants } from '@/db/schema';
import {
  editCatalogItem,
  type CatalogSection,
  type EditResult,
  type ItemPatch,
} from '@/features/catalog/edit';
import { catalogOverridesSchema } from '@/features/catalog/overrides';
import { type Locale } from '@/i18n/locales';

/** One item change on the tenant's overrides, read-modify-write under a row lock. */
export async function updateCatalogItem(
  tenantId: string,
  section: CatalogSection,
  id: string,
  patch: ItemPatch | null,
  locale?: Locale,
): Promise<EditResult> {
  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .select({ defaultLocale: tenants.defaultLocale })
      .from(tenants)
      .where(eq(tenants.id, tenantId));
    const fallback = tenant?.defaultLocale ?? 'en';
    const at = { locale: locale ?? fallback, fallback };
    const [row] = await tx
      .select({ overrides: catalog.overrides })
      .from(catalog)
      .where(eq(catalog.tenantId, tenantId))
      .for('update');
    // Invalid stored overrides are ignored on read (PLAN §8); editing starts from a clean slate.
    const current = catalogOverridesSchema.safeParse(row?.overrides ?? {});
    const result = editCatalogItem(current.success ? current.data : {}, section, id, patch, at);
    if (!result.ok) return result;
    if (row) {
      await tx
        .update(catalog)
        .set({ overrides: result.overrides })
        .where(eq(catalog.tenantId, tenantId));
    } else {
      await tx.insert(catalog).values({ tenantId, overrides: result.overrides });
    }
    return result;
  });
}
