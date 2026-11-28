'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { isSuperAdmin, requireUser } from '@/lib/guards';
import { setActiveTenantCookie } from '@/lib/tenancy/active-tenant-cookie';
import { listMembershipsForUser } from '@/lib/tenancy/queries';

export async function selectTenantAction(formData: FormData) {
  const session = await requireUser();
  if (isSuperAdmin(session)) redirect('/admin');

  const tenantId = z.uuid().safeParse(formData.get('tenantId'));
  const memberships = await listMembershipsForUser(session.user.id);
  // Never trust the submitted id: it must be one of the user's own memberships.
  if (!tenantId.success || !memberships.some((m) => m.tenantId === tenantId.data)) {
    redirect('/dashboard/select-tenant');
  }

  await setActiveTenantCookie(tenantId.data);
  redirect('/dashboard');
}
