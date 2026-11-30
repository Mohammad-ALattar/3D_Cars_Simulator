import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type SettingsMessages } from './en';

export const settingsMessages: Readonly<Record<Locale, SettingsMessages>> = { en, ar };
export type { SettingsMessages };
