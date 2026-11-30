import 'server-only';

import { type LocalizedText } from '@/i18n/localized';

import { randomUUID } from 'node:crypto';

import { and, eq, max, sql } from 'drizzle-orm';

import { type VehicleId } from '@/config/domain';
import { db } from '@/db';
import { galleryImages, tenants } from '@/db/schema';
import { getStorage, type StorageDriver } from '@/lib/storage';
import {
  ACCEPTED_MIME_TYPES,
  inspectImage,
  processGalleryImage,
  processLogo,
  UPLOAD_LIMITS,
  type UploadKind,
} from '@/lib/storage/images';
import { galleryKeys, isTenantTmpKey, logoKey, tmpKey } from '@/lib/storage/keys';

/**
 * Tenant uploads (PLAN §5, Phase 3 review): files never pass through a server action body.
 *  1. createUploadTicket: a short-lived presigned PUT for tmp/{tenantId}/{uuid}, exact size.
 *  2. The browser PUTs the file straight to storage.
 *  3. finalize*: the server reads the tmp object, checks the real format with sharp, writes the
 *     processed WebP files, inserts the row, and deletes the tmp object.
 * All functions take the tenant id from the caller's guard (requireTenant), never from input.
 */

export const MAX_GALLERY_IMAGES = 30;
const TICKET_TTL_SECONDS = 300;

export type UploadError =
  | 'invalid_type'
  | 'too_large'
  | 'empty'
  | 'invalid_key'
  | 'missing'
  | 'not_an_image'
  | 'unsupported_format'
  | 'too_many_pixels'
  | 'limit';

export async function createUploadTicket(
  tenantId: string,
  kind: UploadKind,
  file: { contentType: string; size: number },
  storage: StorageDriver = getStorage(),
) {
  if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(file.contentType)) {
    return { ok: false as const, code: 'invalid_type' as UploadError };
  }
  if (!Number.isInteger(file.size) || file.size <= 0)
    return { ok: false as const, code: 'empty' as UploadError };
  if (file.size > UPLOAD_LIMITS[kind].maxBytes)
    return { ok: false as const, code: 'too_large' as UploadError };
  if (kind === 'gallery' && (await countGallery(tenantId)) >= MAX_GALLERY_IMAGES) {
    return { ok: false as const, code: 'limit' as UploadError };
  }
  const key = tmpKey(tenantId, randomUUID());
  const put = await storage.presignPut(key, {
    contentType: file.contentType,
    contentLength: file.size,
    expiresInSeconds: TICKET_TTL_SECONDS,
  });
  return { ok: true as const, key, ...put };
}

async function countGallery(tenantId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(galleryImages)
    .where(eq(galleryImages.tenantId, tenantId));
  return row?.n ?? 0;
}

/** Reads and validates a tenant's tmp upload; the tmp object is always deleted afterwards. */
async function takeTmp(tenantId: string, key: string, kind: UploadKind, storage: StorageDriver) {
  if (!isTenantTmpKey(key, tenantId))
    return { ok: false as const, code: 'invalid_key' as UploadError };
  const bytes = await storage.get(key);
  if (!bytes) return { ok: false as const, code: 'missing' as UploadError };
  const check = await inspectImage(bytes, kind);
  if (!check.ok) {
    await bestEffortDelete(storage, [key]);
    return { ok: false as const, code: check.code as UploadError };
  }
  return { ok: true as const, bytes };
}

export async function bestEffortDelete(storage: StorageDriver, keys: string[]) {
  await Promise.all(
    keys.map((key) =>
      storage.delete(key).catch((error: unknown) => {
        // Left for the lifecycle rule (tmp/) or a later cleanup; never fails the request.
        console.error('[uploads] delete failed', key, error);
      }),
    ),
  );
}

class GalleryFullError extends Error {}

export async function finalizeGalleryUpload(
  tenantId: string,
  key: string,
  meta: { caption?: LocalizedText | null; vehicle?: VehicleId | null },
  storage: StorageDriver = getStorage(),
) {
  const tmp = await takeTmp(tenantId, key, 'gallery', storage);
  if (!tmp.ok) return tmp;
  try {
    const { large, thumb } = await processGalleryImage(tmp.bytes);
    const id = randomUUID();
    const keys = galleryKeys(tenantId, id);
    await Promise.all([
      storage.put(keys.large, large.buffer, 'image/webp'),
      storage.put(keys.thumb, thumb.buffer, 'image/webp'),
    ]);
    try {
      const row = await db.transaction(async (tx) => {
        // Serialises concurrent finalizes of one tenant, so the limit holds under races.
        await tx.execute(
          sql`select 1 from ${tenants} where ${tenants.id} = ${tenantId} for update`,
        );
        const [count] = await tx
          .select({ n: sql<number>`count(*)::int`, last: max(galleryImages.sortOrder) })
          .from(galleryImages)
          .where(eq(galleryImages.tenantId, tenantId));
        if ((count?.n ?? 0) >= MAX_GALLERY_IMAGES) throw new GalleryFullError();
        const [inserted] = await tx
          .insert(galleryImages)
          .values({
            id,
            tenantId,
            url: storage.publicUrl(keys.large),
            thumbUrl: storage.publicUrl(keys.thumb),
            width: large.width,
            height: large.height,
            caption: nonEmpty(meta.caption),
            vehicle: meta.vehicle ?? null,
            sortOrder: (count?.last ?? -1) + 1,
          })
          .returning();
        if (!inserted) throw new Error('gallery insert returned no row');
        return inserted;
      });
      return { ok: true as const, image: row };
    } catch (error) {
      await bestEffortDelete(storage, [keys.large, keys.thumb]);
      if (error instanceof GalleryFullError)
        return { ok: false as const, code: 'limit' as UploadError };
      throw error;
    }
  } finally {
    await bestEffortDelete(storage, [key]);
  }
}

/** Storage key behind one of our public URLs (null for anything else, e.g. external logos). */
export function keyFromPublicUrl(storage: StorageDriver, url: string | null): string | null {
  if (!url) return null;
  const prefix = storage.publicUrl('');
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

/** New logo: processed, stored, set on the tenant's brand; the previous one is cleaned up. */
export async function finalizeLogoUpload(
  tenantId: string,
  key: string,
  storage: StorageDriver = getStorage(),
) {
  const tmp = await takeTmp(tenantId, key, 'logo', storage);
  if (!tmp.ok) return tmp;
  try {
    const logo = await processLogo(tmp.bytes);
    const newKey = logoKey(tenantId, randomUUID());
    await storage.put(newKey, logo.buffer, 'image/webp');
    const url = storage.publicUrl(newKey);
    const previous = await setLogoUrl(tenantId, url);
    const oldKey = keyFromPublicUrl(storage, previous);
    if (oldKey) await bestEffortDelete(storage, [oldKey]);
    return { ok: true as const, url };
  } finally {
    await bestEffortDelete(storage, [key]);
  }
}

/** Sets (or clears) brand.logoUrl; returns the previous URL. */
async function setLogoUrl(tenantId: string, url: string | null): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .select({ brand: tenants.brand })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .for('update');
    if (!tenant) throw new Error('Tenant not found');
    await tx
      .update(tenants)
      .set({ brand: { ...tenant.brand, logoUrl: url } })
      .where(eq(tenants.id, tenantId));
    return tenant.brand.logoUrl;
  });
}

/** Removes the logo: database first, then best-effort storage cleanup. */
export async function removeLogo(tenantId: string, storage: StorageDriver = getStorage()) {
  const previous = await setLogoUrl(tenantId, null);
  const oldKey = keyFromPublicUrl(storage, previous);
  if (oldKey) await bestEffortDelete(storage, [oldKey]);
}

/** Deletes a photo: database first (the site stops showing it), then best-effort storage. */
export async function deleteGalleryImage(
  tenantId: string,
  imageId: string,
  storage: StorageDriver = getStorage(),
) {
  const [row] = await db
    .delete(galleryImages)
    .where(and(eq(galleryImages.id, imageId), eq(galleryImages.tenantId, tenantId)))
    .returning({ url: galleryImages.url, thumbUrl: galleryImages.thumbUrl });
  if (!row) return { ok: false as const };
  const keys = [row.url, row.thumbUrl]
    .map((u) => keyFromPublicUrl(storage, u))
    .filter((k): k is string => k !== null);
  await bestEffortDelete(storage, keys);
  return { ok: true as const };
}

/** New order for all of the tenant's photos, in one transaction. */
export async function reorderGallery(tenantId: string, orderedIds: string[]) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: galleryImages.id })
      .from(galleryImages)
      .where(eq(galleryImages.tenantId, tenantId));
    const current = new Set(rows.map((r) => r.id));
    const same =
      orderedIds.length === current.size &&
      new Set(orderedIds).size === orderedIds.length &&
      orderedIds.every((id) => current.has(id));
    if (!same) return { ok: false as const };
    for (const [i, id] of orderedIds.entries()) {
      await tx
        .update(galleryImages)
        .set({ sortOrder: i })
        .where(and(eq(galleryImages.id, id), eq(galleryImages.tenantId, tenantId)));
    }
    return { ok: true as const };
  });
}

/** Caption and vehicle tag of a photo (tenant-scoped). */
export async function updateGalleryImage(
  tenantId: string,
  imageId: string,
  patch: { caption: LocalizedText | null; vehicle: VehicleId | null },
) {
  const updated = await db
    .update(galleryImages)
    .set({ caption: nonEmpty(patch.caption), vehicle: patch.vehicle })
    .where(and(eq(galleryImages.id, imageId), eq(galleryImages.tenantId, tenantId)))
    .returning({ id: galleryImages.id });
  return { ok: updated.length === 1 };
}

/** A caption with no text in any locale is stored as null. */
function nonEmpty(caption: LocalizedText | null | undefined): LocalizedText | null {
  if (!caption) return null;
  const kept = Object.fromEntries(
    Object.entries(caption)
      .filter(([, v]) => typeof v === 'string' && v.trim() !== '')
      .map(([k, v]) => [k, (v as string).trim()]),
  ) as LocalizedText;
  return Object.keys(kept).length > 0 ? kept : null;
}
