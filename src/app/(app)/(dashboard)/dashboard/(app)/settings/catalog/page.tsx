import { eq } from 'drizzle-orm';
import { type Metadata } from 'next';

import { settingsMessages } from '@/i18n/messages/settings';
import { getMessages } from '@/i18n/server';
import { db } from '@/db';
import { catalog as catalogTable } from '@/db/schema';
import {
  CATALOG_SECTIONS,
  isOverridden,
  SPEC_SECTIONS,
  type CatalogSection,
} from '@/features/catalog/edit';
import { catalogOverridesSchema } from '@/features/catalog/overrides';
import { type TenantCatalog } from '@/features/catalog/types';
import {
  CatalogItemForm,
  type CatalogItemView,
} from '@/features/dashboard/settings/CatalogItemForm';
import { VEHICLES } from '@/features/vehicles';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { OwnerOnly } from '@/features/dashboard/settings/OwnerOnly';
import { requireTenant } from '@/lib/guards';
import { can } from '@/lib/permissions';

export async function generateMetadata(): Promise<Metadata> {
  const settingsCopy = await getMessages(settingsMessages);
  return { title: settingsCopy.catalog.title };
}

function items(c: TenantCatalog, section: CatalogSection) {
  switch (section) {
    case 'vehicles':
      return c.vehicles.map((v) => ({ ...v, name: VEHICLES[v.id].label }));
    case 'paints':
      return c.paints;
    case 'ppfPackages':
      return c.ppf.packages.filter((p) => p.id !== 'none');
    case 'ppfAddons':
      return c.ppf.addons;
    case 'tintProducts':
      return c.tint.products;
    case 'services':
      return c.services;
  }
}

export default async function CatalogPage() {
  const settingsCopy = await getMessages(settingsMessages);
  const { tenant } = await requireTenant();
  if (!can(tenant.role, 'catalog')) return <OwnerOnly title={settingsCopy.catalog.title} />;
  const [catalog, [row]] = await Promise.all([
    getTenantCatalog(tenant.tenantId),
    db
      .select({ overrides: catalogTable.overrides })
      .from(catalogTable)
      .where(eq(catalogTable.tenantId, tenant.tenantId)),
  ]);
  const parsed = catalogOverridesSchema.safeParse(row?.overrides ?? {});
  const overrides = parsed.success ? parsed.data : {};
  const copy = settingsCopy.catalog;

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro}</p>
      </div>
      {CATALOG_SECTIONS.map((section) => (
        <section key={section} aria-labelledby={`catalog-${section}`} className="grid gap-3">
          <h2 id={`catalog-${section}`} className="text-lg font-semibold">
            {copy.sections[section]}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {items(catalog, section).map((item) => {
              const view: CatalogItemView = {
                section,
                id: item.id,
                name: item.name,
                enabled: item.enabled,
                overridden: isOverridden(overrides, section, item.id),
                ...(SPEC_SECTIONS.includes(section) && 'specs' in item
                  ? { specs: item.specs }
                  : {}),
                ...('hex' in item ? { hex: item.hex } : {}),
              };
              // Keyed by the saved state, so the form resets after a save or a reset.
              return <CatalogItemForm key={`${item.id}:${JSON.stringify(view)}`} item={view} />;
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
