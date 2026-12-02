/**
 * Shared designs (PLAN D15): pure rules, safe for the proxy, the server and tests.
 * - Ids are 16 random bytes, base64url: 22 characters, unguessable, never reused.
 * - A design linked to a lead never expires; an anonymous one expires 90 days after creation.
 */
import { LOCALES } from '@/i18n/locales';

export const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const SHARE_TTL_MS = 90 * 24 * 60 * 60_000;
/** Snapshot size: the share page image and its Open Graph image. */
export const SNAPSHOT_WIDTH = 1200;
export const SNAPSHOT_HEIGHT = 630;

export const isShareId = (id: string) => SHARE_ID_PATTERN.test(id);

export type ShareStatus = 'ok' | 'gone' | 'missing';

export function shareStatus(
  row: { leadId: string | null; createdAt: Date } | null,
  now: Date = new Date(),
): ShareStatus {
  if (!row) return 'missing';
  if (row.leadId === null && now.getTime() - row.createdAt.getTime() >= SHARE_TTL_MS) return 'gone';
  return 'ok';
}

const SHARE_PATH = new RegExp(`^/(?:${LOCALES.join('|')})/d/([^/]+)/?$`);

/** `/{locale}/d/{id}` → the share id, or null for any other path. */
export function sharePathId(pathname: string): string | null {
  const m = SHARE_PATH.exec(pathname);
  return m?.[1] ?? null;
}

/** The public path of a share page in `locale`. */
export const sharePath = (locale: string, id: string) => `/${locale}/d/${id}`;
