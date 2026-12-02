import 'server-only';

import { randomBytes } from 'node:crypto';

import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import sharp from 'sharp';

import { type Configuration } from '@/config/domain';
import { db } from '@/db';
import { sharedDesigns, tenants, type LeadSummaryLine } from '@/db/schema';
import { type Locale } from '@/i18n/locales';
import { getStorage, type StorageDriver } from '@/lib/storage';
import { designKey, isTenantTmpKey } from '@/lib/storage/keys';
import { UPLOAD_LIMITS } from '@/lib/storage/limits';
import { bestEffortDelete } from '@/lib/uploads/service';

import { SHARE_TTL_MS, SNAPSHOT_HEIGHT, SNAPSHOT_WIDTH, shareStatus } from './rules';

/**
 * Shared designs (PLAN D15). Ids are 16 random bytes (base64url); the tenant always comes from the
 * caller (the proxy-set host), never from input. Snapshots arrive through the upload pipeline
 * (presigned PUT of exactly the declared size to tmp/) and are accepted only as a 1200x630 WebP,
 * then re-encoded, so no client bytes are served as-is.
 */

export const newShareId = () => randomBytes(16).toString('base64url');

export type SnapshotError = 'invalid_key' | 'missing' | 'invalid_snapshot';

/** Validates a tenant's tmp upload as the snapshot and stores it; the tmp object is always deleted. */
export async function takeSnapshot(
  tenantId: string,
  tmpKey: string,
  shareId: string,
  storage: StorageDriver = getStorage(),
): Promise<{ ok: true; key: string } | { ok: false; code: SnapshotError }> {
  if (!isTenantTmpKey(tmpKey, tenantId)) return { ok: false, code: 'invalid_key' };
  const bytes = await storage.get(tmpKey);
  if (!bytes) return { ok: false, code: 'missing' };
  try {
    if (bytes.byteLength > UPLOAD_LIMITS.design.maxBytes) {
      return { ok: false, code: 'invalid_snapshot' };
    }
    const image = sharp(bytes, { limitInputPixels: SNAPSHOT_WIDTH * SNAPSHOT_HEIGHT });
    const meta = await image.metadata();
    // Exactly what captureSnapshot produces: one still WebP frame, 1200x630. Nothing is resized.
    if (
      meta.format !== 'webp' ||
      meta.width !== SNAPSHOT_WIDTH ||
      meta.height !== SNAPSHOT_HEIGHT ||
      (meta.pages ?? 1) !== 1
    ) {
      return { ok: false, code: 'invalid_snapshot' };
    }
    const webp = await image.webp({ quality: 85 }).toBuffer();
    const key = designKey(tenantId, shareId);
    await storage.put(key, webp, 'image/webp');
    return { ok: true, key };
  } catch {
    // Not decodable (or over the pixel limit): not a snapshot.
    return { ok: false, code: 'invalid_snapshot' };
  } finally {
    await bestEffortDelete(storage, [tmpKey]);
  }
}

export interface NewShare {
  id: string;
  tenantId: string;
  configuration: Configuration;
  summaryByLocale: Partial<Record<Locale, LeadSummaryLine[]>>;
  locale: Locale;
  snapshotKey: string | null;
  leadId: string | null;
}

export async function insertShare(share: NewShare) {
  await db.insert(sharedDesigns).values(share);
  return share.id;
}

/** A share of the tenant on this host, with its status; another tenant's id reads as missing. */
export async function getShare(id: string, tenantSlug: string, now = new Date()) {
  const [row] = await db
    .select({
      id: sharedDesigns.id,
      tenantId: sharedDesigns.tenantId,
      configuration: sharedDesigns.configuration,
      summaryByLocale: sharedDesigns.summaryByLocale,
      locale: sharedDesigns.locale,
      snapshotKey: sharedDesigns.snapshotKey,
      leadId: sharedDesigns.leadId,
      createdAt: sharedDesigns.createdAt,
    })
    .from(sharedDesigns)
    .innerJoin(tenants, eq(tenants.id, sharedDesigns.tenantId))
    .where(and(eq(sharedDesigns.id, id), eq(tenants.slug, tenantSlug)));
  const status = shareStatus(row ?? null, now);
  return status === 'ok' && row ? { status, share: row } : { status, share: null };
}

/**
 * Daily cleanup (cron): deletes expired anonymous shares and their snapshots, in batches. Object
 * deletes are best-effort (logged); the row goes either way, so a link never comes back.
 */
export async function deleteExpiredShares(
  now = new Date(),
  storage: StorageDriver = getStorage(),
  batch = 500,
) {
  const cutoff = new Date(now.getTime() - SHARE_TTL_MS);
  let deleted = 0;
  for (;;) {
    const rows = await db
      .select({ id: sharedDesigns.id, snapshotKey: sharedDesigns.snapshotKey })
      .from(sharedDesigns)
      .where(and(isNull(sharedDesigns.leadId), lt(sharedDesigns.createdAt, cutoff)))
      .limit(batch);
    if (rows.length === 0) break;
    await bestEffortDelete(
      storage,
      rows.flatMap((r) => (r.snapshotKey ? [r.snapshotKey] : [])),
    );
    await db.delete(sharedDesigns).where(
      inArray(
        sharedDesigns.id,
        rows.map((r) => r.id),
      ),
    );
    deleted += rows.length;
    if (rows.length < batch) break;
  }
  return deleted;
}
