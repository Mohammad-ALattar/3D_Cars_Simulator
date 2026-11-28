/**
 * THE ONLY MODULE ALLOWED TO IMPORT `@better-auth/core` (enforced by ESLint `no-restricted-imports`).
 *
 * Why an internal API: sign-up is invite-only (D9), so `emailAndPassword.disableSignUp` is on and
 * `auth.api.signUpEmail` refuses even server-side. Users are therefore created through Better Auth's
 * internal adapter (`createUser` + `linkAccount`), which keeps Better Auth's id generation, field
 * mapping and hooks. Those calls must commit or roll back together with our own writes
 * (claiming the invitation, adding the membership), so the adapter is bound to *our* Drizzle
 * transaction with `runWithAdapter`: internal-adapter writes resolve the adapter through
 * AsyncLocalStorage (`getCurrentAdapter`).
 *
 * Upgrade guard: `better-auth` and `@better-auth/core` are pinned to the exact same version, and
 * tests/integration/invitations.test.ts ("writes the Better Auth user inside the same transaction")
 * fails if a release stops honouring the bound adapter. Run `pnpm test:integration` on every bump.
 */
import { getCurrentAdapter, runWithAdapter } from '@better-auth/core/context';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import { type PlatformRole } from '@/config/domain';
import { type Tx } from '@/db';
import * as authSchema from '@/db/schema/auth';
import { auth } from '@/lib/auth';

export async function hashPassword(password: string): Promise<string> {
  return (await auth.$context).password.hash(password);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return (await auth.$context).password.verify({ hash, password });
}

/** Creates a Better Auth user + credential account inside `tx`. Returns the new user id. */
export async function createCredentialUserInTx(
  tx: Tx,
  data: {
    email: string;
    name: string;
    passwordHash: string;
    emailVerified: boolean;
    platformRole?: PlatformRole;
  },
): Promise<string> {
  const ctx = await auth.$context;
  const txAdapter = drizzleAdapter(tx, { provider: 'pg', schema: authSchema })(ctx.options);

  return runWithAdapter(txAdapter, async () => {
    // runWithAdapter silently falls back to the base adapter if AsyncLocalStorage is unavailable,
    // which would write outside the transaction. Refuse instead.
    if ((await getCurrentAdapter(ctx.adapter)) !== txAdapter) {
      throw new Error('Better Auth transaction adapter is not active');
    }
    const created = await ctx.internalAdapter.createUser(
      {
        email: data.email,
        name: data.name,
        emailVerified: data.emailVerified,
        // `input: false` only blocks client/API input; server code is the sole writer.
        ...(data.platformRole ? { platformRole: data.platformRole } : {}),
      },
      { method: data.platformRole ? 'admin' : 'email-password' },
    );
    await ctx.internalAdapter.linkAccount({
      userId: created.id,
      providerId: 'credential',
      accountId: created.id,
      password: data.passwordHash,
    });
    return created.id;
  });
}
