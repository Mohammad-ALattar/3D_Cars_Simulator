import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { type Configuration } from '@/config/domain';
import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { catalog, leads, tenants } from '@/db/schema';
import { type CatalogOverrides } from '@/features/catalog/overrides';
import { createLead } from '@/lib/leads/create';

const created: string[] = [];

async function makeTenant(
  overrides: CatalogOverrides = {},
  status: 'active' | 'suspended' = 'active',
) {
  const slug = `lead-${randomUUID().slice(0, 8)}`;
  const [t] = await db
    .insert(tenants)
    .values({
      slug,
      name: `Shop ${slug}`,
      status,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning();
  await db.insert(catalog).values({ tenantId: t!.id, overrides });
  created.push(t!.id);
  return t!;
}

afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

const form = {
  customer: {
    fullName: 'Ada Lovelace',
    email: 'ada@example.test',
    phone: '+1 555 0100',
    city: 'Amman',
    zip: '12345',
  },
  vehicleInfo: { year: '2022', make: 'Generic', model: 'Model' },
};

const config: Configuration = {
  vehicle: 'suv',
  paint: { id: 'red-solid' },
  ppf: { package: 'full-front', finish: 'matte', addons: ['headlights'] },
  tint: {
    productId: 'ceramic',
    windshield: 70,
    visorStrip: true,
    frontSide: 35,
    rearSide: 20,
    rearWindshield: 20,
    sunroof: 'follow-rear',
  },
  services: [{ id: 'ceramic-coating', tier: '3y' }],
};

describe('createLead', () => {
  it('stores the configuration and the display names resolved at submit time', async () => {
    const tenant = await makeTenant({ paints: [{ id: 'red-solid', name: 'Rosso Shop' }] });
    const result = await createLead(tenant.slug, form, config);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [row] = await db.select().from(leads).where(eq(leads.id, result.leadId));
    expect(row).toMatchObject({
      tenantId: tenant.id,
      status: 'new',
      source: 'configurator',
      configuration: config,
    });
    expect(row?.summary?.find((l) => l.key === 'paint')?.value).toBe('Rosso Shop (Solid)');
    expect(row?.vehicleInfo).toEqual(form.vehicleInfo);
    expect(result.tenant.notificationEmail).toBe(tenant.notificationEmail);
  });

  it('stores no vehicle info when all of it is blank', async () => {
    const tenant = await makeTenant();
    const result = await createLead(
      tenant.slug,
      { ...form, vehicleInfo: { year: '', make: '', model: '' } },
      config,
    );
    if (!result.ok) throw new Error('expected ok');
    const [row] = await db.select().from(leads).where(eq(leads.id, result.leadId));
    expect(row?.vehicleInfo).toBeNull();
  });

  it("stores the customer's language and the summary in each language the shop offers", async () => {
    const tenant = await makeTenant();
    const result = await createLead(tenant.slug, form, config, 'ar');
    if (!result.ok) throw new Error('expected ok');
    const [row] = await db.select().from(leads).where(eq(leads.id, result.leadId));
    expect(row?.locale).toBe('ar');
    const vehicle = (l: 'en' | 'ar') => row?.summaryByLocale?.[l]?.find((x) => x.key === 'vehicle');
    expect(vehicle('en')).toMatchObject({ label: 'Vehicle' });
    expect(vehicle('ar')).toMatchObject({ label: 'السيارة' });
    // `summary` is the shop's default language (English here).
    expect(row?.summary?.find((x) => x.key === 'vehicle')?.label).toBe('Vehicle');

    // A language the shop doesn't offer falls back to its default.
    await db
      .update(tenants)
      .set({ enabledLocales: ['en'] })
      .where(eq(tenants.id, tenant.id));
    const second = await createLead(tenant.slug, form, config, 'ar');
    if (!second.ok) throw new Error('expected ok');
    const [row2] = await db.select().from(leads).where(eq(leads.id, second.leadId));
    expect(row2?.locale).toBe('en');
    expect(Object.keys(row2?.summaryByLocale ?? {})).toEqual(['en']);
  });

  it("rejects options the tenant's catalog does not offer", async () => {
    const tenant = await makeTenant({ paints: [{ id: 'red-solid', enabled: false }] });
    expect(await createLead(tenant.slug, form, config)).toEqual({ ok: false, code: 'invalid' });
    const other = await makeTenant();
    // 20% is not a windshield shade; 'custom-film' is not a product.
    expect(
      await createLead(other.slug, form, { ...config, tint: { ...config.tint, windshield: 20 } }),
    ).toEqual({ ok: false, code: 'invalid' });
    expect(
      await createLead(other.slug, form, {
        ...config,
        tint: { ...config.tint, productId: 'custom-film' },
      }),
    ).toEqual({ ok: false, code: 'invalid' });
    const rows = await db
      .select()
      .from(leads)
      .where(inArray(leads.tenantId, [tenant.id, other.id]));
    expect(rows).toHaveLength(0);
  });

  it('stores the city; an empty ZIP is optional and not stored', async () => {
    const tenant = await makeTenant();
    const result = await createLead(
      tenant.slug,
      { ...form, customer: { ...form.customer, zip: '' } },
      config,
    );
    expect(result.ok).toBe(true);
    const [row] = await db.select().from(leads).where(eq(leads.tenantId, tenant.id));
    expect(row?.customer).toEqual({
      fullName: 'Ada Lovelace',
      email: 'ada@example.test',
      phone: '+1 555 0100',
      city: 'Amman',
    });
  });

  it('refuses suspended and unknown tenants', async () => {
    const suspended = await makeTenant({}, 'suspended');
    expect(await createLead(suspended.slug, form, config)).toEqual({
      ok: false,
      code: 'unavailable',
    });
    expect(await createLead('no-such-shop', form, config)).toEqual({
      ok: false,
      code: 'unavailable',
    });
  });
});
