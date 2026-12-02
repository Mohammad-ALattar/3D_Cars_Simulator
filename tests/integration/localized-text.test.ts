import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { DEFAULT_BRAND } from '@/config/tenant';
import { db, pool } from '@/db';
import { catalog, tenants } from '@/db/schema';
import { resolveCatalog } from '@/features/catalog/overrides';

/**
 * Tenant text per locale (PLAN D6, migration 0009): text stored before Phase 4 becomes the
 * tenant's default-locale text. CI migrates an empty database, so the contact conversion is run
 * here on a tenant stored the old way.
 */
const created: string[] = [];
afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

const MIGRATION = readdirSync(join(__dirname, '..', '..', 'drizzle')).find((f) =>
  f.startsWith('0009_'),
);
const contactUpdate = () => {
  if (!MIGRATION) throw new Error('migration 0009 not found');
  const statements = readFileSync(join(__dirname, '..', '..', 'drizzle', MIGRATION), 'utf8').split(
    '--> statement-breakpoint',
  );
  const update = statements.find((s) => s.includes('UPDATE "tenants"'));
  if (!update) throw new Error('contact UPDATE not found in the migration');
  return update;
};

describe('migration 0009: contact text per locale', () => {
  it("keys legacy address and hours by the tenant's default locale, idempotently", async () => {
    const slug = `loc-${randomUUID().slice(0, 8)}`;
    const [t] = await db
      .insert(tenants)
      .values({
        slug,
        name: slug,
        brand: DEFAULT_BRAND,
        notificationEmail: `${slug}@example.test`,
        defaultLocale: 'ar',
        // The pre-Phase-4 shape: plain strings.
        contact: { email: null, phone: null, address: 'شارع الملك 1', hours: null } as never,
      })
      .returning({ id: tenants.id });
    if (!t) throw new Error('insert failed');
    created.push(t.id);

    for (let run = 0; run < 2; run++) await db.execute(sql.raw(contactUpdate()));
    const [row] = await db
      .select({ contact: tenants.contact })
      .from(tenants)
      .where(eq(tenants.id, t.id));
    expect(row?.contact.address).toEqual({ ar: 'شارع الملك 1' });
    expect(row?.contact.hours).toBeNull();
  });
});

describe('legacy catalog overrides', () => {
  it('read as the default locale in both languages, platform defaults otherwise', async () => {
    const slug = `loc-${randomUUID().slice(0, 8)}`;
    const [t] = await db
      .insert(tenants)
      .values({
        slug,
        name: slug,
        brand: DEFAULT_BRAND,
        notificationEmail: `${slug}@example.test`,
        contact: { email: null, phone: null, address: null, hours: null },
      })
      .returning({ id: tenants.id });
    if (!t) throw new Error('insert failed');
    created.push(t.id);
    await db.insert(catalog).values({
      tenantId: t.id,
      overrides: { paints: [{ id: 'red-solid', name: 'Shop Red' }] } as never,
    });
    const [row] = await db.select().from(catalog).where(eq(catalog.tenantId, t.id));
    const en = resolveCatalog(row?.overrides, { locale: 'en', fallback: 'en' });
    const ar = resolveCatalog(row?.overrides, { locale: 'ar', fallback: 'en' });
    expect(en.paints.find((p) => p.id === 'red-solid')?.name).toBe('Shop Red');
    expect(ar.paints.find((p) => p.id === 'red-solid')?.name).toBe('Shop Red');
    expect(ar.paints.find((p) => p.id === 'white-solid')?.name).toBe('أبيض جليدي');
  });
});
