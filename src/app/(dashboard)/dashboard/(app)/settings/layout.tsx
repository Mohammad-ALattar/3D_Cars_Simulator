import Link from 'next/link';

import { dashboardCopy, settingsCopy } from '@/content/copy';

const LINKS = [
  { href: '/dashboard/settings/branding', label: settingsCopy.nav.branding },
  { href: '/dashboard/settings/catalog', label: settingsCopy.nav.catalog },
  { href: '/dashboard/settings/gallery', label: settingsCopy.nav.gallery },
] as const;

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-6">
      <nav aria-label={dashboardCopy.nav.settings} className="flex gap-4 border-b pb-3 text-sm">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">
            {l.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
