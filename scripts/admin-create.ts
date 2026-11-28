/**
 * Creates (or promotes) the platform super admin. The only code path that sets platformRole.
 *
 *   pnpm admin:create --email you@example.com [--name "Jane"] [--password ...]
 *
 * Without --password, a random one is generated and printed once.
 */
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { passwordSchema } from '@/config/auth';
import { db, pool } from '@/db';
import { user } from '@/db/schema';
import { createCredentialUserInTx, hashPassword } from '@/lib/invitations/credential-user';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    password: { type: 'string' },
  },
});

const email = z.email().safeParse(values.email?.trim().toLowerCase());
if (!email.success) {
  console.error(
    'Usage: pnpm admin:create --email you@example.com [--name "Jane"] [--password ...]',
  );
  process.exit(1);
}

const generated = !values.password;
const password = values.password ?? randomBytes(18).toString('base64url');
const validPassword = passwordSchema.safeParse(password);
if (!validPassword.success) {
  console.error(validPassword.error.issues[0]?.message);
  process.exit(1);
}

async function main(emailAddress: string) {
  const [existing] = await db.select().from(user).where(eq(user.email, emailAddress));

  if (existing) {
    await db.update(user).set({ platformRole: 'super_admin' }).where(eq(user.id, existing.id));
    console.log(`Promoted existing user ${emailAddress} to super_admin (password unchanged).`);
    return;
  }

  const passwordHash = await hashPassword(password);
  await db.transaction((tx) =>
    createCredentialUserInTx(tx, {
      email: emailAddress,
      name: values.name?.trim() || 'Platform admin',
      passwordHash,
      emailVerified: true,
      platformRole: 'super_admin',
    }),
  );

  console.log(`Created super admin ${emailAddress}.`);
  if (generated) console.log(`Generated password (shown once): ${password}`);
}

main(email.data)
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
