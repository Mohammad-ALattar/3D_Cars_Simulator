import { type Locale } from '@/i18n/locales';

import { ar } from './ar';
import { en, type InviteMessages } from './en';

export const inviteMessages: Readonly<Record<Locale, InviteMessages>> = { en, ar };
export type { InviteMessages };
