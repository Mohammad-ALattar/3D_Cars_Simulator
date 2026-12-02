import { eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import { z } from 'zod';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { adminCopy } from '@/content/admin-copy';
import { db } from '@/db';
import { platformLeads } from '@/db/schema';
import { env } from '@/env';
import { requireSuperAdmin } from '@/lib/guards';

import { slugify } from '@/lib/tenants/slug';

import { CreateTenantForm } from './create-tenant-form';

export const metadata: Metadata = { title: adminCopy.newTenant };

/** `?fromLead=<id>` prefills the form from an access request (platform leads inbox). */
export default async function NewTenantPage({
  searchParams,
}: {
  searchParams: Promise<{ fromLead?: string }>;
}) {
  await requireSuperAdmin();
  const leadId = z.uuid().safeParse((await searchParams).fromLead);
  const [lead] = leadId.success
    ? await db.select().from(platformLeads).where(eq(platformLeads.id, leadId.data))
    : [];
  const shop = lead ? (lead.company ?? lead.name) : null;

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>
          <h1>{adminCopy.newTenant}</h1>
        </CardTitle>
        {shop && <CardDescription>{adminCopy.fromLeadNote(shop)}</CardDescription>}
      </CardHeader>
      <CardContent>
        <CreateTenantForm
          rootDomain={env.PLATFORM_ROOT_DOMAIN}
          fromPlatformLeadId={lead?.id}
          defaults={
            lead && shop
              ? { name: shop, slug: slugify(shop), notificationEmail: lead.email }
              : undefined
          }
        />
      </CardContent>
    </Card>
  );
}
