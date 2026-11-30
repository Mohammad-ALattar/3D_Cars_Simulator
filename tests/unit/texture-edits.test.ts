import { describe, expect, it } from 'vitest';

import { findBrandTerms, glbJson } from '@/features/vehicles/white-label';

import { applyTextureEdit, rectIsBlank, type Rgba } from '../../scripts/assets/texture-edits';

function image(
  w: number,
  h: number,
  fill: (x: number, y: number) => [number, number, number],
): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) data.set([...fill(x, y), 255], (y * w + x) * 4);
  return { data, width: w, height: h };
}
const px = (img: Rgba, x: number, y: number) => [
  ...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3),
];

describe('applyTextureEdit', () => {
  it('fills a rect with a colour', () => {
    const img = image(10, 10, () => [200, 200, 200]);
    const n = applyTextureEdit(img, {
      reason: 't',
      materials: ['m'],
      slot: 'emissive',
      region: { kind: 'rect', u0: 0, v0: 0, u1: 0.5, v1: 0.5 },
      fill: { kind: 'color', hex: '#000000' },
    });
    expect(n).toBe(25);
    expect(px(img, 2, 2)).toEqual([0, 0, 0]);
    expect(px(img, 7, 7)).toEqual([200, 200, 200]);
  });

  it('paints a "logo" with the median of its border', () => {
    // Grey plate with a white logo in the middle.
    const img = image(20, 20, (x, y) =>
      x >= 8 && x < 12 && y >= 8 && y < 12 ? [255, 255, 255] : [90, 90, 90],
    );
    applyTextureEdit(img, {
      reason: 't',
      materials: ['m'],
      slot: 'baseColor',
      region: { kind: 'rect', u0: 0.4, v0: 0.4, u1: 0.6, v1: 0.6 },
      fill: { kind: 'border-median' },
    });
    expect(px(img, 10, 10)).toEqual([90, 90, 90]);
  });

  it('removes lettering from a ring while keeping its radial profile', () => {
    // Rings: radius < 30 → 40 grey, ≥ 30 → 70 grey; "lettering" = a bright blob at the bottom of the ring.
    const img = image(100, 100, (x, y) => {
      const r = Math.hypot(x + 0.5 - 50, y + 0.5 - 50);
      if (r > 36 && r < 44 && y > 80 && Math.abs(x - 50) < 10) return [250, 250, 250];
      return r < 40 ? [40, 40, 40] : [70, 70, 70];
    });
    applyTextureEdit(img, {
      reason: 't',
      materials: ['m'],
      slot: 'baseColor',
      region: { kind: 'annulus', cu: 0.5, cv: 0.5, r0: 0.3, r1: 0.48 },
      fill: { kind: 'radial-median' },
    });
    expect(px(img, 50, 88)).toEqual([40, 40, 40]); // lettering gone, inner band colour
    expect(px(img, 50, 93)).toEqual([70, 70, 70]); // outer band preserved
  });
});

describe('rectIsBlank (build check: painted-out regions stay blank in the built texture)', () => {
  const whole = { u0: 0, v0: 0, u1: 1, v1: 1 };

  it('passes a uniform region with mild compression noise', () => {
    const img = image(40, 40, (x, y) => [100 + ((x + y) % 5), 100, 100]);
    expect(rectIsBlank(img, whole).blank).toBe(true);
  });

  it('fails a region with lettering (high-contrast strokes)', () => {
    const img = image(40, 40, (x) => (x % 8 < 2 ? [250, 250, 250] : [60, 60, 60]));
    expect(rectIsBlank(img, whole).blank).toBe(false);
  });

  it('ignores the colour of fully transparent pixels (WebP may change it)', () => {
    const img = image(40, 40, (x, y) => [(x * 37) % 256, (y * 91) % 256, 7]);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 0;
    expect(rectIsBlank(img, whole).blank).toBe(true);
  });
});

describe('findBrandTerms (build check: no brand names in the glTF JSON)', () => {
  it('finds brand names in any case, inside identifiers', () => {
    expect(findBrandTerms('{"materials":[{"name":"Aston_Martin_DB11_Signature"}]}')).toEqual([
      'aston',
      'martin',
      'db11',
    ]);
  });

  it('passes neutral names', () => {
    expect(findBrandTerms('{"materials":[{"name":"Engine_Plaque"},{"name":"carpaint"}]}')).toEqual(
      [],
    );
  });

  it('reads the JSON chunk of a GLB', () => {
    const json = new TextEncoder().encode('{"asset":{"version":"2.0"}}');
    const glb = new Uint8Array(20 + json.length);
    const view = new DataView(glb.buffer);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(12, json.length, true);
    glb.set(json, 20);
    expect(glbJson(glb)).toBe('{"asset":{"version":"2.0"}}');
  });
});
