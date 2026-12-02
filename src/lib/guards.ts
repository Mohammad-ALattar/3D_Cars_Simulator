import 'server-only';

import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { appRedirect } from '@/lib/app-redirect';
import { auth, type Session } from '@/lib/auth';
import { ACTIVE_TENANT_COOKIE, decideActiveTenant } from '@/lib/tenancy/active-tenant';
import { listMembershipsForUser, type MembershipSummary } from '@/lib/tenancy/queries';

/**
 * Access guards. Call them in every page, layout and server action that needs them:
 * layouts alone are not a security boundary (they don't re-run on every navigation).
 */

export const getSession = cache(async (): Promise<Session | null> => {
  return auth.api.getSession({ headers: await headers() });
});

export const isSuperAdmin = (session: Session | null) =>
  session?.user.platformRole === 'super_admin';

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) appRedirect('/login');
  return session;
}

/** Non-admins get a 404: the admin area's existence is not revealed. */
export async function requireSuperAdmin(): Promise<Session> {
  const session = await requireUser();
  if (!isSuperAdmin(session)) notFound();
  return session;
}

export interface TenantContext {
  session: Session;
  tenant: MembershipSummary;
}

/**
 * Resolves the dashboard's active tenant for the signed-in user. Every dashboard query must be
 * scoped with `tenant.tenantId` from here (PLAN §8). The cookie is re-validated against the
 * user's memberships on every request; it is a preference, never a grant.
 */
export const requireTenant = cache(async (): Promise<TenantContext> => {
  const session = await requireUser();
  // Super admins are not tenant members and use /admin.
  if (isSuperAdmin(session)) appRedirect('/admin');

  const memberships = await listMembershipsForUser(session.user.id);
  const cookieTenantId = (await cookies()).get(ACTIVE_TENANT_COOKIE)?.value;
  const decision = decideActiveTenant(memberships, cookieTenantId);

  if (decision.kind !== 'selected') appRedirect('/dashboard/select-tenant');
  return { session, tenant: decision.membership };
});
