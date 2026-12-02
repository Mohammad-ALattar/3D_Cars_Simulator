import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type VehicleId } from '@/config/domain';
import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { leadEvents, leads, tenants, user } from '@/db/schema';
import {
  addLeadNote,
  changeLeadStatus,
  getLead,
  leadCounts,
  LEADS_PAGE_SIZE,
  listLeads,
} from '@/lib/leads/dashboard';

/** Dashboard lead access is always scoped by the session's tenant (PLAN §8). */
const createdTenants: string[] = [];
let userId = '';

async function makeTenant() {
  const slug = `ld-${randomUUID().slice(0, 8)}`;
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
  createdTenants.push(t!.id);
  return t!.id;
}

async function makeLead(tenantId: string, vehicle: VehicleId = 'coupe', createdAt = new Date()) {
  const [l] = await db
    .insert(leads)
    .values({
      tenantId,
      customer: {
        fullName: 'Test Buyer',
        email: 'buyer@example.test',
        phone: '+1',
        city: 'Amman',
        zip: '',
      },
      configuration: { vehicle } as never,
      source: 'configurator',
      createdAt,
    })
    .returning({ id: leads.id });
  return l!.id;
}

beforeAll(async () => {
  const [u] = await db
    .insert(user)
    .values({ name: 'Staff', email: `staff-${randomUUID()}@example.test` })
    .returning({ id: user.id });
  userId = u!.id;
});

afterAll(async () => {
  if (createdTenants.length) await db.delete(tenants).where(inArray(tenants.id, createdTenants));
  await db.delete(user).where(eq(user.id, userId));
  await pool.end();
});

describe('tenant scoping', () => {
  it('another tenant cannot read, move or annotate a lead', async () => {
    const [a, b] = [await makeTenant(), await makeTenant()];
    const leadId = await makeLead(a);
    expect(await getLead(b, leadId)).toBeNull();
    expect(await changeLeadStatus(b, leadId, 'contacted', userId)).toEqual({
      ok: false,
      code: 'not_found',
    });
    expect(await addLeadNote(b, leadId, 'hi', userId)).toEqual({ ok: false, code: 'not_found' });
    expect((await listLeads(b, {})).rows).toHaveLength(0);
    const own = await getLead(a, leadId);
    expect(own?.lead.status).toBe('new');
    expect(own?.events).toHaveLength(0);
  });
});

describe('status and notes', () => {
  it('applies valid transitions with an event, rejects invalid ones on the server', async () => {
    const tenantId = await makeTenant();
    const leadId = await makeLead(tenantId);
    expect(await changeLeadStatus(tenantId, leadId, 'done', userId)).toEqual({
      ok: false,
      code: 'invalid_transition',
    });
    expect(await changeLeadStatus(tenantId, leadId, 'contacted', userId)).toEqual({ ok: true });
    expect(await changeLeadStatus(tenantId, leadId, 'lost', userId)).toEqual({ ok: true });
    expect(await changeLeadStatus(tenantId, leadId, 'contacted', userId)).toEqual({ ok: true }); // reopen
    const result = await getLead(tenantId, leadId);
    expect(result?.lead.status).toBe('contacted');
    const changes = result!.events.filter((e) => e.type === 'status_change').map((e) => e.payload);
    expect(changes).toEqual([
      { from: 'lost', to: 'contacted' },
      { from: 'contacted', to: 'lost' },
      { from: 'new', to: 'contacted' },
    ]);
    expect(result!.events[0]!.author).toBe('Staff');
  });

  it('stores trimmed notes and refuses empty ones', async () => {
    const tenantId = await makeTenant();
    const leadId = await makeLead(tenantId);
    expect(await addLeadNote(tenantId, leadId, '   ', userId)).toEqual({
      ok: false,
      code: 'invalid',
    });
    expect(await addLeadNote(tenantId, leadId, '  Called, wants Friday  ', userId)).toEqual({
      ok: true,
    });
    const notes = await db.select().from(leadEvents).where(eq(leadEvents.leadId, leadId));
    expect(notes.map((n) => n.payload)).toEqual([{ text: 'Called, wants Friday' }]);
  });
});

describe('list, filters, pagination, counts', () => {
  it('filters by status, vehicle and day, pages by keyset without gaps or repeats', async () => {
    const tenantId = await makeTenant();
    const base = Date.parse('2026-11-20T10:00:00Z');
    const ids: string[] = [];
    for (let i = 0; i < LEADS_PAGE_SIZE + 5; i++) {
      ids.push(
        await makeLead(tenantId, i % 3 === 0 ? 'suv' : 'coupe', new Date(base + i * 60_000)),
      );
    }
    const first = await listLeads(tenantId, {});
    expect(first.rows).toHaveLength(LEADS_PAGE_SIZE);
    expect(first.nextCursor).not.toBeNull();
    const second = await listLeads(tenantId, {}, first.nextCursor!);
    expect(second.rows).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    const all = [...first.rows, ...second.rows].map((r) => r.id);
    expect(new Set(all).size).toBe(ids.length);
    expect(all).toEqual([...ids].reverse()); // newest first

    const suv = await listLeads(tenantId, { vehicle: 'suv' });
    expect(suv.rows.every((r) => r.vehicle === 'suv')).toBe(true);
    expect(suv.rows).toHaveLength(Math.ceil((LEADS_PAGE_SIZE + 5) / 3));

    await changeLeadStatus(tenantId, ids[0]!, 'contacted', userId);
    expect((await listLeads(tenantId, { status: 'contacted' })).rows.map((r) => r.id)).toEqual([
      ids[0],
    ]);
    expect((await listLeads(tenantId, { from: '2026-11-21' })).rows).toHaveLength(0);
    expect((await listLeads(tenantId, { from: '2026-11-20', to: '2026-11-20' })).rows).toHaveLength(
      LEADS_PAGE_SIZE,
    );

    const counts = await leadCounts(tenantId, new Date('2026-11-22T00:00:00Z'));
    expect(counts).toEqual({ total: ids.length, new: ids.length - 1, thisWeek: ids.length });
  });

  it('ignores a forged cursor', async () => {
    const tenantId = await makeTenant();
    await makeLead(tenantId);
    expect((await listLeads(tenantId, {}, 'not-a-cursor')).rows).toHaveLength(1);
  });
});
