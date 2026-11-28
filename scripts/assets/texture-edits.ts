import sharp from 'sharp';

import { type TextureEdit } from '@/features/vehicles';

/**
 * Pixel operations for `textureEdits` (white-label: brand marks baked into textures).
 * Works on an RGBA buffer; the caller decodes/encodes. Pure apart from sharp I/O helpers.
 */
export interface Rgba {
  data: Uint8Array;
  width: number;
  height: number;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

function medianColor(img: Rgba, pixels: Iterable<number>): [number, number, number, number] {
  const ch: number[][] = [[], [], [], []];
  for (const i of pixels) for (let c = 0; c < 4; c++) ch[c]!.push(img.data[i * 4 + c]!);
  return [median(ch[0]!), median(ch[1]!), median(ch[2]!), median(ch[3]!)];
}

function setPixel(img: Rgba, i: number, [r, g, b, a]: readonly number[]) {
  img.data[i * 4] = r!;
  img.data[i * 4 + 1] = g!;
  img.data[i * 4 + 2] = b!;
  img.data[i * 4 + 3] = a!;
}

function hexToRgba(hex: string): [number, number, number, number] {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [n(1), n(3), n(5), 255];
}

export function applyTextureEdit(img: Rgba, edit: TextureEdit): number {
  const { width: w, height: h } = img;
  const idx = (x: number, y: number) => y * w + x;
  let changed = 0;

  if (edit.region.kind === 'rect') {
    const { u0, v0, u1, v1 } = edit.region;
    const x0 = Math.max(0, Math.floor(u0 * w));
    const x1 = Math.min(w - 1, Math.ceil(u1 * w) - 1);
    const y0 = Math.max(0, Math.floor(v0 * h));
    const y1 = Math.min(h - 1, Math.ceil(v1 * h) - 1);
    let color: readonly number[];
    if (edit.fill.kind === 'color') color = hexToRgba(edit.fill.hex);
    else if (edit.fill.kind === 'border-median') {
      const band: number[] = [];
      const pad = 3;
      for (let y = Math.max(0, y0 - pad); y <= Math.min(h - 1, y1 + pad); y++) {
        for (let x = Math.max(0, x0 - pad); x <= Math.min(w - 1, x1 + pad); x++) {
          if (x < x0 || x > x1 || y < y0 || y > y1) band.push(idx(x, y));
        }
      }
      color = medianColor(img, band);
    } else throw new Error(`fill "${edit.fill.kind}" needs an annulus region`);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++, changed++) setPixel(img, idx(x, y), color);
    return changed;
  }

  // Annulus: radii in units of the image width (UV), centred at (cu, cv).
  const { cu, cv, r0, r1 } = edit.region;
  const cx = cu * w;
  const cy = cv * h;
  const byRadius = new Map<number, number[]>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / w;
      if (r < r0 || r > r1) continue;
      const ring = Math.round(r * w);
      byRadius.set(ring, [...(byRadius.get(ring) ?? []), idx(x, y)]);
    }
  }
  for (const pixels of byRadius.values()) {
    const color = edit.fill.kind === 'color' ? hexToRgba(edit.fill.hex) : medianColor(img, pixels);
    for (const i of pixels) {
      setPixel(img, i, color);
      changed++;
    }
  }
  return changed;
}

export async function decode(image: Uint8Array): Promise<Rgba> {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

/** Lossless PNG; the pipeline's WebP step compresses it afterwards. */
export async function encodePng(img: Rgba): Promise<Uint8Array> {
  return new Uint8Array(
    await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } })
      .png()
      .toBuffer(),
  );
}
