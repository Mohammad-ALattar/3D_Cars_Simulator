import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type SiteMessages } from './en';

export const siteMessages: Readonly<Record<Locale, SiteMessages>> = { en, ar };
export type { SiteMessages };
