import Link from 'next/link';

import { dashboardMessages } from '@/i18n/messages/dashboard';
import { settingsMessages } from '@/i18n/messages/settings';
import { getMessages } from '@/i18n/server';
import { requireTenant } from '@/lib/guards';
import { can, type DashboardArea } from '@/lib/permissions';

const LINKS: { area: DashboardArea & ('branding' | 'catalog' | 'gallery'); href: string }[] = [
  { area: 'branding', href: '/dashboard/settings/branding' },
  { area: 'catalog', href: '/dashboard/settings/catalog' },
  { area: 'gallery', href: '/dashboard/settings/gallery' },
];

/** Settings tabs the member's role may use (owners: all; staff: gallery). */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const dashboardCopy = await getMessages(dashboardMessages);
  const settingsCopy = await getMessages(settingsMessages);
  const { tenant } = await requireTenant();
  return (
    <div className="grid gap-6">
      <nav aria-label={dashboardCopy.nav.settings} className="flex gap-4 border-b pb-3 text-sm">
        {LINKS.filter((l) => can(tenant.role, l.area)).map((l) => (
          <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">
            {settingsCopy.nav[l.area]}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
