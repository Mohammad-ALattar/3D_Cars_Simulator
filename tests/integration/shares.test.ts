import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';

import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { leads, sharedDesigns, tenants } from '@/db/schema';
import { DEFAULT_CONFIGURATION } from '@/features/configurator';
import { shareRouteStatus } from '@/lib/shares/route-status';
import { SHARE_TTL_MS } from '@/lib/shares/rules';
import {
  deleteExpiredShares,
  getShare,
  insertShare,
  newShareId,
  takeSnapshot,
} from '@/lib/shares/service';
import { getStorage } from '@/lib/storage';
import { designKey, tmpKey } from '@/lib/storage/keys';

/**
 * Shared designs (PLAN D15) on the local storage driver: the snapshot is accepted only as an
 * exact 1200x630 WebP, reads are tenant-scoped, expiry follows the rule, cleanup removes rows and
 * objects.
 */
const storage = getStorage();
const created: string[] = [];
afterAll(async () => {
  if (created.length) await db.delete(tenants).where(inArray(tenants.id, created));
  await pool.end();
});

async function makeTenant() {
  const slug = `sh-${randomUUID().slice(0, 8)}`;
  const [t] = await db
    .insert(tenants)
    .values({
      slug,
      name: slug,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning({ id: tenants.id, slug: tenants.slug });
  if (!t) throw new Error('insert failed');
  created.push(t.id);
  return t;
}

const image = (width: number, height: number, format: 'webp' | 'png') =>
  sharp({ create: { width, height, channels: 3, background: '#1d4ed8' } })
    [format]()
    .toBuffer();

async function uploaded(tenantId: string, bytes: Buffer) {
  const key = tmpKey(tenantId, randomUUID());
  await storage.put(key, bytes, 'image/webp');
  return key;
}

const share = (tenantId: string, extra: Partial<Parameters<typeof insertShare>[0]> = {}) =>
  insertShare({
    id: newShareId(),
    tenantId,
    configuration: DEFAULT_CONFIGURATION,
    summaryByLocale: { en: [{ key: 'vehicle', label: 'Vehicle', value: 'Coupe' }] },
    locale: 'en',
    snapshotKey: null,
    leadId: null,
    ...extra,
  });

describe('snapshot', () => {
  it('accepts exactly a 1200x630 WebP, re-encodes it and deletes the upload', async () => {
    const t = await makeTenant();
    const tmp = await uploaded(t.id, await image(1200, 630, 'webp'));
    const id = newShareId();
    const result = await takeSnapshot(t.id, tmp, id, storage);
    expect(result).toEqual({ ok: true, key: designKey(t.id, id) });
    const stored = await storage.get(designKey(t.id, id));
    expect(await sharp(stored ?? Buffer.alloc(0)).metadata()).toMatchObject({
      format: 'webp',
      width: 1200,
      height: 630,
    });
    expect(await storage.get(tmp)).toBeNull();
  });

  it('refuses other sizes and formats (nothing is resized) and another tenant’s upload', async () => {
    const t = await makeTenant();
    const other = await makeTenant();
    for (const bytes of [
      await image(1201, 630, 'webp'),
      await image(600, 315, 'webp'),
      await image(1200, 630, 'png'),
      Buffer.from('not an image'),
    ]) {
      const tmp = await uploaded(t.id, bytes);
      expect(await takeSnapshot(t.id, tmp, newShareId(), storage)).toEqual({
        ok: false,
        code: 'invalid_snapshot',
      });
      expect(await storage.get(tmp)).toBeNull();
    }
    const theirs = await uploaded(other.id, await image(1200, 630, 'webp'));
    expect(await takeSnapshot(t.id, theirs, newShareId(), storage)).toEqual({
      ok: false,
      code: 'invalid_key',
    });
  });
});

describe('reading and expiry', () => {
  it('is tenant-scoped: another shop’s host never reads a share', async () => {
    const a = await makeTenant();
    const b = await makeTenant();
    const id = await share(a.id);
    expect((await getShare(id, a.slug)).status).toBe('ok');
    expect(await getShare(id, b.slug)).toEqual({ status: 'missing', share: null });
    expect(await shareRouteStatus(id, b.slug)).toBe('missing');
    expect(await shareRouteStatus(id, a.slug)).toBe('ok');
    expect(await shareRouteStatus('not-a-share-id', a.slug)).toBe('missing');
  });

  it('an anonymous share expires after 90 days; one linked to a lead does not', async () => {
    const t = await makeTenant();
    const old = new Date(Date.now() - SHARE_TTL_MS - 60_000);
    const anonymous = await share(t.id);
    await db.update(sharedDesigns).set({ createdAt: old }).where(eq(sharedDesigns.id, anonymous));
    expect((await getShare(anonymous, t.slug)).status).toBe('gone');
    expect(await shareRouteStatus(anonymous, t.slug)).toBe('gone');

    const [lead] = await db
      .insert(leads)
      .values({
        tenantId: t.id,
        source: 'configurator',
        customer: { fullName: 'A', email: 'a@example.test', phone: '+1', city: 'Amman' },
      })
      .returning({ id: leads.id });
    const linked = await share(t.id, { leadId: lead?.id ?? null });
    await db.update(sharedDesigns).set({ createdAt: old }).where(eq(sharedDesigns.id, linked));
    expect((await getShare(linked, t.slug)).status).toBe('ok');
    expect(await deleteExpiredShares(new Date(), storage)).toBeGreaterThanOrEqual(1);
    expect((await getShare(linked, t.slug)).status).toBe('ok');
  });

  it('cleanup deletes expired shares and their snapshots, keeps the rest', async () => {
    const t = await makeTenant();
    const old = new Date(Date.now() - SHARE_TTL_MS - 60_000);
    const expiredId = newShareId();
    const tmp = await uploaded(t.id, await image(1200, 630, 'webp'));
    const snap = await takeSnapshot(t.id, tmp, expiredId, storage);
    if (!snap.ok) throw new Error('snapshot failed');
    await share(t.id, { id: expiredId, snapshotKey: snap.key });
    const fresh = await share(t.id);
    await db.update(sharedDesigns).set({ createdAt: old }).where(eq(sharedDesigns.id, expiredId));

    expect(await deleteExpiredShares(new Date(), storage)).toBeGreaterThanOrEqual(1);
    const left = await db
      .select({ id: sharedDesigns.id })
      .from(sharedDesigns)
      .where(eq(sharedDesigns.tenantId, t.id));
    expect(left.map((r) => r.id)).toEqual([fresh]);
    expect(await storage.get(snap.key)).toBeNull();
  });
});
