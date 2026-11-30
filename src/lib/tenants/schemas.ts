import { z } from 'zod';

import { tenantSlugSchema } from '@/config/tenant';
import { LOCALES } from '@/i18n/locales';

/** Shared by the admin form (client) and the server action. */
export const createTenantSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100),
  slug: tenantSlugSchema,
  notificationEmail: z.email('Enter a valid email').trim().toLowerCase(),
  /** The shop's default site language; both languages are offered (Settings → Branding). */
  defaultLocale: z.enum(LOCALES).default('en'),
});
export type CreateTenantInput = z.input<typeof createTenantSchema>;

export const inviteOwnerSchema = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
});
export type InviteOwnerInput = z.infer<typeof inviteOwnerSchema>;
