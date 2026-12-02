import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type MembershipRole } from '@/config/domain';
import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { catalog, tenants } from '@/db/schema';

/**
 * Owner-only settings (Phase 3 review): the real server actions, with the session guard mocked
 * to a member of the test tenant. Staff can use the gallery but not branding or the catalog.
 */
const ctx = vi.hoisted(() => ({ tenantId: '', role: 'staff' as MembershipRole }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/guards', () => ({
  requireTenant: async () => ({
    session: { user: { id: randomUUID(), name: 'Member' } },
    tenant: {
      tenantId: ctx.tenantId,
      role: ctx.role,
      slug: 'perm',
      name: 'Perm',
      status: 'active',
    },
  }),
}));

const actions = await import('@/app/(app)/(dashboard)/dashboard/(app)/settings/actions');

const created: string[] = [];
beforeAll(async () => {
  const slug = `perm-${randomUUID().slice(0, 8)}`;
  const [t] = await db
    .insert(tenants)
    .values({
      slug,
      name: slug,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning({ id: tenants.id });
  await db.insert(catalog).values({ tenantId: t!.id, overrides: {} });
  created.push(t!.id);
  ctx.tenantId = t!.id;
});

afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

const snapshot = async () => {
  const [t] = await db.select().from(tenants).where(eq(tenants.id, ctx.tenantId));
  const [c] = await db.select().from(catalog).where(eq(catalog.tenantId, ctx.tenantId));
  return { brand: t!.brand, contact: t!.contact, overrides: c!.overrides };
};

const branding = {
  accent: '#14b8a6',
  radius: 0.5,
  contact: { email: null, phone: '+1 555', address: null, hours: null },
  defaultLocale: 'en',
  enabledLocales: ['en', 'ar'],
};

describe('staff', () => {
  it('cannot change branding, the logo or the catalog (nothing is written)', async () => {
    ctx.role = 'staff';
    const before = await snapshot();
    const forbidden = { ok: false, code: 'forbidden' };
    expect(await actions.updateBrandingAction(branding)).toEqual(forbidden);
    expect(
      await actions.updateCatalogItemAction({
        section: 'ppfPackages',
        id: 'track',
        patch: { enabled: false },
      }),
    ).toEqual(forbidden);
    expect(
      await actions.requestUploadAction({ kind: 'logo', contentType: 'image/png', size: 100 }),
    ).toEqual(forbidden);
    expect(await actions.finalizeLogoAction(`tmp/${ctx.tenantId}/${randomUUID()}`)).toEqual(
      forbidden,
    );
    expect(await actions.removeLogoAction()).toEqual(forbidden);
    expect(await snapshot()).toEqual(before);
  });

  it('can still upload gallery photos', async () => {
    ctx.role = 'staff';
    const ticket = await actions.requestUploadAction({
      kind: 'gallery',
      contentType: 'image/jpeg',
      size: 1000,
    });
    expect(ticket).toMatchObject({ ok: true });
  });
});

describe('owner', () => {
  it('can change branding and the catalog', async () => {
    ctx.role = 'owner';
    expect(await actions.updateBrandingAction(branding)).toEqual({ ok: true });
    expect(
      await actions.updateCatalogItemAction({
        section: 'ppfPackages',
        id: 'track',
        patch: { enabled: false },
      }),
    ).toEqual({ ok: true });
    const after = await snapshot();
    expect(after.brand.accent).toBe('#14b8a6');
    expect(after.overrides).toEqual({ ppf: { packages: [{ id: 'track', enabled: false }] } });
  });
});
