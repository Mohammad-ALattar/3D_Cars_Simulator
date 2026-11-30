import 'server-only';

import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { hexColorSchema } from '@/config/domain';
import { brandSchema, contactSchema } from '@/config/tenant';
import { LOCALES } from '@/i18n/locales';
import { db } from '@/db';
import { tenants } from '@/db/schema';

/** What Settings → Branding edits (the logo has its own upload flow). */
export const brandingInputSchema = z
  .object({
    accent: hexColorSchema,
    radius: brandSchema.shape.radius,
    contact: contactSchema,
    /** Site languages (PLAN D6): the default must be one of the offered locales. */
    defaultLocale: z.enum(LOCALES),
    enabledLocales: z.array(z.enum(LOCALES)).min(1).max(LOCALES.length),
  })
  .refine((v) => v.enabledLocales.includes(v.defaultLocale), {
    path: ['defaultLocale'],
    message: 'default_not_enabled',
  });
export type BrandingInput = z.infer<typeof brandingInputSchema>;

/** Updates accent, radius, contact and site languages; logo and primary are kept. */
export async function updateBranding(tenantId: string, input: BrandingInput) {
  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .select({ brand: tenants.brand })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .for('update');
    if (!tenant) return { ok: false as const };
    const brand = brandSchema.parse({
      ...tenant.brand,
      accent: input.accent.toLowerCase(),
      radius: input.radius,
    });
    await tx
      .update(tenants)
      .set({
        brand,
        contact: input.contact,
        defaultLocale: input.defaultLocale,
        // Stored in a fixed order; duplicates dropped.
        enabledLocales: LOCALES.filter((l) => input.enabledLocales.includes(l)),
      })
      .where(eq(tenants.id, tenantId));
    return { ok: true as const };
  });
}
