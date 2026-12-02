import { intlLocale, type Locale } from './locales';

/**
 * Numbers, dates and plurals per locale (docs/ENGINEERING.md §5). Arabic uses Western digits.
 * No `toFixed` or string-built units in UI code: use these.
 */
export const formatNumber = (locale: Locale, value: number, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(intlLocale(locale), options).format(value);

/** `35` → "35%" / "35٪" (whole percent; VLT values are whole numbers). */
export const formatPercent = (locale: Locale, value: number) =>
  new Intl.NumberFormat(intlLocale(locale), { style: 'percent', maximumFractionDigits: 0 }).format(
    value / 100,
  );

export const formatDateTime = (
  locale: Locale,
  date: Date,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  },
) => new Intl.DateTimeFormat(intlLocale(locale), options).format(date);

export const formatDate = (locale: Locale, date: Date) =>
  new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeZone: 'UTC' }).format(
    date,
  );

/**
 * Plural category for `n` (Arabic has six: zero, one, two, few, many, other). Messages pick their
 * form: `plural(locale, n, { one: '…', other: '…' })`; `other` is required.
 */
export function plural<T>(
  locale: Locale,
  n: number,
  forms: Partial<Record<Intl.LDMLPluralRule, T>> & { other: T },
): T {
  const category = new Intl.PluralRules(intlLocale(locale)).select(n);
  return forms[category] ?? forms.other;
}
