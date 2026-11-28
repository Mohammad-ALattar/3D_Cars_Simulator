import { z } from 'zod';

import { tenantSlugSchema } from '@/config/tenant';

/** Shared by the admin form (client) and the server action. */
export const createTenantSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100),
  slug: tenantSlugSchema,
  notificationEmail: z.email('Enter a valid email').trim().toLowerCase(),
});
export type CreateTenantInput = z.infer<typeof createTenantSchema>;

export const inviteOwnerSchema = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
});
export type InviteOwnerInput = z.infer<typeof inviteOwnerSchema>;
