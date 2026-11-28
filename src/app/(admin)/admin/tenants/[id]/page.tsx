import { desc, eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { adminCopy } from '@/content/copy';
import { db } from '@/db';
import { invitations, memberships, tenants, user } from '@/db/schema';
import { requireSuperAdmin } from '@/lib/guards';
import { invitationState } from '@/lib/invitations/token';
import { tenantSiteUrl } from '@/lib/urls';

import { InvitationRowActions } from './invitation-row-actions';
import { InviteOwnerForm } from './invite-owner-form';

export const metadata: Metadata = { title: adminCopy.tenants };

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
  if (!tenant) notFound();

  const [members, invites] = await Promise.all([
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
              <table className="w-full text-left text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {adminCopy.colEmail}
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {adminCopy.colRole}
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {adminCopy.colState}
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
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
                        <td className="py-2 pr-4">{inv.email}</td>
                        <td className="py-2 pr-4">{inv.role}</td>
                        <td className="py-2 pr-4" data-testid="invitation-state">
                          {state}
                        </td>
                        <td className="py-2 pr-4">{dateFormat.format(inv.expiresAt)}</td>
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
