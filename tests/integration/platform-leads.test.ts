import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { db, pool } from '@/db';
import { platformLeads, tenants } from '@/db/schema';
import { listPlatformLeads, markPlatformLeadHandled } from '@/lib/platform-leads/admin';
import { createTenant } from '@/lib/tenants/service';

/** Access-request statuses: new → handled, or converted together with the tenant creation. */
const leadIds: string[] = [];
const slugs: string[] = [];

async function request() {
  const [row] = await db
    .insert(platformLeads)
    .values({ name: 'Sam', email: `sam-${randomUUID()}@example.test`, company: 'Shop' })
    .returning();
  leadIds.push(row!.id);
  return row!;
}
const statusOf = async (id: string) =>
  (
    await db.select({ s: platformLeads.status }).from(platformLeads).where(eq(platformLeads.id, id))
  )[0]!.s;
const slug = () => {
  const s = `pl-${randomUUID().slice(0, 8)}`;
  slugs.push(s);
  return s;
};

afterAll(async () => {
  if (leadIds.length) await db.delete(platformLeads).where(inArray(platformLeads.id, leadIds));
  if (slugs.length) await db.delete(tenants).where(inArray(tenants.slug, slugs));
  await pool.end();
});

describe('access requests', () => {
  it('start as new and show in the default inbox', async () => {
    const lead = await request();
    expect(lead.status).toBe('new');
    expect((await listPlatformLeads('new')).map((l) => l.id)).toContain(lead.id);
  });

  it('become converted in the same transaction as the tenant', async () => {
    const lead = await request();
    const result = await createTenant({
      name: 'Converted Shop',
      slug: slug(),
      notificationEmail: lead.email,
      fromPlatformLeadId: lead.id,
    });
    expect(result.ok).toBe(true);
    expect(await statusOf(lead.id)).toBe('converted');
  });

  it('stay new when the tenant creation fails (rolled back together)', async () => {
    const taken = slug();
    await createTenant({ name: 'First', slug: taken, notificationEmail: 'a@example.test' });
    const lead = await request();
    const result = await createTenant({
      name: 'Second',
      slug: taken,
      notificationEmail: lead.email,
      fromPlatformLeadId: lead.id,
    });
    expect(result).toEqual({ ok: false, code: 'slug_taken' });
    expect(await statusOf(lead.id)).toBe('new');
  });

  it('can be marked handled, but a converted one stays converted', async () => {
    const lead = await request();
    expect(await markPlatformLeadHandled(lead.id)).toEqual({ ok: true });
    expect(await statusOf(lead.id)).toBe('handled');
    expect((await listPlatformLeads('new')).map((l) => l.id)).not.toContain(lead.id);

    const converted = await request();
    await createTenant({
      name: 'Done Shop',
      slug: slug(),
      notificationEmail: converted.email,
      fromPlatformLeadId: converted.id,
    });
    expect(await markPlatformLeadHandled(converted.id)).toEqual({ ok: false });
    expect(await statusOf(converted.id)).toBe('converted');
  });
});
