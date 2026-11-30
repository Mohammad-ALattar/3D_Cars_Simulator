'use server';

import { headers } from 'next/headers';
import { z } from 'zod';

import { commonMessages } from '@/i18n/messages/common';
import { inviteMessages, type InviteMessages } from '@/i18n/messages/invite';
import { getMessages } from '@/i18n/server';
import { appRedirect } from '@/lib/app-redirect';
import { auth } from '@/lib/auth';
import { acceptInvitation, type AcceptInvitationResult } from '@/lib/invitations/service';
import { syncAppLocaleAction } from '@/lib/app-locale/actions';
import { setActiveTenantCookie } from '@/lib/tenancy/active-tenant-cookie';

import { existingAccountSchema, newAccountSchema } from './schema';

export type AcceptInviteState = { error: string } | null;

type FailureCode = Extract<AcceptInvitationResult, { ok: false }>['code'];

const failureMessage = (copy: InviteMessages, code: FailureCode): string =>
  code === 'invalid' || code === 'expired' || code === 'revoked' || code === 'accepted'
    ? copy.states[code].body
    : copy.errors[code];

/** The raw invitation token from the email link (base64url) and the form mode. */
const tokenSchema = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
const modeSchema = z.enum(['new', 'existing']);

export async function acceptInviteAction(
  rawToken: unknown,
  rawMode: unknown,
  values: unknown,
): Promise<AcceptInviteState> {
  const commonCopy = await getMessages(commonMessages);
  const inviteCopy = await getMessages(inviteMessages);
  const token = tokenSchema.safeParse(rawToken);
  const mode = modeSchema.safeParse(rawMode);
  if (!token.success || !mode.success) return { error: failureMessage(inviteCopy, 'invalid') };
  let input: { password: string; name?: string };
  if (mode.data === 'new') {
    const parsed = newAccountSchema.safeParse(values);
    if (!parsed.success) {
      const key = parsed.error.issues[0]?.message;
      return { error: (key && inviteCopy.validation[key]) || commonCopy.unexpectedError };
    }
    input = { password: parsed.data.password, name: parsed.data.name };
  } else {
    const parsed = existingAccountSchema.safeParse(values);
    if (!parsed.success) return { error: inviteCopy.errors.wrong_password };
    input = { password: parsed.data.password };
  }

  const result = await acceptInvitation({ token: token.data, ...input });
  if (!result.ok) return { error: failureMessage(inviteCopy, result.code) };

  // Sets the session cookie through the nextCookies() plugin.
  await auth.api.signInEmail({
    body: { email: result.email, password: input.password },
    headers: await headers(),
  });
  await setActiveTenantCookie(result.tenantId);
  // The dashboard in the user's language, else the shop's default (PLAN D6).
  await syncAppLocaleAction();
  appRedirect('/dashboard');
}
