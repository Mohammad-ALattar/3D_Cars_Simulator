import 'server-only';

import { and, count, desc, eq, ne } from 'drizzle-orm';

import { type PlatformLeadStatus } from '@/config/domain';
import { db } from '@/db';
import { platformLeads } from '@/db/schema';

/** Admin inbox for access requests (newest first). */
export const INBOX_LIMIT = 200;

export async function listPlatformLeads(status: PlatformLeadStatus | 'all') {
  return db
    .select()
    .from(platformLeads)
    .where(status === 'all' ? undefined : eq(platformLeads.status, status))
    .orderBy(desc(platformLeads.createdAt))
    .limit(INBOX_LIMIT);
}

export async function platformLeadCounts() {
  const rows = await db
    .select({ status: platformLeads.status, n: count() })
    .from(platformLeads)
    .groupBy(platformLeads.status);
  const counts: Record<PlatformLeadStatus, number> = { new: 0, handled: 0, converted: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Marks a request handled (answered without a tenant). A converted request stays converted. */
export async function markPlatformLeadHandled(id: string) {
  const updated = await db
    .update(platformLeads)
    .set({ status: 'handled' })
    .where(and(eq(platformLeads.id, id), ne(platformLeads.status, 'converted')))
    .returning({ id: platformLeads.id });
  return { ok: updated.length === 1 };
}
