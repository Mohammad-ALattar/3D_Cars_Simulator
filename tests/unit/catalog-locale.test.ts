import { describe, expect, it } from 'vitest';

import { defaultCatalog } from '@/features/catalog/defaults-text';
import { editCatalogItem } from '@/features/catalog/edit';
import { mergeCatalog, resolveCatalog } from '@/features/catalog/overrides';

/** Catalog text per locale (PLAN D6): platform defaults in Arabic, tenant text with fallback. */
const AR = { locale: 'ar', fallback: 'en' } as const;
const EN = { locale: 'en', fallback: 'en' } as const;

describe('catalog text per locale', () => {
  it('the platform defaults read in Arabic, English where untranslated', () => {
    const c = mergeCatalog({}, AR);
    expect(c.paints.find((p) => p.id === 'red-solid')?.name).toBe('أحمر سباق');
    expect(c.ppf.packages.find((p) => p.id === 'full-front')?.specs[0]?.label).toBe('السماكة');
    expect(c.tint.products.find((p) => p.id === 'ceramic')?.name).toBe('سيراميك');
    // Tiers stay as stored (they are part of the configuration).
    expect(c.services.find((s) => s.id === 'ceramic-coating')?.tiers).toEqual([
      '1 year',
      '3 years',
      '5 years',
    ]);
    // Same ids, order and flags in every locale.
    expect(c.paints.map((p) => [p.id, p.enabled])).toEqual(
      defaultCatalog('en').paints.map((p) => [p.id, p.enabled]),
    );
  });

  it("a tenant's text: the requested locale, else its default locale", () => {
    const overrides = {
      paints: [{ id: 'red-solid', name: { en: 'Shop Red', ar: 'أحمر المحل' } }],
      tint: { products: [{ id: 'ceramic', name: { en: 'Nano Ceramic' } }] },
    };
    expect(mergeCatalog(overrides, AR).paints.find((p) => p.id === 'red-solid')?.name).toBe(
      'أحمر المحل',
    );
    // No Arabic name: the tenant's default-locale name, not the platform's Arabic one.
    expect(mergeCatalog(overrides, AR).tint.products.find((p) => p.id === 'ceramic')?.name).toBe(
      'Nano Ceramic',
    );
  });

  it('reads legacy plain strings and single spec lists as the default locale', () => {
    const legacy = {
      paints: [{ id: 'red-solid', name: 'Old Red' }],
      ppf: { packages: [{ id: 'full-front', specs: [{ label: 'Warranty', value: '12 years' }] }] },
      tint: { legal: { minVlt: {}, note: 'Check the law' } },
    };
    const c = resolveCatalog(legacy, AR);
    expect(c.paints.find((p) => p.id === 'red-solid')?.name).toBe('Old Red');
    expect(c.ppf.packages.find((p) => p.id === 'full-front')?.specs).toEqual([
      { label: 'Warranty', value: '12 years' },
    ]);
    expect(c.tint.legal.note).toBe('Check the law');
  });

  it('edits specs in one locale and keeps the others', () => {
    const en = [{ label: 'Warranty', value: '12 years' }];
    const ar = [{ label: 'الضمان', value: '12 سنة' }];
    const first = editCatalogItem({}, 'ppfPackages', 'full-front', { specs: en }, EN);
    if (!first.ok) throw new Error(first.code);
    const second = editCatalogItem(first.overrides, 'ppfPackages', 'full-front', { specs: ar }, AR);
    if (!second.ok) throw new Error(second.code);
    expect(second.overrides.ppf?.packages?.[0]?.specs).toEqual({ en, ar });
    expect(
      mergeCatalog(second.overrides, AR).ppf.packages.find((p) => p.id === 'full-front')?.specs,
    ).toEqual(ar);
    expect(
      mergeCatalog(second.overrides, EN).ppf.packages.find((p) => p.id === 'full-front')?.specs,
    ).toEqual(en);
  });

  it("an edit equal to that locale's default is not stored", () => {
    const arDefault = defaultCatalog('ar').ppf.packages.find((p) => p.id === 'full-front')?.specs;
    const result = editCatalogItem({}, 'ppfPackages', 'full-front', { specs: arDefault }, AR);
    if (!result.ok) throw new Error(result.code);
    expect(result.overrides).toEqual({});
  });
});
