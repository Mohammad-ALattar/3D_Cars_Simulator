'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { commonCopy, inviteCopy } from '@/content/copy';
import { auth } from '@/lib/auth';
import { acceptInvitation, type AcceptInvitationResult } from '@/lib/invitations/service';
import { setActiveTenantCookie } from '@/lib/tenancy/active-tenant-cookie';

import { existingAccountSchema, newAccountSchema } from './schema';

export type AcceptInviteState = { error: string } | null;

type FailureCode = Extract<AcceptInvitationResult, { ok: false }>['code'];

const FAILURE_MESSAGES: Record<FailureCode, string> = {
  invalid: inviteCopy.states.invalid.body,
  expired: inviteCopy.states.expired.body,
  revoked: inviteCopy.states.revoked.body,
  accepted: inviteCopy.states.accepted.body,
  name_required: inviteCopy.errors.name_required,
  wrong_password: inviteCopy.errors.wrong_password,
  conflict: inviteCopy.errors.conflict,
};

export async function acceptInviteAction(
  token: string,
  mode: 'new' | 'existing',
  values: unknown,
): Promise<AcceptInviteState> {
  let input: { password: string; name?: string };
  if (mode === 'new') {
    const parsed = newAccountSchema.safeParse(values);
    if (!parsed.success)
      return { error: parsed.error.issues[0]?.message ?? commonCopy.unexpectedError };
    input = { password: parsed.data.password, name: parsed.data.name };
  } else {
    const parsed = existingAccountSchema.safeParse(values);
    if (!parsed.success) return { error: inviteCopy.errors.wrong_password };
    input = { password: parsed.data.password };
  }

  const result = await acceptInvitation({ token, ...input });
  if (!result.ok) return { error: FAILURE_MESSAGES[result.code] };

  // Sets the session cookie through the nextCookies() plugin.
  await auth.api.signInEmail({
    body: { email: result.email, password: input.password },
    headers: await headers(),
  });
  await setActiveTenantCookie(result.tenantId);
  redirect('/dashboard');
}
