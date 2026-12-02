import { type Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { LEAD_STATUSES, VEHICLE_IDS, type LeadStatus, type VehicleId } from '@/config/domain';
import { configuratorMessages } from '@/i18n/messages/configurator';
import { dashboardMessages } from '@/i18n/messages/dashboard';
import { getLocale, getMessages } from '@/i18n/server';
import { formatDateTime } from '@/features/dashboard/leads/format';
import { StatusBadge } from '@/features/dashboard/leads/StatusBadge';
import { VEHICLES } from '@/features/vehicles';
import { requireTenant } from '@/lib/guards';
import { listLeads, type LeadFilters } from '@/lib/leads/dashboard';

export async function generateMetadata(): Promise<Metadata> {
  const dashboardCopy = await getMessages(dashboardMessages);
  return { title: dashboardCopy.nav.leads };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

/** URL → validated filters (anything unknown is ignored). */
function parseFilters(q: Record<string, string | string[] | undefined>): LeadFilters {
  const status = one(q.status);
  const vehicle = one(q.vehicle);
  const from = one(q.from);
  const to = one(q.to);
  return {
    ...((LEAD_STATUSES as readonly string[]).includes(status ?? '')
      ? { status: status as LeadStatus }
      : {}),
    ...((VEHICLE_IDS as readonly string[]).includes(vehicle ?? '')
      ? { vehicle: vehicle as VehicleId }
      : {}),
    ...(from && DAY.test(from) ? { from } : {}),
    ...(to && DAY.test(to) ? { to } : {}),
  };
}

export default async function LeadsPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const dashboardCopy = await getMessages(dashboardMessages);
  const { tenant } = await requireTenant();
  const q = await searchParams;
  const filters = parseFilters(q);
  const { rows, nextCursor } = await listLeads(tenant.tenantId, filters, one(q.cursor));
  const filtered = Object.keys(filters).length > 0;
  const copy = dashboardCopy;
  const { vehicleNames } = await getMessages(configuratorMessages);
  const nextHref = nextCursor
    ? `/dashboard/leads?${new URLSearchParams({ ...(filters as Record<string, string>), cursor: nextCursor }).toString()}`
    : null;

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">{copy.nav.leads}</h1>

      {/* Server-rendered filters: a plain GET form, so the URL is shareable and needs no JS. */}
      <form className="flex flex-wrap items-end gap-3" aria-label={copy.filters.apply}>
        <label className="grid gap-1.5 text-sm">
          {copy.filters.status}
          <select
            name="status"
            defaultValue={filters.status ?? ''}
            className="h-9 rounded-md border border-input bg-transparent px-3"
          >
            <option value="">{copy.filters.any}</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {copy.status[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm">
          {copy.filters.vehicle}
          <select
            name="vehicle"
            defaultValue={filters.vehicle ?? ''}
            className="h-9 rounded-md border border-input bg-transparent px-3"
          >
            <option value="">{copy.filters.any}</option>
            {VEHICLE_IDS.map((v) => (
              <option key={v} value={v}>
                {vehicleNames[v] ?? VEHICLES[v].label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm">
          {copy.filters.from}
          <input
            type="date"
            name="from"
            defaultValue={filters.from}
            className="h-9 rounded-md border border-input bg-transparent px-3"
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          {copy.filters.to}
          <input
            type="date"
            name="to"
            defaultValue={filters.to}
            className="h-9 rounded-md border border-input bg-transparent px-3"
          />
        </label>
        <Button type="submit">{copy.filters.apply}</Button>
        {filtered && (
          <Link href="/dashboard/leads" className="text-sm underline underline-offset-4">
            {copy.clearFilters}
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border p-8 text-center" data-testid="leads-empty">
          <p className="font-medium">{filtered ? copy.noMatchTitle : copy.noLeadsTitle}</p>
          {!filtered && <p className="mt-1 text-sm text-muted-foreground">{copy.noLeadsBody}</p>}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-start text-sm" data-testid="leads-table">
            <thead className="border-b bg-muted/50">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  {copy.columns.date}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {copy.columns.customer}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {copy.columns.city}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {copy.columns.vehicle}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {copy.columns.status}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => (
                <tr key={lead.id} className="border-b last:border-0">
                  <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                    {formatDateTime(locale, lead.createdAt)}
                  </td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/dashboard/leads/${lead.id}`}
                      className="font-medium hover:underline"
                    >
                      {lead.customer.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{lead.customer.city ?? '—'}</td>
                  <td className="px-4 py-2">
                    {lead.vehicle
                      ? (vehicleNames[lead.vehicle] ?? VEHICLES[lead.vehicle].label)
                      : '—'}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={lead.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextHref && (
        <Link href={nextHref} className="w-fit text-sm underline underline-offset-4">
          {copy.loadMore}
        </Link>
      )}
    </div>
  );
}
