import type { Metadata } from 'next';

import '../globals.css';
import { fontVariables } from '../fonts';
import { LocaleProvider } from '@/i18n/client';
import { dirOf } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { cn } from '@/lib/utils';

// eslint-disable-next-line no-restricted-syntax -- non-secret display name, with a fallback
const PLATFORM_NAME = process.env.PLATFORM_NAME ?? 'Configurator';

export const metadata: Metadata = {
  title: { default: PLATFORM_NAME, template: `%s · ${PLATFORM_NAME}` },
  robots: { index: false, follow: false },
};

/**
 * Root layout of the app pages: dashboard, admin, sign-in, invitations. They have no locale in the
 * URL (so server-action redirects such as `/dashboard` resolve inside the app); the proxy sends
 * their locale in a header (English for now; per user from Phase 4 step 7, admin always English).
 */
export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={dirOf(locale)} className={cn('font-sans', fontVariables)}>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
