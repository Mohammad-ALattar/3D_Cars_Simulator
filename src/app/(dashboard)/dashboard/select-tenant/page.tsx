import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { SignOutButton } from '@/components/sign-out-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardCopy } from '@/content/copy';
import { isSuperAdmin, requireUser } from '@/lib/guards';
import { listMembershipsForUser } from '@/lib/tenancy/queries';

import { selectTenantAction } from './actions';

export const metadata: Metadata = { title: dashboardCopy.selectTitle };

export default async function SelectTenantPage() {
  const session = await requireUser();
  if (isSuperAdmin(session)) redirect('/admin');

  const memberships = await listMembershipsForUser(session.user.id);
  const empty = memberships.length === 0;

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1>{empty ? dashboardCopy.noMembershipsTitle : dashboardCopy.selectTitle}</h1>
          </CardTitle>
          <CardDescription>
            {empty ? dashboardCopy.noMembershipsBody : dashboardCopy.selectBody}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {memberships.length > 0 && (
            <ul className="grid gap-2">
              {memberships.map((m) => (
                <li key={m.tenantId}>
                  <form
                    action={selectTenantAction}
                    className="flex items-center justify-between gap-3 rounded-md border p-3"
                  >
                    <input type="hidden" name="tenantId" value={m.tenantId} />
                    <span>
                      <span className="font-medium">{m.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{m.role}</span>
                    </span>
                    <Button type="submit" size="sm" aria-label={`${dashboardCopy.open} ${m.name}`}>
                      {dashboardCopy.open}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <SignOutButton />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
