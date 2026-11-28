import 'server-only';

import { asc, eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { memberships, tenants } from '@/db/schema';

/** Deduplicated per request (layout + page + metadata share one query). */
export const getTenantBySlug = cache(async (slug: string) => {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, slug));
  return tenant ?? null;
});

export const listMembershipsForUser = cache(async (userId: string) => {
  return db
    .select({
      tenantId: tenants.id,
      slug: tenants.slug,
      name: tenants.name,
      status: tenants.status,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
    .where(eq(memberships.userId, userId))
    .orderBy(asc(tenants.name));
});

export type MembershipSummary = Awaited<ReturnType<typeof listMembershipsForUser>>[number];
