import { formatDateTime as formatInLocale } from '@/i18n/format';
import { type Locale } from '@/i18n/locales';

/** Dashboard dates: the shop's local time is unknown, so dates are shown in UTC, labelled. */
export const formatDateTime = (locale: Locale, d: Date) => `${formatInLocale(locale, d)} UTC`;
