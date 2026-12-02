import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type ConfiguratorMessages } from './en';

export const configuratorMessages: Readonly<Record<Locale, ConfiguratorMessages>> = { en, ar };
export type { ConfiguratorMessages };
