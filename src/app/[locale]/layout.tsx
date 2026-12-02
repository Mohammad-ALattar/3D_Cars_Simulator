import type { Metadata } from 'next';

import '../globals.css';
import { fontVariables } from '../fonts';
import { LocaleProvider } from '@/i18n/client';
import { dirOf, isLocale } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { cn } from '@/lib/utils';

// eslint-disable-next-line no-restricted-syntax -- non-secret display name, with a fallback
const PLATFORM_NAME = process.env.PLATFORM_NAME ?? 'Configurator';

export const metadata: Metadata = {
  title: { default: PLATFORM_NAME, template: `%s · ${PLATFORM_NAME}` },
};

/**
 * Root layout of the public pages: one per locale (`/en/…`, `/ar/…`, set by src/proxy.ts), with
 * lang and dir. The app pages (dashboard, admin, sign-in, invitations) have their own root layout,
 * app/(app)/layout.tsx: no locale in their URLs.
 */
export default async function RootLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale: fromUrl } = await params;
  // Next renders routing-level 404s through this layout without params: use the request's locale.
  const locale = isLocale(fromUrl) ? fromUrl : await getLocale();
  return (
    <html lang={locale} dir={dirOf(locale)} className={cn('font-sans', fontVariables)}>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
