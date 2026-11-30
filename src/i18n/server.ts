import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';

import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_HEADER,
  PUBLIC_PATH_HEADER,
  type Locale,
} from './locales';

/** The request's locale, as decided by the proxy (src/proxy.ts). */
export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await headers()).get(LOCALE_HEADER);
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

/** Public path of this request without its locale (`/services?x=1`), set by the proxy. */
export const getPublicPath = cache(async (): Promise<string> => {
  return (await headers()).get(PUBLIC_PATH_HEADER) ?? '/';
});

/** One message area in the request's locale: `const copy = await getMessages(siteMessages)`. */
export async function getMessages<T>(area: Readonly<Record<Locale, T>>): Promise<T> {
  return area[await getLocale()];
}
