import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/config/auth';
import { LOCALES } from '@/i18n/locales';
import { PLATFORM_ROLES } from '@/config/domain';
import { db } from '@/db';
import * as authSchema from '@/db/schema/auth';
import { env, previewOrigins } from '@/env';

/**
 * Better Auth config. Also read by the Better Auth CLI (`pnpm auth:generate`) to generate
 * src/db/schema/auth.ts, so keep it importable outside Next (no `server-only` here).
 */
export const authOptions = {
  appName: env.PLATFORM_NAME,
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.BETTER_AUTH_URL, ...previewOrigins(env)],
  database: drizzleAdapter(db, { provider: 'pg', schema: authSchema, transaction: true }),
  emailAndPassword: {
    enabled: true,
    // D9: invite-only. Users are created by the invitation flow and `pnpm admin:create`.
    disableSignUp: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
  user: {
    additionalFields: {
      platformRole: {
        type: [...PLATFORM_ROLES],
        required: false,
        // Never settable through the client or the HTTP API. Only `pnpm admin:create` sets it.
        input: false,
      },
      /** Dashboard language (PLAN D6); null = the shop's default. Set by our own action only. */
      locale: {
        type: [...LOCALES],
        required: false,
        input: false,
      },
    },
  },
  rateLimit: {
    // Built-in limiter stays on everywhere except local development.
    enabled: env.NODE_ENV !== 'development',
    // Memory storage is per-instance and useless on serverless; persist to Postgres.
    storage: 'database',
  },
  advanced: {
    database: { generateId: 'uuid' },
  },
  plugins: [nextCookies()],
} satisfies Parameters<typeof betterAuth>[0];

export const auth = betterAuth(authOptions);

export type Session = typeof auth.$Infer.Session;
