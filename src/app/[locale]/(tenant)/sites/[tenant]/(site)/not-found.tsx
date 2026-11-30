import Link from 'next/link';
import { localizeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';

import { commonMessages } from '@/i18n/messages/common';
import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';

/** Inside the tenant layout, so the shop's header, footer and colours stay. */
export default async function TenantNotFound() {
  const locale = await getLocale();
  const commonCopy = await getMessages(commonMessages);
  const siteCopy = await getMessages(siteMessages);
  return (
    <main
      id="main"
      className="studio flex min-h-[60dvh] flex-col items-center justify-center gap-3 p-6 text-center"
      data-testid="tenant-not-found"
    >
      <p className="font-display text-sm text-primary-text">404</p>
      <h1 className="font-display text-3xl">{commonCopy.notFoundTitle}</h1>
      <p className="text-muted-foreground">{commonCopy.notFoundBody}</p>
      <div className="mt-3 flex gap-3">
        <Link
          href={localizeHref(locale, '/configure')}
          className="rounded-[var(--radius)] bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
        >
          {siteCopy.designYours}
        </Link>
        <Link
          href={localizeHref(locale, '/')}
          className="rounded-[var(--radius)] border border-border px-5 py-2.5 text-sm"
        >
          {commonCopy.backHome}
        </Link>
      </div>
    </main>
  );
}
