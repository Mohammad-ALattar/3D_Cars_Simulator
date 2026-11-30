'use client';

import './globals.css';

import { commonMessages } from '@/i18n/messages/common';
import { useMessages } from '@/i18n/client';

/** Last resort (the root layout itself failed): no fonts, plain studio styling. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const commonCopy = useMessages(commonMessages);
  return (
    <html lang="en">
      <body className="studio platform-theme">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-2xl font-semibold">{commonCopy.errorTitle}</h1>
          <p className="text-muted-foreground">{commonCopy.errorBody}</p>
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
          >
            {commonCopy.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
