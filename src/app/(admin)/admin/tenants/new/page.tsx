import type { Metadata } from 'next';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { adminCopy } from '@/content/copy';
import { env } from '@/env';
import { requireSuperAdmin } from '@/lib/guards';

import { CreateTenantForm } from './create-tenant-form';

export const metadata: Metadata = { title: adminCopy.newTenant };

export default async function NewTenantPage() {
  await requireSuperAdmin();
  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>
          <h1>{adminCopy.newTenant}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <CreateTenantForm rootDomain={env.PLATFORM_ROOT_DOMAIN} />
      </CardContent>
    </Card>
  );
}
