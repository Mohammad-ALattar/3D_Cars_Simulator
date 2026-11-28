import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { invitations, memberships, tenants, user } from '@/db/schema';
import { auth } from '@/lib/auth';
import { acceptInvitation, createInvitation, revokeInvitation } from '@/lib/invitations/service';

const createdTenantIds: string[] = [];
const createdEmails: string[] = [];

async function makeTenant() {
  const slug = `it-${randomUUID().slice(0, 8)}`;
  const [tenant] = await db
    .insert(tenants)
    .values({
      slug,
      name: `Integration ${slug}`,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning();
  if (!tenant) throw new Error('tenant insert failed');
  createdTenantIds.push(tenant.id);
  return tenant;
}

function makeEmail() {
  const email = `it-${randomUUID().slice(0, 8)}@example.test`;
  createdEmails.push(email);
  return email;
}

async function invite(tenantId: string, email: string) {
  const result = await createInvitation({ tenantId, email, role: 'owner', invitedBy: null });
  if (!result.ok) throw new Error(`invite failed: ${result.code}`);
  return result;
}

afterAll(async () => {
  if (createdEmails.length) await db.delete(user).where(inArray(user.email, createdEmails));
  if (createdTenantIds.length)
    await db.delete(tenants).where(inArray(tenants.id, createdTenantIds));
  await pool.end();
});

describe('public sign-up is disabled', () => {
  it('rejects auth.api.signUpEmail even server-side', async () => {
    const email = makeEmail();
    await expect(
      auth.api.signUpEmail({ body: { email, password: 'password-123456', name: 'X' } }),
    ).rejects.toMatchObject({ body: { code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' } });
    const rows = await db.select().from(user).where(eq(user.email, email));
    expect(rows).toHaveLength(0);
  });

  it('rejects the HTTP sign-up endpoint', async () => {
    const email = makeEmail();
    const res = await auth.handler(
      new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: process.env.BETTER_AUTH_URL ?? '' },
        body: JSON.stringify({ email, password: 'password-123456', name: 'X' }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('ignores platformRole sent through the API (input: false)', async () => {
    const email = makeEmail();
    const res = await auth.handler(
      new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: process.env.BETTER_AUTH_URL ?? '' },
        body: JSON.stringify({
          email,
          password: 'password-123456',
          name: 'X',
          platformRole: 'super_admin',
        }),
      }),
    );
    expect(res.ok).toBe(false);
    expect(await db.select().from(user).where(eq(user.email, email))).toHaveLength(0);
  });
});

describe('acceptInvitation', () => {
  it('creates the user server-side with sign-up disabled, and the user can sign in', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const { token } = await invite(tenant.id, email);

    const result = await acceptInvitation({
      token,
      password: 'correct-horse-battery',
      name: 'Owner',
    });
    expect(result).toMatchObject({ ok: true, tenantId: tenant.id, email, createdUser: true });

    const [created] = await db.select().from(user).where(eq(user.email, email));
    expect(created).toMatchObject({ emailVerified: true, platformRole: null });

    const member = await db.select().from(memberships).where(eq(memberships.tenantId, tenant.id));
    expect(member).toEqual([expect.objectContaining({ userId: created?.id, role: 'owner' })]);

    const signIn = await auth.api.signInEmail({
      body: { email, password: 'correct-horse-battery' },
    });
    expect(signIn.user.email).toBe(email);
  });

  it('is single-use under concurrency', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const { token } = await invite(tenant.id, email);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        acceptInvitation({ token, password: 'correct-horse-battery', name: 'Racer' }),
      ),
    );

    const winners = results.filter((r) => r.ok);
    expect(winners).toHaveLength(1);
    for (const loser of results.filter((r) => !r.ok)) {
      expect(['accepted', 'conflict']).toContain(loser.ok ? null : loser.code);
    }
    expect(await db.select().from(user).where(eq(user.email, email))).toHaveLength(1);
    expect(
      await db.select().from(memberships).where(eq(memberships.tenantId, tenant.id)),
    ).toHaveLength(1);
  });

  it('rolls back the claim when user creation fails', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const { token } = await invite(tenant.id, email);

    // Simulate a racing registration of the same email between the pre-check and the transaction.
    const realTransaction = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (fn) => {
      await db.insert(user).values({ email, name: 'Racer', emailVerified: false });
      return realTransaction(fn);
    });

    const result = await acceptInvitation({ token, password: 'correct-horse-battery', name: 'X' });
    spy.mockRestore();

    expect(result).toEqual({ ok: false, code: 'conflict' });
    const [inv] = await db.select().from(invitations).where(eq(invitations.tenantId, tenant.id));
    expect(inv?.acceptedAt).toBeNull();
  });

  it('writes the Better Auth user inside the same transaction (rolled back on failure)', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const { token } = await invite(tenant.id, email);

    const ctx = await auth.$context;
    const spy = vi
      .spyOn(ctx.internalAdapter, 'linkAccount')
      .mockRejectedValueOnce(new Error('boom after createUser'));

    await expect(
      acceptInvitation({ token, password: 'correct-horse-battery', name: 'X' }),
    ).rejects.toThrow('boom after createUser');
    spy.mockRestore();

    expect(await db.select().from(user).where(eq(user.email, email))).toHaveLength(0);
    const [inv] = await db.select().from(invitations).where(eq(invitations.tenantId, tenant.id));
    expect(inv?.acceptedAt).toBeNull();

    // Still acceptable afterwards.
    expect(
      await acceptInvitation({ token, password: 'correct-horse-battery', name: 'X' }),
    ).toMatchObject({
      ok: true,
    });
  });

  it('rejects revoked, already-accepted and unknown tokens', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const first = await invite(tenant.id, email);
    // Re-sending revokes the previous token.
    const second = await invite(tenant.id, email);

    expect(
      await acceptInvitation({ token: first.token, password: 'x'.repeat(12), name: 'A' }),
    ).toEqual({
      ok: false,
      code: 'revoked',
    });

    expect(await revokeInvitation(second.invitationId)).toBe(true);
    expect(
      await acceptInvitation({ token: second.token, password: 'x'.repeat(12), name: 'A' }),
    ).toEqual({
      ok: false,
      code: 'revoked',
    });

    expect(
      await acceptInvitation({ token: 'A'.repeat(43), password: 'x'.repeat(12), name: 'A' }),
    ).toEqual({ ok: false, code: 'invalid' });
  });

  it('rejects an expired invitation', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const past = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const result = await createInvitation({
      tenantId: tenant.id,
      email,
      role: 'owner',
      invitedBy: null,
      now: past,
    });
    if (!result.ok) throw new Error('invite failed');
    expect(
      await acceptInvitation({ token: result.token, password: 'x'.repeat(12), name: 'A' }),
    ).toEqual({ ok: false, code: 'expired' });
  });

  it('adds a membership to an existing user only with their current password', async () => {
    const tenantA = await makeTenant();
    const tenantB = await makeTenant();
    const email = makeEmail();

    const a = await invite(tenantA.id, email);
    await acceptInvitation({ token: a.token, password: 'first-password-1', name: 'Multi' });

    const b = await invite(tenantB.id, email);
    expect(await acceptInvitation({ token: b.token, password: 'wrong-password-1' })).toEqual({
      ok: false,
      code: 'wrong_password',
    });
    expect(await acceptInvitation({ token: b.token, password: 'first-password-1' })).toMatchObject({
      ok: true,
      createdUser: false,
    });

    const [u] = await db.select().from(user).where(eq(user.email, email));
    const rows = await db.select().from(memberships).where(eq(memberships.userId, u!.id));
    expect(rows.map((r) => r.tenantId).sort()).toEqual([tenantA.id, tenantB.id].sort());
  });

  it('refuses to invite an existing member', async () => {
    const tenant = await makeTenant();
    const email = makeEmail();
    const { token } = await invite(tenant.id, email);
    await acceptInvitation({ token, password: 'correct-horse-battery', name: 'Owner' });
    expect(
      await createInvitation({ tenantId: tenant.id, email, role: 'owner', invitedBy: null }),
    ).toEqual({ ok: false, code: 'already_member' });
  });
});
