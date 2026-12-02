import 'server-only';

import { and, eq, isNull } from 'drizzle-orm';

import { type MembershipRole } from '@/config/domain';
import { db } from '@/db';
import { invitations, tenants } from '@/db/schema';
import { env } from '@/env';
import { sendEmail } from '@/lib/email';
import { renderInviteEmail } from '@/lib/email/templates/invite-email';
import { platformUrl } from '@/lib/urls';

import { createInvitation } from './service';

export type InviteAndEmailResult =
  | { ok: true; email: string }
  | { ok: false; code: 'tenant_not_found' | 'already_member' | 'not_found' | 'email_failed' };

/** Creates (or replaces) an invitation and emails the single-use link. */
export async function inviteAndEmail(input: {
  tenantId: string;
  email: string;
  role: MembershipRole;
  invitedBy: string;
}): Promise<InviteAndEmailResult> {
  const created = await createInvitation(input);
  if (!created.ok) return created;

  const [tenant] = await db
    .select({ name: tenants.name, defaultLocale: tenants.defaultLocale })
    .from(tenants)
    .where(eq(tenants.id, input.tenantId));
  if (!tenant) return { ok: false, code: 'tenant_not_found' };

  const email = await renderInviteEmail({
    platformName: env.PLATFORM_NAME,
    tenantName: tenant.name,
    role: input.role,
    acceptUrl: platformUrl(`/invite/${created.token}`),
    expiresAt: created.expiresAt,
    locale: tenant.defaultLocale,
  });
  const sent = await sendEmail({ to: input.email, ...email });
  return sent.ok ? { ok: true, email: input.email } : { ok: false, code: 'email_failed' };
}

/** Re-send = issue a fresh token for the same tenant/email/role (the old one is revoked). */
export async function resendInvitation(
  invitationId: string,
  invitedBy: string,
): Promise<InviteAndEmailResult> {
  const [existing] = await db
    .select({ tenantId: invitations.tenantId, email: invitations.email, role: invitations.role })
    .from(invitations)
    .where(and(eq(invitations.id, invitationId), isNull(invitations.acceptedAt)));
  if (!existing) return { ok: false, code: 'not_found' };
  return inviteAndEmail({ ...existing, invitedBy });
}
