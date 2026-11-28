import { describe, expect, it, vi } from 'vitest';

import { CATALOG_VERSION, DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { mergeCatalog, resolveCatalog } from '@/features/catalog/overrides';

describe('default catalog (docs/CATALOG.md)', () => {
  it('ships 12 enabled paints and 6 disabled optional ones', () => {
    expect(CATALOG_VERSION).toBe(1);
    expect(DEFAULT_CATALOG.paints.filter((p) => p.enabled)).toHaveLength(12);
    expect(DEFAULT_CATALOG.paints.filter((p) => !p.enabled).map((p) => p.id)).toEqual([
      'bronze-metallic',
      'beige-metallic',
      'orange-solid',
      'yellow-solid',
      'matte-black',
      'matte-gray',
    ]);
  });

  it('uses the standard shade sets and one product per tint class', () => {
    expect(DEFAULT_CATALOG.tint.shades).toEqual([5, 15, 20, 35, 50, 70]);
    expect(DEFAULT_CATALOG.tint.windshieldShades).toEqual([70, 80]);
    expect(DEFAULT_CATALOG.tint.visorStripVlt).toBe(15);
    expect(mergeCatalog({ tint: { visorStripVlt: 5 } }).tint.visorStripVlt).toBe(5);
    expect(DEFAULT_CATALOG.tint.products.map((p) => p.class)).toEqual([
      'dyed',
      'carbon',
      'ceramic',
      'ir-ceramic',
    ]);
  });

  it('has no paint ids or names repeated', () => {
    const ids = DEFAULT_CATALOG.paints.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('mergeCatalog', () => {
  it('returns the defaults for empty overrides', () => {
    expect(mergeCatalog({})).toEqual(DEFAULT_CATALOG);
  });

  it('patches by id: rename, disable, reorder, edit specs', () => {
    const c = mergeCatalog({
      paints: [
        { id: 'red-solid', name: 'Rosso', order: 0 },
        { id: 'white-solid', enabled: false },
      ],
      tint: {
        products: [
          { id: 'ir-ceramic', name: 'Prime XR', specs: [{ label: 'TSER', value: '66%' }] },
        ],
      },
      ppf: { packages: [{ id: 'track', enabled: false }] },
    });
    expect(c.paints[0]).toMatchObject({ id: 'red-solid', name: 'Rosso', hex: '#b3121b' });
    expect(c.paints.find((p) => p.id === 'white-solid')?.enabled).toBe(false);
    expect(c.tint.products.find((p) => p.id === 'ir-ceramic')).toMatchObject({
      name: 'Prime XR',
      class: 'ir-ceramic',
    });
    expect(c.ppf.packages.find((p) => p.id === 'track')?.enabled).toBe(false);
  });

  it('adds complete tenant items and ignores incomplete ones', () => {
    const c = mergeCatalog({
      paints: [
        { id: 'shop-teal', name: 'Shop Teal', hex: '#00a6a6', finish: 'pearl' },
        { id: 'half-baked', name: 'No hex' },
      ],
      tint: { products: [{ id: 'shop-film', name: 'Shop Film', class: 'carbon' }] },
    });
    expect(c.paints.find((p) => p.id === 'shop-teal')).toMatchObject({
      enabled: true,
      finish: 'pearl',
    });
    expect(c.paints.some((p) => p.id === 'half-baked')).toBe(false);
    expect(c.tint.products.at(-1)).toMatchObject({
      id: 'shop-film',
      class: 'carbon',
      enabled: true,
      specs: [],
    });
  });

  it('keeps the default paint pointing at an enabled paint', () => {
    expect(mergeCatalog({ paints: [{ id: 'white-solid', enabled: false }] }).defaultPaintId).toBe(
      'white-pearl',
    );
    expect(mergeCatalog({ defaultPaintId: 'red-solid' }).defaultPaintId).toBe('red-solid');
    expect(mergeCatalog({ defaultPaintId: 'matte-black' }).defaultPaintId).toBe('white-solid'); // disabled
  });
});

describe('resolveCatalog', () => {
  it('falls back to defaults on invalid stored overrides', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(resolveCatalog({ paints: [{ id: 'X Bad Id!' }] })).toEqual(DEFAULT_CATALOG);
    expect(resolveCatalog(null)).toEqual(DEFAULT_CATALOG);
    spy.mockRestore();
  });
});
