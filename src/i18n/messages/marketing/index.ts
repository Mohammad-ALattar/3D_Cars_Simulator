import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type MarketingMessages } from './en';

export const marketingMessages: Readonly<Record<Locale, MarketingMessages>> = { en, ar };
export type { MarketingMessages };
