import { desc, eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { adminCopy, dashboardCopy } from '@/content/admin-copy';
import { db } from '@/db';
import { invitations, memberships, tenants, user } from '@/db/schema';
import { requireSuperAdmin } from '@/lib/guards';
import { invitationState } from '@/lib/invitations/token';
import { leadCounts } from '@/lib/leads/dashboard';
import { tenantSiteUrl } from '@/lib/urls';

import { InvitationRowActions } from './invitation-row-actions';
import { InviteOwnerForm } from './invite-owner-form';
import { TenantStatusControl } from './status-control';

export const metadata: Metadata = { title: adminCopy.tenants };

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
  if (!tenant) notFound();

  const [members, invites, counts] = await Promise.all([
    db
      .select({ userId: user.id, name: user.name, email: user.email, role: memberships.role })
      .from(memberships)
      .innerJoin(user, eq(user.id, memberships.userId))
      .where(eq(memberships.tenantId, id)),
    db
      .select()
      .from(invitations)
      .where(eq(invitations.tenantId, id))
      .orderBy(desc(invitations.createdAt)),
    leadCounts(id),
  ]);
  const now = new Date();
  const siteUrl = tenantSiteUrl(tenant.slug);

  return (
    <div className="grid gap-6">
      <div>
        <Link href="/admin/tenants" className="text-sm text-muted-foreground hover:underline">
          ← {adminCopy.backToTenants}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{tenant.name}</h1>
        <p className="text-sm text-muted-foreground">
          {adminCopy.site}:{' '}
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            {siteUrl}
          </a>{' '}
          · {tenant.status}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{adminCopy.status}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TenantStatusControl tenantId={tenant.id} name={tenant.name} status={tenant.status} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{adminCopy.branding}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl
              className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm"
              data-testid="tenant-branding"
            >
              <dt className="text-muted-foreground">{adminCopy.accent}</dt>
              <dd className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-4 rounded border"
                  style={{ backgroundColor: tenant.brand.accent }}
                />
                <code>{tenant.brand.accent}</code>
              </dd>
              <dt className="text-muted-foreground">{adminCopy.radius}</dt>
              <dd>{tenant.brand.radius} rem</dd>
              <dt className="text-muted-foreground">{adminCopy.logo}</dt>
              <dd>
                {tenant.brand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- tenant logo (R2)
                  <img
                    src={tenant.brand.logoUrl}
                    alt={tenant.name}
                    className="h-8 w-auto rounded bg-neutral-900 p-1"
                  />
                ) : (
                  <span className="text-muted-foreground">{adminCopy.noLogo}</span>
                )}
              </dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{adminCopy.leads}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm" data-testid="tenant-lead-counts">
            <p>
              {dashboardCopy.counts.new}: <strong>{counts.new}</strong>
            </p>
            <p>
              {dashboardCopy.counts.thisWeek}: <strong>{counts.thisWeek}</strong>
            </p>
            <p>
              {dashboardCopy.counts.total}: <strong>{counts.total}</strong>
            </p>
            <p className="text-xs text-muted-foreground">{adminCopy.leadCountsNote}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{adminCopy.inviteOwner}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InviteOwnerForm tenantId={tenant.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{adminCopy.invitations}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground">{adminCopy.noInvitations}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pe-4 font-medium">
                      {adminCopy.colEmail}
                    </th>
                    <th scope="col" className="py-2 pe-4 font-medium">
                      {adminCopy.colRole}
                    </th>
                    <th scope="col" className="py-2 pe-4 font-medium">
                      {adminCopy.colState}
                    </th>
                    <th scope="col" className="py-2 pe-4 font-medium">
                      {adminCopy.colExpires}
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invites.map((inv) => {
                    const state = invitationState(inv, now);
                    return (
                      <tr key={inv.id} className="border-t" data-testid="invitation-row">
                        <td className="py-2 pe-4">{inv.email}</td>
                        <td className="py-2 pe-4">{inv.role}</td>
                        <td className="py-2 pe-4" data-testid="invitation-state">
                          {state}
                        </td>
                        <td className="py-2 pe-4">{dateFormat.format(inv.expiresAt)}</td>
                        <td className="py-2">
                          {state !== 'accepted' && (
                            <InvitationRowActions
                              invitationId={inv.id}
                              canRevoke={state === 'pending'}
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{adminCopy.members}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground">{adminCopy.noMembers}</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {members.map((m) => (
                <li key={m.userId}>
                  <span className="font-medium">{m.name}</span>{' '}
                  <span className="text-muted-foreground">
                    {m.email} · {m.role}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
