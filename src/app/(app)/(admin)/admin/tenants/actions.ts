'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { adminCopy, commonCopy } from '@/content/admin-copy';
import { appRedirect } from '@/lib/app-redirect';
import { requireSuperAdmin } from '@/lib/guards';
import {
  inviteAndEmail,
  resendInvitation,
  type InviteAndEmailResult,
} from '@/lib/invitations/send';
import { revokeInvitation } from '@/lib/invitations/service';
import { createTenantSchema, inviteOwnerSchema } from '@/lib/tenants/schemas';
import { markPlatformLeadHandled } from '@/lib/platform-leads/admin';
import { createTenant, setTenantStatus } from '@/lib/tenants/service';
import { TENANT_STATUSES } from '@/config/domain';

export type ActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string> };

function firstFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

export async function createTenantAction(
  values: unknown,
  /** Access request the tenant is created from (inbox → "Create tenant from this"). */
  fromPlatformLeadId?: unknown,
): Promise<ActionState> {
  await requireSuperAdmin();
  const fromLead = z.uuid().safeParse(fromPlatformLeadId);
  const parsed = createTenantSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: 'error',
      message: commonCopy.unexpectedError,
      fieldErrors: firstFieldErrors(parsed.error),
    };
  }

  const result = await createTenant({
    ...parsed.data,
    ...(fromLead.success ? { fromPlatformLeadId: fromLead.data } : {}),
  });
  if (!result.ok) {
    return {
      status: 'error',
      message: adminCopy.slugTaken,
      fieldErrors: { slug: adminCopy.slugTaken },
    };
  }
  revalidatePath('/admin', 'layout');
  appRedirect(`/admin/tenants/${result.tenantId}`);
}

function inviteResultToState(result: InviteAndEmailResult): ActionState {
  if (result.ok) return { status: 'success', message: adminCopy.inviteSent(result.email) };
  switch (result.code) {
    case 'already_member':
      return {
        status: 'error',
        message: adminCopy.alreadyMember,
        fieldErrors: { email: adminCopy.alreadyMember },
      };
    case 'email_failed':
      return { status: 'error', message: adminCopy.inviteCreatedEmailFailed };
    case 'tenant_not_found':
    case 'not_found':
      return { status: 'error', message: commonCopy.unexpectedError };
  }
}

export async function inviteOwnerAction(tenantId: unknown, values: unknown): Promise<ActionState> {
  const session = await requireSuperAdmin();
  const id = z.uuid().safeParse(tenantId);
  const parsed = inviteOwnerSchema.safeParse(values);
  if (!id.success) return { status: 'error', message: commonCopy.unexpectedError };
  if (!parsed.success) {
    return {
      status: 'error',
      message: commonCopy.unexpectedError,
      fieldErrors: firstFieldErrors(parsed.error),
    };
  }

  const result = await inviteAndEmail({
    tenantId: id.data,
    email: parsed.data.email,
    role: 'owner',
    invitedBy: session.user.id,
  });
  revalidatePath(`/admin/tenants/${id.data}`);
  return inviteResultToState(result);
}

export async function resendInvitationAction(invitationId: unknown): Promise<ActionState> {
  const session = await requireSuperAdmin();
  const id = z.uuid().safeParse(invitationId);
  if (!id.success) return { status: 'error', message: commonCopy.unexpectedError };
  const result = await resendInvitation(id.data, session.user.id);
  revalidatePath('/admin', 'layout');
  return inviteResultToState(result);
}

export async function revokeInvitationAction(invitationId: unknown): Promise<ActionState> {
  await requireSuperAdmin();
  const id = z.uuid().safeParse(invitationId);
  if (!id.success) return { status: 'error', message: commonCopy.unexpectedError };
  await revokeInvitation(id.data);
  revalidatePath('/admin', 'layout');
  return { status: 'idle' };
}

const statusInput = z.object({ tenantId: z.uuid(), status: z.enum(TENANT_STATUSES) });

/** Suspend / reactivate. The site and the lead action read the status on every request. */
export async function setTenantStatusAction(raw: unknown): Promise<{ ok: boolean }> {
  await requireSuperAdmin();
  const input = statusInput.safeParse(raw);
  if (!input.success) return { ok: false };
  const tenant = await setTenantStatus(input.data.tenantId, input.data.status);
  if (!tenant) return { ok: false };
  revalidatePath(`/admin/tenants/${input.data.tenantId}`);
  revalidatePath('/admin', 'layout');
  revalidatePath('/sites/[tenant]', 'layout');
  return { ok: true };
}

/** Access request answered without creating a tenant. */
export async function markPlatformLeadHandledAction(id: unknown): Promise<{ ok: boolean }> {
  await requireSuperAdmin();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false };
  const result = await markPlatformLeadHandled(parsed.data);
  revalidatePath('/admin/platform-leads');
  return result;
}
