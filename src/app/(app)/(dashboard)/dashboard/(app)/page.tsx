import Link from 'next/link';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardMessages } from '@/i18n/messages/dashboard';
import { getLocale, getMessages } from '@/i18n/server';
import { formatDateTime } from '@/features/dashboard/leads/format';
import { StatusBadge } from '@/features/dashboard/leads/StatusBadge';
import { requireTenant } from '@/lib/guards';
import { leadCounts, listLeads } from '@/lib/leads/dashboard';
import { tenantSiteUrl } from '@/lib/urls';

const LATEST = 5;

export default async function DashboardOverviewPage() {
  const locale = await getLocale();
  const dashboardCopy = await getMessages(dashboardMessages);
  // Guarded here as well: layouts are not a security boundary.
  const { session, tenant } = await requireTenant();
  const siteUrl = tenantSiteUrl(tenant.slug);
  const [counts, latest] = await Promise.all([
    leadCounts(tenant.tenantId),
    listLeads(tenant.tenantId, {}),
  ]);
  const copy = dashboardCopy;

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">{copy.welcome(session.user.name)}</h1>

      <ul className="grid gap-4 sm:grid-cols-3" data-testid="lead-counts">
        {(
          [
            ['new', copy.counts.new],
            ['thisWeek', copy.counts.thisWeek],
            ['total', copy.counts.total],
          ] as const
        ).map(([key, label]) => (
          <li key={key}>
            <Card>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle
                  className="font-display text-3xl tabular-nums"
                  data-testid={`count-${key}`}
                >
                  {counts[key]}
                </CardTitle>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>

      <Card>
        <CardHeader>
          <CardTitle>{copy.latestLeads}</CardTitle>
          <CardDescription>{copy.overviewBody}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {latest.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.noLeadsBody}</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {latest.rows.slice(0, LATEST).map((lead) => (
                <li key={lead.id} className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/dashboard/leads/${lead.id}`}
                    className="font-medium hover:underline"
                  >
                    {lead.customer.fullName}
                  </Link>
                  <span className="flex items-center gap-3 text-muted-foreground">
                    {formatDateTime(locale, lead.createdAt)}
                    <StatusBadge status={lead.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/dashboard/leads" className="w-fit text-sm underline underline-offset-4">
            {copy.allLeads}
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{copy.overview}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">{copy.roleLabel}</dt>
            <dd data-testid="membership-role">{tenant.role}</dd>
            <dt className="text-muted-foreground">{copy.siteLabel}</dt>
            <dd>
              <a
                href={siteUrl}
                className="underline underline-offset-4"
                target="_blank"
                rel="noreferrer"
              >
                {siteUrl}
              </a>
            </dd>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
