import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { domains, tenants } from '@/db/schema';

/**
 * drizzle/0005_domains_backfill_primary.sql, run as written: tenants with verified custom domains
 * but no primary get their earliest verified domain as primary (canonical URLs, src/lib/seo).
 */
const created: string[] = [];

async function tenantWith(rows: { host: string; verifiedAt: Date | null; isPrimary?: boolean }[]) {
  const slug = `dom-${randomUUID().slice(0, 8)}`;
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
  created.push(t!.id);
  await db.insert(domains).values(
    rows.map(({ host, verifiedAt, isPrimary = false }) => ({
      tenantId: t!.id,
      host: `${host}-${slug}.test`,
      verifiedAt,
      isPrimary,
    })),
  );
  return t!.id;
}

const primaries = async (tenantId: string) =>
  (await db.select().from(domains).where(eq(domains.tenantId, tenantId)))
    .filter((d) => d.isPrimary)
    .map((d) => d.host.split('-')[0]);

async function runBackfill() {
  const sql = await readFile(
    path.join(process.cwd(), 'drizzle', '0005_domains_backfill_primary.sql'),
    'utf8',
  );
  await pool.query(sql);
}

afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

describe('0005 backfill of domains.is_primary', () => {
  it('promotes the earliest verified domain, keeps existing primaries, skips unverified', async () => {
    const legacy = await tenantWith([
      { host: 'newer', verifiedAt: new Date('2026-10-02') },
      { host: 'older', verifiedAt: new Date('2026-10-01') },
      { host: 'pending', verifiedAt: null },
    ]);
    const hasPrimary = await tenantWith([
      { host: 'first', verifiedAt: new Date('2026-09-01') },
      { host: 'chosen', verifiedAt: new Date('2026-10-01'), isPrimary: true },
    ]);
    const unverified = await tenantWith([{ host: 'pending', verifiedAt: null }]);

    await runBackfill();
    expect(await primaries(legacy)).toEqual(['older']);
    expect(await primaries(hasPrimary)).toEqual(['chosen']);
    expect(await primaries(unverified)).toEqual([]);

    // Idempotent: a second run changes nothing.
    await runBackfill();
    expect(await primaries(legacy)).toEqual(['older']);
  });
});
