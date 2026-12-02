'use client';

import { useId, useTransition } from 'react';

import { useLocale, useMessages } from '@/i18n/client';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/locales';
import { commonMessages } from '@/i18n/messages/common';
import { setAppLocaleAction } from '@/lib/app-locale/actions';

/** The dashboard's language, per user. A new language reloads the page (new lang and dir). */
export function LanguagePicker() {
  const id = useId();
  const locale = useLocale();
  const copy = useMessages(commonMessages);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="sr-only">
        {copy.language}
      </label>
      <select
        id={id}
        value={locale}
        disabled={pending}
        data-testid="dashboard-language"
        onChange={(e) => {
          const next = e.target.value as Locale;
          startTransition(async () => {
            const result = await setAppLocaleAction(next);
            if (result.ok) window.location.reload();
          });
        }}
        className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </div>
  );
}
