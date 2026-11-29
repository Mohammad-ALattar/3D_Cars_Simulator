import { Menu } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';

import { commonCopy } from '@/content/copy';
import { cn } from '@/lib/utils';

export interface NavLink {
  href: string;
  label: string;
}

/**
 * Header for the public surfaces (platform and tenant sites). Server component: the mobile menu
 * is a native <details>, so it works without JavaScript and is keyboard accessible.
 * `overlay` floats it over a full-bleed hero.
 */
export function SiteHeader({
  brand,
  brandHref = '/',
  links,
  cta,
  overlay = false,
}: {
  /** Wordmark or logo. */
  brand: ReactNode;
  brandHref?: string;
  links: NavLink[];
  cta?: NavLink;
  overlay?: boolean;
}) {
  return (
    <header
      className={cn(
        'z-30 text-studio-text',
        overlay ? 'absolute inset-x-0 top-0' : 'border-b border-studio-line bg-studio',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4 sm:px-12 lg:max-w-none">
        <Link
          href={brandHref}
          className="min-w-0 truncate font-display text-base tracking-wide whitespace-nowrap sm:text-lg"
        >
          {brand}
        </Link>
        {links.length > 0 && (
          <nav aria-label={commonCopy.mainNav} className="hidden md:block">
            <ul className="flex gap-8 text-sm text-studio-text/80">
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
        <div className="flex shrink-0 items-center gap-2">
          {cta && (
            <Link
              href={cta.href}
              className="rounded-full bg-primary px-3 py-2 text-xs font-medium whitespace-nowrap text-primary-foreground sm:px-4 sm:text-sm"
            >
              {cta.label}
            </Link>
          )}
          {links.length > 0 && (
            <details className="group relative md:hidden">
              <summary
                className="grid size-10 cursor-pointer list-none place-items-center rounded-full border border-studio-line [&::-webkit-details-marker]:hidden"
                aria-label={commonCopy.menu}
              >
                <Menu aria-hidden className="size-5" />
              </summary>
              <nav
                aria-label={commonCopy.mainNav}
                className="absolute right-0 mt-2 w-56 rounded-xl border border-studio-line bg-studio-surface-2 p-2 shadow-xl"
              >
                <ul className="grid">
                  {links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="block rounded-lg px-3 py-2.5 text-sm hover:bg-studio-surface"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
