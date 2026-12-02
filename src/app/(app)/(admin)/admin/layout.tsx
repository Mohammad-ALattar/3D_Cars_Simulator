import type { Metadata } from 'next';
import Link from 'next/link';

import { SignOutButton } from '@/components/sign-out-button';
import { adminCopy } from '@/content/admin-copy';
import { requireSuperAdmin } from '@/lib/guards';

export const metadata: Metadata = { title: adminCopy.title, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSuperAdmin();

  return (
    <div className="min-h-dvh">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <nav aria-label="Admin" className="flex items-center gap-4 text-sm">
            <Link href="/admin" className="font-semibold">
              {adminCopy.title}
            </Link>
            <Link href="/admin/tenants" className="text-muted-foreground hover:text-foreground">
              {adminCopy.tenants}
            </Link>
            <Link
              href="/admin/platform-leads"
              className="text-muted-foreground hover:text-foreground"
            >
              {adminCopy.platformLeads}
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {session.user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
