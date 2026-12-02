import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { db } from '@/db';
import { rateLimits } from '@/db/schema';
import { consumeRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { UNKNOWN_CLIENT } from '@/lib/rate-limit/client-ip';

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

/** Fixed-window limits for public actions, against the real table (src/lib/rate-limit). */
describe('consumeRateLimit', () => {
  const rule = RATE_LIMITS.lead; // 5 per 10 minutes

  it('allows the limit, blocks the next one with a retry delay, and resets with the window', async () => {
    const scope = `tenant-${randomUUID()}`;
    const t0 = new Date('2026-12-01T10:00:00Z');
    for (let i = 0; i < rule.limit; i++) {
      expect(await consumeRateLimit('lead', scope, '203.0.113.7', rule, t0)).toEqual({ ok: true });
    }
    const blocked = await consumeRateLimit(
      'lead',
      scope,
      '203.0.113.7',
      rule,
      new Date(t0.getTime() + 60_000),
    );
    expect(blocked).toEqual({ ok: false, retryAfterMs: rule.windowMs - 60_000 });

    // Another client or another tenant has its own budget.
    expect((await consumeRateLimit('lead', scope, '203.0.113.8', rule, t0)).ok).toBe(true);
    expect((await consumeRateLimit('lead', `${scope}-b`, '203.0.113.7', rule, t0)).ok).toBe(true);

    // A new window starts fresh.
    const later = new Date(t0.getTime() + rule.windowMs + 1);
    expect((await consumeRateLimit('lead', scope, '203.0.113.7', rule, later)).ok).toBe(true);
  });

  it('gives the shared unknown bucket a tenth of the allowance (at least one)', async () => {
    const scope = `tenant-${randomUUID()}`;
    const t0 = new Date('2026-12-01T11:00:00Z');
    expect((await consumeRateLimit('lead', scope, UNKNOWN_CLIENT, rule, t0)).ok).toBe(true);
    expect((await consumeRateLimit('lead', scope, UNKNOWN_CLIENT, rule, t0)).ok).toBe(false);
  });

  it('is atomic under concurrency: exactly the limit gets through', async () => {
    const scope = `tenant-${randomUUID()}`;
    const t0 = new Date('2026-12-01T12:00:00Z');
    const results = await Promise.all(
      Array.from({ length: 12 }, () => consumeRateLimit('lead', scope, '203.0.113.9', rule, t0)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(rule.limit);
  });

  it('stores a hash, never the raw IP or scope', async () => {
    const scope = `tenant-${randomUUID()}`;
    await consumeRateLimit('lead', scope, '203.0.113.10', rule, new Date());
    const rows = await db.select().from(rateLimits);
    expect(rows.some((r) => r.key.includes('203.0.113.10') || r.key.includes(scope))).toBe(false);
    expect(rows.every((r) => /^[0-9a-f]{64}$/.test(r.key))).toBe(true);
  });
});
