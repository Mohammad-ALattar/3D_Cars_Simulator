import { z } from 'zod';

/**
 * Server-side environment. Parsed once at module load; `src/instrumentation.ts` imports this
 * so a misconfigured deployment fails at boot instead of on the first request.
 *
 * Not marked `server-only` because CLI scripts (seed, admin:create, drizzle-kit) import it too.
 * Never import it from a client component.
 */
const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

export const R2_KEYS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_URL',
] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    DATABASE_URL: z.url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),

    BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
    BETTER_AUTH_URL: z.url(),

    PLATFORM_ROOT_DOMAIN: z
      .string()
      .min(1)
      .regex(/^[a-z0-9.-]+(:\d+)?$/, 'PLATFORM_ROOT_DOMAIN must be a bare host, e.g. example.com')
      .transform((value) => value.toLowerCase()),
    PLATFORM_NAME: z.string().min(1),

    // Platform site (Phase 3). The demo tenant behind /demo and the "Try it" section; unset, missing
    // or suspended → no demo link and /demo 404s. Request-access emails go to PLATFORM_LEADS_EMAIL;
    // unset → the request is stored and the email skipped (logged).
    DEMO_TENANT_SLUG: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
        .optional(),
    ),
    PLATFORM_LEADS_EMAIL: z.preprocess(emptyToUndefined, z.email().optional()),

    // Cloudflare R2 (S3 API) for tenant uploads (gallery, logos). All five or none. Required in
    // production; without them development uses the local driver (.uploads/, never in production).
    R2_ACCOUNT_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_BUCKET: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    /** Public base URL of the bucket (custom domain or r2.dev), no trailing slash. */
    R2_PUBLIC_URL: z.preprocess(emptyToUndefined, z.url().optional()),

    RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    EMAIL_FROM: z.preprocess(emptyToUndefined, z.string().min(3).optional()),

    // Cloudflare Turnstile. Outside production the official always-pass test keys are the default.
    TURNSTILE_SITE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    TURNSTILE_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),

    // Development only (e2e): CSP violation reports are appended here as JSON lines, so a test run
    // can assert there were none. Ignored in production (reports are logged there).
    CSP_REPORT_FILE: z.preprocess(emptyToUndefined, z.string().optional()),

    // Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`. Unset: cron routes answer 503.
    CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(16).optional()),

    // Set by Vercel. Previews run on *.vercel.app (no wildcard subdomains): see routing.ts.
    VERCEL_ENV: z.preprocess(
      emptyToUndefined,
      z.enum(['production', 'preview', 'development']).optional(),
    ),
    VERCEL_URL: z.preprocess(emptyToUndefined, z.string().optional()),
    VERCEL_BRANCH_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  })
  .superRefine((env, ctx) => {
    const r2 = R2_KEYS.filter((key) => env[key] !== undefined);
    if (r2.length > 0 && r2.length < R2_KEYS.length) {
      for (const key of R2_KEYS.filter((k) => env[k] === undefined))
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required with the other R2_* settings`,
        });
    }
    // The dev mail transport, Turnstile test keys and the local upload driver must be impossible
    // in production.
    if (env.NODE_ENV !== 'production') return;
    if (r2.length === 0) {
      for (const key of R2_KEYS)
        ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required in production` });
    }
    for (const key of [
      'RESEND_API_KEY',
      'EMAIL_FROM',
      'TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required in production` });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(withPreviewDefaults(raw));
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${details}`);
  }
  return result.data;
}

/** On Vercel previews, BETTER_AUTH_URL defaults to the stable branch URL when not set explicitly. */
function withPreviewDefaults(raw: Record<string, string | undefined>) {
  if (raw.VERCEL_ENV !== 'preview' || raw.BETTER_AUTH_URL) return raw;
  const host = raw.VERCEL_BRANCH_URL || raw.VERCEL_URL;
  return host ? { ...raw, BETTER_AUTH_URL: `https://${host}` } : raw;
}

/** Preview deployment origins (both the per-deployment and the branch URL). */
export function previewOrigins(e: Pick<Env, 'VERCEL_ENV' | 'VERCEL_URL' | 'VERCEL_BRANCH_URL'>) {
  if (e.VERCEL_ENV !== 'preview') return [];
  return [e.VERCEL_URL, e.VERCEL_BRANCH_URL]
    .filter((h): h is string => Boolean(h))
    .map((h) => `https://${h}`);
}

export const env = parseEnv(process.env);
