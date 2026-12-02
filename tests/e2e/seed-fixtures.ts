/**
 * E2E fixture tenants (idempotent), run by global-setup after the demo seed:
 * - "e2e-fresh": a new shop as created by the admin (no contact details, no photos, defaults),
 *   offered in English only.
 * - "e2e-gallery": contact details, three photos, and the Track Pack PPF kit disabled.
 * - "e2e-leads": an owner (E2E_OWNER) and exactly one fresh lead per run (dashboard tests).
 * - "e2e-suspend": active at the start of each run (admin suspend/reactivate).
 * - "e2e-flow": an owner (E2E_FLOW_OWNER), default branding each run (Phase 3 acceptance).
 */
import { type VehicleId } from '@/config/domain';
import { EMPTY_CONTACT } from '@/config/tenant';
import { and, eq, inArray } from 'drizzle-orm';

import { db, pool } from '@/db';
import { posterUrl } from '@/features/configurator/ui/Poster';
import {
  catalog,
  galleryImages,
  leads,
  memberships,
  sharedDesigns,
  tenants,
  user,
} from '@/db/schema';
import { DEFAULT_CONFIGURATION } from '@/features/configurator';
import { createCredentialUserInTx, hashPassword } from '@/lib/invitations/credential-user';
import { createTenant } from '@/lib/tenants/service';

import { E2E_FLOW_OWNER, E2E_OWNER, E2E_SHARE, E2E_WHATSAPP } from './fixtures';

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

/** A credential user that owns `tenantId` (created once, password from the fixture). */
async function ensureOwner(
  account: { email: string; password: string },
  name: string,
  tenantId: string,
) {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, account.email));
  const userId =
    existing?.id ??
    (await db.transaction(async (tx) =>
      createCredentialUserInTx(tx, {
        email: account.email,
        name,
        passwordHash: await hashPassword(account.password),
        emailVerified: true,
      }),
    ));
  await db.insert(memberships).values({ userId, tenantId, role: 'owner' }).onConflictDoNothing();
}

async function main() {
  const freshId = await ensureTenant({
    name: 'Fresh Film Co',
    slug: 'e2e-fresh',
    notificationEmail: 'fresh@example.com',
  });
  // An English-only site (i18n.spec.ts: /ar goes to /en, no language switcher).
  await db
    .update(tenants)
    .set({ enabledLocales: ['en'], defaultLocale: 'en' })
    .where(eq(tenants.id, freshId));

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
        url: posterUrl(vehicle, 'desktop'),
        thumbUrl: posterUrl(vehicle, 'mobile'),
        width: 1590,
        height: 1264,
        caption: { en: `Sample ${vehicle} build` },
        vehicle,
        sortOrder: i,
      })),
    );
  } else {
    // Poster files are versioned (POSTER_VERSION): keep existing sample photos on current files.
    for (const vehicle of ['coupe', 'suv', 'pickup'] as const) {
      await db
        .update(galleryImages)
        .set({ url: posterUrl(vehicle, 'desktop'), thumbUrl: posterUrl(vehicle, 'mobile') })
        .where(and(eq(galleryImages.tenantId, galleryId), eq(galleryImages.vehicle, vehicle)));
    }
  }
  // Captions per locale (i18n.spec.ts): both languages, and one in Arabic only (shown as the
  // fallback on /en).
  const captions = {
    coupe: { en: 'Sample coupe build', ar: 'تصميم كوبيه نموذجي' },
    suv: { en: 'Sample suv build' },
    pickup: { ar: 'بيك أب بتظليل سيراميك' },
  } as const;
  for (const [vehicle, caption] of Object.entries(captions)) {
    await db
      .update(galleryImages)
      .set({ caption })
      .where(
        and(eq(galleryImages.tenantId, galleryId), eq(galleryImages.vehicle, vehicle as VehicleId)),
      );
  }
  const leadsTenant = await ensureTenant({
    name: 'Lead Desk Films',
    slug: 'e2e-leads',
    notificationEmail: 'leads@example.com',
  });
  await ensureOwner(E2E_OWNER, 'E2E Owner', leadsTenant);
  // A clean slate each run: default branding and catalog, no photos, one new lead.
  await db
    .update(tenants)
    .set({
      brand: { logoUrl: null, primary: '#f4f4f5', accent: '#3b82f6', radius: 0.75 },
      contact: { email: 'leads@example.com', phone: null, address: null, hours: null },
    })
    .where(eq(tenants.id, leadsTenant));
  await db.update(catalog).set({ overrides: {} }).where(eq(catalog.tenantId, leadsTenant));
  await db.delete(galleryImages).where(eq(galleryImages.tenantId, leadsTenant));
  await db.delete(leads).where(eq(leads.tenantId, leadsTenant));
  await db.insert(leads).values({
    tenantId: leadsTenant,
    source: 'configurator',
    customer: {
      fullName: 'Riley Buyer',
      email: 'riley@example.com',
      phone: '+1 555 0142',
      city: 'Los Angeles',
      zip: '90210',
    },
    configuration: { vehicle: 'suv' } as never,
    summary: [
      { key: 'vehicle', label: 'Vehicle', value: 'SUV' },
      { key: 'ppf', label: 'PPF', value: 'Full Front, Gloss' },
      {
        key: 'tint.frontSide',
        label: 'Front side windows',
        value: 'Ceramic 20%',
        legalWarning: true,
      },
    ],
  });

  // Admin suspend/reactivate target; active at the start of every run.
  const suspendId = await ensureTenant({
    name: 'Pause Test Tint',
    slug: 'e2e-suspend',
    notificationEmail: 'pause@example.com',
  });
  await db.update(tenants).set({ status: 'active' }).where(eq(tenants.id, suspendId));

  // Phase 3 acceptance: a shop with an owner, default branding at the start of each run.
  const flowId = await ensureTenant({
    name: 'Flow Check Tint',
    slug: 'e2e-flow',
    notificationEmail: 'flow@example.com',
  });
  await db
    .update(tenants)
    .set({ brand: { logoUrl: null, primary: '#f4f4f5', accent: '#3b82f6', radius: 0.75 } })
    .where(eq(tenants.id, flowId));
  await ensureOwner(E2E_FLOW_OWNER, 'Flow Owner', flowId);
  // Fixture users start in the default language every run (i18n.spec.ts switches one to Arabic).
  await db
    .update(user)
    .set({ locale: null })
    .where(inArray(user.email, [E2E_OWNER.email, E2E_FLOW_OWNER.email]));

  // Shared designs (PLAN D15) on e2e-gallery, recreated each run: one fresh, one past its 90 days.
  await db
    .delete(sharedDesigns)
    .where(inArray(sharedDesigns.id, [E2E_SHARE.fresh, E2E_SHARE.expired]));
  const shareSummary = { en: [{ key: 'vehicle', label: 'Vehicle', value: 'Coupe' }] };
  await db.insert(sharedDesigns).values([
    {
      id: E2E_SHARE.fresh,
      tenantId: galleryId,
      configuration: DEFAULT_CONFIGURATION,
      summaryByLocale: shareSummary,
      locale: 'en',
    },
    {
      id: E2E_SHARE.expired,
      tenantId: galleryId,
      configuration: DEFAULT_CONFIGURATION,
      summaryByLocale: shareSummary,
      locale: 'en',
      createdAt: new Date(Date.now() - 100 * 24 * 60 * 60_000),
    },
  ]);

  // WhatsApp handoff (PLAN D14): a shop with a number; Arabic first.
  const waId = await ensureTenant({
    name: 'مركز واتساب للتظليل',
    slug: 'e2e-wa',
    notificationEmail: 'wa@example.com',
  });
  await db
    .update(tenants)
    .set({
      enabledLocales: ['ar', 'en'],
      defaultLocale: 'ar',
      contact: { ...EMPTY_CONTACT, whatsapp: E2E_WHATSAPP },
    })
    .where(eq(tenants.id, waId));

  console.info(
    'E2E fixture tenants ready (e2e-fresh, e2e-gallery, e2e-leads, e2e-suspend, e2e-flow, e2e-wa).',
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
