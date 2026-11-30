import { DEFAULT_CATALOG } from './defaults';
import { catalogOverridesSchema, mergeCatalog, type CatalogOverrides } from './overrides';
import { type Spec, type TenantCatalog } from './types';

/**
 * Catalog editing (dashboard): one item at a time, stored as the smallest override that
 * produces it (docs/CATALOG.md §5: only differences from the platform defaults are stored).
 * Pure and unit-tested; the server action validates the result again before saving.
 */
export const CATALOG_SECTIONS = [
  'vehicles',
  'paints',
  'ppfPackages',
  'ppfAddons',
  'tintProducts',
  'services',
] as const;
export type CatalogSection = (typeof CATALOG_SECTIONS)[number];

/** Sections whose items carry tenant-editable spec text (D12). */
export const SPEC_SECTIONS: readonly CatalogSection[] = ['ppfPackages', 'tintProducts'];

export interface ItemPatch {
  enabled?: boolean;
  specs?: Spec[];
}

type Item = { id: string; enabled: boolean; specs?: Spec[] };

function itemsOf(c: TenantCatalog, section: CatalogSection): Item[] {
  switch (section) {
    case 'vehicles':
      return c.vehicles;
    case 'paints':
      return c.paints;
    case 'ppfPackages':
      return c.ppf.packages;
    case 'ppfAddons':
      return c.ppf.addons;
    case 'tintProducts':
      return c.tint.products;
    case 'services':
      return c.services;
  }
}

type Entry = { id: string; enabled?: boolean; specs?: Spec[]; [k: string]: unknown };

function entriesOf(o: CatalogOverrides, section: CatalogSection): Entry[] {
  switch (section) {
    case 'vehicles':
      return (o.vehicles ?? []) as Entry[];
    case 'paints':
      return (o.paints ?? []) as Entry[];
    case 'ppfPackages':
      return (o.ppf?.packages ?? []) as Entry[];
    case 'ppfAddons':
      return (o.ppf?.addons ?? []) as Entry[];
    case 'tintProducts':
      return (o.tint?.products ?? []) as Entry[];
    case 'services':
      return (o.services ?? []) as Entry[];
  }
}

function withEntries(
  o: CatalogOverrides,
  section: CatalogSection,
  entries: Entry[],
): CatalogOverrides {
  const list = entries.length > 0 ? entries : undefined;
  const next = structuredClone(o) as Record<string, unknown> & CatalogOverrides;
  const setIn = (parent: 'ppf' | 'tint', key: string) => {
    const obj = { ...((next[parent] as Record<string, unknown> | undefined) ?? {}) };
    if (list) obj[key] = list;
    else delete obj[key];
    if (Object.keys(obj).length > 0) next[parent] = obj as never;
    else delete next[parent];
  };
  switch (section) {
    case 'vehicles':
    case 'paints':
    case 'services':
      if (list) next[section] = list as never;
      else delete next[section];
      break;
    case 'ppfPackages':
      setIn('ppf', 'packages');
      break;
    case 'ppfAddons':
      setIn('ppf', 'addons');
      break;
    case 'tintProducts':
      setIn('tint', 'products');
      break;
  }
  return next;
}

const sameSpecs = (a: Spec[] | undefined, b: Spec[] | undefined) =>
  JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

export type EditResult =
  | { ok: true; overrides: CatalogOverrides; catalog: TenantCatalog }
  | { ok: false; code: 'unknown_item' | 'last_item' | 'invalid' };

/**
 * Sets an item's enabled flag and/or specs (`patch`), or resets it to the platform default
 * (`patch = null`). Values equal to the default are not stored. Other override fields of the
 * item (e.g. a renamed paint) are kept.
 */
export function editCatalogItem(
  overrides: CatalogOverrides,
  section: CatalogSection,
  id: string,
  patch: ItemPatch | null,
): EditResult {
  const defaults = itemsOf(DEFAULT_CATALOG, section).find((d) => d.id === id);
  const existing = entriesOf(overrides, section);
  const current = existing.find((e) => e.id === id);
  if (!defaults && !current) return { ok: false, code: 'unknown_item' };

  let entry: Entry | null;
  if (patch === null) {
    // Reset: drop what the editor manages; tenant-added items (no default) keep their entry.
    entry = defaults ? null : (current ?? null);
  } else {
    entry = { ...(current ?? { id }) };
    if (patch.enabled !== undefined) {
      if (defaults && patch.enabled === defaults.enabled) delete entry.enabled;
      else entry.enabled = patch.enabled;
    }
    if (patch.specs !== undefined) {
      if (defaults && sameSpecs(patch.specs, defaults.specs)) delete entry.specs;
      else entry.specs = patch.specs;
    }
    if (defaults && Object.keys(entry).length === 1) entry = null; // only the id left
  }

  const others = existing.filter((e) => e.id !== id);
  const next = withEntries(overrides, section, entry ? [...others, entry] : others);
  const parsed = catalogOverridesSchema.safeParse(next);
  if (!parsed.success) return { ok: false, code: 'invalid' };
  const catalog = mergeCatalog(parsed.data);

  // The configurator needs at least one vehicle and one paint.
  if (section === 'vehicles' && !catalog.vehicles.some((v) => v.enabled)) {
    return { ok: false, code: 'last_item' };
  }
  if (section === 'paints' && !catalog.paints.some((p) => p.enabled)) {
    return { ok: false, code: 'last_item' };
  }
  return { ok: true, overrides: parsed.data, catalog };
}

/** True when the tenant has changed this item from the platform default. */
export function isOverridden(overrides: CatalogOverrides, section: CatalogSection, id: string) {
  return entriesOf(overrides, section).some((e) => e.id === id);
}
