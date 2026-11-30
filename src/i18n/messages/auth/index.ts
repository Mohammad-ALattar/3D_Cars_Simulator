import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type AuthMessages } from './en';

export const authMessages: Readonly<Record<Locale, AuthMessages>> = { en, ar };
export type { AuthMessages };
