import { commonMessages } from '@/i18n/messages/common';
import { getMessages } from '@/i18n/server';

/** First focusable element on public pages: jumps past the header to #main. */
export async function SkipLink() {
  const commonCopy = await getMessages(commonMessages);
  return (
    <a
      href="#main"
      className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
    >
      {commonCopy.skipToContent}
    </a>
  );
}
