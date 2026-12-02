import 'server-only';

import { eq } from 'drizzle-orm';
import { isDeepStrictEqual } from 'node:util';

import { type Configuration } from '@/config/domain';
import { db } from '@/db';
import { catalog as catalogTable, leads, tenants, type LeadSummaryLine } from '@/db/schema';
import { resolveCatalog } from '@/features/catalog/overrides';
import { type TenantCatalog } from '@/features/catalog/types';
import {
  configurationFromParams,
  configurationToParams,
  defaultConfiguration,
} from '@/features/configurator';
import { describeConfiguration } from '@/features/configurator/summary';
import { type Locale } from '@/i18n/locales';
import { configuratorMessages } from '@/i18n/messages/configurator';

import { type LeadFormValues } from './schema';

/**
 * A configuration is valid for a tenant iff it survives the catalog-checked URL round-trip
 * unchanged (every field offered by this tenant's catalog). One validator for URLs and leads.
 */
export function isValidForCatalog(config: Configuration, catalog: TenantCatalog): boolean {
  const defaults = defaultConfiguration(catalog);
  if (!defaults) return false;
  return isDeepStrictEqual(
    configurationFromParams(configurationToParams(config), defaults, catalog),
    config,
  );
}

export type CreateLeadResult =
  | {
      ok: true;
      leadId: string;
      /** The customer's language (one the shop offers). */
      locale: Locale;
      tenant: {
        id: string;
        name: string;
        notificationEmail: string;
        contact: typeof tenants.$inferSelect.contact;
        defaultLocale: Locale;
      };
      /** In the shop's default language. */
      summary: LeadSummaryLine[];
      /** In each language the shop offers. */
      summaryByLocale: Partial<Record<Locale, LeadSummaryLine[]>>;
    }
  | { ok: false; code: 'unavailable' | 'invalid' };

export type ResolvedBuild =
  | {
      ok: true;
      tenant: typeof tenants.$inferSelect;
      /** In the shop's default language. */
      summary: LeadSummaryLine[];
      /** In each language the shop offers. */
      summaryByLocale: Partial<Record<Locale, LeadSummaryLine[]>>;
    }
  | { ok: false; code: 'unavailable' | 'invalid' };

/**
 * The tenant named by the (proxy-set) host slug, and a configuration checked against its catalog,
 * described in every language the shop offers (display names frozen now, CATALOG §5). Shared by
 * leads and shared designs.
 */
export async function resolveBuild(
  tenantSlug: string,
  configuration: Configuration,
): Promise<ResolvedBuild> {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, tenantSlug));
  if (!tenant || tenant.status !== 'active') return { ok: false, code: 'unavailable' };

  const [row] = await db
    .select({ overrides: catalogTable.overrides })
    .from(catalogTable)
    .where(eq(catalogTable.tenantId, tenant.id));
  const fallback = tenant.defaultLocale;
  // Ids are the same in every language: validate once, in the default one.
  const catalog = resolveCatalog(row?.overrides ?? {}, { locale: fallback, fallback });
  if (!isValidForCatalog(configuration, catalog)) return { ok: false, code: 'invalid' };

  const summaryByLocale = Object.fromEntries(
    tenant.enabledLocales.map((l) => [
      l,
      describeConfiguration(
        configuration,
        resolveCatalog(row?.overrides ?? {}, { locale: l, fallback }),
        configuratorMessages[l],
      ),
    ]),
  ) as Partial<Record<Locale, LeadSummaryLine[]>>;
  const summary =
    summaryByLocale[fallback] ??
    describeConfiguration(configuration, catalog, configuratorMessages[fallback]);
  return { ok: true, tenant, summary, summaryByLocale };
}

/**
 * Stores a configurator lead for the tenant named by the (proxy-set) host slug. Never takes the tenant
 * from the client payload (PLAN §8). Stores display names resolved now (CATALOG §5), in every
 * language the shop offers, and the customer's language (`locale`, PLAN D6).
 */
export async function createLead(
  tenantSlug: string,
  form: Omit<LeadFormValues, 'website'>,
  configuration: Configuration,
  locale: Locale = 'en',
): Promise<CreateLeadResult> {
  const build = await resolveBuild(tenantSlug, configuration);
  if (!build.ok) return build;
  const { tenant, summary, summaryByLocale } = build;
  const fallback = tenant.defaultLocale;
  // The customer's language must be one the shop offers (the proxy guarantees it for pages).
  const leadLocale = tenant.enabledLocales.includes(locale) ? locale : fallback;
  const hasVehicleInfo = Object.values(form.vehicleInfo).some((v) => v.trim() !== '');
  const [lead] = await db
    .insert(leads)
    .values({
      tenantId: tenant.id,
      source: 'configurator',
      customer: withoutEmptyZip(form.customer),
      vehicleInfo: hasVehicleInfo ? form.vehicleInfo : null,
      configuration,
      summary,
      summaryByLocale,
      locale: leadLocale,
    })
    .returning({ id: leads.id });
  if (!lead) throw new Error('Lead insert returned no row');

  return {
    ok: true,
    leadId: lead.id,
    locale: leadLocale,
    tenant: {
      id: tenant.id,
      name: tenant.name,
      notificationEmail: tenant.notificationEmail,
      contact: tenant.contact,
      defaultLocale: fallback,
    },
    summary,
    summaryByLocale,
  };
}

/** An empty optional ZIP is not stored. */
function withoutEmptyZip<T extends { zip?: string }>(customer: T): T {
  if (customer.zip) return customer;
  const rest = { ...customer };
  delete rest.zip;
  return rest;
}
