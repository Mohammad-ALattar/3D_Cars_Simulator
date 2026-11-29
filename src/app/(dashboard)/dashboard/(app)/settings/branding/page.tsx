import { type Metadata } from 'next';
import { eq } from 'drizzle-orm';

import { settingsCopy } from '@/content/copy';
import { db } from '@/db';
import { tenants } from '@/db/schema';
import { BrandingForm } from '@/features/dashboard/settings/BrandingForm';
import { requireTenant } from '@/lib/guards';

export const metadata: Metadata = { title: settingsCopy.branding.title };

export default async function BrandingPage() {
  const { tenant } = await requireTenant();
  const [row] = await db
    .select({ name: tenants.name, brand: tenants.brand, contact: tenants.contact })
    .from(tenants)
    .where(eq(tenants.id, tenant.tenantId));
  const copy = settingsCopy.branding;
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro}</p>
      </div>
      <BrandingForm
        initial={{
          name: row!.name,
          logoUrl: row!.brand.logoUrl,
          primary: row!.brand.primary,
          accent: row!.brand.accent,
          radius: row!.brand.radius,
          contact: row!.contact,
        }}
      />
    </div>
  );
}
