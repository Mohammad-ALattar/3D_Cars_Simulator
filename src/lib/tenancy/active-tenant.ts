/** Pure selection logic for the dashboard's active tenant (unit-tested). */

export const ACTIVE_TENANT_COOKIE = 'active_tenant';

export type ActiveTenantDecision<M> =
  { kind: 'selected'; membership: M } | { kind: 'needs_selection' } | { kind: 'no_memberships' };

/**
 * - 0 memberships → no access.
 * - 1 membership → auto-selected (cookie ignored).
 * - several → the cookie wins only if it names one of the user's memberships; otherwise pick.
 */
export function decideActiveTenant<M extends { tenantId: string }>(
  memberships: readonly M[],
  cookieTenantId: string | undefined,
): ActiveTenantDecision<M> {
  if (memberships.length === 0) return { kind: 'no_memberships' };
  if (memberships.length === 1) return { kind: 'selected', membership: memberships[0]! };
  const match = cookieTenantId ? memberships.find((m) => m.tenantId === cookieTenantId) : undefined;
  return match ? { kind: 'selected', membership: match } : { kind: 'needs_selection' };
}
