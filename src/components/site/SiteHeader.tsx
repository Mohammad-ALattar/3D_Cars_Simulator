import { Menu } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';

import { LOCALE_NAMES, LOCALES, localeHref, localizeHref, type Locale } from '@/i18n/locales';
import { commonMessages } from '@/i18n/messages/common';
import { getLocale, getMessages, getPublicPath } from '@/i18n/server';
import { cn } from '@/lib/utils';

export interface NavLink {
  href: string;
  label: string;
}

/**
 * Header for the public surfaces (platform and tenant sites). Server component: the mobile menu
 * is a native <details>, so it works without JavaScript and is keyboard accessible.
 * `overlay` floats it over a full-bleed hero. Links are app paths (`/services`) and get the
 * request's locale here. The language switcher links to this page in each other enabled locale
 * (plain links: a new locale is a new document, with its own lang and dir).
 */
export async function SiteHeader({
  brand,
  brandHref = '/',
  links,
  cta,
  overlay = false,
  locales = LOCALES,
}: {
  /** Wordmark or logo. */
  brand: ReactNode;
  brandHref?: string;
  links: NavLink[];
  cta?: NavLink;
  overlay?: boolean;
  /** Locales this site offers; the switcher is hidden when there is only one. */
  locales?: readonly Locale[];
}) {
  const commonCopy = await getMessages(commonMessages);
  const locale = await getLocale();
  const publicPath = await getPublicPath();
  const href = (h: string) => localizeHref(locale, h);
  const others = locales.filter((l) => l !== locale);
  return (
    <header
      className={cn(
        'z-30 text-studio-text',
        overlay ? 'absolute inset-x-0 top-0' : 'border-b border-studio-line bg-studio',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4 sm:px-12 lg:max-w-none">
        {/* Phones: a long brand wraps to two lines instead of being cut off. */}
        <Link
          href={href(brandHref)}
          className="line-clamp-2 min-w-0 font-display text-sm leading-tight tracking-wide sm:line-clamp-none sm:truncate sm:text-lg sm:whitespace-nowrap"
        >
          {brand}
        </Link>
        {links.length > 0 && (
          <nav aria-label={commonCopy.mainNav} className="hidden md:block">
            <ul className="flex gap-8 text-sm text-studio-text/80">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={href(l.href)} className="hover:text-studio-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {others.length > 0 && (
            // With a menu, phones get the language links inside it: the brand needs the room.
            <nav
              aria-label={commonCopy.language}
              className={links.length > 0 ? 'hidden sm:block' : undefined}
            >
              {others.map((l) => (
                <a
                  key={l}
                  href={localeHref(l, publicPath)}
                  hrefLang={l}
                  lang={l}
                  className="rounded-full px-3 py-2 text-xs text-studio-text/80 hover:text-studio-text sm:text-sm"
                  data-testid="locale-switch"
                >
                  {LOCALE_NAMES[l]}
                </a>
              ))}
            </nav>
          )}
          {cta && (
            <Link
              href={href(cta.href)}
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
                className="absolute end-0 mt-2 w-56 rounded-xl border border-studio-line bg-studio-surface-2 p-2 shadow-xl"
              >
                <ul className="grid">
                  {links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={href(l.href)}
                        className="block rounded-lg px-3 py-2.5 text-sm hover:bg-studio-surface"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {others.length > 0 && (
                  <ul className="mt-1 grid border-t border-studio-line pt-1 sm:hidden">
                    {others.map((l) => (
                      <li key={l}>
                        <a
                          href={localeHref(l, publicPath)}
                          hrefLang={l}
                          lang={l}
                          className="block rounded-lg px-3 py-2.5 text-sm hover:bg-studio-surface"
                          data-testid="locale-switch-menu"
                        >
                          {LOCALE_NAMES[l]}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </nav>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
