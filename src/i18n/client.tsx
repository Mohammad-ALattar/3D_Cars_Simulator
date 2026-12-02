'use client';

import '@/lib/zod-jitless';

import { createContext, useContext, type ReactNode } from 'react';

import { DEFAULT_LOCALE, type Locale } from './locales';

/**
 * The locale for client components, provided once by the root layout. Client components read their
 * own message area with `useMessages(area)`: an area module holds both locales (functions can't
 * cross from server to client, so messages are imported, not passed as props). Keep client areas
 * small; server components use `getMessages` and ship nothing.
 */
const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

export function useMessages<T>(area: Readonly<Record<Locale, T>>): T {
  return area[useLocale()];
}
