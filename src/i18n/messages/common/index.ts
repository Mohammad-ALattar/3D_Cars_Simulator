import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type CommonMessages } from './en';

export const commonMessages: Readonly<Record<Locale, CommonMessages>> = { en, ar };
export type { CommonMessages };
