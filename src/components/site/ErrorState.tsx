'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { localizeHref } from '@/i18n/locales';
import { useLocale } from '@/i18n/client';

import { commonMessages } from '@/i18n/messages/common';
import { useMessages } from '@/i18n/client';
import { cn } from '@/lib/utils';

/** Body of every error.tsx: message, retry, link home. `studio` = dark public surfaces. */
export function ErrorState({
  error,
  reset,
  tone,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  tone: 'studio' | 'light';
}) {
  const locale = useLocale();
  const commonCopy = useMessages(commonMessages);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className={cn(
        'flex min-h-[60dvh] flex-col items-center justify-center gap-4 p-6 text-center',
        tone === 'studio' && 'studio',
      )}
      data-testid="error-state"
    >
      <h1 className="font-display text-2xl">{commonCopy.errorTitle}</h1>
      <p className="max-w-md text-muted-foreground">{commonCopy.errorBody}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
        >
          {commonCopy.retry}
        </button>
        <Link
          href={localizeHref(locale, '/')}
          className="rounded-full border border-border px-5 py-2.5 text-sm font-medium"
        >
          {commonCopy.backHome}
        </Link>
      </div>
    </main>
  );
}
