import { eq } from 'drizzle-orm';
import { type Metadata } from 'next';
import Link from 'next/link';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { settingsMessages } from '@/i18n/messages/settings';
import { DEFAULT_LOCALE, isLocale, LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/locales';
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
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { OwnerOnly } from '@/features/dashboard/settings/OwnerOnly';
import { requireTenant } from '@/lib/guards';
import { can } from '@/lib/permissions';

export async function generateMetadata(): Promise<Metadata> {
  const settingsCopy = await getMessages(settingsMessages);
  return { title: settingsCopy.catalog.title };
}

/** Items of one section; vehicle names in the language being edited (`lang`). */
function items(c: TenantCatalog, section: CatalogSection, lang: Locale) {
  switch (section) {
    case 'vehicles':
      return c.vehicles.map((v) => ({
        ...v,
        name: configuratorMessages[lang].vehicleNames[v.id] ?? VEHICLES[v.id].label,
      }));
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

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const settingsCopy = await getMessages(settingsMessages);
  const { tenant } = await requireTenant();
  if (!can(tenant.role, 'catalog')) return <OwnerOnly title={settingsCopy.catalog.title} />;
  // Spec text is edited one site language at a time (default: the shop's default language).
  const site = await getTenantBySlug(tenant.slug);
  const languages = site?.enabledLocales ?? LOCALES;
  const requested = (await searchParams).lang;
  const lang: Locale =
    isLocale(requested) && languages.includes(requested)
      ? requested
      : (site?.defaultLocale ?? DEFAULT_LOCALE);
  const [catalog, [row]] = await Promise.all([
    getTenantCatalog(tenant.tenantId, lang),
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
      {languages.length > 1 && (
        <nav aria-label={settingsCopy.branding.languages} className="flex gap-2 text-sm">
          {languages.map((l) => (
            <Link
              key={l}
              href={`/dashboard/settings/catalog?lang=${l}`}
              aria-current={l === lang ? 'page' : undefined}
              className={
                l === lang
                  ? 'rounded-full bg-foreground px-3 py-1 text-background'
                  : 'rounded-full border px-3 py-1'
              }
              data-testid={`catalog-lang-${l}`}
            >
              <span lang={l}>{LOCALE_NAMES[l]}</span>
            </Link>
          ))}
        </nav>
      )}
      {CATALOG_SECTIONS.map((section) => (
        <section key={section} aria-labelledby={`catalog-${section}`} className="grid gap-3">
          <h2 id={`catalog-${section}`} className="text-lg font-semibold">
            {copy.sections[section]}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {items(catalog, section, lang).map((item) => {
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
              return (
                <CatalogItemForm
                  key={`${lang}:${item.id}:${JSON.stringify(view)}`}
                  item={view}
                  locale={lang}
                />
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
