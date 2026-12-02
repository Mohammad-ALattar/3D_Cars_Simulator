import 'server-only';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { rateLimits } from '@/db/schema';
import { env } from '@/env';

import { clientIp, UNKNOWN_CLIENT } from './client-ip';

/**
 * Fixed-window rate limits for public actions (docs/ENGINEERING.md §3), stored in Postgres (no
 * Redis dependency). One atomic upsert per check. Like Better Auth's limiter, it is off in
 * development (`next dev`, where e2e runs); unit and integration tests exercise it directly.
 */
export const RATE_LIMITS = {
  lead: { limit: 5, windowMs: 10 * 60_000 },
  requestAccess: { limit: 3, windowMs: 60 * 60_000 },
  cspReport: { limit: 60, windowMs: 60_000 },
  /** Snapshot uploads for shared designs (their own budget, separate from creating shares). */
  designUpload: { limit: 10, windowMs: 60 * 60_000 },
  share: { limit: 20, windowMs: 60 * 60_000 },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}
export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

/** Clients without a trusted IP share one bucket; it gets a tenth of the normal allowance. */
const UNKNOWN_SHARE = 0.1;

const hashKey = (parts: string[]) =>
  createHash('sha256').update(parts.join('\u0000')).digest('hex');

export async function consumeRateLimit(
  action: string,
  scope: string,
  ip: string,
  rule: RateLimitRule,
  now = new Date(),
): Promise<RateLimitResult> {
  const limit =
    ip === UNKNOWN_CLIENT ? Math.max(1, Math.floor(rule.limit * UNKNOWN_SHARE)) : rule.limit;
  const windowStart = new Date(now.getTime() - rule.windowMs);
  const key = hashKey([action, scope, ip]);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.windowStart} <= ${windowStart} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${rateLimits.windowStart} <= ${windowStart} then ${now} else ${rateLimits.windowStart} end`,
      },
    })
    .returning({ count: rateLimits.count, windowStart: rateLimits.windowStart });

  // Keep the table small: about one check in a hundred prunes rows idle for a day.
  if (Math.random() < 0.01) {
    await db
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, new Date(now.getTime() - 86_400_000)));
  }

  if (!row || row.count <= limit) return { ok: true };
  return {
    ok: false,
    retryAfterMs: Math.max(0, row.windowStart.getTime() + rule.windowMs - now.getTime()),
  };
}

/** The request's client IP from trusted headers only (see client-ip.ts). */
export async function requestClientIp(): Promise<string> {
  const ip = clientIp(await headers(), {
    nodeEnv: env.NODE_ENV,
    onVercel: env.VERCEL_ENV !== undefined,
  });
  if (ip === UNKNOWN_CLIENT && env.NODE_ENV === 'production') {
    console.warn('[rate-limit] no trusted client IP header; using the shared "unknown" bucket');
  }
  return ip;
}

/** For Turnstile's optional `remoteip`: only a real address, never the shared bucket name. */
export const trustedIp = (ip: string) => (ip === UNKNOWN_CLIENT ? null : ip);

/** Rate limit a public action for the current request (off under `next dev`). */
export async function limitRequest(
  action: keyof typeof RATE_LIMITS,
  scope: string,
  ip: string,
): Promise<RateLimitResult> {
  if (env.NODE_ENV === 'development') return { ok: true };
  return consumeRateLimit(action, scope, ip, RATE_LIMITS[action]);
}
