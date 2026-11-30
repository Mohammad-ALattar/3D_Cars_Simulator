import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Fixed-window counters for public actions (src/lib/rate-limit). `key` is a hash of the action,
 * tenant and client IP, never the raw IP. Rows older than a day are pruned opportunistically.
 */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
});
