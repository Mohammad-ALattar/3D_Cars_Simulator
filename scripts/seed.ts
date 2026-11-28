/**
 * Seeds one demo tenant (slug "demo"). Idempotent: skips if it exists.
 *
 *   pnpm db:seed
 *
 * The demo uses the platform default catalog as-is (no overrides, docs/CATALOG.md): what every new
 * shop starts with.
 */
import { eq } from 'drizzle-orm';

import { db, pool } from '@/db';
import { tenants } from '@/db/schema';
import { createTenant } from '@/lib/tenants/service';

const DEMO_SLUG = 'demo';

async function main() {
  const [existing] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, DEMO_SLUG));
  if (existing) {
    console.log(`Demo tenant "${DEMO_SLUG}" already exists (${existing.id}); nothing to do.`);
    return;
  }

  const result = await createTenant({
    name: 'Demo Tint Studio',
    slug: DEMO_SLUG,
    notificationEmail: 'demo@example.com',
    brand: { logoUrl: null, primary: '#f4f4f5', accent: '#e11d48', radius: 0.75 },
    contact: {
      email: 'demo@example.com',
      phone: '+1 555 0100',
      address: '100 Demo Street',
      hours: 'Mon–Fri 9:00–18:00',
    },
  });
  if (!result.ok) throw new Error(`Seed failed: ${result.code}`);
  console.log(`Seeded demo tenant "${DEMO_SLUG}" (${result.tenantId}).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
