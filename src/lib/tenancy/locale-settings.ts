import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { tenants } from '@/db/schema';
import { TtlLru, WindowBudget } from '@/lib/ttl-lru';

import { type LocaleSettings } from './routing';

/**
 * A tenant's site languages for the proxy (routing needs them before any page renders). Cached in a
 * bounded LRU: 60 s for a tenant, 5 min for an unknown slug. Cache misses have a budget, so random
 * subdomains can't turn into a flood of queries; over budget, routing falls back to all locales
 * (the page itself then 404s an unknown tenant). A settings change shows within a minute.
 *
 * Not 'server-only': the proxy imports it, and `server-only` throws outside React's server build.
 */
const FOUND_TTL = 60_000;
const UNKNOWN_TTL = 5 * 60_000;

const cache = new TtlLru<string, LocaleSettings | null>(1000);
const misses = new WindowBudget(100, 1000);

export async function tenantLocaleSettings(slug: string): Promise<LocaleSettings | null> {
  const hit = cache.get(slug);
  if (hit !== undefined) return hit;
  if (!misses.take()) return null;
  const [row] = await db
    .select({ defaultLocale: tenants.defaultLocale, enabledLocales: tenants.enabledLocales })
    .from(tenants)
    .where(eq(tenants.slug, slug));
  const settings = row ? { enabled: row.enabledLocales, default: row.defaultLocale } : null;
  cache.set(slug, settings, settings ? FOUND_TTL : UNKNOWN_TTL);
  return settings;
}
