import { isLocale, type Locale } from './locales';

/**
 * Which locale to send a visitor to when the URL doesn't name one: their last explicit choice
 * (cookie), then the browser's languages (Accept-Language, by q-value), then the site's default.
 * Always one of `enabled`. A small parser instead of the `negotiator` dependency (PLAN §3).
 */
export function parseAcceptLanguage(header: string | null): string[] {
  if (!header) return [];
  return header
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((l) => l.tag && l.tag !== '*' && l.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((l) => l.tag);
}

export function negotiateLocale(input: {
  cookie: string | null | undefined;
  acceptLanguage: string | null;
  enabled: readonly Locale[];
  fallback: Locale;
}): Locale {
  const { cookie, acceptLanguage, enabled, fallback } = input;
  if (isLocale(cookie) && enabled.includes(cookie)) return cookie;
  for (const tag of parseAcceptLanguage(acceptLanguage)) {
    const primary = tag.split('-')[0];
    if (isLocale(primary) && enabled.includes(primary)) return primary;
  }
  return enabled.includes(fallback) ? fallback : (enabled[0] ?? fallback);
}
