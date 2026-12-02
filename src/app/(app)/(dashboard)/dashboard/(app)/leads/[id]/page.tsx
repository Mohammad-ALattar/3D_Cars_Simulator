import { type Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { type LeadStatus } from '@/config/domain';
import { dashboardMessages } from '@/i18n/messages/dashboard';
import { DirectionalIcon } from '@/components/directional-icon';
import { getLocale, getMessages } from '@/i18n/server';
import { formatDateTime } from '@/features/dashboard/leads/format';
import { NoteForm, StatusControl } from '@/features/dashboard/leads/LeadControls';
import { requireTenant } from '@/lib/guards';
import { getLead } from '@/lib/leads/dashboard';
import { isolateRanges } from '@/components/bidi';

export async function generateMetadata(): Promise<Metadata> {
  const dashboardCopy = await getMessages(dashboardMessages);
  return { title: dashboardCopy.nav.leads };
}

/** One lead: customer, the build as submitted (names frozen at submit time), status, activity. */
export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const dashboardCopy = await getMessages(dashboardMessages);
  const { tenant } = await requireTenant();
  const result = await getLead(tenant.tenantId, (await params).id);
  if (!result) notFound();
  const { lead, events } = result;
  const copy = dashboardCopy;
  const { customer, vehicleInfo } = lead;
  const vehicleText = vehicleInfo
    ? [vehicleInfo.year, vehicleInfo.make, vehicleInfo.model].filter(Boolean).join(' ')
    : '';

  return (
    <div className="grid gap-6">
      <div>
        <Link href="/dashboard/leads" className="text-sm text-muted-foreground hover:underline">
          <DirectionalIcon icon={ArrowLeft} className="inline size-4" /> {copy.backToLeads}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{copy.leadTitle(customer.fullName)}</h1>
        <p className="text-sm text-muted-foreground">
          {formatDateTime(locale, lead.createdAt)} · {copy.sources[lead.source]}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{copy.customer}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
                <dt className="text-muted-foreground">{copy.fields.email}</dt>
                <dd>
                  <a
                    href={`mailto:${customer.email}`}
                    dir="ltr"
                    className="underline underline-offset-4"
                  >
                    {customer.email}
                  </a>
                </dd>
                <dt className="text-muted-foreground">{copy.fields.phone}</dt>
                <dd>
                  <a
                    href={`tel:${customer.phone.replace(/[^+\d]/g, '')}`}
                    dir="ltr"
                    className="underline underline-offset-4"
                  >
                    {customer.phone}
                  </a>
                </dd>
                {customer.city && (
                  <>
                    <dt className="text-muted-foreground">{copy.fields.city}</dt>
                    <dd>{customer.city}</dd>
                  </>
                )}
                {customer.zip && (
                  <>
                    <dt className="text-muted-foreground">{copy.fields.zip}</dt>
                    <dd dir="ltr">{customer.zip}</dd>
                  </>
                )}
                {vehicleText && (
                  <>
                    <dt className="text-muted-foreground">{copy.vehicleInfo}</dt>
                    <dd>{vehicleText}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          {lead.summary && lead.summary.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{copy.build}</CardTitle>
              </CardHeader>
              <CardContent>
                <dl
                  className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]"
                  data-testid="lead-build"
                >
                  {lead.summary.map((line) => (
                    <div key={line.key} className="contents">
                      <dt className="text-muted-foreground">{line.label}</dt>
                      <dd>
                        {isolateRanges(line.value)}
                        {line.notRendered && (
                          <span className="ms-2 text-xs text-muted-foreground">
                            ({copy.notRendered})
                          </span>
                        )}
                        {line.legalWarning && (
                          <span className="ms-2 text-xs text-amber-700">({copy.legalWarning})</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{copy.statusChange}</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusControl leadId={lead.id} status={lead.status} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{copy.activity}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <NoteForm leadId={lead.id} />
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">{copy.noActivity}</p>
              ) : (
                <ol className="grid gap-3 text-sm" data-testid="lead-activity">
                  {events.map((e) => {
                    const p = e.payload as { from?: LeadStatus; to?: LeadStatus; text?: string };
                    return (
                      <li key={e.id} className="border-s-2 ps-3">
                        <p className="whitespace-pre-line">
                          {e.type === 'status_change' && p.from && p.to
                            ? copy.statusEvent(copy.status[p.from], copy.status[p.to])
                            : p.text}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(locale, e.createdAt)}
                          {e.author ? ` · ${copy.by(e.author)}` : ''}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
