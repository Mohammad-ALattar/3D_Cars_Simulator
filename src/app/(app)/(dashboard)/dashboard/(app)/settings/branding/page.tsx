import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';

import { settingsMessages } from '@/i18n/messages/settings';
import { getMessages } from '@/i18n/server';
import { db } from '@/db';
import { tenants } from '@/db/schema';
import { BrandingForm } from '@/features/dashboard/settings/BrandingForm';
import { OwnerOnly } from '@/features/dashboard/settings/OwnerOnly';
import { requireTenant } from '@/lib/guards';
import { can } from '@/lib/permissions';

export async function generateMetadata(): Promise<Metadata> {
  const settingsCopy = await getMessages(settingsMessages);
  return { title: settingsCopy.branding.title };
}

export default async function BrandingPage() {
  const settingsCopy = await getMessages(settingsMessages);
  const { tenant } = await requireTenant();
  if (!can(tenant.role, 'branding')) return <OwnerOnly title={settingsCopy.branding.title} />;
  const [row] = await db
    .select({
      name: tenants.name,
      brand: tenants.brand,
      contact: tenants.contact,
      defaultLocale: tenants.defaultLocale,
      enabledLocales: tenants.enabledLocales,
    })
    .from(tenants)
    .where(eq(tenants.id, tenant.tenantId));
  if (!row) notFound();
  const copy = settingsCopy.branding;
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro}</p>
      </div>
      <BrandingForm
        initial={{
          name: row.name,
          logoUrl: row.brand.logoUrl,
          primary: row.brand.primary,
          accent: row.brand.accent,
          radius: row.brand.radius,
          contact: row.contact,
          defaultLocale: row.defaultLocale,
          enabledLocales: row.enabledLocales,
        }}
      />
    </div>
  );
}
