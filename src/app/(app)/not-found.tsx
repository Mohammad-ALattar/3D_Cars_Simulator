import Link from 'next/link';
import { localizeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';

import { commonMessages } from '@/i18n/messages/common';
import { getMessages } from '@/i18n/server';

export default async function NotFound() {
  const locale = await getLocale();
  const commonCopy = await getMessages(commonMessages);
  return (
    <main
      id="main"
      className="studio platform-theme flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <p className="font-display text-sm text-primary-text">404</p>
      <h1 className="font-display text-3xl">{commonCopy.notFoundTitle}</h1>
      <p className="text-muted-foreground">{commonCopy.notFoundBody}</p>
      <Link
        href={localizeHref(locale, '/')}
        className="mt-3 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
      >
        {commonCopy.backHome}
      </Link>
    </main>
  );
}
