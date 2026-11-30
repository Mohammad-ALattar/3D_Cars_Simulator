import 'server-only';

import { and, eq, gt, isNull, sql } from 'drizzle-orm';

import { type MembershipRole } from '@/config/domain';
import { isUniqueViolation } from '@/db/errors';
import { db, type Tx } from '@/db';
import { account, invitations, memberships, tenants, user } from '@/db/schema';

import { createCredentialUserInTx, hashPassword, verifyPassword } from './credential-user';
import {
  generateInviteToken,
  hashInviteToken,
  INVITE_TTL_MS,
  invitationState,
  isWellFormedInviteToken,
  type InvitationState,
} from './token';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// ─── Create / revoke (super admin) ─────────────────────────────────────────────

export type CreateInvitationResult =
  | { ok: true; token: string; invitationId: string; expiresAt: Date }
  | { ok: false; code: 'tenant_not_found' | 'already_member' };

/**
 * Creates an invitation and returns the raw token (to be emailed, never stored).
 * Any open invitation for the same tenant + email is revoked in the same transaction,
 * which is also how "re-send" works (the raw token of the old one is unrecoverable).
 */
export async function createInvitation(input: {
  tenantId: string;
  email: string;
  role: MembershipRole;
  invitedBy: string | null;
  now?: Date;
}): Promise<CreateInvitationResult> {
  const email = normalizeEmail(input.email);
  const now = input.now ?? new Date();
  const { token, tokenHash } = generateInviteToken();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);

  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.id, input.tenantId));
    if (!tenant) return { ok: false, code: 'tenant_not_found' } as const;

    const [existingMember] = await tx
      .select({ userId: memberships.userId })
      .from(memberships)
      .innerJoin(user, eq(user.id, memberships.userId))
      .where(and(eq(memberships.tenantId, input.tenantId), eq(user.email, email)));
    if (existingMember) return { ok: false, code: 'already_member' } as const;

    await tx
      .update(invitations)
      .set({ revokedAt: now })
      .where(
        and(
          eq(invitations.tenantId, input.tenantId),
          eq(invitations.email, email),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
        ),
      );

    const [created] = await tx
      .insert(invitations)
      .values({
        tenantId: input.tenantId,
        email,
        role: input.role,
        tokenHash,
        expiresAt,
        invitedBy: input.invitedBy,
        createdAt: now,
      })
      .returning({ id: invitations.id });
    if (!created) throw new Error('Failed to create invitation');

    return { ok: true, token, invitationId: created.id, expiresAt } as const;
  });
}

export async function revokeInvitation(invitationId: string): Promise<boolean> {
  const rows = await db
    .update(invitations)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invitations.id, invitationId),
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
      ),
    )
    .returning({ id: invitations.id });
  return rows.length > 0;
}

// ─── Look up (invite page) ────────────────────────────────────────────────────

export type InvitationLookup =
  | { found: false }
  | {
      found: true;
      state: InvitationState;
      email: string;
      role: MembershipRole;
      tenantName: string;
      expiresAt: Date;
      hasAccount: boolean;
    };

export async function findInvitationByToken(token: string): Promise<InvitationLookup> {
  if (!isWellFormedInviteToken(token)) return { found: false };

  const [row] = await db
    .select({
      email: invitations.email,
      role: invitations.role,
      expiresAt: invitations.expiresAt,
      acceptedAt: invitations.acceptedAt,
      revokedAt: invitations.revokedAt,
      tenantName: tenants.name,
    })
    .from(invitations)
    .innerJoin(tenants, eq(tenants.id, invitations.tenantId))
    .where(eq(invitations.tokenHash, hashInviteToken(token)));
  if (!row) return { found: false };

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, row.email));

  return {
    found: true,
    state: invitationState(row),
    email: row.email,
    role: row.role,
    tenantName: row.tenantName,
    expiresAt: row.expiresAt,
    hasAccount: Boolean(existing),
  };
}

// ─── Accept ───────────────────────────────────────────────────────────────────

export type AcceptInvitationResult =
  | { ok: true; userId: string; tenantId: string; email: string; createdUser: boolean }
  | {
      ok: false;
      code:
        | 'invalid'
        | 'expired'
        | 'revoked'
        | 'accepted'
        | 'name_required'
        | 'wrong_password'
        | 'conflict';
    };

class AcceptAbort extends Error {
  constructor(readonly code: Extract<AcceptInvitationResult, { ok: false }>['code']) {
    super(code);
  }
}

/**
 * Accepts an invitation. Single-use under concurrency: the invitation is claimed with
 * `UPDATE … WHERE accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()` as the first
 * statement of the transaction, so exactly one concurrent caller gets the row.
 *
 * - New email: the user + credential account are created through Better Auth's internal adapter,
 *   bound to this same Drizzle transaction (public sign-up is disabled, so `signUpEmail` would refuse).
 * - Existing user: the password must match their current one; only a membership is added.
 */
export async function acceptInvitation(input: {
  token: string;
  password: string;
  name?: string;
}): Promise<AcceptInvitationResult> {
  if (!isWellFormedInviteToken(input.token)) return { ok: false, code: 'invalid' };
  const tokenHash = hashInviteToken(input.token);

  const [pre] = await db
    .select({ email: invitations.email })
    .from(invitations)
    .where(eq(invitations.tokenHash, tokenHash));
  if (!pre) return { ok: false, code: 'invalid' };

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, pre.email));

  // Expensive work (scrypt) happens before the transaction to keep it short.
  let passwordHash: string | null = null;
  if (existingUser) {
    const [credential] = await db
      .select({ password: account.password })
      .from(account)
      .where(and(eq(account.userId, existingUser.id), eq(account.providerId, 'credential')));
    const valid =
      credential?.password != null && (await verifyPassword(credential.password, input.password));
    if (!valid) return { ok: false, code: 'wrong_password' };
  } else {
    if (!input.name?.trim()) return { ok: false, code: 'name_required' };
    passwordHash = await hashPassword(input.password);
  }

  try {
    return await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(invitations)
        .set({ acceptedAt: new Date() })
        .where(
          and(
            eq(invitations.tokenHash, tokenHash),
            isNull(invitations.acceptedAt),
            isNull(invitations.revokedAt),
            gt(invitations.expiresAt, sql`now()`),
          ),
        )
        .returning({
          id: invitations.id,
          tenantId: invitations.tenantId,
          email: invitations.email,
          role: invitations.role,
        });

      if (!claimed) throw new AcceptAbort(await stateAfterFailedClaim(tx, tokenHash));

      let userId: string;
      if (existingUser) {
        userId = existingUser.id;
      } else {
        if (!passwordHash || !input.name) throw new Error('unreachable: missing new-user data');
        userId = await createCredentialUserInTx(tx, {
          email: claimed.email,
          name: input.name.trim(),
          passwordHash,
          // The invite link proved control of the inbox.
          emailVerified: true,
        });
      }

      await tx
        .insert(memberships)
        .values({ userId, tenantId: claimed.tenantId, role: claimed.role })
        .onConflictDoNothing();

      return {
        ok: true,
        userId,
        tenantId: claimed.tenantId,
        email: claimed.email,
        createdUser: !existingUser,
      } as const;
    });
  } catch (error) {
    if (error instanceof AcceptAbort) return { ok: false, code: error.code };
    // Unique violation: the same email was registered concurrently by another invitation.
    if (isUniqueViolation(error, 'user_email_unique')) return { ok: false, code: 'conflict' };
    throw error;
  }
}

async function stateAfterFailedClaim(
  tx: Tx,
  tokenHash: string,
): Promise<'expired' | 'revoked' | 'accepted' | 'invalid'> {
  const [row] = await tx
    .select({
      acceptedAt: invitations.acceptedAt,
      revokedAt: invitations.revokedAt,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .where(eq(invitations.tokenHash, tokenHash));
  if (!row) return 'invalid';
  const state = invitationState(row);
  // A pending state here means a concurrent accept won and hasn't committed yet.
  return state === 'pending' ? 'accepted' : state;
}
