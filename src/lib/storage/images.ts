import sharp, { type Metadata, type ResizeOptions } from 'sharp';

/**
 * Server-side image processing for uploads (PLAN §5: gallery 1600 px + 400 px WebP).
 * The real format comes from decoding the bytes, never from the client's MIME type or name.
 * Output never carries metadata (EXIF, GPS, ICC beyond sRGB): sharp drops it unless asked.
 */

/** Size limits announced at presign time and checked again on the stored bytes. */
export const UPLOAD_LIMITS = {
  gallery: { maxBytes: 8 * 1024 * 1024 },
  logo: { maxBytes: 2 * 1024 * 1024 },
} as const;
export type UploadKind = keyof typeof UPLOAD_LIMITS;

/** Client-side hint only (the server decodes and checks the real format). */
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

/** Decompression-bomb guard: at most ~40 megapixels before decoding. */
export const MAX_INPUT_PIXELS = 40_000_000;

/** Raster formats we accept. SVG (scriptable), GIF, TIFF and everything else are rejected. */
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif']);

export type ImageCheck =
  | { ok: true; format: string; width: number; height: number }
  | { ok: false; code: 'not_an_image' | 'unsupported_format' | 'too_large' | 'too_many_pixels' };

/** Decodes the header only: real format, dimensions and the pixel limit. */
export async function inspectImage(
  input: Buffer,
  kind: UploadKind,
  maxPixels = MAX_INPUT_PIXELS,
): Promise<ImageCheck> {
  if (input.byteLength > UPLOAD_LIMITS[kind].maxBytes) return { ok: false, code: 'too_large' };
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: maxPixels }).metadata();
  } catch (error) {
    // sharp refuses headers over limitInputPixels before decoding anything.
    const pixels = error instanceof Error && /pixel limit/i.test(error.message);
    return { ok: false, code: pixels ? 'too_many_pixels' : 'not_an_image' };
  }
  // sharp reports AVIF as "heif" with AV1 compression.
  const format = meta.format === 'heif' && meta.compression === 'av1' ? 'avif' : meta.format;
  if (!format || !ACCEPTED_FORMATS.has(format)) return { ok: false, code: 'unsupported_format' };
  if (!meta.width || !meta.height) return { ok: false, code: 'not_an_image' };
  if (meta.width * meta.height > maxPixels) return { ok: false, code: 'too_many_pixels' };
  return { ok: true, format, width: meta.width, height: meta.height };
}

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
}

const pipeline = (input: Buffer) =>
  sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' })
    // Bake the EXIF orientation into the pixels (the EXIF itself is not written out).
    .rotate();

async function toWebp(
  input: Buffer,
  resize: ResizeOptions,
  quality: number,
): Promise<ProcessedImage> {
  const { data, info } = await pipeline(input)
    .resize({ withoutEnlargement: true, ...resize })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

/** Gallery photo → 1600 px (long edge width) and 400 px WebP. */
export async function processGalleryImage(input: Buffer) {
  const [large, thumb] = await Promise.all([
    toWebp(input, { width: 1600, height: 1600, fit: 'inside' }, 82),
    toWebp(input, { width: 400, height: 400, fit: 'inside' }, 75),
  ]);
  return { large, thumb };
}

/** Logo → at most 512 × 256 WebP, transparency kept. */
export function processLogo(input: Buffer) {
  return toWebp(input, { width: 512, height: 256, fit: 'inside' }, 90);
}
