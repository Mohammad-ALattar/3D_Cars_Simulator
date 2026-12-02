import { desc } from 'drizzle-orm';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { adminCopy } from '@/content/admin-copy';
import { db } from '@/db';
import { tenants } from '@/db/schema';
import { requireSuperAdmin } from '@/lib/guards';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

export default async function TenantsPage() {
  await requireSuperAdmin();
  const rows = await db.select().from(tenants).orderBy(desc(tenants.createdAt));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{adminCopy.tenants}</h1>
        <Button asChild>
          <Link href="/admin/tenants/new">{adminCopy.newTenant}</Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
          {adminCopy.emptyTenants}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-start text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  {adminCopy.colName}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {adminCopy.colSlug}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {adminCopy.colStatus}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {adminCopy.colCreated}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="px-4 py-2">
                    <Link
                      href={`/admin/tenants/${t.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {t.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{t.slug}</td>
                  <td className="px-4 py-2">{t.status}</td>
                  <td className="px-4 py-2">{dateFormat.format(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
