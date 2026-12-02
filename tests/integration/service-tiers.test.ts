import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { catalog, leads, tenants } from '@/db/schema';
import { catalogOverridesSchema } from '@/features/catalog/overrides';

/**
 * Service tiers get stable ids (migration 0012): stored labels ("3 years") become ids ("3y") in lead
 * configurations and catalog overrides. CI migrates an empty database, so the statements run here
 * on rows stored the old way, twice (idempotent).
 */
const created: string[] = [];
afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

const statements = readFileSync(
  join(__dirname, '..', '..', 'drizzle', '0012_service_tier_ids.sql'),
  'utf8',
).split('--> statement-breakpoint');

describe('migration 0012: service tier ids', () => {
  it('maps stored tier labels to ids in leads and catalog overrides, idempotently', async () => {
    const slug = `tier-${randomUUID().slice(0, 8)}`;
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
    if (!t) throw new Error('insert failed');
    created.push(t.id);

    const legacyServices = [
      { id: 'ceramic-coating', tier: '3 years' },
      { id: 'chrome-delete' },
      { id: 'vinyl-wrap', tier: '1 Year' },
    ];
    await db.insert(catalog).values({
      tenantId: t.id,
      overrides: {
        services: [{ id: 'ceramic-coating', tiers: ['1 year', '5 years', 'Lifetime'] }],
      } as never,
    });
    const [lead] = await db
      .insert(leads)
      .values({
        tenantId: t.id,
        source: 'configurator',
        customer: { fullName: 'A', email: 'a@example.test', phone: '+1', zip: '1' },
        // The pre-Phase-4 shape: the tier label itself.
        configuration: { services: legacyServices } as never,
      })
      .returning({ id: leads.id });
    if (!lead) throw new Error('insert failed');

    for (let run = 0; run < 2; run++) for (const s of statements) await db.execute(sql.raw(s));

    const [row] = await db
      .select({ configuration: leads.configuration })
      .from(leads)
      .where(eq(leads.id, lead.id));
    expect(row?.configuration?.services).toEqual([
      { id: 'ceramic-coating', tier: '3y' },
      { id: 'chrome-delete' },
      { id: 'vinyl-wrap', tier: '1y' },
    ]);

    const [cat] = await db
      .select({ overrides: catalog.overrides })
      .from(catalog)
      .where(eq(catalog.tenantId, t.id));
    expect(cat?.overrides).toEqual({
      services: [{ id: 'ceramic-coating', tiers: ['1y', '5y', 'Lifetime'] }],
    });
    // A label that is not a duration is dropped on read; the rest of the overrides still applies.
    expect(catalogOverridesSchema.parse(cat?.overrides).services?.[0]?.tiers).toEqual(['1y', '5y']);
  });
});
