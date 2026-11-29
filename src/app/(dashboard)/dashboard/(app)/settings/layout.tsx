import Link from 'next/link';

import { dashboardCopy, settingsCopy } from '@/content/copy';
import { requireTenant } from '@/lib/guards';
import { can, type DashboardArea } from '@/lib/permissions';

const LINKS: { area: DashboardArea; href: string; label: string }[] = [
  { area: 'branding', href: '/dashboard/settings/branding', label: settingsCopy.nav.branding },
  { area: 'catalog', href: '/dashboard/settings/catalog', label: settingsCopy.nav.catalog },
  { area: 'gallery', href: '/dashboard/settings/gallery', label: settingsCopy.nav.gallery },
];

/** Settings tabs the member's role may use (owners: all; staff: gallery). */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { tenant } = await requireTenant();
  return (
    <div className="grid gap-6">
      <nav aria-label={dashboardCopy.nav.settings} className="flex gap-4 border-b pb-3 text-sm">
        {LINKS.filter((l) => can(tenant.role, l.area)).map((l) => (
          <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">
            {l.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
