import type { Metadata } from 'next';
import Link from 'next/link';

import { SignOutButton } from '@/components/sign-out-button';
import { LanguagePicker } from '@/features/dashboard/chrome/LanguagePicker';
import { dashboardMessages } from '@/i18n/messages/dashboard';
import { getMessages } from '@/i18n/server';
import { requireTenant } from '@/lib/guards';
import { listMembershipsForUser } from '@/lib/tenancy/queries';

export async function generateMetadata(): Promise<Metadata> {
  const dashboardCopy = await getMessages(dashboardMessages);
  return { title: dashboardCopy.title };
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const dashboardCopy = await getMessages(dashboardMessages);
  const { session, tenant } = await requireTenant();
  const memberships = await listMembershipsForUser(session.user.id);

  return (
    <div className="min-h-dvh">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/dashboard" className="font-semibold">
              {tenant.name}
            </Link>
            <nav aria-label={dashboardCopy.title} className="flex gap-4 text-sm">
              <Link href="/dashboard" className="text-muted-foreground hover:text-foreground">
                {dashboardCopy.nav.overview}
              </Link>
              <Link href="/dashboard/leads" className="text-muted-foreground hover:text-foreground">
                {dashboardCopy.nav.leads}
              </Link>
              <Link
                href="/dashboard/settings"
                className="text-muted-foreground hover:text-foreground"
              >
                {dashboardCopy.nav.settings}
              </Link>
            </nav>
            {memberships.length > 1 && (
              <Link
                href="/dashboard/select-tenant"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                {dashboardCopy.switchTenant}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-3">
            <LanguagePicker />
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {session.user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      {tenant.status === 'suspended' && (
        <div
          role="status"
          className="bg-destructive/10 px-4 py-2 text-center text-sm text-destructive"
        >
          {dashboardCopy.suspendedBanner}
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
