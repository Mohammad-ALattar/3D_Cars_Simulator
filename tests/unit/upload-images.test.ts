import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import {
  inspectImage,
  MAX_INPUT_PIXELS,
  processGalleryImage,
  processLogo,
  UPLOAD_LIMITS,
} from '@/lib/storage/images';
import {
  galleryKeys,
  isTenantTmpKey,
  isValidKey,
  logoKey,
  tenantOfKey,
  tmpKey,
} from '@/lib/storage/keys';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const ID = '33333333-3333-4333-8333-333333333333';

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 40 } } });

describe('storage keys', () => {
  it('accepts only our key shapes', () => {
    expect(isValidKey(tmpKey(T1, ID))).toBe(true);
    expect(isValidKey(galleryKeys(T1, ID).large)).toBe(true);
    expect(isValidKey(galleryKeys(T1, ID).thumb)).toBe(true);
    expect(isValidKey(logoKey(T1, ID))).toBe(true);
    for (const bad of [
      `tmp/${T1}/../../etc/passwd`,
      `tenants/${T1}/tmp/${ID}`,
      `tenants/${T1}/gallery/${ID}-800.webp`,
      `tenants/${T1}/logo/${ID}.svg`,
      `tmp/not-a-uuid/${ID}`,
      `/tmp/${T1}/${ID}`,
    ]) {
      expect(isValidKey(bad), bad).toBe(false);
    }
  });

  it('a tenant can only finalize its own tmp uploads', () => {
    expect(tenantOfKey(tmpKey(T1, ID))).toBe(T1);
    expect(isTenantTmpKey(tmpKey(T1, ID), T1)).toBe(true);
    expect(isTenantTmpKey(tmpKey(T1, ID), T2)).toBe(false);
    expect(isTenantTmpKey(galleryKeys(T1, ID).large, T1)).toBe(false);
  });
});

describe('inspectImage (real format, never the client MIME type)', () => {
  it('accepts jpeg, png, webp and avif', async () => {
    for (const fmt of ['jpeg', 'png', 'webp', 'avif'] as const) {
      const buf = await solid(64, 48).toFormat(fmt).toBuffer();
      expect(await inspectImage(buf, 'gallery'), fmt).toEqual({
        ok: true,
        format: fmt,
        width: 64,
        height: 48,
      });
    }
  });

  it('rejects SVG, GIF and non-images', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    expect(await inspectImage(svg, 'logo')).toEqual({ ok: false, code: 'unsupported_format' });
    const gif = await solid(8, 8).gif().toBuffer();
    expect(await inspectImage(gif, 'gallery')).toEqual({ ok: false, code: 'unsupported_format' });
    expect(await inspectImage(Buffer.from('not an image at all'), 'gallery')).toEqual({
      ok: false,
      code: 'not_an_image',
    });
  });

  it('enforces the byte and pixel limits', async () => {
    expect(await inspectImage(Buffer.alloc(UPLOAD_LIMITS.logo.maxBytes + 1), 'logo')).toEqual({
      ok: false,
      code: 'too_large',
    });
    // Same check as the 40 MP production limit, on a small image with a small limit.
    expect(MAX_INPUT_PIXELS).toBe(40_000_000);
    const png = await solid(100, 100).png().toBuffer();
    expect(await inspectImage(png, 'gallery', 100 * 100)).toMatchObject({ ok: true });
    expect(await inspectImage(png, 'gallery', 100 * 100 - 1)).toEqual({
      ok: false,
      code: 'too_many_pixels',
    });
  });
});

describe('processing', () => {
  it('bakes the EXIF orientation in and strips all metadata (EXIF, GPS)', async () => {
    // 80×40 landscape pixels, tagged "rotate 90°" (orientation 6) and with GPS data.
    const input = await solid(80, 40)
      .jpeg()
      .withMetadata({ orientation: 6 })
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 0/1' } })
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const { large, thumb } = await processGalleryImage(input);
    for (const out of [large, thumb]) {
      const meta = await sharp(out.buffer).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.exif).toBeUndefined();
      expect(meta.orientation).toBeUndefined();
      // Upright: the 90° rotation is in the pixels now.
      expect([meta.width, meta.height]).toEqual([40, 80]);
    }
  });

  it('resizes to 1600 px and 400 px without enlarging small photos', async () => {
    const { large, thumb } = await processGalleryImage(await solid(3200, 1800).jpeg().toBuffer());
    expect([large.width, large.height]).toEqual([1600, 900]);
    expect([thumb.width, thumb.height]).toEqual([400, 225]);
    const small = await processGalleryImage(await solid(300, 200).png().toBuffer());
    expect([small.large.width, small.large.height]).toEqual([300, 200]);
  });

  it('logos fit 512 × 256 and keep transparency', async () => {
    const png = await sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();
    const logo = await processLogo(png);
    const meta = await sharp(logo.buffer).metadata();
    expect([logo.width, logo.height]).toEqual([256, 256]);
    expect(meta.hasAlpha).toBe(true);
  });
});
