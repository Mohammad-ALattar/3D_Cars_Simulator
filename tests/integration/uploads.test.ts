import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { PUT as devPut } from '@/app/api/dev-uploads/[...key]/route';
import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { galleryImages, tenants } from '@/db/schema';
import { getStorage } from '@/lib/storage';
import { type StorageDriver } from '@/lib/storage/types';
import {
  createUploadTicket,
  deleteGalleryImage,
  finalizeGalleryUpload,
  finalizeLogoUpload,
  keyFromPublicUrl,
  MAX_GALLERY_IMAGES,
  reorderGallery,
} from '@/lib/uploads/service';

/**
 * Upload flow end to end on the local (development) driver: presigned PUT through the dev route,
 * then server finalize. The R2 driver implements the same StorageDriver contract.
 */
const storage = getStorage();
const created: string[] = [];

async function makeTenant() {
  const slug = `up-${randomUUID().slice(0, 8)}`;
  const [t] = await db
    .insert(tenants)
    .values({
      slug,
      name: slug,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning({ id: tenants.id });
  created.push(t!.id);
  return t!.id;
}

const photo = () =>
  sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#b3121b' } })
    .jpeg()
    .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 0/1' } })
    .toBuffer();

/** The browser's part: PUT the bytes to the presigned URL (the dev route stands in for R2). */
async function browserPut(url: string, body: Buffer, contentType: string) {
  const key = new URL(url).pathname.replace(/^\/api\/dev-uploads\//, '').split('/');
  return devPut(
    new Request(url, {
      method: 'PUT',
      body: new Uint8Array(body),
      headers: { 'content-type': contentType },
    }),
    { params: Promise.resolve({ key }) },
  );
}

async function upload(tenantId: string, body: Buffer, contentType = 'image/jpeg') {
  const ticket = await createUploadTicket(tenantId, 'gallery', {
    contentType,
    size: body.byteLength,
  });
  if (!ticket.ok) throw new Error(ticket.code);
  const res = await browserPut(ticket.url, body, contentType);
  expect(res.status).toBe(200);
  return ticket.key;
}

afterAll(async () => {
  const rows = await db
    .select({ url: galleryImages.url, thumbUrl: galleryImages.thumbUrl })
    .from(galleryImages)
    .where(inArray(galleryImages.tenantId, created));
  for (const r of rows)
    for (const u of [r.url, r.thumbUrl]) {
      const k = keyFromPublicUrl(storage, u);
      if (k) await storage.delete(k);
    }
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

describe('presigned PUT (dev route = R2 rules)', () => {
  it('accepts exactly the announced size and type, nothing else', async () => {
    const tenantId = await makeTenant();
    const body = await photo();
    const ticket = await createUploadTicket(tenantId, 'gallery', {
      contentType: 'image/jpeg',
      size: body.byteLength,
    });
    if (!ticket.ok) throw new Error(ticket.code);
    expect(ticket.key).toMatch(new RegExp(`^tmp/${tenantId}/`));
    expect(
      (await browserPut(ticket.url, Buffer.concat([body, Buffer.from('x')]), 'image/jpeg')).status,
    ).toBe(403);
    expect((await browserPut(ticket.url, body, 'image/png')).status).toBe(403);
    expect(
      (await browserPut(ticket.url.replace(/sig=[0-9a-f]{4}/, 'sig=0000'), body, 'image/jpeg'))
        .status,
    ).toBe(403);
    expect((await browserPut(ticket.url, body, 'image/jpeg')).status).toBe(200);
  });

  it('refuses tickets for non-images and oversized files', async () => {
    const tenantId = await makeTenant();
    expect(
      await createUploadTicket(tenantId, 'gallery', { contentType: 'image/svg+xml', size: 10 }),
    ).toEqual({
      ok: false,
      code: 'invalid_type',
    });
    expect(
      await createUploadTicket(tenantId, 'gallery', {
        contentType: 'image/jpeg',
        size: 8 * 1024 * 1024 + 1,
      }),
    ).toEqual({ ok: false, code: 'too_large' });
  });
});

describe('finalize', () => {
  it('stores 1600 + 400 px WebP without metadata, inserts the row, deletes the tmp object', async () => {
    const tenantId = await makeTenant();
    const key = await upload(tenantId, await photo());
    const result = await finalizeGalleryUpload(tenantId, key, {
      caption: { en: ' Red coupe ' },
      vehicle: 'coupe',
    });
    if (!result.ok) throw new Error(result.code);
    expect(result.image).toMatchObject({
      width: 1600,
      height: 800,
      caption: { en: 'Red coupe' },
      sortOrder: 0,
    });
    expect(await storage.get(key)).toBeNull();
    const large = await storage.get(keyFromPublicUrl(storage, result.image.url)!);
    const meta = await sharp(large!).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
  });

  it("never finalizes another tenant's upload", async () => {
    const [a, b] = [await makeTenant(), await makeTenant()];
    const key = await upload(a, await photo());
    expect(await finalizeGalleryUpload(b, key, {})).toEqual({ ok: false, code: 'invalid_key' });
    expect(await storage.get(key)).not.toBeNull(); // untouched
  });

  it('rejects an SVG disguised as a JPEG and removes it', async () => {
    const tenantId = await makeTenant();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    const key = await upload(tenantId, svg, 'image/jpeg');
    expect(await finalizeGalleryUpload(tenantId, key, {})).toEqual({
      ok: false,
      code: 'unsupported_format',
    });
    expect(await storage.get(key)).toBeNull();
  });

  it('holds the 30-photo limit under concurrent finalizes', async () => {
    const tenantId = await makeTenant();
    await db.insert(galleryImages).values(
      Array.from({ length: MAX_GALLERY_IMAGES - 1 }, (_, i) => ({
        tenantId,
        url: `https://example.test/${i}.webp`,
        thumbUrl: `https://example.test/${i}-t.webp`,
        width: 1,
        height: 1,
        sortOrder: i,
      })),
    );
    const body = await photo();
    const keys = [await upload(tenantId, body), await upload(tenantId, body)];
    const results = await Promise.all(keys.map((k) => finalizeGalleryUpload(tenantId, k, {})));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === 'limit')).toHaveLength(1);
    const count = await db.$count(galleryImages, eq(galleryImages.tenantId, tenantId));
    expect(count).toBe(MAX_GALLERY_IMAGES);
    // A new ticket is refused up front once the gallery is full.
    expect(
      await createUploadTicket(tenantId, 'gallery', { contentType: 'image/jpeg', size: 10 }),
    ).toEqual({ ok: false, code: 'limit' });
  });

  it('sets the logo and removes the previous one', async () => {
    const tenantId = await makeTenant();
    const png = await sharp({
      create: { width: 800, height: 400, channels: 4, background: '#0000' },
    })
      .png()
      .toBuffer();
    const put = async () => {
      const t = await createUploadTicket(tenantId, 'logo', {
        contentType: 'image/png',
        size: png.byteLength,
      });
      if (!t.ok) throw new Error(t.code);
      await browserPut(t.url, png, 'image/png');
      const r = await finalizeLogoUpload(tenantId, t.key);
      if (!r.ok) throw new Error(r.code);
      return r.url;
    };
    const first = await put();
    const second = await put();
    const [row] = await db
      .select({ brand: tenants.brand })
      .from(tenants)
      .where(eq(tenants.id, tenantId));
    expect(row!.brand.logoUrl).toBe(second);
    expect(await storage.get(keyFromPublicUrl(storage, first)!)).toBeNull();
    expect(await storage.get(keyFromPublicUrl(storage, second)!)).not.toBeNull();
  });
});

describe('delete and reorder', () => {
  it('deletes the row first; a storage failure is logged, never surfaced', async () => {
    const tenantId = await makeTenant();
    const done = await finalizeGalleryUpload(tenantId, await upload(tenantId, await photo()), {});
    if (!done.ok) throw new Error(done.code);
    const failing: StorageDriver = {
      ...storage,
      delete: () => Promise.reject(new Error('R2 is down')),
    };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await deleteGalleryImage(tenantId, done.image.id, failing)).toEqual({ ok: true });
    expect(await db.$count(galleryImages, eq(galleryImages.id, done.image.id))).toBe(0);
    expect(log).toHaveBeenCalledWith(
      '[uploads] delete failed',
      expect.any(String),
      expect.any(Error),
    );
    log.mockRestore();
    // Another tenant cannot delete it (already gone here; a foreign id is a no-op).
    expect(await deleteGalleryImage(await makeTenant(), done.image.id)).toEqual({ ok: false });
  });

  it('reorders all photos in one go and rejects partial or foreign lists', async () => {
    const tenantId = await makeTenant();
    const rows = await db
      .insert(galleryImages)
      .values(
        [0, 1, 2].map((i) => ({
          tenantId,
          url: `https://example.test/r${i}.webp`,
          thumbUrl: `https://example.test/r${i}-t.webp`,
          width: 1,
          height: 1,
          sortOrder: i,
        })),
      )
      .returning({ id: galleryImages.id });
    const ids = rows.map((r) => r.id);
    expect(await reorderGallery(tenantId, [ids[2]!, ids[0]!, ids[1]!])).toEqual({ ok: true });
    const order = await db
      .select({ id: galleryImages.id })
      .from(galleryImages)
      .where(eq(galleryImages.tenantId, tenantId))
      .orderBy(galleryImages.sortOrder);
    expect(order.map((o) => o.id)).toEqual([ids[2], ids[0], ids[1]]);
    expect(await reorderGallery(tenantId, [ids[0]!, ids[1]!])).toEqual({ ok: false });
    expect(await reorderGallery(tenantId, [ids[0]!, ids[1]!, randomUUID()])).toEqual({ ok: false });
  });
});
