import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardCopy } from '@/content/copy';
import { requireTenant } from '@/lib/guards';
import { tenantSiteUrl } from '@/lib/urls';

export default async function DashboardOverviewPage() {
  // Guarded here as well: layouts are not a security boundary.
  const { session, tenant } = await requireTenant();
  const siteUrl = tenantSiteUrl(tenant.slug);

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">{dashboardCopy.welcome(session.user.name)}</h1>
      <Card>
        <CardHeader>
          <CardTitle>{dashboardCopy.overview}</CardTitle>
          <CardDescription>{dashboardCopy.overviewBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">{dashboardCopy.roleLabel}</dt>
            <dd data-testid="membership-role">{tenant.role}</dd>
            <dt className="text-muted-foreground">{dashboardCopy.siteLabel}</dt>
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
