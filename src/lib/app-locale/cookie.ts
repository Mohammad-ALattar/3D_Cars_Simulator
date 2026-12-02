import 'server-only';

import { cookies } from 'next/headers';

import { env } from '@/env';
import { APP_LOCALE_COOKIE, type Locale } from '@/i18n/locales';

/** The app pages' language for this browser (read by the proxy, src/lib/tenancy/routing.ts). */
export async function setAppLocaleCookie(locale: Locale) {
  (await cookies()).set(APP_LOCALE_COOKIE, locale, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}
