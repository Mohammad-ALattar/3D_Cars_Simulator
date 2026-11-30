import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type DashboardMessages } from './en';

export const dashboardMessages: Readonly<Record<Locale, DashboardMessages>> = { en, ar };
export type { DashboardMessages };
