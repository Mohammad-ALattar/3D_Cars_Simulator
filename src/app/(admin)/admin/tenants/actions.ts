'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { adminCopy, commonCopy } from '@/content/copy';
import { requireSuperAdmin } from '@/lib/guards';
import {
  inviteAndEmail,
  resendInvitation,
  type InviteAndEmailResult,
} from '@/lib/invitations/send';
import { revokeInvitation } from '@/lib/invitations/service';
import { createTenantSchema, inviteOwnerSchema } from '@/lib/tenants/schemas';
import { createTenant } from '@/lib/tenants/service';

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

export async function createTenantAction(values: unknown): Promise<ActionState> {
  await requireSuperAdmin();
  const parsed = createTenantSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: 'error',
      message: commonCopy.unexpectedError,
      fieldErrors: firstFieldErrors(parsed.error),
    };
  }

  const result = await createTenant(parsed.data);
  if (!result.ok) {
    return {
      status: 'error',
      message: adminCopy.slugTaken,
      fieldErrors: { slug: adminCopy.slugTaken },
    };
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/tenants/${result.tenantId}`);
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

export async function inviteOwnerAction(tenantId: string, values: unknown): Promise<ActionState> {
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

export async function resendInvitationAction(invitationId: string): Promise<ActionState> {
  const session = await requireSuperAdmin();
  const id = z.uuid().safeParse(invitationId);
  if (!id.success) return { status: 'error', message: commonCopy.unexpectedError };
  const result = await resendInvitation(id.data, session.user.id);
  revalidatePath('/admin', 'layout');
  return inviteResultToState(result);
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionState> {
  await requireSuperAdmin();
  const id = z.uuid().safeParse(invitationId);
  if (!id.success) return { status: 'error', message: commonCopy.unexpectedError };
  await revokeInvitation(id.data);
  revalidatePath('/admin', 'layout');
  return { status: 'idle' };
}
