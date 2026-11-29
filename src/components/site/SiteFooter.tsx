import Link from 'next/link';
import { type ReactNode } from 'react';

import { commonCopy } from '@/content/copy';

import { type NavLink } from './SiteHeader';

export function SiteFooter({
  brand,
  links,
  note,
}: {
  brand: ReactNode;
  links: NavLink[];
  /** Small print, e.g. "Powered by …" on tenant sites. */
  note?: ReactNode;
}) {
  return (
    <footer className="border-t border-studio-line bg-studio px-6 py-12 text-sm text-studio-muted sm:px-12">
      <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-[1fr_auto] md:items-center">
        <span className="font-display text-studio-text">{brand}</span>
        {links.length > 0 && (
          <nav aria-label={commonCopy.footerNav}>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-studio-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {note && <p className="text-xs md:col-span-2">{note}</p>}
      </div>
    </footer>
  );
}
