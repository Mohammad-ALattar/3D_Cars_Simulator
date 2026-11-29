import 'server-only';

import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { hexColorSchema } from '@/config/domain';
import { brandSchema, contactSchema } from '@/config/tenant';
import { db } from '@/db';
import { tenants } from '@/db/schema';

/** What Settings → Branding edits (the logo has its own upload flow). */
export const brandingInputSchema = z.object({
  accent: hexColorSchema,
  radius: brandSchema.shape.radius,
  contact: contactSchema,
});
export type BrandingInput = z.infer<typeof brandingInputSchema>;

/** Updates accent, radius and contact; logo and primary are kept. */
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
    await tx.update(tenants).set({ brand, contact: input.contact }).where(eq(tenants.id, tenantId));
    return { ok: true as const };
  });
}
