import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type EmailMessages } from './en';

export const emailMessages: Readonly<Record<Locale, EmailMessages>> = { en, ar };
export type { EmailMessages };
