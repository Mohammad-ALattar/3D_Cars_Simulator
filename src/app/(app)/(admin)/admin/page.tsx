import { and, count, gt, isNull } from 'drizzle-orm';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { adminCopy } from '@/content/admin-copy';
import { db } from '@/db';
import { invitations, tenants } from '@/db/schema';
import { requireSuperAdmin } from '@/lib/guards';

export default async function AdminOverviewPage() {
  await requireSuperAdmin();

  const [[tenantCount], [pendingCount]] = await Promise.all([
    db.select({ value: count() }).from(tenants),
    db
      .select({ value: count() })
      .from(invitations)
      .where(
        and(
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, new Date()),
        ),
      ),
  ]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{adminCopy.overview}</h1>
        <Button asChild>
          <Link href="/admin/tenants/new">{adminCopy.newTenant}</Link>
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>{adminCopy.tenantCount}</CardDescription>
            <CardTitle className="text-3xl">{tenantCount?.value ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{adminCopy.pendingInvites}</CardDescription>
            <CardTitle className="text-3xl">{pendingCount?.value ?? 0}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
