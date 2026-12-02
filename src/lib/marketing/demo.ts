import 'server-only';

import { cache } from 'react';

import { env } from '@/env';
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { type Locale } from '@/i18n/locales';
import { tenantPageUrl } from '@/lib/urls';

/** The demo tenant (DEMO_TENANT_SLUG), only when it exists and is active. */
export const getDemoTenant = cache(async () => {
  if (!env.DEMO_TENANT_SLUG) return null;
  const tenant = await getTenantBySlug(env.DEMO_TENANT_SLUG);
  return tenant?.status === 'active' ? tenant : null;
});

/** Absolute /configure URL on the demo tenant, or null when there is no usable demo. */
export async function demoConfigureUrl(locale: Locale): Promise<string | null> {
  const tenant = await getDemoTenant();
  return tenant ? tenantPageUrl(tenant.slug, locale, '/configure') : null;
}
