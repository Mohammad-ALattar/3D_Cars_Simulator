import { randomUUID } from 'node:crypto';

import { like } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { db, pool } from '@/db';
import { rateLimit } from '@/db/schema';
import { auth } from '@/lib/auth';

// Vitest runs with NODE_ENV=test, i.e. "outside dev": the limiter must be on.
const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.7`;

afterAll(async () => {
  await db.delete(rateLimit).where(like(rateLimit.key, `%${ip}%`));
  await pool.end();
});

describe('Better Auth rate limiting', () => {
  it('is enabled outside development and persisted in Postgres', async () => {
    expect(process.env.NODE_ENV).not.toBe('development');

    const attempt = () =>
      auth.handler(
        new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: process.env.BETTER_AUTH_URL ?? '',
            'x-forwarded-for': ip,
          },
          body: JSON.stringify({
            email: `nobody-${randomUUID()}@example.test`,
            password: 'wrong-password',
          }),
        }),
      );

    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await attempt()).status);

    expect(statuses).toContain(429);
    const stored = await db
      .select()
      .from(rateLimit)
      .where(like(rateLimit.key, `%${ip}%`));
    expect(stored.length).toBeGreaterThan(0);
  });
});
