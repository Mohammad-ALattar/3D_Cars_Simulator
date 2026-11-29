/**
 * E2E fixture tenants (idempotent), run by global-setup after the demo seed:
 * - "e2e-fresh": a new shop as created by the admin (no contact details, no photos, defaults).
 * - "e2e-gallery": contact details, three photos, and the Track Pack PPF kit disabled.
 */
import { eq } from 'drizzle-orm';

import { db, pool } from '@/db';
import { galleryImages, tenants } from '@/db/schema';
import { createTenant } from '@/lib/tenants/service';

async function ensureTenant(input: Parameters<typeof createTenant>[0]): Promise<string> {
  const [existing] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, input.slug));
  if (existing) return existing.id;
  const result = await createTenant(input);
  if (!result.ok) throw new Error(`Fixture tenant ${input.slug}: ${result.code}`);
  return result.tenantId;
}

async function main() {
  await ensureTenant({
    name: 'Fresh Film Co',
    slug: 'e2e-fresh',
    notificationEmail: 'fresh@example.com',
  });

  const galleryId = await ensureTenant({
    name: 'Gallery Wraps',
    slug: 'e2e-gallery',
    notificationEmail: 'gallery@example.com',
    brand: { logoUrl: null, primary: '#f4f4f5', accent: '#14b8a6', radius: 0.5 },
    contact: { email: 'gallery@example.com', phone: null, address: '1 Sample Road', hours: null },
    catalogOverrides: { ppf: { packages: [{ id: 'track', enabled: false }] } },
  });
  const photos = await db
    .select({ id: galleryImages.id })
    .from(galleryImages)
    .where(eq(galleryImages.tenantId, galleryId));
  if (photos.length === 0) {
    await db.insert(galleryImages).values(
      (['coupe', 'suv', 'pickup'] as const).map((vehicle, i) => ({
        tenantId: galleryId,
        url: `/posters/${vehicle}-desktop.v1.webp`,
        thumbUrl: `/posters/${vehicle}-mobile.v1.webp`,
        width: 1590,
        height: 1264,
        caption: `Sample ${vehicle} build`,
        vehicle,
        sortOrder: i,
      })),
    );
  }
  console.info('E2E fixture tenants ready (e2e-fresh, e2e-gallery).');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
