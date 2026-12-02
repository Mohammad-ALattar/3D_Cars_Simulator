import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { PLATFORM_LEAD_STATUSES, type PlatformLeadStatus } from '@/config/domain';
import { adminCopy } from '@/content/admin-copy';
import { formatDateTime } from '@/features/dashboard/leads/format';
import { requireSuperAdmin } from '@/lib/guards';
import { listPlatformLeads, platformLeadCounts } from '@/lib/platform-leads/admin';
import { cn } from '@/lib/utils';

import { MarkHandledButton } from './mark-handled';

export const metadata: Metadata = { title: adminCopy.platformLeads };

type Tab = PlatformLeadStatus | 'all';
const TABS: Tab[] = [...PLATFORM_LEAD_STATUSES, 'all'];

/** Access requests; the inbox opens on the "new" ones. */
export default async function PlatformLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireSuperAdmin();
  const requested = (await searchParams).status;
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : 'new';
  const [rows, counts] = await Promise.all([listPlatformLeads(tab), platformLeadCounts()]);
  const total = counts.new + counts.handled + counts.converted;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{adminCopy.platformLeads}</h1>
        <p className="text-sm text-muted-foreground">{adminCopy.platformLeadsIntro}</p>
      </div>
      <nav aria-label={adminCopy.platformLeads} className="flex gap-2 border-b pb-3 text-sm">
        {TABS.map((t) => (
          <Link
            key={t}
            href={t === 'new' ? '/admin/platform-leads' : `/admin/platform-leads?status=${t}`}
            aria-current={t === tab ? 'page' : undefined}
            className={cn(
              'rounded-md px-3 py-1.5',
              t === tab ? 'bg-muted font-medium' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {adminCopy.requestStatus[t]} ({t === 'all' ? total : counts[t]})
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          {total === 0 ? adminCopy.noPlatformLeads : adminCopy.noRequestsInTab}
        </p>
      ) : (
        <ul className="grid gap-3" data-testid="platform-leads">
          {rows.map((lead) => (
            <li key={lead.id} className="grid gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{lead.company ?? lead.name}</p>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-2 py-0.5" data-testid="request-status">
                    {adminCopy.requestStatus[lead.status]}
                  </span>
                  {formatDateTime('en', lead.createdAt)}
                </p>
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
              {lead.status !== 'converted' && (
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline">
                    <Link href={`/admin/tenants/new?fromLead=${lead.id}`}>
                      {adminCopy.createFromLead}
                    </Link>
                  </Button>
                  {lead.status === 'new' && <MarkHandledButton id={lead.id} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
