import 'server-only';

import { cookies } from 'next/headers';

import { env } from '@/env';

import { ACTIVE_TENANT_COOKIE } from './active-tenant';

/** Callers must have verified the membership. The value is re-validated on every request anyway. */
export async function setActiveTenantCookie(tenantId: string) {
  (await cookies()).set(ACTIVE_TENANT_COOKIE, tenantId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/dashboard',
    maxAge: 60 * 60 * 24 * 365,
  });
}
