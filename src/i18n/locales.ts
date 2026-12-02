/**
 * Locales (PLAN D6): Arabic and English, full RTL. The locale is always in public URLs
 * (`/en/…`, `/ar/…`); the proxy decides it (src/lib/tenancy/routing.ts) and forwards it as
 * LOCALE_HEADER. Arabic uses Western digits (`ar-u-nu-latn`).
 */
export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** The visitor's last explicit choice (set by the proxy when a URL names a locale). */
export const LOCALE_COOKIE = 'locale';
/** The app pages' language (dashboard, sign-in): the user's choice, written at sign-in. */
export const APP_LOCALE_COOKIE = 'app_locale';
/** Set by the proxy only (client-sent values are dropped). */
export const LOCALE_HEADER = 'x-locale';
/** The request's public path without its locale (language switcher links). Proxy only. */
export const PUBLIC_PATH_HEADER = 'x-public-path';

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

export const dirOf = (locale: Locale): 'ltr' | 'rtl' => (locale === 'ar' ? 'rtl' : 'ltr');

/** BCP 47 tag for Intl: Arabic with Western digits (0-9). */
export const intlLocale = (locale: Locale) => (locale === 'ar' ? 'ar-u-nu-latn' : 'en');

/** Open Graph locale tags (`og:locale`). */
export const OG_LOCALE: Record<Locale, string> = { en: 'en_US', ar: 'ar_AR' };

/** Each locale's name in its own language (switcher). */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', ar: 'العربية' };

/** `/{locale}{path}` for a public page; `path` is an app path such as `/configure` or `/`. */
export function localeHref(locale: Locale, path: string): string {
  if (!path.startsWith('/')) throw new Error(`localeHref expects an absolute path, got "${path}"`);
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/** App pages that live without a locale prefix (src/lib/tenancy/routing.ts). */
const APP_PATH = /^\/(dashboard|admin|login|invite)(\/|$|\?)/;

/**
 * A link for a public page in `locale`: `/services` → `/ar/services`. Leaves alone what must not
 * be prefixed: app pages, anchors, absolute and protocol URLs, and already-prefixed paths.
 */
export function localizeHref(locale: Locale, href: string): string {
  if (!href.startsWith('/') || href.startsWith('//') || APP_PATH.test(href)) return href;
  if (stripLocale(href).locale) return href;
  return localeHref(locale, href);
}

/** The path without a leading locale segment (`/ar/services?x` → `/services?x`). */
export function stripLocale(path: string): { locale: Locale | null; path: string } {
  const match = /^\/([a-z]{2})(?=\/|$|\?)/.exec(path);
  if (match && isLocale(match[1])) {
    return { locale: match[1], path: path.slice(3) || '/' };
  }
  return { locale: null, path };
}
