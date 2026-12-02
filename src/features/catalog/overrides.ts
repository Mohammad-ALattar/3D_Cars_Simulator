import { z } from 'zod';

import {
  hexColorSchema,
  paintFinishSchema,
  ppfAddonSchema,
  normalizeServiceTier,
  ppfFinishSchema,
  ppfPackageSchema,
  serviceIdSchema,
  tintClassSchema,
  vehicleIdSchema,
  vltSchema,
} from '@/config/domain';

import { localized, storedTextSchema, type StoredText } from '@/i18n/localized';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales';

import { defaultCatalog } from './defaults-text';
import { type Spec, type TenantCatalog } from './types';

/**
 * Tenant overrides (stored in `catalog.overrides`): only what differs from the platform defaults.
 * Items are matched by id. A known id patches the default item; an unknown id is a tenant-added item
 * and is kept only if it carries every required field. Fixed-enum lists (packages, add-ons,
 * services) can be renamed/disabled but not extended.
 *
 * Text is per locale (PLAN D6): names and notes are `{ en, ar }` objects, specs are a list per
 * locale. Values written before Phase 4 are plain strings / one list: they read as the tenant's
 * default locale (src/i18n/localized.ts).
 */
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);
const name = storedTextSchema(z.string().trim().min(1).max(80));
const specList = z
  .array(
    z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) }),
  )
  .max(20);
const specs = z.union([specList, z.partialRecord(z.enum(LOCALES), specList)]);
export type StoredSpecs = z.infer<typeof specs>;

export const catalogOverridesSchema = z.object({
  vehicles: z.array(z.object({ id: vehicleIdSchema, enabled: z.boolean() })).optional(),
  paints: z
    .array(
      z.object({
        id,
        name: name.optional(),
        hex: hexColorSchema.optional(),
        finish: paintFinishSchema.optional(),
        enabled: z.boolean().optional(),
        order: z.number().int().min(0).max(999).optional(),
      }),
    )
    .max(100)
    .optional(),
  allowCustomPaint: z.boolean().optional(),
  defaultPaintId: id.optional(),
  ppf: z
    .object({
      packages: z
        .array(
          z.object({
            id: ppfPackageSchema,
            name: name.optional(),
            enabled: z.boolean().optional(),
            specs: specs.optional(),
          }),
        )
        .optional(),
      addons: z
        .array(
          z.object({ id: ppfAddonSchema, name: name.optional(), enabled: z.boolean().optional() }),
        )
        .optional(),
      finishes: z.array(ppfFinishSchema).min(1).optional(),
    })
    .optional(),
  tint: z
    .object({
      products: z
        .array(
          z.object({
            id,
            name: name.optional(),
            class: tintClassSchema.optional(),
            enabled: z.boolean().optional(),
            specs: specs.optional(),
          }),
        )
        .max(30)
        .optional(),
      shades: z.array(vltSchema).min(1).optional(),
      windshieldShades: z.array(vltSchema).optional(),
      visorStrip: z.boolean().optional(),
      visorStripVlt: vltSchema.optional(),
      legal: z
        .object({
          minVlt: z.partialRecord(
            z.enum(['windshield', 'frontSide', 'rearSide', 'rearWindshield']),
            vltSchema,
          ),
          note: storedTextSchema(z.string().trim().max(300)).optional(),
        })
        .optional(),
    })
    .optional(),
  services: z
    .array(
      z.object({
        id: serviceIdSchema,
        name: name.optional(),
        enabled: z.boolean().optional(),
        /** Tier ids ("3y"); legacy labels normalize, anything else is dropped. */
        tiers: z
          .array(z.string().max(80))
          .max(10)
          .transform((tiers) =>
            tiers.map(normalizeServiceTier).filter((t): t is string => t !== null),
          )
          .optional(),
      }),
    )
    .optional(),
});
export type CatalogOverrides = z.infer<typeof catalogOverridesSchema>;

type Patch<T> = { [K in keyof T]?: T[K] | undefined };

/** Which locale to resolve text in, and the tenant's default (the fallback). */
export interface CatalogLocale {
  locale: Locale;
  fallback: Locale;
}
const EN: CatalogLocale = { locale: DEFAULT_LOCALE, fallback: DEFAULT_LOCALE };

/** Specs for `locale`: that list, else the tenant default's; a legacy single list is the default's. */
export function localizedSpecs(
  stored: StoredSpecs | undefined,
  at: CatalogLocale,
): Spec[] | undefined {
  if (stored === undefined) return undefined;
  if (Array.isArray(stored)) return stored;
  return stored[at.locale] ?? stored[at.fallback] ?? LOCALES.map((l) => stored[l]).find(Boolean);
}

/** Override text → resolved text (undefined when the override has none). */
const text = (t: StoredText | undefined, at: CatalogLocale) =>
  t === undefined ? undefined : localized(t, at.locale, at.fallback);

/** An override entry with its text resolved for one locale (the shape mergeById patches with). */
function resolveEntry<E extends { name?: StoredText; specs?: StoredSpecs }>(
  e: E,
  at: CatalogLocale,
) {
  const { name: n, specs: sp, ...rest } = e;
  return {
    ...rest,
    ...(n !== undefined ? { name: text(n, at) } : {}),
    ...(sp !== undefined ? { specs: localizedSpecs(sp, at) } : {}),
  };
}

/** Patch defaults by id; append complete unknown items when `create` allows it. */
function mergeById<T extends { id: string }>(
  defaults: readonly T[],
  overrides: readonly Patch<T>[] | undefined,
  create?: (o: Patch<T>, index: number) => T | null,
): T[] {
  const result = defaults.map((d) => ({ ...d }));
  for (const o of overrides ?? []) {
    const i = result.findIndex((d) => d.id === o.id);
    const defined = Object.fromEntries(
      Object.entries(o).filter(([, v]) => v !== undefined),
    ) as Partial<T>;
    const existing = i >= 0 ? result[i] : undefined;
    if (existing) result[i] = { ...existing, ...defined };
    else {
      const created = create?.(o, result.length);
      if (created) result.push(created);
    }
  }
  return result;
}

const unique = <T>(values: readonly T[]) => [...new Set(values)];

export function mergeCatalog(overrides: CatalogOverrides, at: CatalogLocale = EN): TenantCatalog {
  const base = defaultCatalog(at.locale);
  const r = <E extends { name?: StoredText; specs?: StoredSpecs }>(list: E[] | undefined) =>
    list?.map((e) => resolveEntry(e, at));
  const paints = mergeById(base.paints, r(overrides.paints), (o, index) =>
    o.id && o.name && o.hex && o.finish
      ? {
          id: o.id,
          name: o.name,
          hex: o.hex,
          finish: o.finish,
          enabled: o.enabled ?? true,
          order: o.order ?? index,
        }
      : null,
  );
  // Tenant-set positions win ties with default positions (moving an item to 0 puts it first).
  const explicitOrder = new Set(
    (overrides.paints ?? []).filter((p) => p.order !== undefined).map((p) => p.id),
  );
  const position = new Map(paints.map((p, i) => [p.id, i]));
  paints.sort(
    (a, b) =>
      a.order - b.order ||
      Number(explicitOrder.has(b.id)) - Number(explicitOrder.has(a.id)) ||
      (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0),
  );

  const enabledPaints = paints.filter((p) => p.enabled);
  const requestedDefault = overrides.defaultPaintId ?? base.defaultPaintId;
  const defaultPaintId = enabledPaints.some((p) => p.id === requestedDefault)
    ? requestedDefault
    : (enabledPaints[0]?.id ?? base.defaultPaintId);

  const products = mergeById(base.tint.products, r(overrides.tint?.products), (o) =>
    o.id && o.name && o.class
      ? {
          id: o.id,
          name: o.name,
          class: o.class,
          enabled: o.enabled ?? true,
          specs: o.specs ?? [],
        }
      : null,
  );

  return {
    vehicles: mergeById(base.vehicles, overrides.vehicles),
    paints,
    allowCustomPaint: overrides.allowCustomPaint ?? base.allowCustomPaint,
    defaultPaintId,
    ppf: {
      packages: mergeById(base.ppf.packages, r(overrides.ppf?.packages)),
      addons: mergeById(base.ppf.addons, r(overrides.ppf?.addons)),
      finishes: unique(overrides.ppf?.finishes ?? base.ppf.finishes),
    },
    tint: {
      products,
      shades: unique(overrides.tint?.shades ?? base.tint.shades).sort((a, b) => a - b),
      windshieldShades: unique(overrides.tint?.windshieldShades ?? base.tint.windshieldShades).sort(
        (a, b) => a - b,
      ),
      visorStrip: overrides.tint?.visorStrip ?? base.tint.visorStrip,
      visorStripVlt: overrides.tint?.visorStripVlt ?? base.tint.visorStripVlt,
      legal: overrides.tint?.legal
        ? {
            minVlt: overrides.tint.legal.minVlt,
            ...(text(overrides.tint.legal.note, at)
              ? { note: text(overrides.tint.legal.note, at) }
              : {}),
          }
        : base.tint.legal,
    },
    services: mergeById(base.services, r(overrides.services)),
  };
}

/**
 * Stored overrides → resolved catalog. Invalid overrides are logged and ignored (the tenant falls back
 * to platform defaults rather than a broken configurator).
 */
export function resolveCatalog(raw: unknown, at: CatalogLocale = EN): TenantCatalog {
  const parsed = catalogOverridesSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    console.error(
      '[catalog] invalid tenant overrides, using defaults',
      parsed.error.issues.slice(0, 3),
    );
    return mergeCatalog({}, at);
  }
  return mergeCatalog(parsed.data, at);
}
