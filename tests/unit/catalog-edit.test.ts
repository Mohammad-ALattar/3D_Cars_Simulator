import { describe, expect, it } from 'vitest';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { editCatalogItem, isOverridden } from '@/features/catalog/edit';
import { mergeCatalog, type CatalogOverrides } from '@/features/catalog/overrides';

const ok = (r: ReturnType<typeof editCatalogItem>) => {
  if (!r.ok) throw new Error(r.code);
  return r;
};

describe('editCatalogItem (minimal overrides, round trip through the merge)', () => {
  it('disables an item and enables it again without leaving an override behind', () => {
    const off = ok(editCatalogItem({}, 'ppfPackages', 'track', { enabled: false }));
    expect(off.overrides).toEqual({ ppf: { packages: [{ id: 'track', enabled: false }] } });
    expect(off.catalog.ppf.packages.find((p) => p.id === 'track')?.enabled).toBe(false);
    const on = ok(editCatalogItem(off.overrides, 'ppfPackages', 'track', { enabled: true }));
    expect(on.overrides).toEqual({});
    expect(mergeCatalog(on.overrides)).toEqual(DEFAULT_CATALOG);
  });

  it('stores edited spec text, and only while it differs from the default', () => {
    const specs = [{ label: 'Warranty', value: '12 years' }];
    const edited = ok(editCatalogItem({}, 'tintProducts', 'ceramic', { specs }));
    expect(edited.catalog.tint.products.find((p) => p.id === 'ceramic')?.specs).toEqual(specs);
    expect(isOverridden(edited.overrides, 'tintProducts', 'ceramic')).toBe(true);
    const defaults = DEFAULT_CATALOG.tint.products.find((p) => p.id === 'ceramic')!.specs;
    const back = ok(
      editCatalogItem(edited.overrides, 'tintProducts', 'ceramic', { specs: defaults }),
    );
    expect(back.overrides).toEqual({});
  });

  it('reset keeps unrelated overrides and other fields of other items', () => {
    const start: CatalogOverrides = {
      paints: [{ id: 'red-solid', name: 'Shop Red' }],
      ppf: { packages: [{ id: 'track', enabled: false }], finishes: ['gloss'] },
    };
    const reset = ok(editCatalogItem(start, 'ppfPackages', 'track', null));
    expect(reset.overrides).toEqual({
      paints: [{ id: 'red-solid', name: 'Shop Red' }],
      ppf: { finishes: ['gloss'] },
    });
  });

  it('keeps a renamed paint when toggling it', () => {
    const r = ok(
      editCatalogItem({ paints: [{ id: 'red-solid', name: 'Shop Red' }] }, 'paints', 'red-solid', {
        enabled: false,
      }),
    );
    expect(r.overrides.paints).toEqual([{ id: 'red-solid', name: 'Shop Red', enabled: false }]);
  });

  it('refuses to disable the last vehicle, and unknown items', () => {
    let o: CatalogOverrides = {};
    const ids = DEFAULT_CATALOG.vehicles.map((v) => v.id);
    for (const id of ids.slice(0, -1))
      o = ok(editCatalogItem(o, 'vehicles', id, { enabled: false })).overrides;
    expect(editCatalogItem(o, 'vehicles', ids.at(-1)!, { enabled: false })).toEqual({
      ok: false,
      code: 'last_item',
    });
    expect(editCatalogItem({}, 'services', 'no-such-service', { enabled: false })).toEqual({
      ok: false,
      code: 'unknown_item',
    });
  });

  it('rejects specs the schema does not allow', () => {
    const tooMany = Array.from({ length: 21 }, (_, i) => ({ label: `L${i}`, value: 'v' }));
    expect(editCatalogItem({}, 'ppfPackages', 'full-front', { specs: tooMany })).toEqual({
      ok: false,
      code: 'invalid',
    });
  });
});
