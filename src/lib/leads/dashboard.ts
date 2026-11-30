import 'server-only';

import { and, desc, eq, gte, lt, or, sql, type SQL } from 'drizzle-orm';

import { type LeadStatus, type VehicleId } from '@/config/domain';
import { db } from '@/db';
import { leadEvents, leads, user } from '@/db/schema';

import { canTransition } from './status';

/**
 * Dashboard lead queries and mutations. Every function takes the tenant id from requireTenant()
 * and scopes by it (PLAN §8); a lead of another tenant is "not found".
 */

export const LEADS_PAGE_SIZE = 25;

export interface LeadFilters {
  status?: LeadStatus;
  vehicle?: VehicleId;
  /** Inclusive day range, YYYY-MM-DD (UTC). */
  from?: string;
  to?: string;
}

/** Keyset cursor: (createdAt, id) of the last row shown. */
export function encodeCursor(row: { createdAt: Date; id: string }) {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString('base64url');
}
export function decodeCursor(cursor: string | undefined): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const createdAt = new Date(iso ?? '');
  if (Number.isNaN(createdAt.getTime()) || !id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  return { createdAt, id };
}

const dayStart = (d: string) => new Date(`${d}T00:00:00.000Z`);

export async function listLeads(tenantId: string, filters: LeadFilters, cursor?: string) {
  const conditions: SQL[] = [eq(leads.tenantId, tenantId)];
  if (filters.status) conditions.push(eq(leads.status, filters.status));
  if (filters.vehicle)
    conditions.push(sql`${leads.configuration}->>'vehicle' = ${filters.vehicle}`);
  if (filters.from) conditions.push(gte(leads.createdAt, dayStart(filters.from)));
  if (filters.to) {
    const end = dayStart(filters.to);
    end.setUTCDate(end.getUTCDate() + 1);
    conditions.push(lt(leads.createdAt, end));
  }
  const after = decodeCursor(cursor);
  if (after) {
    conditions.push(
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- or() of two defined conditions is never undefined
      or(
        lt(leads.createdAt, after.createdAt),
        and(eq(leads.createdAt, after.createdAt), lt(leads.id, after.id)),
      )!,
    );
  }
  const rows = await db
    .select({
      id: leads.id,
      status: leads.status,
      createdAt: leads.createdAt,
      customer: leads.customer,
      source: leads.source,
      vehicle: sql<VehicleId | null>`${leads.configuration}->>'vehicle'`,
    })
    .from(leads)
    .where(and(...conditions))
    .orderBy(desc(leads.createdAt), desc(leads.id))
    .limit(LEADS_PAGE_SIZE + 1);
  const page = rows.slice(0, LEADS_PAGE_SIZE);
  const last = page.at(-1);
  return {
    rows: page,
    nextCursor: rows.length > LEADS_PAGE_SIZE && last ? encodeCursor(last) : null,
  };
}

export async function leadCounts(tenantId: string, now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      new: sql<number>`count(*) filter (where ${leads.status} = 'new')::int`,
      thisWeek: sql<number>`count(*) filter (where ${leads.createdAt} >= ${weekAgo})::int`,
    })
    .from(leads)
    .where(eq(leads.tenantId, tenantId));
  return { total: row?.total ?? 0, new: row?.new ?? 0, thisWeek: row?.thisWeek ?? 0 };
}

export async function getLead(tenantId: string, leadId: string) {
  if (!/^[0-9a-f-]{36}$/.test(leadId)) return null;
  const [lead] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)));
  if (!lead) return null;
  const events = await db
    .select({
      id: leadEvents.id,
      type: leadEvents.type,
      payload: leadEvents.payload,
      createdAt: leadEvents.createdAt,
      author: user.name,
    })
    .from(leadEvents)
    .leftJoin(user, eq(user.id, leadEvents.userId))
    .where(eq(leadEvents.leadId, lead.id))
    .orderBy(desc(leadEvents.createdAt));
  return { lead, events };
}

export type StatusChangeResult =
  { ok: true } | { ok: false; code: 'not_found' | 'invalid_transition' };

/** Validated transition (LEAD_TRANSITIONS) + a status_change event, in one transaction. */
export async function changeLeadStatus(
  tenantId: string,
  leadId: string,
  to: LeadStatus,
  userId: string,
): Promise<StatusChangeResult> {
  return db.transaction(async (tx) => {
    const [lead] = await tx
      .select({ status: leads.status })
      .from(leads)
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
      .for('update');
    if (!lead) return { ok: false, code: 'not_found' };
    if (!canTransition(lead.status, to)) return { ok: false, code: 'invalid_transition' };
    await tx.update(leads).set({ status: to }).where(eq(leads.id, leadId));
    await tx
      .insert(leadEvents)
      .values({ leadId, type: 'status_change', payload: { from: lead.status, to }, userId });
    return { ok: true };
  });
}

export const NOTE_MAX_LENGTH = 2000;

export async function addLeadNote(
  tenantId: string,
  leadId: string,
  text: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; code: 'not_found' | 'invalid' }> {
  const body = text.trim();
  if (!body || body.length > NOTE_MAX_LENGTH) return { ok: false, code: 'invalid' };
  const [lead] = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)));
  if (!lead) return { ok: false, code: 'not_found' };
  await db.insert(leadEvents).values({ leadId, type: 'note', payload: { text: body }, userId });
  return { ok: true };
}
