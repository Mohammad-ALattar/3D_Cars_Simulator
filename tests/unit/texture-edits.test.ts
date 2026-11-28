import { describe, expect, it } from 'vitest';

import { applyTextureEdit, type Rgba } from '../../scripts/assets/texture-edits';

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
