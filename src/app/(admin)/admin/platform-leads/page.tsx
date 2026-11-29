import { desc } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { adminCopy } from '@/content/copy';
import { db } from '@/db';
import { platformLeads } from '@/db/schema';
import { formatDateTime } from '@/features/dashboard/leads/format';
import { requireSuperAdmin } from '@/lib/guards';

export const metadata: Metadata = { title: adminCopy.platformLeads };

/** Newest requests; a long inbox gets pagination when it is needed (it is small at launch). */
const LIMIT = 200;

export default async function PlatformLeadsPage() {
  await requireSuperAdmin();
  const rows = await db
    .select()
    .from(platformLeads)
    .orderBy(desc(platformLeads.createdAt))
    .limit(LIMIT);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{adminCopy.platformLeads}</h1>
        <p className="text-sm text-muted-foreground">{adminCopy.platformLeadsIntro}</p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          {adminCopy.noPlatformLeads}
        </p>
      ) : (
        <ul className="grid gap-3" data-testid="platform-leads">
          {rows.map((lead) => (
            <li key={lead.id} className="grid gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{lead.company ?? lead.name}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(lead.createdAt)}</p>
              </div>
              <p className="text-sm">
                {lead.name} ·{' '}
                <a href={`mailto:${lead.email}`} className="underline underline-offset-4">
                  {lead.email}
                </a>
              </p>
              {lead.message && (
                <p className="text-sm whitespace-pre-line text-muted-foreground">{lead.message}</p>
              )}
              <Button asChild variant="outline" className="w-fit">
                <Link href={`/admin/tenants/new?fromLead=${lead.id}`}>
                  {adminCopy.createFromLead}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
