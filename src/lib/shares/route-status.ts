import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { sharedDesigns, tenants } from '@/db/schema';
import { TtlLru, WindowBudget } from '@/lib/ttl-lru';

import { isShareId, shareStatus, type ShareStatus } from './rules';

/**
 * A share page's status for the proxy (`/{locale}/d/{id}` on a tenant host), so an expired share
 * answers 410 and an unknown or other-tenant id 404, both after the same single query (no timing
 * difference between "never existed" and "expired"). Malformed ids never reach the database;
 * misses have a budget (random ids can't flood it); results are cached for a minute.
 *
 * Not 'server-only': the proxy imports it, and `server-only` throws outside React's server build.
 */
const TTL = 60_000;
const cache = new TtlLru<string, ShareStatus>(2000);
const misses = new WindowBudget(50, 1000);

export async function shareRouteStatus(
  id: string,
  tenantSlug: string,
  now = new Date(),
): Promise<ShareStatus> {
  if (!isShareId(id)) return 'missing';
  const key = `${tenantSlug}/${id}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (!misses.take()) return 'missing';
  const [row] = await db
    .select({ leadId: sharedDesigns.leadId, createdAt: sharedDesigns.createdAt })
    .from(sharedDesigns)
    .innerJoin(tenants, eq(tenants.id, sharedDesigns.tenantId))
    .where(and(eq(sharedDesigns.id, id), eq(tenants.slug, tenantSlug)));
  const status = shareStatus(row ?? null, now);
  cache.set(key, status, TTL);
  return status;
}
