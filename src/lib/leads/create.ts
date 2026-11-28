import { eq } from 'drizzle-orm';
import { isDeepStrictEqual } from 'node:util';

import { type Configuration } from '@/config/domain';
import { db } from '@/db';
import { catalog as catalogTable, leads, tenants, type LeadSummaryLine } from '@/db/schema';
import { resolveCatalog } from '@/features/catalog/overrides';
import { type TenantCatalog } from '@/features/catalog/types';
import { defaultConfiguration } from '@/features/configurator/state/defaults';
import { configurationFromParams, configurationToParams } from '@/features/configurator/state/url';
import { describeConfiguration } from '@/features/configurator/summary';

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
      tenant: {
        id: string;
        name: string;
        notificationEmail: string;
        contact: typeof tenants.$inferSelect.contact;
      };
      summary: LeadSummaryLine[];
    }
  | { ok: false; code: 'unavailable' | 'invalid' };

/**
 * Stores a configurator lead for the tenant named by the (proxy-set) host slug. Never takes the tenant
 * from the client payload (PLAN §8). Stores display names resolved now (CATALOG §5).
 */
export async function createLead(
  tenantSlug: string,
  form: Omit<LeadFormValues, 'website'>,
  configuration: Configuration,
): Promise<CreateLeadResult> {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, tenantSlug));
  if (!tenant || tenant.status !== 'active') return { ok: false, code: 'unavailable' };

  const [row] = await db
    .select({ overrides: catalogTable.overrides })
    .from(catalogTable)
    .where(eq(catalogTable.tenantId, tenant.id));
  const catalog = resolveCatalog(row?.overrides ?? {});
  if (!isValidForCatalog(configuration, catalog)) return { ok: false, code: 'invalid' };

  const summary = describeConfiguration(configuration, catalog);
  const hasVehicleInfo = Object.values(form.vehicleInfo).some((v) => v.trim() !== '');
  const [lead] = await db
    .insert(leads)
    .values({
      tenantId: tenant.id,
      source: 'configurator',
      customer: form.customer,
      vehicleInfo: hasVehicleInfo ? form.vehicleInfo : null,
      configuration,
      summary,
    })
    .returning({ id: leads.id });
  if (!lead) throw new Error('Lead insert returned no row');

  return {
    ok: true,
    leadId: lead.id,
    tenant: {
      id: tenant.id,
      name: tenant.name,
      notificationEmail: tenant.notificationEmail,
      contact: tenant.contact,
    },
    summary,
  };
}
